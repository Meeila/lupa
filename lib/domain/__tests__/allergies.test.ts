import { ANIMAL_PARTS } from "../animalParts";
import { ALLERGEN_ANIMALS, isAllergen, parseAllergens } from "../allergies";

describe("parseAllergens", () => {
  it("reads the animal keys the pills store", () => {
    expect(parseAllergens(["beef", "chicken"])).toEqual(["chicken", "beef"]);
  });

  it("keeps allergies saved as free text before the pills existed", () => {
    expect(parseAllergens(["kurczak"])).toEqual(["chicken"]);
    expect(parseAllergens(["Wołowina"])).toEqual(["beef"]);
    expect(parseAllergens(["indyk", "jagnięcina"])).toEqual(["turkey", "lamb"]);
  });

  it("drops what it cannot map instead of guessing", () => {
    // The actual typo from testing: it matches nothing, so it means nothing.
    expect(parseAllergens(["kurcxak", "gluten", ""])).toEqual([]);
  });

  it("does not repeat an animal named twice", () => {
    expect(parseAllergens(["chicken", "kurczak", "kurczaka"])).toEqual(["chicken"]);
  });

  it("returns animals in catalogue order, whatever order they were stored in", () => {
    expect(parseAllergens(["beef", "duck", "chicken"])).toEqual(["chicken", "duck", "beef"]);
  });
});

describe("isAllergen", () => {
  it("flags every product from an allergen animal", () => {
    const chicken = ANIMAL_PARTS.filter((p) => p.animal === "chicken");
    expect(chicken.length).toBeGreaterThan(0);
    expect(chicken.every((p) => isAllergen(p, ["chicken"]))).toBe(true);
  });

  it("leaves other animals and produce alone", () => {
    const flagged = ANIMAL_PARTS.filter((p) => isAllergen(p, ["chicken"]));
    expect(flagged.every((p) => p.animal === "chicken")).toBe(true);
    expect(ANIMAL_PARTS.filter((p) => p.animal === "vegetable").some((p) => isAllergen(p, ["chicken"]))).toBe(false);
  });

  it("offers only animals the catalogue actually sells", () => {
    const sold = new Set(ANIMAL_PARTS.map((p) => p.animal));
    expect(ALLERGEN_ANIMALS.every((a) => sold.has(a))).toBe(true);
  });
});
