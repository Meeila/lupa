import en from "../en";
import pl from "../pl";

type Tree = { [k: string]: string | Tree };

function flatten(tree: Tree, prefix = ""): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") out[path] = v;
    else Object.assign(out, flatten(v, path));
  }
  return out;
}

/**
 * English pluralises with _one/_other; Polish with _one/_few/_many. Comparing
 * raw keys would flag that as a mismatch, so compare the logical key instead.
 */
const PLURAL_SUFFIX = /_(zero|one|two|few|many|other)$/;
const logical = (k: string) => k.replace(PLURAL_SUFFIX, "");

const EN = flatten(en as Tree);
const PL = flatten(pl as Tree);

const logicalKeys = (r: Record<string, string>) => new Set(Object.keys(r).map(logical));

describe("translation parity", () => {
  it("Polish covers every English key", () => {
    const missing = [...logicalKeys(EN)].filter((k) => !logicalKeys(PL).has(k));
    expect(missing).toEqual([]);
  });

  it("Polish has no keys English doesn't", () => {
    const extra = [...logicalKeys(PL)].filter((k) => !logicalKeys(EN).has(k));
    expect(extra).toEqual([]);
  });

  it("every plural key has the forms its language needs", () => {
    // Polish genuinely needs _few and _many; a translator who copies the
    // English shape gets "5 dzień" without this.
    for (const k of new Set(Object.keys(EN).filter((x) => PLURAL_SUFFIX.test(x)).map(logical))) {
      expect(Object.keys(EN)).toEqual(expect.arrayContaining([`${k}_one`, `${k}_other`]));
      expect(Object.keys(PL)).toEqual(
        expect.arrayContaining([`${k}_one`, `${k}_few`, `${k}_many`]),
      );
    }
  });

  it("matching keys interpolate the same variables", () => {
    const vars = (s: string) => (s.match(/\{\{(\w+)\}\}/g) ?? []).sort();
    for (const [k, enText] of Object.entries(EN)) {
      const plText = PL[k] ?? PL[`${logical(k)}_many`] ?? PL[`${logical(k)}_one`];
      if (!plText) continue;
      expect({ key: k, vars: vars(plText) }).toEqual({ key: k, vars: vars(enText) });
    }
  });

  it("no string is left untranslated by accident", () => {
    // Identical text is legitimate when there is nothing to translate: units,
    // proper nouns, and strings that are mostly interpolation such as
    // "{{current}} / {{target}} kg". Judge only the prose that remains.
    const prose = (s: string) => s.replace(/\{\{\w+\}\}/g, "").replace(/[^\p{L}]/gu, "");
    const suspicious = Object.entries(EN).filter(
      ([k, v]) => PL[k] === v && prose(v).length > 12 && !/^Lupa/.test(v),
    );
    expect(suspicious.map(([k]) => k)).toEqual([]);
  });
});
