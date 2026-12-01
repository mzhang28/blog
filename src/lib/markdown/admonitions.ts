import { defineHastPlugin, type HastNode } from "satteri";

type Kind = "note" | "tip" | "important" | "warning" | "caution";

const KINDS: Record<string, Kind> = {
  note: "note",
  info: "note",
  tip: "tip",
  hint: "tip",
  important: "important",
  warning: "warning",
  attention: "warning",
  caution: "caution",
  danger: "caution",
  error: "caution",
};

const LABELS: Record<Kind, string> = {
  note: "Note",
  tip: "Tip",
  important: "Important",
  warning: "Warning",
  caution: "Caution",
};

/**
 * Matches the marker at the start of a blockquote's first paragraph:
 * GitHub alerts (`[!NOTE]`, optionally followed by a custom title) and the
 * older mkdocs-style `[!admonition: NOTE]` used by existing posts.
 */
const MARKER = /^\s*\[!(?:admonition:\s*)?([a-z]+)\][ \t]*([^\n]*)(?:\n|$)/i;

type Element = Extract<HastNode, { type: "element" }>;

const isBlank = (node: HastNode) =>
  node.type === "text" && node.value.trim() === "";

/**
 * Sätteri hast plugin that turns marked blockquotes into admonition boxes:
 *
 *     > [!WARNING] Spoilers
 *     > This post walks through the solution.
 *
 * renders as `<aside class="admonition admonition-warning">` with a
 * `.admonition-title` paragraph. Blockquotes without a recognised marker are
 * left alone.
 */
export const admonitionsPlugin = defineHastPlugin({
  name: "admonitions",
  element: {
    filter: ["blockquote"],
    visit(node) {
      const children = [...node.children];
      const firstIndex = children.findIndex((child) => !isBlank(child));
      const first = children[firstIndex];
      if (first?.type !== "element" || first.tagName !== "p") return;

      const lead = first.children[0];
      if (lead?.type !== "text") return;
      const match = MARKER.exec(lead.value);
      if (!match) return;
      const kind = KINDS[match[1].toLowerCase()];
      if (!kind) return;

      const title = match[2].trim() || LABELS[kind];
      const restText = lead.value.slice(match[0].length);
      const restInline = [
        ...(restText ? [{ type: "text" as const, value: restText }] : []),
        ...first.children.slice(1),
      ];
      // Drop a leading line break left behind by the marker line.
      while (
        restInline.length > 0 &&
        (isBlank(restInline[0]) ||
          (restInline[0].type === "element" && restInline[0].tagName === "br"))
      ) {
        restInline.shift();
      }

      const body: HastNode[] = [];
      if (restInline.length > 0) {
        body.push({ ...first, children: restInline } as Element);
      }
      body.push(...children.slice(firstIndex + 1));

      return {
        type: "element",
        tagName: "aside",
        properties: { className: ["admonition", `admonition-${kind}`] },
        children: [
          {
            type: "element",
            tagName: "p",
            properties: { className: ["admonition-title"] },
            children: [{ type: "text", value: title }],
          },
          ...body,
        ],
      } as Element;
    },
  },
});
