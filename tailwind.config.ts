import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0b0d10",
        panel: "#14171c",
        panel2: "#1a1e25",
        border: "#262b34",
        text: "#e6e8ec",
        muted: "#8a93a3",
        accent: "#6ea8ff",
        accent2: "#9b87f5",
        success: "#3ecf8e",
        warn: "#f5a524",
        danger: "#ef4444",
      },
      fontFamily: {
        sans: [
          "ui-sans-serif",
          "system-ui",
          "-apple-system",
          "Segoe UI",
          "Roboto",
          "sans-serif",
        ],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(0,0,0,0.3), 0 4px 12px rgba(0,0,0,0.25)",
      },
    },
  },
  plugins: [],
};

export default config;
