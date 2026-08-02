const colors = require("./lib/ui/colors");

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./lib/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: colors.brand,
          fg: colors.brandFg,
          soft: colors.brandSoft,
        },
        bg: colors.bg,
        card: colors.card,
        ink: colors.ink,
        muted: colors.muted,
        border: colors.border,
        good: colors.good,
        warn: colors.warn,
        bad: colors.bad,
        danger: {
          DEFAULT: colors.danger,
          bg: colors.dangerBg,
        },
      },
      fontFamily: {
        sans: ["System"],
      },
    },
  },
  plugins: [],
};
