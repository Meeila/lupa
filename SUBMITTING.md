# Submitting Lupa to the App Store

A runbook. Steps marked **(you)** need an Apple account, a payment method or a
password, so they can't be automated.

---

## 1. Apple Developer Program — **(you)**, start this first

It gates everything else and takes 1–3 days, occasionally up to two weeks.

1. Enrol: <https://developer.apple.com/programs/enroll/> — $99/year.
2. Your Apple Account needs **two-factor authentication on** and your **legal
   name** in the first/last name fields. An alias or a company name there is
   the most common cause of delay. No P.O. boxes.
3. When approved, create the app record in App Store Connect:
   - Name: see `design/app-store-listing.md` (claimed here — decide first)
   - Bundle ID: `com.bozenaczech.lupa`
   - SKU: any stable string, e.g. `lupa-001` (internal only, permanent)
4. Write down three values the build needs:
   - **Apple ID** — the account email
   - **ascAppId** — the numeric App ID from the app record's URL
   - **Team ID** — from Membership details

## 2. Host the privacy policy and a support page — **(you)**

Both URLs are required, and App Store Connect will not accept the listing
without them.

Three bilingual pages are written, in `docs/`:

- `docs/index.html` — the landing page that advertises the app
- `docs/support.html` — support page with contact details and an FAQ
- `docs/privacy.html` — the privacy policy

To look at them before they are hosted, run the `docs-site` preview
(`.claude/launch.json`) or any static server over `docs/`.

The contact address on all three pages is **kontakt@lupabarf.com** (mailbox at
OVH, where the domain is registered). Apple checks that support contact works,
so send a test message to it before submitting.

The landing page's screenshots live in `docs/screens/pl` and `docs/screens/en`;
`design/seed-screenshots.sh` seeds the simulator with the demo data they show,
so they can be retaken after a UI change.

This repo has **no git remote yet**, so GitHub Pages needs three steps:

1. Create a repository on GitHub. It must be public for Pages on the free tier.
2. `git remote add origin <url> && git push -u origin main`
3. Settings → Pages → Source: *Deploy from a branch*, branch `main`, folder
   `/docs`.

The URLs are then:

- Landing page: `https://<user>.github.io/<repo>/`
- Support: `https://<user>.github.io/<repo>/support.html`
- Privacy: `https://<user>.github.io/<repo>/privacy.html`

### Serving them from lupabarf.com instead

The domain is already owned, and the pages read better under it. In the OVH DNS
zone, replace the `A` record for the apex with GitHub's four addresses, and
point `www` at the Pages host:

```
@    A      185.199.108.153
@    A      185.199.109.153
@    A      185.199.110.153
@    A      185.199.111.153
www  CNAME  <user>.github.io.
```

Leave the `MX` and SPF records alone — they carry the mail for
kontakt@lupabarf.com and have nothing to do with the website.

Then Settings → Pages → **Custom domain** → `lupabarf.com`. GitHub writes the
`docs/CNAME` file itself once it has checked the DNS; adding that file by hand
beforehand only takes the site offline, because Pages then redirects the
github.io address to a domain that does not point at it yet. Tick **Enforce
HTTPS** once the certificate is issued (up to an hour).

The URLs for the listing become `https://lupabarf.com/`,
`https://lupabarf.com/support.html` and `https://lupabarf.com/privacy.html`.

The landing page is also the **Marketing URL** for the listing.

Making the repo public publishes its whole history. That history has been
scanned: no credentials, no `.env`, no key files — the only secret-shaped match
was an obviously fake fixture in a test since removed with the cloud scanners. `.claude/` is
now gitignored so session data stays out.

## 3. Build

```bash
npx eas-cli@latest init          # writes extra.eas.projectId into app.json
```

`eas.json` already carries `ascAppId` (6810550880). The other two identify
*you* rather than the app, and this repo is public, so they are passed as
environment variables instead of being committed:

```bash
export EXPO_APPLE_ID="your-apple-account@email"
```

The team id is read from your Apple session, and `eas submit` prompts for
anything it still needs. If you would rather not export anything, just run the
submit and answer its questions — the result is identical.

**Authenticate with an App Store Connect API key, not your Apple ID.**

Apple has retired the `olympus/v1/app/config` endpoint that fastlane's Apple ID
login reads its service key from — it returns a hard 404 while the rest of
App Store Connect is fine. The symptom is:

```
Authentication with Apple Developer Portal failed!
iTunes service key is empty
```

