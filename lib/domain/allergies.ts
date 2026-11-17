import { animalFromText } from "../ai/matchCatalogue";
import type { Animal, AnimalPart } from "./animalParts";

/**
 * The proteins a pet can be allergic to, as far as this app can act on it.
 *
 * Allergies used to be free text, which could never be matched to anything —
 * "kurczak", "kurczaka" and a typo'd "kurcxak" are three different strings. They
 * are now chosen from the catalogue's own animals, so every stored value means
 * something the product picker can check against.
 *
 * Vegetables and fruit are deliberately absent: the catalogue groups them as
 * whole categories, and "allergic to vegetables" is not a real selection.
 */
export const ALLERGEN_ANIMALS: Animal[] = [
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
];

/**
 * Reads stored allergy rows into animals.
 *
 * New rows hold an animal key. Rows written before the pills existed hold free
 * text, which is mapped through the same term table the label matcher uses — so
 * a pet saved with "kurczak" keeps its chicken allergy. Anything unmappable is
 * dropped rather than guessed at.
 */
export function parseAllergens(ingredients: string[]): Animal[] {
  const found = new Set<Animal>();
  for (const raw of ingredients) {
    const value = raw.trim();
    const animal = (ALLERGEN_ANIMALS as string[]).includes(value)
      ? (value as Animal)
      : animalFromText(value);
    if (animal && ALLERGEN_ANIMALS.includes(animal)) found.add(animal);
  }
  return ALLERGEN_ANIMALS.filter((a) => found.has(a));
}

export function isAllergen(part: Pick<AnimalPart, "animal">, allergens: Animal[]): boolean {
  return allergens.includes(part.animal);
}
