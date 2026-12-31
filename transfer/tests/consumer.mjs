// Copied outside the repository before Node resolves the package exports.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import * as transfer from "@locus-forge/locus-draw-puml-transfer";
import * as bindings from "@locus-forge/locus-draw-puml-transfer/bindings";
import {
  DrawSourceError, locatePlantumlDiagnostics, parsePlantumlSource, printPlantumlPreview, printPlantumlSource,
} from "@locus-forge/locus-draw-puml-transfer/source";

assert.deepEqual(Object.keys(transfer).sort(), [
  "buildPlantumlHtml", "convertPlantumlSvg", "normalizePlantumlSvgForHtml", "renderPlantumlPages",
]);
assert.equal(typeof bindings.loadCompanionNotes, "function");
assert.equal(typeof bindings.resolvePlantumlBindings, "function");
assert.equal(typeof bindings.scanPlantumlBlocks, "function");
assert.equal(typeof bindings.resolveCompanionMaterials, "function");
const { convertPlantumlSvg, renderPlantumlPages } = transfer;
const bin = join("node_modules", ".bin", "locus-draw-puml");
const windows = process.platform === "win32";
await access(windows ? bin + ".cmd" : bin);
function invoke(args, status = 0) {
  const executable = windows ? process.execPath : bin;
  const argv = windows ? ["node_modules/@locus-forge/locus-draw-puml-transfer/dist/bin/locus-draw-puml.js", ...args] : args;
  const child = spawnSync(executable, argv, { encoding: "utf8", timeout: 180000 });
  if (child.error) throw child.error;
  assert.equal(child.status, status, child.stderr || child.stdout);
  return JSON.parse(status ? child.stderr : child.stdout);
}
const read = async file => JSON.parse(await readFile(file, "utf8"));
const checkPng = async file => {
  const bytes = await readFile(file);
  assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(bytes.readUInt32BE(16) > 0 && bytes.readUInt32BE(20) > 0);
};

const tools = invoke(["doctor"]);
const missing = ["chromium", "plantuml", "graphviz"].filter(name => !tools[name]);
assert.equal(missing.length, 0, `Installed CLI could not use ${missing.join(", ")}. Doctor reported ${JSON.stringify(tools)}`);

const htmlHelp = spawnSync(
  windows ? process.execPath : bin,
  windows ? ["node_modules/@locus-forge/locus-draw-puml-transfer/dist/bin/locus-draw-puml.js", "html", "--help"] : ["html", "--help"],
  { encoding: "utf8", timeout: 30000 },
);
assert.equal(htmlHelp.status, 0, htmlHelp.stderr);
assert.match(htmlHelp.stdout, /locus-draw-puml html --source/);

const graph = "digraph Request {\n  Client -> API;\n}";
await writeFile("request graph.puml", "@startdot\n" + graph + "\n@enddot\n");
const dot = invoke(["build", "--source", "request graph.puml", "--out-dir", "graph"]);
assert.equal(dot.pages.length, 1);
const graphScene = await read(join("graph", dot.pages[0].scene));
const labels = graphScene.elements.filter(element => element.type === "text").map(element => element.text);
assert.ok(labels.includes("Client") && labels.includes("API"));
assert.equal((await read("graph/diagnostics.json")).checks.pages[0].diagramType, "GRAPHVIZ");
await checkPng(join("graph", dot.pages[0].png));

// Assemble the attribute during preprocessing to exercise the installed DOT guard after source admission.
await writeFile("blocked graph.puml", [
  "@startdot", '!$attribute = "font" + "path"', "digraph Request {", '  graph [$attribute="fonts"];',
  "  Client -> API;", "}", "@enddot",
].join("\n"));
const blocked = invoke(["build", "--source", "blocked graph.puml", "--out-dir", "blocked"], 1).diagnostics[0];
assert.equal(blocked.code, "PLANTUML_INCLUDE_REFUSED");
assert.equal(blocked.path, "/plantuml");
assert.match(blocked.message, /Refused: fontpath/);
await assert.rejects(access("blocked"), { code: "ENOENT" });

if (windows) {
  // Load the packaged launcher writer privately. The consumer path contains spaces and a literal percent sign.
  const entry = import.meta.resolve("@locus-forge/locus-draw-puml-transfer");
  const { writeDotGuard } = await import(new URL("./runner.js", entry));
  const records = join(process.cwd(), "guard records.jsonl");
  const runGuard = input => {
    const run = spawnSync(process.env.ComSpec, ["/d", "/c", "dot-guard.cmd", "-Tsvg"], {
      input, encoding: "utf8", timeout: 30000,
    });
    if (run.error) throw run.error;
    return run;
  };
  await writeDotGuard(process.cwd(), records, tools.graphviz);
  const allowed = runGuard(graph);
  assert.equal(allowed.status, 0, allowed.stderr);
  assert.match(allowed.stdout, /<svg/);
  // Forwarding this input to a nonexistent executable would give a different failure.
  await writeDotGuard(process.cwd(), records, join(process.cwd(), "unused dot.exe"));
  const refused = runGuard('digraph Request { graph [fontpath="fonts"]; Client -> API; }');
  assert.equal(refused.status, 3, refused.stderr);
  assert.deepEqual(await read(records), { attribute: "fontpath" });
}

