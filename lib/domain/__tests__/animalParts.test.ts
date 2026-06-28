import {
  ANIMAL_PARTS,
  getAnimalPart,
  splitForPart,
} from "../animalParts";

describe("ANIMAL_PARTS data integrity", () => {
  it("every composition sums to 1.0", () => {
    for (const p of ANIMAL_PARTS) {
      const sum =
        p.composition.muscle +
        p.composition.bone +
        p.composition.organs +
        p.composition.liver +
        p.composition.veg +
        p.composition.fruits;
      expect(sum).toBeCloseTo(1.0, 5);
    }
  });

  it("ids are unique", () => {
    const ids = ANIMAL_PARTS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("vegetable entries are 100% veg, fruit entries are 100% fruit", () => {
    const veg = ANIMAL_PARTS.filter((p) => p.category === "vegetable");
    const fruit = ANIMAL_PARTS.filter((p) => p.category === "fruit");
    expect(veg.length).toBeGreaterThan(0);
    expect(fruit.length).toBeGreaterThan(0);
    for (const p of veg) expect(p.composition.veg).toBe(1);
    for (const p of fruit) expect(p.composition.fruits).toBe(1);
  });

  it("getAnimalPart resolves a known id and returns undefined for unknown", () => {
    expect(getAnimalPart("chicken_wing")?.label).toBe("Chicken Wing");
    expect(getAnimalPart("veg_carrot")?.label).toBe("Carrot");
    expect(getAnimalPart("fruit_apple")?.label).toBe("Apple");
    expect(getAnimalPart("not_a_part")).toBeUndefined();
  });
});

describe("splitForPart — raw meaty bones", () => {
  it("chicken wing 1000 g → 540 muscle / 460 bone", () => {
    expect(splitForPart("chicken_wing", 1000)).toEqual({
      muscleG: 540,
      boneG: 460,
      organsG: 0,
      liverG: 0,
      vegG: 0,
      fruitsG: 0,
    });
  });

  it("turkey breast 500 g → 430 muscle / 70 bone", () => {
    expect(splitForPart("turkey_breast", 500)).toEqual({
      muscleG: 430,
      boneG: 70,
      organsG: 0,
      liverG: 0,
      vegG: 0,
      fruitsG: 0,
    });
  });
});

describe("splitForPart — organs, liver, boneless", () => {
  it("chicken breast (boneless) 500 g → all muscle", () => {
    const r = splitForPart("chicken_breast_boneless", 500)!;
    expect(r.muscleG).toBe(500);
    expect(r.boneG + r.organsG + r.liverG + r.vegG + r.fruitsG).toBe(0);
  });

  it("beef heart 200 g → all organs (muscle organs tracked under organs in this app)", () => {
    const r = splitForPart("beef_heart", 200)!;
    expect(r.organsG).toBe(200);
    expect(r.muscleG).toBe(0);
  });

  it("chicken liver 100 g → all liver", () => {
    const r = splitForPart("chicken_liver", 100)!;
    expect(r.liverG).toBe(100);
    expect(r.muscleG + r.boneG + r.organsG + r.vegG + r.fruitsG).toBe(0);
  });

  it("beef kidney 250 g → all other organs (not liver)", () => {
    const r = splitForPart("beef_kidney", 250)!;
    expect(r.organsG).toBe(250);
    expect(r.liverG).toBe(0);
  });
});

describe("splitForPart — vegetables and fruits", () => {
  it("carrot 300 g → all veg", () => {
    const r = splitForPart("veg_carrot", 300)!;
    expect(r.vegG).toBe(300);
    expect(r.muscleG + r.boneG + r.organsG + r.liverG + r.fruitsG).toBe(0);
  });

  it("blueberries 150 g → all fruits", () => {
    const r = splitForPart("fruit_blueberry", 150)!;
    expect(r.fruitsG).toBe(150);
    expect(r.muscleG + r.boneG + r.organsG + r.liverG + r.vegG).toBe(0);
  });

  it("apple is not tracked as a vegetable", () => {
    const r = splitForPart("fruit_apple", 100)!;
    expect(r.fruitsG).toBe(100);
    expect(r.vegG).toBe(0);
  });
});

describe("splitForPart — invariants", () => {
  it("six components always sum to total grams", () => {
    for (const totalG of [333, 777, 1234, 5000]) {
      for (const p of ANIMAL_PARTS) {
        const r = splitForPart(p.id, totalG)!;
        expect(r.muscleG + r.boneG + r.organsG + r.liverG + r.vegG + r.fruitsG).toBe(totalG);
      }
    }
  });

  it("returns null when partId is missing or unknown", () => {
    expect(splitForPart(null, 1000)).toBeNull();
    expect(splitForPart(undefined, 1000)).toBeNull();
    expect(splitForPart("nope", 1000)).toBeNull();
  });

  it("returns zeros when total is non-positive", () => {
    const zero = { muscleG: 0, boneG: 0, organsG: 0, liverG: 0, vegG: 0, fruitsG: 0 };
    expect(splitForPart("chicken_wing", 0)).toEqual(zero);
    expect(splitForPart("veg_carrot", -50)).toEqual(zero);
  });
});
