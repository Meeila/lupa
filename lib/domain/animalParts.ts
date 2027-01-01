/**
 * Animal parts catalogue used by the purchase flow and the ledger.
 *
 * Each part is described by its full composition (muscle/bone/organs/liver/veg/fruits),
 * not just a meat/bone split, so we can also model boneless cuts, muscle organs
 * (heart, gizzard, tongue — tracked under organs in this app), liver, other
 * secreting organs, vegetables, and fruits.
 *
 * Raw meaty bone ratios were read off published bone-content charts, one per
 * species, and checked against USDA refuse percentages where an entry exists.
 * The charts themselves are somebody else's and are not kept in this repo;
 * the numbers they gave are in the table below, each with its own note.
 */

export type Animal =
  | "chicken"
  | "turkey"
  | "duck"
  | "goose"
  | "guineafowl"
  | "rabbit"
  | "lamb"
  | "pork"
  | "beef"
  | "fish"
  | "egg"
  | "vegetable"
  | "fruit";

export type PartCategory =
  | "raw_meaty_bone"
  | "boneless_meat"
  | "muscle_organ"
  | "liver"
  | "other_organ"
  | "vegetable"
  | "fruit";

export type PartComposition = {
  /** Muscle meat fraction 0..1 */
  muscle: number;
  /** Bone fraction 0..1 */
  bone: number;
  /** Other secreting organs (kidney, spleen, brain, pancreas, lung) */
  organs: number;
  /** Liver — tracked separately because BARF math separates it */
  liver: number;
  /** Vegetables (carrot, pumpkin, spinach, …) */
  veg: number;
  /** Fruits (apple, blueberry, banana, …) */
  fruits: number;
};

export type AnimalPart = {
  id: string;
  animal: Animal;
  category: PartCategory;
  label: string;
  note?: string;
  composition: PartComposition;
  /** Calcium grams per 100 g of part, if known */
  calciumPer100g?: number;
};

const RMB = (meat: number, bone: number): PartComposition => ({
  muscle: meat,
  bone,
  organs: 0,
  liver: 0,
  veg: 0,
  fruits: 0,
});
const MUSCLE: PartComposition = { muscle: 1, bone: 0, organs: 0, liver: 0, veg: 0, fruits: 0 };
const LIVER_COMP: PartComposition = { muscle: 0, bone: 0, organs: 0, liver: 1, veg: 0, fruits: 0 };
const ORGAN: PartComposition = { muscle: 0, bone: 0, organs: 1, liver: 0, veg: 0, fruits: 0 };
const VEG: PartComposition = { muscle: 0, bone: 0, organs: 0, liver: 0, veg: 1, fruits: 0 };
const FRUIT: PartComposition = { muscle: 0, bone: 0, organs: 0, liver: 0, veg: 0, fruits: 1 };

