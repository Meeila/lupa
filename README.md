# Lupa

A raw-feeding planner for dogs and cats. Works out daily portions from your
pet's weight, age and activity, sizes a stock-up batch, tracks what you've
bought against it, and reminds you before you run out.

Everything runs on the device. There is no account and no server.

## Stack

Expo SDK 54 (managed / CNG) · expo-router · React Native 0.81 · NativeWind ·
Drizzle ORM on expo-sqlite · TanStack Query · TypeScript

## Running it

```bash
npm install
npx expo run:ios   # a native build — label scanning uses a native module, so Expo Go can't run it
```

## Checks

```bash
npm run typecheck  # tsc --noEmit
npm test           # jest
npm run lint
npx expo-doctor
```

## Layout

| Path | What lives there |
|---|---|
| `app/` | Screens, routed by file (expo-router) |
| `lib/domain/` | Portion maths, stock-up planning, carryover — pure and tested |
| `lib/db/` | Drizzle schema, migrations, queries |
| `lib/ui/` | Shared components and the colour palette |
| `lib/ai/` | Label scanning: on-device text recognition, matched to the catalogue locally |
| `lib/i18n/` | Polish and English strings, plural rules, date locales |
| `design/` | Icon source and the icon generator |

## Assets

Icons and the splash mark are generated from one source:

```bash
bash design/make-icons.sh
```

Requires `rsvg-convert` (`brew install librsvg`). Edit the bone path in that
script to change every variant at once.

## Languages

Polish and English. The app follows the device language and can be overridden
in Profile. `lib/i18n/en.ts` is the source of truth for the key tree; `pl.ts`
mirrors it and tests enforce that they stay in step, including that plural keys
carry the forms Polish needs (`_one` / `_few` / `_many`).

Product names live in `lib/i18n/catalogue.pl.ts`, hand-written because Polish
declension makes them impossible to compose from animal plus part.

## Website

`docs/` is the public site, built to be served by GitHub Pages:

| File | Purpose |
|---|---|
| `index.html` | landing page (bilingual, follows the browser's language) |
| `support.html` | support page and FAQ — the App Store's Support URL |
| `privacy.html` | privacy policy — the App Store's Privacy Policy URL |

Screenshots in `docs/screens/{pl,en}` come from the simulator; seed the demo
data with `design/seed-screenshots.sh` before retaking them. Preview the site
with the `docs-site` configuration in `.claude/launch.json`.

## Health note

Lupa calculates portions from general raw-feeding guidelines. It is not
veterinary advice.
