import { DrawSourceError } from "@locus-forge/locus-draw/source";
import { lstat, readFile, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { includeNameProblem } from "../plantuml-transfer/includes.js";
import { hasErrorCode } from "../errors.js";

const PROJECT_PROFILE = ".locus/locus.draw-puml.json";
const USER_PROFILE = ".locus-draw-puml/settings.json";
const NAMED_STYLES = ["plantuml", "draw", "handwritten"];
const SETTINGS_HELP = [
  "locus-draw-puml settings [--project directory]",
  "  Prints the effective style and its origin as JSON. The default is plantuml.",
  "  Project: <project root>/" + PROJECT_PROFILE + " in the nearest Git repository or --project.",
  "  User: ~/" + USER_PROFILE + ". The project style takes priority.",
  "  Use plantuml, draw, handwritten, or a .iuml path relative to the profile.",
].join("\n");

const fail = (code: string, path: string, message: string, sourcePath?: string) =>
  new DrawSourceError([{ code, path, message, severity: "error", ...(sourcePath ? { sourcePath } : {}) }]);

export async function findProjectRoot(start: string) {
  for (let dir = resolve(start); ; dir = dirname(dir)) {
    if (await lstat(join(dir, ".git")).then(() => true, () => false)) return dir;
    if (dirname(dir) === dir) return undefined;
  }
}

export async function readProfile(path: string) {
  try {
    await lstat(path);
  } catch (error) {
    if (hasErrorCode(error, "ENOENT", "ENOTDIR")) return undefined;
    throw fail("SETTINGS_UNREADABLE", "/", "Cannot inspect the style profile.", path);
  }

  let text: string;
  try {
    if (!(await stat(path)).isFile()) throw new Error("Expected a regular file.");
    text = await readFile(path, "utf8");
  } catch (error) {
    throw fail("SETTINGS_UNREADABLE", "/", error instanceof Error ? error.message : String(error), path);
  }
  let profile: unknown;
  try {
    profile = JSON.parse(text);
  } catch {
    throw fail("SETTINGS_JSON", "/", "Expected a JSON style profile.", path);
  }
  if (!profile || typeof profile !== "object" || Array.isArray(profile))
    throw fail("SETTINGS_INVALID", "/", "The profile must be a JSON object.", path);
  for (const key of Object.keys(profile)) {
    if (key !== "style") throw fail("SETTINGS_INVALID", "/" + key.replaceAll("~", "~0").replaceAll("/", "~1"),
      "The only supported key is style.", path);
  }
  if (!("style" in profile)) return {};
  const style = profile.style;
  if (typeof style === "string") {
    if (NAMED_STYLES.includes(style)) return { style };
    if (style.endsWith(".iuml") && basename(style).length > 5 && !style.includes("\0") && !isAbsolute(style)) {
      const problem = includeNameProblem(basename(style));
      if (problem) throw fail("SETTINGS_INVALID", "/style", problem, path);
      return { style, file: resolve(dirname(path), style) };
    }
  }
  throw fail("SETTINGS_INVALID", "/style", "Choose plantuml, draw, handwritten or a relative .iuml path.", path);
}

export async function resolveSettings({
  start = process.cwd(), project, home = homedir(),
}: { start?: string; project?: string; home?: string } = {}) {
  const root = project ? resolve(project) : await findProjectRoot(start);
  if (project && root && !(await stat(root).then(info => info.isDirectory(), () => false)))
    throw fail("CLI_ARGUMENT", "/project", "--project must name an existing directory.");
  const level = async (source: "project" | "user", path: string) => {
    const profile = await readProfile(path);
    return {
      info: { path, found: profile !== undefined },
      style: profile?.style ? { value: profile.style, source, path, ...(profile.file ? { file: profile.file } : {}) } : undefined,
    };
  };
  const local = root ? await level("project", join(root, PROJECT_PROFILE)) : undefined;
  const user = await level("user", resolve(home, USER_PROFILE));
  return {
    style: local?.style ?? user.style ?? { value: "plantuml", source: "defaults" },
    profiles: { project: local?.info ?? null, user: user.info },
  };
}

export function readFlags<Key extends string>(rest: string[], known: readonly Key[]): Partial<Record<Key, string>> {
  const flags: Partial<Record<Key, string>> = {};
  for (let index = 0; index < rest.length; index += 2) {
    const key = known.find((option) => option === rest[index]);
    const value = rest[index + 1];
    if (!key || !value || value.startsWith("--") || key in flags)
      throw fail("CLI_ARGUMENT", "/", "Unknown, duplicate or incomplete option " + rest[index] + ".");
    flags[key] = value;
  }
  return flags;
}

export async function settingsMain(args: string[]) {
  if (args.includes("--help")) {
    process.stdout.write(SETTINGS_HELP + "\n");
    return 0;
  }
  const flags = readFlags(args.slice(1), ["--project"]);
  process.stdout.write(JSON.stringify(await resolveSettings({ project: flags["--project"] })) + "\n");
  return 0;
}

export async function resolveBuildStyle(requested?: string): Promise<"default" | "handwritten"> {
  if (requested === undefined) return (await resolveSettings()).style.value === "handwritten" ? "handwritten" : "default";
  if (requested === "default" || requested === "handwritten") return requested;
  throw fail("CLI_ARGUMENT", "/style", "Choose --style default or handwritten.");
}
