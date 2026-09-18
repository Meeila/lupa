import { create } from "zustand";
import type { PetFormData, ProfileFormData } from "../forms/schemas";

type OnboardingDraft = {
  pet: Partial<PetFormData>;
  profile: Partial<ProfileFormData>;
  allergies: string[];
  proteinPrefs: { protein: string; stance: "prefer" | "avoid" }[];
  /** Per-component fraction override (must sum to 1) or null to use defaults. */
  compositionOverride: {
    muscle: number;
    bone: number;
    organs: number;
    liver: number;
    veg: number;
    fruits: number;
  } | null;
};

type OnboardingState = OnboardingDraft & {
  setPet: (patch: Partial<PetFormData>) => void;
  setProfile: (patch: Partial<ProfileFormData>) => void;
  setAllergies: (a: string[]) => void;
  setProteinPrefs: (p: { protein: string; stance: "prefer" | "avoid" }[]) => void;
  setCompositionOverride: (c: OnboardingDraft["compositionOverride"]) => void;
  reset: () => void;
};

const empty: OnboardingDraft = {
  pet: { weightUnit: "kg", activityLevel: "moderate", weightGoal: "maintain", neutered: false },
  profile: {
    feedsBones: true,
    hasVeggies: true,
    firstTimeOnRaw: false,
    daysPerPurchase: 7,
    dailyGramsOverride: null,
    percentOverride: null,
    notes: null,
  },
  allergies: [],
  proteinPrefs: [],
  compositionOverride: null,
};

export const useOnboardingStore = create<OnboardingState>((set) => ({
  ...empty,
  setPet: (patch) => set((s) => ({ pet: { ...s.pet, ...patch } })),
  setProfile: (patch) => set((s) => ({ profile: { ...s.profile, ...patch } })),
  setAllergies: (allergies) => set({ allergies }),
  setProteinPrefs: (proteinPrefs) => set({ proteinPrefs }),
  setCompositionOverride: (compositionOverride) => set({ compositionOverride }),
  reset: () => set(empty),
}));
