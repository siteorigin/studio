import { describe, it, expect, vi } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import { runSelectionTool, type SelectionTarget } from '@agent/selection';
import type { ToolHost } from '@agent/tool-host';
import { selectionSpacing, spacingStep, spacingQuestion, spacingAnswer } from '@agent/selection-spacing';
import type { InstanceNode, ResponsiveStyles } from '@shared/types';

function site(styles?: ResponsiveStyles) {
  const state = createStarterState('business', 'Small Rooms', false);
  const page = state.pages[state.site.homePageId];
  const node = page.nodes[page.rootIds[0]] as InstanceNode;
  if (styles) node.overrides = { root: styles };
  const target = { owner: { kind: 'page' as const, id: page.id }, nodeId: node.id };
  return { state, node, target, read: (text: string) => selectionSpacing(state, target, text, 7) };
}
describe('questions about section spacing', () => {
  it.each([
    ['How much space is there above and below this section on my phone?', 'vertical', 390],
    ['What’s causing all the space above and below this section on mobile? Only explain. Do not edit the site.', 'vertical', 390],
    ['What is the horizontal padding on tablets?', 'horizontal', 834],
    ['Why is there so much whitespace on the sides of this section on desktop?', 'horizontal', 1280],
    ['How much vertical padding does this section have on mobile? Leave it unchanged.', 'vertical', 390]
  ] as const)('identifies a single axis and width for %s', (text, axis, width) => {
    expect(spacingQuestion(text)).toEqual({ axis, width });
  });
  it.each([
    'How much space does this section have on phones?',
    'What is causing all the space above and below this section on mobile? Also change the title.',
    'How much vertical padding does this button have on mobile?',
    'What is the horizontal padding on tablets and desktop?',
    'How much vertical padding on the sides of this section on mobile?',
    'How much vertical padding is on desktop? Only explain the background.'
  ])('leaves broader questions to the model, %s', (text) => expect(spacingQuestion(text)).toBeUndefined());
  it('reports physical sides for a pending entrance and avoids adding margins to the measured overlap', async () => {
    const { target } = site();
    const host = {
      revision: () => 7,
      inspectLayout: async () => ({
        viewportWidth: 834,
        previewRevision: 7,
        targets: [
          {
            elements: [
              {
                visible: false,
                waitingForEntrance: true,
                computed: {
                  direction: 'rtl',
                  writingMode: 'horizontal-tb',
                  marginInlineStart: '5px',
                  marginInlineEnd: '-8px',
                  paddingInlineStart: '36px',
                  paddingInlineEnd: '12px'
                },
                layout: { left: { space: -8 }, right: { space: 12, paddingLeft: 6 } }
              }
            ]
          }
        ]
      })
    } as unknown as ToolHost;
    const result = await spacingAnswer(host, target, { axis: 'horizontal', width: 834 });
    expect(result).toContain('12px of padding at the left and 36px at the right');
    expect(result).toContain('overlaps by 8px');
    expect(result).toContain('12px away');
    expect(result).toContain('6px of padding');
    expect(result).toMatch(/entrance/i);
  });
});

