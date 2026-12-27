import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parsePlantumlSource, printPlantumlPreview, printPlantumlSource, type DiagramSource } from '../../src/source/index.js';

function diagram(profile: DiagramSource['profile'], ...body: string[]) {
  return [
    '@startuml review', '!include <C4/C4_Component>', '!include artifacts/locus-map.puml',
    `LM_Profile("${profile}")`, 'title Review', ...body, '@enduml',
  ].join('\n');
}

function roundTrip(text: string) {
  const { source, diagnostics } = parsePlantumlSource(text);
  expect(diagnostics).toEqual([]);
  const printed = printPlantumlSource(source);
  const again = parsePlantumlSource(printed).source;
  expect(again).toEqual(source);
  expect(printPlantumlSource(again)).toBe(printed);
  return { source, printed };
}

function expectFailure(text: string, code: string, line: number) {
  const sourcePath = 'review.puml';
  expect(() => parsePlantumlSource(text, { sourcePath })).toThrowError(expect.objectContaining({
    diagnostics: expect.arrayContaining([expect.objectContaining({ code, line, sourcePath })]),
  }));
}

it('preserves decisions and locates repeated, unknown or incompatible targets at the annotation', () => {
  const text = diagram('editorial-v3',
    'Component(gate, "Accept changes?", $tags="proposed")', 'ContainerDb(store, "Archive")',
    'Component(report, "Report", $tags="artifact")', 'System_Ext(tool, "Publisher")', 'LM_Decision(gate)');
  const { source, printed } = roundTrip(text);
  expect(source.nodes[0]).toMatchObject({ id: 'gate', kind: 'decision', status: 'proposed' });
  expect(printed).toContain('LM_Decision(gate)');
  expectFailure(text.replace('editorial-v3', 'editorial-v2'), 'PROFILE_KIND', 10);
  expectFailure(text.replace('LM_Decision(gate)', 'LM_Decision(missing)'), 'LM_TARGET_UNKNOWN', 10);
  expectFailure(text.replace('@enduml', 'LM_Decision(gate)\n@enduml'), 'LM_DUPLICATE', 11);
  for (const id of ['store', 'report', 'tool'])
    expectFailure(text.replace('LM_Decision(gate)', `LM_Decision(${id})`), 'PROFILE_KIND', 10);
});

const appearance = [
  ['LM_Icon', 'iconId', 'data_data_quality_check_02-11'],
  ['LM_Badge', 'badge', 'verification in progress'],
  ['LM_NodeShape', 'shape', 'hexagon'],
] as const;

it.each(['editorial-v2', 'editorial-v3', 'c4-modern-v1'] as const)('keeps sparse and combined appearance fields in %s', profile => {
  for (const fields of [...appearance.map(item => [item]), appearance]) {
    const calls = fields.map(([name, , value]) => `${name}(gate, "${value}")`);
    const { source, printed } = roundTrip(diagram(profile, 'Component(gate, "Verify")', ...calls));
    const { iconId, badge, shape } = source.nodes[0];
    expect({ iconId, badge, shape }).toEqual(Object.fromEntries(fields.map(([, field, value]) => [field, value])));
    for (const call of calls) expect(printed).toContain(call);
  }
});

it.each(appearance)('rejects duplicate and unknown %s targets on the offending line', (name, _, value) => {
  const call = `${name}(gate, "${value}")`;
  const node = 'Component(gate, "Verify")';
  expectFailure(diagram('editorial-v2', node, call, call), 'LM_DUPLICATE', 8);
  expectFailure(diagram('editorial-v2', node, call.replace('(gate,', '(missing,')), 'LM_TARGET_UNKNOWN', 7);
});

it('keeps the task title, description, compact tag, tone and separate outcome', () => {
  const title = 'Review the saved parcel records and explain when each destination first became available';
  const { source, printed } = roundTrip(diagram('task-card-v1',
    `Component(review, "${title}", "Ready", "Check saved destinations.", $tags="compact")`,
    'LM_Tag(review, "JOB-12")', 'LM_Tone(review, "positive")', 'LM_Outcome(review, "Report missing dates.")',
    'LM_Cell(review, 0, 0)'));
  expect(source.nodes[0]).toMatchObject({
    label: title, technology: 'Ready', body: 'Check saved destinations.', size: 'compact',
    tag: 'JOB-12', tone: 'positive', outcome: 'Report missing dates.',
  });
  expect(printed).toContain('$tags="compact"');
  expect(printed).toContain('LM_Tag(review, "JOB-12")');
  expect(printed).toContain('LM_Tone(review, "positive")');
  expect(printed).toContain('LM_Outcome(review, "Report missing dates.")');
});

