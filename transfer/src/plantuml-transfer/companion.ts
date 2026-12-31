import { readFile, realpath, stat } from "node:fs/promises";
import { basename, dirname, extname, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type {
  ExternalHitGeometry,
  ExternalSvgTargetBinding,
  HtmlObjectDetailsInput,
} from "@locus-forge/locus-draw/html";
import { DrawSourceError, type SourceDiagnostic } from "@locus-forge/locus-draw/source";
import { hasErrorCode } from "../errors.js";
import { stripComments } from "./comments.js";
import {
  IDENTITY,
  apply,
  boundsOf,
  multiply,
  parsePathData,
  parseTransform,
  unionBox,
  type Box,
  type Matrix,
  type Point,
} from "./geometry.js";
import type { SvgNode } from "./svg-document.js";

/** Companion note attached to a named PlantUML object (entity, participant, cluster, class, state, Graphviz node). */
export interface CompanionObjectNote {
  summary?: string;
  details?: string;
  detailsFormat?: "commonmark-v1";
  materials?: readonly string[];
  sources?: readonly string[];
  breadcrumb?: readonly string[];
  kindLabel?: string;
  statusLabel?: string;
}

/** Companion note attached to a PlantUML sequence message, link, or Graphviz edge. */
export interface CompanionMessageNote extends CompanionObjectNote {
  id: string;
  from: string;
  to: string;
  label?: string;
  within?: string | readonly string[];
  /** 1-based occurrence selector when multiple messages share the same endpoints, label and block context. */
  occurrence?: number;
}

/** Plain-data companion notes specification, backward-compatible with `locus-map`. */
export interface CompanionNotesInput {
  id?: string;
  title?: string;
  plantuml?: string | URL;
  objects?: Readonly<Record<string, CompanionObjectNote>>;
  messages?: readonly CompanionMessageNote[];
  relations?: readonly CompanionMessageNote[];
}

export interface LoadCompanionNotesOptions {
  /** Allow loading `.mjs` / `.js` companion modules (default `true`; set `false` for `--no-js-notes`). */
  allowJsNotes?: boolean;
  /** Override base directory for resolving relative `materials` paths (defaults to the companion file directory). */
  baseDir?: string;
}

export interface LoadedCompanionNotes {
  notes: CompanionNotesInput;
  filePath: string;
  baseDir: string;
  plantumlPath?: string;
}

export interface ResolveMaterialsOptions {
  /** When `true`, read each relative markdown file under `baseDir` and append it to `details`. When `false`, keep `materials` paths untouched. */
  inlineMaterials: boolean;
  /** Root directory that all relative `materials` paths must stay within. */
  baseDir: string;
}

export interface ScannedBlockFrame {
  readonly opener: string;
  readonly branch?: string;
}

export interface ScannedSequenceMessage {
  readonly page: number;
  readonly line: number;
  readonly raw: string;
  readonly label?: string;
  /** Active branch labels (for an `else` branch, its `else ...` label replaces the `alt ...` opener). */
  readonly blocks: readonly string[];
  /** Full block path including both the opener and any active `else` branch label. */
  readonly blockPath: readonly string[];
  readonly frames: readonly ScannedBlockFrame[];
}

export interface ResolvePlantumlBindingsOptions {
  /** 1-based page number when aligning multi-page `.puml` sources (defaults to `1`). */
  page?: number;
  /** Total pages in the `.puml` render (defaults to `1`). */
  totalPages?: number;
  /** When `true`, skip throwing on unbound companion entries so a multi-page caller can aggregate across pages. */
  allowUnbound?: boolean;
}

export interface ResolvedPlantumlBindings {
  readonly diagramType: string;
  readonly bindings: readonly ExternalSvgTargetBinding[];
  readonly details: readonly HtmlObjectDetailsInput[];
  /** Visual `<g>` nodes mapped to their `data-locus-object` tag (`node:<id>`, `area:<id>`, `edge:<id>`). */
  readonly objectTags: ReadonlyMap<SvgNode, string>;
  /** Companion object keys that bound on this page. */
  readonly matchedObjectKeys: ReadonlySet<string>;
  /** Companion message/relation IDs that bound on this page. */
  readonly matchedMessageIds: ReadonlySet<string>;
  /** All named objects available on this page (for multi-page diagnostics). */
  readonly availableObjects: readonly string[];
  /** Valid `https://` links discovered inside named SVG groups, keyed by qualified name. */
  readonly discoveredLinks: ReadonlyMap<string, readonly string[]>;
}

const MAX_COMPANION_BYTES = 4 * 1024 * 1024;
const SUPPORTED_TARGET_TYPES = "Sequence, C4, Component/Deployment, Class, State, @startdot";

function fail(code: string, path: string, message: string, sourcePath?: string): DrawSourceError {
  const diagnostic: SourceDiagnostic = {
    code,
    path,
    severity: "error",
    message,
    ...(sourcePath ? { sourcePath } : {}),
  };
  return new DrawSourceError([diagnostic]);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function assertNoFunctions(value: unknown, path: string, sourcePath?: string, allowUrl = false): void {
  if (typeof value === "function" || typeof value === "symbol") {
    throw fail("COMPANION_INVALID", path, `Companion notes must be plain data; unexpected ${typeof value} at ${path}.`, sourcePath);
  }
  if (value === null || typeof value !== "object") return;
  if (allowUrl && value instanceof URL) return;
  if (Array.isArray(value)) {
    value.forEach((item, index) => assertNoFunctions(item, `${path}[${index}]`, sourcePath, false));
    return;
  }
  if (!isPlainObject(value)) {
    throw fail("COMPANION_INVALID", path, `Companion notes must contain only plain objects and arrays at ${path}.`, sourcePath);
  }
  for (const [key, entry] of Object.entries(value)) {
    assertNoFunctions(entry, `${path}/${key}`, sourcePath, path === "/notes" && key === "plantuml");
  }
}

function validateStringList(
  value: unknown,
  path: string,
  sourcePath?: string,
  { rejectNullBytes = false }: { rejectNullBytes?: boolean } = {},
): readonly string[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) {
    throw fail("COMPANION_INVALID", path, `${path} must be an array of strings.`, sourcePath);
  }
  const result: string[] = [];
  for (let i = 0; i < value.length; i += 1) {
    const item = value[i];
    if (typeof item !== "string" || item.trim().length === 0) {
      throw fail("COMPANION_INVALID", `${path}[${i}]`, `${path}[${i}] must be a non-empty string.`, sourcePath);
    }
    if (rejectNullBytes && item.includes("\0")) {
      throw fail("COMPANION_INVALID", `${path}[${i}]`, `${path}[${i}] must not contain null bytes.`, sourcePath);
    }
    result.push(item);
  }
  return result;
}

function validateObjectNote(value: unknown, path: string, sourcePath?: string): CompanionObjectNote {
  if (!isPlainObject(value)) {
    throw fail("COMPANION_INVALID", path, `${path} must be a plain object.`, sourcePath);
  }
  for (const field of ["summary", "details", "kindLabel", "statusLabel"] as const) {
    const raw = value[field];
    if (raw !== undefined && typeof raw !== "string") {
      throw fail("COMPANION_INVALID", `${path}/${field}`, `${path}/${field} must be a string.`, sourcePath);
    }
  }
  if (value.detailsFormat !== undefined && value.detailsFormat !== "commonmark-v1") {
    throw fail("COMPANION_INVALID", `${path}/detailsFormat`, `${path}/detailsFormat must be "commonmark-v1".`, sourcePath);
  }
  const materials = validateStringList(value.materials, `${path}/materials`, sourcePath, { rejectNullBytes: true });
  const sources = validateStringList(value.sources, `${path}/sources`, sourcePath);
  const breadcrumb = validateStringList(value.breadcrumb, `${path}/breadcrumb`, sourcePath);
  return {
    ...(value.summary !== undefined ? { summary: value.summary as string } : {}),
    ...(value.details !== undefined ? { details: value.details as string } : {}),
    ...(value.detailsFormat !== undefined ? { detailsFormat: "commonmark-v1" as const } : {}),
    ...(materials !== undefined ? { materials } : {}),
    ...(sources !== undefined ? { sources } : {}),
    ...(breadcrumb !== undefined ? { breadcrumb } : {}),
    ...(value.kindLabel !== undefined ? { kindLabel: value.kindLabel as string } : {}),
    ...(value.statusLabel !== undefined ? { statusLabel: value.statusLabel as string } : {}),
  };
}

function validateMessageList(
  value: unknown,
  path: string,
  seenIds: Set<string>,
  sourcePath?: string,
): readonly CompanionMessageNote[] | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) {
    throw fail("COMPANION_INVALID", path, `${path} must be an array.`, sourcePath);
  }
  const items: CompanionMessageNote[] = [];
  for (let i = 0; i < value.length; i += 1) {
    const item = value[i];
    const itemPath = `${path}[${i}]`;
    if (!isPlainObject(item)) {
      throw fail("COMPANION_INVALID", itemPath, `${itemPath} must be a plain object.`, sourcePath);
    }
    const base = validateObjectNote(item, itemPath, sourcePath);
    for (const req of ["id", "from", "to"] as const) {
      if (typeof item[req] !== "string" || item[req].trim().length === 0) {
        throw fail("COMPANION_INVALID", `${itemPath}/${req}`, `${itemPath}/${req} must be a non-empty string.`, sourcePath);
      }
    }
    const id = (item.id as string).trim();
    if (seenIds.has(id)) {
      throw fail("COMPANION_INVALID", `${itemPath}/id`, `Duplicate message/relation id "${id}".`, sourcePath);
    }
    seenIds.add(id);
    if (item.label !== undefined && typeof item.label !== "string") {
      throw fail("COMPANION_INVALID", `${itemPath}/label`, `${itemPath}/label must be a string.`, sourcePath);
    }
    let within: string | readonly string[] | undefined;
    if (item.within !== undefined) {
      if (typeof item.within === "string") {
        if (item.within.trim().length === 0) {
          throw fail("COMPANION_INVALID", `${itemPath}/within`, `${itemPath}/within must not be empty.`, sourcePath);
        }
        within = item.within;
      } else {
        const list = validateStringList(item.within, `${itemPath}/within`, sourcePath);
        if (!list || list.length === 0) {
          throw fail("COMPANION_INVALID", `${itemPath}/within`, `${itemPath}/within must be a non-empty string or string array.`, sourcePath);
        }
        within = list;
      }
    }
    if (item.occurrence !== undefined) {
      if (typeof item.occurrence !== "number" || !Number.isInteger(item.occurrence) || item.occurrence < 1) {
        throw fail("COMPANION_INVALID", `${itemPath}/occurrence`, `${itemPath}/occurrence must be an integer >= 1.`, sourcePath);
      }
    }
    items.push({
      ...base,
      id,
      from: (item.from as string).trim(),
      to: (item.to as string).trim(),
      ...(item.label !== undefined ? { label: item.label as string } : {}),
      ...(within !== undefined ? { within } : {}),
      ...(item.occurrence !== undefined ? { occurrence: item.occurrence as number } : {}),
    });
  }
  return items;
}

