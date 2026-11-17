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

/** One text blob or a list of OCR lines, always as lines. */
function toLines(text: string | string[]): string[] {
  const raw = Array.isArray(text) ? text : text.split(/\r?\n|\s\/\s/);
  return raw.map((l) => l.trim()).filter(Boolean);
}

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

/**
 * A term is a stem that a word starts with — Polish inflects, so "kurczak"
 * has to catch "kurczaka" and "kurczaki" — or, ending in "$", a whole word.
 *
 * Matching used to be a substring search of the whole line, and short terms
 * fired inside unrelated words: "usz" (ears) in "uszkodzone", which is on
 * every packet ("nie spożywać, jeśli opakowanie jest uszkodzone"), "glow"
 * (head) in "głównie", "leg" in "legenda". Words, not substrings.
 */
type Term<T> = [string, T];

/** Polish (and English) words → the catalogue's animal key. */
const ANIMAL_TERMS: Term<AnimalPart["animal"]>[] = [
  ["kurczak", "chicken"], ["kurczat", "chicken"], ["kurczec", "chicken"], ["kurcze$", "chicken"],
  ["kura$", "chicken"], ["kury$", "chicken"], ["kurze$", "chicken"], ["kurza$", "chicken"],
  ["kurzy$", "chicken"], ["chicken", "chicken"],
  ["indyk", "turkey"], ["indycz", "turkey"], ["turkey", "turkey"],
  ["kacz", "duck"], ["duck", "duck"],
  ["ges$", "goose"], ["gesi", "goose"], ["goose", "goose"],
  ["perlicz", "guineafowl"], ["perlik", "guineafowl"], ["guinea", "guineafowl"],
  ["krolik", "rabbit"], ["krolicz", "rabbit"], ["rabbit", "rabbit"],
  ["jagnie", "lamb"], ["baran", "lamb"], ["lamb", "lamb"],
  ["wieprz", "pork"], ["pork", "pork"],
  ["wolow", "beef"], ["beef", "beef"],
  // Fish arrives named by species far more often than as "ryba".
  ["ryb", "fish"], ["fish", "fish"],
  ["szprot", "fish"], ["sprat", "fish"],
  ["makrel", "fish"], ["mackerel", "fish"],
  ["dorsz", "fish"], ["cod$", "fish"],
  ["losos", "fish"], ["salmon", "fish"],
  ["jaj", "egg"], ["egg$", "egg"], ["eggs$", "egg"],
];

/**
 * "Drobiowy" says poultry without saying which bird. It is printed on nearly
 * every poultry packet as a category ("mięso drobiowe"), so it only decides
 * the animal when nothing on the label names one — chicken being far and away
 * the likeliest.
 */
const POULTRY_TERMS: Term<true>[] = [
  ["drobiow", true], ["drob$", true], ["drobiu$", true], ["poultry", true],
];
const POULTRY: AnimalPart["animal"][] = ["chicken", "turkey", "duck", "goose", "guineafowl"];

/**
 * Polish (and English) words → a word that appears in the catalogue label.
 *
 * A word may point at several: which is meant depends on the animal, so they
 * are tried in this order and the first one that animal actually has wins.
 * "Udko" is a thigh on a chicken and the whole leg on a duck; "udziec" a thigh
 * on a turkey and the round on a cow.
 */
