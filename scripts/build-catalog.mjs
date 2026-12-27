import { readFileSync, writeFileSync } from "node:fs";
import { readExamples } from "./catalog/examples.mjs";
import { readPreview, renderExamples } from "./catalog/render.mjs";

const [mode, ...extra] = process.argv.slice(2);
if (extra.length || ![undefined, "--check", "--render"].includes(mode)) {
  throw new Error("Usage: node scripts/build-catalog.mjs [--check | --render]");
}

const examples = readExamples();
const previews = mode === "--check" ? null : renderExamples(examples);
if (previews) console.log(`Rendered ${previews.size} PlantUML examples and ${previews.size} starters.`);
if (mode !== "--render") {
  const catalog = {
    schemaVersion: 1,
    title: "Locus Draw PUML",
    families: [...new Set(examples.map(({ family }) => family))],
    examples: examples.map(({ source, starter, notes, ...entry }) => entry),
  };
  const entries = examples.map(({ pngPath, slug, ...entry }) => {
    const png = previews ? previews.get(slug) : readPreview(pngPath);
    return { ...entry, slug, preview: "data:image/png;base64," + png.toString("base64") };
  });

  // Keep source text inert even if an example contains HTML or a script end tag.
  const data = JSON.stringify(entries, null, 2).replaceAll("<", "\\u003c");
  const template = readFileSync("scripts/catalog/index.html", "utf8").replaceAll("\r\n", "\n");
  const html = template.replace("/* EXAMPLES */", () => data);
  if (!html.includes(data)) throw new Error("Missing example slot in the catalog template");

  if (previews) {
    for (const { slug, pngPath } of examples) writeFileSync(pngPath, previews.get(slug));
  }
  for (const [file, text] of [
    ["docs/catalog/catalog.json", JSON.stringify(catalog, null, 2) + "\n"],
    ["docs/catalog/index.html", html],
  ]) {
    if (mode === "--check") {
      if (readFileSync(file, "utf8").replaceAll("\r\n", "\n") !== text) {
        throw new Error(`${file} is stale. Run npm run catalog:generate.`);
      }
    } else {
      writeFileSync(file, text);
    }
  }
  console.log(`${mode === "--check" ? "Verified" : "Built"} ${entries.length} examples in ${catalog.families.length} families.`);
}
