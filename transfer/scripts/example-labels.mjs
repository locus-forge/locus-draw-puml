// A native SVG may wrap one label differently when the host substitutes a font.
// The transfer assigns each run an ID such as link:a->b/label or link:a->b/label-2.
// Keep the owning object, role and reading order. Legacy scene IDs stay literal.
export function exampleLabels(elements) {
  const labels = new Map();
  for (const element of elements) {
    if (element.type !== 'text') continue;
    const id = element.customData?.plantuml ? element.id.replace(/-\d+$/u, '') : element.id;
    const text = (element.originalText ?? element.text).replace(/\s+/gu, ' ').trim();
    labels.set(id, labels.has(id) ? labels.get(id) + ' ' + text : text);
  }
  return labels;
}
