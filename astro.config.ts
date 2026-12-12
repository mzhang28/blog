import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import mdx from "@astrojs/mdx";
import pagefind from "astro-pagefind";
import tailwindcss from "@tailwindcss/vite";
import { satteri } from "@astrojs/markdown-satteri";

import { katexPlugin } from "./src/lib/markdown/katex";
import { emojiPlugin } from "./src/lib/markdown/emoji";
import { typstPlugin } from "./src/lib/markdown/typst";
import { admonitionsPlugin } from "./src/lib/markdown/admonitions";

// https:/astro.build/config
export default defineConfig({
  site: "https://mzhang.io",
  integrations: [
    // /posts/drafts is unlisted, so keep it out of the sitemap too.
    sitemap({ filter: (page) => !page.endsWith("/posts/drafts/") }),
    mdx(),
    pagefind({
      indexConfig: {
        // Keep search excerpts to the post text: no page chrome, and no
        // MathML copy of KaTeX output (the visible HTML copy is indexed).
        excludeSelectors: [
          ".katex-mathml",
          ".post-meta",
          ".post-tags",
          ".toc-inline",
          ".toc-sidebar",
          ".post-nav",
          "#giscus_thread",
        ],
      },
    }),
  ],
  server: {
    allowedHosts: ["ephemeral"],
  },
  vite: {
    plugins: [tailwindcss()],
  },
  markdown: {
    shikiConfig: {
      // Both themes are emitted as CSS variables; global.css picks one per
      // `data-theme` so code blocks follow the site's light/dark toggle.
      themes: { light: "github-light", dark: "github-dark-dimmed" },
      defaultColor: false,
    },
    processor: satteri({
      features: { math: true },
      mdastPlugins: [katexPlugin, emojiPlugin, typstPlugin],
      hastPlugins: [admonitionsPlugin],
    }),
  },
});