const legacy = [
  "@startuml dispatch", "!include <C4/C4_Component>", "!include locus-map.puml", "title Dispatch",
  'Component(api, "API")', 'Component(worker, "Worker")', 'Rel(api, worker, "dispatches")',
  "LM_Details(api) <<md", "Accepts **requests**.", "md", "@enduml",
].join("\n");
await writeFile("legacy.puml", legacy);
const parsed = parsePlantumlSource(legacy, { sourcePath: "legacy.puml" });
assert.deepEqual(parsePlantumlSource(printPlantumlSource(parsed.source)).source, parsed.source);
assert.doesNotMatch(printPlantumlPreview(parsed.source), /LM_Details/);
assert.equal(locatePlantumlDiagnostics([{ code: "CHECK", path: "/nodes/0", message: "API" }], parsed.locations, "legacy.puml")[0].line, 5);
assert.throws(() => parsePlantumlSource(legacy.replace("api, worker", "api, missing")), DrawSourceError);
invoke(["compile", "--source", "legacy.puml", "--out", "dispatch.map.json"]);
assert.deepEqual(await read("dispatch.map.json"), parsed.source);
invoke(["preview", "--source", "dispatch.map.json", "--out-dir", "preview"]);
assert.match(await readFile("preview/artifacts/locus-map.puml", "utf8"), /procedure LM_Rel/);
assert.doesNotMatch(await readFile("preview/dispatch.preview.puml", "utf8"), /LM_Details/);
const built = invoke(["build", "--mode", "legacy", "--source", "legacy.puml", "--out-dir", "legacy"]);
assert.ok(built.officialRestore && built.elements > 0);
assert.equal((await read("legacy/source.map.json")).nodes[0].details, "Accepts **requests**.");
await checkPng("legacy/dispatch.png");

const style = invoke(["style", "add", "--dir", "."]);
assert.equal(style.include, "!include draw-style.iuml");
const diagram = [
  "@startuml", style.include, 'rectangle "API" as api', 'rectangle "Worker" as worker', "api --> worker",
  "'draw: grid step (200, 120)", "'draw: place worker at (1.5, 1)",
  "/' LM_Details(api)", "Accepts **requests**.", "'/", "' LM_Sources(api, src/service.ts:4)", "@enduml",
  "@startuml", "Portal -> API: request", "@enduml",
].join("\n");
await writeFile("service map.puml", diagram);
const { pages } = await renderPlantumlPages("service map.puml");
assert.equal(pages.length, 2);
assert.ok(convertPlantumlSvg(pages[0].svg).stats.boundArrows >= 1);
const args = ["build", "--source", "service map.puml", "--out-dir", "output", "--svg"];
// The optional C4 rules in the bundled style make page numbering ambiguous for records.
assert.equal(invoke(args, 1).diagnostics[0].code, "DRAW_RECORD_PAGE");
await assert.rejects(access("output"), { code: "ENOENT" });
await writeFile("service map.puml", diagram.replace(style.include, ""));
const result = invoke(args);
assert.equal(result.mode, "transfer");
assert.deepEqual(result.pages.map(page => page.scene), ["service map.excalidraw", "service map_001.excalidraw"]);
for (const { scene, png, svg } of result.pages) {
  assert.equal((await read(join("output", scene))).type, "excalidraw");
  await checkPng(join("output", png));
  assert.match(await readFile(join("output", svg), "utf8"), /<svg/);
}
const grid = await read("output/service map.grid.json");
assert.deepEqual(grid.elements.find(item => item.name === "worker").placed.to, [1.5, 1]);
const [record] = (await read("output/service map.details.json")).elements;
assert.equal(record.details, "Accepts **requests**.");
assert.deepEqual(record.sources, ["src/service.ts:4"]);
const scene = await read("output/service map.excalidraw");
assert.equal(scene.elements.find(el => el.id === record.sceneId).customData.plantuml.name, "api");
assert.ok(scene.elements.some(el => el.type === "arrow" && el.startBinding?.elementId === record.sceneId && el.endBinding));
assert.equal(invoke(args, 1).diagnostics[0].code, "OUTPUT_EXISTS");
assert.deepEqual(await read("output/service map.excalidraw"), scene);
await mkdir("inputs");
await writeFile("inputs/refused.puml", "@startuml\n!include ../draw-style.iuml\nA -> B\n@enduml");
assert.equal(invoke(["build", "--source", "inputs/refused.puml", "--out-dir", "refused"], 1).diagnostics[0].code, "PLANTUML_INCLUDE_REFUSED");
await assert.rejects(access("refused"), { code: "ENOENT" });
console.log("Installed CLI, source API, both renderers, DOT guard, bound links, grid, details, and refusal checks passed.");
