import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Code } from "mdast";
import { defineMdastPlugin } from "satteri";
import type { Data, InlineMath, MathNode } from "satteri";
import { loadEnv } from "vite";

const TYPST_BIN =
  process.env.TYPST_BIN ??
  loadEnv(process.env.NODE_ENV ?? "production", process.cwd(), "TYPST_").TYPST_BIN ??
  "typst";
// Extra fonts Typst can use, on top of its bundled ones (e.g. Pennstander Math Light).
const FONT_SOURCES = join(process.cwd(), "fonts");
const FONT_DIR = join(process.cwd(), "public", "typst-fonts");
const FONT_URL = "/typst-fonts";

// Math is rendered in this color, which is then replaced with `currentColor`.
const MATH_COLOR = "#010203";

// One Typst em is drawn this many body ems. New Computer Modern looks small
// next to the body font at the same size; KaTeX uses 1.21 for the same reason.
const SCALE = 1.08;

function typstVersion(): string {
  let version: string;
  try {
    version = execFileSync(TYPST_BIN, ["--version"], { encoding: "utf8" }).trim();
  } catch (error) {
    throw new Error(`could not run Typst at "${TYPST_BIN}". Set TYPST_BIN in .env.`, { cause: error });
  }
  const [major, minor] = (/(\d+)\.(\d+)/.exec(version) ?? []).slice(1).map(Number);
  if (major === 0 && minor < 15) {
    throw new Error(`"${TYPST_BIN}" is ${version}, but 0.15 or newer is needed. Set TYPST_BIN in .env.`);
  }
  return version;
}

// Part of the plugin's name, which Astro includes in its config digest: a new
// Typst build or a change to this file clears Astro's cache of rendered posts.
const RENDERER_ID = createHash("sha256")
  .update(typstVersion())
  .update(readFileSync(new URL(import.meta.url)))
  .digest("hex")
  .slice(0, 12);

export function isTypstPost(data: Data): boolean {
  const astro = data.astro as { frontmatter?: Record<string, unknown> } | undefined;
  return astro?.frontmatter?.typst === true;
}

function typst(args: string[], options: { cwd?: string; stdin?: string } = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile(
      TYPST_BIN,
      args,
      { cwd: options.cwd, env: { ...process.env, TYPST_FONT_PATHS: FONT_SOURCES }, maxBuffer: 64 * 1024 * 1024 },
      (error, stdout, stderr) => (error ? reject(new Error(stderr || error.message)) : resolve(stdout)),
    );
    child.stdin?.end(options.stdin ?? "");
  });
}

const FONT_FACE =
  /@font-face\{font-family:([\w-]+);src:url\(data:font\/(ttf|otf);base64,([A-Za-z0-9+/=]+)\);\}/g;
const FONT_STYLE = /<defs><style>(?:@font-face\{[^}]*\})+<\/style><\/defs>/;

function writeOnce(path: string, data: string | Buffer) {
  if (!existsSync(path)) writeFileSync(path, data);
}

// Fonts are named after their hash, so each one is served once for the whole
// site instead of being embedded in every SVG.
function extractFonts(svg: string): string {
  mkdirSync(FONT_DIR, { recursive: true });
  const links = [...svg.matchAll(FONT_FACE)].map(([, family, ext, data]) => {
    writeOnce(join(FONT_DIR, `${family}.${ext}`), Buffer.from(data, "base64"));
    writeOnce(
      join(FONT_DIR, `${family}.css`),
      `@font-face{font-family:${family};src:url(${family}.${ext}) format("opentype");font-display:block}\n`,
    );
    return `<link rel="stylesheet" href="${FONT_URL}/${family}.css">`;
  });
  return links.join("") + svg.replace(FONT_STYLE, "");
}

function sizeInEm(svg: string, textSize: number, style = ""): string {
  const em = (pt: string) => `${((Number(pt) / textSize) * SCALE).toFixed(4)}em`;
  return svg.replace(
    /^<svg([^>]*?) width="([\d.]+)pt" height="([\d.]+)pt"/,
    (_, attrs, w, h) => `<svg${attrs} style="width:${em(w)};height:${em(h)};overflow:visible;${style}"`,
  );
}

// Wide figures may spill out of the text column (see .typst-diagram in
// global.css), but shrink to the viewport, keeping their aspect ratio.
function fitWidth(svg: string): string {
  return svg.replace(
    /^<svg([^>]*?) viewBox="0 0 ([\d.]+) ([\d.]+)"([^>]*?) style="([^"]*)"/,
    (_, a, w, h, b, style) =>
      `<svg${a} viewBox="0 0 ${w} ${h}"${b} style="${style}max-width:calc(100vw - 2rem);height:auto;aspect-ratio:${w}/${h}"`,
  );
}

const figure = (svg: string) => `<figure class="typst-diagram">${extractFonts(svg)}</figure>`;

function renderError(what: string, fileURL: URL | undefined, error: unknown): Error {
  const where = fileURL ? ` in ${fileURL.pathname}` : "";
  return new Error(`[typst] failed to render ${what}${where}:\n${error}`, { cause: error });
}

type Item =
  | { kind: "code"; node: Code }
  | { kind: "display"; node: MathNode | InlineMath }
  | { kind: "inline"; node: InlineMath };

interface Marker {
  n: number;
  page: number;
  size: number;
  depth: number | null;
}

