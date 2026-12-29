import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import test from "node:test";

test("the published archive installs only the selected standalone skill", (t) => {
  const home = mkdtempSync(join(tmpdir(), "puml consumer "));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  const npm = (args, cwd) => {
    const cli = process.env.npm_execpath;
    return execFileSync(cli ? process.execPath : "npm", cli ? [cli, ...args] : args, {
      cwd, encoding: "utf8",
    });
  };
  // Release jobs on both platforms install the same archive produced on Linux.
  const archive = process.env.PUML_TARBALL || join(home, JSON.parse(npm([
    "pack", "--json", "--ignore-scripts", "--pack-destination", home,
  ], "."))[0].filename);
  npm(["install", "--prefix", home, "--ignore-scripts", "--offline", "--no-audit", "--no-fund", archive], home);
  const root = join(home, "node_modules", "@locus-forge", "locus-draw-puml");
  const skill = "skills/locus-draw-puml";
  const gallery = "docs/catalog/index.html";
  const inventory = (dir) => readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)).replaceAll("\\", "/"));
  const files = inventory(skill).map((path) => skill + "/" + path);
  assert.deepEqual(inventory(root).sort(), [
    "LICENSE", "README.md", "package.json", "scripts/install-skill.mjs", gallery, ...files,
  ].sort());
  const contents = (path) => path.endsWith(".png")
    ? readFileSync(path) : readFileSync(path, "utf8").replaceAll("\r\n", "\n");
  assert.deepEqual(contents(join(root, gallery)), contents(gallery));
  const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const expected = JSON.parse(readFileSync("package.json", "utf8"));
  assert.equal(manifest.name, "@locus-forge/locus-draw-puml");
  assert.equal(manifest.version, process.env.PUML_EXPECTED_VERSION || expected.version);
  assert.deepEqual(manifest.bin, { "locus-draw-puml-skill": "scripts/install-skill.mjs" });
  const binary = join(root, manifest.bin["locus-draw-puml-skill"]);
  const run = (...args) => spawnSync(process.execPath, [binary, ...args], {
    cwd: home, encoding: "utf8", env: { ...process.env, HOME: home, USERPROFILE: home },
  });
  assert.equal(run("other").status, 1);
  assert.equal(run("codex", "claude").status, 1);
  for (const [host, folder] of [["codex", ".agents"], ["claude", ".claude"]]) {
    const result = run(host);
    assert.equal(result.status, 0, result.stderr);
    for (const file of files) assert.deepEqual(contents(join(home, folder, file)), contents(file));
    const entry = join(home, folder, skill, "SKILL.md");
    writeFileSync(entry, "custom instructions");
    assert.equal(run(host).status, 1);
    assert.equal(readFileSync(entry, "utf8"), "custom instructions");
  }
});