export const ANIMAL_PARTS: AnimalPart[] = [
  // ── Chicken ────────────────────────────────────────────────────────────
  { id: "chicken_whole",       animal: "chicken", category: "raw_meaty_bone", label: "Whole Chicken",          note: "without organs or feathers", composition: RMB(0.68, 0.32) },
  { id: "chicken_head",        animal: "chicken", category: "raw_meaty_bone", label: "Chicken Head",                                                 composition: RMB(0.25, 0.75) },
  { id: "chicken_neck_skin",   animal: "chicken", category: "raw_meaty_bone", label: "Chicken Neck",           note: "with skin",                  composition: RMB(0.64, 0.36) },
  { id: "chicken_wing",        animal: "chicken", category: "raw_meaty_bone", label: "Chicken Wing",                                                 composition: RMB(0.54, 0.46), calciumPer100g: 0.92 },
  { id: "chicken_rib_cage",    animal: "chicken", category: "raw_meaty_bone", label: "Chicken Rib Cages",      note: "frames",                     composition: RMB(0.20, 0.80), calciumPer100g: 1.63 },
  { id: "chicken_back",        animal: "chicken", category: "raw_meaty_bone", label: "Chicken Back",                                                 composition: RMB(0.56, 0.44), calciumPer100g: 1.33 },
  { id: "chicken_foot",        animal: "chicken", category: "raw_meaty_bone", label: "Chicken Foot",                                                 composition: RMB(0.40, 0.60) },
  { id: "chicken_breast",      animal: "chicken", category: "raw_meaty_bone", label: "Chicken Breast",         note: "bone-in",                    composition: RMB(0.80, 0.20) },
  { id: "chicken_leg_quarter", animal: "chicken", category: "raw_meaty_bone", label: "Chicken Leg Quarter",                                          composition: RMB(0.70, 0.30), calciumPer100g: 0.88 },
  { id: "chicken_leg",         animal: "chicken", category: "raw_meaty_bone", label: "Chicken Leg",                                                  composition: RMB(0.73, 0.27) },
  { id: "chicken_thigh",       animal: "chicken", category: "raw_meaty_bone", label: "Chicken Thigh",          note: "bone-in",                    composition: RMB(0.79, 0.21) },
  // Not in the source chart. USDA's refuse figure for a raw drumstick is 33%,
  // which is also what the chart's own leg (27%) and thigh (21%) imply for the
  // other half of the leg.
  { id: "chicken_drumstick",   animal: "chicken", category: "raw_meaty_bone", label: "Chicken Drumstick",      note: "bone-in",                    composition: RMB(0.67, 0.33) },
  { id: "chicken_breast_boneless", animal: "chicken", category: "boneless_meat", label: "Chicken Breast",      note: "boneless",                   composition: MUSCLE },
  { id: "chicken_thigh_boneless",  animal: "chicken", category: "boneless_meat", label: "Chicken Thigh",       note: "boneless",                   composition: MUSCLE },
  { id: "chicken_drumstick_boneless", animal: "chicken", category: "boneless_meat", label: "Chicken Drumstick", note: "boneless",                   composition: MUSCLE },
  { id: "chicken_heart",       animal: "chicken", category: "muscle_organ",   label: "Chicken Heart",                                                composition: ORGAN },
  { id: "chicken_gizzard",     animal: "chicken", category: "muscle_organ",   label: "Chicken Gizzard",                                              composition: ORGAN },
  { id: "chicken_liver",       animal: "chicken", category: "liver",          label: "Chicken Liver",                                                composition: LIVER_COMP },
  { id: "chicken_lung",        animal: "chicken", category: "other_organ",    label: "Poultry Lung",           note: "chicken / turkey / duck",    composition: ORGAN },

  // ── Turkey ─────────────────────────────────────────────────────────────
  { id: "turkey_whole",        animal: "turkey",  category: "raw_meaty_bone", label: "Whole Turkey",           note: "without organs and feathers", composition: RMB(0.79, 0.21) },
  { id: "turkey_neck",         animal: "turkey",  category: "raw_meaty_bone", label: "Turkey Neck",                                                  composition: RMB(0.55, 0.45), calciumPer100g: 1.84 },
  { id: "turkey_wing",         animal: "turkey",  category: "raw_meaty_bone", label: "Turkey Wing",                                                  composition: RMB(0.67, 0.33), calciumPer100g: 2.90 },
  { id: "turkey_back",         animal: "turkey",  category: "raw_meaty_bone", label: "Turkey Back",                                                  composition: RMB(0.50, 0.50) },
  { id: "turkey_breast",       animal: "turkey",  category: "raw_meaty_bone", label: "Turkey Breast",          note: "bone-in",                    composition: RMB(0.86, 0.14) },
  { id: "turkey_thigh",        animal: "turkey",  category: "raw_meaty_bone", label: "Turkey Thigh",           note: "bone-in",                    composition: RMB(0.80, 0.20), calciumPer100g: 0.74 },
  { id: "turkey_leg",          animal: "turkey",  category: "raw_meaty_bone", label: "Turkey Leg",                                                   composition: RMB(0.62, 0.38) },
  { id: "turkey_breast_boneless", animal: "turkey", category: "boneless_meat", label: "Turkey Breast",         note: "boneless",                   composition: MUSCLE },
  { id: "turkey_thigh_boneless",  animal: "turkey", category: "boneless_meat", label: "Turkey Thigh",          note: "boneless",                   composition: MUSCLE },
  { id: "turkey_heart",        animal: "turkey",  category: "muscle_organ",   label: "Turkey Heart",                                                 composition: ORGAN },
  { id: "turkey_gizzard",      animal: "turkey",  category: "muscle_organ",   label: "Turkey Gizzard",                                               composition: ORGAN },
  { id: "turkey_liver",        animal: "turkey",  category: "liver",          label: "Turkey Liver",                                                 composition: LIVER_COMP },

  // ── Duck ───────────────────────────────────────────────────────────────
  { id: "duck_whole",          animal: "duck",    category: "raw_meaty_bone", label: "Whole Duck",             note: "without organs and feathers", composition: RMB(0.72, 0.28), calciumPer100g: 0.87 },
  { id: "duck_head",           animal: "duck",    category: "raw_meaty_bone", label: "Duck Head",                                                    composition: RMB(0.25, 0.75) },
  { id: "duck_frame",          animal: "duck",    category: "raw_meaty_bone", label: "Duck Frame",                                                   composition: RMB(0.20, 0.80) },
  { id: "duck_neck",           animal: "duck",    category: "raw_meaty_bone", label: "Duck Neck",                                                    composition: RMB(0.50, 0.50) },
  { id: "duck_wing",           animal: "duck",    category: "raw_meaty_bone", label: "Duck Wing",                                                    composition: RMB(0.61, 0.39) },
  { id: "duck_foot",           animal: "duck",    category: "raw_meaty_bone", label: "Duck Foot",                                                    composition: RMB(0.40, 0.60) },
  // An estimate: no raw-feeding chart we found lists a duck leg. USDA gives
  // 34% refuse for a cooked bone-in leg, and cooking shrinks the meat but not
  // the bone, which puts the raw leg near the chicken leg's 27%.
  { id: "duck_leg",            animal: "duck",    category: "raw_meaty_bone", label: "Duck Leg",               note: "thigh and drumstick",        composition: RMB(0.73, 0.27) },
  { id: "duck_breast_boneless", animal: "duck",   category: "boneless_meat",  label: "Duck Breast",            note: "skinless, boneless",         composition: MUSCLE },
  { id: "duck_heart",          animal: "duck",    category: "muscle_organ",   label: "Duck Heart",                                                   composition: ORGAN },
  { id: "duck_liver",          animal: "duck",    category: "liver",          label: "Duck Liver",                                                   composition: LIVER_COMP },

  // ── Goose ──────────────────────────────────────────────────────────────
  { id: "goose_gizzard",       animal: "goose",   category: "muscle_organ",   label: "Goose Gizzard",                                                composition: ORGAN },

  // ── Guineafowl ─────────────────────────────────────────────────────────
  // Not on the source charts. USDA lists 17% bone as refuse for a ready-to-cook
  // guinea hen, which is the bird as shops sell it: gutted, on the bone.
  { id: "guineafowl_whole",    animal: "guineafowl", category: "raw_meaty_bone", label: "Whole Guineafowl",    note: "without organs and feathers", composition: RMB(0.83, 0.17) },

  // ── Rabbit ─────────────────────────────────────────────────────────────
  { id: "rabbit_whole",        animal: "rabbit",  category: "raw_meaty_bone", label: "Whole Rabbit",           note: "without organs and fur",     composition: RMB(0.72, 0.28), calciumPer100g: 0.65 },
  { id: "rabbit_whole_prey",   animal: "rabbit",  category: "raw_meaty_bone", label: "Whole Prey Rabbit",      note: "with organs and fur",        composition: RMB(0.90, 0.10) },
  { id: "rabbit_head",         animal: "rabbit",  category: "raw_meaty_bone", label: "Rabbit Head",                                                  composition: RMB(0.25, 0.75) },
  { id: "rabbit_meat",         animal: "rabbit",  category: "boneless_meat",  label: "Rabbit",                 note: "trimmed meat",               composition: MUSCLE },
  { id: "rabbit_liver",        animal: "rabbit",  category: "liver",          label: "Rabbit Liver",                                                 composition: LIVER_COMP },
  { id: "rabbit_kidney",       animal: "rabbit",  category: "other_organ",    label: "Rabbit Kidney",                                                composition: ORGAN },

  // ── Lamb ───────────────────────────────────────────────────────────────
  { id: "lamb_neck",           animal: "lamb",    category: "raw_meaty_bone", label: "Lamb Neck",                                                    composition: RMB(0.68, 0.32) },
  { id: "lamb_ribs",           animal: "lamb",    category: "raw_meaty_bone", label: "Lamb Ribs",                                                    composition: RMB(0.73, 0.27), calciumPer100g: 1.36 },

  // ── Pork ───────────────────────────────────────────────────────────────
  { id: "pork_feet",           animal: "pork",    category: "raw_meaty_bone", label: "Pork Feet",                                                    composition: RMB(0.70, 0.30) },
  { id: "pork_tails",          animal: "pork",    category: "raw_meaty_bone", label: "Pork Tails",                                                   composition: RMB(0.70, 0.30) },
  { id: "pork_ribs",           animal: "pork",    category: "raw_meaty_bone", label: "Pork Ribs",                                                    composition: RMB(0.70, 0.30), calciumPer100g: 1.49 },
  { id: "pork_loin",           animal: "pork",    category: "boneless_meat",  label: "Pork Loin",                                                    composition: MUSCLE },
  { id: "pork_ham",            animal: "pork",    category: "boneless_meat",  label: "Pork Ham",                                                     composition: MUSCLE },
  { id: "pork_shoulder",       animal: "pork",    category: "boneless_meat",  label: "Pork Shoulder",                                                composition: MUSCLE },
  { id: "pork_heart",          animal: "pork",    category: "muscle_organ",   label: "Pork Heart",                                                   composition: ORGAN },
  { id: "pork_tongue",         animal: "pork",    category: "muscle_organ",   label: "Pork Tongue",                                                  composition: ORGAN },
  { id: "pork_liver",          animal: "pork",    category: "liver",          label: "Pork Liver",                                                   composition: LIVER_COMP },
  { id: "pork_kidney",         animal: "pork",    category: "other_organ",    label: "Pork Kidney",                                                  composition: ORGAN },
  { id: "pork_spleen",         animal: "pork",    category: "other_organ",    label: "Pork Spleen",                                                  composition: ORGAN },
  { id: "pork_brain",          animal: "pork",    category: "other_organ",    label: "Pork Brain",                                                   composition: ORGAN },
  { id: "pork_pancreas",       animal: "pork",    category: "other_organ",    label: "Pork Pancreas",                                                composition: ORGAN },
  { id: "pork_lung",           animal: "pork",    category: "other_organ",    label: "Pork Lung",                                                    composition: ORGAN },
  { id: "pork_cheek",          animal: "pork",    category: "boneless_meat",  label: "Pork Cheek",                                                   composition: MUSCLE },
  { id: "pork_neck_meat",      animal: "pork",    category: "boneless_meat",  label: "Pork Neck",              note: "boneless",                   composition: MUSCLE },
  { id: "pork_ear",            animal: "pork",    category: "boneless_meat",  label: "Pork Ear",               note: "cartilage, counts as meat",  composition: MUSCLE },

  // ── Beef ───────────────────────────────────────────────────────────────
  { id: "beef_stew",           animal: "beef",    category: "boneless_meat",  label: "Beef Stew Meat",                                               composition: MUSCLE },
  { id: "beef_leg",            animal: "beef",    category: "boneless_meat",  label: "Beef Round",             note: "leg",                        composition: MUSCLE },
  { id: "beef_tenderloin",     animal: "beef",    category: "boneless_meat",  label: "Beef Tenderloin",                                              composition: MUSCLE },
  { id: "beef_flank",          animal: "beef",    category: "boneless_meat",  label: "Beef Flank",                                                   composition: MUSCLE },
  { id: "beef_heart",          animal: "beef",    category: "muscle_organ",   label: "Beef Heart",                                                   composition: ORGAN },
  { id: "beef_tripe",          animal: "beef",    category: "muscle_organ",   label: "Beef Tripe",             note: "rumen",                      composition: ORGAN },
  { id: "beef_tongue",         animal: "beef",    category: "muscle_organ",   label: "Beef Tongue",                                                  composition: ORGAN },
  { id: "beef_liver",          animal: "beef",    category: "liver",          label: "Beef Liver",                                                   composition: LIVER_COMP },
  { id: "beef_kidney",         animal: "beef",    category: "other_organ",    label: "Beef Kidney",                                                  composition: ORGAN },
  { id: "beef_spleen",         animal: "beef",    category: "other_organ",    label: "Beef Spleen",                                                  composition: ORGAN },
  { id: "beef_brain",          animal: "beef",    category: "other_organ",    label: "Beef Brain",                                                   composition: ORGAN },
  { id: "beef_pancreas",       animal: "beef",    category: "other_organ",    label: "Beef Pancreas",                                                composition: ORGAN },
  { id: "beef_lung",           animal: "beef",    category: "other_organ",    label: "Beef Lung",                                                    composition: ORGAN },
  { id: "beef_cheek",          animal: "beef",    category: "boneless_meat",  label: "Beef Cheek",                                                   composition: MUSCLE },
  { id: "beef_brisket",        animal: "beef",    category: "boneless_meat",  label: "Beef Brisket",                                                 composition: MUSCLE },
  { id: "beef_skirt",          animal: "beef",    category: "boneless_meat",  label: "Beef Skirt",             note: "diaphragm",                  composition: MUSCLE },
  { id: "beef_trachea",        animal: "beef",    category: "boneless_meat",  label: "Beef Trachea",           note: "cartilage, counts as meat",  composition: MUSCLE },
  { id: "beef_gullet",         animal: "beef",    category: "boneless_meat",  label: "Beef Gullet",            note: "cartilage, counts as meat",  composition: MUSCLE },

  // ── Fish ───────────────────────────────────────────────────────────────
  // Small whole fish carry soft, edible bone, but how much is not documented
  // anywhere we trust, so they count as meat: under-counting bone here leaves
  // the bone target to be met by a cut whose ratio we do know.
  { id: "fish_sprat",          animal: "fish",    category: "boneless_meat",  label: "Sprats",                 note: "whole, soft bones uncounted", composition: MUSCLE },
  { id: "fish_mackerel",       animal: "fish",    category: "boneless_meat",  label: "Mackerel",               note: "whole, soft bones uncounted", composition: MUSCLE },
  { id: "fish_cod",            animal: "fish",    category: "boneless_meat",  label: "Cod",                    note: "fillet",                     composition: MUSCLE },
  { id: "fish_salmon",         animal: "fish",    category: "boneless_meat",  label: "Salmon",                 note: "fillet",                     composition: MUSCLE },

  // ── Eggs ───────────────────────────────────────────────────────────────
  // The shell is 9-12% of an egg's weight and is almost pure calcium
  // carbonate, so a whole egg counts 10% towards bone.
  { id: "egg_whole",           animal: "egg",     category: "raw_meaty_bone", label: "Egg",                    note: "with shell",                 composition: RMB(0.90, 0.10), calciumPer100g: 3.8 },
  { id: "egg_no_shell",        animal: "egg",     category: "boneless_meat",  label: "Egg",                    note: "without shell",              composition: MUSCLE },

  // ── Vegetables ─────────────────────────────────────────────────────────
  { id: "veg_carrot",          animal: "vegetable", category: "vegetable", label: "Carrot",                                                            composition: VEG },
  { id: "veg_pumpkin",         animal: "vegetable", category: "vegetable", label: "Pumpkin",                                                           composition: VEG },
  { id: "veg_spinach",         animal: "vegetable", category: "vegetable", label: "Spinach",                                                           composition: VEG },
  { id: "veg_broccoli",        animal: "vegetable", category: "vegetable", label: "Broccoli",                                                          composition: VEG },
  { id: "veg_zucchini",        animal: "vegetable", category: "vegetable", label: "Zucchini",                                                          composition: VEG },
  { id: "veg_green_beans",     animal: "vegetable", category: "vegetable", label: "Green Beans",                                                       composition: VEG },
  { id: "veg_sweet_potato",    animal: "vegetable", category: "vegetable", label: "Sweet Potato",                                                      composition: VEG },
  { id: "veg_cucumber",        animal: "vegetable", category: "vegetable", label: "Cucumber",                                                          composition: VEG },
  { id: "veg_celery",          animal: "vegetable", category: "vegetable", label: "Celery",                                                            composition: VEG },
  { id: "veg_beetroot",        animal: "vegetable", category: "vegetable", label: "Beetroot",                                                          composition: VEG },
  { id: "veg_kale",            animal: "vegetable", category: "vegetable", label: "Kale",                                                              composition: VEG },
  { id: "veg_mixed",           animal: "vegetable", category: "vegetable", label: "Mixed Vegetables",       note: "blend",                              composition: VEG },

  // ── Fruits ─────────────────────────────────────────────────────────────
  { id: "fruit_apple",         animal: "fruit",   category: "fruit",     label: "Apple",                   note: "seeds removed",                      composition: FRUIT },
  { id: "fruit_blueberry",     animal: "fruit",   category: "fruit",     label: "Blueberries",                                                         composition: FRUIT },
  { id: "fruit_banana",        animal: "fruit",   category: "fruit",     label: "Banana",                                                              composition: FRUIT },
  { id: "fruit_pear",          animal: "fruit",   category: "fruit",     label: "Pear",                    note: "seeds removed",                      composition: FRUIT },
  { id: "fruit_strawberry",    animal: "fruit",   category: "fruit",     label: "Strawberries",                                                        composition: FRUIT },
  { id: "fruit_raspberry",     animal: "fruit",   category: "fruit",     label: "Raspberries",                                                         composition: FRUIT },
  { id: "fruit_watermelon",    animal: "fruit",   category: "fruit",     label: "Watermelon",              note: "seedless",                           composition: FRUIT },
  { id: "fruit_mango",         animal: "fruit",   category: "fruit",     label: "Mango",                   note: "stone removed",                      composition: FRUIT },
  { id: "fruit_mixed",         animal: "fruit",   category: "fruit",     label: "Mixed Fruits",            note: "blend",                              composition: FRUIT },
];

