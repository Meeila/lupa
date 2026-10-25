import { draftFromScan, draftGrams, draftSplit, gramsToText, statusOf } from "../scanDrafts";

const scan = (
  partId: string | null,
  grams: number | null,
  confidence: "high" | "low" = "high",
  language = "pl",
) =>
  draftFromScan(
    { partId, grams, confidence, reason: confidence === "low" ? "ambiguous" : null },
    language,
  );

describe("draftFromScan", () => {
  it("carries the scan's guess into an editable row", () => {
    const d = scan("chicken_thigh", 1200);
    expect(d.partId).toBe("chicken_thigh");
    expect(d.gramsText).toBe("1,2");
    expect(d.confidence).toBe("high");
  });

  it("leaves the weight blank when the label had none", () => {
    expect(scan("beef_liver", null).gramsText).toBe("");
  });

  it("keeps the reason so the row can say why it is unsure", () => {
    expect(scan(null, 500, "low").reason).toBe("ambiguous");
  });

  it("gives every row its own key", () => {
    expect(scan("beef_liver", 300).key).not.toBe(scan("beef_liver", 300).key);
  });
});

describe("gramsToText", () => {
  it("shows round kilos as kilos", () => {
    expect(gramsToText(1000, "pl")).toBe("1");
    expect(gramsToText(1500, "pl")).toBe("1,5");
  });

  it("writes the decimal the way the language does", () => {
    // The text lands in a field the user edits, and the keyboard they get
    // offers one separator or the other.
    expect(gramsToText(1500, "pl")).toBe("1,5");
    expect(gramsToText(1500, "en")).toBe("1.5");
  });

  it("leaves anything else in grams", () => {
    expect(gramsToText(450, "pl")).toBe("450");
    expect(gramsToText(1234, "en")).toBe("1234");
  });
});

describe("draftGrams", () => {
  const withText = (text: string) => ({ ...scan(null, null), gramsText: text });

  it("reads grams and kilos from the same field", () => {
    expect(draftGrams(withText("450"))).toBe(450);
    expect(draftGrams(withText("1,5"))).toBe(1500);
    expect(draftGrams(withText("2"))).toBe(2000);
  });

  it("accepts a dot as well as a comma", () => {
    expect(draftGrams(withText("0.75"))).toBe(750);
  });

  it("rejects what cannot be a weight", () => {
    expect(draftGrams(withText(""))).toBeNull();
    expect(draftGrams(withText("  "))).toBeNull();
    expect(draftGrams(withText("0"))).toBeNull();
    expect(draftGrams(withText("-2"))).toBeNull();
    expect(draftGrams(withText("abc"))).toBeNull();
  });

  it("survives a half-typed number", () => {
    expect(draftGrams(withText("1,"))).toBe(1000);
  });
});

describe("draftSplit", () => {
  it("splits a bone-in cut into meat and bone", () => {
    const split = draftSplit({ ...scan("chicken_thigh", 1000) })!;
    expect(split.muscleG + split.boneG).toBe(1000);
    expect(split.boneG).toBeGreaterThan(0);
  });

  it("has nothing to split without a weight", () => {
    expect(draftSplit({ ...scan("chicken_thigh", null) })).toBeNull();
  });
});

describe("statusOf", () => {
  it("counts what would be saved", () => {
    const s = statusOf([scan("chicken_thigh", 1000), scan("beef_liver", 300)]);
    expect(s.ready).toHaveLength(2);
    expect(s.totalGrams).toBe(1300);
    expect(s.missingWeight).toHaveLength(0);
  });

  it("blocks a row with no weight, and only that row", () => {
    const s = statusOf([scan("chicken_thigh", 1000), scan("beef_liver", null)]);
    expect(s.ready).toHaveLength(1);
    expect(s.missingWeight).toHaveLength(1);
    expect(s.totalGrams).toBe(1000);
  });

  it("lets a weight without a product through, but names it", () => {
    const s = statusOf([scan(null, 800)]);
    expect(s.ready).toHaveLength(1);
    expect(s.missingProduct).toHaveLength(1);
  });

  it("treats a product that no longer exists as missing", () => {
    const s = statusOf([scan("chicken_wormhole", 800)]);
    expect(s.missingProduct).toHaveLength(1);
  });

  it("has nothing to say about an empty list", () => {
    expect(statusOf([])).toEqual({
      ready: [],
      missingWeight: [],
      missingProduct: [],
      totalGrams: 0,
    });
  });
});
