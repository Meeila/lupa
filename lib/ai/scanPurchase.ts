import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import * as SecureStore from "expo-secure-store";
import { Alert } from "react-native";

import { recordScanEvent } from "../db/queries/scanEvents";
import { accessMessage, scanAccess } from "./entitlement";
import { directAnthropicProvider, describeError, ScanError, type ScanProvider } from "./provider";
import type { ScanResult } from "./scanSchema";

export type { ScanResult } from "./scanSchema";

/** Long edge, in pixels. Labels stay legible well below the model's 2576px ceiling,
 *  and a smaller image is markedly cheaper per scan. */
const MAX_EDGE = 1024;

export type ScanOutcome =
  | { ok: true; result: ScanResult }
  | { ok: false; message: string }
  | { ok: false; cancelled: true; message?: undefined };

async function capture(source: "camera" | "library"): Promise<string | null> {
  if (source === "camera") {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Camera permission needed", "Enable it in Settings to scan labels.");
      return null;
    }
  } else {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Photo library permission needed", "Enable it in Settings to scan labels.");
      return null;
    }
  }

  const result =
    source === "camera"
      ? await ImagePicker.launchCameraAsync({ mediaTypes: "images", quality: 0.8 })
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: "images", quality: 0.8 });

  if (result.canceled || !result.assets?.[0]) return null;
  return result.assets[0].uri;
}

/** Downscale and JPEG-encode, so the request carries a small image rather than a phone-camera original. */
async function toBase64(uri: string): Promise<string> {
  const context = ImageManipulator.ImageManipulator.manipulate(uri).resize({ width: MAX_EDGE });
  const image = await context.renderAsync();
  const saved = await image.saveAsync({
    compress: 0.7,
    format: ImageManipulator.SaveFormat.JPEG,
    base64: true,
  });
  if (!saved.base64) throw new ScanError("Couldn't read that photo.");
  return saved.base64;
}

function providerFor(access: Extract<Awaited<ReturnType<typeof scanAccess>>, { allowed: true }>): {
  provider: ScanProvider;
  label: "own_key" | "subscription";
} {
  if (access.via === "own_key") {
    return { provider: directAnthropicProvider(access.apiKey), label: "own_key" };
  }
  // The hosted provider lands here once the paid plan exists; the call site above
  // and the purchase form below don't change when it does.
  throw new ScanError("Subscription scanning isn't available yet.");
}

/**
 * Take (or pick) a photo and identify the purchase.
 *
 * Never throws: every path returns an outcome the form can show, because a
 * failed scan must still leave manual entry working.
 */
export async function captureAndEncode(source: "camera" | "library"): Promise<string | null> {
  const uri = await capture(source);
  if (!uri) return null;
  return toBase64(uri);
}

export async function scanPurchase(source: "camera" | "library"): Promise<ScanOutcome> {
  const access = await scanAccess();
  if (!access.allowed) return { ok: false, message: accessMessage(access.reason) };

  const uri = await capture(source);
  if (!uri) return { ok: false, cancelled: true };

  const { provider, label } = providerFor(access);

  try {
    const base64 = await toBase64(uri);
    const result = await provider.scan(base64);
    await recordScanEvent({ outcome: "ok", provider: label, partId: result.partId });
    return { ok: true, result };
  } catch (e) {
    const refused = e instanceof ScanError && e.message.includes("declined");
    await recordScanEvent({
      outcome: refused ? "refused" : "error",
      provider: label,
      partId: null,
    });
    return { ok: false, message: describeError(e) };
  }
}

const COMPARE_FLAG = "scan_compare_mode";

/** Whether a scan should run every reader and let the user pick. */
export async function isCompareMode(): Promise<boolean> {
  return (await SecureStore.getItemAsync(COMPARE_FLAG)) === "1";
}

export async function setCompareMode(on: boolean): Promise<void> {
  await SecureStore.setItemAsync(COMPARE_FLAG, on ? "1" : "0");
}
