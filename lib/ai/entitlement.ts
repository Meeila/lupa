import { getApiKey } from "./apiKey";

/**
 * Whether the user may run a scan, and who pays for it.
 *
 * Every scan-related UI decision reads this one function, so adding a
 * subscription later means changing this module and adding a paywall screen —
 * the purchase form and the scan call don't move.
 */
export type ScanAccess =
  | { allowed: true; via: "own_key"; apiKey: string }
  | { allowed: true; via: "subscription"; authToken: string }
  | { allowed: false; reason: "no_key" };

export async function scanAccess(): Promise<ScanAccess> {
  // Later: check the subscription first and return `via: "subscription"`, so a
  // subscriber never needs a key of their own. Own-key stays as the fallback,
  // which is why it's checked last rather than being the only branch.
  const apiKey = await getApiKey();
  if (apiKey) return { allowed: true, via: "own_key", apiKey };
  return { allowed: false, reason: "no_key" };
}

/**
 * What to tell the user when a scan isn't available.
 *
 * There is exactly one way to be locked out today, and no paid tier exists —
 * so there is no pricing copy here. Quota and subscription messages lived here
 * once and were removed: unreachable strings still ship inside the binary, and
 * promising "the paid plan" with no purchase behind it is worse than silence.
 */
export function accessMessage(reason: "no_key"): string {
  switch (reason) {
    case "no_key":
      return "Add an Anthropic API key under Profile → Photo logging to scan labels.";
  }
}