/** Validate an in-memory companion notes object strictly as plain data. */
export function validateCompanionNotes(value: unknown, sourcePath?: string): CompanionNotesInput {
  if (!isPlainObject(value)) {
    throw fail("COMPANION_INVALID", "/notes", "Companion notes default export must be a plain object.", sourcePath);
  }
  assertNoFunctions(value, "/notes", sourcePath, false);
  if (value.id !== undefined && (typeof value.id !== "string" || value.id.trim().length === 0)) {
    throw fail("COMPANION_INVALID", "/notes/id", "/notes/id must be a non-empty string.", sourcePath);
  }
  if (value.title !== undefined && (typeof value.title !== "string" || value.title.trim().length === 0)) {
    throw fail("COMPANION_INVALID", "/notes/title", "/notes/title must be a non-empty string.", sourcePath);
  }
  if (value.plantuml !== undefined) {
    if (value.plantuml instanceof URL) {
      if (value.plantuml.protocol !== "file:") {
        throw fail("COMPANION_INVALID", "/notes/plantuml", "/notes/plantuml URL must use the file: protocol.", sourcePath);
      }
      const decoded = decodeURIComponent(value.plantuml.pathname);
      if (decoded.includes("\0")) {
        throw fail("COMPANION_INVALID", "/notes/plantuml", "/notes/plantuml must not contain null bytes.", sourcePath);
      }
    } else if (typeof value.plantuml === "string") {
      if (value.plantuml.trim().length === 0 || value.plantuml.includes("\0")) {
        throw fail("COMPANION_INVALID", "/notes/plantuml", "/notes/plantuml must be a non-empty path without null bytes.", sourcePath);
      }
    } else {
      throw fail("COMPANION_INVALID", "/notes/plantuml", "/notes/plantuml must be a string path or file: URL.", sourcePath);
    }
  }
  let objects: Record<string, CompanionObjectNote> | undefined;
  if (value.objects !== undefined) {
    if (!isPlainObject(value.objects)) {
      throw fail("COMPANION_INVALID", "/notes/objects", "/notes/objects must be a plain object.", sourcePath);
    }
    objects = {};
    for (const [key, entry] of Object.entries(value.objects)) {
      if (key.trim().length === 0) {
        throw fail("COMPANION_INVALID", "/notes/objects", "Companion object keys must be non-empty strings.", sourcePath);
      }
      objects[key] = validateObjectNote(entry, `/notes/objects/${key}`, sourcePath);
    }
  }
  const seenIds = new Set<string>();
  const messages = validateMessageList(value.messages, "/notes/messages", seenIds, sourcePath);
  const relations = validateMessageList(value.relations, "/notes/relations", seenIds, sourcePath);
  return {
    ...(value.id !== undefined ? { id: value.id as string } : {}),
    ...(value.title !== undefined ? { title: value.title as string } : {}),
    ...(value.plantuml !== undefined ? { plantuml: value.plantuml as string | URL } : {}),
    ...(objects !== undefined ? { objects } : {}),
    ...(messages !== undefined ? { messages } : {}),
    ...(relations !== undefined ? { relations } : {}),
  };
}

function resolvePlantumlReference(plantuml: string | URL, companionDir: string, sourcePath: string): string {
  if (plantuml instanceof URL) {
    try {
      const target = fileURLToPath(plantuml);
      if (target.includes("\0")) {
        throw fail("COMPANION_INVALID", "/notes/plantuml", "/notes/plantuml must not contain null bytes.", sourcePath);
      }
      return target;
    } catch (error) {
      if (error instanceof DrawSourceError) throw error;
      throw fail("COMPANION_INVALID", "/notes/plantuml", `Invalid file URL for plantuml: ${(error as Error).message}`, sourcePath);
    }
  }
  if (plantuml.includes("\0")) {
    throw fail("COMPANION_INVALID", "/notes/plantuml", "/notes/plantuml must not contain null bytes.", sourcePath);
  }
  if (/^file:/i.test(plantuml)) {
    try {
      const target = fileURLToPath(new URL(plantuml));
      if (target.includes("\0")) {
        throw fail("COMPANION_INVALID", "/notes/plantuml", "/notes/plantuml must not contain null bytes.", sourcePath);
      }
      return target;
    } catch (error) {
      if (error instanceof DrawSourceError) throw error;
      throw fail("COMPANION_INVALID", "/notes/plantuml", `Invalid file URL for plantuml: ${(error as Error).message}`, sourcePath);
    }
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(plantuml) && !isAbsolute(plantuml)) {
    throw fail("COMPANION_INVALID", "/notes/plantuml", `Unsupported URI scheme in /notes/plantuml: ${plantuml}`, sourcePath);
  }
  return resolve(companionDir, plantuml);
}

/**
 * Load and validate a companion notes file (`.mjs`, `.js`, or `.json`) before PlantUML runs.
 * Rejects `.mjs`/`.js` with `COMPANION_JS_DISABLED` when `allowJsNotes === false`.
 */
export async function loadCompanionNotes(
  filePath: string,
  options: LoadCompanionNotesOptions = {},
): Promise<LoadedCompanionNotes> {
  const resolved = resolve(filePath);
  const ext = extname(resolved).toLowerCase();
  if (ext !== ".mjs" && ext !== ".js" && ext !== ".json") {
    throw fail("COMPANION_INVALID", "/notes", `Companion notes must be a .mjs, .js or .json file; received ${ext || "none"}.`, resolved);
  }
  if ((ext === ".mjs" || ext === ".js") && options.allowJsNotes === false) {
    throw fail(
      "COMPANION_JS_DISABLED",
      "/notes",
      `JavaScript companion notes (${basename(resolved)}) are disabled by --no-js-notes; use a .json companion file instead.`,
      resolved,
    );
  }
  let info;
  try {
    info = await stat(resolved);
  } catch (error) {
    throw fail("COMPANION_INVALID", "/notes", `Cannot read companion notes file ${resolved}: ${(error as Error).message}`, resolved);
  }
  if (!info.isFile() || info.size > MAX_COMPANION_BYTES) {
    throw fail("COMPANION_INVALID", "/notes", `Companion notes file must be a regular file of at most 4 MiB.`, resolved);
  }
  let raw: unknown;
  if (ext === ".json") {
    const text = await readFile(resolved, "utf8");
    try {
      raw = JSON.parse(text);
    } catch (error) {
      throw fail("COMPANION_INVALID", "/notes", `Invalid JSON in companion notes: ${(error as Error).message}`, resolved);
    }
  } else {
    try {
      const mod = (await import(`${pathToFileURL(resolved).href}?mtime=${info.mtimeMs}`)) as { default?: unknown };
      if (!("default" in mod) || mod.default === undefined) {
        throw fail("COMPANION_INVALID", "/notes", `Companion module ${basename(resolved)} must have a default export.`, resolved);
      }
      raw = mod.default;
    } catch (error) {
      if (error instanceof DrawSourceError) throw error;
      throw fail("COMPANION_INVALID", "/notes", `Failed to load companion module ${basename(resolved)}: ${(error as Error).message}`, resolved);
    }
  }
  const notes = validateCompanionNotes(raw, resolved);
  const companionDir = dirname(resolved);
  const baseDir = resolve(options.baseDir ?? companionDir);
  const plantumlPath = notes.plantuml !== undefined
    ? resolvePlantumlReference(notes.plantuml, companionDir, resolved)
    : undefined;
  return { notes, filePath: resolved, baseDir, ...(plantumlPath ? { plantumlPath } : {}) };
}

