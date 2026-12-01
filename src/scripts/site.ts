/*
  Client behaviour for every page. Pages are swapped by Astro's ClientRouter,
  so per-page setup runs on `astro:page-load` (fired on the first load and
  after every navigation). Document-level listeners are registered once.
*/

declare global {
  interface Window {
    siteTheme: {
      read(): "light" | "dark" | "system";
      apply(setting: string): void;
      set(setting: string): void;
    };
    openSearch?: () => void;
  }
}

const THEME_ORDER = ["system", "light", "dark"] as const;

function setupNavbar() {
  const navbar = document.getElementById("navbar");
  const toggle = document.getElementById("nav-toggle");
  toggle?.addEventListener("click", () => {
    const open = navbar?.classList.toggle("open") ?? false;
    toggle.setAttribute("aria-expanded", String(open));
  });

  document.getElementById("theme-toggle")?.addEventListener("click", () => {
    const current = window.siteTheme.read();
    const next = THEME_ORDER[(THEME_ORDER.indexOf(current) + 1) % THEME_ORDER.length];
    window.siteTheme.set(next);
  });

  document
    .getElementById("search-toggle")
    ?.addEventListener("click", () => window.openSearch?.());

  document.getElementById("back-to-top")?.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
}

function addCopyButtons() {
  const template = document.getElementById("copy-button-template");
  if (!(template instanceof HTMLTemplateElement)) return;

  for (const pre of document.querySelectorAll<HTMLPreElement>(".post-content pre")) {
    if (pre.parentElement?.classList.contains("code-wrapper")) continue;
    const wrapper = document.createElement("div");
    wrapper.className = "code-wrapper";
    pre.replaceWith(wrapper);
    wrapper.append(pre);

    const button = template.content.firstElementChild!.cloneNode(true) as HTMLButtonElement;
    button.addEventListener("click", async () => {
      await navigator.clipboard.writeText(pre.querySelector("code")?.innerText ?? pre.innerText);
      button.classList.add("copied");
      window.setTimeout(() => button.classList.remove("copied"), 2000);
    });
    wrapper.append(button);
  }
}

/**
 * Astro's heading text for the table of contents includes every text node of
 * KaTeX output (MathML, TeX source and HTML), so math shows up three times.
 * Copy the rendered heading into the link instead, minus the MathML copy.
 */
function fixTocMath() {
  for (const link of document.querySelectorAll<HTMLAnchorElement>(".toc-sidebar a, .toc-inline a")) {
    const heading = document.getElementById(decodeURIComponent(link.hash.slice(1)));
    if (!heading?.querySelector(".katex")) continue;
    const copy = heading.cloneNode(true) as HTMLElement;
    copy.querySelectorAll(".katex-mathml").forEach((el) => el.remove());
    link.innerHTML = copy.innerHTML;
  }
}

let tocObserver: IntersectionObserver | undefined;

/** Highlights the sidebar entry for the section currently being read. */
function setupTocHighlight() {
  tocObserver?.disconnect();
  const links = [...document.querySelectorAll<HTMLAnchorElement>(".toc-sidebar a")];
  if (links.length === 0) return;

  const byId = new Map(links.map((link) => [decodeURIComponent(link.hash.slice(1)), link]));
  const headings = [...byId.keys()]
    .map((id) => document.getElementById(id))
    .filter((el): el is HTMLElement => el !== null);
  const visible = new Set<Element>();

  const update = () => {
    // The active heading is the first visible one, or else the last one above the viewport.
    let active = headings.find((h) => visible.has(h));
    if (!active) {
      active = headings.filter((h) => h.getBoundingClientRect().top < 0).at(-1);
    }
    for (const link of links) link.classList.remove("active");
    if (active) byId.get(active.id)?.classList.add("active");
  };

  tocObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      update();
    },
    { rootMargin: "-60px 0px -60% 0px" },
  );
  for (const heading of headings) tocObserver.observe(heading);
}

function onScroll() {
  document.documentElement.classList.toggle("scrolled", window.scrollY > 300);
}

document.addEventListener("astro:page-load", () => {
  setupNavbar();
  addCopyButtons();
  fixTocMath();
  setupTocHighlight();
  onScroll();
});

document.addEventListener("scroll", onScroll, { passive: true });

document.addEventListener("keydown", (event) => {
  const target = event.target as HTMLElement | null;
  const typing =
    target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");
  if ((event.metaKey || event.ctrlKey) && event.key === "k") {
    event.preventDefault();
    window.openSearch?.();
  } else if (event.key === "/" && !typing) {
    event.preventDefault();
    window.openSearch?.();
  }
});

export {};
