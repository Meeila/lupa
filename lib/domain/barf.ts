export type Species = "dog" | "cat";
export type ActivityLevel = "sedentary" | "moderate" | "active";
export type WeightGoal = "maintain" | "weight_loss" | "weight_gain";

export type Component =
  | "muscle"
  | "bone"
  | "organs"
  | "liver"
  | "fruits"
  | "veg";

export type Breakdown = Record<Component, number>;

export type CalcInput = {
  species: Species;
  weightG: number;
  birthdate: string;
  activityLevel: ActivityLevel;
  /** Adults only — puppies and kittens are fed for growth whatever the goal. */
  weightGoal?: WeightGoal;
  /**
   * The weight being fed towards, when a goal is set. The portion is a
   * percentage of this rather than of the current weight, which is how
   * veterinary practice sizes a reducing or gaining diet.
   */
  targetWeightG?: number | null;
  feedsBones: boolean;
  hasVeggies: boolean;
  /** Manual gram override — takes precedence over everything else. */
  override?: number | null;
  /** Manual percent override (e.g. 0.025 = 2.5%). Used if `override` is null. */
  percentOverride?: number | null;
  /** Per-component fraction override; supersedes the species/age defaults when set. */
  compositionOverride?: Breakdown | null;
  /** for tests; defaults to current date */
  now?: Date;
};

export type PercentRange = { min: number; max: number; default: number };

export type CalcResult = {
  dailyGrams: number;
  percent: number;
  isPuppy: boolean;
  ageMonths: number;
  breakdown: Breakdown;
  totalForDays: (days: number) => number;
};

const DOG_DEFAULT: Breakdown = {
  muscle: 0.5,
  bone: 0.15,
  organs: 0.15,
  liver: 0.05,
  fruits: 0.05,
  veg: 0.1,
};

/**
 * Puppy BARF ratio — slightly higher bone share to support skeletal growth,
 * slightly more muscle meat, less organ share, fewer veg/fruits.
 * Source: standard BARF puppy guidelines (muscle 55-70 / bone 15-17 /
 * organs+liver 10-15 / veg+fruits 7-10), midpoint values that sum to 1.0.
 */
const DOG_PUPPY: Breakdown = {
  muscle: 0.63,
  bone: 0.16,
  organs: 0.08,
  liver: 0.04,
  fruits: 0.03,
  veg: 0.06,
};

const CAT_DEFAULT: Breakdown = {
  muscle: 0.8,
  bone: 0.1,
  organs: 0.05,
  liver: 0.05,
  fruits: 0,
  veg: 0,
};

export function ageMonths(birthdate: string, now: Date = new Date()): number {
  const dob = new Date(birthdate);
  const years = now.getFullYear() - dob.getFullYear();
  const months = now.getMonth() - dob.getMonth();
  const days = now.getDate() - dob.getDate();
  return years * 12 + months + (days < 0 ? -1 : 0);
}

export function dailyPercentFor(input: Omit<CalcInput, "feedsBones" | "hasVeggies">): {
  percent: number;
  isPuppy: boolean;
  months: number;
} {
  const months = ageMonths(input.birthdate, input.now ?? new Date());

  if (input.species === "dog") {
    if (months < 4) return { percent: 0.09, isPuppy: true, months };
    if (months < 6) return { percent: 0.07, isPuppy: true, months };
    if (months < 8) return { percent: 0.05, isPuppy: true, months };
    if (months < 12) return { percent: 0.035, isPuppy: true, months };
    return { percent: adultPercent("dog", input), isPuppy: false, months };
  }

  // cat
  if (months < 12) return { percent: 0.06, isPuppy: true, months };
  return { percent: adultPercent("cat", input), isPuppy: false, months };
}

/**
 * Adult daily share of bodyweight, by activity alone.
 *
 * The weight goal used to cut or raise this percentage, which no source we
 * could find supports. Veterinary guidance (Cornell, VCA, UC Davis) sizes a
 * reducing diet from the weight the animal should be, and raw-feeding
 * convention does the same: the normal maintenance percentage, taken of the
 * target weight. So the goal moves the weight the percentage applies to —
 * see `feedingWeightG` — and this table stays about activity.
 */
const ADULT_BASE: Record<Species, Record<ActivityLevel, number>> = {
  dog: { sedentary: 0.02, moderate: 0.025, active: 0.03 },
  cat: { sedentary: 0.02, moderate: 0.03, active: 0.04 },
};
const ADULT_BAND: Record<Species, { min: number; max: number }> = {
  dog: { min: 0.015, max: 0.04 },
  cat: { min: 0.02, max: 0.04 },
};

