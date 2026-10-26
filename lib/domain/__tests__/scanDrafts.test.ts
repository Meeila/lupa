import {
  draftFromScan,
  draftGrams,
  draftSplit,
  gramsToText,
  isBlank,
  previewTargets,
  statusOf,
} from "../scanDrafts";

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

describe("the row waiting to be filled in", () => {
  const blank = () => ({ ...scan(null, null), gramsText: "" });

  it("is blank until it holds a product or a weight", () => {
    expect(isBlank(blank())).toBe(true);
    expect(isBlank({ ...blank(), partId: "beef_liver" })).toBe(false);
    expect(isBlank({ ...blank(), gramsText: "300" })).toBe(false);
    expect(isBlank({ ...blank(), gramsText: "  " })).toBe(true);
  });

  it("neither saves nor blocks the save", () => {
    const s = statusOf([scan("beef_liver", 300), blank()]);
    expect(s.ready).toHaveLength(1);
    expect(s.missingWeight).toHaveLength(0);
    expect(s.totalGrams).toBe(300);
  });

  it("a half-filled row still blocks", () => {
    const s = statusOf([{ ...blank(), partId: "beef_liver" }]);
    expect(s.ready).toHaveLength(0);
    expect(s.missingWeight).toHaveLength(1);
  });
});

describe("previewTargets", () => {
  const saved = { muscleG: 1000, boneG: 200, organsG: 0, liverG: 0, vegG: 0, fruitsG: 0 };
  const targets = { muscleG: 3465, boneG: 630, organsG: 315, liverG: 315, vegG: 1260, fruitsG: 315 };
  const row = (rows: ReturnType<typeof previewTargets>, key: string) =>
    rows.find((r) => r.key === key)!;

  it("adds what the list would contribute to what is already bought", () => {
    // A bone-in chicken thigh is roughly four-fifths meat, one-fifth bone.
    const rows = previewTargets([scan("chicken_thigh", 1000)], saved, targets);
    expect(row(rows, "muscleG").savedG).toBe(1000);
    expect(row(rows, "muscleG").addingG).toBeGreaterThan(700);
    expect(row(rows, "muscleG").totalG).toBe(
      row(rows, "muscleG").savedG + row(rows, "muscleG").addingG,
    );
    expect(row(rows, "boneG").addingG).toBeGreaterThan(0);
  });

  it("marks a row done once the target is reached", () => {
    const rows = previewTargets([scan("beef_liver", 400)], saved, targets);
    expect(row(rows, "liverG").done).toBe(true);
    expect(row(rows, "muscleG").done).toBe(false);
  });

  it("counts a target of zero as nothing left to buy", () => {
    const rows = previewTargets([], saved, { ...targets, fruitsG: 0 });
    expect(row(rows, "fruitsG").done).toBe(true);
  });

  it("ignores rows that cannot be saved yet", () => {
    const rows = previewTargets([scan("chicken_thigh", null)], saved, targets);
    expect(row(rows, "muscleG").addingG).toBe(0);
  });

  it("covers every row the plan tracks", () => {
    expect(previewTargets([], saved, targets)).toHaveLength(6);
  });
});
