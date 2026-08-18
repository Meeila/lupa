import { ANIMAL_PARTS } from "../../domain/animalParts";
import {
  catalogueLines,
  parseScanResponse,
  partIdEnum,
  responseJsonSchema,
  SYSTEM_PROMPT,
} from "../scanSchema";

const valid = ANIMAL_PARTS[0].id;

describe("catalogue prompt", () => {
  it("lists every catalogue id exactly once", () => {
    const lines = catalogueLines().split("\n");
    expect(lines).toHaveLength(ANIMAL_PARTS.length);
    const ids = lines.map((l) => l.split(" | ")[0]);
    expect(new Set(ids).size).toBe(ANIMAL_PARTS.length);
    for (const part of ANIMAL_PARTS) expect(ids).toContain(part.id);
  });

  it("carries the label so the model sees what the picker shows", () => {
    expect(catalogueLines()).toContain(ANIMAL_PARTS[0].label);
  });

  it("embeds the catalogue in the system prompt", () => {
    expect(SYSTEM_PROMPT).toContain(valid);
  });

  it("constrains part_id to the catalogue, plus null for no match", () => {
    const schema = responseJsonSchema();
    const [stringBranch, nullBranch] = schema.properties.part_id.anyOf;
    expect(stringBranch.enum).toContain(valid);
    expect(stringBranch.enum).toHaveLength(partIdEnum().length);
    expect(nullBranch.type).toBe("null");
    expect(schema.additionalProperties).toBe(false);
  });

  it("uses anyOf rather than a type union, which the API rejects", () => {
    const schema = responseJsonSchema();
    for (const field of [schema.properties.part_id, schema.properties.grams]) {
      expect(Array.isArray(field.anyOf)).toBe(true);
      expect((field as { type?: unknown }).type).toBeUndefined();
    }
  });
});

describe("parseScanResponse", () => {
  const ok = { part_id: valid, grams: 500, confidence: "high", note: "" };

  it("maps a valid response through", () => {
    expect(parseScanResponse(ok)).toEqual({
      partId: valid,
      grams: 500,
      confidence: "high",
      note: "",
    });
  });

  it("drops an id the catalogue doesn't know, rather than passing it on", () => {
    const r = parseScanResponse({ ...ok, part_id: "chicken_hoverboard" });
    expect(r.partId).toBeNull();
    // An unknown id means it wasn't really identified, whatever the model claimed.
    expect(r.confidence).toBe("low");
  });

  it("accepts a null part_id as 'no match'", () => {
    expect(parseScanResponse({ ...ok, part_id: null }).partId).toBeNull();
  });

  it("keeps a missing weight as null rather than guessing", () => {
    expect(parseScanResponse({ ...ok, grams: null }).grams).toBeNull();
  });

  it("rejects nonsense weights", () => {
    expect(parseScanResponse({ ...ok, grams: 0 }).grams).toBeNull();
    expect(parseScanResponse({ ...ok, grams: -20 }).grams).toBeNull();
    expect(parseScanResponse({ ...ok, grams: 999_999 }).grams).toBeNull();
  });

  it("rounds fractional grams", () => {
    expect(parseScanResponse({ ...ok, grams: 499.6 }).grams).toBe(500);
  });

  it("trims the note", () => {
    expect(parseScanResponse({ ...ok, note: "  unsure  " }).note).toBe("unsure");
  });

  it("throws on a malformed response instead of returning an empty fill", () => {
    expect(() => parseScanResponse({ part_id: valid })).toThrow();
    expect(() => parseScanResponse({ ...ok, confidence: "maybe" })).toThrow();
    expect(() => parseScanResponse(null)).toThrow();
    expect(() => parseScanResponse("nope")).toThrow();
  });
});