// Every item is followed by a marker recording the page it ended up on. An
// item that shows nothing leaves its marker on the next item's page, so each
// page belongs to the last marker on it.
const PRELUDE = `
#let __item(n, depth: none) = context [#metadata((n: n, page: here().page(), size: text.size.pt(), depth: depth))<__blog-item>]
#let __math(n, body, inline: false) = [
  #set page(width: auto, height: auto, margin: 0pt, fill: none)
  #set text(fill: rgb("${MATH_COLOR}"), top-edge: "bounds", bottom-edge: "bounds")
  #context {
    let body = if inline { box(body) } else { body }
    let full = measure(body)
    let above-baseline = measure(text(bottom-edge: "baseline", body))
    body
    __item(n, depth: (full.height - above-baseline.height).pt())
  }
]
#set page(width: auto, height: auto, margin: 4pt, fill: none)
#set text(fill: rgb("${MATH_COLOR}"))
`;

// Closes the document, so markers after the last visible item get a page.
const END = -1;

function buildDocument(items: Item[]): string {
  const parts = items.map((item, n) => {
    if (item.kind === "code") return `${item.node.value}\n#__item(${n})`;
    const inline = item.kind === "inline";
    const math = inline ? `$${item.node.value}$` : `$ ${item.node.value} $`;
    return `#__math(${n}, ${math}, inline: ${inline})`;
  });
  const body = parts.map((part) => `\n${part}\n#pagebreak(weak: true)\n`).join("");
  return `${PRELUDE}${body}#box(width: 1pt, height: 1pt)\n#__item(${END})\n`;
}

// Default-colored text is drawn in MATH_COLOR; strokes without a paint (e.g.
// curryst's inference bars) default to black instead. Both follow the theme.
const theme = (svg: string) =>
  svg.replaceAll(MATH_COLOR, "currentColor").replaceAll('stroke="#000000"', 'stroke="currentColor"');

function renderMath(item: Item, svg: string, marker: Marker): string {
  const themed = theme(svg);
  if (item.kind === "inline") {
    const align = `display:inline-block;vertical-align:${((-(marker.depth ?? 0) / marker.size) * SCALE).toFixed(4)}em`;
    return `<span class="typst-math">${extractFonts(sizeInEm(themed, marker.size, align))}</span>`;
  }
  return `<div class="typst-math-display" style="display:flex;justify-content:center;margin:1em 0">${extractFonts(sizeInEm(themed, marker.size))}</div>`;
}

// Returns each item's HTML, or `null` for items that only define things.
async function renderDocument(items: Item[]): Promise<(string | null)[]> {
  const dir = mkdtempSync(join(tmpdir(), "blog-typst-"));
  try {
    writeFileSync(join(dir, "main.typ"), buildDocument(items));
    const markers: Marker[] = JSON.parse(
      await typst(["eval", "query(<__blog-item>).map(it => it.value)", "--in", "main.typ"], { cwd: dir }),
    );
    await typst(["compile", "main.typ", "page-{p}.svg"], { cwd: dir });

    const owners = new Map(markers.map((marker) => [marker.page, marker]));
    const html: (string | null)[] = items.map(() => null);
    for (const [page, marker] of owners) {
      if (marker.n === END) continue;
      const svg = readFileSync(join(dir, `page-${page}.svg`), "utf8");
      const item = items[marker.n];
      html[marker.n] = item.kind === "code" ? figure(fitWidth(sizeInEm(theme(svg), marker.size))) : renderMath(item, svg, marker);
    }
    return html;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

type AnyNode = { type: string; value?: string; lang?: string | null; children?: AnyNode[] };

// `$$ x $$` written on one line parses as inline math alone in its paragraph.
function aloneInParagraph(parent: AnyNode): boolean {
  const siblings = (parent.children ?? []).filter(
    (child) => !(child.type === "text" && child.value?.trim() === ""),
  );
  return parent.type === "paragraph" && siblings.length === 1;
}

function collectItems(root: AnyNode): Item[] {
  const items: Item[] = [];
  const walk = (node: AnyNode, parent?: AnyNode) => {
    if (node.type === "code" && node.lang === "typst") {
      items.push({ kind: "code", node: node as Code });
    } else if (node.type === "math") {
      items.push({ kind: "display", node: node as MathNode });
    } else if (node.type === "inlineMath") {
      const kind = parent && aloneInParagraph(parent) ? "display" : "inline";
      items.push({ kind, node: node as InlineMath });
    }
    for (const child of node.children ?? []) walk(child, node);
  };
  walk(root);
  return items;
}

// In posts with `typst: true`, all math and ```typst blocks are rendered as
// one Typst document, so definitions carry over between them. Elsewhere, each
// ```typst block is rendered on its own and math is left to KaTeX.
export const typstPlugin = defineMdastPlugin({
  name: `typst-${RENDERER_ID}`,
  before: async (root, ctx) => {
    if (!isTypstPost(ctx.data)) return;
    const items = collectItems(root as AnyNode);
    if (items.length === 0) return;

    const html = await renderDocument(items).catch((error) => {
      throw renderError("document", ctx.fileURL, error);
    });
    items.forEach((item, n) => {
      const out = html[n];
      if (out !== null) ctx.replaceNode(item.node, { rawHtml: out });
      else if (item.kind === "code") ctx.removeNode(item.node);
      else throw renderError(`math \`${item.node.value}\``, ctx.fileURL, "it rendered nothing");
    });
  },
  code: async (node, ctx) => {
    if (node.lang !== "typst" || isTypstPost(ctx.data)) return;
    const svg = await typst(["compile", "--format", "svg", "-", "-"], { stdin: node.value }).catch((error) => {
      throw renderError("block", ctx.fileURL, error);
    });
    return { rawHtml: figure(svg) };
  },
});
