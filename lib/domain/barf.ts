export type Species = "dog" | "cat";
export type ActivityLevel =
  | "sedentary"
  | "moderate"
  | "active"
  | "weight_loss"
  | "weight_gain";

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
  feedsBones: boolean;
  hasVeggies: boolean;
  override?: number | null;
  /** for tests; defaults to current date */
  now?: Date;
};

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
    if (months < 12) return { percent: 0.05, isPuppy: true, months };
    const adult: Record<ActivityLevel, number> = {
      sedentary: 0.02,
      moderate: 0.025,
      active: 0.03,
      weight_loss: 0.015,
      weight_gain: 0.04,
    };
    return { percent: adult[input.activityLevel], isPuppy: false, months };
  }

  // cat
  if (months < 12) return { percent: 0.06, isPuppy: true, months };
  const adultCat: Record<ActivityLevel, number> = {
    sedentary: 0.02,
    moderate: 0.03,
    active: 0.04,
    weight_loss: 0.02,
    weight_gain: 0.04,
  };
  return { percent: adultCat[input.activityLevel], isPuppy: false, months };
}

export function compositionFor(
  species: Species,
  feedsBones: boolean,
  hasVeggies: boolean,
): Breakdown {
  const base: Breakdown = species === "dog" ? { ...DOG_DEFAULT } : { ...CAT_DEFAULT };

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

export function calculateBarf(input: CalcInput): CalcResult {
  const { percent, isPuppy, months } = dailyPercentFor(input);
  const calculated = Math.round(input.weightG * percent);
  const dailyGrams = input.override && input.override > 0 ? input.override : calculated;

  const ratios = compositionFor(input.species, input.feedsBones, input.hasVeggies);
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

export const COMPONENT_LABEL: Record<Component, string> = {
  muscle: "Muscle meat",
  bone: "Raw meaty bones",
  organs: "Organs (other)",
  liver: "Liver",
  fruits: "Fruits",
  veg: "Vegetables",
};
