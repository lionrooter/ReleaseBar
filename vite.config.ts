import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";
import { canonicalDomain } from "./src/routing.ts";

export default defineConfig({
  root: "src",
  publicDir: false,
  plugins: [
    svelte({ configFile: "../svelte.config.js" }),
    {
      name: "inject-canonical-domain",
      transformIndexHtml(html) {
        return html.replaceAll("__CANONICAL_DOMAIN__", canonicalDomain);
      },
    },
  ],
  build: {
    outDir: "../dist",
    emptyOutDir: true,
  },
});
