// Rebuild the editable counterparts without changing the skill's native previews.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { readPreview } from './catalog/render.mjs';
import { checkProfile } from '../transfer/scripts/check-profile.mjs';

const run = promisify(execFile);
const root = fileURLToPath(new URL('../', import.meta.url));
const command = join(root, 'transfer/dist/bin/locus-draw-puml.js');
const types = join(root, 'skills/locus-draw-puml/assets/types');
const examples = join(root, 'examples');
const args = process.argv.slice(2);
const write = args[0] === '--write';
if (write) args.shift();
if (args.some(arg => arg.startsWith('-'))) throw new Error('Usage: node scripts/rebuild-scenes.mjs [--write] [slug ...]');
const sources = [];
for (const entry of await readdir(types, { withFileTypes: true })) {
  if (!entry.isDirectory()) continue;
  const slug = entry.name;
  sources.push({ slug, source: join(types, slug, 'plantuml.puml'), target: join(examples, 'catalog', slug) });
}
for (const folder of ['transfer', 'legacy', 'profiles', 'routing']) {
  const directory = join(examples, folder);
  for (const file of (await readdir(directory)).sort()) {
    if (!file.endsWith('.puml')) continue;
    const slug = basename(file, '.puml');
    sources.push({
      slug, source: join(directory, file), target: join(directory, slug),
      legacy: folder !== 'transfer', profile: folder === 'profiles',
    });
  }
}
assert.equal(new Set(sources.map(source => source.slug)).size, sources.length, 'Example names must be unique');
const selected = sources.filter(({ slug }) => !args.length || args.includes(slug));
for (const slug of args) assert(selected.some(item => item.slug === slug), 'Unknown example: ' + slug);
assert(selected.length, 'No examples to rebuild');

// Fonts and SVG path geometry can vary across hosts. Keep labels, named objects
// and directed connections stable even when their coordinates change.
function meaning(scene) {
  const names = new Set();
  const labels = [];
  const arrows = [];
  for (const element of scene.elements) {
    const name = element.customData?.plantuml?.name;
    if (name) names.add(name);
    if (element.type === 'text') labels.push((element.originalText ?? element.text).replace(/\s+/g, ' ').trim());
    if (element.type === 'arrow') arrows.push(JSON.stringify([
      element.startBinding?.elementId, element.endBinding?.elementId, element.startArrowhead, element.endArrowhead,
    ]));
  }
  return { names: [...names].sort(), labels: labels.sort(), arrows: arrows.sort() };
}

async function readExampleScene(path) {
  const scene = JSON.parse(await readFile(path, 'utf8'));
  assert.equal(scene.type, 'excalidraw', path);
  assert(scene.elements.length > 0, path);
  assert.equal(new Set(scene.elements.map(item => item.id)).size, scene.elements.length, path);
  for (const item of scene.elements) assert(!item.isDeleted, path + ': deleted element ' + item.id);
  return scene;
}

const scratch = await mkdtemp(join(tmpdir(), 'draw-exports-'));
async function build({ slug, source, target, legacy, profile }) {
  const out = join(scratch, slug);
  const flags = legacy ? ['--mode', 'legacy'] : [];
  const fragment = slug === 'fragment';
  if (fragment) flags.push('--svg');
  await run(process.execPath, [command, 'build', '--source', source, '--out-dir', out,
    '--style', fragment ? 'handwritten' : 'default', ...flags], { cwd: root, timeout: 120_000 });
  const files = await readdir(out);
  const outputs = [];
  for (const ext of fragment ? ['.excalidraw', '.png', '.svg'] : ['.excalidraw', '.png']) {
    const matches = files.filter(file => file.endsWith(ext));
    assert.equal(matches.length, 1, slug + ' expects a single ' + ext);
    const path = resolve(out, matches[0]);
    if (ext === '.png') {
      readPreview(path);
    } else if (ext === '.excalidraw') {
      const scene = await readExampleScene(path);
      const text = profile ? await readFile(source, 'utf8') : undefined;
      if (profile) checkProfile(slug, text, scene);
      if (!write) {
        const saved = await readExampleScene(target + ext);
        if (profile) checkProfile(slug, text, saved);
        assert.deepEqual(meaning(scene), meaning(saved), 'Rebuilt scene differs from ' + target + ext);
      }
    } else {
      assert.match(await readFile(path, 'utf8'), /<svg\b/);
    }
    outputs.push([path, target + ext]);
  }
  if (write) {
    await mkdir(dirname(target), { recursive: true });
    for (const [file, dest] of outputs) await copyFile(file, dest);
  }
  console.log((write ? 'Saved ' : 'Verified ') + slug);
}

try {
  // Bound concurrent browser sessions on developer laptops and CI.
  const queue = selected.values();
  const failures = [];
  async function worker() {
    for (const input of queue) {
      try {
        await build(input);
      } catch (error) {
        console.error(input.slug, error.stderr || error.message);
        failures.push(input.slug);
      }
    }
  }
  await Promise.all([worker(), worker()]);
  assert.deepEqual(failures, [], 'Failed examples: ' + failures.join(', '));
  console.log(selected.length + ' editable examples built.');
} finally {
  await rm(scratch, { recursive: true, force: true });
}
