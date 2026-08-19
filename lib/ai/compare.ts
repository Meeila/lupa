import { getApiKey, getOcrKey } from "./apiKey";
import { ocrSpaceProvider } from "./ocrProvider";
import { describeError, directAnthropicProvider, type ScanProvider } from "./provider";
import { recordScanEvent } from "../db/queries/scanEvents";
import type { ScanResult } from "./scanSchema";

export type ScanMethod = "opus" | "haiku" | "ocr";

export const METHOD_LABEL: Record<ScanMethod, string> = {
  opus: "Claude Opus 5",
  haiku: "Claude Haiku 4.5",
  ocr: "OCR + table",
};

/** Rough per-scan cost, so the comparison sheet can show what each one costs. */
export const METHOD_COST: Record<ScanMethod, string> = {
  opus: "~1c",
  haiku: "~0.15c",
  ocr: "free",
};

export type MethodOutcome = {
  method: ScanMethod;
  /** The row in scan_events, so the chosen one can be marked afterwards. */
  eventId: number | null;
  durationMs: number;
} & ({ ok: true; result: ScanResult } | { ok: false; message: string });

/** Which readers are usable right now, given the keys that are stored. */
export async function availableMethods(): Promise<ScanMethod[]> {
  const [anthropic, ocr] = await Promise.all([getApiKey(), getOcrKey()]);
  const methods: ScanMethod[] = [];
  if (anthropic) methods.push("opus", "haiku");
  if (ocr) methods.push("ocr");
  return methods;
}

async function providerFor(method: ScanMethod): Promise<ScanProvider | null> {
  if (method === "ocr") {
    const key = await getOcrKey();
    return key ? ocrSpaceProvider(key) : null;
  }
  const key = await getApiKey();
  if (!key) return null;
  return directAnthropicProvider(key, method === "haiku" ? "claude-haiku-4-5" : "claude-opus-5");
}

/** Run one method and record what it produced, whatever the outcome. */
export async function runMethod(method: ScanMethod, imageBase64: string): Promise<MethodOutcome> {
  const started = Date.now();
  const provider = await providerFor(method);
  if (!provider) {
    return { method, eventId: null, durationMs: 0, ok: false, message: "No key stored." };
  }
  try {
    const result = await provider.scan(imageBase64);
    const durationMs = Date.now() - started;
    const eventId = await recordScanEvent({
      outcome: "ok",
      provider: "own_key",
      method,
      partId: result.partId,
      grams: result.grams,
      durationMs,
    });
    return { method, eventId, durationMs, ok: true, result };
  } catch (e) {
    const durationMs = Date.now() - started;
    const message = describeError(e);
    const eventId = await recordScanEvent({
      outcome: message.includes("declined") ? "refused" : "error",
      provider: "own_key",
      method,
      partId: null,
      grams: null,
      durationMs,
    });
    return { method, eventId, durationMs, ok: false, message };
  }
}

/**
 * Run every available reader on the same photo, in parallel.
 *
 * One slow or broken method must not hide the others, so each is settled
 * independently and failures come back as outcomes rather than throwing.
 */
export async function compareMethods(imageBase64: string): Promise<MethodOutcome[]> {
  const methods = await availableMethods();
  return Promise.all(methods.map((m) => runMethod(m, imageBase64)));
}