That is not a wrong password, a stale keychain entry, or an unsigned agreement.
No local change fixes it. The API key uses a different mechanism entirely (a
JWT signed with a .p8 against api.appstoreconnect.apple.com) and is unaffected.

1. App Store Connect → **Users and Access** → **Integrations** → App Store
   Connect API → **Team Keys** → **+**
2. Name it (e.g. "EAS Build"), Access: **Admin** — App Manager cannot create
   signing certificates
3. **Download the .p8. Apple shows it once and never again.**
4. Note the **Issuer ID** (top of the page) and the **Key ID**

Keep the .p8 out of this repo — it is public, and that file is a private key.
`~/.appstoreconnect/private_keys/` is the conventional home. Then:

```bash
npx eas-cli@latest credentials
```

Choose iOS → production → App Store Connect API Key → set up a new key. EAS
stores it server-side afterwards, so the local file is a one-time input and
later builds need no Apple interaction at all.

```bash
npx eas-cli@latest build --platform ios --profile production
```

No `image` override is needed. Apple has required Xcode 26 / the iOS 26 SDK
since 28 April 2026, and Expo SDK 54 already builds with Xcode 26 by default.

## 4. Screenshots

App Store Connect groups these by display class, not by inches. The tab to use
is **"iPhone with Dynamic Island (medium display)"**, which takes **1206x2622**
(6.3", iPhone 17 Pro) or 1179x2556 (6.1"). "iPhone Duo" is the foldable and
"iPad 13-inch" does not apply — `supportsTablet` is `false`.

Two sets are captured, five screens each:

- `design/screenshots/6.3/{pl,en}` — 1206x2622, the ones to upload
- `design/screenshots/{pl,en}` — 1320x2868 (6.9"), kept for the larger slot if
  App Store Connect offers it

To retake the 1206x2622 set: boot the **iPhone 17 Pro** simulator, install the
Release build from DerivedData, run `design/seed-screenshots.sh <udid> <pl|en>`,
and capture with `xcrun simctl io <udid> screenshot` — the MCP simulator tool
downscales, so its images are the wrong size. The portion screen has no link
pointing at it; open it with `xcrun simctl openurl <udid> "lupa:///portion/1"`.
The weight-unit card is deliberately absent in Polish, so the two sets differ
by one card on the profile screen.

Two sets are needed, one per listing language. Switch with Profile ->
Language between runs.

No iOS simulator runtime is installed on this Mac, so these can't be captured
locally yet. Either:

```bash
xcodebuild -downloadPlatform iOS     # several GB
```

then capture from a booted iPhone 17 Pro Max, or take them on a physical
6.9-inch iPhone. See `design/app-store-listing.md` for the suggested shots.

## 5. Submit

```bash
npx eas-cli@latest submit --platform ios --profile production
```

Then in App Store Connect: paste the listing copy, answer App Privacy
(**"No, we do not collect data from this app"** — accurate for v1.0), set the
age rating (4+), and attach the screenshots.

Send the build to **TestFlight first** and use it on your own phone for a day
before promoting it to review.

---

## Before any release build

```bash
npm run typecheck && npm test && npm run lint && npx expo-doctor
```

Baseline: tsc clean, all tests passing, lint at 1 warning (an unused import in
onboarding), expo-doctor 18/18.

After any `expo prebuild`, check `package.json`: prebuild rewrites the `ios` and
`android` scripts to `expo run:*`. Restore those two lines by hand — don't
`git checkout package.json`, which also throws away any dependency changes.

**After adding a native module, prebuild with `--clean`.** A plain prebuild
reuses `ios/` and can leave the new pod uninstalled: the build then succeeds
and the app dies on launch with `Cannot find native module 'ExpoCamera'`. This
has now bitten twice — expo-text-extractor, then expo-camera. Confirm with
`grep -c ExpoCamera ios/Podfile.lock` before building.

## Label scanning stays on-device

Scanning reads labels with the phone's own text recognition (`expo-text-extractor`:
Apple Vision on iOS, ML Kit on Android) and matches the words locally in
`lib/ai/matchCatalogue.ts`. That is what keeps "Data Not Collected" true.

If a scanner that uploads photos is ever reintroduced — the cloud readers that
existed before are in git history — then before that build ships:

- the App Privacy answer must change
- `docs/privacy.html` must say where photos go, in both languages
- any bring-your-own-API-key flow is what App Review is most likely to question
