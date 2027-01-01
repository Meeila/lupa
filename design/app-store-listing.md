# App Store Connect listing — Lupa v1.0

Primary language **Polish**, with an **English** localization alongside.

Character limits are Apple's. `python3 design/check-listing.py` verifies every
block below against the limit in its own heading.

> **The app is fully translated.** It follows the phone's language, with a
> System / Polski / English picker in Profile. Both listings describe an app
> the reader can actually use in their own language.

---

# Polish (primary)

### Name (limit 30)
```
Lupa: Kalkulator BARF
```

### Subtitle (limit 30)
```
Porcje, zapasy, przypomnienia
```

### Promotional text (limit 170)
```
Oblicz, ile surowego jedzenia potrzebuje Twój pupil każdego dnia, zaplanuj zakupy i zobacz, kiedy zapas się skończy — zanim naprawdę się skończy.
```

### Keywords (limit 100)
```
barf,surowa dieta,karma dla psa,żywienie psa,porcje,dieta psa,zapasy,kot,szczeniak,kalkulator
```

### Description (limit 4000)
```
Lupa oblicza, ile surowego pokarmu naprawdę potrzebuje Twój pupil, i pilnuje, czy masz go pod dostatkiem.


Podaj wagę, wiek i poziom aktywności zwierzaka, a Lupa wyliczy dzienną porcję z podziałem na mięso, kości mięsne, organy, wątrobę, warzywa i owoce. Każdy element możesz zmienić — procent masy ciała, skład, cel wagowy — a reszta przeliczy się sama.

ZAPLANUJ ZAKUPY
Zaznacz na kalendarzu okres, a Lupa policzy całe zakupy: ile kilogramów każdego składnika potrzebujesz, żeby przez ten czas przejść. Odhaczaj zakupy i patrz, jak plan się wypełnia.

FOTOGRAFUJ ETYKIETY ZAMIAST PRZEPISYWAĆ
Dodawanie zakupów to jeden ekran z aparatem: robisz zdjęcie po zdjęciu, a produkty i wagi pojawiają się na liście, którą poprawisz przed zapisaniem. Tekst rozpoznaje sam telefon — zdjęcie nigdzie nie jest wysyłane ani zapisywane.

WIEDZ, KIEDY ZAPAS SIĘ SKOŃCZY
Ekran Dziś pokazuje, ile dni zostało i jaki okres pokrywa obecna partia. Ustaw przypomnienie, a Lupa da znać, zanim jedzenie się skończy — nie po fakcie.

UTRZYMAJ RÓWNOWAGĘ DIETY
Prawdziwe zakupy nigdy nie zgadzają się z planem co do grama. Kiedy wyjdzie za dużo mięsa, a za mało kości, Lupa może przenieść tę różnicę na kolejny plan, żeby dieta sama się wyrównała, zamiast po cichu dryfować.

WSZYSTKO ZOSTAJE NA TWOIM TELEFONIE
Bez konta. Bez rejestracji. Bez serwera. Nic nie jest wysyłane ani śledzone, nie ma reklam. Usuwasz aplikację — dane znikają razem z nią.

Lupa wylicza porcje na podstawie ogólnych zasad żywienia surowego. To nie jest porada weterynaryjna — skonsultuj się z weterynarzem przed zmianą diety pupila, zwłaszcza jeśli choruje.
```

### What's New in This Version (limit 4000)
```
Pierwsze wydanie.
```

---

# English (localization)

### Name (limit 30)
```
Lupa: BARF Calculator
```

### Subtitle (limit 30)
```
Raw diet portions & stock
```

### Promotional text (limit 170)
```
Work out exactly how much raw food your dog needs each day, plan a stock-up batch, and see the day you'll run out — before you do.
```

### Keywords (limit 100)
```
raw feeding,barf diet,dog food,pet nutrition,portion,meal planner,puppy,pet care,dog,feeding
```

