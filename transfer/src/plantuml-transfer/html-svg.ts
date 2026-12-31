import { basename, extname, resolve } from "node:path";
import {
  assertSafeRenderedSvg,
  compileSvgHtmlArtifact,
  toHtmlDocument,
  type ExternalSvgPageInput,
  type HtmlDiagramArtifact,
  type HtmlViewerLayout,
  type HtmlViewerLocale,
} from "@locus-forge/locus-draw/html";
import { DrawSourceError, type SourceDiagnostic } from "@locus-forge/locus-draw/source";
import {
  loadCompanionNotes,
  resolveAllCompanionMaterials,
  resolvePlantumlBindings,
  type CompanionNotesInput,
} from "./companion.js";
import { scanDrawRecords, type DrawRecordScan } from "./records.js";
import { renderPlantumlPages, type PlantumlExecutable } from "./runner.js";
import { parseSvgDocument, type SvgNode } from "./svg-document.js";

export type PlantumlHtmlTheme = "editorial" | "t3-adaptive";

export interface NormalizePlantumlSvgOptions {
  /** 1-based page number used to namespace SVG IDs (`p1-...`, `p2-...`). Defaults to `1`. */
  page?: number;
  /** Visual theme: `"editorial"` keeps PlantUML paper/colors; `"t3-adaptive"` adapts neutral fills/strokes. */
  theme?: PlantumlHtmlTheme;
  /** Visual `<g>` nodes mapped to their `data-locus-object` tag (`node:<id>`, `area:<id>`, `edge:<id>`). */
  objectTags?: ReadonlyMap<SvgNode, string>;
  /** Optional already-parsed SVG root so `objectTags` identity lookups match the same tree. */
  parsedRoot?: SvgNode;
}

export interface NormalizedPlantumlSvg {
  readonly svg: string;
  readonly viewBox: readonly [number, number, number, number];
  readonly minFontSize: number;
  readonly diagramType: string;
  /** Valid `https://` URLs discovered inside unwrapped `<a>` elements, keyed by enclosing named object. */
  readonly discoveredLinks: ReadonlyMap<string, readonly string[]>;
}

export interface BuildPlantumlHtmlOptions {
  /** Path to `.notes.mjs`, `.notes.json`, or a bare `.puml` file. */
  sourcePath: string;
  /** Optional explicit companion notes file (`.notes.mjs`, `.notes.js`, `.notes.json`) when `sourcePath` is a `.puml`. */
  notesPath?: string;
  /** Allow importing `.mjs`/`.js` companion files (default `true`; `false` for `--no-js-notes`). */
  allowJsNotes?: boolean;
  /** Visual theme (default `"editorial"`). */
  theme?: PlantumlHtmlTheme;
  /** Viewer layout (default `"split-right"`). */
  layout?: HtmlViewerLayout;
  /** Viewer locale (`"en"` | `"ru"`). */
  locale?: HtmlViewerLocale;
  /** Optional PlantUML executable or JAR path. */
  plantumlPath?: string;
  /** Optional pre-resolved PlantUML executable. */
  plantuml?: PlantumlExecutable;
  /** PlantUML render timeout in milliseconds (default `60000`). */
  timeoutMs?: number;
  /** Inline relative markdown `materials` into `details` (default `true`). */
  inlineMaterials?: boolean;
  /** Environment variables forwarded to PlantUML runner. */
  env?: NodeJS.ProcessEnv;
}

export interface BuildPlantumlHtmlResult {
  readonly html: string;
  readonly artifact: HtmlDiagramArtifact;
  readonly plantumlVersion: string;
  readonly pages: number;
  readonly bindings: number;
  readonly diagnostics: readonly SourceDiagnostic[];
}

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47] as const;

const SAFE_SVG_TAGS = new Set([
  "svg", "defs", "symbol", "g", "path", "rect", "circle", "ellipse", "line",
  "polyline", "polygon", "text", "tspan", "use", "image", "title", "desc",
  "clippath", "lineargradient", "radialgradient", "stop",
]);

const STRIPPED_SUBTREE_TAGS = new Set([
  "filter", "style", "metadata", "mask", "script", "foreignobject",
  "animate", "animatetransform", "animatemotion", "set",
]);

