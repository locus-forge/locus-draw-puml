// The editable examples depend on Draw, unlike the gallery's native previews.
import assert from 'node:assert/strict';
import { catalogIconForFile } from '@locus-forge/locus-draw/assets/browser';
import { parsePlantumlSource } from '@locus-forge/locus-draw-puml-transfer/source';

export function checkProfile(slug, text, scene) {
  const { source } = parsePlantumlSource(text);
  assert.equal(source.profile, slug === 'node-appearance' ? 'editorial-v2' : slug, slug);
  const find = id => scene.elements.find(item => item.id === id);
  const tinted = slug === 'c4-modern-v2' || slug === 'editorial-v4';
  if (tinted) {
    const role = find('lm:node:build:type');
    if (slug === 'c4-modern-v2') assert.equal(role?.text, '[Component: Node.js]', slug);
    else assert.equal(role, undefined, slug);
  }
  if (['editorial-v2', 'editorial-v3', 'c4-modern-v1', 'node-appearance'].includes(slug)) {
    assert.equal(find('lm:edge:publish:label')?.text.replace(/\s+/gu, ' '), 'Checks pass', slug);
    assert.match(source.relations.find(edge => edge.id === 'publish')?.details ?? '', /quality checks/, slug);
  }

  const nodes = source.nodes.filter(node => node.iconId);
  if (tinted || slug === 'node-appearance') assert.equal(nodes.length, 2, slug);
  const files = new Set();
  for (const node of nodes) {
    const image = find('lm:node:' + node.id + ':icon-image');
    const label = slug + ' icon for ' + node.id;
    assert.equal(image?.type, 'image', label);
    const icon = catalogIconForFile(image.fileId);
    assert.equal(icon?.id, node.iconId, label);
    const file = scene.files[image.fileId];
    assert.equal(file?.mimeType, 'image/svg+xml', label);
    files.add(image.fileId);
    if (tinted) {
      assert.match(icon.ink, /^#[0-9a-f]{6}$/u, label);
      const svg = Buffer.from(file.dataURL.split(',')[1], 'base64').toString('utf8');
      assert.ok(svg.includes('stroke="' + icon.ink + '"'), label);
    } else assert.equal(icon.ink, undefined, label);
  }
  assert.deepEqual(Object.keys(scene.files).sort(), [...files].sort(), slug);
}
