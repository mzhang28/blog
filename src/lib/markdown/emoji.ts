import { defineMdastPlugin } from "satteri";
import { gemoji } from "gemoji";

const byName = new Map<string, string>();
for (const entry of gemoji) {
  for (const name of entry.names) byName.set(name, entry.emoji);
}

const SHORTCODE = /:([a-z0-9_+-]+):/g;

/**
 * Sätteri mdast plugin that replaces GitHub-style emoji shortcodes such as
 * `:warning:` with the emoji. Unknown names are left as written, and code
 * spans are untouched because they are not `text` nodes.
 */
export const emojiPlugin = defineMdastPlugin({
  name: "emoji",
  text: (node) => {
    if (!node.value.includes(":")) return;
    const value = node.value.replace(
      SHORTCODE,
      (match, name: string) => byName.get(name) ?? match,
    );
    if (value !== node.value) return { type: "text", value };
  },
});
