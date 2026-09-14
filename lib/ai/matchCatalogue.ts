import { ANIMAL_PARTS, type AnimalPart } from "../domain/animalParts";

/**
 * Maps free text off a label onto the catalogue.
 *
 * Labels here are Polish; the catalogue is English and named "{Animal} {Part}"
 * ("Chicken Thigh", "Turkey Neck"). That decomposition is what makes this
 * tractable: instead of 95 phrase translations we need ~10 animal words and
 * ~30 part words, combined at match time. Produce is single-word so it maps
 * straight to an entry.
 */

/** Lowercase, strip Polish diacritics, collapse punctuation — OCR mangles both sides. */
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/ą/g, "a").replace(/ć/g, "c").replace(/ę/g, "e").replace(/ł/g, "l")
    .replace(/ń/g, "n").replace(/ó/g, "o").replace(/ś/g, "s").replace(/[żź]/g, "z")
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Polish (and English) words → the catalogue's animal key. Stems, so inflections match. */
const ANIMAL_TERMS: [string, AnimalPart["animal"]][] = [
  ["kurczak", "chicken"], ["kurcze", "chicken"], ["kura", "chicken"], ["kurze", "chicken"],
  ["chicken", "chicken"],
  // "drobiowy/drób" is poultry-generic; chicken is far and away the likeliest.
  ["drobiow", "chicken"], ["drob", "chicken"], ["poultry", "chicken"],
  ["indyk", "turkey"], ["indycz", "turkey"], ["turkey", "turkey"],
  ["kacz", "duck"], ["duck", "duck"],
  ["ges", "goose"], ["gesi", "goose"], ["goose", "goose"],
  ["krolik", "rabbit"], ["krolicz", "rabbit"], ["rabbit", "rabbit"],
  ["jagniec", "lamb"], ["jagnie", "lamb"], ["baranin", "lamb"], ["lamb", "lamb"],
  ["wieprzow", "pork"], ["pork", "pork"],
  ["wolow", "beef"], ["beef", "beef"],
];

/** Polish (and English) words → a word that appears in the catalogue label. */
const PART_TERMS: [string, string][] = [
  ["piers", "breast"], ["filet", "breast"], ["breast", "breast"],
  ["udko", "thigh"], ["udka", "thigh"], ["udo", "thigh"], ["uda", "thigh"], ["thigh", "thigh"],
  ["podudzie", "leg"], ["noga", "leg"], ["nogi", "leg"], ["leg", "leg"],
  ["cwiartka", "quarter"], ["quarter", "quarter"],
  ["skrzyd", "wing"], ["wing", "wing"],
  ["szyj", "neck"], ["kark", "neck"], ["neck", "neck"],
  ["grzbiet", "back"], ["kregoslup", "back"], ["back", "back"],
  ["korpus", "frame"], ["frame", "frame"], ["tuszka", "whole"], ["caly", "whole"], ["cala", "whole"],
  ["whole", "whole"],
  ["lapk", "foot"], ["lapy", "foot"], ["nozki", "foot"], ["foot", "foot"], ["feet", "feet"],
  ["glow", "head"], ["head", "head"],
  ["watrob", "liver"], ["liver", "liver"],
  ["serc", "heart"], ["heart", "heart"],
  ["zoladk", "gizzard"], ["gizzard", "gizzard"],
  ["nerk", "kidney"], ["kidney", "kidney"],
  ["pluc", "lung"], ["lung", "lung"],
  ["sledzion", "spleen"], ["spleen", "spleen"],
  ["trzustk", "pancreas"], ["pancreas", "pancreas"],
  ["mozg", "brain"], ["mozdzek", "brain"], ["brain", "brain"],
  ["ozor", "tongue"], ["tongue", "tongue"],
  ["flak", "tripe"], ["zwacz", "tripe"], ["tripe", "tripe"],
  ["zeber", "ribs"], ["zebra", "ribs"], ["rib", "rib"],
  ["schab", "loin"], ["loin", "loin"],
  ["poledwic", "tenderloin"], ["tenderloin", "tenderloin"],
  ["lopatk", "shoulder"], ["shoulder", "shoulder"],
  ["szynk", "ham"], ["ham", "ham"],
  ["ogon", "tails"], ["tail", "tails"],
  ["gulaszow", "stew"], ["stew", "stew"],
  ["lata", "flank"], ["flank", "flank"],
  ["zrazow", "round"], ["round", "round"],
];

/** Produce is single-word, so these point straight at a catalogue label. */
const PRODUCE_TERMS: [string, string][] = [
  ["marchew", "carrot"], ["carrot", "carrot"],
  ["jablk", "apple"], ["apple", "apple"],
  ["banan", "banana"], ["banana", "banana"],
  ["brokul", "broccoli"], ["broccoli", "broccoli"],
  ["dynia", "pumpkin"], ["dyni", "pumpkin"], ["pumpkin", "pumpkin"],
  ["burak", "beetroot"], ["beetroot", "beetroot"],
  ["szpinak", "spinach"], ["spinach", "spinach"],
  ["ogork", "cucumber"], ["ogorek", "cucumber"], ["cucumber", "cucumber"],
  ["cukini", "zucchini"], ["zucchini", "zucchini"],
  ["truskawk", "strawberries"], ["strawberr", "strawberries"],
  ["malin", "raspberries"], ["raspberr", "raspberries"],
  ["borowk", "blueberries"], ["jagod", "blueberries"], ["blueberr", "blueberries"],
  ["arbuz", "watermelon"], ["watermelon", "watermelon"],
  ["gruszk", "pear"], ["pear", "pear"],
  ["mango", "mango"],
  ["jarmuz", "kale"], ["kale", "kale"],
  ["seler", "celery"], ["celery", "celery"],
  ["fasolk", "green beans"], ["green bean", "green beans"],
  ["batat", "sweet potato"], ["sweet potato", "sweet potato"],
];

