/**
 * Polish strings. Mirrors the key tree in en.ts; see the note there about
 * plural suffixes (Polish uses _one/_few/_many).
 */
const pl = {
  common: {
    cancel: "Anuluj",
    save: "Zapisz",
    delete: "Usuń",
    edit: "Edytuj",
    done: "Gotowe",
    tryAgain: "Spróbuj ponownie.",
    grams: "g",
    kilograms: "kg",
    pounds: "lb",
  },
  tabs: {
    today: "Dziś",
    stock: "Zapasy",
    profile: "Profil",
  },
  today: {
    planStockUp: "Zaplanuj zakupy",
    dailyPortion: "Dzienna porcja: {{grams}} g",
    // Reads next to a large number: "7 dni zapasu". Phrasing it this way
    // sidesteps Polish verb agreement, which would otherwise change with the
    // count as well as the noun.
    daysLeft_one: "dzień zapasu",
    daysLeft_few: "dni zapasu",
    daysLeft_many: "dni zapasu",
    startsOn: "Start {{date}}",
    inDays_one: "za {{count}} dzień",
    inDays_few: "za {{count}} dni",
    inDays_many: "za {{count}} dni",
    meatAndBone: "mięso i kości",
    liver: "wątroba",
    giblets: "podroby",
    fruitsAndVegetables: "owoce i warzywa",
    nutrientA11y: "{{grams}} gramów {{label}}",
  },
  profile: {
    yourPets: "Twoje zwierzaki",
    noPets: "Nie masz jeszcze żadnego zwierzaka.",
    settings: "Ustawienia",
    defaultWeightUnit: "Domyślna jednostka wagi",
    kilograms: "Kilogramy",
    pounds: "Funty",
    language: "Język",
    languageSystem: "Systemowy",
    dailyPortion: "Dzienna porcja: {{grams}} g",
    reminders: "Przypomnienia",
    addReminder: "Dodaj przypomnienie",
    removeReminder: "Usuń przypomnienie",
    daysBeforeRunout: "Dni przed końcem zapasu",
    daysBeforeHint: "0 = w dniu, w którym zapas się kończy",
    timeOfDay: "Godzina",
    timeOfDayHint: "Kiedy ma przyjść przypomnienie",
    leadDaysError: "Liczba dni musi być z zakresu 0-14",
    reminderOnRunout: "W dniu końca zapasu",
    reminderDaysBefore_one: "{{count}} dzień wcześniej",
    reminderDaysBefore_few: "{{count}} dni wcześniej",
    reminderDaysBefore_many: "{{count}} dni wcześniej",
    reminderAt: "{{when}} o {{time}}",
    footerOffline: "Lupa v1.0 · wszystkie dane zostają na tym urządzeniu",
    footerScanning:
      "Lupa v1.0 · dane zostają na tym urządzeniu — do Anthropic trafiają tylko skany etykiet",
    disclaimer:
      "Porcje wyliczane są na podstawie ogólnych zasad żywienia surowego, to nie jest porada weterynaryjna. Skonsultuj się z weterynarzem przed zmianą diety pupila.",
  },
};

export default pl;
