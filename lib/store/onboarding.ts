import { create } from "zustand";
import type { PetFormData, ProfileFormData } from "../forms/schemas";

type OnboardingDraft = {
  pet: Partial<PetFormData>;
  profile: Partial<ProfileFormData>;
  allergies: string[];
  proteinPrefs: { protein: string; stance: "prefer" | "avoid" }[];
};

type OnboardingState = OnboardingDraft & {
  setPet: (patch: Partial<PetFormData>) => void;
  setProfile: (patch: Partial<ProfileFormData>) => void;
  setAllergies: (a: string[]) => void;
  setProteinPrefs: (p: { protein: string; stance: "prefer" | "avoid" }[]) => void;
  reset: () => void;
};

const empty: OnboardingDraft = {
  pet: { weightUnit: "kg", activityLevel: "moderate", neutered: false },
  profile: {
    feedsBones: true,
    hasVeggies: true,
    firstTimeOnRaw: false,
    daysPerPurchase: 7,
    dailyGramsOverride: null,
    notes: null,
  },
  allergies: [],
  proteinPrefs: [],
};

export const useOnboardingStore = create<OnboardingState>((set) => ({
  ...empty,
  setPet: (patch) => set((s) => ({ pet: { ...s.pet, ...patch } })),
  setProfile: (patch) => set((s) => ({ profile: { ...s.profile, ...patch } })),
  setAllergies: (allergies) => set({ allergies }),
  setProteinPrefs: (proteinPrefs) => set({ proteinPrefs }),
  reset: () => set(empty),
}));