function isWithinRoot(root: string, target: string): boolean {
  const rel = relative(root, target);
  return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel);
}

/**
 * Resolve `materials` on one companion note.
 * When `inlineMaterials: true`, reads each relative `.md` file strictly within `baseDir`
 * (blocking path traversal and escaping symlinks with `COMPANION_MATERIAL_OUTSIDE_ROOT`,
 * and missing files with `COMPANION_MATERIAL_MISSING`) and appends `### <filename>\n\n<content>` after `details`.
 * When `inlineMaterials: false`, preserves raw `materials` paths unchanged.
 */
export async function resolveCompanionMaterials<T extends CompanionObjectNote>(
  note: T,
  options: ResolveMaterialsOptions,
): Promise<T> {
  if (!options.inlineMaterials || !note.materials?.length) {
    return note;
  }
  const lexicalRoot = resolve(options.baseDir);
  const realRoot = await realpath(lexicalRoot);
  const sections: string[] = [];
  for (const material of note.materials) {
    if (material.includes("\0") || isAbsolute(material)) {
      throw fail(
        "COMPANION_MATERIAL_OUTSIDE_ROOT",
        "/notes/materials",
        `Material path "${material}" must stay inside ${lexicalRoot}.`,
      );
    }
    const candidate = resolve(lexicalRoot, material);
    if (!isWithinRoot(lexicalRoot, candidate)) {
      throw fail(
        "COMPANION_MATERIAL_OUTSIDE_ROOT",
        "/notes/materials",
        `Material path "${material}" escapes allowed root ${lexicalRoot}.`,
      );
    }
    let realCandidate: string;
    try {
      realCandidate = await realpath(candidate);
    } catch (error) {
      if (hasErrorCode(error, "ENOENT", "ENOTDIR")) {
        throw fail(
          "COMPANION_MATERIAL_MISSING",
          "/notes/materials",
          `Material file "${material}" was not found under ${lexicalRoot}.`,
        );
      }
      throw fail(
        "COMPANION_MATERIAL_MISSING",
        "/notes/materials",
        `Cannot read material file "${material}": ${(error as Error).message}`,
      );
    }
    if (!isWithinRoot(realRoot, realCandidate)) {
      throw fail(
        "COMPANION_MATERIAL_OUTSIDE_ROOT",
        "/notes/materials",
        `Material symlink "${material}" resolves outside allowed root ${realRoot}.`,
      );
    }
    const materialExt = extname(realCandidate).toLowerCase();
    if (materialExt !== ".md" && materialExt !== ".markdown") {
      throw fail(
        "COMPANION_INVALID",
        "/notes/materials",
        `Material file "${material}" must be a Markdown file (.md or .markdown).`,
      );
    }
    const fileInfo = await stat(realCandidate);
    if (!fileInfo.isFile()) {
      throw fail("COMPANION_MATERIAL_MISSING", "/notes/materials", `Material path "${material}" is not a regular file.`);
    }
    if (fileInfo.size > MAX_COMPANION_BYTES) {
      throw fail("COMPANION_INVALID", "/notes/materials", `Material file "${material}" exceeds the 4 MiB limit.`);
    }
    const content = (await readFile(realCandidate, "utf8")).trim();
    sections.push(`### ${basename(material)}\n\n${content}`);
  }
  const existing = note.details?.trim();
  const combined = existing ? `${existing}\n\n${sections.join("\n\n")}` : sections.join("\n\n");
  return {
    ...note,
    details: combined,
    detailsFormat: note.detailsFormat ?? "commonmark-v1",
  };
}

/** Resolve `materials` across every object, message, and relation in a `CompanionNotesInput`. */
export async function resolveAllCompanionMaterials(
  notes: CompanionNotesInput,
  options: ResolveMaterialsOptions,
): Promise<CompanionNotesInput> {
  if (!options.inlineMaterials) return notes;
  let objects: Record<string, CompanionObjectNote> | undefined;
  if (notes.objects) {
    objects = {};
    for (const [key, note] of Object.entries(notes.objects)) {
      objects[key] = await resolveCompanionMaterials(note, options);
    }
  }
  const messages = notes.messages
    ? await Promise.all(notes.messages.map((item) => resolveCompanionMaterials(item, options)))
    : undefined;
  const relations = notes.relations
    ? await Promise.all(notes.relations.map((item) => resolveCompanionMaterials(item, options)))
    : undefined;
  return {
    ...notes,
    ...(objects ? { objects } : {}),
    ...(messages ? { messages } : {}),
    ...(relations ? { relations } : {}),
  };
}

// ---------------------------------------------------------------------------
// Lightweight .puml sequence block scanner (alt/else/opt/loop/par/group/critical/break/end)
// ---------------------------------------------------------------------------

const START_LINE = /^@start\w*/i;
const NEWPAGE_LINE = /^newpage\b/i;
const TEXT_BLOCK_OPEN = /^(?:(?:floating\s+)?[rh]?note\b(?!\s+")(?!.*:)|legend\b|ref\s+over\b(?!.*:)|(?:(?:left|right|center)\s+)?(?:header|footer)\s*$|title\s*$|caption\s*$)/i;
const TEXT_BLOCK_CLOSE = /^end\s*(?:[rh]?note|legend|ref|header|footer|title|caption)\b/i;
const BLOCK_OPEN_RE = /^(alt|opt|loop|par|group|critical|break)\b(.*)$/i;
const BLOCK_ELSE_RE = /^else\b(.*)$/i;
const BLOCK_END_RE = /^end\s*$/i;
const NON_MESSAGE_HEAD = /^(?:!|@|participant\b|actor\b|boundary\b|control\b|entity\b|database\b|collections\b|queue\b|box\b|end\b|title\b|header\b|footer\b|skinparam\b|hide\b|show\b|autonumber\b|activate\b|deactivate\b|destroy\b|create\b|delay\b|note\b|rnote\b|hnote\b|ref\b|legend\b|caption\b|scale\b|newpage\b|==|\.\.\.|\|\|)/i;
const RETURN_MSG_RE = /^return(?:\s+(.*))?$/i;
const SEQ_ARROW_RE = new RegExp(
  String.raw`^(?:\[|"[^"]+"|[^\s<>\-:\\/]+)?\s*(?:(?:[xo]|<<?|<\\|</)?(?:--|-)(?:\[[^\]]*\])?(?:--|-)?(?:>>?|>\\|>/|[xo])|(?:\[)?(?:--|-)(?:\[[^\]]*\])?(?:--|-)?(?:>>?|>\\|>/|[xo])|(?:[xo]|<<?|<\\|</)(?:--|-)(?:\[[^\]]*\])?(?:--|-)?(?:\])?)\s*(?:\]|"[^"]+"|[^\s<>\-:\\/]+)?(?:\s*[+\-*!]{1,2})?(?:\s*:\s*(.*))?$`,
);

function normalizeBlockHeader(keyword: string, rest: string): string {
  const cleaned = rest.trim().replace(/\s+/g, " ");
  return cleaned ? `${keyword.toLowerCase()} ${cleaned}` : keyword.toLowerCase();
}

function normalizeMatchHeader(value: string): string {
  return value.trim().replace(/\s+/g, " ").replace(/^(\w+)\s+\[([^\]]+)\]$/, "$1 $2");
}

function snapshotBlocks(stack: readonly { opener: string; branch?: string }[]): {
  blocks: string[];
  blockPath: string[];
  frames: ScannedBlockFrame[];
} {
  const blocks: string[] = [];
  const blockPath: string[] = [];
  const frames: ScannedBlockFrame[] = [];
  for (const frame of stack) {
    frames.push(frame.branch ? { opener: frame.opener, branch: frame.branch } : { opener: frame.opener });
    if (frame.branch) {
      blocks.push(frame.branch);
      blockPath.push(frame.opener, frame.branch);
    } else {
      blocks.push(frame.opener);
      blockPath.push(frame.opener);
    }
  }
  return { blocks, blockPath, frames };
}

/**
 * Scan pure `.puml` source text (ignoring comments and multi-line notes) to track
 * `alt`/`else`/`opt`/`loop`/`par`/`group`/`critical`/`break` and `end` blocks alongside
 * sequence message order. Never relies on PlantUML SVG `data-source-line`.
 */
export function scanPlantumlBlocks(pumlText: string): ScannedSequenceMessage[] {
  const messages: ScannedSequenceMessage[] = [];
  const stack: Array<{ opener: string; branch?: string }> = [];
  let inBlockComment = false;
  let inTextBlock = false;
  let page = 0;
  let started = false;

  const lines = pumlText.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i]!;
    const stripped = stripComments(rawLine, inBlockComment);
    inBlockComment = stripped.inBlock;
    const code = stripped.code.trim();
    if (!code) continue;

    if (inTextBlock) {
      if (TEXT_BLOCK_CLOSE.test(code)) inTextBlock = false;
      continue;
    }
    if (START_LINE.test(code)) {
      page += 1;
      started = true;
      stack.length = 0;
      continue;
    }
    if (NEWPAGE_LINE.test(code)) {
      page += 1;
      stack.length = 0;
      continue;
    }
    if (TEXT_BLOCK_OPEN.test(code)) {
      inTextBlock = true;
      continue;
    }

    const openMatch = BLOCK_OPEN_RE.exec(code);
    if (openMatch) {
      stack.push({ opener: normalizeBlockHeader(openMatch[1]!, openMatch[2] ?? "") });
      continue;
    }
    const elseMatch = BLOCK_ELSE_RE.exec(code);
    if (elseMatch) {
      const top = stack.at(-1);
      if (top) {
        top.branch = normalizeBlockHeader("else", elseMatch[1] ?? "");
      }
      continue;
    }
    if (BLOCK_END_RE.test(code)) {
      stack.pop();
      continue;
    }

    const returnMatch = RETURN_MSG_RE.exec(code);
    if (returnMatch) {
      const snap = snapshotBlocks(stack);
      messages.push({
        page: started ? page : 1,
        line: i + 1,
        raw: code,
        ...(returnMatch[1]?.trim() ? { label: returnMatch[1].trim() } : {}),
        ...snap,
      });
      continue;
    }

    if (NON_MESSAGE_HEAD.test(code)) continue;
    const arrowMatch = SEQ_ARROW_RE.exec(code);
    if (arrowMatch && /[<>]/.test(code)) {
      const snap = snapshotBlocks(stack);
      const label = arrowMatch[1]?.trim();
      messages.push({
        page: started ? page : 1,
        line: i + 1,
        raw: code,
        ...(label ? { label } : {}),
        ...snap,
      });
    }
  }
  return messages;
}

