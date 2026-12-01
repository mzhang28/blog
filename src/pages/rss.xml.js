import rss from "@astrojs/rss";
import { SITE } from "@consts";
import { getPosts, isOld } from "@lib/posts";

export async function GET(context) {
  const posts = (await getPosts()).filter((post) => !isOld(post));

  return rss({
    title: SITE.TITLE,
    description: SITE.DESCRIPTION,
    site: context.site,
    items: posts.map((post) => ({
      title: post.data.title,
      description: post.data.description,
      pubDate: post.data.date,
      link: `/posts/${post.id}/`,
    })),
  });
}
