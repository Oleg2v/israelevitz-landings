import { defineConfig } from "astro/config";

export default defineConfig({
  site: process.env.SITE_URL || "https://israelevitz-design.pages.dev",
  output: "static",
  trailingSlash: "always",
  build: { format: "directory", inlineStylesheets: "auto" },
  compressHTML: true,
  devToolbar: { enabled: false },
  image: { responsiveStyles: false },
  vite: { build: { assetsInlineLimit: 2048 } },
});