const PART_TERMS: Term<string>[] = [
  ["piers", "breast"], ["poledwiczk", "breast"], ["breast", "breast"],
  ["udk", "thigh"], ["udo$", "thigh"], ["uda$", "thigh"], ["udziec", "thigh"], ["udzc", "thigh"],
  ["thigh", "thigh"],
  ["podudzi", "drumstick"], ["palk", "drumstick"], ["palecz", "drumstick"], ["drumstick", "drumstick"],
  ["podudzi", "leg"], ["noga$", "leg"], ["nogi$", "leg"], ["nog$", "leg"], ["udk", "leg"],
  ["leg$", "leg"], ["legs$", "leg"],
  ["udziec", "round"], ["udzc", "round"], ["zrazow", "round"], ["round$", "round"],
  ["cwiartk", "quarter"], ["quarter", "quarter"],
  ["skrzyd", "wing"], ["wing", "wing"],
  ["szyj", "neck"], ["kark", "neck"], ["neck", "neck"],
  ["grzbiet", "back"], ["kregoslup", "back"], ["back$", "back"], ["backs$", "back"],
  // A chicken's frame is sold as "korpus" or "porcja rosołowa"; the catalogue
  // calls it "Rib Cages" for chicken and "Frame" for duck.
  ["korpus", "frame"], ["korpus", "cages"], ["rosolow", "cages"], ["rosolow", "frame"],
  ["frame", "frame"],
  // "Patroszona" — gutted — is how a label says the bird is whole.
  ["tuszk", "whole"], ["patroszon", "whole"], ["caly$", "whole"], ["cala$", "whole"], ["cale$", "whole"], ["whole$", "whole"],
  ["lapk", "foot"], ["lapy$", "foot"], ["nozk", "foot"], ["nozk", "feet"],
  ["foot$", "foot"], ["feet$", "feet"],
  ["glowa$", "head"], ["glowy$", "head"], ["glowk", "head"], ["head$", "head"], ["heads$", "head"],
  ["watrob", "liver"], ["liver", "liver"],
  ["serc", "heart"], ["serdusz", "heart"], ["heart", "heart"],
  ["zoladk", "gizzard"], ["gizzard", "gizzard"],
  ["nerk", "kidney"], ["kidney", "kidney"],
  ["pluc", "lung"], ["lung", "lung"],
  ["sledzion", "spleen"], ["spleen", "spleen"],
  ["trzustk", "pancreas"], ["pancreas", "pancreas"],
  ["mozg", "brain"], ["mozdz", "brain"], ["brain", "brain"],
  ["ozor", "tongue"], ["tongue", "tongue"],
  ["flak", "tripe"], ["zwacz", "tripe"], ["tripe", "tripe"],
  ["zeber", "ribs"], ["zebr", "ribs"], ["rib$", "rib"], ["ribs$", "ribs"],
  ["schab", "loin"], ["loin", "loin"],
  ["poledwic", "tenderloin"], ["tenderloin", "tenderloin"],
  ["lopatk", "shoulder"], ["shoulder", "shoulder"],
  ["szynk", "ham"], ["ham$", "ham"],
  ["ogon", "tails"], ["tail$", "tails"], ["tails$", "tails"],
  ["gulasz", "stew"], ["stew$", "stew"],
  ["lata$", "flank"], ["laty$", "flank"], ["flank", "flank"],
  ["policzk", "cheek"], ["cheek", "cheek"],
  ["mostek", "brisket"], ["mostk", "brisket"], ["brisket", "brisket"],
  ["przepon", "skirt"], ["skirt", "skirt"],
  ["tchawic", "trachea"], ["trachea", "trachea"],
  ["przelyk", "gullet"], ["gardl", "gullet"], ["gullet", "gullet"],
  ["uszy$", "ear"], ["uszka$", "ear"], ["ucho$", "ear"], ["uszu$", "ear"], ["ear$", "ear"],
  ["ears$", "ear"],
  // Species double as the part word: the catalogue names fish "Sprats", "Cod".
  ["szprot", "sprats"], ["sprat", "sprats"],
  ["makrel", "mackerel"], ["mackerel", "mackerel"],
  ["dorsz", "cod"], ["cod$", "cod"],
  ["losos", "salmon"], ["salmon", "salmon"],
  ["jaj", "egg"], ["egg$", "egg"], ["eggs$", "egg"],
];

/**
 * "Filet" is how the cut was prepared, not which cut: "filet z uda" is a
 * boned thigh. Only when the label names no cut at all does a poultry filet
 * mean the breast, which is what shops sell under the bare word.
 */
const FILLET_TERMS: Term<true>[] = [["filet", true], ["fillet", true]];

