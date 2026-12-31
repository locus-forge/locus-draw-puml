import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { readExamples } from "./catalog/examples.mjs";
import { readPreview, readSvg, renderExamples } from "./catalog/render.mjs";

const [mode, ...extra] = process.argv.slice(2);
if (extra.length || ![undefined, "--check", "--render"].includes(mode)) {
  throw new Error("Usage: node scripts/build-catalog.mjs [--check | --render]");
}

const examples = readExamples();
const rendered = mode === "--check" ? null : renderExamples(examples);
if (rendered) {
  console.log(`Rendered ${rendered.pngs.size} PlantUML PNGs, ${rendered.svgs.size} SVGs and ${rendered.pngs.size} starters.`);
}
if (mode !== "--render") {
  const catalog = {
    schemaVersion: 1,
    title: "Locus Draw PUML",
    families: [...new Set(examples.map(({ family }) => family))],
    examples: examples.map(({ source, starter, notes, ...entry }) => entry),
  };
  const svgPathFor = (slug) => `docs/catalog/svgs/${slug}.svg`;
  const entries = examples.map(({ pngPath, slug, ...entry }) => {
    const png = rendered ? rendered.pngs.get(slug) : readPreview(pngPath);
    const svg = rendered ? rendered.svgs.get(slug) : readSvg(svgPathFor(slug));
    return {
      ...entry,
      slug,
      svg,
      preview: "data:image/png;base64," + png.toString("base64"),
    };
  });

  // Keep source text and SVGs inert inside the embedded JSON script tag.
  const data = JSON.stringify(entries, null, 2).replaceAll("<", "\\u003c");
  const template = readFileSync("scripts/catalog/index.html", "utf8").replaceAll("\r\n", "\n");
  const html = template.replace("/* EXAMPLES */", () => data);
  if (!html.includes(data)) throw new Error("Missing example slot in the catalog template");

  if (rendered) {
    mkdirSync("docs/catalog/svgs", { recursive: true });
    for (const { slug, pngPath } of examples) {
      writeFileSync(pngPath, rendered.pngs.get(slug));
      writeFileSync(svgPathFor(slug), rendered.svgs.get(slug));
    }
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
