import { z } from "zod";

import { ANIMAL_PARTS, CATEGORY_LABELS, getAnimalPart } from "../domain/animalParts";

/** Nothing sane weighs more than 50 kg in a single purchase. */
const MAX_GRAMS = 50_000;

export type ScanResult = {
  /** A catalogue id, or null when the photo didn't resolve to one. */
  partId: string | null;
  /** Grams read off the label, or null when no weight was visible. */
  grams: number | null;
  confidence: "high" | "low";
  /** One short line for the user when the model is unsure. */
  note: string;
};

/**
 * The catalogue, as the model sees it. Every line is `id | label | note | category`
 * so the model has the same vocabulary the picker shows a person.
 */
export function catalogueLines(): string {
  return ANIMAL_PARTS.map((p) =>
    [p.id, p.label, p.note ?? "-", CATEGORY_LABELS[p.category]].join(" | "),
  ).join("\n");
}

/** Every catalogue id — used as a JSON-schema enum so an invalid id can't come back. */
export function partIdEnum(): string[] {
  return ANIMAL_PARTS.map((p) => p.id);
}

export const SYSTEM_PROMPT = `You identify pet-food purchases from a photo.

The photo shows either a packaged meat or offal product (read its label) or loose produce (identify it by sight).

Pick the single best matching entry from this catalogue. Match on what the item actually is, not on brand or packaging wording.

id | label | note | category
${catalogueLines()}

Rules:
- part_id must be an id from the catalogue above, or null if nothing is a reasonable match.
- grams: the net weight of the product in grams if it is legible on the label, else null. Convert kg to grams. Never guess a weight that is not shown.
- confidence: "high" only when you can both identify the item and are confident in the match; otherwise "low".
- note: one short sentence for the user. Say what you saw and what is uncertain. Leave it empty when confidence is high.`;

/** The response shape, constrained server-side so parsing can't drift. */
export function responseJsonSchema() {
  return {
    type: "object" as const,
    properties: {
      // Structured outputs takes `anyOf` for nullable fields — a JSON Schema
      // `type: ["string", "null"]` union is rejected with a 400.
      part_id: {
        anyOf: [{ type: "string", enum: partIdEnum() }, { type: "null" }],
      },
      grams: {
        anyOf: [{ type: "number" }, { type: "null" }],
      },
      confidence: { type: "string", enum: ["high", "low"] },
      note: { type: "string" },
    },
    required: ["part_id", "grams", "confidence", "note"],
    additionalProperties: false,
  };
}

const rawSchema = z.object({
  part_id: z.string().nullable(),
  grams: z.number().nullable(),
  confidence: z.enum(["high", "low"]),
  note: z.string(),
});

/**
 * Validate a model response into a ScanResult.
 *
 * An id the catalogue doesn't know is dropped rather than passed through — the
 * enum makes that unlikely, but a bad id would otherwise reach `splitForPart`
 * and silently produce an empty dissection split.
 */
export function parseScanResponse(raw: unknown): ScanResult {
  const parsed = rawSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error("The scan came back in an unexpected format.");
  }
  const { part_id, grams, confidence, note } = parsed.data;

  const partId = part_id && getAnimalPart(part_id) ? part_id : null;
  const validGrams =
    grams != null && Number.isFinite(grams) && grams > 0 && grams <= MAX_GRAMS
      ? Math.round(grams)
      : null;

  return {
    partId,
    grams: validGrams,
    // An unknown id means we didn't really identify it, whatever the model said.
    confidence: partId ? confidence : "low",
    note: note.trim(),
  };
}
