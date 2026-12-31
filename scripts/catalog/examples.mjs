import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const root = "skills/locus-draw-puml";
const guides = root + "/references/types";
const assets = root + "/assets/types";
const read = (path) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");

// Multiple examples can answer one catalog question. Keep the established
// category keys distinct from the slugs used in source paths and deep links.
const categoryKeys = new Map([
  ["c4-context", "architecture"], ["c4-container", "architecture"], ["c4-component", "architecture"],
  ["c4-code", "architecture"], ["c4-dynamic", "architecture"],
  ["linear-process", "process"], ["staged-process", "process"],
  ["branching-process", "flowchart"], ["state-machine", "state"],
  ["entity-relationship", "er"], ["task-tree", "tree"],
]);

export function notation(source, label) {
  const start = source.match(/^@start([a-z]+)\n/);
  assert(start && source.trimEnd().endsWith("@end" + start[1]), `${label}: use matching PlantUML directives`);
  assert.equal(source.match(/^@start/gm).length, 1, `${label}: expected one diagram`);
  for (const line of source.split("\n")) {
    if (/^\s*!include/i.test(line)) {
      assert(/^!include <C4\/C4_(Context|Container|Component)>$/.test(line),
        `${label}: use only the bundled C4 library`);
    }
  }
  return "@start" + start[1];
}

function walkthrough(guide, source, slug) {
  const lines = source.trimEnd().split("\n");
  const notes = [];
  let next = 1;
  for (const [, range, first, last = first, note] of guide.matchAll(/^\| ((\d+)(?:–(\d+))?) \| (.+) \|$/gm)) {
    assert(+first >= next && +last >= +first && +last <= lines.length,
      `${slug}: invalid source range ${range}`);
    assert(lines.slice(next - 1, first - 1).every((line) => !line.trim()),
      `${slug}: missing explanation before line ${first}`);
    notes.push([range, note]);
    next = +last + 1;
  }
  assert(next === lines.length + 1, `${slug}: walkthrough must cover the last source line`);
  return notes;
}

function loadExample(family, name, slug, question) {
  const guidePath = `${guides}/${slug}.md`;
  const sourcePath = `${assets}/${slug}/plantuml.puml`;
  const pngPath = `${assets}/${slug}/plantuml.png`;
  const guide = read(guidePath);
  const source = read(sourcePath);
  const directive = notation(source, slug);
  assert(guide.startsWith("# " + name + "\n"), `${slug}: guide title differs from the index`);
  assert(guide.includes(`(../../assets/types/${slug}/plantuml.puml)`)
    && guide.includes(`(../../assets/types/${slug}/plantuml.png)`),
    `${slug}: guide must link its source and preview`);
  const sections = new Map(guide.split(/^## /m).slice(1).map((section) => {
    const [title, ...lines] = section.trim().split("\n");
    return [title, lines.join("\n").trim()];
  }));
  const starter = sections.get("Minimal source")?.match(/^```plantuml\n([\s\S]+?\n)```$/)?.[1];
  assert(starter, `${slug}: missing PlantUML starter`);
  assert.equal(notation(starter, slug + " starter"), directive, `${slug}: starter notation`);
  const related = Array.from(sections.get("Related types").matchAll(/\]\(([\w-]+)\.md\)/g), (match) => match[1]);
  assert(related.length > 0, `${slug}: link a related example`);
  const use = sections.get("When to use it").replaceAll("\n", " ");
  const limits = sections.get("Limits").replaceAll("\n", " ");
  assert(use && limits, `${slug}: explain when to use the diagram and its limits`);
  return {
    slug, name, family, category: categoryKeys.get(slug) ?? slug, question,
    directive, use, limits, related, guidePath, sourcePath, pngPath,
    source, starter, notes: walkthrough(sections.get("Full example"), source, slug),
  };
}

export function readExamples() {
  const examples = [];
  let family;
  for (const line of read(root + "/references/index.md").split("\n")) {
    if (line.startsWith("## ")) family = line.slice(3);
    if (!line.startsWith("| [")) continue;
    const entry = line.match(/^\| \[([^\]]+)\]\(types\/([a-z0-9-]+)\.md\) \| (.+) \|$/);
    assert(entry && family, `Invalid example index entry: ${line}`);
    examples.push(loadExample(family, entry[1], entry[2], entry[3]));
  }
  const slugs = examples.map(({ slug }) => slug).sort();
  assert(slugs.length > 0, "Missing examples");
  assert.deepEqual(readdirSync(guides).sort(), slugs.map((slug) => slug + ".md").sort(),
    "The example index must list each guide once");
  assert.deepEqual(readdirSync(assets).sort(), slugs, "Every source directory must have a guide");
  for (const { slug, related } of examples) {
    for (const key of related) assert(key !== slug && slugs.includes(key), `${slug}: invalid related example ${key}`);
  }
  return examples;
}
