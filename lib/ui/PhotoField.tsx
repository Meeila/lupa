import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { Alert, Text, TouchableOpacity, View } from "react-native";
import { PhotoAvatar } from "./PhotoAvatar";
import colors from "./colors";
import { useTranslation } from "react-i18next";
// takePhoto/pickFromLibrary run outside React, so they use the standalone t.
import i18n from "../i18n";

type Props = {
  uri: string | null | undefined;
  species?: "dog" | "cat";
  onChange: (uri: string | null) => void;
};

/**
 * Copy a picker-returned URI into the app's documents directory so it survives
 * across launches and the picker's temp file cleanup.
 */
async function persistPhoto(sourceUri: string): Promise<string> {
  const docDir = FileSystem.documentDirectory;
  if (!docDir) return sourceUri;
  const filename = `pet_${Date.now()}.jpg`;
  const dest = docDir + filename;
  await FileSystem.copyAsync({ from: sourceUri, to: dest });
  return dest;
}

async function takePhoto(): Promise<string | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) {
    Alert.alert(i18n.t("photo.cameraDeniedTitle"), i18n.t("photo.cameraDeniedBody"));
    return null;
  }
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: "images",
    quality: 0.8,
    allowsEditing: true,
    aspect: [1, 1],
  });
  if (result.canceled || !result.assets?.[0]) return null;
  return persistPhoto(result.assets[0].uri);
}

async function pickFromLibrary(): Promise<string | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert(i18n.t("photo.libraryDeniedTitle"), i18n.t("photo.libraryDeniedBody"));
    return null;
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: "images",
    quality: 0.8,
    allowsEditing: true,
    aspect: [1, 1],
  });
  if (result.canceled || !result.assets?.[0]) return null;
  return persistPhoto(result.assets[0].uri);
}

export function PhotoField({ uri, species, onChange }: Props) {
  const { t } = useTranslation();
  const open = () => {
    const actions: { text: string; onPress?: () => void; style?: "cancel" | "destructive" }[] = [
      {
        text: t("photo.takePhoto"),
        onPress: async () => {
          const next = await takePhoto();
          if (next) onChange(next);
        },
      },
      {
        text: t("photo.chooseFromLibrary"),
        onPress: async () => {
          const next = await pickFromLibrary();
          if (next) onChange(next);
        },
      },
    ];
    if (uri) {
      actions.push({
        text: t("photo.removePhoto"),
        onPress: () => onChange(null),
        style: "destructive",
      });
    }
    actions.push({ text: t("common.cancel"), style: "cancel" });
    Alert.alert(t("photo.sheetTitle"), uri ? t("photo.sheetUpdate") : t("photo.sheetAdd"), actions);
  };

  return (
    <View style={{ alignItems: "center", gap: 8 }}>
      <TouchableOpacity activeOpacity={0.8} onPress={open}>
        <View
          style={{
            borderRadius: 64,
            padding: 4,
            borderWidth: 2,
            borderColor: colors.brandSoft,
            backgroundColor: "#fff",
          }}
        >
          <PhotoAvatar uri={uri ?? null} species={species} size="xl" />
        </View>
      </TouchableOpacity>
      <Text style={{ fontSize: 12, color: colors.brand, fontWeight: "600" }}>
        {uri ? t("photo.tapToChange") : t("photo.tapToAdd")}
      </Text>
    </View>
  );
}
