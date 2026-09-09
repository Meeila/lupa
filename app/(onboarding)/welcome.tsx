import { router } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { Button } from "../../lib/ui/Button";
import { Card } from "../../lib/ui/Card";

export default function Welcome() {
  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
      <View className="flex-1 px-6 pt-8 gap-6">
        <View className="gap-3">
          <Text className="text-4xl font-bold text-ink">BARF</Text>
          <Text className="text-base text-muted">
            Calculate raw-diet portions, plan your stock-ups, and keep track of what you’ve
            bought — all on-device.
          </Text>
        </View>

        <Card className="gap-3">
          <Text className="text-base font-semibold text-ink">What we'll set up</Text>
          <Bullet text="Your pet's basics — weight, age, activity level" />
          <Bullet text="Diet preferences — bones, veggies, allergies, proteins" />
          <Bullet text="A daily portion + a 3-day low-stock reminder" />
        </Card>

        <View className="flex-1" />

        <Button
          label="Add my first pet"
          onPress={() => router.push("/(onboarding)/pet/name")}
        />

        <Text className="pb-2 text-center text-xs text-muted">
          BARF works out portions from general raw-feeding guidelines. It isn’t veterinary
          advice — check with your vet before changing your pet’s diet, especially if they
          have a health condition.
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
