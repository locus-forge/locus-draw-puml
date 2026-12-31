// Exercise the installed tarball with its runtime dependencies and Node type declarations.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const require = createRequire(import.meta.url);
const npm = process.env.npm_execpath;
assert.ok(npm, "Run with npm run test:installed after npm run build.");
const consumer = await mkdtemp(join(tmpdir(), "puml transfer 100% "));
try {
  const [{ filename, files }] = JSON.parse(execFileSync(process.execPath, [
    npm, "pack", "--ignore-scripts", "--json", "--pack-destination", consumer,
  ], { encoding: "utf8" }));
  const paths = new Set(files.map(item => item.path));
  for (const required of [
    "LICENSE", "assets/locus-map.puml", "assets/draw-style.iuml", "dist/bin/locus-draw-puml.js",
    "dist/plantuml-transfer/dot-guard.js", "dist/standalone-client/client.html",
    "dist/standalone-client/THIRD_PARTY_NOTICES.md", "dist/standalone-client/layout-runtime/libavoid.wasm",
  ]) assert.ok(paths.has(required), "Missing file " + required);
  for (const path of paths) assert.doesNotMatch(path, /^(src|tests|skills|node_modules|dist\/standalone\/browser)\//);

  const typesNodeVersion = require("@types/node/package.json").version;
  const locusDrawTarball = process.env.LOCUS_DRAW_TARBALL ? resolve(process.env.LOCUS_DRAW_TARBALL) : undefined;
  let installTarget = "./" + filename;
  if (locusDrawTarball) {
    // Repoint only the temporary extracted consumer copy so an unpublished local Stage 1 tarball
    // satisfies a future semver range (e.g. ^0.11.1) without mutating transfer/package.json.
    const staged = join(consumer, "_staged-transfer");
    await mkdir(staged);
    execFileSync("tar", ["-xzf", join(consumer, filename), "-C", staged]);
    const pkgPath = join(staged, "package", "package.json");
    const pkg = JSON.parse(await readFile(pkgPath, "utf8"));
    pkg.dependencies["@locus-forge/locus-draw"] = `file:${locusDrawTarball}`;
    await writeFile(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
    const [{ filename: repacked }] = JSON.parse(execFileSync(process.execPath, [
      npm, "pack", "--ignore-scripts", "--json", "--pack-destination", consumer,
    ], { cwd: join(staged, "package"), encoding: "utf8" }));
    installTarget = "./" + repacked;
    await rm(staged, { recursive: true, force: true });
  }
  await writeFile(join(consumer, "package.json"), JSON.stringify({ private: true, type: "module" }));
  for (const file of ["consumer.mjs", "consumer.mts"])
    await copyFile(new URL(file, import.meta.url), join(consumer, file));
  const options = { cwd: consumer, stdio: "inherit" };
  execFileSync(process.execPath, [
    npm, "install", "--prefix", consumer, "--ignore-scripts", "--no-fund", "--no-audit", "--prefer-offline", "--omit=dev",
    "--no-package-lock", "--no-save", installTarget, ...(locusDrawTarball ? [locusDrawTarball] : []), "@types/node@" + typesNodeVersion,
  ], options);
  execFileSync(process.execPath, [
    require.resolve("typescript/bin/tsc"),
    "--module", "NodeNext", "--target", "ES2022", "--strict", "--noEmit", "consumer.mts",
  ], options);
  execFileSync(process.execPath, ["consumer.mjs"], options);
} finally {
  await rm(consumer, { recursive: true, force: true });
}
