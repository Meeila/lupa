import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { listActivePets } from "../lib/db/queries/pets";
import { getSettings, updateSettings } from "../lib/db/queries/settings";

type Bootstrap =
  | { state: "loading" }
  | { state: "onboarding" }
  | { state: "ready"; activePetId: number };

export default function Index() {
  const [bootstrap, setBootstrap] = useState<Bootstrap>({ state: "loading" });

  useEffect(() => {
    void (async () => {
      const pets = await listActivePets();
      if (pets.length === 0) {
        setBootstrap({ state: "onboarding" });
        return;
      }
      const settings = await getSettings();
      let activePetId = settings.activePetId;
      if (!activePetId || !pets.find((p) => p.id === activePetId)) {
        activePetId = pets[0].id;
        await updateSettings({ activePetId });
      }
      setBootstrap({ state: "ready", activePetId });
    })();
  }, []);

  if (bootstrap.state === "loading") {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator />
      </View>
    );
  }
  if (bootstrap.state === "onboarding") return <Redirect href="/(onboarding)/welcome" />;
  return <Redirect href="/(tabs)" />;
}
