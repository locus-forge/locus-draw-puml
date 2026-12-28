#!/usr/bin/env node
import { cpSync, mkdirSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const [host, ...extra] = process.argv.slice(2);
if (extra.length || !["codex", "claude"].includes(host)) {
  console.error("Usage: locus-draw-puml-skill <codex|claude>");
  process.exitCode = host === "--help" && !extra.length ? 0 : 1;
} else {
  const source = fileURLToPath(new URL("../skills/locus-draw-puml/", import.meta.url));
  const parent = join(homedir(), host === "codex" ? ".agents" : ".claude", "skills");
  const target = join(parent, "locus-draw-puml");
  mkdirSync(parent, { recursive: true });
  try {
    // Reserve a fresh directory. Never follow or replace an existing skill.
    mkdirSync(target);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    console.error(`Existing path preserved. Move it before reinstalling: ${target}`);
    process.exit(1);
  }
  for (const name of readdirSync(source)) {
    cpSync(join(source, name), join(target, name), {
      recursive: true, force: false, errorOnExist: true,
    });
  }
  console.log(`Installed Locus Draw PUML at ${target}`);
}
