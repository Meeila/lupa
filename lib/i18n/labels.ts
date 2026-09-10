import type { TFunction } from "i18next";

import type { Component } from "../domain/barf";
import type { Animal, PartCategory } from "../domain/animalParts";
import { ANIMAL_ORDER, CATEGORY_ORDER } from "../domain/animalParts";
import { ROW_ORDER, type RowKey } from "../domain/stockUp";

/**
 * Translated versions of the domain's label maps.
 *
 * The domain keeps the keys and the ordering — those are data, not copy — and
 * the words live with the rest of the translations. Each of these takes `t`
 * rather than reading i18n directly so callers go through useTranslation and
 * therefore re-render when the language changes.
 */
export function rowLabels(t: TFunction): Record<RowKey, string> {
  return Object.fromEntries(ROW_ORDER.map((k) => [k, t(`rows.${k}`)])) as Record<RowKey, string>;
}

export function animalLabels(t: TFunction): Record<Animal, string> {
  return Object.fromEntries(ANIMAL_ORDER.map((a) => [a, t(`animals.${a}`)])) as Record<
    Animal,
    string
  >;
}

export function categoryLabels(t: TFunction): Record<PartCategory, string> {
  return Object.fromEntries(CATEGORY_ORDER.map((c) => [c, t(`categories.${c}`)])) as Record<
    PartCategory,
    string
  >;
}

const COMPONENT_ORDER: Component[] = ["muscle", "bone", "organs", "liver", "veg", "fruits"];

export function componentLabels(t: TFunction): Record<Component, string> {
  return Object.fromEntries(COMPONENT_ORDER.map((c) => [c, t(`components.${c}`)])) as Record<
    Component,
    string
  >;
}