it.each([true, false])('round-trips the boolean card anatomy flag %s with the legend position', enabled => {
  const { source, printed } = roundTrip(diagram('editorial-v5', 'LM_Language(ru)',
    `LM_Legend("Ключ", "bottom-right", $mode="auto", $cardAnatomy="${enabled}")`, 'Container(app, "Client")'));
  expect(source.language).toBe('ru');
  expect(source.page?.legend).toMatchObject({ mode: 'auto', title: 'Ключ', position: 'bottom-right', cardAnatomy: enabled });
  expect(printed).toContain(`$cardAnatomy="${enabled}"`);
});

it('refuses to lose JSON width controls or custom legend copy in canonical text but allows a preview', () => {
  const base = parsePlantumlSource(diagram('editorial-v5', 'Component(api, "API")')).source;
  const anatomy = { title: 'Anatomy key', slots: ['Card Title', '[Kind]', 'Purpose text'], note: 'Dashed outline = planned' };
  for (const input of [
    { ...base, profile: 'task-card-v1', nodes: [{ ...base.nodes[0], width: 440 }] },
    { ...base, nodes: [{ ...base.nodes[0], width: 320 }] },
    { ...base, layout: { mode: 'auto', cardWidthPolicy: { mode: 'fit-title', maxWidth: 512 } } },
    { ...base, page: { legend: { mode: 'auto', cardAnatomy: anatomy } } },
  ]) {
    expect(() => printPlantumlSource(input)).toThrowError(expect.objectContaining({
      diagnostics: expect.arrayContaining([expect.objectContaining({ code: 'TEXT_NOT_REPRESENTABLE' })]),
    }));
    expect(printPlantumlPreview(input)).toContain('Component(api, "API")');
  }
});

it('keeps editorial profile, accent, sizes, rounded routing and grid gaps in canonical text', () => {
  const { source, printed } = roundTrip(diagram('editorial-v2',
    'Component(api, "Accept", $tags="accent+extra-wide")', 'Component(worker, "Process", $tags="wide")',
    'Rel(api, worker, "sends")', 'LM_Cell(api, 0, 0)', 'LM_Cell(worker, 0, 1)',
    'LM_GridGap(96, 80)', 'LM_LineShape(rounded)'));
  expect(source.accent).toBe('api');
  expect(source.nodes.map(node => node.size)).toEqual(['extra-wide', 'wide']);
  expect(source.layout).toMatchObject({ mode: 'grid', gap: [96, 80], routing: 'rounded' });
  expect(printed).toContain('LM_Profile("editorial-v2")');
  expect(printed).toContain('$tags="accent+extra-wide"');
  expect(printed).toContain('LM_LineShape(rounded)');
});

it('allows the same tone on different cards', () => {
  const { source } = roundTrip(diagram('editorial-v2', 'Component(api, "API")', 'Person(analyst, "Analyst")',
    'LM_Tone(api, "negative")', 'LM_Tone(analyst, "negative")'));
  expect(source.nodes.map(node => node.tone)).toEqual(['negative', 'negative']);
});

it.each(['profiles/c4-reference-v1', 'legacy/c4'])('round-trips the shipped %s declarations without warnings', example => {
  const { source } = roundTrip(readFileSync(new URL(`../../../examples/${example}.puml`, import.meta.url), 'utf8'));
  expect(source.profile).toBe('c4-reference-v1');
  expect(source.nodes.some(node => node.kind === 'person')).toBe(true);
});

it.each(['c4-modern-v1', 'c4-modern-v2', 'editorial-v4'] as const)('preserves decision badges and parallel relation ports in %s', profile => {
  const { source } = roundTrip(diagram(profile,
    'skinparam linetype ortho', 'Component(gate, "Approved?")', 'Component(report, "Report", $tags="artifact")',
    'LM_Decision(gate)', 'LM_Badge(gate, "Review")', 'LM_Rel("publish", gate, report, "Pass", $tags="accent")',
    'LM_Rel("observe", gate, report, "Observe", $tags="muted+dashed")', 'LM_Condition("publish", "Checks passed")',
    'LM_Ports("publish", "right 0.18", "left 0.18")', 'LM_Ports("observe", "right 0.82", "left 0.82")'));
  expect(source.profile).toBe(profile);
  expect(source.nodes[0]).toMatchObject({ kind: 'decision', badge: 'Review' });
  expect(source.relations).toMatchObject([
    { id: 'publish', condition: 'Checks passed', colour: 'accent', ports: { from: { at: 0.18 }, to: { at: 0.18 } } },
    { id: 'observe', colour: 'muted', line: 'dashed', ports: { from: { at: 0.82 }, to: { at: 0.82 } } },
  ]);
});
