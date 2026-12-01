
export type Site = {
  TITLE: string;
  DESCRIPTION: string;
  EMAIL: string;
  NUM_POSTS_ON_HOMEPAGE: number;
};

export type Metadata = {
  TITLE: string;
  DESCRIPTION: string;
};

export type NavLink = {
  text: string;
  href: string;
};

export type Social = {
  NAME: string;
  HREF: string;
  /** Bootstrap Icons name rendered by src/components/Icon.astro. */
  ICON: string;
};
