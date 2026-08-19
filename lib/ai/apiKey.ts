import * as SecureStore from "expo-secure-store";

const KEY = "anthropic_api_key";
const OCR_KEY = "ocr_space_api_key";

/**
 * The user's own Anthropic key, kept in the device keychain rather than the
 * settings table — it's a secret, and this keeps it out of the app database
 * and out of any backup of it.
 */
export async function getApiKey(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(KEY);
  } catch {
    // A locked or unavailable keychain reads as "no key" rather than crashing
    // the screen that asked.
    return null;
  }
}

export async function setApiKey(value: string): Promise<void> {
  await SecureStore.setItemAsync(KEY, value.trim());
}

export async function clearApiKey(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY);
}

/** Enough of the key to recognise it, never the whole thing. */
export function maskKey(value: string): string {
  if (value.length <= 12) return "•".repeat(value.length);
  return `${value.slice(0, 7)}…${value.slice(-4)}`;
}

/** The OCR.space key, stored the same way. Its free tier covers 25k scans a month. */
export async function getOcrKey(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(OCR_KEY);
  } catch {
    return null;
  }
}

export async function setOcrKey(value: string): Promise<void> {
  await SecureStore.setItemAsync(OCR_KEY, value.trim());
}

export async function clearOcrKey(): Promise<void> {
  await SecureStore.deleteItemAsync(OCR_KEY);
}
