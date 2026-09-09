import type { AnimalPart } from "../domain/animalParts";
import { CATALOGUE_PL } from "./catalogue.pl";

/**
 * The catalogue's own English names live on the part; other languages override
 * them here. Falling back to the part means a newly added product still shows
 * something sensible, and the completeness test says which ones need work.
 */
export function partText(part: AnimalPart, language: string): { label: string; note?: string } {
  if (language === "pl") {
    const pl = CATALOGUE_PL[part.id];
    if (pl) return pl;
  }
  return { label: part.label, note: part.note };
}
