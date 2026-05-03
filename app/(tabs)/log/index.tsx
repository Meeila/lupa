import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { ActivityIndicator, FlatList, Text, View } from "react-native";

import { listHealthLogs } from "../../../lib/db/queries/logs";
import { useActivePetId } from "../../../lib/hooks/useActivePet";
import { Button } from "../../../lib/ui/Button";
import { Card } from "../../../lib/ui/Card";
import { Pill } from "../../../lib/ui/Pill";

const BRISTOL_TONE = (b: number): "good" | "warn" | "bad" => {
  if (b <= 2) return "warn";
  if (b >= 6) return "bad";
  return "good";
};

export default function HealthLogIndex() {
  const activeId = useActivePetId();
  const logs = useQuery({
    queryKey: ["health-logs", activeId.data],
    queryFn: () => (activeId.data ? listHealthLogs(activeId.data) : []),
    enabled: activeId.data != null,
  });

  if (logs.isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-bg p-4">
      <FlatList
        data={logs.data ?? []}
        keyExtractor={(l) => String(l.id)}
        contentContainerStyle={{ gap: 8, paddingBottom: 16 }}
        renderItem={({ item }) => (
          <Card className="gap-2">
            <Text className="text-xs text-muted">
              {format(item.loggedAt, "EEE, MMM d · HH:mm")}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {item.bristol != null && (
                <Pill label={`Bristol ${item.bristol}`} tone={BRISTOL_TONE(item.bristol)} />
              )}
              {item.vomitCount > 0 && <Pill label={`${item.vomitCount}× vomit`} tone="bad" />}
              {item.energy != null && <Pill label={`Energy ${item.energy}/5`} tone="neutral" />}
            </View>
            {item.note ? <Text className="text-sm text-ink">{item.note}</Text> : null}
          </Card>
        )}
        ListEmptyComponent={
          <Card>
            <Text className="text-sm text-muted">No entries yet — log one when you can.</Text>
          </Card>
        }
      />
      <Button label="New entry" onPress={() => router.push("/(tabs)/log/new")} />
    </View>
  );
}
