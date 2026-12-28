import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, extname, join, posix, resolve } from 'node:path';
import test from 'node:test';
import { readPreview } from '../../scripts/catalog/render.mjs';

const read = path => readFileSync(path, 'utf8');
const entries = JSON.parse(read('docs/catalog/catalog.json')).examples;
const index = read('examples/README.md');
const inventory = readdirSync('examples', { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile())
  .map(entry => join(entry.parentPath, entry.name).replaceAll('\\', '/'));

test('the editable index covers each native source and every additional example exactly once', () => {
  const expected = new Set(['examples/README.md']);
  const add = (file) => {
    const link = posix.relative('examples', file);
    assert.equal(index.split('](' + link + ')').length, 2, 'Expected one link to ' + file);
    if (file.startsWith('examples/')) expected.add(file);
  };
  for (const { slug, guidePath, sourcePath, pngPath } of entries) {
    for (const path of [guidePath, sourcePath, pngPath]) add(path);
    add('examples/catalog/' + slug + '.excalidraw');
    add('examples/catalog/' + slug + '.png');
  }
  const sources = inventory.filter(file => file.endsWith('.puml'));
  assert.equal(sources.length, 21);
  for (const path of sources) {
    add(path);
    add(path.replace(/\.puml$/, '.excalidraw'));
    add(path.replace(/\.puml$/, '.png'));
    for (const [, include] of read(path).matchAll(/^!include ([^<\s]\S*)$/gm)) {
      assert.equal(resolve(dirname(path), include), resolve('transfer/assets/locus-map.puml'), path);
      assert.match(read('transfer/assets/locus-map.puml'), /procedure LM_Rel/);
    }
  }
  add('examples/transfer/fragment.svg');
  assert.deepEqual(inventory.sort(), [...expected].sort(), 'Check for orphaned or missing examples');
});

test('all saved diagrams contain real shapes and resolve their own arrow, label and image references', () => {
  for (const path of inventory) {
    if (extname(path) === '.png') readPreview(path);
    if (extname(path) !== '.excalidraw') continue;
    const scene = JSON.parse(read(path));
    assert.equal(scene.type, 'excalidraw', path);
    const ids = new Set(scene.elements.map(item => item.id));
    assert(ids.size > 0 && ids.size === scene.elements.length, path);
    const unusedFiles = new Set(Object.keys(scene.files));
    for (const item of scene.elements) {
      assert(!item.isDeleted, path + ': deleted element ' + item.id);
      assert(item.id && Number.isFinite(item.x) && Number.isFinite(item.y), path);
      const links = [item.containerId, item.startBinding?.elementId, item.endBinding?.elementId,
        ...(item.boundElements ?? []).map(bound => bound.id)];
      for (const id of links) if (id != null) assert(ids.has(id), path + ': missing ' + id);
      if (item.type === 'image') {
        assert(scene.files[item.fileId], path);
        unusedFiles.delete(item.fileId);
      }
    }
    assert.deepEqual([...unusedFiles], [], 'Unused image in ' + path);
  }
});

test('the booking example retains the two named rectangles and their bound request', () => {
  const { elements } = JSON.parse(read('examples/transfer/booking.excalidraw'));
  const find = name => elements.find(item => item.customData?.plantuml?.name === name);
  assert(elements.some(item => item.type === 'arrow'
    && item.startBinding?.elementId === find('form').id && item.endBinding?.elementId === find('api').id));
  assert(elements.some(item => item.text === 'Reserve seat'));
});

test('the C4 worker has equal peer rectangles and passes the message down to the external gateway', () => {
  const { elements } = JSON.parse(read('examples/catalog/c4-component.excalidraw'));
  const frame = name => {
    const item = elements.find(e => e.type === 'rectangle' && e.customData?.plantuml?.name === name);
    assert(item, 'Missing rectangle for ' + name);
    return item;
  };
  const peers = ['job_input', 'formatter', 'delivery_adapter'].map(id => frame('notifications.worker.' + id));
  const worker = frame('notifications.worker');
  const system = frame('notifications');
  const gateway = frame('sms_gateway');
  for (const peer of peers) {
    assert.equal(peer.roundness, null);
    assert.equal(peer.width, peers[0].width);
    assert.equal(peer.height, peers[0].height);
    assert(peer.y >= worker.y && peer.y + peer.height <= worker.y + worker.height);
    assert(peer.x >= worker.x && peer.x + peer.width <= worker.x + worker.width);
  }
  assert(gateway.y > system.y + system.height);
  const arrows = elements.filter(item => item.type === 'arrow');
  assert.equal(arrows.length, 3);
  for (const [index, from] of peers.entries()) {
    const to = peers[index + 1] ?? gateway;
    assert(to.y > from.y + from.height, from.id + ' should precede ' + to.id);
    assert(arrows.some(arrow => arrow.startBinding?.elementId === from.id && arrow.endBinding?.elementId === to.id));
  }
});
