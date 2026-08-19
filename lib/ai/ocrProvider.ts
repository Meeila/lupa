import { matchCatalogue, parseGrams } from "./matchCatalogue";
import { ScanError, type ScanProvider } from "./provider";

const ENDPOINT = "https://api.ocr.space/parse/image";

type OcrSpaceResponse = {
  ParsedResults?: { ParsedText?: string }[];
  IsErroredOnProcessing?: boolean;
  ErrorMessage?: string | string[];
};

/**
 * OCR.space reads the label; a local table maps the text onto the catalogue.
 *
 * No model involved, so it's free within the 25k/month tier and the mapping is
 * inspectable — but it only knows the Polish words we taught it.
 */
export function ocrSpaceProvider(apiKey: string): ScanProvider {
  return {
    async scan(imageBase64: string) {
      const body = new FormData();
      body.append("base64Image", `data:image/jpeg;base64,${imageBase64}`);
      body.append("language", "pol");
      // Engine 2 handles mixed-case product labels better than the default.
      body.append("OCREngine", "2");
      body.append("scale", "true");

      let response: Response;
      try {
        response = await fetch(ENDPOINT, { method: "POST", headers: { apikey: apiKey }, body });
      } catch {
        throw new ScanError("Couldn't reach OCR.space. You can still enter the purchase by hand.");
      }

      if (!response.ok) {
        throw new ScanError(`OCR.space returned ${response.status}.`);
      }

      const data = (await response.json()) as OcrSpaceResponse;
      if (data.IsErroredOnProcessing) {
        const detail = Array.isArray(data.ErrorMessage)
          ? data.ErrorMessage.join(" ")
          : data.ErrorMessage;
        throw new ScanError(detail || "OCR.space couldn't read that image.");
      }

      const text = data.ParsedResults?.[0]?.ParsedText?.trim() ?? "";
      if (!text) {
        throw new ScanError("No text found on that label. Try a closer photo.");
      }

      const match = matchCatalogue(text);
      return {
        partId: match.partId,
        grams: parseGrams(text),
        confidence: match.confidence,
        note: match.note,
      };
    },
  };
}
