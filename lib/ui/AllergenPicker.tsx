import { useTranslation } from "react-i18next";
import { Text, TouchableOpacity, View } from "react-native";

import { ALLERGEN_ANIMALS } from "../domain/allergies";
import type { Animal } from "../domain/animalParts";
import { animalLabels } from "../i18n/labels";
import colors from "./colors";

/**
 * Toggle pills for the proteins a pet is allergic to.
 *
 * Chosen from the catalogue's animals rather than typed, so a selection is
 * always something the product picker can recognise.
 */
export function AllergenPicker({
  value,
  onChange,
}: {
  value: Animal[];
  onChange: (next: Animal[]) => void;
}) {
  const { t } = useTranslation();
  const labels = animalLabels(t);

  const toggle = (animal: Animal) =>
    onChange(
      value.includes(animal)
        ? value.filter((a) => a !== animal)
        : // Keep catalogue order regardless of the order pills were tapped in.
          ALLERGEN_ANIMALS.filter((a) => a === animal || value.includes(a)),
    );

  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {ALLERGEN_ANIMALS.map((animal) => {
        const on = value.includes(animal);
        return (
          <TouchableOpacity
            key={animal}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            activeOpacity={0.7}
            onPress={() => toggle(animal)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: on ? colors.danger : colors.border,
              backgroundColor: on ? colors.dangerBg : colors.card,
              paddingHorizontal: 14,
              paddingVertical: 9,
            }}
          >
            {on && (
              <Text style={{ fontSize: 12, color: colors.danger, fontWeight: "700" }}>✕</Text>
            )}
            <Text
              style={{
                fontSize: 14,
                fontWeight: on ? "700" : "500",
                color: on ? colors.danger : colors.ink,
              }}
            >
              {labels[animal]}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
