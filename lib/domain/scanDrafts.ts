import type { ScanResult } from "../ai/onDeviceScan";
import { getAnimalPart, splitForPart, type GramSplit } from "./animalParts";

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

/** A fresh row from one scan. Grams come in as text because that is what the field edits. */
export function draftFromScan(result: ScanResult): ScanDraft {
  counter += 1;
  return {
    key: `draft-${counter}`,
    partId: result.partId,
    gramsText: result.grams != null ? gramsToText(result.grams) : "",
    confidence: result.confidence,
    reason: result.reason,
  };
}

/** A blank row, for a purchase typed rather than photographed. */
export function emptyDraft(): ScanDraft {
  counter += 1;
  return { key: `draft-${counter}`, partId: null, gramsText: "", confidence: "high", reason: null };
}

/** Whole kilos read better as "1,5"; anything else stays in grams. */
export function gramsToText(grams: number): string {
  if (grams >= 1000 && grams % 100 === 0) return String(grams / 1000).replace(".", ",");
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
 * split into meat and bone.
 */
export function statusOf(drafts: ScanDraft[]): DraftStatus {
  const ready: ScanDraft[] = [];
  const missingWeight: ScanDraft[] = [];
  const missingProduct: ScanDraft[] = [];
  let totalGrams = 0;

  for (const d of drafts) {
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
