import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function readPreview(path) {
  const png = readFileSync(path);
  // Graphviz can return a layout error as plain text with a successful exit.
  assert(png.length > 45 && png.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))
    && png.toString("ascii", 12, 16) === "IHDR"
    && png.readUInt32BE(16) > 0 && png.readUInt32BE(20) > 0
    && png.toString("ascii", png.length - 8, png.length - 4) === "IEND",
  `${path}: expected a complete PlantUML PNG. Check the Graphviz layout plugins.`);
  return png;
}

export function sanitizePlantumlSvg(raw, label) {
  const text = String(raw || "").replaceAll("\r\n", "\n").replace(/^\uFEFF/, "");
  const start = text.indexOf("<svg");
  const end = text.lastIndexOf("</svg>");
  assert(start >= 0 && end > start, `${label}: expected a complete PlantUML SVG.`);
  let svg = text.slice(start, end + 6);
  // Strip comments, active/non-vector tags, filters, external embeds, and inline scripts/styles.
  svg = svg
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(script|foreignObject|style|filter|metadata|image|use|iframe|object|embed|animate\w*|set)\b[^>]*>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(script|foreignObject|style|filter|metadata|image|use|iframe|object|embed|animate\w*|set)\b[^>]*\/>/gi, "")
    // Unwrap hyperlinks inside diagrams so clicking an element always opens the note popover.
    .replace(/<a\b[^>]*>/gi, "<g>")
    .replace(/<\/a>/gi, "</g>")
    // Strip quoted and unquoted inline event handlers and dangling filter references.
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/\s+filter\s*=\s*(?:"[^"]*"|'[^']*')/gi, "")
    .replace(/filter\s*:\s*url\([^)]*\)\s*;?/gi, "");
  // Preserve natural aspect ratio when responsive CSS constrains SVG width on narrow viewports.
  svg = svg.replace(/^<svg\b[^>]*>/i, (openTag) =>
    openTag
      .replace(/\bpreserveAspectRatio\s*=\s*(?:"none"|'none')/i, 'preserveAspectRatio="xMidYMid meet"')
      .replace(/\bstyle\s*=\s*"([^"]*)"/i, (_, styleVal) => {
        const cleaned = styleVal
          .replace(/(?:^|;)\s*(?:width|height)\s*:[^;]*/gi, "")
          .replace(/^;+|;+$/g, "")
          .trim();
        return cleaned ? `style="${cleaned}"` : "";
      }),
  );
  assert(!/<(?:script|foreignObject|iframe|object|embed|image|use)\b/i.test(svg), `${label}: unsafe SVG element remained after sanitization.`);
  assert(!/\son[a-z]+\s*=/i.test(svg), `${label}: unsafe SVG event handler remained after sanitization.`);
  assert(!/\b(?:javascript|vbscript):/i.test(svg), `${label}: unsafe SVG URI scheme remained after sanitization.`);
  assert(!/\bdata\s*:\s*text\/html/i.test(svg), `${label}: unsafe data:text/html URI remained after sanitization.`);
  assert(/\bviewBox\s*=\s*"[^"]+"|\bwidth\s*=\s*"[^"]+"/i.test(svg), `${label}: SVG must declare dimensions or viewBox.`);
  return svg.trim() + "\n";
}

export function readSvg(path) {
  return sanitizePlantumlSvg(readFileSync(path, "utf8"), path);
}

export function renderExamples(examples) {
  const directory = mkdtempSync(join(tmpdir(), "locus-puml-"));
  try {
    for (const { slug, source, starter } of examples) {
      writeFileSync(join(directory, slug + ".puml"), source);
      writeFileSync(join(directory, slug + "-starter.puml"), starter);
    }
    const plantuml = process.env.LOCUS_DRAW_PLANTUML || "plantuml";
    execFileSync(plantuml, ["-charset", "UTF-8", "-nbthread", "1", "-tpng", directory], {
      stdio: "inherit",
      timeout: 180_000,
    });
    const svgDir = join(directory, "svg-out");
    execFileSync(plantuml, ["-charset", "UTF-8", "-nbthread", "1", "-tsvg", "-o", svgDir, ...examples.map(({ slug }) => join(directory, slug + ".puml"))], {
      stdio: "inherit",
      timeout: 180_000,
    });
    const pngs = new Map();
    const svgs = new Map();
    for (const { slug } of examples) {
      readPreview(join(directory, slug + "-starter.png"));
      pngs.set(slug, readPreview(join(directory, slug + ".png")));
      svgs.set(slug, readSvg(join(svgDir, slug + ".svg")));
    }
    return { pngs, svgs };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
