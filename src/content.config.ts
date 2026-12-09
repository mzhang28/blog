import { defineCollection } from "astro:content";
import { file, glob } from "astro/loaders";
import { z } from "astro/zod";

/**
 * One announcement on the home page's news feed. Its date is when the news
 * happened, which can differ from the date of the thing it announces (a
 * paper's publication date vs. when it was accepted, say).
 */
const newsEntry = z.object({
  date: z.coerce.date(),
  /** Text shown before the linked title: `{label}: {title}`. */
  label: z.string(),
});

/**
 * Optional `news:` field on any collection whose entries can also be news.
 * Takes one announcement or a list of them.
 */
const newsField = z
  .union([newsEntry, z.array(newsEntry)])
  .optional()
  .transform((value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]));

const posts = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/posts" }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string().optional(),
      date: z.coerce.date(),
      draft: z.boolean().optional(),
      /** Render all math and ```typst blocks with Typst, as one document. */
      typst: z.boolean().optional(),
      tags: z.array(z.string()).optional(),
      /** Banner shown above the post, relative to the post file. */
      heroImage: image().optional(),
      heroAlt: z.string().optional(),
      news: newsField,
    }),
});

const publications = defineCollection({
  loader: file("src/data/publications.json"),
  schema: z.object({
    date: z.string(),
    title: z.string(),
    authors: z.array(z.string()),
    /** Short label shown in the badge column, e.g. "thesis" or a venue. */
    badges: z.string().optional(),
    links: z.array(z.object({ text: z.string(), url: z.string() })).optional(),
    /** Listed under "selected publications" on the home page. */
    selected: z.boolean().default(false),
    news: newsField,
  }),
});

/**
 * Announcements that aren't attached to a post or publication. The body is
 * rendered inline next to the date, so keep it to a sentence.
 */
const announcements = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/news" }),
  schema: z.object({
    date: z.coerce.date(),
  }),
});

export const collections = { posts, publications, news: announcements };