const PART_BY_ID = new Map(ANIMAL_PARTS.map((p) => [p.id, p]));

export function getAnimalPart(id: string): AnimalPart | undefined {
  return PART_BY_ID.get(id);
}

export const ANIMAL_LABELS: Record<Animal, string> = {
  chicken: "Chicken",
  turkey: "Turkey",
  duck: "Duck",
  goose: "Goose",
  guineafowl: "Guineafowl",
  rabbit: "Rabbit",
  lamb: "Lamb",
  pork: "Pork",
  beef: "Beef",
  fish: "Fish",
  egg: "Eggs",
  vegetable: "Vegetables",
  fruit: "Fruits",
};

export const CATEGORY_LABELS: Record<PartCategory, string> = {
  raw_meaty_bone: "Raw meaty bones",
  boneless_meat: "Boneless meat",
  muscle_organ: "Muscle organs",
  liver: "Liver",
  other_organ: "Other organs",
  vegetable: "Vegetables",
  fruit: "Fruits",
};

export const ANIMAL_ORDER: Animal[] = [
  "chicken",
  "turkey",
  "duck",
  "goose",
  "guineafowl",
  "rabbit",
  "lamb",
  "pork",
  "beef",
  "fish",
  "egg",
  "vegetable",
  "fruit",
];

