import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        sidebar: "#1B2B4A",
        accent: "#F5C518",
      },
    },
  },
  plugins: [],
} satisfies Config;
