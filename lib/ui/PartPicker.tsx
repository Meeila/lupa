import { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { useTranslation } from "react-i18next";

import {
  ANIMAL_ORDER,
  CATEGORY_ORDER,
  partsByAnimal,
  type Animal,
  type AnimalPart,
  type PartCategory,
} from "../domain/animalParts";
import { isAllergen } from "../domain/allergies";
import { animalLabels, categoryLabels } from "../i18n/labels";
import { partText } from "../i18n/catalogue";
import colors from "./colors";

/** The red "Alergia" tag, shown wherever a product the pet reacts to is listed. */
export function AllergyTag({ label }: { label: string }) {
  return (
    <View
      style={{
        borderRadius: 999,
        backgroundColor: colors.dangerBg,
        paddingHorizontal: 8,
        paddingVertical: 2,
      }}
    >
      <Text style={{ fontSize: 11, fontWeight: "700", color: colors.danger }}>{label}</Text>
    </View>
  );
}

/** The product sheet: animals, each opening onto its cuts by category. */
export function PartPicker({
  open,
  onClose,
  onPick,
  selectedId,
  allergens,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (p: AnimalPart) => void;
  selectedId: string | null;
  allergens: Animal[];
}) {
  const { t, i18n } = useTranslation();
  const animals = animalLabels(t);
  const categories = categoryLabels(t);
  const grouped = useMemo(() => partsByAnimal(), []);

  const selectedAnimal = selectedId
    ? grouped[
        (Object.keys(grouped) as (keyof typeof grouped)[]).find((a) =>
          grouped[a].some((p) => p.id === selectedId),
        ) ?? "chicken"
      ][0]?.animal
    : null;

  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => ({
    chicken: false,
    turkey: false,
    duck: false,
    goose: false,
    guineafowl: false,
    rabbit: false,
    lamb: false,
    pork: false,
    beef: false,
    ...(selectedAnimal ? { [selectedAnimal]: true } : {}),
  }));

  const toggle = (a: string) =>
    setExpanded((s) => ({ ...s, [a]: !s[a] }));

  return (
    <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View className="flex-1 bg-bg">
        <View className="flex-row items-center justify-between border-b border-border px-4 py-3">
          <Text className="text-base font-semibold text-ink">{t("purchase.product")}</Text>
          <TouchableOpacity onPress={onClose} activeOpacity={0.7}>
            <Text className="text-brand font-semibold">{t("purchase.close")}</Text>
          </TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 10, paddingBottom: 40 }}>
          {ANIMAL_ORDER.map((animal) => {
            const parts = grouped[animal];
            if (!parts.length) return null;
            const isOpen = !!expanded[animal];
            const byCategory = new Map<PartCategory, AnimalPart[]>();
            for (const p of parts) {
              const arr = byCategory.get(p.category) ?? [];
              arr.push(p);
              byCategory.set(p.category, arr);
            }
            return (
              <View key={animal} className="overflow-hidden rounded-2xl border border-border bg-card">
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => toggle(animal)}
                  className="flex-row items-center justify-between px-4 py-3"
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <Text className="text-base font-semibold text-ink">{animals[animal]}</Text>
                    {allergens.includes(animal) && <AllergyTag label={t("allergy.flag")} />}
                  </View>
                  <Text className="text-lg text-muted" style={{ transform: [{ rotate: isOpen ? "90deg" : "0deg" }] }}>
                    ›
                  </Text>
                </TouchableOpacity>
                {isOpen && (
                  <View className="border-t border-border bg-bg px-3 pb-3 pt-2 gap-3">
                    {CATEGORY_ORDER.map((cat) => {
                      const list = byCategory.get(cat);
                      if (!list?.length) return null;
                      return (
                        <View key={cat} className="gap-1">
                          <Text className="px-1 text-[11px] uppercase tracking-wider text-muted">
                            {categories[cat]}
                          </Text>
                          <View className="overflow-hidden rounded-xl border border-border bg-card">
                            {list.map((p, idx) => {
                              const selected = p.id === selectedId;
                              return (
                                <Pressable
                                  key={p.id}
                                  onPress={() => onPick(p)}
                                  android_ripple={{ color: colors.brandSoft }}
                                  style={({ pressed }) => ({
                                    backgroundColor: selected ? colors.brandSoft : pressed ? "#fff1dc" : "transparent",
                                  })}
                                >
                                  <View
                                    className={
                                      "px-4 py-3 " + (idx > 0 ? "border-t border-border" : "")
                                    }
                                  >
                                    <View
                                      style={{
                                        flexDirection: "row",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        gap: 8,
                                      }}
                                    >
                                      <Text className="text-sm text-ink" style={{ flex: 1 }}>
                                        {partText(p, i18n.language).label}
                                      </Text>
                                      {isAllergen(p, allergens) && (
                                        <AllergyTag label={t("allergy.flag")} />
                                      )}
                                    </View>
                                    {partText(p, i18n.language).note ? (
                                      <Text className="text-xs text-muted">
                                        {partText(p, i18n.language).note}
                                      </Text>
                                    ) : null}
                                  </View>
                                </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  );
                })}
                  </View>
                )}
              </View>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}
