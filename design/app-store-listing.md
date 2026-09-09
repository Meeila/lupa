# App Store Connect listing — BARF v1.0

Fill these into App Store Connect once the app record exists. Character limits
are Apple's; the counts below are checked by `design/check-listing.py`.

---

## Name (limit 30)
```
BARF — Raw Feeding Planner
```
> If "BARF" alone is available, prefer it and move the rest to the subtitle.
> The name is claimed when the app record is created, so decide first.

## Subtitle (limit 30)
```
Raw diet portions & stock
```

## Promotional text (limit 170, editable without a new build)
```
Work out exactly how much raw food your dog needs each day, plan a stock-up batch, and see the day you'll run out — before you do.
```

## Keywords (limit 100, comma-separated, no spaces after commas)
```
raw feeding,barf diet,dog food,pet nutrition,portion,meal planner,puppy,pet care,dog,feeding
```

## Description (limit 4000)
```
BARF works out how much raw food your pet actually needs, and keeps track of whether you have enough of it.

Tell it your pet's weight, age and activity level, and it calculates a daily portion split across muscle meat, raw meaty bones, organs, liver, vegetables and fruit. Adjust any of it — the percentage of bodyweight, the composition, a weight goal — and everything downstream follows.

PLAN A BATCH
Pick a stretch of days on the calendar and BARF sizes the whole shop: how many kilos of each component you need to get through it. Tick purchases off as you make them and watch the plan fill up.

KNOW WHEN YOU'LL RUN OUT
The Today screen shows the days you have left and the range your current batch covers. Set a reminder and BARF tells you before the food runs out, not after.

KEEP THE DIET HONEST
Real shopping never matches the plan exactly. When a batch comes out heavy on meat and light on bone, BARF can carry that difference into your next plan so the balance evens out instead of quietly drifting.

EVERYTHING STAYS ON YOUR PHONE
No account. No sign-up. No server. Nothing is uploaded, nothing is tracked, and there are no ads. Delete the app and it is all gone.

BARF calculates portions from general raw-feeding guidelines. It is not veterinary advice — please talk to your vet before changing your pet's diet, especially if they have a health condition.
```

## What's New in This Version (limit 4000)
```
First release.
```

---

## URLs

| Field | Value | Status |
|---|---|---|
| Privacy Policy URL | *(required)* | **needs hosting** — see `PRIVACY.md` |
| Support URL | *(required)* | **needs hosting** |
| Marketing URL | optional | skip for v1 |

## Category

- **Primary:** Lifestyle
- **Secondary:** *(leave empty)*

## Age rating

Expect **4+**. There is no objectionable content of any kind — answer every
question in the questionnaire "None".

## App Privacy — Data Collection

Answer: **"No, we do not collect data from this app."**

This is accurate for v1.0. Scanning is switched off (`SCAN_ENABLED` in
`lib/ai/featureFlag.ts`), so the app makes no network requests at all. Pet
photos are copied into the app's private storage and never transmitted.

> If scanning is ever switched back on, this answer must change: photos would
> then be sent to Anthropic, and that has to be declared before the build that
> enables it ships.

## Export compliance

`ITSAppUsesNonExemptEncryption` is already `false` in `app.json`, so App Store
Connect will not ask.

## App Review notes
```
BARF is a raw-feeding calculator for pets. It works entirely offline.

- No account or sign-in is required, and there is nothing to log into.
- On first launch the app goes straight into onboarding, which creates your
  first pet (name, weight, age, diet preferences). The Today tab shows a
  calculated daily portion immediately afterwards — no further setup needed.
- Camera and photo library permissions are used for one thing only: an
  optional profile photo for the pet. The app is fully usable if you decline.
- Notification permission is requested after the first purchase is logged,
  and is used only for local low-stock reminders. There is no push server.
- The app makes no network requests.
```

## Screenshots

Required: **6.9-inch iPhone, portrait, 1320x2868** (1290x2796 and 1260x2736
also accepted). iPad is not needed — `supportsTablet` is `false`.

Apple scales these down for smaller devices, so this is the only set needed.

Suggested shots, in order:
1. **Today** — days left, with the calendar range highlighted
2. **Stock** — a stock-up plan part-way through, progress bars filled
3. **Plan a stock-up** — the calendar day picker with a range selected
4. **Purchase** — logging a purchase against a plan
5. **Profile** — pets, default weight, reminders

Seed a pet and several purchases first so nothing is in an empty state.
