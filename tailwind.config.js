const gaming = {
  50: "#22272A", 100: "#303638", 200: "#FFFFFF", 300: "#C9B200",
  400: "#FFE600", 500: "#FFE600", 600: "#FFE600", 700: "#C9B200",
  800: "#22272A", 900: "#16191B", 950: "#0B0C0D",
};

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Baloo 2"', '"Kantumruy Pro"', "system-ui", "sans-serif"],
        sans: ['"Nunito"', '"Kantumruy Pro"', "system-ui", "sans-serif"],
        khmer: ['"Kantumruy Pro"', "sans-serif"],
        mono: ['"JetBrains Mono"', "monospace"],
      },
      colors: {
        pink: gaming,
        purple: gaming,
        teal: gaming,
        indigo: gaming,
        fuchsia: gaming,
        neon: {
          blue: "#ffffff",
          electric: "#ffe600",
          deep: "#ffe600",
          glow: "#22272a",
        },
        fox: {
          bg:      "#16191b",
          surface: "#22272a",
          card:    "#0B0C0D",
          border:  "#ffffff",
          primary: "#ffe600",
          accent:  "#ffe600",
          gold:    "#ffe600",
          text:    "#f4f4f0",
          muted:   "#6B7280",
        },
      },
      boxShadow: {
        "glow-sm":    "0 0 14px rgba(201,178,0,0.38)",
        "glow":       "0 0 32px rgba(201,178,0,0.45)",
        "glow-lg":    "0 0 65px rgba(201,178,0,0.58)",
        "inner-glow": "inset 0 0 24px rgba(201,178,0,0.28)",
        "pink-card":  "0 4px 24px rgba(201,178,0,0.12)",
        "purple-card":"0 4px 24px rgba(201,178,0,0.12)",
        "neon-card":  "0 4px 28px rgba(201,178,0,0.22)",
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "pink-hero": "linear-gradient(135deg,#ffe600 0%,#ffe600 50%,#c9b200 100%)",
        "pink-soft": "linear-gradient(135deg,#16191b 0%,#22272a 50%,#0b0c0d 100%)",
        "purple-hero": "linear-gradient(135deg,#ffe600 0%,#ffe600 50%,#c9b200 100%)",
        "purple-soft": "linear-gradient(135deg,#16191b 0%,#22272a 50%,#0b0c0d 100%)",
      },
      animation: {
        float:        "float 6s ease-in-out infinite",
        "float-slow": "float-slow 9s ease-in-out infinite",
        shine:        "shine 3s linear infinite",
        marquee:      "marquee 35s linear infinite",
        "fade-up":    "fade-up 0.6s cubic-bezier(0.22,1,0.36,1) both",
        "fade-in":    "fade-in 0.5s ease-out both",
        "pulse-ring": "pulse-ring 2.2s cubic-bezier(0.215,0.61,0.355,1) infinite",
        shimmer:      "shimmer-sweep 2.8s ease-in-out infinite",
      },
      keyframes: {
        float:        { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-10px)" } },
        "float-slow": { "0%,100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-14px)" } },
        shine:        { to: { "background-position": "200% center" } },
        marquee:      { "0%": { transform: "translateX(0)" }, "100%": { transform: "translateX(-50%)" } },
        "fade-up":    { from: { opacity: "0", transform: "translateY(16px)" }, to: { opacity: "1", transform: "translateY(0)" } },
        "fade-in":    { from: { opacity: "0" }, to: { opacity: "1" } },
        "pulse-ring": {
          "0%":      { transform: "scale(0.8)", opacity: "0.7" },
          "80%,100%":{ transform: "scale(2.2)", opacity: "0"   },
        },
      },
    },
  },
  plugins: [],
};
