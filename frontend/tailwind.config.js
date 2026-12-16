/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        lavender: {
          soft: "#A78BFA",
          deep: "#8065C7",
          tint: "#F3EFFD",
        },
        blush: "#F5DCE7",
        sage: {
          DEFAULT: "#A8B9A2",
          tint: "#EEF3EC",
        },
        rose: {
          muted: "#D9A6B5",
          tint: "#FAF0F3",
        },
        ivory: "#FAF9F6",
        cream: "#F5F1EC",
        charcoal: {
          DEFAULT: "#26232B",
          muted: "#5E5768",
          subtle: "#8B8396",
        },
      },
      fontFamily: {
        serif: ['"DM Serif Display"', "Georgia", "serif"],
        sans: ['"Inter"', "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        soft: "0 4px 20px -2px rgba(45, 36, 62, 0.05), 0 1px 4px rgba(45, 36, 62, 0.03)",
        card: "0 8px 30px -6px rgba(128, 101, 199, 0.08), 0 2px 8px rgba(38, 35, 43, 0.03)",
        elevated: "0 16px 40px -10px rgba(128, 101, 199, 0.14)",
      },
      borderRadius: {
        "2xl": "1.125rem",
        "3xl": "1.5rem",
      },
    },
  },
  plugins: [],
};
