/**
 * Whether label scanning is reachable in the shipped app.
 *
 * Scanning works, but the only way in is bring-your-own-key: the user pastes an
 * `sk-ant-…` key and pays Anthropic per scan. That is a poor first run for a
 * consumer app and an argument with App Review about third-party payment, so
 * v1.0 ships without it. The feature, its tests and its migrations all stay in
 * the tree — this flips back to `true` once scanning is paid for in a way the
 * store is happy with.
 *
 * Anything gated on this must degrade to the manual path, which is the primary
 * path regardless: every screen that offers a scan also accepts typed input.
 *
 * Note for whoever flips this back: the scan UI is the only part of the app
 * still hardcoded in English. It was skipped deliberately rather than missed —
 * translating screens nobody can reach earns nothing — so turning scanning on
 * means translating it first, or the Polish app grows an English corner.
 */
export const SCAN_ENABLED = false;
