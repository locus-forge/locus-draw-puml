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
    const previews = new Map();
    for (const { slug } of examples) {
      readPreview(join(directory, slug + "-starter.png"));
      previews.set(slug, readPreview(join(directory, slug + ".png")));
    }
    return previews;
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
