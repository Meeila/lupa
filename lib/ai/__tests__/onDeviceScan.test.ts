jest.mock("expo-image-picker", () => ({}));
jest.mock("expo-text-extractor", () => ({ isSupported: true, extractTextFromImage: jest.fn() }));
jest.mock("react-native", () => ({ Alert: { alert: jest.fn() } }));
jest.mock("../../i18n", () => ({ __esModule: true, default: { t: (k: string) => k } }));

import { resultFromLines } from "../onDeviceScan";

/**
 * resultFromLines receives what the OS text recognizer returns — one string per
 * detected line — so these fixtures are lines, exactly as Vision produced them
 * for the degraded label images.
 */
describe("resultFromLines", () => {
  it("identifies a product and its weight from recognised lines", () => {
    const r = resultFromLines(["SOKOŁÓW - PRODUKT POLSKI", "Serca z kurczaka", "opakowanie tackowe", "400 g"]);
    expect(r).toEqual({ partId: "chicken_heart", grams: 400, confidence: "high", reason: null });
  });

  it("settles bone-in versus boneless across separate lines", () => {
    const r = resultFromLines(["Udo z indyka bez kości", "mieso świeże", "1,2 kg"]);
    expect(r.partId).toBe("turkey_thigh_boneless");
    expect(r.grams).toBe(1200);
  });

  it("carries a translatable reason when unsure, and none when sure", () => {
    expect(resultFromLines(["Pierś z kurczaka", "500 g"]).reason).toBe("ambiguous");
    expect(resultFromLines(["Wątróbka drobiowa", "0,5 kg"]).reason).toBeNull();
  });

  it("reports empty text as such rather than guessing", () => {
    expect(resultFromLines([])).toEqual({ partId: null, grams: null, confidence: "low", reason: "no_text" });
  });

  it("keeps the weight even when the product is unknown", () => {
    const r = resultFromLines(["Karma premium", "Masa netto 2 kg"]);
    expect(r.partId).toBeNull();
    expect(r.grams).toBe(2000);
  });
});
