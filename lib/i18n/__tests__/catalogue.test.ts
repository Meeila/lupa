import { ANIMAL_PARTS } from "../../domain/animalParts";
import { CATALOGUE_PL } from "../catalogue.pl";
import { partText } from "../catalogue";

describe("Polish catalogue", () => {
  it("translates every product in the catalogue", () => {
    const untranslated = ANIMAL_PARTS.filter((p) => !CATALOGUE_PL[p.id]).map((p) => p.id);
    expect(untranslated).toEqual([]);
  });

  it("has no entries for products that no longer exist", () => {
    const ids = new Set(ANIMAL_PARTS.map((p) => p.id));
    expect(Object.keys(CATALOGUE_PL).filter((id) => !ids.has(id))).toEqual([]);
  });

  it("keeps the note whenever the English has one", () => {
    // A note disambiguates otherwise identical names — two "Pierś z kurczaka"
    // differ only by "z kością" / "bez kości", so dropping it merges them.
    const lost = ANIMAL_PARTS.filter((p) => p.note && !CATALOGUE_PL[p.id]?.note).map((p) => p.id);
    expect(lost).toEqual([]);
  });

  it("leaves names distinguishable where English relies on the note", () => {
    const seen = new Map<string, string[]>();
    for (const p of ANIMAL_PARTS) {
      const { label, note } = partText(p, "pl");
      const key = `${label}|${note ?? ""}`;
      seen.set(key, [...(seen.get(key) ?? []), p.id]);
    }
    expect([...seen.entries()].filter(([, ids]) => ids.length > 1)).toEqual([]);
  });

  it("falls back to English for other languages", () => {
    const part = ANIMAL_PARTS[0];
    expect(partText(part, "en")).toEqual({ label: part.label, note: part.note });
  });
});
