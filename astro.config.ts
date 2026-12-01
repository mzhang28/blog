import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import mdx from "@astrojs/mdx";
import pagefind from "astro-pagefind";
import tailwindcss from "@tailwindcss/vite";
import { satteri } from "@astrojs/markdown-satteri";

import { katexPlugin } from "./src/lib/katex";

// https:/astro.build/config
export default defineConfig({
  site: "https://astro-micro.vercel.app",
  integrations: [sitemap(), mdx(), pagefind({ indexConfig: {} })],
  server: {
    allowedHosts: ["ephemeral"],
  },
  vite: {
    plugins: [tailwindcss()],
  },
  markdown: {
    shikiConfig: {
      theme: "css-variables",
    },
    processor: satteri({
      features: { math: true },
      mdastPlugins: [katexPlugin],
    }),
  },
});