function adultPercent(species: Species, input: { activityLevel: ActivityLevel }): number {
  return ADULT_BASE[species][input.activityLevel];
}

/**
 * The weight the portion is a percentage of.
 *
 * A target weight only counts for an adult with a goal set: a growing puppy
 * is fed for the weight it has, and a target left blank means we have not
 * been told one yet, so the current weight is all there is to go on.
 */
export function feedingWeightG(
  input: Pick<CalcInput, "weightG" | "weightGoal" | "targetWeightG">,
  isPuppy: boolean,
): number {
  if (isPuppy) return input.weightG;
  if (!input.weightGoal || input.weightGoal === "maintain") return input.weightG;
  const target = input.targetWeightG;
  return target && target > 0 ? target : input.weightG;
}

export function compositionFor(
  species: Species,
  feedsBones: boolean,
  hasVeggies: boolean,
  isPuppy = false,
): Breakdown {
  const dogRatios = isPuppy ? DOG_PUPPY : DOG_DEFAULT;
  const base: Breakdown = species === "dog" ? { ...dogRatios } : { ...CAT_DEFAULT };

  if (!feedsBones) {
    base.muscle += base.bone;
    base.bone = 0;
  }
  if (!hasVeggies) {
    base.muscle += base.veg;
    base.veg = 0;
  }
  return base;
}

export function recommendedPercentRange(
  species: Species,
  birthdate: string,
  now: Date = new Date(),
): PercentRange {
  const months = ageMonths(birthdate, now);
  if (species === "dog") {
    if (months < 4) return { min: 0.08, max: 0.10, default: 0.09 };
    if (months < 6) return { min: 0.06, max: 0.08, default: 0.07 };
    if (months < 8) return { min: 0.04, max: 0.06, default: 0.05 };
    if (months < 12) return { min: 0.03, max: 0.04, default: 0.035 };
    return { ...ADULT_BAND.dog, default: 0.025 };
  }
  // cat
  if (months < 12) return { min: 0.05, max: 0.07, default: 0.06 };
  return { ...ADULT_BAND.cat, default: 0.03 };
}

/** Full slider range — wider than the recommended band so users can tune. */
export function sliderRange(species: Species, birthdate: string, now: Date = new Date()): {
  min: number;
  max: number;
} {
  const months = ageMonths(birthdate, now);
  const isPuppy =
    (species === "dog" && months < 12) || (species === "cat" && months < 12);
  return isPuppy ? { min: 0.02, max: 0.12 } : { min: 0.005, max: 0.06 };
}

export function calculateBarf(input: CalcInput): CalcResult {
  const { percent: bandPercent, isPuppy, months } = dailyPercentFor(input);
  const effectivePercent =
    input.percentOverride && input.percentOverride > 0
      ? input.percentOverride
      : bandPercent;
  const basisG = feedingWeightG(input, isPuppy);
  const calculated = Math.round(basisG * effectivePercent);
  const dailyGrams = input.override && input.override > 0 ? input.override : calculated;
  const percent = input.override && input.override > 0 && basisG > 0
    ? input.override / basisG
    : effectivePercent;

  const ratios = input.compositionOverride
    ? input.compositionOverride
    : compositionFor(input.species, input.feedsBones, input.hasVeggies, isPuppy);
  const breakdown: Breakdown = {
    muscle: Math.round(dailyGrams * ratios.muscle),
    bone: Math.round(dailyGrams * ratios.bone),
    organs: Math.round(dailyGrams * ratios.organs),
    liver: Math.round(dailyGrams * ratios.liver),
    fruits: Math.round(dailyGrams * ratios.fruits),
    veg: Math.round(dailyGrams * ratios.veg),
  };

  return {
    dailyGrams,
    percent,
    isPuppy,
    ageMonths: months,
    breakdown,
    totalForDays: (days: number) => Math.ceil(dailyGrams * days),
  };
}

/** Parse a JSON-string composition override safely; returns null on any malformed input. */
export function parseCompositionOverride(raw: string | null | undefined): Breakdown | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<Breakdown>;
    const keys: (keyof Breakdown)[] = ["muscle", "bone", "organs", "liver", "fruits", "veg"];
    const out = {} as Breakdown;
    for (const k of keys) {
      const v = parsed[k];
      if (typeof v !== "number" || !Number.isFinite(v)) return null;
      out[k] = v;
    }
    return out;
  } catch {
    return null;
  }
}