/** Produce is single-word, so these point straight at a catalogue label. */
const PRODUCE_TERMS: Term<string>[] = [
  ["marchew", "carrot"], ["carrot", "carrot"],
  ["jablk", "apple"], ["apple", "apple"],
  ["banan", "banana"],
  ["brokul", "broccoli"], ["broccoli", "broccoli"],
  ["dyni", "pumpkin"], ["pumpkin", "pumpkin"],
  ["burak", "beetroot"], ["beetroot", "beetroot"],
  ["szpinak", "spinach"], ["spinach", "spinach"],
  ["ogork", "cucumber"], ["ogorek", "cucumber"], ["cucumber", "cucumber"],
  ["cukini", "zucchini"], ["zucchini", "zucchini"],
  ["truskawk", "strawberries"], ["strawberr", "strawberries"],
  ["malin", "raspberries"], ["raspberr", "raspberries"],
  ["borowk", "blueberries"], ["jagod", "blueberries"], ["blueberr", "blueberries"],
  ["arbuz", "watermelon"], ["watermelon", "watermelon"],
  ["gruszk", "pear"], ["pear$", "pear"], ["pears$", "pear"],
  ["mango", "mango"],
  ["jarmuz", "kale"], ["kale$", "kale"],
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

/**
 * Whether a word is the term. A long stem also forgives one misread letter:
 * recognition on a creased, shiny packet returns "kurczaxa", and seven letters
 * with one wrong are still not any other word on a meat label.
 */
function hits(word: string, term: string, forgiving: boolean): boolean {
  if (term.endsWith("$")) return word === term.slice(0, -1);
  if (term.includes(" ")) return false;
  if (word.startsWith(term)) return true;
  if (!forgiving || term.length < 6 || word.length < term.length) return false;
  let wrong = 0;
  for (let i = 0; i < term.length; i++) {
    if (word[i] !== term[i] && ++wrong > 1) return false;
  }
  return true;
}

/**
 * Every value the text names, in the order the words appear, without repeats.
 *
 * Order of appearance, not order in the table: a title comes before the small
 * print, so the first cut named is the likeliest to be the product.
 */
function termsIn<T>(hay: string, terms: Term<T>[], forgiving = false): T[] {
  const out: T[] = [];
  for (const word of hay.split(" ")) {
    for (const [term, value] of terms) {
      if (hits(word, term, forgiving) && !out.includes(value)) out.push(value);
    }
  }
  // Two-word terms ("sweet potato") can only be found in the text as a whole.
  for (const [term, value] of terms) {
    if (term.includes(" ") && hay.includes(term) && !out.includes(value)) out.push(value);
  }
  return out;
}

/** Exact spelling first; a forgiving read only when that finds nothing. */
function namedIn<T>(hay: string, terms: Term<T>[]): T[] {
  const exact = termsIn(hay, terms);
  return exact.length ? exact : termsIn(hay, terms, true);
}

/**
 * Which catalogue animal a free-text word refers to, if any ("kurczak" → chicken).
 *
 * Exact spelling only. This reads what a person typed — an allergy — and a
 * typo there has to stay visibly unmatched rather than be guessed at; the
 * forgiving read is for camera text, where the misspelling is the camera's.
 */
export function animalFromText(text: string): AnimalPart["animal"] | null {
  const hay = normalise(text);
  return termsIn(hay, ANIMAL_TERMS)[0] ?? (termsIn(hay, POULTRY_TERMS).length ? "chicken" : null);
}

/**
 * Picks between a bone-in and a boneless candidate using the label's own words.
 *
 * Works on normalised text, so "bez kości" arrives as "bez kosci" and the
 * butcher's "b/k" as "b k". Boneless is tested first because "z kosci" is a
 * substring of "bez kosci" — checking bone-in first would read "without bone"
 * as "with bone". A filet is boneless by definition, and so is "mięso z uda":
 * meat *from* the thigh is the thigh with the bone taken out.
 */
function byBone(candidates: AnimalPart[], hay: string): AnimalPart | null {
  const boneless =
    /\bbez kosc|\bb k\b|\bbez skorup|\bfilet|\bfillet|\btrybowan|\bpoledwiczk|\bmieso z (uda|udzca|podudzi|piersi|nogi)|\bboneless\b/.test(
      hay,
    );
  const boneIn =
    !boneless && /(^|\s)z kosci[ae]\b|\bz k\b|\bze skorup|\bskorupk|\bbone ?in\b/.test(hay);
  if (!boneless && !boneIn) return null;
  const want = boneless ? "boneless_meat" : "raw_meaty_bone";
  const hits = candidates.filter((c) => c.category === want);
  return hits.length === 1 ? hits[0] : null;
}

/**
 * The catalogue rows for an animal whose label contains the part word.
 *
 * A row named exactly "{animal} {part}" beats one that merely contains the
 * word: "noga" is the Chicken Leg, not the Chicken Leg Quarter.
 */
function candidatesFor(animal: AnimalPart["animal"], part: string): AnimalPart[] {
  const wordsOf = (p: AnimalPart) => normalise(p.label).split(" ");
  const all = ANIMAL_PARTS.filter((p) => p.animal === animal && wordsOf(p).includes(part));
  const exact = all.filter((p) => {
    const rest = wordsOf(p).filter((w) => w !== animal);
    return rest.length === 1 && rest[0] === part;
  });
  return exact.length ? exact : all;
}

/** The first part word that actually names something this animal has. */
function resolvePart(animal: AnimalPart["animal"] | null, parts: string[]): string | null {
  if (!animal) return parts[0] ?? null;
  return parts.find((p) => candidatesFor(animal, p).length > 0) ?? parts[0] ?? null;
}

/** What one stretch of label text says: which animal, which cut. */
type Reading = { animal: AnimalPart["animal"] | null; part: string | null };

function read(hay: string, labelAnimal: AnimalPart["animal"] | null): Reading {
  let animal = namedIn(hay, ANIMAL_TERMS)[0] ?? null;
  // "Drobiowe" alone: the bird named elsewhere on the label, else chicken.
  if (!animal && namedIn(hay, POULTRY_TERMS).length) {
    animal = labelAnimal && POULTRY.includes(labelAnimal) ? labelAnimal : "chicken";
  }
  let part = resolvePart(animal, namedIn(hay, PART_TERMS));
  if (!part && animal && POULTRY.includes(animal) && namedIn(hay, FILLET_TERMS).length) {
    part = "breast";
  }
  return { animal, part };
}

/**
 * Grams from label text: "500 g", "0,5 kg", "1.2kg". Polish uses a decimal comma.
 *
 * A packet carries several weights, and the pack weight is not reliably the
 * largest: "4 x 250 g" and a nutrition table printed "w 100 g" both compete
 * with it. So the lines are read in order of how much they can be trusted —
 * an explicit "masa netto" first, then plain weights, with the nutrition table
 * and anything priced ignored, because "cena za 1 kg" is not what you bought.
 */
export function parseGrams(text: string | string[]): number | null {
  const lines = toLines(text);
  const net: number[] = [];
  const plain: number[] = [];

  lines.forEach((line, i) => {
    const hay = normalise(line);
    // Per-100 g nutrition panels, their rows ("tłuszcz 21 g"), prices and
    // energy figures are not the pack.
    if (
      /\b(w|na|per) 100 ?g\b|wartosc odzywcz|nutrition|kcal|kj\b|cena|zl\b|pln\b|price|\bza (1 )?kg\b|\b1 kg \d/.test(hay) ||
      /\b(tluszcz|bialk|weglowodan|cukr|sol|kwas|energ|blonnik|porcj)/.test(hay) ||
      /\/\s*kg/i.test(line)
    ) {
      return;
    }
    const marked = /masa netto|waga netto|net ?(weight|wt)|zawartosc netto|\bwaga\b|\bmasa\b|\bnetto\b/.test(hay);

    let found = false;
    // "4 x 250 g" means four of them, which is what the shopper carries home.
    for (const m of line.matchAll(/(?:(\d+)\s*[x×]\s*)?(\d+(?:[.,]\d+)?)\s*(kg|g)\b/gi)) {
      const count = m[1] ? parseInt(m[1], 10) : 1;
      const value = parseFloat(m[2].replace(",", "."));
      if (!Number.isFinite(value) || !Number.isFinite(count)) continue;
      const grams = (m[3].toLowerCase() === "kg" ? value * 1000 : value) * count;
      if (grams < 20 || grams > 50_000) continue;
      (marked ? net : plain).push(Math.round(grams));
      found = true;
    }

    // A scale sticker prints the heading and the figure as separate lines:
    // "Waga netto (kg)" above a bare "0,652".
    if (marked && !found) {
      const next = lines[i + 1]?.trim().match(/^(\d{1,2}[.,]\d{1,3})$/);
      const kg = next ? parseFloat(next[1].replace(",", ".")) : NaN;
      if (Number.isFinite(kg) && kg >= 0.02 && kg <= 50) net.push(Math.round(kg * 1000));
    }
  });

  if (net.length) return Math.max(...net);
  // A lone "100 g" is the head of a nutrition table far more often than a pack.
  const packs = plain.filter((g) => g !== 100);
  if (packs.length) return Math.max(...packs);
  if (plain.length) return Math.max(...plain);
  return null;
}

/**
 * Best catalogue entry for some label text.
 *
 * Returns low confidence rather than guessing when the text names an animal but
 * no part, or when several entries fit equally well (the catalogue has two
 * "Chicken Breast" rows, bone-in and boneless).
 */
export function matchCatalogue(text: string | string[]): CatalogueMatch {
  const lines = toLines(text);
  const hays = lines.map(normalise);
  const hayAll = hays.join(" ").trim();
  if (!hayAll) {
    return { partId: null, confidence: "low", reason: "no_text", note: "No readable text on the label." };
  }

  // The bird a bare "drobiowe" refers to, when the label names exactly one.
  const birds = namedIn(hayAll, ANIMAL_TERMS).filter((a) => POULTRY.includes(a));
  const labelAnimal = birds.length === 1 ? birds[0] : null;

  // The product's name says both what animal and what cut, and on a packet it
  // is near the top. Reading the label as one blob let a brand line, an
  // ingredients list or a nutrition table supply half the name — "indyk" from
  // the title and "serca" from the ingredients made turkey hearts out of a
  // turkey thigh. So the label is read from the top, a line at a time, and the
  // first place that names both wins. A name set in large type wraps —
  // "PODUDZIE" above "Z KURCZAKA" — so a line that falls short is tried
  // together with the one under it, unless that one is a whole name itself.
  let found: Reading | null = null;
  for (let i = 0; i < hays.length && !found; i++) {
    const own = read(hays[i], labelAnimal);
    if (own.animal && own.part) {
      found = own;
      break;
    }
    if (i + 1 >= hays.length) continue;
    const below = read(hays[i + 1], labelAnimal);
    if (below.animal && below.part) continue;
    const pair = read(`${hays[i]} ${hays[i + 1]}`, labelAnimal);
    if (pair.animal && pair.part) found = pair;
  }

  // Nothing adjacent names both, so fall back to the whole label.
  const { animal, part } = found ?? read(hayAll, labelAnimal);

  if (!animal && !part) {
    // Produce is named in a word, with no animal to pair it with. Checked only
    // now: "może zawierać seler" is on plenty of meat, and is not celery.
    const produce = namedIn(hayAll, PRODUCE_TERMS)[0];
    const hit = produce && ANIMAL_PARTS.find((p) => normalise(p.label) === normalise(produce));
    if (hit) return { partId: hit.id, confidence: "high", reason: null, note: "" };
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

  const candidates = candidatesFor(animal!, part!);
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
    // The words can sit on their own line, so the whole label is searched.
    const settled = byBone(candidates, hayAll);
    if (settled) return { partId: settled.id, confidence: "high", reason: null, note: "" };

    // Nothing on the label says which. For a leg, wing or any cut that grows
    // on a bone, that silence is the answer: shops print "bez kości" or "filet"
    // when they have taken the bone out, and say nothing when they have not.
    // Flagging every plain "Podudzie z kurczaka" would be crying wolf.
    if (part !== "breast") {
      const boneIn = candidates.find((c) => c.category === "raw_meaty_bone");
      if (boneIn) return { partId: boneIn.id, confidence: "high", reason: null, note: "" };
    }

    // Breast is the exception — sold both ways under the same plain name — so
    // it starts from boneless, the commoner of the two, and asks for a look.
    const guess = candidates.find((c) => c.category === "boneless_meat") ?? candidates[0];
    return {
      partId: guess.id,
      confidence: "low",
      reason: "ambiguous",
      note: `Could be ${candidates.map((c) => c.note ?? c.label).join(" or ")} — check below.`,
    };
  }
  return { partId: candidates[0].id, confidence: "high", reason: null, note: "" };
}
