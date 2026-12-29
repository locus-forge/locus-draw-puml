import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("../scripts/npm-version.mjs", import.meta.url));

function checkout(t, main, dev) {
  const cwd = mkdtempSync(join(tmpdir(), "puml release "));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const env = { ...process.env, GIT_CONFIG_GLOBAL: join(cwd, "no-config"), GIT_CONFIG_NOSYSTEM: "1" };
  const git = (...args) => execFileSync("git", args, { cwd, env, encoding: "utf8" }).trim();
  git("init", "-q");
  git("config", "user.email", "release@example.invalid");
  git("config", "user.name", "Release test");
  for (const [branch, version] of [["main", main], ["dev", dev]]) {
    writeFileSync(join(cwd, "package.json"), JSON.stringify({ name: "@locus-forge/locus-draw-puml", version }));
    git("add", "package.json");
    git("commit", "--allow-empty", "-qm", branch);
    git("update-ref", "refs/remotes/origin/" + branch, "HEAD");
  }
  const run = (ref, version = "", event = "workflow_dispatch") => spawnSync(process.execPath, [script], {
    cwd, encoding: "utf8", env: {
      ...env, GITHUB_EVENT_NAME: event, GITHUB_REF: ref, GITHUB_SHA: git("rev-parse", "HEAD"), VERSION: version,
    },
  });
  return { git, run };
}

test("dev uses the next patch above both branches and identifies the tested commit", (t) => {
  for (const [main, dev, base] of [["0.1.0", "0.1.0", "0.1.1"], ["0.10.0", "0.9.2", "0.10.1"], ["0.1.3", "1.0.0", "1.0.1"]]) {
    const { run, git } = checkout(t, main, dev);
    const preview = run("refs/heads/dev");
    assert.equal(preview.status, 0, preview.stderr);
    const [prefix, date, sha] = preview.stdout.trim().split(/-dev\.|\.g/);
    assert.equal(prefix, base);
    assert.match(date, /^\d{8}$/);
    assert.equal(sha, git("rev-parse", "HEAD").slice(0, 7));
    assert.notEqual(run("refs/heads/dev", "1.0.0").status, 0);
    assert.notEqual(run("refs/heads/dev", "", "pull_request").status, 0);
    git("update-ref", "refs/remotes/origin/dev", "HEAD^");
    assert.notEqual(run("refs/heads/dev").status, 0);
  }
});

test("stable publication requires the matching tag on the main tip", (t) => {
  const { run, git } = checkout(t, "0.1.0", "0.1.1");
  git("tag", "v0.1.1");
  assert.notEqual(run("refs/tags/v0.1.1", "", "release").status, 0);
  git("checkout", "-q", "--detach", "refs/remotes/origin/main");
  git("branch", "v0.1.0");
  assert.notEqual(run("refs/heads/main", "0.1.0").status, 0);
  git("tag", "v0.1.0");
  for (const result of [run("refs/heads/main", "0.1.0"), run("refs/tags/v0.1.0", "", "release")]) {
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout.trim(), "0.1.0");
  }
  assert.notEqual(run("refs/tags/v0.1.0", "0.1.0").status, 0);
  assert.notEqual(run("refs/heads/other", "0.1.0").status, 0);
  assert.notEqual(run("refs/heads/main", "0.1.1").status, 0);
  assert.notEqual(run("refs/tags/v0.1.1", "", "release").status, 0);
  git("tag", "-f", "v0.1.0", "refs/remotes/origin/dev");
  assert.notEqual(run("refs/heads/main", "0.1.0").status, 0);
});
