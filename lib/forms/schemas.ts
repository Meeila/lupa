import { z } from "zod";

export const speciesSchema = z.enum(["dog", "cat"]);
export const weightUnitSchema = z.enum(["kg", "lb"]);
export const activityLevelSchema = z.enum([
  "sedentary",
  "moderate",
  "active",
  "weight_loss",
  "weight_gain",
]);
export const stanceSchema = z.enum(["prefer", "avoid"]);

export const petSchema = z.object({
  name: z.string().min(1, "Name is required").max(40),
  species: speciesSchema,
  birthdate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/u, "Format: YYYY-MM-DD"),
  weightG: z.number().int().positive().max(150_000),
  weightUnit: weightUnitSchema,
  activityLevel: activityLevelSchema,
  neutered: z.boolean(),
});

export const profileSchema = z.object({
  firstTimeOnRaw: z.boolean(),
  feedsBones: z.boolean(),
  hasVeggies: z.boolean(),
  daysPerPurchase: z.number().int().min(1).max(60),
  dailyGramsOverride: z.number().int().positive().nullable(),
  notes: z.string().nullable(),
});

export const allergiesSchema = z.object({
  allergies: z.array(z.string().min(1)),
});

export const proteinPrefsSchema = z.object({
  proteinPrefs: z.array(
    z.object({ protein: z.string().min(1), stance: stanceSchema }),
  ),
});

export const purchaseSchema = z.object({
  petId: z.number().int().positive(),
  grams: z.number().int().positive().max(100_000),
  purchasedAt: z.date(),
  sourceNote: z.string().nullable(),
});

export const healthLogSchema = z.object({
  petId: z.number().int().positive(),
  loggedAt: z.date(),
  bristol: z.number().int().min(1).max(7).nullable(),
  vomitCount: z.number().int().min(0).max(20).default(0),
  energy: z.number().int().min(1).max(5).nullable(),
  note: z.string().nullable(),
});

export const settingsSchema = z.object({
  weightUnitDefault: weightUnitSchema,
  notifLeadDays: z.number().int().min(0).max(14),
  notifHour: z.number().int().min(0).max(23),
});

export type PetFormData = z.infer<typeof petSchema>;
export type ProfileFormData = z.infer<typeof profileSchema>;
export type PurchaseFormData = z.infer<typeof purchaseSchema>;
export type HealthLogFormData = z.infer<typeof healthLogSchema>;
export type SettingsFormData = z.infer<typeof settingsSchema>;

export const PROTEIN_OPTIONS = [
  "chicken",
  "turkey",
  "duck",
  "beef",
  "lamb",
  "pork",
  "rabbit",
  "venison",
  "fish",
];
