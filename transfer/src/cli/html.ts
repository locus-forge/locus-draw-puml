import { lstat, stat, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { HtmlViewerLayout, HtmlViewerLocale } from "@locus-forge/locus-draw/html";
import { DrawSourceError } from "@locus-forge/locus-draw/source";
import { hasErrorCode } from "../errors.js";
import { buildPlantumlHtml, type PlantumlHtmlTheme } from "../plantuml-transfer/html-svg.js";

const HTML_OPTIONS = [
  "--source",
  "--out",
  "--notes",
  "--theme",
  "--layout",
  "--locale",
  "--plantuml",
  "--timeout",
] as const;

type HtmlFlags = Partial<Record<(typeof HTML_OPTIONS)[number], string>>;

const THEMES = ["editorial", "t3-adaptive"] as const;
const LAYOUTS = ["split-right", "stacked"] as const;
const LOCALES = ["en", "ru"] as const;

const HTML_HELP = [
  "locus-draw-puml html --source <orders.notes.mjs|orders.notes.json|orders.puml> --out <orders.html> [--notes <orders.notes.mjs|orders.notes.json>] [--theme editorial|t3-adaptive] [--layout split-right|stacked] [--locale en|ru] [--plantuml <exe|jar>] [--timeout <ms>] [--no-js-notes]",
  "  Renders a native PlantUML source directly to a self-contained interactive HTML document without Chromium.",
  "  Pass a companion .notes.mjs/.notes.json file as --source (with a relative `plantuml` field) or pass a clean .puml",
  "  as --source with an optional --notes companion. Bare .puml without --notes exports a zoomable SVG document.",
  "  --theme editorial (default) keeps PlantUML's crisp paper canvas; --theme t3-adaptive adapts neutral colors.",
  "  --layout split-right (default) places the note drawer beside the diagram; --layout stacked places it below.",
  "  --no-js-notes refuses .mjs/.js companion modules and accepts only .json companion files.",
  "  Refuses to overwrite an existing --out file (OUTPUT_EXISTS).",
].join("\n");

const fail = (code: string, path: string, message: string) =>
  new DrawSourceError([{ code, path, message }]);

async function assertNewOutputFile(outPath: string): Promise<string> {
  const destination = resolve(outPath);
  try {
    await lstat(destination);
    throw fail("OUTPUT_EXISTS", "/out", `Output file already exists: ${destination}`);
  } catch (error) {
    if (!hasErrorCode(error, "ENOENT")) throw error;
  }
  return destination;
}

export async function htmlMain(args: string[]): Promise<number> {
  const [, ...rest] = args;
  if (rest.includes("--help") || rest.includes("-h")) {
    process.stdout.write(HTML_HELP + "\n");
    return 0;
  }

  const flags: HtmlFlags = {};
  let noJsNotes = false;

  for (let index = 0; index < rest.length; index += 1) {
    const token = rest[index];
    if (token === "--no-js-notes") {
      if (noJsNotes) throw fail("CLI_ARGUMENT", "/no-js-notes", "Duplicate option --no-js-notes.");
      noJsNotes = true;
      continue;
    }
    const key = HTML_OPTIONS.find((option) => option === token);
    const value = rest[index + 1];
    if (!key || !value || value.startsWith("--") || key in flags) {
      throw fail("CLI_ARGUMENT", "/", `Unknown, duplicate or incomplete option ${token}.`);
    }
    flags[key] = value;
    index += 1;
  }

  if (!flags["--source"]) throw fail("CLI_ARGUMENT", "/source", "--source is required.");
  if (!flags["--out"]) throw fail("CLI_ARGUMENT", "/out", "--out is required.");

  const theme = flags["--theme"] as PlantumlHtmlTheme | undefined;
  if (theme !== undefined && !THEMES.includes(theme)) {
    throw fail("CLI_ARGUMENT", "/theme", `--theme must be one of ${THEMES.join(", ")}.`);
  }
  const layout = flags["--layout"] as HtmlViewerLayout | undefined;
  if (layout !== undefined && !LAYOUTS.includes(layout)) {
    throw fail("CLI_ARGUMENT", "/layout", `--layout must be one of ${LAYOUTS.join(", ")}.`);
  }
  const locale = flags["--locale"] as HtmlViewerLocale | undefined;
  if (locale !== undefined && !LOCALES.includes(locale)) {
    throw fail("CLI_ARGUMENT", "/locale", `--locale must be one of ${LOCALES.join(", ")}.`);
  }

  let timeoutMs = 60000;
  if (flags["--timeout"] !== undefined) {
    const parsed = Number(flags["--timeout"]);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 300000) {
      throw fail("CLI_ARGUMENT", "/timeout", "--timeout must be a positive integer between 1 and 300000 ms.");
    }
    timeoutMs = parsed;
  }

  const output = await assertNewOutputFile(flags["--out"]);
  const sourcePath = resolve(flags["--source"]);
  let info;
  try {
    info = await stat(sourcePath);
  } catch (error) {
    throw fail("SOURCE_FORMAT", "/source", `Cannot read source ${sourcePath}: ${(error as Error).message}`);
  }
  if (!info.isFile() || info.size > 4 * 1024 * 1024) {
    throw fail("SOURCE_SIZE", "/source", "Source must be a regular file of at most 4 MiB.");
  }

  const result = await buildPlantumlHtml({
    sourcePath,
    ...(flags["--notes"] ? { notesPath: resolve(flags["--notes"]) } : {}),
    allowJsNotes: !noJsNotes,
    ...(theme ? { theme } : {}),
    ...(layout ? { layout } : {}),
    ...(locale ? { locale } : {}),
    ...(flags["--plantuml"] ? { plantumlPath: flags["--plantuml"] } : {}),
    timeoutMs,
  });

  try {
    await writeFile(output, result.html, { encoding: "utf8", flag: "wx" });
  } catch (error) {
    if (hasErrorCode(error, "EEXIST")) {
      throw fail("OUTPUT_EXISTS", "/out", `Output file already exists: ${output}`);
    }
    throw error;
  }

  process.stdout.write(JSON.stringify({
    output,
    mode: "html",
    plantumlVersion: result.plantumlVersion,
    pages: result.pages,
    bindings: result.bindings,
    diagnostics: result.diagnostics,
  }) + "\n");
  return 0;
}
