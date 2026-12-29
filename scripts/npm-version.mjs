import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const commit = (ref) => git("rev-parse", "--verify", `${ref}^{commit}`);
const { GITHUB_EVENT_NAME: event, GITHUB_REF: ref, GITHUB_SHA: sha, VERSION: requested } = process.env;
const pkg = JSON.parse(readFileSync("package.json", "utf8"));

function stable(version) {
  assert.match(version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/, "Expected a stable X.Y.Z version");
  return version.split(".").map(BigInt);
}

function previewVersion() {
  assert.equal(event, "workflow_dispatch");
  assert(!requested, "Leave version empty for a preview");
  assert.equal(commit("refs/remotes/origin/dev"), sha, "dev has moved");
  const main = JSON.parse(git("show", "refs/remotes/origin/main:package.json"));
  const base = stable(main.version);
  const source = stable(pkg.version);
  const firstDifference = base.findIndex((part, i) => part !== source[i]);
  const [major, minor, patch] = firstDifference >= 0 && source[firstDifference] > base[firstDifference]
    ? source : base;
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  return `${major}.${minor}.${patch + 1n}-dev.${date}.g${sha.slice(0, 7)}`;
}

function releaseVersion() {
  stable(pkg.version);
  const tag = `refs/tags/v${pkg.version}`;
  if (event === "release") {
    assert.equal(ref, tag, "Release tag must match the package version");
  } else {
    assert.equal(event, "workflow_dispatch");
    assert.equal(ref, "refs/heads/main");
    assert.equal(requested, pkg.version, "Requested version must match package.json");
  }
  assert.equal(commit("refs/remotes/origin/main"), sha, "main has moved");
  assert.equal(commit(tag), sha, "Release tag must point to the main commit");
  return pkg.version;
}

assert.equal(pkg.name, "@locus-forge/locus-draw-puml");
assert.equal(commit("HEAD"), sha, "Unexpected checkout");
console.log(ref === "refs/heads/dev" ? previewVersion() : releaseVersion());