### Description (limit 4000)
```
Lupa works out how much raw food your pet actually needs, and keeps track of whether you have enough of it.

Tell it your pet's weight, age and activity level, and it calculates a daily portion split across muscle meat, raw meaty bones, organs, liver, vegetables and fruit. Adjust any of it — the percentage of bodyweight, the composition, a weight goal — and everything downstream follows.

PLAN A BATCH
Pick a stretch of days on the calendar and Lupa sizes the whole shop: how many kilos of each component you need to get through it. Tick purchases off as you make them and watch the plan fill up.

PHOTOGRAPH LABELS INSTEAD OF TYPING THEM
Adding purchases is one screen with the camera on it: shoot label after label and the products and weights appear in a list you fix before saving. The phone itself recognises the text — the photo is never uploaded or kept.

KNOW WHEN YOU'LL RUN OUT
The Today screen shows the days you have left and the range your current batch covers. Set a reminder and Lupa tells you before the food runs out, not after.

KEEP THE DIET HONEST
Real shopping never matches the plan exactly. When a batch comes out heavy on meat and light on bone, Lupa can carry that difference into your next plan so the balance evens out instead of quietly drifting.

EVERYTHING STAYS ON YOUR PHONE
No account. No sign-up. No server. Nothing is uploaded, nothing is tracked, and there are no ads. Delete the app and it is all gone.

Lupa calculates portions from general raw-feeding guidelines. It is not veterinary advice — please talk to your vet before changing your pet's diet, especially if they have a health condition.
```

### What's New in This Version (limit 4000)
```
First release.
```

---

# Everything else (not localized)

## URLs

| Field | Value | Status |
|---|---|---|
| Privacy Policy URL | `…/privacy.html` | **needs hosting** — see `PRIVACY.md` |
| Support URL | `…/support.html` | **needs hosting** |
| Marketing URL | `…/` (the landing page) | optional, but it is written |

## Category

- **Primary:** Lifestyle
- **Secondary:** *(leave empty)*

## Age rating

Expect **4+**. There is no objectionable content of any kind — answer every
question in the questionnaire "None".

## App Privacy — Data Collection

Answer: **"No, we do not collect data from this app."**

Accurate, including label scanning. The app makes no network requests at all:
label photos are read by the phone's built-in text recognition (Apple Vision)
and discarded, and pet photos are copied into the app's private storage. Apple
defines "collect" as transmitting data off the device, and nothing is.

> If a scanner that uploads photos is ever added — a cloud model, a hosted OCR
> service — this answer must change before the build that ships it.

## Export compliance

`ITSAppUsesNonExemptEncryption` is already `false` in `app.json`, so App Store
Connect will not ask.

## App Review notes

Apple asked for this under Guideline 2.1 (information needed) on 1 January 2027.
The same text goes in the Resolution Center reply and in the Notes field of
App Review Information, so later submissions carry it.

A screen recording is asked for alongside it — see "Screen recording" below.

