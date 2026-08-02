/**
 * The palette, in one place. `tailwind.config.js` builds its color tokens from
 * this, and screens import it for the places NativeWind classes can't reach —
 * navigator options, calendar themes, vector icons.
 *
 * Plain JS (not TS) so the Tailwind config can require it directly.
 */
const colors = {
  /** Every screen background. */
  bg: "#fff7ec",
  /** Everything raised above `bg`: tiles, the calendar, inputs, sheets. */
  card: "#ffffff",
  brand: "#fd4900",
  brandFg: "#ffffff",
  brandSoft: "#fff4de",
  ink: "#410600",
  muted: "#ab6b43",
  border: "#ffd6a3",
  good: "#759900",
  warn: "#ff8b16",
  bad: "#fd4900",
  /** Destructive actions — deliberately not the brand orange, so Delete never reads as the CTA. */
  danger: "#dd3333",
  dangerBg: "#f4c3bc",
};

module.exports = colors;
