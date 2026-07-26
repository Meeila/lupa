import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { FontAwesome6 } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const ACTIVE = "#fd4900";
const INACTIVE = "#410600";

const TAB_ICONS: Record<string, string> = {
  index: "drumstick-bite",
  stock: "cubes-stacked",
  pets: "paw",
};

function PillTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 20,
        right: 20,
        bottom: Math.max(insets.bottom, 12),
      }}
    >
      <View
        style={{
          flexDirection: "row",
          backgroundColor: "rgba(255,255,255,0.9)",
          borderRadius: 30,
          padding: 4,
          borderWidth: 1,
          borderColor: "rgba(0,0,0,0.04)",
          shadowColor: "#000",
          shadowOpacity: 0.08,
          shadowRadius: 12,
          shadowOffset: { width: 0, height: 4 },
          elevation: 6,
        }}
      >
        {state.routes.map((route, i) => {
          const { options } = descriptors[route.key];
          const label = options.title ?? route.name;
          const focused = state.index === i;
          const color = focused ? ACTIVE : INACTIVE;
          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
          };
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              onPress={onPress}
              style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
                paddingVertical: 7,
                borderRadius: 26,
                backgroundColor: focused ? "#fff7ec" : "transparent",
                borderWidth: 1,
                borderColor: focused ? "#ffd6a3" : "transparent",
              }}
            >
              <FontAwesome6 name={TAB_ICONS[route.name] ?? "circle"} size={20} color={color} />
              <Text style={{ fontSize: 10, fontWeight: "600", color }}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <PillTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" options={{ title: "Today" }} />
      <Tabs.Screen name="stock" options={{ title: "Stock" }} />
      <Tabs.Screen name="pets" options={{ title: "Profile" }} />
    </Tabs>
  );
}
