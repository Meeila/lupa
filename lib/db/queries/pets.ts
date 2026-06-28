import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "../client";
import {
  allergies,
  pets,
  petProfiles,
  proteinPrefs,
  type NewPet,
  type NewPetProfile,
  type Pet,
  type PetProfile,
} from "../schema";

export type PetWithProfile = Pet & { profile: PetProfile };

export async function listActivePets(): Promise<PetWithProfile[]> {
  const rows = await db
    .select()
    .from(pets)
    .leftJoin(petProfiles, eq(pets.id, petProfiles.petId))
    .where(isNull(pets.archivedAt))
    .orderBy(asc(pets.createdAt));

  return rows.map((r) => ({
    ...r.pets,
    profile: r.pet_profiles ?? defaultProfile(r.pets.id),
  }));
}

export async function getPet(id: number): Promise<PetWithProfile | null> {
  const row = await db
    .select()
    .from(pets)
    .leftJoin(petProfiles, eq(pets.id, petProfiles.petId))
    .where(eq(pets.id, id))
    .get();
  if (!row) return null;
  return { ...row.pets, profile: row.pet_profiles ?? defaultProfile(row.pets.id) };
}

export async function createPetWithProfile(
  pet: NewPet,
  profile: Omit<NewPetProfile, "petId">,
  opts: { allergyList?: string[]; proteinList?: { protein: string; stance: "prefer" | "avoid" }[] } = {},
): Promise<number> {
  const inserted = await db.insert(pets).values(pet).returning({ id: pets.id });
  const petId = inserted[0].id;
  await db.insert(petProfiles).values({ ...profile, petId });

  if (opts.allergyList?.length) {
    await db
      .insert(allergies)
      .values(opts.allergyList.map((ingredient) => ({ petId, ingredient })));
  }
  if (opts.proteinList?.length) {
    await db
      .insert(proteinPrefs)
      .values(opts.proteinList.map((p) => ({ petId, ...p })));
  }
  return petId;
}

export async function updatePet(id: number, patch: Partial<Pet>) {
  await db.update(pets).set(patch).where(eq(pets.id, id));
}

export async function updatePetProfile(petId: number, patch: Partial<PetProfile>) {
  await db.update(petProfiles).set(patch).where(eq(petProfiles.petId, petId));
}

export async function archivePet(id: number) {
  await db.update(pets).set({ archivedAt: new Date() }).where(eq(pets.id, id));
}

export async function deletePet(id: number) {
  await db.delete(pets).where(eq(pets.id, id));
}

export async function listAllergies(petId: number) {
  return db.select().from(allergies).where(eq(allergies.petId, petId));
}

export async function listProteinPrefs(petId: number) {
  return db.select().from(proteinPrefs).where(eq(proteinPrefs.petId, petId));
}

export async function replaceAllergies(petId: number, ingredients: string[]) {
  await db.delete(allergies).where(eq(allergies.petId, petId));
  if (ingredients.length) {
    await db.insert(allergies).values(ingredients.map((ingredient) => ({ petId, ingredient })));
  }
}

export async function replaceProteinPrefs(
  petId: number,
  prefs: { protein: string; stance: "prefer" | "avoid" }[],
) {
  await db.delete(proteinPrefs).where(eq(proteinPrefs.petId, petId));
  if (prefs.length) {
    await db.insert(proteinPrefs).values(prefs.map((p) => ({ petId, ...p })));
  }
}

function defaultProfile(petId: number): PetProfile {
  return {
    petId,
    firstTimeOnRaw: false,
    feedsBones: true,
    hasVeggies: true,
    daysPerPurchase: 7,
    dailyGramsOverride: null,
    percentOverride: null,
    compositionOverride: null,
    notes: null,
  };
}
