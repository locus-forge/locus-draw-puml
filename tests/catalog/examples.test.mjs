import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import test from "node:test";
import { notation, readExamples } from "../../scripts/catalog/examples.mjs";
import { readPreview } from "../../scripts/catalog/render.mjs";

const skill = "skills/locus-draw-puml";

test("all documentation diagrams retain their category and standalone assets", () => {
  const { families, examples } = JSON.parse(readFileSync("docs/catalog/catalog.json", "utf8"));
  assert.equal(families.length, 5);
  assert.equal(examples.length, 49);
  assert.equal(new Set(examples.map((item) => item.category)).size, 46);
  assert.deepEqual(examples.filter(({ category }) => category === "architecture").map(({ slug }) => slug),
    ["c4-context", "c4-container", "c4-component"]);
  assert.deepEqual(examples.filter(({ category }) => category === "process").map(({ slug }) => slug),
    ["linear-process", "staged-process"]);
  assert.deepEqual(examples.map(({ slug }) => slug), readExamples().map(({ slug }) => slug));
  for (const example of examples) {
    assert(families.includes(example.family));
    assert.deepEqual(readdirSync(dirname(example.sourcePath)).sort(), ["plantuml.png", "plantuml.puml"]);
    readPreview(example.pngPath);
  }
});

test("every Markdown link resolves inside a standalone skill copy", () => {
  const root = resolve(skill);
  const files = readdirSync(root, { recursive: true });
  const entry = readFileSync(join(root, "SKILL.md"), "utf8");
  assert.match(entry, /^---\r?\nname: locus-draw-puml\r?\ndescription: .*PlantUML.*\.puml/);
  for (const file of files.filter((file) => file.endsWith(".md"))) {
    const page = join(root, file);
    const prose = readFileSync(page, "utf8").replace(/^(`{3,})[^\n]*\n[\s\S]*?^\1\s*$/gm, "");
    for (const [, link] of prose.matchAll(/\]\(([^)]+)\)/g)) {
      const target = resolve(dirname(page), link);
      assert(target.startsWith(root + sep), `${file}: external link ${link}`);
      assert(statSync(target).isFile(), `${file}: missing link ${link}`);
    }
  }
});

test("rejects mismatched wrappers, multiple diagrams and external includes", () => {
  assert.equal(notation("@startuml\n!include <C4/C4_Context>\n@enduml", "C4"), "@startuml");
  assert.throws(() => notation("@startdot\n@enduml", "mixed"), /matching PlantUML directives/);
  assert.throws(() => notation("@startuml\n@enduml\n@startuml\n@enduml", "two"), /one diagram/);
  assert.throws(() => notation("@startuml\n!include ../shared.iuml\n@enduml", "shared"), /bundled C4/);
});

test("a changed source and a text error masquerading as a PNG fail the catalog check", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "puml-check-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const path of [skill, "docs/catalog", "scripts/build-catalog.mjs", "scripts/catalog"]) {
    cpSync(path, join(dir, path), { recursive: true });
  }
  const check = () => spawnSync(process.execPath, ["scripts/build-catalog.mjs", "--check"], {
    cwd: dir, encoding: "utf8",
  });
  const clean = check();
  assert.equal(clean.status, 0, clean.stderr);
  const source = join(dir, skill, "assets/types/sequence/plantuml.puml");
  const original = readFileSync(source, "utf8");
  writeFileSync(source, original.replace("Reservation exchange", "Reservation update"));
  const stale = check();
  assert.notEqual(stale.status, 0);
  assert.match(stale.stderr, /index\.html is stale/);
  writeFileSync(source, original);
  writeFileSync(join(dirname(source), "plantuml.png"), "Layout type not recognized");
  const invalid = check();
  assert.notEqual(invalid.status, 0);
  assert.match(invalid.stderr, /expected a complete PlantUML PNG/);
});
