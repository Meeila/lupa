import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";
import { Alert, Text, TouchableOpacity, View } from "react-native";
import { PhotoAvatar } from "./PhotoAvatar";
import colors from "./colors";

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
    Alert.alert("Camera permission needed", "Enable it in Settings to take a photo.");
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
    Alert.alert("Photo library permission needed", "Enable it in Settings to pick a photo.");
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
  const open = () => {
    const actions: { text: string; onPress?: () => void; style?: "cancel" | "destructive" }[] = [
      {
        text: "Take photo",
        onPress: async () => {
          const next = await takePhoto();
          if (next) onChange(next);
        },
      },
      {
        text: "Choose from library",
        onPress: async () => {
          const next = await pickFromLibrary();
          if (next) onChange(next);
        },
      },
    ];
    if (uri) {
      actions.push({
        text: "Remove photo",
        onPress: () => onChange(null),
        style: "destructive",
      });
    }
    actions.push({ text: "Cancel", style: "cancel" });
    Alert.alert("Pet photo", uri ? "Update or remove the photo." : "Add a photo.", actions);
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
        {uri ? "Tap to change photo" : "Tap to add photo"}
      </Text>
    </View>
  );
}
