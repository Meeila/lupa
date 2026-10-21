import * as ImagePicker from "expo-image-picker";
import { extractTextFromImage, isSupported } from "expo-text-extractor";
import { Alert } from "react-native";

import i18n from "../i18n";
import { matchCatalogue, parseGrams, type MatchReason } from "./matchCatalogue";

/**
 * Label scanning, entirely on the phone.
 *
 * The photo is read by the operating system's own text recognition — Apple
 * Vision on iOS, ML Kit on Android — and the words are matched against the
 * catalogue locally. Nothing is uploaded and no key is involved, which is what
 * lets the app keep saying that no data leaves the device.
 */

export type ScanResult = {
  /** A catalogue id, or null when the label didn't resolve to one. */
  partId: string | null;
  /** Grams read off the label, or null when no weight was printed. */
  grams: number | null;
  confidence: "high" | "low";
  /** Why a low-confidence result is unsure, for the form to explain in the user's language. */
  reason: MatchReason | null;
};

export type ScanOutcome =
  | { ok: true; result: ScanResult }
  | { ok: false; message: string }
  | { ok: false; cancelled: true };

export const scanSupported = isSupported;

/** Turns recognised lines into a purchase guess. Pure, so it is tested against real OCR output. */
export function resultFromLines(lines: string[]): ScanResult {
  // The lines go through as lines: which words share a line is the strongest
  // clue a label gives about which of them form the product's name.
  const match = matchCatalogue(lines);
  return {
    partId: match.partId,
    grams: parseGrams(lines),
    confidence: match.confidence,
    reason: match.confidence === "low" ? match.reason : null,
  };
}

async function capture(source: "camera" | "library"): Promise<string | null> {
  const perm =
    source === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert(
      i18n.t(source === "camera" ? "photo.cameraDeniedTitle" : "photo.libraryDeniedTitle"),
      i18n.t("scan.permissionBody"),
    );
    return null;
  }

  const picked =
    source === "camera"
      ? await ImagePicker.launchCameraAsync({ mediaTypes: "images", quality: 1 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images", quality: 1 });
  if (picked.canceled || !picked.assets?.[0]) return null;
  return picked.assets[0].uri;
}

/**
 * Take or pick a photo and identify the purchase.
 *
 * Never throws: every path returns an outcome the form can show, because a
 * failed scan must still leave manual entry working.
 */
export async function scanLabel(source: "camera" | "library"): Promise<ScanOutcome> {
  if (!isSupported) return { ok: false, message: i18n.t("scan.unsupported") };

  const uri = await capture(source);
  if (!uri) return { ok: false, cancelled: true };

  try {
    const lines = await extractTextFromImage(uri);
    return { ok: true, result: resultFromLines(lines) };
  } catch {
    return { ok: false, message: i18n.t("scan.failed") };
  }
}
