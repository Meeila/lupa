import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { FontAwesome6 } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import colors from "../../lib/ui/colors";

const ACTIVE = colors.brand;
const INACTIVE = colors.ink;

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
                backgroundColor: focused ? colors.bg : "transparent",
                borderWidth: 1,
                borderColor: focused ? colors.border : "transparent",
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
  const { t } = useTranslation();
  return (
    <Tabs
      tabBar={(props) => <PillTabBar {...props} />}
      // sceneStyle so a screen that doesn't paint its own background still sits on `bg`.
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
    >
      <Tabs.Screen name="index" options={{ title: t("tabs.today") }} />
      <Tabs.Screen name="stock" options={{ title: t("tabs.stock") }} />
      <Tabs.Screen name="pets" options={{ title: t("tabs.profile") }} />
    </Tabs>
  );
}