function matchesWithin(frames: readonly ScannedBlockFrame[], within: string | readonly string[]): boolean {
  const segments = (typeof within === "string" ? [within] : [...within]).map(normalizeMatchHeader);
  if (segments.length === 0) return true;

  // Match against ordered frames: if a frame has an active `else` branch, matching its `opener`
  // requires immediately matching its `branch` as well (so `within: "alt accepted"` does not
  // falsely match messages inside `else declined`, while `within: ["alt accepted", "else declined"]`
  // and `within: "else declined"` both match cleanly).
  function matchFrom(frameIdx: number, segIdx: number): boolean {
    if (segIdx === segments.length) return true;
    if (frameIdx === frames.length) return false;
    const frame = frames[frameIdx]!;
    const seg = segments[segIdx]!;
    const normOpener = normalizeMatchHeader(frame.opener);
    const normBranch = frame.branch ? normalizeMatchHeader(frame.branch) : undefined;

    if (normBranch !== undefined) {
      if (seg === normOpener && segIdx + 1 < segments.length && segments[segIdx + 1] === normBranch) {
        if (matchFrom(frameIdx + 1, segIdx + 2)) return true;
      }
      if (seg === normBranch) {
        if (matchFrom(frameIdx + 1, segIdx + 1)) return true;
      }
    } else if (seg === normOpener) {
      if (matchFrom(frameIdx + 1, segIdx + 1)) return true;
    }
    return matchFrom(frameIdx + 1, segIdx);
  }

  return matchFrom(0, 0);
}

// ---------------------------------------------------------------------------
// SVG geometry, label extraction & binding resolver
// ---------------------------------------------------------------------------

interface NamedVisualGroup {
  readonly qualifiedName: string;
  readonly kind: "node" | "area";
  readonly visualNodes: SvgNode[];
  readonly hitBoxes: Array<readonly [number, number, number, number]>;
  readonly discoveredLinks: Set<string>;
  label?: string;
  lifelineX?: number;
}

interface ExtractedTextItem {
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  bold: boolean;
  italic: boolean;
  text: string;
  box: readonly [number, number, number, number];
}

interface ExtractedEdge {
  readonly node: SvgNode;
  readonly kind: "message" | "link" | "edge";
  readonly from: string;
  readonly to: string;
  readonly fullLabel: string;
  readonly firstLineLabel: string;
  readonly labelLines: readonly string[];
  readonly hit: ExternalHitGeometry;
  readonly yOrder: number;
  frames: readonly ScannedBlockFrame[];
}

function parseStyleMap(node: SvgNode): Record<string, string> {
  const map: Record<string, string> = {};
  for (const part of (node.attributes.style ?? "").split(";")) {
    const colon = part.indexOf(":");
    if (colon > 0) {
      map[part.slice(0, colon).trim().toLowerCase()] = part.slice(colon + 1).trim();
    }
  }
  return map;
}

function numAttr(value: string | undefined, fallback = 0): number {
  if (!value) return fallback;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function collectTextContent(node: SvgNode): string {
  if (node.content && node.content.length > 0) {
    return node.content.map((part) => (typeof part === "string" ? part : collectTextContent(part))).join("");
  }
  if (node.children.length === 0) return node.text;
  return node.text + node.children.map(collectTextContent).join("");
}

function nodeTransform(node: SvgNode, parent: Matrix): Matrix {
  const raw = node.attributes.transform;
  if (!raw) return parent;
  const parsed = parseTransform(raw);
  return parsed ? multiply(parent, parsed) : parent;
}

function boxToTuple(box: Box): readonly [number, number, number, number] {
  return [
    Math.round(box.x * 100) / 100,
    Math.round(box.y * 100) / 100,
    Math.round(box.width * 100) / 100,
    Math.round(box.height * 100) / 100,
  ];
}

function transformRect(x: number, y: number, w: number, h: number, matrix: Matrix): Box {
  const corners: Point[] = [
    apply(matrix, [x, y]),
    apply(matrix, [x + w, y]),
    apply(matrix, [x + w, y + h]),
    apply(matrix, [x, y + h]),
  ];
  return boundsOf(corners);
}

function parsePoints(pointsStr: string): Point[] {
  const nums = pointsStr.trim().split(/[\s,]+/).filter(Boolean).map(Number);
  const pts: Point[] = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const x = nums[i]!, y = nums[i + 1]!;
    if (Number.isFinite(x) && Number.isFinite(y)) pts.push([x, y]);
  }
  return pts;
}

function extractTextItem(node: SvgNode, matrix: Matrix): ExtractedTextItem | undefined {
  const rawText = collectTextContent(node).replace(/\u00a0/g, " ");
  if (rawText.length === 0) return undefined;
  const style = parseStyleMap(node);
  const scale = Math.sqrt(Math.abs(matrix[0] * matrix[3] - matrix[1] * matrix[2])) || 1;
  const fontSize = numAttr(style["font-size"] ?? node.attributes["font-size"], 14) * scale;
  const rawX = numAttr(node.attributes.x, 0);
  const rawY = numAttr(node.attributes.y, 0);
  const [x, y] = apply(matrix, [rawX, rawY]);
  const textLengthAttr = node.attributes.textLength;
  const width = textLengthAttr
    ? numAttr(textLengthAttr) * scale
    : Math.max(fontSize * 0.4, rawText.length * fontSize * 0.56);
  const anchor = style["text-anchor"] ?? node.attributes["text-anchor"] ?? "start";
  const left = anchor === "middle" ? x - width / 2 : anchor === "end" ? x - width : x;
  const top = y - fontSize * 0.85;
  const height = Math.max(fontSize * 1.15, 4);
  const weight = style["font-weight"] ?? node.attributes["font-weight"] ?? "";
  const bold = weight === "bold" || Number.parseInt(weight, 10) >= 600;
  const fontStyle = style["font-style"] ?? node.attributes["font-style"] ?? "";
  const italic = fontStyle === "italic" || fontStyle === "oblique";
  return {
    x: left,
    y,
    width,
    height,
    fontSize,
    bold,
    italic,
    text: rawText,
    box: boxToTuple({ x: left, y: top, width: Math.max(width, 1), height }),
  };
}

