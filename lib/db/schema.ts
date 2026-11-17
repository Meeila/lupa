import { sql } from "drizzle-orm";
import { integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const pets = sqliteTable("pets", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  species: text("species", { enum: ["dog", "cat"] }).notNull(),
  birthdate: text("birthdate").notNull(),
  weightG: integer("weight_g").notNull(),
  weightUnit: text("weight_unit", { enum: ["kg", "lb"] }).notNull().default("kg"),
  activityLevel: text("activity_level", { enum: ["sedentary", "moderate", "active"] })
    .notNull()
    .default("moderate"),
  /** Split out of activity_level by migration 0012, which moved old goal values here. */
  weightGoal: text("weight_goal", { enum: ["maintain", "weight_loss", "weight_gain"] })
    .notNull()
    .default("maintain"),
  /**
   * The weight being fed towards, when that isn't the current one.
   *
   * Veterinary practice sizes a diet from the weight the animal should be,
   * not the one it has — so this, not weightG, is what the portion is a
   * percentage of once a goal is set. Null while no goal is set, or before
   * the owner has told us the target.
   */
  targetWeightG: integer("target_weight_g"),
  neutered: integer("neutered", { mode: "boolean" }).notNull().default(false),
  photoUri: text("photo_uri"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
  archivedAt: integer("archived_at", { mode: "timestamp_ms" }),
});

export const petProfiles = sqliteTable("pet_profiles", {
  petId: integer("pet_id")
    .primaryKey()
    .references(() => pets.id, { onDelete: "cascade" }),
  firstTimeOnRaw: integer("first_time_on_raw", { mode: "boolean" })
    .notNull()
    .default(false),
  feedsBones: integer("feeds_bones", { mode: "boolean" })
    .notNull()
    .default(true),
  hasVeggies: integer("has_veggies", { mode: "boolean" })
    .notNull()
    .default(true),
  daysPerPurchase: integer("days_per_purchase").notNull().default(7),
  dailyGramsOverride: integer("daily_grams_override"),
  percentOverride: real("percent_override"),
  /** JSON: { muscle, bone, organs, liver, veg, fruits } fractions summing to 1. Null = use defaults. */
  compositionOverride: text("composition_override"),
  notes: text("notes"),
});

export const allergies = sqliteTable("allergies", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  petId: integer("pet_id")
    .notNull()
    .references(() => pets.id, { onDelete: "cascade" }),
  ingredient: text("ingredient").notNull(),
});

export const proteinPrefs = sqliteTable("protein_prefs", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  petId: integer("pet_id")
    .notNull()
    .references(() => pets.id, { onDelete: "cascade" }),
  protein: text("protein").notNull(),
  stance: text("stance", { enum: ["prefer", "avoid"] }).notNull(),
});

export const purchases = sqliteTable("purchases", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  petId: integer("pet_id")
    .notNull()
    .references(() => pets.id, { onDelete: "cascade" }),
  purchasedAt: integer("purchased_at", { mode: "timestamp_ms" }).notNull(),
  grams: integer("grams").notNull(),
  animalPartId: text("animal_part_id"),
  meatG: integer("meat_g"),
  boneG: integer("bone_g"),
  organsG: integer("organs_g"),
  liverG: integer("liver_g"),
  vegG: integer("veg_g"),
  fruitsG: integer("fruits_g"),
  sourceNote: text("source_note"),
  coversDaysPlanned: real("covers_days_planned"),
  runoutDate: integer("runout_date", { mode: "timestamp_ms" }),
  stockUpId: integer("stock_up_id"),
});

export const stockUpPlans = sqliteTable("stock_up_plans", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  petId: integer("pet_id")
    .notNull()
    .references(() => pets.id, { onDelete: "cascade" }),
  targetDays: integer("target_days").notNull(),
  dailyGramsSnapshot: integer("daily_grams_snapshot").notNull(),
  targetMuscleG: integer("target_muscle_g").notNull(),
  targetBoneG: integer("target_bone_g").notNull(),
  targetOrgansG: integer("target_organs_g").notNull(),
  targetLiverG: integer("target_liver_g").notNull(),
  targetVegG: integer("target_veg_g").notNull(),
  targetFruitsG: integer("target_fruits_g").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
  completedAt: integer("completed_at", { mode: "timestamp_ms" }),
  startedAt: integer("started_at", { mode: "timestamp_ms" }),
  archivedAt: integer("archived_at", { mode: "timestamp_ms" }),
});

