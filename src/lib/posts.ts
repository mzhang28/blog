import { getCollection, type CollectionEntry } from "astro:content";

export type Post = CollectionEntry<"posts">;

/** Tag that moves a post off the main blog index onto /posts/old. */
export const OLD_TAG = "old";

/** Published (non-draft) posts, newest first. */
export async function getPosts(): Promise<Post[]> {
  return (await getCollection("posts", ({ data }) => !data.draft)).sort(
    (a, b) => b.data.date.valueOf() - a.data.date.valueOf(),
  );
}

/** Draft posts, newest first. Listed only on the unlinked /posts/drafts. */
export async function getDrafts(): Promise<Post[]> {
  return (await getCollection("posts", ({ data }) => data.draft === true)).sort(
    (a, b) => b.data.date.valueOf() - a.data.date.valueOf(),
  );
}

export const isOld = (post: Post) => post.data.tags?.includes(OLD_TAG) ?? false;

/** Tags to display for a post; the bookkeeping `old` tag is hidden. */
export const visibleTags = (post: Post) =>
  (post.data.tags ?? []).filter((tag) => tag !== OLD_TAG);

export function groupByYear(posts: Post[]): [number, Post[]][] {
  const groups = new Map<number, Post[]>();
  for (const post of posts) {
    const year = post.data.date.getUTCFullYear();
    groups.set(year, [...(groups.get(year) ?? []), post]);
  }
  return [...groups].sort(([a], [b]) => b - a);
}

/**
 * Formats a frontmatter date. Dates are parsed as UTC midnight, so they are
 * formatted in UTC to avoid shifting a day in western time zones.
 */
export function formatDate(date: Date, style: "long" | "short" = "long") {
  return date.toLocaleDateString("en-US", {
    timeZone: "UTC",
    year: "numeric",
    month: style === "long" ? "long" : "short",
    day: "numeric",
  });
}

export function readingTime(body: string | undefined) {
  const words = (body ?? "").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.round(words / 200))} min read`;
}