function computeGroupBox(node: SvgNode, matrix: Matrix): Box | undefined {
  const boxes: Box[] = [];
  const walk = (el: SvgNode, m: Matrix): void => {
    const a = el.attributes;
    const style = parseStyleMap(el);
    if (a.display === "none" || style.display === "none" || a.visibility === "hidden") return;
    if (el.name === "rect") {
      const fillOpacity = numAttr(style["fill-opacity"] ?? a["fill-opacity"], 1);
      const stroke = style.stroke ?? a.stroke ?? "none";
      if (fillOpacity <= 0.0001 && (stroke === "none" || stroke === "transparent")) return;
      const w = numAttr(a.width), h = numAttr(a.height);
      if (w > 0 && h > 0) boxes.push(transformRect(numAttr(a.x), numAttr(a.y), w, h, m));
    } else if (el.name === "image") {
      const w = numAttr(a.width), h = numAttr(a.height);
      if (w > 0 && h > 0) boxes.push(transformRect(numAttr(a.x), numAttr(a.y), w, h, m));
    } else if (el.name === "ellipse" || el.name === "circle") {
      const rx = el.name === "circle" ? numAttr(a.r) : numAttr(a.rx);
      const ry = el.name === "circle" ? numAttr(a.r) : numAttr(a.ry);
      const cx = numAttr(a.cx), cy = numAttr(a.cy);
      if (rx > 0 && ry > 0) boxes.push(transformRect(cx - rx, cy - ry, 2 * rx, 2 * ry, m));
    } else if (el.name === "polygon" || el.name === "polyline") {
      const pts = parsePoints(a.points ?? "").map((pt) => apply(m, pt));
      if (pts.length >= 2) boxes.push(boundsOf(pts));
    } else if (el.name === "line") {
      const p1 = apply(m, [numAttr(a.x1), numAttr(a.y1)]);
      const p2 = apply(m, [numAttr(a.x2), numAttr(a.y2)]);
      boxes.push(boundsOf([p1, p2]));
    } else if (el.name === "path" && a.d) {
      const subpaths = parsePathData(a.d);
      if (subpaths) {
        const pts = subpaths.flatMap((sp) => sp.points.map((pt) => apply(m, pt)));
        if (pts.length >= 2) boxes.push(boundsOf(pts));
      }
    } else if (el.name === "text") {
      const item = extractTextItem(el, m);
      if (item && item.text.trim()) {
        boxes.push({ x: item.box[0], y: item.box[1], width: item.box[2], height: item.box[3] });
      }
    } else {
      for (const child of el.children) {
        walk(child, nodeTransform(child, m));
      }
    }
  };
  for (const child of node.children) {
    walk(child, nodeTransform(child, matrix));
  }
  if (boxes.length === 0) return undefined;
  return unionBox(boxes);
}

function collectValidHttpsLinks(node: SvgNode, out: Set<string>): void {
  if (node.name === "a") {
    const href = (node.attributes.href ?? node.attributes["xlink:href"] ?? "").trim();
    if (href) {
      try {
        const parsed = new URL(href);
        if (parsed.protocol === "https:") {
          out.add(parsed.href);
        }
      } catch {
        // Ignore invalid URLs.
      }
    }
  }
  for (const child of node.children) {
    collectValidHttpsLinks(child, out);
  }
}

function extractGroupTextItems(node: SvgNode, matrix: Matrix): ExtractedTextItem[] {
  const items: ExtractedTextItem[] = [];
  const walk = (el: SvgNode, m: Matrix): void => {
    if (el.name === "text") {
      const item = extractTextItem(el, m);
      if (item) items.push(item);
      return;
    }
    for (const child of el.children) {
      walk(child, nodeTransform(child, m));
    }
  };
  for (const child of node.children) {
    walk(child, nodeTransform(child, matrix));
  }
  return items;
}

function groupTextsIntoLines(
  items: readonly ExtractedTextItem[],
  { stripAutonumber = false }: { stripAutonumber?: boolean } = {},
): { lines: string[]; lineMetas: Array<{ text: string; bold: boolean; italic: boolean; fontSize: number }> } {
  if (items.length === 0) return { lines: [], lineMetas: [] };
  const sorted = [...items].sort((a, b) => (Math.abs(a.y - b.y) <= 2.5 ? a.x - b.x : a.y - b.y));
  const yGroups: ExtractedTextItem[][] = [];
  for (const item of sorted) {
    const lastGroup = yGroups.at(-1);
    if (lastGroup && Math.abs(lastGroup[0]!.y - item.y) <= 2.5) {
      lastGroup.push(item);
    } else {
      yGroups.push([item]);
    }
  }
  const lines: string[] = [];
  const lineMetas: Array<{ text: string; bold: boolean; italic: boolean; fontSize: number }> = [];
  for (let gi = 0; gi < yGroups.length; gi += 1) {
    const group = yGroups[gi]!.sort((a, b) => a.x - b.x);
    let active = group;
    if (stripAutonumber && gi === 0 && active.length >= 2) {
      const first = active[0]!;
      if (first.bold && /^\d+(?:\.\d+)*\.?$/.test(first.text.trim())) {
        active = active.slice(1);
      }
    }
    let joined = "";
    let prevEnd = -Infinity;
    for (const piece of active) {
      if (joined.length > 0) {
        const gap = piece.x - prevEnd;
        const needsSpace = gap > piece.fontSize * 0.15 && !/\s$/.test(joined) && !/^\s/.test(piece.text);
        if (needsSpace) joined += " ";
      }
      joined += piece.text;
      prevEnd = piece.x + piece.width;
    }
    const normalized = joined.replace(/\s+/g, " ").trim();
    if (normalized) {
      lines.push(normalized);
      lineMetas.push({
        text: normalized,
        bold: active.some((t) => t.bold),
        italic: active.every((t) => t.italic),
        fontSize: Math.max(...active.map((t) => t.fontSize)),
      });
    }
  }
  return { lines, lineMetas };
}

function pickDisplayTitle(node: SvgNode, matrix: Matrix, fallback: string): string {
  const items = extractGroupTextItems(node, matrix);
  const { lineMetas } = groupTextsIntoLines(items);
  if (lineMetas.length === 0) return fallback;
  const nonStereotype = lineMetas.filter((m) => !/^«.*»$/.test(m.text) && !/^<<.*>>$/.test(m.text));
  const candidates = nonStereotype.length > 0 ? nonStereotype : lineMetas;
  const preferred = candidates.find((m) => m.bold) ?? candidates[0];
  return preferred?.text ?? fallback;
}

function isIdentityMatrix(m: Matrix): boolean {
  return (
    Math.abs(m[0] - 1) < 1e-9 &&
    Math.abs(m[1]) < 1e-9 &&
    Math.abs(m[2]) < 1e-9 &&
    Math.abs(m[3] - 1) < 1e-9 &&
    Math.abs(m[4]) < 1e-9 &&
    Math.abs(m[5]) < 1e-9
  );
}

function fmtNum(n: number): string {
  return String(Math.round(n * 100) / 100);
}

function transformPathToD(d: string, matrix: Matrix): string {
  if (isIdentityMatrix(matrix)) return d.trim();
  const subpaths = parsePathData(d);
  if (!subpaths || subpaths.length === 0) return d.trim();
  const parts: string[] = [];
  for (const sp of subpaths) {
    if (sp.points.length < 2) continue;
    const pts = sp.points.map((pt) => apply(matrix, pt));
    const head = pts[0]!;
    const segs = [`M ${fmtNum(head[0])} ${fmtNum(head[1])}`];
    for (let i = 1; i < pts.length; i += 1) {
      segs.push(`L ${fmtNum(pts[i]![0])} ${fmtNum(pts[i]![1])}`);
    }
    if (sp.closed) segs.push("Z");
    parts.push(segs.join(" "));
  }
  return parts.join(" ");
}

