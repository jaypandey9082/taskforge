import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "#05060A",
        ink: "#05060A",
        surface: "#0B0F17",
        surfaceElevated: "#111827",
        panel: "#111827",
        borderSubtle: "rgba(255,255,255,0.08)",
        borderStrong: "rgba(255,255,255,0.16)",
        textPrimary: "#F8FAFC",
        textSecondary: "#94A3B8",
        textMuted: "#64748B",
        accent: "#8B5CF6",
        accentSoft: "rgba(139,92,246,0.16)",
        success: "#22C55E",
        warning: "#F59E0B",
        error: "#EF4444",
        monad: "#8B5CF6",
        forge: "#22C55E",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        "panel": "0 18px 60px rgba(0, 0, 0, 0.28)",
        "settlement": "0 18px 50px rgba(34, 197, 94, 0.12)",
      },
    },
  },
  plugins: [],
};

export default config;