describe('one responsive spacing edit', () => {
  it.each([
    ['Tighten the vertical padding on phones.', 'phone', 'paddingBlock', 'smaller'],
    ['On a tablet, increase the top and bottom padding.', 'tablet', 'paddingBlock', 'larger'],
    ['Give the section more room above and below on mobile.', 'phone', 'paddingBlock', 'larger'],
    ['This section has too much space above and below it on phones. Reduce it on phones only.', 'phone', 'paddingBlock', 'smaller'],
    ['Reduce the horizontal padding at all sizes.', 'base', 'paddingInline', 'smaller'],
    ['Put 21px of padding above and below this section on phones.', 'phone', 'paddingBlock', '21px'],
    ['Set the top margin to 14px on phones.', 'phone', 'marginBlockStart', '14px'],
    ['On mobile, make the left and right padding 1.25rem.', 'phone', 'paddingInline', '1.25rem'],
    ['Remove all padding above and below the content on phones.', 'phone', 'paddingBlock', '0px']
  ])('understands one request, %s', (text, scope, property, value) => {
    const { read, target } = site({ base: { paddingBlock: '48px', paddingInline: '16px' } });
    expect(read(text)).toEqual({
      name: 'set_selected_style',
      target,
      revision: 7,
      scope,
      property,
      value,
      ...(/\b(?:room|space)\b/.test(text) ? { checkGaps: true } : {})
    });
  });
  it.each([
    'Make the phone title smaller.',
    'Less space below this button on phones.',
    'Reduce the top and bottom padding of the cards on phones.',
    'On phones reduce the space above and below the picture.',
    'What should I do about the vertical padding on phones?',
    'Reduce vertical padding on phones and change the background.',
    'Do not reduce the vertical padding on mobile.',
    'Set the caption to “Reduce the vertical padding on phones.”',
    'Reduce padding above and below on mobile and on tablet.',
    'Reduce the vertical padding on desktop only.',
    'Reduce the vertical padding by 10px on mobile.',
    'Make the top margin -5px on phones.',
    'Keep more breathing room on phones.',
    'Set the top margin to 18em on phones.',
    'Move it down on mobile.',
    'Reduce the gap between the cards on small screens.',
    'Reduce the spacing above and below this section on phones. Check it afterwards.'
  ])('keeps the other tools for %s', (text) => {
    expect(site().read(text)).toBeUndefined();
  });
  it('leaves other targets and ambiguous sides alone', () => {
    const { state, target, node, read } = site({ phone: { paddingBlock: '10px', paddingBlockStart: '7px' } });
    const text = 'Reduce vertical padding on phones.';
    for (const patch of [{ partId: 'heading' }, { itemId: 'one' }, { nested: true }, { owner: { kind: 'shell' as const, id: 'header' } }])
      expect(selectionSpacing(state, { ...target, ...patch }, text, 7)).toBeUndefined();
    expect(read(text)).toBeUndefined();
    node.overrides = { root: { base: { paddingBlock: '32px' }, phone: { paddingBlock: '24px' } } };
    expect(read('Reduce vertical padding at all sizes.')).toBeUndefined();
    node.locked = true;
    expect(read(text)).toBeUndefined();
  });
  it('steps a site token and a literal through actual values, keeping the token link', () => {
    const { state, read } = site({ base: { paddingBlock: { token: 'space.lg' } }, phone: { paddingBlock: '12px' } });
    for (const [text, value] of [
      ['Reduce vertical padding on phones.', '8px'],
      ['Increase vertical padding on tablets.', '32px'],
      ['Reduce vertical padding on tablets.', '16px']
    ])
      expect(spacingStep(state, read(text)!)).toMatchObject({ css: value, token: expect.any(String) });
  });
  it('does not remove padding to reduce it, or make unsupported assumptions about an unknown value', () => {
    for (const val of ['2px', '0px', '2em', 'auto']) {
      const { state, read } = site({ phone: { paddingBlock: val } });
      const focused = read('Tighten the vertical padding on phones.');
      expect(focused && spacingStep(state, focused)).toBeUndefined();
    }
  });
});