function buildEdgeHitGeometry(
  edgeNode: SvgNode,
  matrix: Matrix,
  textItems: readonly ExtractedTextItem[],
): { hit: ExternalHitGeometry; yOrder: number; arrowTip?: Point; lineEndpoints?: readonly [Point, Point]; lineCount: number } {
  const pathSegments: string[] = [];
  const rawLines: Array<{ p1: Point; p2: Point; axisAligned: boolean; length: number }> = [];
  const polygonTips: Point[] = [];
  const ySamples: number[] = [];

  const walk = (el: SvgNode, m: Matrix): void => {
    const a = el.attributes;
    if (el.name === "path" && a.d) {
      const transformed = transformPathToD(a.d, m);
      if (transformed) pathSegments.push(transformed);
      const subpaths = parsePathData(a.d);
      if (subpaths) {
        for (const sp of subpaths) {
          for (const pt of sp.points) ySamples.push(apply(m, pt)[1]);
        }
      }
    } else if (el.name === "line") {
      const p1 = apply(m, [numAttr(a.x1), numAttr(a.y1)]);
      const p2 = apply(m, [numAttr(a.x2), numAttr(a.y2)]);
      const dx = Math.abs(p2[0] - p1[0]);
      const dy = Math.abs(p2[1] - p1[1]);
      rawLines.push({ p1, p2, axisAligned: dx < 0.5 || dy < 0.5, length: Math.hypot(dx, dy) });
    } else if (el.name === "polyline") {
      const pts = parsePoints(a.points ?? "").map((pt) => apply(m, pt));
      if (pts.length >= 2) {
        const segs = [`M ${fmtNum(pts[0]![0])} ${fmtNum(pts[0]![1])}`];
        for (let i = 1; i < pts.length; i += 1) {
          segs.push(`L ${fmtNum(pts[i]![0])} ${fmtNum(pts[i]![1])}`);
          ySamples.push(pts[i]![1]);
        }
        ySamples.push(pts[0]![1]);
        pathSegments.push(segs.join(" "));
      }
    } else if (el.name === "polygon") {
      const pts = parsePoints(a.points ?? "").map((pt) => apply(m, pt));
      if (pts.length >= 3) {
        // PlantUML puts the tip of the arrowhead polygon at index 0 (links) or index 1 (sequence).
        const xs = pts.map((p) => p[0]);
        const ys = pts.map((p) => p[1]);
        polygonTips.push([(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]);
      }
    } else {
      for (const child of el.children) {
        walk(child, nodeTransform(child, m));
      }
    }
  };

  for (const child of edgeNode.children) {
    walk(child, nodeTransform(child, matrix));
  }

  // Filter out short diagonal arrowhead/cross lines when axis-aligned message shaft lines exist.
  const axisLines = rawLines.filter((l) => l.axisAligned);
  const chosenLines = axisLines.length > 0 ? axisLines : rawLines;
  for (const line of chosenLines) {
    pathSegments.push(`M ${fmtNum(line.p1[0])} ${fmtNum(line.p1[1])} L ${fmtNum(line.p2[0])} ${fmtNum(line.p2[1])}`);
    ySamples.push(line.p1[1], line.p2[1]);
  }

  const labelBoxes = textItems
    .filter((item) => item.text.trim().length > 0)
    .map((item) => item.box);

  const yOrder = ySamples.length > 0
    ? (Math.min(...ySamples) + Math.max(...ySamples)) / 2
    : textItems.length > 0
      ? textItems[0]!.y
      : 0;

  let arrowTip = polygonTips[0];
  if (!arrowTip && rawLines.length > chosenLines.length) {
    // Open arrowhead (e.g. async ->>) uses two short diagonal lines meeting at the tip.
    const diag = rawLines.filter((l) => !l.axisAligned);
    if (diag.length >= 1) arrowTip = diag[0]!.p1;
  }

  const lineEndpoints: readonly [Point, Point] | undefined =
    chosenLines.length === 1 ? [chosenLines[0]!.p1, chosenLines[0]!.p2] : undefined;

  if (pathSegments.length > 0) {
    return {
      hit: {
        kind: "path",
        d: pathSegments.join(" "),
        ...(labelBoxes.length > 0 ? { labelBoxes } : {}),
      },
      yOrder,
      ...(arrowTip ? { arrowTip } : {}),
      ...(lineEndpoints ? { lineEndpoints } : {}),
      lineCount: chosenLines.length,
    };
  }

  const fallbackBox = computeGroupBox(edgeNode, matrix);
  const boxes = fallbackBox && fallbackBox.width > 0 && fallbackBox.height > 0
    ? [boxToTuple(fallbackBox)]
    : labelBoxes;
  return {
    hit: { kind: "boxes", boxes },
    yOrder,
    ...(arrowTip ? { arrowTip } : {}),
    ...(lineEndpoints ? { lineEndpoints } : {}),
    lineCount: chosenLines.length,
  };
}

function getCanvasSize(root: SvgNode): { width: number; height: number } {
  const vb = (root.attributes.viewBox ?? "").trim().split(/[\s,]+/).map(Number);
  if (vb.length === 4 && vb.every(Number.isFinite) && vb[2]! > 0 && vb[3]! > 0) {
    return { width: vb[2]!, height: vb[3]! };
  }
  return { width: numAttr(root.attributes.width, 0), height: numAttr(root.attributes.height, 0) };
}

function resolveNameMatches(available: readonly string[], query: string): string[] {
  const exact = available.filter((name) => name === query);
  if (exact.length > 0) return exact;
  return available.filter((name) => name.endsWith(`.${query}`));
}

function boxCenter(box: readonly [number, number, number, number]): Point {
  return [box[0] + box[2] / 2, box[1] + box[3] / 2];
}

function dist(a: Point, b: Point): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function extractVisualModel(svgNode: SvgNode): {
  diagramType: string;
  objectsByName: Map<string, NamedVisualGroup>;
  uidToName: Map<string, string>;
  edges: ExtractedEdge[];
} {
  const isGraphviz = svgNode.children.some((child) => child.name === "g" && child.attributes.class === "graph");
  const diagramType = svgNode.attributes["data-diagram-type"] ?? (isGraphviz ? "GRAPHVIZ" : "UNKNOWN");
  const canvas = getCanvasSize(svgNode);

  const objectsByName = new Map<string, NamedVisualGroup>();
  const uidToName = new Map<string, string>();
  const rawEdges: Array<{ node: SvgNode; matrix: Matrix; kind: "message" | "link" | "edge" }> = [];

  const getOrCreateObject = (qualifiedName: string, kind: "node" | "area"): NamedVisualGroup => {
    let entry = objectsByName.get(qualifiedName);
    if (!entry) {
      entry = {
        qualifiedName,
        kind,
        visualNodes: [],
        hitBoxes: [],
        discoveredLinks: new Set(),
      };
      objectsByName.set(qualifiedName, entry);
    }
    return entry;
  };

  const walk = (node: SvgNode, matrix: Matrix): void => {
    const m = nodeTransform(node, matrix);
    if (node.name === "g") {
      const a = node.attributes;
      const classes = (a.class ?? "").split(/\s+/).filter(Boolean);

      // Edges are collected in a second pass after all objects/UIDs are indexed.
      if (classes.includes("message") && a["data-entity-1"] !== undefined && a["data-entity-2"] !== undefined) {
        rawEdges.push({ node, matrix: m, kind: "message" });
        return;
      }
      if (classes.includes("link") && a["data-entity-1"] !== undefined && a["data-entity-2"] !== undefined) {
        rawEdges.push({ node, matrix: m, kind: "link" });
        return;
      }
      if (isGraphviz && classes.includes("edge")) {
        rawEdges.push({ node, matrix: m, kind: "edge" });
        return;
      }

      // PlantUML sequence participants (participant-head, participant-tail, participant-lifeline).
      const isParticipantPart = classes.some(
        (cls) => cls === "participant" || cls === "participant-head" || cls === "participant-tail" || cls === "participant-lifeline",
      );
      if (isParticipantPart && (a["data-qualified-name"] || a["data-entity-uid"])) {
        const qualifiedName = a["data-qualified-name"] ?? a["data-entity-uid"]!;
        const entry = getOrCreateObject(qualifiedName, "node");
        entry.visualNodes.push(node);
        collectValidHttpsLinks(node, entry.discoveredLinks);
        const uid = a["data-entity-uid"];
        if (uid) {
          uidToName.set(uid, qualifiedName);
          uidToName.set(`${uid}-head`, qualifiedName);
          uidToName.set(`${uid}-tail`, qualifiedName);
          uidToName.set(`${uid}-lifeline`, qualifiedName);
        }
        if (a.id) uidToName.set(a.id, qualifiedName);

        const isLifeline = classes.includes("participant-lifeline");
        if (isLifeline) {
          const line = findFirstChild(node, "line");
          if (line) {
            const [lx] = apply(m, [numAttr(line.attributes.x1), numAttr(line.attributes.y1)]);
            entry.lifelineX = lx;
          }
        } else {
          const box = computeGroupBox(node, m);
          if (box && box.width > 0 && box.height > 0) {
            entry.hitBoxes.push(boxToTuple(box));
            if (entry.lifelineX === undefined) {
              entry.lifelineX = box.x + box.width / 2;
            }
          }
          if (!entry.label || classes.includes("participant-head")) {
            entry.label = pickDisplayTitle(node, m, qualifiedName);
          }
        }
        return;
      }

      // PlantUML entities, clusters, start/end entities.
      if (a["data-qualified-name"] !== undefined) {
        const qualifiedName = a["data-qualified-name"];
        const kind: "node" | "area" = classes.includes("cluster") ? "area" : "node";
        const entry = getOrCreateObject(qualifiedName, kind);
        entry.visualNodes.push(node);
        collectValidHttpsLinks(node, entry.discoveredLinks);
        if (a.id) uidToName.set(a.id, qualifiedName);
        if (a["data-entity-uid"]) uidToName.set(a["data-entity-uid"], qualifiedName);
        const box = computeGroupBox(node, m);
        if (box && box.width > 0 && box.height > 0) {
          entry.hitBoxes.push(boxToTuple(box));
        }
        if (!entry.label) {
          entry.label = pickDisplayTitle(node, m, qualifiedName);
        }
        // Clusters may contain nested elements in some PlantUML modes, so still descend.
        if (kind === "area") {
          for (const child of node.children) walk(child, m);
        }
        return;
      }

      // Graphviz @startdot nodes and clusters.
      if (isGraphviz && (classes.includes("node") || classes.includes("cluster"))) {
        const title = node.children.find((child) => child.name === "title")?.text.trim();
        if (title) {
          const kind: "node" | "area" = classes.includes("cluster") ? "area" : "node";
          const entry = getOrCreateObject(title, kind);
          entry.visualNodes.push(node);
          collectValidHttpsLinks(node, entry.discoveredLinks);
          uidToName.set(title, title);
          if (a.id) uidToName.set(a.id, title);
          const box = computeGroupBox(node, m);
          if (box && box.width > 0 && box.height > 0) {
            entry.hitBoxes.push(boxToTuple(box));
          }
          if (!entry.label) {
            entry.label = pickDisplayTitle(node, m, title);
          }
          if (kind === "area") {
            for (const child of node.children) walk(child, m);
          }
          return;
        }
      }
    }

    for (const child of node.children) {
      walk(child, m);
    }
  };

  walk(svgNode, IDENTITY);

  // Second pass: resolve edges with full uidToName & geometry context.
  const edges: ExtractedEdge[] = [];
  for (const { node, matrix, kind } of rawEdges) {
    const a = node.attributes;
    const textItems = extractGroupTextItems(node, matrix);
    const { lines } = groupTextsIntoLines(textItems, { stripAutonumber: kind === "message" });
    const fullLabel = lines.join("\n");
    const firstLineLabel = lines[0] ?? "";
    const geom = buildEdgeHitGeometry(node, matrix, textItems);

    let from = "";
    let to = "";

    if (kind === "message") {
      const d1 = a["data-entity-1"]!;
      const d2 = a["data-entity-2"]!;
      const e1 = uidToName.get(d1) ?? d1;
      const e2 = uidToName.get(d2) ?? d2;
      from = e1;
      to = e2;

      // Detect boundary arrows (`[-> web`, `web ->]`, `[<- web`, `web <-]`) where PlantUML
      // emits identical `data-entity-1` and `data-entity-2` with a single horizontal line to a canvas edge.
      if (d1 === d2 && geom.lineCount === 1 && geom.lineEndpoints) {
        const [p1, p2] = geom.lineEndpoints;
        const minX = Math.min(p1[0], p2[0]);
        const maxX = Math.max(p1[0], p2[0]);
        const participant = objectsByName.get(e1);
        const lifelineX = participant?.lifelineX;
        if (lifelineX !== undefined) {
          const tipX = geom.arrowTip ? geom.arrowTip[0] : maxX;
          if (minX <= 8 && lifelineX > 20 && Math.abs(maxX - lifelineX) <= 15) {
            // Left boundary `[`
            if (Math.abs(tipX - lifelineX) <= Math.abs(tipX - minX)) {
              from = "[";
              to = e1;
            } else {
              from = e1;
              to = "[";
            }
          } else if (canvas.width > 0 && maxX >= canvas.width - 20 && canvas.width - lifelineX > 20 && Math.abs(minX - lifelineX) <= 15) {
            // Right boundary `]`
            if (Math.abs(tipX - maxX) <= Math.abs(tipX - lifelineX)) {
              from = e1;
              to = "]";
            } else {
              from = "]";
              to = e1;
            }
          }
        }
      }
    } else if (kind === "link") {
      const d1 = a["data-entity-1"]!;
      const d2 = a["data-entity-2"]!;
      const e1 = uidToName.get(d1) ?? d1;
      const e2 = uidToName.get(d2) ?? d2;
      const linkType = (a["data-link-type"] ?? "").toLowerCase();
      const pathChild = node.children.find((c) => c.name === "path");
      const pathId = pathChild?.attributes.id ?? "";
      let reverse = false;
      if (linkType !== "composition" && linkType !== "aggregation") {
        if (pathId.includes("-backto-")) {
          reverse = true;
        } else if (!pathId.includes("-to-") && geom.arrowTip) {
          const b1 = objectsByName.get(e1)?.hitBoxes[0];
          const b2 = objectsByName.get(e2)?.hitBoxes[0];
          if (b1 && b2 && dist(geom.arrowTip, boxCenter(b1)) < dist(geom.arrowTip, boxCenter(b2))) {
            reverse = true;
          }
        }
      }
      from = reverse ? e2 : e1;
      to = reverse ? e1 : e2;
    } else {
      // Graphviz edge
      const title = node.children.find((child) => child.name === "title")?.text.trim() ?? "";
      const match = /^(.*?)(?:->|--)(.*)$/.exec(title);
      if (match) {
        const cleanEnd = (raw: string): string => {
          const trimmed = raw.trim();
          if (uidToName.has(trimmed)) return uidToName.get(trimmed)!;
          const bare = trimmed.split(":")[0]!;
          return uidToName.get(bare) ?? trimmed;
        };
        from = cleanEnd(match[1]!);
        to = cleanEnd(match[2]!);
      }
    }

    edges.push({
      node,
      kind,
      from,
      to,
      fullLabel,
      firstLineLabel,
      labelLines: lines,
      hit: geom.hit,
      yOrder: geom.yOrder,
      frames: [],
    });
  }

  return { diagramType, objectsByName, uidToName, edges };
}

function findFirstChild(node: SvgNode, tagName: string): SvgNode | undefined {
  for (const child of node.children) {
    if (child.name === tagName) return child;
    const nested = findFirstChild(child, tagName);
    if (nested) return nested;
  }
  return undefined;
}

function alignSequenceBlocks(edges: readonly ExtractedEdge[], pumlText: string, page: number, totalPages: number): void {
  const seqEdges = edges.filter((e) => e.kind === "message").sort((a, b) => a.yOrder - b.yOrder);
  if (seqEdges.length === 0 || !pumlText.trim()) return;
  const scannedAll = scanPlantumlBlocks(pumlText);
  const scanned = totalPages > 1 ? scannedAll.filter((m) => m.page === page) : scannedAll;
  if (scanned.length === 0) return;

  if (seqEdges.length === scanned.length) {
    for (let i = 0; i < seqEdges.length; i += 1) {
      seqEdges[i]!.frames = scanned[i]!.frames;
    }
    return;
  }

  // Fallback greedy alignment when counts differ (e.g. preprocessor-generated messages).
  let cursor = 0;
  for (const edge of seqEdges) {
    let matchedIdx = -1;
    for (let j = cursor; j < scanned.length; j += 1) {
      const candidate = scanned[j]!;
      if (candidate.label && (candidate.label === edge.firstLineLabel || candidate.label === edge.fullLabel)) {
        matchedIdx = j;
        break;
      }
    }
    if (matchedIdx >= 0) {
      edge.frames = scanned[matchedIdx]!.frames;
      cursor = matchedIdx + 1;
    } else if (cursor < scanned.length) {
      edge.frames = scanned[cursor]!.frames;
      cursor += 1;
    }
  }
}

function mergeSources(existing: readonly string[] | undefined, discovered: Iterable<string>): string[] | undefined {
  const list: string[] = [];
  const seen = new Set<string>();
  for (const item of existing ?? []) {
    if (!seen.has(item)) {
      seen.add(item);
      list.push(item);
    }
  }
  for (const link of discovered) {
    if (!seen.has(link)) {
      seen.add(link);
      list.push(link);
    }
  }
  return list.length > 0 ? list : undefined;
}

function matchesEndpoint(actual: string, query: string, available: readonly string[]): boolean {
  if (query === "[" || query === "]") return actual === query;
  if (actual === query) return true;
  if (actual.endsWith(`.${query}`)) {
    // Only allow suffix match when it uniquely identifies the target in this diagram.
    const candidates = resolveNameMatches(available, query);
    return candidates.length === 1 && candidates[0] === actual;
  }
  return false;
}

function matchesEdgeLabel(edge: ExtractedEdge, expected: string, diagramType: string): boolean {
  const norm = expected.replace(/\r\n/g, "\n").trim();
  if (edge.fullLabel === norm || edge.firstLineLabel === norm) return true;
  if (diagramType === "CLASS" && edge.labelLines.includes(norm)) return true;
  return false;
}

/**
 * Resolve companion notes (`objects`, `messages`, `relations`) against a parsed PlantUML/Graphviz SVG
 * and its `.puml` source text, producing `ExternalSvgTargetBinding[]`, `HtmlObjectDetailsInput[]`,
 * and visual `<g>` tags (`data-locus-object`) for `compileSvgHtmlArtifact`.
 */
export function resolvePlantumlBindings(
  svgNode: SvgNode,
  pumlText: string,
  companion: CompanionNotesInput,
  options: ResolvePlantumlBindingsOptions = {},
): ResolvedPlantumlBindings {
  const page = options.page ?? 1;
  const totalPages = options.totalPages ?? 1;
  const allowUnbound = options.allowUnbound ?? false;

  const { diagramType, objectsByName, edges } = extractVisualModel(svgNode);
  const objectEntries = Object.entries(companion.objects ?? {});
  const allMessages: CompanionMessageNote[] = [
    ...(companion.messages ?? []),
    ...(companion.relations ?? []),
  ];

  // Validate duplicate message/relation IDs even when called directly with an in-memory object.
  const seenMsgIds = new Set<string>();
  for (const msg of allMessages) {
    if (seenMsgIds.has(msg.id)) {
      throw fail("COMPANION_INVALID", "/notes", `Duplicate message/relation id "${msg.id}".`);
    }
    seenMsgIds.add(msg.id);
  }

  if (diagramType === "ACTIVITY" && (objectEntries.length > 0 || allMessages.length > 0)) {
    throw fail(
      "PUML_ACTIVITY_TARGETS_UNSUPPORTED",
      "/notes",
      `PlantUML ACTIVITY diagrams do not emit stable semantic object/edge IDs for clickable notes. Supported diagram types: ${SUPPORTED_TARGET_TYPES}.`,
    );
  }

  alignSequenceBlocks(edges, pumlText, page, totalPages);

  const availableObjects = [...objectsByName.keys()];
  const bindings: ExternalSvgTargetBinding[] = [];
  const details: HtmlObjectDetailsInput[] = [];
  const objectTags = new Map<SvgNode, string>();
  const matchedObjectKeys = new Set<string>();
  const matchedMessageIds = new Set<string>();
  const qualifiedToBoundId = new Map<string, { kind: "node" | "area"; id: string }>();

  // 1. Resolve companion.objects
  for (const [aliasKey, note] of objectEntries) {
    const matches = resolveNameMatches(availableObjects, aliasKey);
    if (matches.length >= 2) {
      throw fail(
        "PUML_AMBIGUOUS_OBJECT_ALIAS",
        `/notes/objects/${aliasKey}`,
        `Object alias "${aliasKey}" matches ${matches.length} objects (${matches.join(", ")}); use the full qualified name.`,
      );
    }
    if (matches.length === 0) {
      if (allowUnbound) continue;
      throw fail(
        "PUML_UNBOUND_OBJECT",
        `/notes/objects/${aliasKey}`,
        `Object "${aliasKey}" was not found in the diagram. Available named objects: ${availableObjects.join(", ") || "none"}.`,
      );
    }
    const qualifiedName = matches[0]!;
    if (qualifiedToBoundId.has(qualifiedName)) {
      throw fail(
        "COMPANION_INVALID",
        `/notes/objects/${aliasKey}`,
        `Object "${qualifiedName}" is already bound under "${qualifiedToBoundId.get(qualifiedName)!.id}".`,
      );
    }
    const visual = objectsByName.get(qualifiedName)!;
    const target = { kind: visual.kind, id: aliasKey } as const;
    const objectKey = `${target.kind}:${target.id}`;
    matchedObjectKeys.add(aliasKey);
    qualifiedToBoundId.set(qualifiedName, target);

    for (const g of visual.visualNodes) {
      objectTags.set(g, objectKey);
    }

    const sources = mergeSources(note.sources, visual.discoveredLinks);
    bindings.push({
      target,
      title: visual.label ?? aliasKey,
      hit: { kind: "boxes", boxes: visual.hitBoxes },
      ...(note.breadcrumb ? { breadcrumb: note.breadcrumb } : {}),
      ...(note.kindLabel ? { kindLabel: note.kindLabel } : {}),
      ...(note.statusLabel ? { statusLabel: note.statusLabel } : {}),
    });

    details.push({
      target,
      ...(note.summary !== undefined ? { summary: note.summary } : {}),
      ...(note.details !== undefined
        ? { details: note.details, detailsFormat: note.detailsFormat ?? "commonmark-v1" }
        : {}),
      ...(sources ? { sources } : {}),
      ...(note.breadcrumb ? { breadcrumb: note.breadcrumb } : {}),
      ...(note.kindLabel ? { kindLabel: note.kindLabel } : {}),
      ...(note.statusLabel ? { statusLabel: note.statusLabel } : {}),
    });
  }

  // Attach parentId for bound nodes whose dotted prefix matches a bound cluster area.
  for (let i = 0; i < bindings.length; i += 1) {
    const binding = bindings[i]!;
    if (binding.target.kind === "edge") continue;
    const matches = resolveNameMatches(availableObjects, binding.target.id);
    const qualified = matches[0];
    if (!qualified || !qualified.includes(".")) continue;
    const prefix = qualified.slice(0, qualified.lastIndexOf("."));
    const parentBound = qualifiedToBoundId.get(prefix);
    if (parentBound && parentBound.id !== binding.target.id) {
      bindings[i] = { ...binding, parentId: `${parentBound.kind}:${parentBound.id}` };
    }
  }

  // 2. Resolve companion.messages + companion.relations
  for (const msg of allMessages) {
    // Check for ambiguous endpoint aliases early
    for (const [endName, query] of [["from", msg.from], ["to", msg.to]] as const) {
      if (query !== "[" && query !== "]") {
        const endMatches = resolveNameMatches(availableObjects, query);
        if (endMatches.length >= 2) {
          throw fail(
            "PUML_AMBIGUOUS_OBJECT_ALIAS",
            `/notes/messages/${msg.id}/${endName}`,
            `Endpoint "${query}" on "${msg.id}" matches ${endMatches.length} objects (${endMatches.join(", ")}); use the full qualified name.`,
          );
        }
      }
    }

    let candidates = edges.filter(
      (edge) => matchesEndpoint(edge.from, msg.from, availableObjects) && matchesEndpoint(edge.to, msg.to, availableObjects),
    );
    if (msg.label !== undefined) {
      candidates = candidates.filter((edge) => matchesEdgeLabel(edge, msg.label!, diagramType));
    }
    if (msg.within !== undefined) {
      candidates = candidates.filter((edge) => matchesWithin(edge.frames, msg.within!));
    }

    let selected: ExtractedEdge | undefined;
    if (msg.occurrence !== undefined) {
      selected = candidates[msg.occurrence - 1];
      if (!selected) {
        if (allowUnbound) continue;
        throw fail(
          "PUML_UNBOUND_MESSAGE",
          `/notes/messages/${msg.id}`,
          `Message/relation "${msg.id}" (${msg.from} -> ${msg.to}${msg.label ? `: ${msg.label}` : ""}) occurrence ${msg.occurrence} was not found (${candidates.length} match(es)).`,
        );
      }
    } else if (candidates.length > 1) {
      throw fail(
        "PUML_AMBIGUOUS_MESSAGE",
        `/notes/messages/${msg.id}`,
        `Message/relation "${msg.id}" (${msg.from} -> ${msg.to}${msg.label ? `: ${msg.label}` : ""}) matched ${candidates.length} edges; disambiguate with "label", "within", or 1-based "occurrence".`,
      );
    } else if (candidates.length === 0) {
      if (allowUnbound) continue;
      throw fail(
        "PUML_UNBOUND_MESSAGE",
        `/notes/messages/${msg.id}`,
        `Message/relation "${msg.id}" (${msg.from} -> ${msg.to}${msg.label ? `: ${msg.label}` : ""}) did not match any edge in the diagram.`,
      );
    } else {
      selected = candidates[0]!;
    }

    const target = { kind: "edge", id: msg.id } as const;
    const objectKey = `edge:${msg.id}`;
    matchedMessageIds.add(msg.id);
    objectTags.set(selected.node, objectKey);

    const boundFrom = qualifiedToBoundId.get(selected.from);
    const boundTo = qualifiedToBoundId.get(selected.to);
    const endpoints = boundFrom && boundTo
      ? { from: `${boundFrom.kind}:${boundFrom.id}`, to: `${boundTo.kind}:${boundTo.id}` }
      : undefined;

    bindings.push({
      target,
      title: msg.label ?? (selected.firstLineLabel || `${msg.from} → ${msg.to}`),
      hit: selected.hit,
      ...(endpoints ? { endpoints } : {}),
      ...(msg.breadcrumb ? { breadcrumb: msg.breadcrumb } : {}),
      ...(msg.kindLabel ? { kindLabel: msg.kindLabel } : {}),
      ...(msg.statusLabel ? { statusLabel: msg.statusLabel } : {}),
    });

    details.push({
      target,
      ...(msg.summary !== undefined ? { summary: msg.summary } : {}),
      ...(msg.details !== undefined
        ? { details: msg.details, detailsFormat: msg.detailsFormat ?? "commonmark-v1" }
        : {}),
      ...(msg.sources && msg.sources.length > 0 ? { sources: [...msg.sources] } : {}),
      ...(msg.breadcrumb ? { breadcrumb: msg.breadcrumb } : {}),
      ...(msg.kindLabel ? { kindLabel: msg.kindLabel } : {}),
      ...(msg.statusLabel ? { statusLabel: msg.statusLabel } : {}),
    });
  }

  const discoveredLinks = new Map<string, readonly string[]>();
  for (const [name, obj] of objectsByName) {
    if (obj.discoveredLinks.size > 0) {
      discoveredLinks.set(name, [...obj.discoveredLinks]);
    }
  }

  return {
    diagramType,
    bindings,
    details,
    objectTags,
    matchedObjectKeys,
    matchedMessageIds,
    availableObjects,
    discoveredLinks,
  };
}
