/**
 * English strings. This file is the source of truth for the key tree — pl.ts
 * mirrors it, and a test asserts the two stay in step.
 *
 * Plural keys use i18next's suffixes. English needs _one/_other; Polish needs
 * _one/_few/_many, which is why key parity is checked by rule rather than by
 * requiring identical key sets.
 */
const en = {
  common: {
    cancel: "Cancel",
    save: "Save",
    delete: "Delete",
    edit: "Edit",
    done: "Done",
    tryAgain: "Try again.",
    grams: "g",
    kilograms: "kg",
    pounds: "lb",
  },
  tabs: {
    today: "Today",
    stock: "Stock",
    profile: "Profile",
  },
  today: {
    planStockUp: "Plan a stock up",
    dailyPortion: "Daily portion: {{grams}}g",
    daysLeft_one: "day left",
    daysLeft_other: "days left",
    startsOn: "Starts {{date}}",
    inDays_one: "in {{count}} day",
    inDays_other: "in {{count}} days",
    meatAndBone: "meat and bone",
    liver: "liver",
    giblets: "giblets",
    fruitsAndVegetables: "fruits and vegetables",
    nutrientA11y: "{{grams}} grams {{label}}",
  },
  profile: {
    yourPets: "Your pets",
    noPets: "No pets yet.",
    settings: "Settings",
    defaultWeightUnit: "Default weight unit",
    kilograms: "Kilograms",
    pounds: "Pounds",
    language: "Language",
    languageSystem: "System",
    dailyPortion: "Daily portion: {{grams}}g",
    reminders: "Reminders",
    addReminder: "Add reminder",
    removeReminder: "Remove reminder",
    daysBeforeRunout: "Days before runout",
    daysBeforeHint: "0 = the day stock runs out",
    timeOfDay: "Time of day",
    timeOfDayHint: "When the reminder fires",
    leadDaysError: "Lead days must be 0-14",
    reminderOnRunout: "On runout day",
    reminderDaysBefore_one: "{{count}} day before",
    reminderDaysBefore_other: "{{count}} days before",
    reminderAt: "{{when}} at {{time}}",
    footerOffline: "Lupa v1.0 · all data stays on this device",
    footerScanning: "Lupa v1.0 · your data stays on this device — only label scans are sent to Anthropic",
    disclaimer:
      "Portions follow general raw-feeding guidelines, not veterinary advice. Check with your vet before changing your pet's diet.",
  },
  stock: {
    title: "Stock",
    planStockUp: "Plan a stock-up",
    active: "Active",
    archived: "Archived",
    complete: "Complete ✓",
    planTitle_one: "{{count}}-day stock-up",
    planTitle_other: "{{count}}-day stock-up",
    createdOn: "Created {{date}}",
    targetKg: "target {{kg}} kg",
    progressKg: "{{current}} / {{target}} kg",
    emptyArchived: "Nothing archived yet. Finished plans land here with their purchases.",
    emptyActive:
      "No stock-up plans yet. Tap \u201cPlan a stock-up\u201d to size your next batch and tick off purchases as you make them.",
  },
  photo: {
    cameraDeniedTitle: "Camera permission needed",
    cameraDeniedBody: "Enable it in Settings to take a photo.",
    libraryDeniedTitle: "Photo library permission needed",
    libraryDeniedBody: "Enable it in Settings to pick a photo.",
    takePhoto: "Take photo",
    chooseFromLibrary: "Choose from library",
    removePhoto: "Remove photo",
    sheetTitle: "Pet photo",
    sheetUpdate: "Update or remove the photo.",
    sheetAdd: "Add a photo.",
    tapToChange: "Tap to change photo",
    tapToAdd: "Tap to add photo",
  },
  fields: {
    pickDate: "Pick a date",
    birthdate: "Birthdate",
  },
  purchaseRow: {
    deleteTitle: "Delete this purchase?",
    deleteBody: "It will be removed from history.",
    deleteFailed: "Couldn't delete",
    unspecified: "Unspecified",
  },
};

export default en;
export type Translations = typeof en;
