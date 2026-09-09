import { router } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { Button } from "../../lib/ui/Button";
import { Card } from "../../lib/ui/Card";
import { useTranslation } from "react-i18next";

export default function Welcome() {
  const { t } = useTranslation();
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
      <View className="flex-1 px-6 pt-8 gap-6">
        <View className="gap-3">
          <Text className="text-4xl font-bold text-ink">Lupa</Text>
          <Text className="text-base text-muted">
            {t("onboarding.tagline")}
          </Text>
        </View>

        <Card className="gap-3">
          <Text className="text-base font-semibold text-ink">{t("onboarding.whatWeSetUp")}</Text>
          <Bullet text={t("onboarding.bulletBasics")} />
          <Bullet text={t("onboarding.bulletDiet")} />
          <Bullet text={t("onboarding.bulletPortion")} />
        </Card>

        <View className="flex-1" />

        <Button
          label={t("onboarding.addFirstPet")}
          onPress={() => router.push("/(onboarding)/pet/name")}
        />

        <Text className="pb-2 text-center text-xs text-muted">
          {t("onboarding.disclaimer")}
        </Text>
      </View>
    </ScrollView>
  );
}

function Bullet({ text }: { text: string }) {
  return (
    <View className="flex-row gap-2">
      <Text className="text-brand">•</Text>
      <Text className="flex-1 text-sm text-ink">{text}</Text>
    </View>
  );
}