export const stockState = sqliteTable("stock_state", {
  petId: integer("pet_id")
    .primaryKey()
    .references(() => pets.id, { onDelete: "cascade" }),
  currentGrams: integer("current_grams").notNull().default(0),
  lastPurchaseId: integer("last_purchase_id").references(() => purchases.id, {
    onDelete: "set null",
  }),
  runoutDate: integer("runout_date", { mode: "timestamp_ms" }),
  notifId: text("notif_id"),
  notifScheduledFor: integer("notif_scheduled_for", { mode: "timestamp_ms" }),
});

export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey().default(1),
  weightUnitDefault: text("weight_unit_default", { enum: ["kg", "lb"] })
    .notNull()
    .default("kg"),
  notifLeadDays: integer("notif_lead_days").notNull().default(3),
  // null means "follow the phone" — an explicit choice is stored, absence is not.
  language: text("language", { enum: ["pl", "en"] }),
  notifHour: integer("notif_hour").notNull().default(9),
  activePetId: integer("active_pet_id").references(() => pets.id, {
    onDelete: "set null",
  }),
});

export type Pet = typeof pets.$inferSelect;
export type NewPet = typeof pets.$inferInsert;
export type PetProfile = typeof petProfiles.$inferSelect;
export type NewPetProfile = typeof petProfiles.$inferInsert;
export type Purchase = typeof purchases.$inferSelect;
export type NewPurchase = typeof purchases.$inferInsert;
export type StockState = typeof stockState.$inferSelect;
export type StockUpPlan = typeof stockUpPlans.$inferSelect;
export type NewStockUpPlan = typeof stockUpPlans.$inferInsert;
export type Settings = typeof settings.$inferSelect;

/**
 * One row per photo scan attempt, successful or not.
 *
 * Nothing reads this yet — it accumulates so a future free tier ("N scans a
 * month") and cost tracking have history to work from, which they couldn't if
 * the table were added later.
 */
export const scanEvents = sqliteTable("scan_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  occurredAt: integer("occurred_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
  outcome: text("outcome", { enum: ["ok", "error", "refused"] }).notNull(),
  /** Which access path paid for the scan. */
  provider: text("provider", { enum: ["own_key", "subscription"] }).notNull(),
  /** The catalogue id the scan resolved to, when it resolved to one. */
  partId: text("part_id"),
  /** Which reader produced this result — the axis the comparison is measured on. */
  method: text("method", { enum: ["opus", "haiku", "ocr"] }),
  /** Grams this method read, so weight accuracy can be compared separately. */
  grams: integer("grams"),
  /** True when this is the result the user actually applied to the form. */
  chosen: integer("chosen", { mode: "boolean" }).notNull().default(false),
  /** Round-trip time, since a method being slow is a reason to reject it. */
  durationMs: integer("duration_ms"),
});

export type ScanEvent = typeof scanEvents.$inferSelect;
export type NewScanEvent = typeof scanEvents.$inferInsert;

/**
 * A pet's pending diet correction, waiting to be applied to its next stock-up.
 *
 * One row per pet: written when a plan is adjusted and ended imbalanced,
 * cleared once a new plan has absorbed it.
 */
export const carryover = sqliteTable("carryover", {
  petId: integer("pet_id")
    .primaryKey()
    .references(() => pets.id, { onDelete: "cascade" }),
  muscleG: integer("muscle_g").notNull().default(0),
  boneG: integer("bone_g").notNull().default(0),
  organsG: integer("organs_g").notNull().default(0),
  liverG: integer("liver_g").notNull().default(0),
  vegG: integer("veg_g").notNull().default(0),
  fruitsG: integer("fruits_g").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export type CarryoverRow = typeof carryover.$inferSelect;

/**
 * Days the diet is on hold — a holiday, a stay at the kennels — when the pet
 * eats something else and the portions stay in the freezer.
 *
 * One row per day rather than a from–to range, so a single day can be put back
 * without splitting anything. The day is a local calendar date ("2026-11-21"),
 * not an instant: a pause is about the day on the wall calendar, wherever the
 * phone's clock happens to be.
 */
export const dietPauses = sqliteTable(
  "diet_pauses",
  {
    petId: integer("pet_id")
      .notNull()
      .references(() => pets.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
  },
  (t) => [primaryKey({ columns: [t.petId, t.day] })],
);
