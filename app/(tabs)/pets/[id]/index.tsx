import { router, useLocalSearchParams } from "expo-router";
import { useMemo } from "react";
import { ActivityIndicator, Alert, ScrollView, Text, View } from "react-native";
import { useQueryClient } from "@tanstack/react-query";
import { deletePet, listActivePets } from "../../../../lib/db/queries/pets";
import { updateSettings } from "../../../../lib/db/queries/settings";
import { calculateBarf, parseCompositionOverride, type Component } from "../../../../lib/domain/barf";
import { componentLabels } from "../../../../lib/i18n/labels";
import { usePet } from "../../../../lib/hooks/usePets";
import { useDaysLeft } from "../../../../lib/hooks/useDaysLeft";
import { formatDate } from "../../../../lib/i18n/dates";
import { formatKg } from "../../../../lib/i18n/numbers";
import { parseISO } from "date-fns";
import { Button } from "../../../../lib/ui/Button";
import { Card } from "../../../../lib/ui/Card";
import { PhotoAvatar } from "../../../../lib/ui/PhotoAvatar";
import { Pill } from "../../../../lib/ui/Pill";
import { useTranslation } from "react-i18next";

export default function PetDetail() {
  const { t } = useTranslation();
  const components = componentLabels(t);
  const { id } = useLocalSearchParams<{ id: string }>();
  const petId = Number(id);
  const pet = usePet(petId);
  const daysLeft = useDaysLeft(petId);
  const qc = useQueryClient();

  const calc = useMemo(() => {
    if (!pet.data) return null;
    return calculateBarf({
      species: pet.data.species,
      weightG: pet.data.weightG,
      birthdate: pet.data.birthdate,
      activityLevel: pet.data.activityLevel,
      weightGoal: pet.data.weightGoal,
      targetWeightG: pet.data.targetWeightG,
      feedsBones: pet.data.profile.feedsBones,
      hasVeggies: pet.data.profile.hasVeggies,
      override: pet.data.profile.dailyGramsOverride,
      percentOverride: pet.data.profile.percentOverride,
      compositionOverride: parseCompositionOverride(pet.data.profile.compositionOverride),
    });
  }, [pet.data]);

  if (pet.isLoading || !pet.data) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator />
      </View>
    );
  }
  const data = pet.data;

  return (
    <ScrollView className="bg-bg" contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 120 }}>
      <View className="items-center gap-2">
        <PhotoAvatar uri={data.photoUri} species={data.species} size="xl" />
        <Text className="text-3xl font-bold text-ink">{data.name}</Text>
        <Text className="text-sm text-muted">
          {t("petDetail.summary", {
            kg: formatKg(data.weightG, 1),
            // A goal other than "maintain" is worth naming next to the activity.
            activity:
              data.weightGoal === "maintain"
                ? t(`activity.${data.activityLevel}`)
                : `${t(`activity.${data.activityLevel}`)}, ${t(`goal.short_${data.weightGoal}`)}`,
            date: formatDate(parseISO(data.birthdate), "longDate"),
          })}
        </Text>
      </View>

      {calc && (
        <Card className="gap-2">
          <Text className="text-xs uppercase tracking-wider text-muted">{t("petDetail.dailyPortion")}</Text>
          <Text className="text-3xl font-bold text-ink">
            {t("wizard.gramsPerDay", { grams: calc.dailyGrams })}
          </Text>
          {data.profile.dailyGramsOverride && (
            <Pill label={t("petDetail.manualOverride")} tone="neutral" />
          )}
        </Card>
      )}

      {calc && (
        <Card className="gap-2">
          <Text className="text-sm font-semibold text-ink">{t("petDetail.composition")}</Text>
          {(["muscle", "bone", "organs", "liver", "fruits", "veg"] as Component[])
            .filter((k) => calc.breakdown[k] > 0)
            .map((k) => (
              <View key={k} className="flex-row items-center justify-between">
                <Text className="text-sm text-ink">{components[k]}</Text>
                <Text className="text-sm font-medium text-ink">{calc.breakdown[k]} g</Text>
              </View>
            ))}
        </Card>
      )}

      {daysLeft != null && (
        <Card className="gap-1">
          <Text className="text-sm font-semibold text-ink">{t("petDetail.stock")}</Text>
          {/* Days only. The kilogram figure came from the stock tracker alone, so
              with a plan running it could read 0.00 kg beside a week of food. */}
          <Text className="text-sm text-ink">
            {daysLeft} {t("today.daysLeft", { count: daysLeft })}
          </Text>
        </Card>
      )}

      <Button label={t("petDetail.editPet")} variant="secondary" onPress={() => router.push(`/(tabs)/pets/${data.id}/edit` as any)} />
      <Button
        label={t("petDetail.deletePet")}
        variant="danger"
        onPress={() =>
          Alert.alert(
            // Not "Usunąć {name}?": the name would need declining ("Lupę").
            t("petDetail.deleteTitle"),
            t("petDetail.deleteBody"),
            [
              { text: t("common.cancel"), style: "cancel" },
              {
                text: t("common.delete"),
                style: "destructive",
                onPress: async () => {
                  await deletePet(data.id);
                  // If this was the active pet, pick another (or clear).
                  const remaining = await listActivePets();
                  await updateSettings({
                    activePetId: remaining[0]?.id ?? null,
                  });
                  void qc.invalidateQueries();
                  router.replace(remaining.length ? "/(tabs)" : "/(onboarding)/welcome");
                },
              },
            ],
          )
        }
      />
    </ScrollView>
  );
}
