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
  /** Raised surfaces sitting on `bg`: cards, inputs, sheets. */
  card: "#fff9f1",
  /** The calendar panel — plain white against the warm background. */
  surface: "#ffffff",
  brand: "#fd4900",
  brandFg: "#ffffff",
  brandSoft: "#fff4de",
  ink: "#410600",
  muted: "#ab6b43",
  border: "#ffd6a3",
  good: "#759900",
  warn: "#ff8b16",
  bad: "#fd4900",
};

module.exports = colors;
