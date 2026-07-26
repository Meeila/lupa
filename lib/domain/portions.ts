import { ageMonths, compositionFor, type Breakdown, type CalcResult } from "./barf";
import type { PartComposition } from "./animalParts";
import type { Pet, PetProfile } from "../db/schema";
import colors from "../ui/colors";

export type ComponentKey = "muscle" | "bone" | "organs" | "liver" | "veg" | "fruits";

export type ComponentDailyNeed = Record<ComponentKey, number>;

export type ComponentStock = Record<ComponentKey, number>;

export type ComponentDaysLeft = Record<ComponentKey, number | null>;

export const COMPONENT_KEYS: ComponentKey[] = [
  "muscle",
  "bone",
  "organs",
  "liver",
  "fruits",
  "veg",
];

export const COMPONENT_LABELS: Record<ComponentKey, string> = {
  muscle: "Muscle meat",
  bone: "Bones",
  organs: "Other organs",
  liver: "Liver",
  veg: "Vegetables",
  fruits: "Fruits",
};

export const COMPONENT_COLORS: Record<ComponentKey, string> = {
  muscle: colors.brand,
  bone: colors.muted,
  organs: colors.warn,
  liver: "#9a3412",
  veg: colors.good,
  fruits: "#ec4899",
};

/**
 * Given a pet's daily portion size and its diet flags, return the per-component
 * grams the pet needs every day.
 */
export function dailyNeedFor(
  pet: Pick<Pet, "species" | "birthdate">,
  profile: Pick<PetProfile, "feedsBones" | "hasVeggies">,
  dailyGrams: number,
): ComponentDailyNeed {
  const isPuppy =
    (pet.species === "dog" && ageMonths(pet.birthdate) < 12) ||
    (pet.species === "cat" && ageMonths(pet.birthdate) < 12);
  const ratios = compositionFor(pet.species, profile.feedsBones, profile.hasVeggies, isPuppy);
  return {
    muscle: dailyGrams * ratios.muscle,
    bone: dailyGrams * ratios.bone,
    organs: dailyGrams * ratios.organs,
    liver: dailyGrams * ratios.liver,
    veg: dailyGrams * ratios.veg,
    fruits: dailyGrams * ratios.fruits,
  };
}

/**
 * Convert running purchase totals into a per-component days-left view.
 * Returns null for any component whose daily need is zero (so we don't divide
 * by zero — e.g. a no-bones pet shouldn't have a "0 days of bone").
 */
export function daysLeftFor(
  stock: ComponentStock,
  need: ComponentDailyNeed,
): ComponentDaysLeft {
  const out = {} as ComponentDaysLeft;
  for (const k of COMPONENT_KEYS) {
    if (need[k] <= 0) {
      out[k] = null;
    } else {
      out[k] = stock[k] / need[k];
    }
  }
  return out;
}

export function lowestDaysLeft(days: ComponentDaysLeft): {
  component: ComponentKey | null;
  days: number | null;
} {
  let min: number | null = null;
  let which: ComponentKey | null = null;
  for (const k of COMPONENT_KEYS) {
    const v = days[k];
    if (v == null) continue;
    if (min == null || v < min) {
      min = v;
      which = k;
    }
  }
  return { component: which, days: min };
}

/** Used by purchase preview + ledger to show calc.percent + breakdown together. */
export function dailyBreakdownGrams(calc: CalcResult): Breakdown {
  return calc.breakdown;
}

// Re-export PartComposition so consumers have a single import for the
// composition types if they need both kinds.
export type { PartComposition };
