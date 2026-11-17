import { matchCatalogue, parseGrams } from "../matchCatalogue";

/**
 * Labels as Polish shops print them, a line per recognised line.
 *
 * Written after the matcher scored 15 of the first 24 here: every one of
 * these is a way a real packet is worded that it used to get wrong or could
 * plausibly get wrong — a name wrapped over two lines, "filet" used for a
 * boned thigh, the shop's word for a cut ("pałki", "porcja rosołowa"), small
 * print that happens to contain a cut's letters.
 */
const LABELS: [string[], string | null, number | null][] = [
  // A name in large type wraps, and each line is recognised on its own.
  [["KRAINA MIĘS", "PODUDZIE", "Z KURCZAKA", "świeże, klasa A", "Mięso drobiowe", "0,652 kg"], "chicken_drumstick", 652],
  [["Wątroba", "wieprzowa", "Kraj uboju: Polska", "0,412 kg"], "pork_liver", 412],
  [["Serca", "z kurczaka", "Mięso drobiowe podroby", "400 g"], "chicken_heart", 400],
  [["Filet z piersi", "kaczki", "ze skórą", "400g"], "duck_breast_boneless", 400],

  // "Filet" and "mięso z" say boned, not breast.
  [["Kraina Mięs", "Filet z uda kurczaka", "bez skóry i kości", "Masa netto: 500 g"], "chicken_thigh_boneless", 500],
  [["RZEŹNIK", "Mięso z uda indyka", "produkt drobiowy", "e 600 g"], "turkey_thigh_boneless", 600],
  [["Trybowane mięso z podudzia kurczaka", "450 g"], "chicken_drumstick_boneless", 450],
  [["Filet z kurczaka", "Głównie z polskich hodowli", "650 g"], "chicken_breast_boneless", 650],
  [["Sokołów", "Polędwiczki z kurczaka", "400 g"], "chicken_breast_boneless", 400],
  [["Filet z dorsza", "bez skóry", "300 g"], "fish_cod", 300],

  // The shop's own words for a cut.
  [["Pałki z kurczaka", "świeże", "1,05 kg"], "chicken_drumstick", 1050],
  [["Kurczak zagrodowy", "Podudzia z kurczaka zagrodowego", "bez antybiotyków", "600 g"], "chicken_drumstick", 600],
  [["Podudzie z indyka", "1,3 kg"], "turkey_leg", 1300],
  [["Noga z kaczki", "Kaczka francuska Barbarie", "2 szt.", "0,720 kg"], "duck_leg", 720],
  [["UDKA Z KACZKI", "mrożone", "800 g"], "duck_leg", 800],
  [["Noga z kurczaka", "1,1 kg"], "chicken_leg", 1100],
  [["Ćwiartka tylna z kurczaka", "1,234 kg"], "chicken_leg_quarter", 1234],
  [["Porcja rosołowa z kurczaka", "1 kg"], "chicken_rib_cage", 1000],
  [["Korpus z kaczki", "900 g"], "duck_frame", 900],
  [["Indyk", "Udziec z indyka bez kości", "mięso drobiowe świeże", "0,9 kg"], "turkey_thigh_boneless", 900],
  [["Udziec wołowy", "kl. I", "0,8 kg"], "beef_leg", 800],
  [["Nóżki wieprzowe", "1,4 kg"], "pork_feet", 1400],
  [["Żeberka wieprzowe", "paski", "700 g"], "pork_ribs", 700],
  [["Karkówka wieprzowa b/k", "plastry", "0,6 kg"], "pork_neck_meat", 600],
  [["Wołowina", "Mięso gulaszowe wołowe", "500g"], "beef_stew", 500],
  [["Tuszka z kurczaka", "1,8 kg"], "chicken_whole", 1800],

  // "Drobiowe" is a category; the bird named on the label decides.
  [["Żołądki drobiowe", "z indyka", "500 g"], "turkey_gizzard", 500],
  [["Wątróbka drobiowa", "500 g"], "chicken_liver", 500],
  [["Szyje z indyka", "Mięso drobiowe - elementy z indyka", "1,1 kg"], "turkey_neck", 1100],

  // Small print whose letters used to be mistaken for a cut or for produce.
  [["Nasz kurczak", "Szyjki z kurczaka", "Opakowanie uszkodzone zwrócić", "500 g"], "chicken_neck_skin", 500],
  [["Łopatka wieprzowa", "Nie spożywać, jeśli opakowanie jest uszkodzone", "0,7 kg"], "pork_shoulder", 700],
  [["Schab wieprzowy bez kości", "Może zawierać: seler, gorczycę", "0,5 kg"], "pork_loin", 500],
  [["Skrzydła z kurczaka", "Produkt głównie z polskich hodowli", "750 g"], "chicken_wing", 750],

  // Produce, when no meat is named.
  [["Marchew", "polska, kl. I", "1 kg"], "veg_carrot", 1000],
  [["Jabłka Ligol", "750 g"], "fruit_apple", 750],
];

describe("Polish labels as shops print them", () => {
  it.each(LABELS)("%j", (lines, partId, grams) => {
    expect(matchCatalogue(lines).partId).toBe(partId);
    expect(parseGrams(lines)).toBe(grams);
  });
});

describe("a misread letter", () => {
  it("still finds a long word with one letter wrong", () => {
    expect(matchCatalogue(["PODUDZIE", "Z KURCZAXA"]).partId).toBe("chicken_drumstick");
    expect(matchCatalogue(["Wątrobka z kurczoka"]).partId).toBe("chicken_liver");
  });

  it("does not stretch a short word", () => {
    // "uda" with a letter wrong is too many other words to trust.
    expect(matchCatalogue(["Uta z kurczaka"]).reason).toBe("animal_only");
  });
});

describe("when the label does not say bone-in or boneless", () => {
  it("starts from boneless for breast, which is how it is sold, and flags it", () => {
    const match = matchCatalogue(["Pierś z kurczaka", "500 g"]);
    expect(match.partId).toBe("chicken_breast_boneless");
    expect(match.confidence).toBe("low");
    expect(match.reason).toBe("ambiguous");
  });

  it("takes a leg cut as bone-in without fuss — shops only remark on a missing bone", () => {
    const match = matchCatalogue(["Podudzie z kurczaka"]);
    expect(match.partId).toBe("chicken_drumstick");
    expect(match.confidence).toBe("high");
    expect(matchCatalogue(["Udo z kurczaka", "500 g"]).partId).toBe("chicken_thigh");
  });

  it("is sure once the label says", () => {
    expect(matchCatalogue(["Pierś z kurczaka", "z kością"]).confidence).toBe("high");
    expect(matchCatalogue(["Podudzie z kurczaka b/k"]).partId).toBe("chicken_drumstick_boneless");
  });
});

describe("weights on a real packet", () => {
  it("ignores the nutrition table's rows", () => {
    expect(
      parseGrams(["Wartość odżywcza w 100 g", "100 g", "tłuszcz 21 g", "białko 25 g", "sól 0,2 g", "500 g"]),
    ).toBe(500);
  });

  it("ignores a price per kilo", () => {
    expect(parseGrams(["Cena za 1 kg", "21,99 zł/kg", "za 1 kg", "0,845 kg"])).toBe(845);
  });

  it("reads a scale sticker's heading and figure from separate lines", () => {
    expect(parseGrams(["Waga netto (kg)", "0,652", "Cena jedn. 21,99"])).toBe(652);
  });

  it("takes a lone 100 g only when there is nothing else", () => {
    expect(parseGrams(["100 g"])).toBe(100);
    expect(parseGrams(["100 g", "650 g"])).toBe(650);
  });
});
