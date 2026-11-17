import { matchCatalogue, parseGrams } from "../matchCatalogue";

/**
 * Real Apple Vision output, not hand-typed strings.
 *
 * Captured by running VNRecognizeTextRequest (revision 3, accurate) on Polish
 * label images blurred, tilted, shaded and shrunk to 300×140 to stand in for a
 * phone photo. Note the lost diacritics — "mieso", "schlodzone" — which is what
 * on-device OCR actually hands the matcher, and why it strips them itself.
 */
const VISION_OUTPUT: { text: string; partId: string | null; grams: number }[] = [
  {
    text: "SOKOŁÓW - PRODUKT POLSKI / Filet z piersi kurczaka / mieso świeże, schlodzone / 500 g",
    partId: "chicken_breast_boneless",
    grams: 500,
  },
  {
    text: "SOKOŁÓW - PRODUKT POLSKI / Wątróbka drobiowa / podroby świeże / Masa netto 0,5 kg",
    partId: "chicken_liver",
    grams: 500,
  },
  {
    text: "SOKOŁÓW - PRODUKT POLSKI / Serca z kurczaka / opakowanie tackowe / 400 g",
    partId: "chicken_heart",
    grams: 400,
  },
  {
    text: "SOKOŁÓW - PRODUKT POLSKI / Udo z indyka bez kości / mieso świeże / 1,2 kg",
    partId: "turkey_thigh_boneless",
    grams: 1200,
  },
  {
    text: "SOKOŁÓW - PRODUKT POLSKI / Żołądki kurczaka / oczyszczone / 0,6 kg",
    partId: "chicken_gizzard",
    grams: 600,
  },
  {
    text: "SOKOŁÓW - PRODUKT POLSKI / Łopatka wieprzowa / bez kości, bez skóry / 800 g",
    partId: "pork_shoulder",
    grams: 800,
  },
];

describe("matching real on-device OCR output", () => {
  it.each(VISION_OUTPUT)("maps $partId", ({ text, partId }) => {
    expect(matchCatalogue(text).partId).toBe(partId);
  });

  it.each(VISION_OUTPUT)("reads $grams g", ({ text, grams }) => {
    expect(parseGrams(text)).toBe(grams);
  });
});

describe("bone-in or boneless, from the label's own words", () => {
  it("reads 'bez kości' as boneless", () => {
    expect(matchCatalogue("Udo z kurczaka bez kości").partId).toBe("chicken_thigh_boneless");
  });

  it("reads 'z kością' as bone-in", () => {
    expect(matchCatalogue("Udo z kurczaka z kością").partId).toBe("chicken_thigh");
  });

  it("does not mistake 'bez kości' for 'z kości'", () => {
    // "z kosci" sits inside "bez kosci"; order of the checks is what prevents this.
    expect(matchCatalogue("Pierś z indyka bez kości").partId).toBe("turkey_breast_boneless");
  });

  it("treats a filet as boneless without being told", () => {
    expect(matchCatalogue("Filet z piersi kurczaka").partId).toBe("chicken_breast_boneless");
  });

  it("reads a plain leg cut as bone-in, since only a missing bone gets printed", () => {
    const m = matchCatalogue("Udo z kurczaka");
    expect(m.partId).toBe("chicken_thigh");
    expect(m.confidence).toBe("high");
  });

  it("still asks about breast, which is sold both ways under one name", () => {
    expect(matchCatalogue("Pierś z kurczaka").confidence).toBe("low");
  });

  it("stays confident when the result is settled", () => {
    expect(matchCatalogue("Udo z kurczaka bez kości").confidence).toBe("high");
  });
});
