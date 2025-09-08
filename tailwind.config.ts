import type { Config } from "tailwindcss";

export default {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",   // keep if you have /pages
    "./src/**/*.{js,ts,jsx,tsx,mdx}",     // keep if you use /src
  ],
  theme: {
    extend: {
      colors: {
        brandnavy: "var(--brand-navy)",
        brandpink: "var(--brand-pink)",
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.5rem",
      },
    },
  },
  plugins: [],
} satisfies Config;
