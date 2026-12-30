import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, extname, join, posix, resolve } from 'node:path';
import test from 'node:test';
import { readPreview } from '../../scripts/catalog/render.mjs';
import { exampleLabels } from '../../transfer/scripts/example-labels.mjs';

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

// WCAG relative luminance for the solid colors exported by the C4 examples.
function luminance(color) {
  assert.match(color, /^#[0-9a-f]{6}$/i);
  const [r, g, b] = color.slice(1).match(/../g).map(channel => {
    const value = Number.parseInt(channel, 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test('custom C4 legends remain readable after the library sets white text on a transparent fill', () => {
  for (const slug of ['c4-context', 'c4-container', 'c4-component']) {
    const { elements } = JSON.parse(read(`examples/catalog/${slug}.excalidraw`));
    const key = elements.find(e => e.id === 'legend:1/shape');
    const labels = elements.filter(e => e.id.startsWith('legend:') && e.type === 'text');
    assert(key && labels.length, slug);
    const background = luminance(key.backgroundColor);
    for (const label of labels) {
      const ink = luminance(label.strokeColor);
      assert((background + 0.05) / (ink + 0.05) >= 4.5, slug + ': ' + label.text);
    }
  }
});

test('the reservation exchange keeps the API between the client and Inventory', () => {
  const { elements } = JSON.parse(read('examples/catalog/sequence.excalidraw'));
  const labels = exampleLabels(elements);
  const participants = new Map(elements.map(e => [e.id, e.customData?.plantuml?.name]));
  const arrows = elements.filter(e => e.type === 'arrow');
  // This exchange has calls and replies only. An open tip would imply an asynchronous send.
  for (const arrow of arrows) assert.equal(arrow.endArrowhead, 'triangle', arrow.id);
  const messages = arrows.map(arrow => [
    participants.get(arrow.startBinding.elementId), participants.get(arrow.endBinding.elementId),
    arrow.strokeStyle, labels.get(arrow.id.replace('/arrow', '/label')),
  ]);
  assert.deepEqual(messages, [
    ['client', 'reservation_api', 'solid', '1 Reserve seat'],
    ['reservation_api', 'inventory', 'solid', '2 Hold seat'],
    ['inventory', 'reservation_api', 'dotted', '3 Hold token'],
    ['reservation_api', 'inventory', 'solid', '4 Confirm hold (hold token)'],
    ['inventory', 'reservation_api', 'dotted', '5 Confirmed'],
    ['reservation_api', 'client', 'dotted', '6 Reservation number'],
  ]);
});

test('the permit scenario reuses the context, with email only in the approved branch', () => {
  const context = exampleLabels(JSON.parse(read('examples/catalog/c4-context.excalidraw')).elements);
  const { elements } = JSON.parse(read('examples/catalog/c4-dynamic.excalidraw'));
  const labels = exampleLabels(elements);
  for (const alias of ['visitor', 'portal', 'identity', 'mail']) {
    const role = labels.get(`participant:${alias}/head`);
    assert(role && context.get(`entity:${alias}/text`).includes(role), alias);
  }
  const email = elements.find(e => e.id === 'message:portal->mail/arrow');
  assert.equal(email.endArrowhead, 'arrow');
  assert.equal(email.endBinding.elementId, 'participant:mail/lifeline');
  // Each else belongs to its enclosing fragment. Screen position cannot establish concurrency.
  const source = read('skills/locus-draw-puml/assets/types/c4-dynamic/plantuml.puml');
  const [approved, rejected] = source.split('else No match');
  assert.match(approved, /alt Identity verified\s+portal -> portal : Issue permit\s+par Browser response/);
  assert.match(approved, /portal --> visitor : Printable permit\s+else Email dispatch\s+portal ->> mail : Queue permit email/);
  assert.match(approved, /note over mail : Delivery unconfirmed\s+end\s*$/);
  assert.match(rejected, /^\s+portal --> visitor : Request rejected\s+end\s+legend/);
});