```
Lupa is a raw-feeding calculator for dogs and cats. It works entirely
offline. There is no account, no sign-in, no user-generated content, no
in-app purchase and nothing to log into, so no demo credentials are needed.

1. PURPOSE AND TARGET AUDIENCE

Lupa answers the two arithmetic questions a raw diet creates every week:
how much food this animal needs per day, split into muscle meat, raw meaty
bone, organs, liver, vegetables and fruit; and how much to buy so the
freezer covers a chosen number of days.

Its audience is owners of dogs and cats fed a raw diet (commonly "BARF"),
in Poland and in English-speaking markets. People normally do these sums on
paper or in a spreadsheet, and usually notice the food has run out only
when the bowl is empty. Lupa does the sums, records what was bought against
a plan, and gives a local reminder before the stock runs out.

2. SETTING UP AND ACCESSING THE MAIN FEATURES

- On first launch the app opens onboarding, which creates the first pet
  (name, species, weight, birth date, activity level, diet preferences).
  It takes under a minute and needs nothing else.
- The Today tab then shows the calculated daily portion and its breakdown.
- Stock tab -> "Plan a stock-up": choose a number of days on the calendar
  and the app computes the grams of each component to buy.
- "Add a purchase" opens a camera viewfinder. Photograph a product label
  and the product and weight are filled in automatically.
  IMPORTANT FOR REVIEW: this needs a photograph of a real meat product
  label, for example a supermarket tray of chicken with a printed net
  weight. Pointing the camera at an arbitrary object will correctly report
  that nothing was recognised; that is not a failure. The pen icon beside
  the shutter adds an empty row for typing a purchase by hand, so the
  feature works fully without the camera.
- Today then shows the days of stock left and marks the covered days on the
  calendar. Tapping a day pauses the diet, for a holiday, and moves the
  remaining portions forward.
- Language: Profile -> Language (Polski / English). Otherwise the app
  follows the device language.
- Notification permission is requested after the first purchase is saved
  and is used only for a local low-stock reminder.

3. EXTERNAL SERVICES, TOOLS OR PLATFORMS

None. The app has no backend and makes no network requests of any kind.

- Label text is read with Apple's on-device Vision framework. Photographs
  are processed on the device, are not stored by the app, and are never
  uploaded.
- All data lives in a local SQLite database and is removed with the app.
- Notifications are local. There is no push server and no push token is
  ever requested.
- No analytics, crash reporting, advertising, authentication, AI or
  payment services are used. The privacy manifest declares
  NSPrivacyCollectedDataTypes as empty and NSPrivacyTracking as false,
  matching the "Data Not Collected" App Privacy answer.

4. REGIONAL DIFFERENCES

None. The app behaves identically in every region. The only variations are
language (Polish and English) and the weight unit: kilograms everywhere,
with an optional pounds setting offered in the English interface.

5. REGULATED INDUSTRY AND THIRD-PARTY MATERIAL

Neither applies. All text, icons and illustrations in the app are original.

The portions follow generally published raw-feeding guidance: a percentage
of bodyweight by species, age and activity, and standard ratios between
components. The app states in the Profile tab, and in the App Store
description, that this is not veterinary advice and that a vet should be
consulted before changing an animal's diet.

6. IN-APP PURCHASE

None. The app is free, with no in-app purchases, subscriptions or paid
content.
```

### Screen recording

Apple wants it captured on a physical device on the current iOS, beginning
with the app launching and following the typical user flow. Record from a
fresh install so onboarding is visible, and show, in this order:

1. launching the app and completing onboarding for one pet
2. the Today tab with the daily portion and its breakdown
3. planning a stock-up over a range of days on the calendar
4. "Add a purchase" — photographing a real meat label, the row filling in,
   the pen icon adding a row by hand, then saving
5. Today again: days of stock and the covered days marked
6. tapping a calendar day to pause the diet, and the portions moving on
7. Profile: switching language

Account, login, account-deletion, user-generated-content and paid-content
flows are on Apple's list but do not exist in this app; the reply says so.

## Screenshots

App Store Connect asks by display class. The iPhone slot is **"iPhone with
Dynamic Island (medium display)"**, which takes **1206x2622** (6.3") or
1179x2556 (6.1"); "iPhone Duo" is the foldable and iPad is not needed —
`supportsTablet` is `false`.

Apple scales these down for smaller devices, so one set per language is enough.
Capture two sets — Polish for the Polish listing, English for the English one —
by switching Profile -> Language between runs. See `SUBMITTING.md` for how.

Taken, in `design/screenshots/6.3/{pl,en}` (and at 1320x2868 in
`design/screenshots/{pl,en}`, for the larger slot if it appears), in this
order:
1. **Today** — "Lupa has food for today!", days of stock, bones on the covered days
2. **Stock** — the plan part-way through, progress bar filled
3. **Plan** — component targets and the editable list of purchases
4. **Daily portion** — the percentage slider inside its recommended band
5. **Profile** — pets, language, reminders

Retake with `design/seed-screenshots.sh <udid> <pl|en>`, which seeds the demo
data they show. The camera screen is deliberately not among them: a simulator
has no camera, so it photographs as a black panel.

A shot of the camera screen would have to come from a real phone.
