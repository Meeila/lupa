import { useQuery } from "@tanstack/react-query";
import { getPet, listActivePets, type PetWithProfile } from "../db/queries/pets";

export function usePets() {
  return useQuery({
    queryKey: ["pets"],
    queryFn: () => listActivePets(),
  });
}

export function usePet(petId: number | null | undefined) {
  return useQuery({
    queryKey: ["pet", petId],
    queryFn: () => (petId ? getPet(petId) : Promise.resolve<PetWithProfile | null>(null)),
    enabled: petId != null,
  });
}
