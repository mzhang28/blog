import { defineMdastPlugin } from "satteri";
import katex from "katex";

const render = (source: string, displayMode: boolean) => ({
  rawHtml: katex.renderToString(source, { displayMode, throwOnError: false }),
});

/**
 * Sätteri mdast plugin that renders `$…$` and `$$…$$` math nodes to KaTeX HTML.
 * Requires `features.math` on the Sätteri processor so these nodes are parsed.
 *
 * Inline math that is the only content of its paragraph (for example
 * `$$ x^2 $$` written on one line) is rendered in display mode.
 *
 * Returns `{ rawHtml }` rather than an mdast `html` node because MDX output
 * cannot contain raw HTML nodes; `rawHtml` is parsed into elements instead.
 */
export const katexPlugin = defineMdastPlugin({
  name: "katex",
  math: (node) => render(node.value, true),
  inlineMath: (node, ctx) => {
    const parent = ctx.parent(node);
    // Sätteri hands out a fresh object per access, so compare by type, not identity.
    const siblings =
      parent?.type === "paragraph"
        ? parent.children.filter(
            (child) => !(child.type === "text" && child.value.trim() === ""),
          )
        : [];
    const alone = siblings.length === 1 && siblings[0].type === "inlineMath";
    return render(node.value, alone);
  },
});