// The narrowed menu is only a hint. Re-check the actual call, the selection,
// project revision, and each measurement before submitting anything.
function editor(text = 'Reduce vertical padding on phones.') {
  const { state, node, target, read } = site();
  const focus = read(text)!;
  const control = { revision: 7, target: target as SelectionTarget };
  const report = (width: number) => ({
    viewportWidth: width,
    previewRevision: 7,
    targets: [
      {
        visible: true,
        elements: [
          {
            visible: true,
            computed: {
              writingMode: 'horizontal-tb',
              paddingBlockStart: '64px',
              paddingBlockEnd: '64px',
              marginBlockStart: '0px',
              marginBlockEnd: '0px'
            },
            layout: { above: { space: 0 }, below: { space: 0 } }
          }
        ]
      }
    ]
  });
  const inspectLayout = vi.fn(async (_pageId: string, width: number): Promise<unknown> => report(width));
  const apply = vi.fn(async () => ({ ok: true, revision: 8 }));
  const host = {
    state: () => state,
    revision: () => control.revision,
    selection: () => control.target,
    selectionFocus: () => focus,
    inspectLayout,
    apply
  } as unknown as ToolHost;
  const run = (patch: Record<string, unknown> = {}) =>
    runSelectionTool('set_selected_style', { scope: focus.scope, property: focus.property, value: focus.value, ...patch }, host, 'one');
  return { node, control, inspectLayout, apply, report, run };
}
describe('verified section spacing', () => {
  it.each([
    { partId: 'root' },
    { partId: 'heading' },
    { child: 1 },
    { scope: undefined },
    { scope: 'tablet' },
    { property: 'marginBlockStart' },
    { value: '0px' },
    { value: 'larger' }
  ])('does not apply a different style than the offered request, %o', async (patch) => {
    const { run, apply, inspectLayout } = editor();
    expect((await run(patch)).ok).toBe(false);
    expect(inspectLayout).not.toHaveBeenCalled();
    expect(apply).not.toHaveBeenCalled();
  });
  it.each(['revision', 'part', 'element', 'lock'] as const)('rechecks the %s when a call returns', async (which) => {
    const { node, control, run, apply } = editor('Set vertical padding on phones to 19px.');
    if (which === 'revision') control.revision++;
    if (which === 'part') control.target = { ...control.target, partId: 'heading' };
    if (which === 'element') control.target = { ...control.target, nodeId: 'absent' };
    if (which === 'lock') node.locked = true;
    expect((await run()).ok).toBe(false);
    expect(apply).not.toHaveBeenCalled();
  });
  it.each(['revision', 'selection'] as const)('stops when %s changes while measuring', async (reason) => {
    const { inspectLayout, control, run, apply, report } = editor();
    inspectLayout.mockImplementationOnce(async (_, width) => {
      if (reason === 'revision') control.revision++;
      else control.target = { ...control.target, partId: 'heading' };
      return report(width);
    });
    expect((await run()).ok).toBe(false);
    expect(apply).not.toHaveBeenCalled();
  });
  it.each([
    'width',
    'stale',
    'omitted',
    'ambiguous',
    'hidden',
    'writing-mode',
    'unequal',
    'unresolved',
    'no step',
    'error',
    'edge',
    'listed error',
    'runtime'
  ] as const)('declines an inconclusive sample, %s', async (why) => {
    const { inspectLayout, run, apply, report } = editor();
    inspectLayout.mockImplementation(async (_, width) => {
      const r = report(width);
      const first = r.targets[0].elements[0];
      if (why === 'width') r.viewportWidth++;
      if (why === 'stale') r.previewRevision--;
      if (why === 'omitted') Object.assign(r.targets[0], { omittedElements: 1 });
      if (why === 'ambiguous') r.targets[0].elements.push(first);
      if (why === 'hidden') r.targets[0].visible = first.visible = false;
      if (why === 'writing-mode') first.computed.writingMode = 'vertical-rl';
      if (why === 'unequal') first.computed.paddingBlockEnd = '12px';
      if (why === 'unresolved') first.computed.paddingBlockEnd = first.computed.paddingBlockStart = 'inherit';
      if (why === 'no step' || (why === 'edge' && width === 320)) first.computed.paddingBlockStart = first.computed.paddingBlockEnd = '1px';
      if (why === 'error' && width === 767) return { error: 'Preview did not load.' };
      if (why === 'listed error') Object.assign(r, { runtimeErrors: ['Missing content'] });
      if (why === 'runtime') Object.assign(r, { runtimeErrorCount: 1 });
      return r;
    });
    expect((await run()).ok).toBe(false);
    expect(apply).not.toHaveBeenCalled();
  });
  it.each(['top margin', 'bottom margin', 'above', 'below'] as const)(
    'leaves ambiguous space alone when another rule contributes, %s',
    async (reason) => {
      const { inspectLayout, run, apply, report } = editor('Reduce the space above and below this section on mobile.');
      inspectLayout.mockImplementation(async (_, width) => {
        const r = report(width);
        const entry = r.targets[0].elements[0];
        if (reason === 'above' || reason === 'below') entry.layout[reason].space = 30;
        else if (reason === 'top margin') entry.computed.marginBlockStart = '16px';
        else entry.computed.marginBlockEnd = '16px';
        return r;
      });
      expect((await run()).ok).toBe(false);
      expect(apply).not.toHaveBeenCalled();
    }
  );
  it('preserves the direction across the full phone profile, including a pending entrance', async () => {
    const { inspectLayout, run, apply, report } = editor();
    inspectLayout.mockImplementation(async (_, width) => {
      const r = report(width);
      const first = r.targets[0].elements[0];
      if (width === 320) {
        r.targets[0].visible = first.visible = false;
        Object.assign(first, { waitingForEntrance: true });
        first.computed.paddingBlockStart = first.computed.paddingBlockEnd = '32px';
      }
      return r;
    });
    expect((await run()).ok).toBe(true);
    expect(inspectLayout.mock.calls.map(([, w]) => w).sort()).toEqual([320, 390, 767]);
    expect(apply).toHaveBeenCalledWith(
      [expect.objectContaining({ scope: 'phone', property: 'paddingBlock', value: { token: 'space.lg' } })],
      7,
      expect.any(String),
      'one'
    );
  });
});
