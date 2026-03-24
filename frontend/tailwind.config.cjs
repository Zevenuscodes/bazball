/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        base: {
          900: "#0B0F1A",
          800: "#111827"
        },
        neon: {
          red: "#FF1E1E",
          blue: "#00E5FF",
          cyan: "#22D3EE"
        }
      },
      boxShadow: {
        glow: "0 0 24px rgba(0, 229, 255, 0.35)",
        redglow: "0 0 24px rgba(255, 30, 30, 0.4)"
      },
      fontFamily: {
        heading: ["Inter Tight", "Arial Narrow", "sans-serif"],
        scoreboard: ["Share Tech Mono", "ui-monospace", "SFMono-Regular", "monospace"]
      },
      backgroundImage: {
        "radial-grid":
          "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.08) 1px, transparent 0)"
      }
    }
  },
  plugins: [require("@tailwindcss/forms"), require("@tailwindcss/typography")]
};
