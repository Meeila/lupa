import Anthropic from "@anthropic-ai/sdk";

import { parseScanResponse, responseJsonSchema, SYSTEM_PROMPT, type ScanResult } from "./scanSchema";

/**
 * Where a scan runs. Today the phone talks to Anthropic with the user's own
 * key; later a hosted provider will call a server that holds the key, so
 * subscribers never have one on the device. Callers depend on this interface,
 * not on either implementation.
 */
export type ScanProvider = {
  scan(imageBase64: string): Promise<ScanResult>;
};

export class ScanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ScanError";
  }
}

/** Turn an SDK failure into something worth showing a person. */
export function describeError(e: unknown): string {
  if (e instanceof ScanError) return e.message;
  if (e instanceof Anthropic.AuthenticationError) {
    return "That API key was rejected. Check it under Profile → Photo logging.";
  }
  if (e instanceof Anthropic.RateLimitError) {
    return "Anthropic is rate-limiting this key. Try again in a moment.";
  }
  if (e instanceof Anthropic.APIConnectionError) {
    return "Couldn't reach Anthropic. Check your connection — you can still enter the purchase by hand.";
  }
  if (e instanceof Anthropic.APIError) {
    // Carry the API's own message through — without it a 400 says nothing about
    // what was actually wrong with the request.
    const detail = e.message ? ` ${e.message}` : "";
    return `The scan failed (${e.status ?? "error"}).${detail}`.trim();
  }
  return "The scan failed. You can still enter the purchase by hand.";
}

/** Models we compare. Opus is what shipped; Haiku is ~7x cheaper for the same call. */
export type ClaudeModel = "claude-opus-5" | "claude-haiku-4-5";

/** The own-key path: the phone calls Anthropic directly. */
export function directAnthropicProvider(
  apiKey: string,
  model: ClaudeModel = "claude-opus-5",
): ScanProvider {
  return {
    async scan(imageBase64: string): Promise<ScanResult> {
      const client = new Anthropic({
        apiKey,
        // React Native looks browser-like to the SDK. This flag is about
        // shipping a key client-side, which is exactly the trade the own-key
        // path makes — and what the hosted provider will remove.
        dangerouslyAllowBrowser: true,
      });

      const response = await client.messages.create({
        model,
        max_tokens: 1024,
        // Low effort is strong on this model and keeps a scan quick and cheap.
        output_config: {
          effort: "low",
          format: { type: "json_schema", schema: responseJsonSchema() },
        },
        system: [
          {
            type: "text",
            text: SYSTEM_PROMPT,
            // The catalogue is identical on every scan and clears this model's
            // 512-token cache minimum, so repeat scans read it from cache.
            cache_control: { type: "ephemeral" },
          },
        ],
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image",
                source: { type: "base64", media_type: "image/jpeg", data: imageBase64 },
              },
              { type: "text", text: "Identify this purchase." },
            ],
          },
        ],
      });

      // Safety classifiers can decline; content is empty or partial when they do.
      if (response.stop_reason === "refusal") {
        throw new ScanError("Anthropic declined to analyse that photo. Enter the purchase by hand.");
      }

      const text = response.content.find((b) => b.type === "text");
      if (!text || text.type !== "text") {
        throw new ScanError("The scan came back empty. Enter the purchase by hand.");
      }

      let raw: unknown;
      try {
        raw = JSON.parse(text.text);
      } catch {
        throw new ScanError("The scan came back in an unexpected format.");
      }
      return parseScanResponse(raw);
    },
  };
}
