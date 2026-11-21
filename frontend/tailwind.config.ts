import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "var(--bg-canvas)",
        surface: "var(--bg-surface)",
        "surface-subtle": "var(--bg-surface-subtle)",
        "surface-container": "var(--bg-surface-container)",
        "border-hairline": "var(--border-hairline)",
        "text-primary": "var(--text-primary)",
        "text-secondary": "var(--text-secondary)",
        "signal-orange": "var(--accent-primary)",
        "technical-green": "var(--status-success)",
        "technical-blue": "var(--status-blue)",
        obsidian: "#0D0D0E",
        graphite: "#161618",
        "graphite-surface": "#1A1A1E",
        "graphite-subtle": "#1C1C20",
        "graphite-elevated": "#242428",
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "Inter", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "JetBrains Mono", "monospace"],
      },
      borderRadius: {
        DEFAULT: "0.25rem",
        md: "0.5rem",
        lg: "0.75rem",
        xl: "1rem",
      },
    },
  },
  plugins: [],
};

export default config;