const SAFE_DATA_IMAGE_RE = /^data:image\/(?:png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/i;
const LOCAL_URL_REF_RE = /^url\(\s*['"]?#([^)'"\s]+)['"]?\s*\)$/i;

const NEUTRAL_LIGHT_FILLS = new Set([
  "#ffffff", "#fff", "white", "#fefece", "#f1f1f1", "#eeeeee", "#eee",
  "#e2e2f0", "#f8f8f8", "#fafafa", "#fefefe",
]);

const NEUTRAL_DARK_COLORS = new Set([
  "#000000", "#000", "black", "#181818", "#222222", "#222", "#333333", "#333",
  "#444444", "#444", "#666666", "#666",
]);

const XML_ESCAPES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeXml(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/gu, "\uFFFD")
    .replace(/[&<>"']/g, (ch) => XML_ESCAPES[ch]!);
}

function fail(code: string, path: string, message: string, sourcePath?: string): DrawSourceError {
  return new DrawSourceError([{ code, path, severity: "error", message, ...(sourcePath ? { sourcePath } : {}) }]);
}

function assertNotRasterSvg(rawSvg: string | Uint8Array, page: number): string {
  if (rawSvg instanceof Uint8Array) {
    if (PNG_MAGIC.every((b, idx) => rawSvg[idx] === b)) {
      throw fail("PLANTUML_RASTER", `/pages/${page}`, `Page ${page} is a raster PNG image, not an SVG diagram.`);
    }
    const head = new TextDecoder().decode(rawSvg.subarray(0, 64)).replace(/^\uFEFF/, "");
    if (!/^\s*</.test(head)) {
      throw fail("PLANTUML_RASTER", `/pages/${page}`, `Page ${page} is a raster payload, not an SVG diagram.`);
    }
    return new TextDecoder().decode(rawSvg);
  }
  const head = rawSvg.slice(0, 64).replace(/^\uFEFF/, "");
  if (head.startsWith("\x89PNG") || head.startsWith("\uFFFDPNG") || !/^\s*</.test(head)) {
    throw fail("PLANTUML_RASTER", `/pages/${page}`, `Page ${page} is a raster payload, not an SVG diagram.`);
  }
  return rawSvg;
}

function sanitizeIdFragment(raw: string): string {
  const cleaned = raw.replace(/[^A-Za-z0-9_.-]+/g, "_");
  return cleaned.length > 0 ? cleaned : "id";
}

function parseHexRgb(color: string): readonly [number, number, number] | undefined {
  const lower = color.trim().toLowerCase();
  if (lower === "white") return [255, 255, 255];
  if (lower === "black") return [0, 0, 0];
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(lower)?.[1];
  if (!hex) return undefined;
  const full = hex.length === 3 ? hex[0]! + hex[0]! + hex[1]! + hex[1]! + hex[2]! + hex[2]! : hex;
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ];
}

function relativeLuminance([r, g, b]: readonly [number, number, number]): number {
  const linearize = (channel: number) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

function parseStyleDeclarations(style: string): Array<{ prop: string; value: string }> {
  const result: Array<{ prop: string; value: string }> = [];
  for (const decl of style.split(";")) {
    const trimmed = decl.trim();
    if (!trimmed) continue;
    const colon = trimmed.indexOf(":");
    if (colon <= 0) continue;
    const prop = trimmed.slice(0, colon).trim().toLowerCase();
    const value = trimmed.slice(colon + 1).trim();
    if (prop && value) result.push({ prop, value });
  }
  return result;
}

function findPrimaryEntityFill(node: SvgNode): string | undefined {
  for (const child of node.children) {
    const tag = child.name.toLowerCase();
    if (tag === "rect" || tag === "path" || tag === "polygon" || tag === "ellipse" || tag === "circle") {
      const styleMap = Object.fromEntries(parseStyleDeclarations(child.attributes.style ?? "").map((d) => [d.prop, d.value]));
      const fill = (styleMap.fill ?? child.attributes.fill ?? "").trim();
      const fillOpacity = Number.parseFloat(styleMap["fill-opacity"] ?? child.attributes["fill-opacity"] ?? "1");
      if (fill && fill.toLowerCase() !== "none" && fill.toLowerCase() !== "transparent" && !(Number.isFinite(fillOpacity) && fillOpacity <= 0.01)) {
        return fill;
      }
    }
    if (tag === "a" || tag === "g") {
      const nested = findPrimaryEntityFill(child);
      if (nested) return nested;
    }
  }
  return undefined;
}

function shouldFreezeAdaptiveColors(node: SvgNode): boolean {
  if (node.name.toLowerCase() !== "g") return false;
  const classes = (node.attributes.class ?? "").split(/\s+/).filter(Boolean);
  if (!classes.includes("entity") && !classes.includes("node")) return false;
  const primaryFill = findPrimaryEntityFill(node);
  if (!primaryFill) return false;
  const lower = primaryFill.trim().toLowerCase();
  if (NEUTRAL_LIGHT_FILLS.has(lower)) return false;
  const rgb = parseHexRgb(primaryFill);
  if (!rgb) return false;
  // Freeze dark saturated fills (e.g. C4 #1168BD) AND light non-neutral authored fills (e.g. C4 Component #85BBF0)
  // so authored foreground text/sprites keep their intended contrast in dark mode.
  return true;
}

function remapAdaptiveColor(
  value: string,
  role: "fill" | "stroke" | "text-fill",
  isInvisibleHitRect: boolean,
): string {
  if (isInvisibleHitRect) return value;
  const lower = value.trim().toLowerCase();
  if (role === "text-fill" || role === "stroke") {
    if (NEUTRAL_DARK_COLORS.has(lower)) return "var(--ld-fg)";
    return value;
  }
  if (NEUTRAL_LIGHT_FILLS.has(lower)) return "var(--ld-card)";
  if (NEUTRAL_DARK_COLORS.has(lower)) return "var(--ld-fg)";
  return value;
}

function parseRootViewBox(root: SvgNode): readonly [number, number, number, number] {
  const vb = (root.attributes.viewBox ?? "").trim().split(/[\s,]+/).map(Number);
  if (vb.length === 4 && vb.every(Number.isFinite) && vb[2]! > 0 && vb[3]! > 0) {
    return [vb[0]!, vb[1]!, vb[2]!, vb[3]!];
  }
  const width = Number.parseFloat(root.attributes.width ?? "");
  const height = Number.parseFloat(root.attributes.height ?? "");
  if (Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0) {
    return [0, 0, width, height];
  }
  throw fail("TRANSFER_INVALID_SVG", "/svg", "The SVG root does not define a positive viewBox or width/height.");
}

function isStrippedTag(tagLower: string): boolean {
  return STRIPPED_SUBTREE_TAGS.has(tagLower) || tagLower.startsWith("fe");
}

function collectIdTables(root: SvgNode, page: number): {
  idMap: Map<string, string>;
  strippedIds: Set<string>;
} {
  const prefix = `p${page}-`;
  const idMap = new Map<string, string>();
  const used = new Set<string>();
  const strippedIds = new Set<string>();

  const walk = (node: SvgNode, stripped: boolean): void => {
    const tagLower = node.name.toLowerCase();
    const isNowStripped = stripped || isStrippedTag(tagLower) || (tagLower !== "a" && !SAFE_SVG_TAGS.has(tagLower));
    const rawId = node.attributes.id;
    if (rawId) {
      if (isNowStripped) {
        strippedIds.add(rawId);
      } else if (!idMap.has(rawId)) {
        const base = `${prefix}${sanitizeIdFragment(rawId)}`;
        let candidate = base;
        let suffix = 2;
        while (used.has(candidate)) {
          candidate = `${base}_${suffix}`;
          suffix += 1;
        }
        used.add(candidate);
        idMap.set(rawId, candidate);
      }
    }
    for (const child of node.children) {
      walk(child, isNowStripped);
    }
  };

  walk(root, false);
  return { idMap, strippedIds };
}

/**
 * Normalize a PlantUML or Graphviz SVG for browserless interactive HTML output:
 * strips filters/styles/scripts/metadata/masks/foreignObject, unwraps `<a>` into `<g>`
 * while collecting `https://` links, hoists inline `url(#...)` fills/strokes, namespaces
 * all IDs with `p${page}-`, applies `editorial` or `t3-adaptive` theme rules, attaches
 * `data-locus-object` tags, and validates with `assertSafeRenderedSvg`.
 */
export function normalizePlantumlSvgForHtml(
  rawSvg: string | Uint8Array,
  options: NormalizePlantumlSvgOptions = {},
): NormalizedPlantumlSvg {
  const page = options.page ?? 1;
  const theme = options.theme ?? "editorial";
  const objectTags = options.objectTags;
  const svgText = assertNotRasterSvg(rawSvg, page);
  const root = options.parsedRoot ?? parseSvgDocument(svgText);
  const viewBox = parseRootViewBox(root);
  const isGraphviz = root.children.some((child) => child.name === "g" && child.attributes.class === "graph");
  const diagramType = root.attributes["data-diagram-type"] ?? (isGraphviz ? "GRAPHVIZ" : "UNKNOWN");

  const { idMap, strippedIds } = collectIdTables(root, page);
  const discoveredLinksMap = new Map<string, Set<string>>();
  let minFontSize = Infinity;

  const rewriteLocalRef = (rawId: string): string | undefined => {
    if (strippedIds.has(rawId)) return undefined;
    return idMap.get(rawId) ?? `p${page}-${sanitizeIdFragment(rawId)}`;
  };

  const renderNode = (
    node: SvgNode,
    isRoot: boolean,
    frozen: boolean,
    enclosingNamedObject: string | undefined,
    parentIsGraphRoot: boolean,
    childIndex: number,
  ): string => {
    const rawTag = node.name;
    const tagLower = rawTag.toLowerCase();

    if (isStrippedTag(tagLower)) return "";

    const isUnwrappedLink = tagLower === "a";
    if (!isUnwrappedLink && !SAFE_SVG_TAGS.has(tagLower)) return "";

    // Track enclosing named object for collecting https:// links from unwrapped <a>.
    let nextNamed = enclosingNamedObject;
    if (tagLower === "g") {
      if (node.attributes["data-qualified-name"]) {
        nextNamed = node.attributes["data-qualified-name"];
      } else if (isGraphviz && (node.attributes.class === "node" || node.attributes.class === "cluster")) {
        const title = node.children.find((c) => c.name === "title")?.text.trim();
        if (title) nextNamed = title;
      }
    }

    if (isUnwrappedLink) {
      const href = (node.attributes.href ?? node.attributes["xlink:href"] ?? "").trim();
      if (href && nextNamed) {
        try {
          const parsed = new URL(href);
          if (parsed.protocol === "https:") {
            let set = discoveredLinksMap.get(nextNamed);
            if (!set) {
              set = new Set();
              discoveredLinksMap.set(nextNamed, set);
            }
            set.add(parsed.href);
          }
        } catch {
          // Ignore malformed hrefs.
        }
      }
    }

    const outTag = isUnwrappedLink ? "g" : rawTag;
    const nextFrozen = frozen || (theme === "t3-adaptive" && shouldFreezeAdaptiveColors(node));
    const isGraphRoot = isGraphviz && tagLower === "g" && node.attributes.class === "graph";

    // Detect Graphviz white background polygon directly under <g class="graph">.
    const isGraphvizBgPolygon =
      theme === "t3-adaptive" &&
      parentIsGraphRoot &&
      tagLower === "polygon" &&
      childIndex <= 2 &&
      (node.attributes.fill ?? "").trim().toLowerCase() === "white" &&
      (node.attributes.stroke ?? "").trim().toLowerCase() === "none";

    // Detect invisible lifeline hit rect (<rect fill="#000000" fill-opacity="0.00000"/>).
    const styleDecls = parseStyleDeclarations(node.attributes.style ?? "");
    const fillOpacityStr = styleDecls.find((d) => d.prop === "fill-opacity")?.value ?? node.attributes["fill-opacity"];
    const isInvisibleHitRect =
      tagLower === "rect" &&
      fillOpacityStr !== undefined &&
      Number.isFinite(Number.parseFloat(fillOpacityStr)) &&
      Number.parseFloat(fillOpacityStr) <= 0.0001;

    // Track min font size across <text> elements.
    if (tagLower === "text") {
      const fsRaw = styleDecls.find((d) => d.prop === "font-size")?.value ?? node.attributes["font-size"];
      const fs = Number.parseFloat(fsRaw ?? "");
      if (Number.isFinite(fs) && fs > 0 && fs < minFontSize) {
        minFontSize = fs;
      }
    }

    const attrs = new Map<string, string>();
    const hoistedPaintAttrs = new Map<string, string>();

    // Process inline style first so hoisted fill/stroke attributes take precedence cleanly.
    if (node.attributes.style !== undefined) {
      const keptDecls: string[] = [];
      for (const { prop, value } of styleDecls) {
        if (!/^[a-z-]+$/.test(prop)) continue;
        if (prop === "filter" || prop === "mask") continue;
        if (isRoot && (prop === "width" || prop === "height")) continue;
        if (isRoot && theme === "t3-adaptive" && (prop === "background" || prop === "background-color")) continue;

        if (prop === "fill" || prop === "stroke" || prop === "clip-path") {
          const localUrl = LOCAL_URL_REF_RE.exec(value);
          if (localUrl) {
            const rewritten = rewriteLocalRef(localUrl[1]!);
            if (rewritten) hoistedPaintAttrs.set(prop, `url(#${rewritten})`);
            continue;
          }
        }
        if (/(?:\\|url\s*\(|expression\s*\(|@import|(?:javascript|vbscript)\s*:)/i.test(value)) continue;

        let outVal = value;
        if (theme === "t3-adaptive" && !nextFrozen) {
          if (prop === "fill") {
            outVal = remapAdaptiveColor(outVal, tagLower === "text" || tagLower === "tspan" ? "text-fill" : "fill", isInvisibleHitRect);
          } else if (prop === "stroke") {
            outVal = remapAdaptiveColor(outVal, "stroke", isInvisibleHitRect);
          } else if (prop === "color") {
            outVal = remapAdaptiveColor(outVal, "text-fill", false);
          }
        }
        keptDecls.push(`${prop}:${outVal}`);
      }
      if (keptDecls.length > 0) {
        attrs.set("style", keptDecls.join(";") + ";");
      }
    }

    for (const [rawName, rawValue] of Object.entries(node.attributes)) {
      const lowerName = rawName.toLowerCase();
      if (lowerName === "style") continue;
      if (lowerName.startsWith("on")) continue;
      if (lowerName === "filter" || lowerName === "mask") continue;

      if (isUnwrappedLink && (
        lowerName === "href" || lowerName === "xlink:href" || lowerName === "target" ||
        lowerName === "title" || lowerName.startsWith("xlink:")
      )) {
        continue;
      }

      if (isRoot && lowerName === "preserveaspectratio" && rawValue.trim().toLowerCase() === "none") {
        continue;
      }

      if (lowerName !== "aria-label" && /(?:javascript|vbscript)\s*:/i.test(rawValue)) {
        continue;
      }

      if (lowerName === "id") {
        const mapped = idMap.get(rawValue);
        if (mapped) attrs.set("id", mapped);
        continue;
      }

      if (lowerName === "href" || lowerName === "xlink:href") {
        const trimmed = rawValue.trim();
        if (trimmed.startsWith("#")) {
          const rewritten = rewriteLocalRef(trimmed.slice(1));
          if (rewritten) attrs.set(rawName, `#${rewritten}`);
        } else if (tagLower === "image" && SAFE_DATA_IMAGE_RE.test(trimmed)) {
          attrs.set(rawName, trimmed);
        }
        continue;
      }

      if (/url\s*\(/i.test(rawValue)) {
        const localUrl = LOCAL_URL_REF_RE.exec(rawValue.trim());
        if (localUrl) {
          const rewritten = rewriteLocalRef(localUrl[1]!);
          if (rewritten) attrs.set(rawName, `url(#${rewritten})`);
        }
        continue;
      }

      let outValue = rawValue;
      if (isGraphvizBgPolygon && lowerName === "fill") {
        outValue = "transparent";
      } else if (theme === "t3-adaptive" && !nextFrozen) {
        if (lowerName === "fill") {
          outValue = remapAdaptiveColor(outValue, tagLower === "text" || tagLower === "tspan" ? "text-fill" : "fill", isInvisibleHitRect);
        } else if (lowerName === "stroke") {
          outValue = remapAdaptiveColor(outValue, "stroke", isInvisibleHitRect);
        }
      }

      attrs.set(rawName, outValue);
    }

    for (const [k, v] of hoistedPaintAttrs) {
      attrs.set(k, v);
    }

    if (objectTags?.has(node)) {
      attrs.set("data-locus-object", objectTags.get(node)!);
    }

    if (isRoot && !attrs.has("xmlns")) {
      attrs.set("xmlns", "http://www.w3.org/2000/svg");
    }

    const attrStr = [...attrs.entries()]
      .map(([k, v]) => ` ${k}="${escapeXml(v)}"`)
      .join("");

    // Preserve exact interleaved text + child element order (<text>foo<tspan>bar</tspan>baz</text>).
    const parts: string[] = [];
    if (node.content && node.content.length > 0) {
      let elemIdx = 0;
      for (const piece of node.content) {
        if (typeof piece === "string") {
          if (tagLower === "text" || tagLower === "tspan" || tagLower === "title" || tagLower === "desc") {
            parts.push(escapeXml(piece));
          } else if (piece.trim().length > 0) {
            parts.push(escapeXml(piece));
          }
        } else {
          const rendered = renderNode(piece, false, nextFrozen, nextNamed, isGraphRoot, elemIdx);
          elemIdx += 1;
          if (rendered) parts.push(rendered);
        }
      }
    } else {
      if (node.text.length > 0) {
        if (tagLower === "text" || tagLower === "tspan" || tagLower === "title" || tagLower === "desc" || node.text.trim().length > 0) {
          parts.push(escapeXml(node.text));
        }
      }
      node.children.forEach((child, idx) => {
        const rendered = renderNode(child, false, nextFrozen, nextNamed, isGraphRoot, idx);
        if (rendered) parts.push(rendered);
      });
    }

    if (parts.length === 0) {
      return `<${outTag}${attrStr}/>`;
    }
    return `<${outTag}${attrStr}>${parts.join("")}</${outTag}>`;
  };

  const normalizedSvg = renderNode(root, true, false, undefined, false, 0);
  assertSafeRenderedSvg(normalizedSvg);

  const discoveredLinks = new Map<string, readonly string[]>();
  for (const [name, set] of discoveredLinksMap) {
    discoveredLinks.set(name, [...set]);
  }

  return {
    svg: normalizedSvg,
    viewBox,
    minFontSize: Number.isFinite(minFontSize) ? minFontSize : 0,
    diagramType,
    discoveredLinks,
  };
}

/** True when a PlantUML source contains any `LM_Details` or `LM_Sources` comment or raw block. */
export function hasLmCommentRecords(scan: DrawRecordScan): boolean {
  if (scan.found.some((entry) => "details" in entry.record)) return true;
  if (scan.forms.length > 0) return true;
  if (scan.rawDetails.length > 0) return true;
  return false;
}

/**
 * Browserless PlantUML -> interactive standalone HTML builder (zero Chromium).
 * Accepts either a companion file (`.notes.mjs`/`.notes.json`) referencing a `.puml`,
 * or a `.puml` file with optional `--notes` companion.
 */
export async function buildPlantumlHtml(options: BuildPlantumlHtmlOptions): Promise<BuildPlantumlHtmlResult> {
  const sourceResolved = resolve(options.sourcePath);
  const ext = extname(sourceResolved).toLowerCase();
  const isCompanionSource = ext === ".mjs" || ext === ".js" || ext === ".json";

  let pumlPath: string;
  let companionNotes: CompanionNotesInput | undefined;
  let companionBaseDir: string | undefined;

  if (isCompanionSource) {
    if (options.notesPath) {
      throw fail("CLI_ARGUMENT", "/notes", "Do not pass --notes when --source is already a companion notes file.");
    }
    const loaded = await loadCompanionNotes(sourceResolved, { allowJsNotes: options.allowJsNotes });
    if (!loaded.plantumlPath) {
      throw fail("COMPANION_INVALID", "/notes/plantuml", `Companion file ${basename(sourceResolved)} must set "plantuml" when passed as --source.`, sourceResolved);
    }
    pumlPath = loaded.plantumlPath;
    companionNotes = loaded.notes;
    companionBaseDir = loaded.baseDir;
  } else if (ext === ".puml") {
    pumlPath = sourceResolved;
    if (options.notesPath) {
      const loaded = await loadCompanionNotes(options.notesPath, { allowJsNotes: options.allowJsNotes });
      companionNotes = loaded.notes;
      companionBaseDir = loaded.baseDir;
    }
  } else {
    throw fail("SOURCE_FORMAT", "/source", "Use a .puml, .notes.mjs, .js or .json source.", sourceResolved);
  }

  // Resolve and validate markdown `materials` BEFORE invoking PlantUML.
  if (companionNotes && companionBaseDir) {
    companionNotes = await resolveAllCompanionMaterials(companionNotes, {
      inlineMaterials: options.inlineMaterials ?? true,
      baseDir: companionBaseDir,
    });
  }

  const rendered = await renderPlantumlPages(pumlPath, {
    plantuml: options.plantuml,
    plantumlPath: options.plantumlPath,
    timeoutMs: options.timeoutMs ?? 60000,
    env: options.env,
    inspect: ({ text, origins }) => {
      const scan = scanDrawRecords(text, origins);
      if (hasLmCommentRecords(scan)) {
        const firstOrigin =
          scan.found.find((e) => "details" in e.record && e.record.details.origin)?.record ??
          undefined;
        const origin =
          firstOrigin && "details" in firstOrigin
            ? firstOrigin.details.origin
            : scan.forms[0]
              ? { sourcePath: scan.forms[0].sourcePath ?? pumlPath, line: scan.forms[0].line ?? 1 }
              : scan.rawDetails[0]?.origin;
        throw new DrawSourceError([{
          code: "TRANSFER_LM_COMMENTS_FORBIDDEN_WITH_NOTES",
          path: "/source",
          severity: "error",
          message: "LM_Details and LM_Sources comments in .puml sources are forbidden in HTML mode or when using companion notes. Keep the .puml clean and move notes into a .notes.mjs or .notes.json file.",
          ...(origin ? { sourcePath: origin.sourcePath, line: origin.line, column: 1 } : {}),
        }]);
      }
    },
  });

  const theme: PlantumlHtmlTheme = options.theme ?? "editorial";
  const pageInputs: ExternalSvgPageInput[] = [];
  const allMatchedObjects = new Set<string>();
  const allMatchedMessages = new Set<string>();
  const allAvailableObjects = new Set<string>();
  let totalBindings = 0;

  for (const renderedPage of rendered.pages) {
    const svgNode = parseSvgDocument(renderedPage.svg);
    if (companionNotes) {
      const resolved = resolvePlantumlBindings(svgNode, rendered.text, companionNotes, {
        page: renderedPage.page,
        totalPages: rendered.pages.length,
        allowUnbound: rendered.pages.length > 1,
      });
      for (const k of resolved.matchedObjectKeys) allMatchedObjects.add(k);
      for (const id of resolved.matchedMessageIds) allMatchedMessages.add(id);
      for (const name of resolved.availableObjects) allAvailableObjects.add(name);
      totalBindings += resolved.bindings.length;

      const normalized = normalizePlantumlSvgForHtml(renderedPage.svg, {
        page: renderedPage.page,
        theme,
        objectTags: resolved.objectTags,
        parsedRoot: svgNode,
      });
      pageInputs.push({
        id: basename(renderedPage.file, ".svg"),
        svg: normalized.svg,
        viewBox: normalized.viewBox,
        minFontSize: normalized.minFontSize,
        bindings: resolved.bindings,
        details: resolved.details,
      });
    } else {
      const normalized = normalizePlantumlSvgForHtml(renderedPage.svg, {
        page: renderedPage.page,
        theme,
        parsedRoot: svgNode,
      });
      pageInputs.push({
        id: basename(renderedPage.file, ".svg"),
        svg: normalized.svg,
        viewBox: normalized.viewBox,
        minFontSize: normalized.minFontSize,
        bindings: [],
      });
    }
  }

  // For multi-page diagrams with companion notes, verify every declared target bound on at least one page.
  if (companionNotes && rendered.pages.length > 1) {
    for (const key of Object.keys(companionNotes.objects ?? {})) {
      if (!allMatchedObjects.has(key)) {
        throw fail(
          "PUML_UNBOUND_OBJECT",
          `/notes/objects/${key}`,
          `Object "${key}" was not found on any page. Available named objects: ${[...allAvailableObjects].join(", ") || "none"}.`,
        );
      }
    }
    for (const msg of [...(companionNotes.messages ?? []), ...(companionNotes.relations ?? [])]) {
      if (!allMatchedMessages.has(msg.id)) {
        throw fail(
          "PUML_UNBOUND_MESSAGE",
          `/notes/messages/${msg.id}`,
          `Message/relation "${msg.id}" (${msg.from} -> ${msg.to}) did not match any edge on any page.`,
        );
      }
    }
  }

  const stem = basename(pumlPath, extname(pumlPath));
  const id = companionNotes?.id ?? stem;
  const title = companionNotes?.title ?? stem;
  const compiled = compileSvgHtmlArtifact({
    id,
    title,
    theme,
    pages: pageInputs,
  });

  const html = toHtmlDocument(compiled.artifact, {
    title,
    layout: options.layout ?? "split-right",
    ...(options.locale ? { locale: options.locale } : {}),
  });

  return {
    html,
    artifact: compiled.artifact,
    plantumlVersion: rendered.plantuml.version,
    pages: compiled.artifact.pages.length,
    bindings: totalBindings,
    diagnostics: [...rendered.diagnostics, ...compiled.diagnostics],
  };
}
