/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: "class",
  theme: {
    fontSize: {
      xs: ["0.84rem", { lineHeight: "1.3rem" }],
      sm: ["0.96rem", { lineHeight: "1.45rem" }],
      base: ["1.125rem", { lineHeight: "1.75rem" }],
      lg: ["1.275rem", { lineHeight: "1.85rem" }],
      xl: ["1.45rem", { lineHeight: "2.05rem" }],
      "2xl": ["1.725rem", { lineHeight: "2.3rem" }],
      "3xl": ["2.125rem", { lineHeight: "2.55rem" }],
      "4xl": ["2.55rem", { lineHeight: "2.9rem" }],
      "5xl": ["3.35rem", { lineHeight: "1.06" }],
      "6xl": ["4.15rem", { lineHeight: "1.04" }],
    },
    extend: {
      colors: {
        espresso: "#291C17",
        chocolate: "#382820",
        burnt: "#A95732",
        warmorange: "#E4A46B",
        cream: "#F5EBDD",
        beige: "#D8C5AA",
        sec: "#B8A99A",
      },
      fontFamily: {
        sans: ['"Inter"', '"Segoe UI"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
