import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import test from "node:test";
import { notation, readExamples } from "../../scripts/catalog/examples.mjs";
import { readPreview, sanitizePlantumlSvg } from "../../scripts/catalog/render.mjs";

const skill = "skills/locus-draw-puml";

test("all documentation diagrams retain their category and standalone assets", () => {
  const { families, examples } = JSON.parse(readFileSync("docs/catalog/catalog.json", "utf8"));
  assert.equal(families.length, 5);
  assert.equal(examples.length, 51);
  assert.equal(new Set(examples.map((item) => item.category)).size, 46);
  assert.deepEqual(examples.filter(({ category }) => category === "architecture").map(({ slug }) => slug),
    ["c4-context", "c4-container", "c4-component", "c4-code", "c4-dynamic"]);
  assert.deepEqual(examples.filter(({ category }) => category === "process").map(({ slug }) => slug),
    ["linear-process", "staged-process"]);
  assert.deepEqual(examples.map(({ slug }) => slug), readExamples().map(({ slug }) => slug));
  for (const example of examples) {
    assert(families.includes(example.family));
    assert.deepEqual(readdirSync(dirname(example.sourcePath)).sort(), ["plantuml.png", "plantuml.puml"]);
    readPreview(example.pngPath);
  }
});

test("a copied skill keeps every reader path local except the C4 source credits", (t) => {
  const root = mkdtempSync(join(tmpdir(), "puml-skill-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(skill, root, { recursive: true });
  const files = readdirSync(root, { recursive: true });
  const entry = readFileSync(join(root, "SKILL.md"), "utf8");
  assert.match(entry, /^---\r?\nname: locus-draw-puml\r?\ndescription: .*PlantUML.*\.puml/);
  assert.match(entry, /^description: .*explicit PlantUML.*generic C4, UML or sequence request alone does not select/m);
  const guide = join("references", "architecture.md");
  const architecture = readFileSync(join(root, guide), "utf8");
  assert(entry.includes("(references/architecture.md)"));
  assert.match(architecture, /Simon Brown/);
  const credits = new Set();
  for (const file of files.filter((file) => file.endsWith(".md"))) {
    const page = join(root, file);
    const prose = readFileSync(page, "utf8").replace(/^(`{3,})[^\n]*\n[\s\S]*?^\1\s*$/gm, "");
    for (const [, link] of prose.matchAll(/\]\(([^)]+)\)/g)) {
      if (file === guide && link.startsWith("https://")) {
        assert(["https://c4model.com", "https://creativecommons.org"].includes(new URL(link).origin), link);
        credits.add(link);
        continue;
      }
      const target = resolve(dirname(page), link);
      assert(target.startsWith(root + sep), `${file}: external link ${link}`);
      assert(statSync(target).isFile(), `${file}: missing link ${link}`);
    }
  }
  for (const url of [
    "https://c4model.com/introduction#common-diagramming-problems", "https://c4model.com/ai",
    "https://c4model.com/diagrams/checklist", "https://c4model.com/diagrams/notation",
    "https://c4model.com/diagrams/code", "https://c4model.com/diagrams/dynamic",
    "https://creativecommons.org/licenses/by/4.0/",
  ]) assert(credits.has(url), `missing attribution link to ${url}`);
  for (const slug of ["c4-context", "c4-container", "c4-component", "c4-code", "c4-dynamic", "sequence", "uml-class"]) {
    assert(architecture.includes(`(types/${slug}.md)`), slug);
    assert(entry.includes(`(references/types/${slug}.md)`), slug);
  }
});

test("C4 and UML starters and full sources identify their scope and carry a native key", () => {
  for (const { slug, category, starter, source } of readExamples()) {
    if (category !== "architecture" && slug !== "sequence" && slug !== "uml-class") continue;
    for (const diagram of [starter, source]) {
      assert.match(diagram, /^title .+ · .+$/m, slug);
      assert.match(diagram, /^legend\n.+\n[\s\S]*?^endlegend$/m, slug);
      assert.doesNotMatch(diagram, /LM_\w+|locus-map\.puml/, slug);
      if (diagram.includes("!include <C4/")) {
        assert.match(diagram, /!include <C4\/.*>[\s\S]+LegendFontColor .+\n[\s\S]*legend\n/, slug);
        assert.doesNotMatch(diagram, /(?:Container(?:Db)?|Component)\([^,]+,\s*"[^"]*",\s*""/, slug);
      }
    }
  }
});

test("rejects mismatched wrappers, multiple diagrams and external includes", () => {
  assert.equal(notation("@startuml\n!include <C4/C4_Context>\n@enduml", "C4"), "@startuml");
  assert.throws(() => notation("@startdot\n@enduml", "mixed"), /matching PlantUML directives/);
  assert.throws(() => notation("@startuml\n@enduml\n@startuml\n@enduml", "two"), /one diagram/);
  assert.throws(() => notation("@startuml\n!include ../shared.iuml\n@enduml", "shared"), /bundled C4/);
});

test("sanitizePlantumlSvg strips active markup, unquoted handlers, embeds and preserves aspect ratio", () => {
  const dirty = [
    '<?xml version="1.0"?>',
    '<svg viewBox="0 0 400 200" preserveAspectRatio="none" style="width:400px;height:200px;background:#FFFFFF;" onload=alert(1)>',
    '<script>alert(1)</script>',
    '<foreignObject><body xmlns="http://www.w3.org/1999/xhtml">x</body></foreignObject>',
    '<iframe src="https://evil.example"></iframe>',
    '<image href="https://evil.example/x.png"/>',
    '<use href="#x"/>',
    '<a href="https://example.com"><rect width="10" height="10" onclick="alert(2)" onmouseover=alert(3)/></a>',
    '</svg>',
  ].join("");
  const clean = sanitizePlantumlSvg(dirty, "dirty");
  assert(clean.includes('preserveAspectRatio="xMidYMid meet"'));
  assert(!clean.includes("width:400px") && !clean.includes("height:200px"));
  assert(clean.includes('style="background:#FFFFFF"'));
  assert(!/<(?:script|foreignObject|iframe|image|use|a)\b/i.test(clean));
  assert(!/\son[a-z]+\s*=/i.test(clean));
  assert.throws(
    () => sanitizePlantumlSvg('<svg viewBox="0 0 10 10"><g data-x="javascript:alert(1)"></g></svg>', "js-uri"),
    /unsafe SVG URI scheme/,
  );
  assert.throws(
    () => sanitizePlantumlSvg('<svg viewBox="0 0 10 10"><g data-x="data:text/html,<svg/>"></g></svg>', "data-html"),
    /unsafe data:text\/html/,
  );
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
