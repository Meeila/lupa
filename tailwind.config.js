/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./lib/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#fd4900",
          fg: "#ffffff",
          soft: "#fff4de",
        },
        bg: "#fff7ec",
        card: "#fff9f1",
        ink: "#410600",
        muted: "#ab6b43",
        border: "#ffd6a3",
        good: "#759900",
        warn: "#ff8b16",
        bad: "#fd4900",
      },
      fontFamily: {
        sans: ["System"],
      },
    },
  },
  plugins: [],
};
