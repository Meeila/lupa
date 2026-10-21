import { getAnimalPart } from "../../domain/animalParts";
import { matchCatalogue, normalise, parseGrams } from "../matchCatalogue";

const labelOf = (id: string | null) => (id ? getAnimalPart(id)?.label : null);

describe("normalise", () => {
  it("strips Polish diacritics so OCR mangling still matches", () => {
    expect(normalise("Wątróbka")).toBe("watrobka");
    expect(normalise("Żołądki gęsie")).toBe("zoladki gesie");
    expect(normalise("ŚLEDZIONA")).toBe("sledziona");
  });

  it("collapses punctuation and spacing", () => {
    expect(normalise("Filet   z  piersi,  kurczaka!")).toBe("filet z piersi kurczaka");
  });
});

describe("matchCatalogue — real Polish label wording", () => {
  const cases: [string, string][] = [
    ["Filet z piersi kurczaka 500g", "Chicken Breast"],
    ["Wątróbka drobiowa", "Chicken Liver"],
    ["Serca z kurczaka 0,5 kg", "Chicken Heart"],
    ["Żołądki drobiowe świeże", "Chicken Gizzard"],
    ["Szyje indycze", "Turkey Neck"],
    ["Skrzydełka z kurczaka", "Chicken Wing"],
    ["Wątróbka wieprzowa", "Pork Liver"],
    ["Ozorki wołowe", "Beef Tongue"],
    ["Nerki wieprzowe", "Pork Kidney"],
    ["Żeberka wieprzowe", "Pork Ribs"],
  ];

  it.each(cases)("maps %s → %s", (text, expected) => {
    expect(labelOf(matchCatalogue(text).partId)).toBe(expected);
  });

  it("matches without diacritics, as OCR often returns them", () => {
    expect(labelOf(matchCatalogue("Watrobka drobiowa").partId)).toBe("Chicken Liver");
    expect(labelOf(matchCatalogue("SERCA Z KURCZAKA").partId)).toBe("Chicken Heart");
  });

  it("handles produce, which is a single word rather than animal + part", () => {
    expect(labelOf(matchCatalogue("Marchew 1 kg").partId)).toBe("Carrot");
    expect(labelOf(matchCatalogue("Jabłka Gala").partId)).toBe("Apple");
    expect(labelOf(matchCatalogue("Dynia piżmowa").partId)).toBe("Pumpkin");
  });
});

describe("matchCatalogue — refuses to guess", () => {
  it("returns nothing for an unrelated product", () => {
    const r = matchCatalogue("Mleko UHT 3,2% 1L");
    expect(r.partId).toBeNull();
    expect(r.confidence).toBe("low");
  });

  it("returns nothing for empty or unreadable text", () => {
    expect(matchCatalogue("").partId).toBeNull();
    expect(matchCatalogue("###").partId).toBeNull();
  });

  it("an animal with no cut is low confidence, not a guess", () => {
    const r = matchCatalogue("Kurczak zagrodowy");
    expect(r.partId).toBeNull();
    expect(r.confidence).toBe("low");
    expect(r.note).toContain("chicken");
  });

  it("a cut with no animal is low confidence, not a guess", () => {
    const r = matchCatalogue("Wątróbka świeża");
    expect(r.partId).toBeNull();
    expect(r.confidence).toBe("low");
  });

  it("flags ambiguity instead of coin-flipping between equal candidates", () => {
    // The catalogue carries bone-in and boneless breast under the same label.
    const r = matchCatalogue("Pierś z kurczaka");
    expect(r.confidence).toBe("low");
    expect(r.note.length).toBeGreaterThan(0);
  });

  it("doesn't invent a combination the catalogue lacks", () => {
    const r = matchCatalogue("Mózg z kurczaka");
    expect(r.partId).toBeNull();
    expect(r.note).toContain("catalogue");
  });
});

