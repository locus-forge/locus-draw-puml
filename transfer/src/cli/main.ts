import { DrawSourceError } from "@locus-forge/locus-draw/source";
import { SETUP_HELP, setupMain } from "./setup.js";
import { settingsMain } from "./settings.js";
import { sourceMain } from "./source.js";
import { styleMain } from "./style.js";

const HELP = [
  "Locus Draw PUML",
  "  locus-draw-puml build --source diagram.puml --out-dir new-directory [--svg] [--mode transfer|legacy]",
  "  locus-draw-puml compile --source legacy.puml --out source.map.json",
  "  locus-draw-puml preview --source legacy.puml --out-dir new-preview-directory",
  "  locus-draw-puml style add --dir source-directory [--project directory]",
  "  locus-draw-puml settings [--project directory]",
  SETUP_HELP,
  "Use <command> --help for options.",
].join("\n");

export async function main(args = process.argv.slice(2)): Promise<number> {
  const [command] = args;
  try {
    switch (command) {
      case undefined:
      case "help":
      case "-h":
      case "--help":
        process.stdout.write(HELP + "\n");
        return 0;
      case "compile":
      case "preview":
      case "build":
        return await sourceMain(args);
      case "doctor":
      case "setup":
        return await setupMain(args);
      case "settings":
        return await settingsMain(args);
      case "style":
        return await styleMain(args);
      default:
        throw new DrawSourceError([{ code: "CLI_ARGUMENT", path: "/", message: "Unknown command. Run locus-draw-puml --help." }]);
    }
  } catch (error) {
    const failure = error instanceof Error ? error : new Error(String(error));
    process.stderr.write(JSON.stringify({
      error: failure.message,
      code: "code" in failure ? failure.code : undefined,
      diagnostics: "diagnostics" in failure ? failure.diagnostics : undefined,
    }) + "\n");
    return 1;
  }
}
