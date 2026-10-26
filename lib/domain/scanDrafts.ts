import type { ScanResult } from "../ai/onDeviceScan";
import { getAnimalPart, splitForPart, type GramSplit } from "./animalParts";
import { ROW_ORDER, type RowKey, type StockUpTotals, type Targets } from "./stockUp";

/**
 * A row in the batch-scan list: one photograph, not yet a purchase.
 *
 * Scanning a shopping trip means several labels in a row, and a scan is a
 * guess — so the drafts are held, shown and corrected together, and only
 * written when the whole list looks right. The weight stays as typed text
 * until then: a half-typed "1," is a normal state of a row being fixed, and
 * turning it into a number too early would fight the keyboard.
 */
export type ScanDraft = {
  /** Stable across edits and removals, so React keeps the right row focused. */
  key: string;
  partId: string | null;
  gramsText: string;
  /** How sure the scan was; "low" rows are the ones to look at first. */
  confidence: "high" | "low";
  /** Why it was unsure, for the UI to explain. */
  reason: ScanResult["reason"];
  /** The shot this row came from, shown in the strip. Absent for a row added by hand. */
  photoUri?: string;
};

let counter = 0;

/**
 * A fresh row from one scan. Grams come in as text because that is what the
 * field edits, and the language decides the decimal separator in it.
 */
export function draftFromScan(result: ScanResult, language: string): ScanDraft {
  counter += 1;
  return {
    key: `draft-${counter}`,
    partId: result.partId,
    gramsText: result.grams != null ? gramsToText(result.grams, language) : "",
    confidence: result.confidence,
    reason: result.reason,
  };
}

/** A blank row, for a purchase typed rather than photographed. */
export function emptyDraft(): ScanDraft {
  counter += 1;
  return { key: `draft-${counter}`, partId: null, gramsText: "", confidence: "high", reason: null };
}

/**
 * Whole kilos read better as kilos; anything else stays in grams.
 *
 * The decimal separator follows the language, because this text goes straight
 * into a field the user then edits — a Polish keyboard offers a comma, an
 * English one a dot, and a mismatch is a character they have to fix by hand.
 */
export function gramsToText(grams: number, language: string): string {
  if (grams >= 1000 && grams % 100 === 0) {
    const kg = String(grams / 1000);
    return language === "pl" ? kg.replace(".", ",") : kg;
  }
  return String(grams);
}

/** Grams from the row's text, or null when it isn't a usable weight. */
export function draftGrams(draft: ScanDraft): number | null {
  const raw = draft.gramsText.trim().replace(",", ".");
  if (!raw) return null;
  const value = parseFloat(raw);
  if (!Number.isFinite(value) || value <= 0) return null;
  // Under 50 the user means kilos — nobody buys 2 g of meat, and the field is
  // the same one the scan filled with either unit.
  const grams = value < 50 ? value * 1000 : value;
  return Math.round(grams);
}

export function draftSplit(draft: ScanDraft): GramSplit | null {
  const grams = draftGrams(draft);
  if (grams == null) return null;
  return splitForPart(draft.partId, grams);
}

/**
 * A row nobody has filled in yet.
 *
 * The list always ends with one of these, waiting for the next photo or a
 * product picked by hand, so it must not count as an unfinished purchase.
 */
export function isBlank(draft: ScanDraft): boolean {
  return !draft.partId && draft.gramsText.trim() === "";
}

export type DraftStatus = {
  /** Rows that would be written. */
  ready: ScanDraft[];
  /** Rows with no usable weight — they block the save, since a purchase needs one. */
  missingWeight: ScanDraft[];
  /** Rows saved without a product: allowed, but they carry no component split. */
  missingProduct: ScanDraft[];
  totalGrams: number;
};

/**
 * What the list would do if saved now.
 *
 * A row without a weight cannot become a purchase, so it blocks; a row without
 * a product can, exactly as a hand-typed purchase can, and only costs the
 * split into meat and bone. The trailing blank row is neither.
 */
export function statusOf(drafts: ScanDraft[]): DraftStatus {
  const ready: ScanDraft[] = [];
  const missingWeight: ScanDraft[] = [];
  const missingProduct: ScanDraft[] = [];
  let totalGrams = 0;

  for (const d of drafts) {
    if (isBlank(d)) continue;
    const grams = draftGrams(d);
    if (grams == null) {
      missingWeight.push(d);
      continue;
    }
    ready.push(d);
    totalGrams += grams;
    if (!d.partId || !getAnimalPart(d.partId)) missingProduct.push(d);
  }

  return { ready, missingWeight, missingProduct, totalGrams };
}

export type RowPreview = {
  key: RowKey;
  /** Already bought and saved. */
  savedG: number;
  /** What the rows on screen would add. */
  addingG: number;
  targetG: number;
  /** savedG + addingG, which is what the plan would read after saving. */
  totalG: number;
  /** True once the target is met — or when there is no target to meet. */
  done: boolean;
};

/**
 * What the plan's targets would look like if this list were saved.
 *
 * Shown while shopping, so the answer to "do I still need bone?" is on the
 * same screen as the trolley, rather than one save and two taps away.
 */
export function previewTargets(
  drafts: ScanDraft[],
  saved: StockUpTotals,
  targets: Targets,
): RowPreview[] {
  const adding: StockUpTotals = { muscleG: 0, boneG: 0, organsG: 0, liverG: 0, vegG: 0, fruitsG: 0 };
  for (const draft of drafts) {
    const split = draftSplit(draft);
    if (!split) continue;
    for (const key of ROW_ORDER) adding[key] += split[key];
  }

  return ROW_ORDER.map((key) => {
    const savedG = saved[key];
    const addingG = adding[key];
    const targetG = targets[key];
    const totalG = savedG + addingG;
    return { key, savedG, addingG, targetG, totalG, done: targetG <= 0 || totalG >= targetG };
  });
}