/** Why a match is unsure — a code the UI translates, where `note` is English for logs and tests. */
export type MatchReason =
  | "no_text"
  | "unrecognised"
  | "animal_only"
  | "part_only"
  | "not_in_catalogue"
  | "ambiguous";

export type CatalogueMatch = {
  partId: string | null;
  confidence: "high" | "low";
  reason: MatchReason | null;
  /** Why it landed where it did — surfaced to the user when confidence is low. */
  note: string;
};

/** Which catalogue animal a free-text word refers to, if any ("kurczak" → chicken). */
export function animalFromText(text: string): AnimalPart["animal"] | null {
  return findTerm(normalise(text), ANIMAL_TERMS);
}

/**
 * Picks between a bone-in and a boneless candidate using the label's own words.
 *
 * Works on normalised text, so "bez kości" arrives as "bez kosci". Boneless is
 * tested first because "z kosci" is a substring of "bez kosci" — checking
 * bone-in first would read "without bone" as "with bone". A filet is boneless
 * by definition, so that word settles it too.
 */
function byBone(candidates: AnimalPart[], hay: string): AnimalPart | null {
  const boneless = /\bbez kosc|\bfilet|\bfillet|\bboneless\b/.test(hay);
  const boneIn = !boneless && /(^|\s)z kosci[ae]\b|\bbone ?in\b/.test(hay);
  if (!boneless && !boneIn) return null;
  const want = boneless ? "boneless_meat" : "raw_meaty_bone";
  const hits = candidates.filter((c) => c.category === want);
  return hits.length === 1 ? hits[0] : null;
}

function findTerm<T>(haystack: string, terms: [string, T][]): T | null {
  for (const [term, value] of terms) {
    if (haystack.includes(term)) return value;
  }
  return null;
}

/** Grams from label text: "500 g", "0,5 kg", "1.2kg". Polish uses a decimal comma. */
export function parseGrams(text: string): number | null {
  const candidates: number[] = [];
  for (const m of text.matchAll(/(\d+(?:[.,]\d+)?)\s*(kg|g)\b/gi)) {
    const value = parseFloat(m[1].replace(",", "."));
    if (!Number.isFinite(value)) continue;
    const grams = m[2].toLowerCase() === "kg" ? value * 1000 : value;
    if (grams >= 20 && grams <= 50_000) candidates.push(Math.round(grams));
  }
  if (candidates.length === 0) return null;
  // A full label also carries a "w 100 g" nutrition table. The pack weight is
  // reliably the largest weight printed, so take that rather than the first.
  return Math.max(...candidates);
}

/**
 * Best catalogue entry for some label text.
 *
 * Returns low confidence rather than guessing when the text names an animal but
 * no part, or when several entries fit equally well (the catalogue has two
 * "Chicken Breast" rows, bone-in and boneless).
 */
export function matchCatalogue(text: string): CatalogueMatch {
  const hay = normalise(text);
  if (!hay) return { partId: null, confidence: "low", reason: "no_text", note: "No readable text on the label." };

  const produce = findTerm(hay, PRODUCE_TERMS);
  if (produce) {
    const hit = ANIMAL_PARTS.find((p) => normalise(p.label) === normalise(produce));
    if (hit) return { partId: hit.id, confidence: "high", reason: null, note: "" };
  }

  const animal = findTerm(hay, ANIMAL_TERMS);
  const part = findTerm(hay, PART_TERMS);

  if (!animal && !part) {
    return { partId: null, confidence: "low", reason: "unrecognised", note: "Couldn't tell what this is from the label." };
  }
  if (animal && !part) {
    return {
      partId: null,
      confidence: "low",
      reason: "animal_only",
      note: `Read "${animal}" but not which cut — pick the product below.`,
    };
  }
  if (!animal && part) {
    return {
      partId: null,
      confidence: "low",
      reason: "part_only",
      note: `Read "${part}" but not which animal — pick the product below.`,
    };
  }

  const candidates = ANIMAL_PARTS.filter(
    (p) => p.animal === animal && normalise(p.label).split(" ").includes(part!),
  );
  if (candidates.length === 0) {
    return {
      partId: null,
      confidence: "low",
      reason: "not_in_catalogue",
      note: `No ${animal} ${part} in the catalogue — pick the product below.`,
    };
  }
  if (candidates.length > 1) {
    // Bone-in vs boneless is usually written on the label, and it matters: the
    // two split differently, so guessing wrong puts phantom bone into the plan.
    const settled = byBone(candidates, hay);
    if (settled) return { partId: settled.id, confidence: "high", reason: null, note: "" };

    // Nothing on the label says which — a coin flip would be worse than asking.
    return {
      partId: candidates[0].id,
      confidence: "low",
      reason: "ambiguous",
      note: `Could be ${candidates.map((c) => c.note ?? c.label).join(" or ")} — check below.`,
    };
  }
  return { partId: candidates[0].id, confidence: "high", reason: null, note: "" };
}