describe("parseGrams", () => {
  it("reads grams and kilograms", () => {
    expect(parseGrams("Filet 500 g")).toBe(500);
    expect(parseGrams("Filet 500g")).toBe(500);
    expect(parseGrams("Tuszka 1.2kg")).toBe(1200);
  });

  it("handles the Polish decimal comma", () => {
    expect(parseGrams("Serca 0,5 kg")).toBe(500);
    expect(parseGrams("Wołowina 1,25 kg")).toBe(1250);
  });

  it("takes the pack weight, not the nutrition table's per-100g figure", () => {
    // What OCR of a whole label actually looks like.
    expect(
      parseGrams("Filet z piersi kurczaka 500 g\nWartość odżywcza w 100 g: białko 20 g"),
    ).toBe(500);
    expect(parseGrams("Tuszka 1,4 kg\nw 100 g energia 500 kJ")).toBe(1400);
  });

  it("ignores implausible sizes and stray small numbers", () => {
    expect(parseGrams("zawiera 5 g soli")).toBeNull();
    expect(parseGrams("999 kg")).toBeNull();
  });

  it("returns null when no weight is printed", () => {
    expect(parseGrams("Wątróbka drobiowa świeża")).toBeNull();
  });
});

describe("reading a whole packet, not just a phrase", () => {
  // Shop labels carry a brand line, an ingredients list and a nutrition table.
  // Each of these used to be able to supply half a product name.
  const label = (...lines: string[]) => matchCatalogue(lines);

  it("takes the name from the title line, not the ingredients list", () => {
    const m = label(
      "GOSPODARSTWO DROBIOWE",
      "Udo z indyka bez kości",
      "Skład: mięso z indyka, serca indycze",
      "Wartość odżywcza w 100 g: 165 kcal",
    );
    expect(m.partId).toBe("turkey_thigh_boneless");
    expect(m.confidence).toBe("high");
  });

  it("still joins a name split across two lines", () => {
    const m = label("Udo z indyka", "bez kości", "Masa netto 1,2 kg");
    expect(m.partId).toBe("turkey_thigh_boneless");
  });

  it("does not let a brand name decide the animal", () => {
    const m = label("Kurza Zagroda", "Żwacz wołowy", "Masa netto 500 g");
    expect(m.partId).toBe("beef_tripe");
  });

  it("reads the new cuts", () => {
    expect(label("Policzki wołowe", "0,5 kg").partId).toBe("beef_cheek");
    expect(label("Policzki wieprzowe mrożone").partId).toBe("pork_cheek");
    expect(label("Tchawica wołowa susz").partId).toBe("beef_trachea");
    expect(label("Uszy wieprzowe").partId).toBe("pork_ear");
  });

  it("reads fish by species", () => {
    expect(label("Szprotki bałtyckie", "1 kg").partId).toBe("fish_sprat");
    expect(label("Dorsz filet bez skóry").partId).toBe("fish_cod");
    expect(label("Łosoś atlantycki, filet").partId).toBe("fish_salmon");
  });

  it("tells a whole egg from a shelled one", () => {
    expect(label("Jaja całe ze skorupką").partId).toBe("egg_whole");
    expect(label("Jaja bez skorupki, mrożone").partId).toBe("egg_no_shell");
  });
});

describe("parseGrams on a real packet", () => {
  it("prefers the declared net weight over anything else printed", () => {
    expect(parseGrams(["Udo z kurczaka", "Masa netto: 0,75 kg", "Opakowanie 2 kg"])).toBe(750);
  });

  it("ignores the nutrition table", () => {
    expect(parseGrams(["Serca indycze 400 g", "Wartość odżywcza w 100 g", "Białko 16 g"])).toBe(400);
  });

  it("ignores a price per kilo", () => {
    expect(parseGrams(["Wołowina gulaszowa", "500 g", "Cena za 1 kg: 39,99 zł"])).toBe(500);
  });

  it("multiplies a multipack out", () => {
    expect(parseGrams(["Szprotki mrożone", "4 x 250 g"])).toBe(1000);
  });

  it("still reads a plain weight when nothing is marked", () => {
    expect(parseGrams(["Kurczak cały", "1,4 kg"])).toBe(1400);
  });
});
