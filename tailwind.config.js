/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./lib/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#7c3aed",
          fg: "#ffffff",
          soft: "#ede9fe",
        },
        bg: "#fafafa",
        card: "#ffffff",
        ink: "#171717",
        muted: "#737373",
        border: "#e5e5e5",
        good: "#16a34a",
        warn: "#d97706",
        bad: "#dc2626",
      },
      fontFamily: {
        sans: ["System"],
      },
    },
  },
  plugins: [],
};
