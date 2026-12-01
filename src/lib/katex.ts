import { defineMdastPlugin } from "satteri";
import katex from "katex";

const render = (source: string, displayMode: boolean) => ({
  rawHtml: katex.renderToString(source, { displayMode, throwOnError: false }),
});

/**
 * Sätteri mdast plugin that renders `$…$` and `$$…$$` math nodes to KaTeX HTML.
 * Requires `features.math` on the Sätteri processor so these nodes are parsed.
 *
 * Returns `{ rawHtml }` rather than an mdast `html` node because MDX output
 * cannot contain raw HTML nodes; `rawHtml` is parsed into elements instead.
 */
export const katexPlugin = defineMdastPlugin({
  name: "katex",
  math: (node) => render(node.value, true),
  inlineMath: (node) => render(node.value, false),
});