export const CATEGORY_ORDER: PartCategory[] = [
  "raw_meaty_bone",
  "boneless_meat",
  "muscle_organ",
  "liver",
  "other_organ",
  "vegetable",
  "fruit",
];

export function partsByAnimal(): Record<Animal, AnimalPart[]> {
  const out = {
    chicken: [],
    turkey: [],
    duck: [],
    goose: [],
    guineafowl: [],
    rabbit: [],
    lamb: [],
    pork: [],
    beef: [],
    fish: [],
    egg: [],
    vegetable: [],
    fruit: [],
  } as Record<Animal, AnimalPart[]>;
  for (const p of ANIMAL_PARTS) out[p.animal].push(p);
  // Order each animal's parts by category, then by definition order.
  for (const animal of ANIMAL_ORDER) {
    out[animal].sort((a, b) => {
      const ca = CATEGORY_ORDER.indexOf(a.category);
      const cb = CATEGORY_ORDER.indexOf(b.category);
      return ca - cb;
    });
  }
  return out;
}

export type GramSplit = {
  muscleG: number;
  boneG: number;
  organsG: number;
  liverG: number;
  vegG: number;
  fruitsG: number;
};

const ZERO: GramSplit = {
  muscleG: 0,
  boneG: 0,
  organsG: 0,
  liverG: 0,
  vegG: 0,
  fruitsG: 0,
};

/**
 * Given a part and total weight (grams), return the gram breakdown.
 * Returns null if the part is unknown. Rounds each non-muscle component, then
 * assigns the remainder to muscle so the six components always sum to totalGrams.
 */
export function splitForPart(
  partId: string | null | undefined,
  totalGrams: number,
): GramSplit | null {
  if (!partId) return null;
  const p = getAnimalPart(partId);
  if (!p) return null;
  if (!Number.isFinite(totalGrams) || totalGrams <= 0) return { ...ZERO };

  const c = p.composition;
  const boneG = Math.round(totalGrams * c.bone);
  const organsG = Math.round(totalGrams * c.organs);
  const liverG = Math.round(totalGrams * c.liver);
  const vegG = Math.round(totalGrams * c.veg);
  const fruitsG = Math.round(totalGrams * c.fruits);
  const muscleG = Math.max(0, totalGrams - boneG - organsG - liverG - vegG - fruitsG);
  return { muscleG, boneG, organsG, liverG, vegG, fruitsG };
}
