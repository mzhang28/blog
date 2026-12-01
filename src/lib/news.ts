import { getCollection, render, type CollectionEntry } from "astro:content";
import { getPosts } from "@lib/posts";

type RenderedContent = Awaited<ReturnType<typeof render>>["Content"];

/**
 * One row of the home page's news feed. Rows come from three places:
 * standalone items in src/content/news, and the `news:` field of posts and
 * publications. A post or publication can have several rows, each dated
 * independently of the item itself.
 */
export type NewsItem = { date: Date } & (
  | { kind: "announcement"; Content: RenderedContent }
  | { kind: "post" | "publication"; label: string; title: string; href: string }
);

function publicationHref(pub: CollectionEntry<"publications">) {
  return pub.data.links?.[0]?.url ?? "/cv";
}

/** All news, newest first. Draft posts are left out. */
export async function getNews(): Promise<NewsItem[]> {
  const [announcements, posts, publications] = await Promise.all([
    getCollection("news"),
    getPosts(),
    getCollection("publications"),
  ]);

  const items: NewsItem[] = [];

  for (const entry of announcements) {
    const { Content } = await render(entry);
    items.push({ kind: "announcement", date: entry.data.date, Content });
  }

  for (const post of posts) {
    for (const news of post.data.news) {
      items.push({
        kind: "post",
        date: news.date,
        label: news.label,
        title: post.data.title,
        href: `/posts/${post.id}`,
      });
    }
  }

  for (const pub of publications) {
    for (const news of pub.data.news) {
      items.push({
        kind: "publication",
        date: news.date,
        label: news.label,
        title: pub.data.title,
        href: publicationHref(pub),
      });
    }
  }

  return items.sort((a, b) => b.date.valueOf() - a.date.valueOf());
}
