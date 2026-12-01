import type { Metadata, NavLink, Site, Social } from "@types";

export const SITE: Site = {
  TITLE: "Michael Zhang",
  DESCRIPTION: "Michael is a PhD student at Northeastern University.",
  EMAIL: "inbox@mzhang.io",
  NUM_POSTS_ON_HOMEPAGE: 5,
};

export const HOME: Metadata = {
  TITLE: "Home",
  DESCRIPTION: "Michael is a PhD student at Northeastern University.",
};

export const BLOG: Metadata = {
  TITLE: "Blog",
  DESCRIPTION: "A collection of articles on topics I am passionate about.",
};

export const NAV_LINKS: NavLink[] = [
  { text: "about", href: "/about" },
  { text: "blog", href: "/posts" },
  { text: "cv", href: "/cv" },
];

export const SOCIALS: Social[] = [
  { NAME: "Email", HREF: `mailto:${SITE.EMAIL}`, ICON: "envelope" },
  { NAME: "GitHub", HREF: "https://github.com/mzhang28", ICON: "github" },
  { NAME: "LinkedIn", HREF: "https://www.linkedin.com/in/mzhang0/", ICON: "linkedin" },
  { NAME: "RSS", HREF: "/rss.xml", ICON: "rss" },
];
