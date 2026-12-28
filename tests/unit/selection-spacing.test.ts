import { describe, it, expect, vi } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import { runSelectionTool, type SelectionTarget } from '@agent/selection';
import { savedSelection } from '@agent/selection-focus';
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
    ['How much padding is at the top and bottom of this section on a phone? Explain only.', 'vertical', 390],
    ['What is the left and right padding on mobile?', 'horizontal', 390],
    ['How much padding does this section have on both sides on a tablet?', 'horizontal', 834],
    ['How much top and bottom padding is there on desktop?', 'vertical', 1280],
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
    'How much padding is at the top of this section on mobile?',
    'How much padding does this section have on either side of the image on a tablet?',
    'How much padding is at the left and right of the title on mobile?',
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
    ['Please give this section a little more breathing room above and below on tablets.', 'tablet', 'paddingBlock', 'larger'],
    ['Put a 13px margin above this section on phones.', 'phone', 'marginBlockStart', '13px'],
    ['Put a 1rem margin below the section on tablets.', 'tablet', 'marginBlockEnd', '1rem'],
    ['For mobile, set the padding on both sides to 16px.', 'phone', 'paddingInline', '16px'],
    ['At tablet size make the left and right padding 26px.', 'tablet', 'paddingInline', '26px'],
    ['Can you cut down the vertical padding on mobile?', 'phone', 'paddingBlock', 'smaller'],
    ['Could you cut down on side padding on tablets?', 'tablet', 'paddingInline', 'smaller'],
    ['Phones only: give the bottom margin 2rem.', 'phone', 'marginBlockEnd', '2rem'],
    ['Reduce the side padding for phones without changing desktop.', 'phone', 'paddingInline', 'smaller'],
    ['I want a bit more horizontal padding at every screen size.', 'base', 'paddingInline', 'larger'],
    ['On mobile, can you get rid of the left and right padding?', 'phone', 'paddingInline', '0px'],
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
    [
      'On phones, could you trim the whitespace inside the top and bottom of this section? Leave larger screens alone.',
      'phone',
      'paddingBlock',
      'smaller'
    ],
    [
      'When someone reads on a tablet, I want a bit more room inside the left and right edges of this section. Keep desktop and phones the same.',
      'tablet',
      'paddingInline',
      'larger'
    ],
    ['Phone padding: 23px above and below the content, please.', 'phone', 'paddingBlock', '23px'],
    ['Tablet horizontal padding: 2rem.', 'tablet', 'paddingInline', '2rem'],
    ['Can you increase the space inside the left and right edges of the section on my phone?', 'phone', 'paddingInline', 'larger'],
    [
      'On a phone, give this section a little less white space inside the top and bottom. Keep tablets unchanged.',
      'phone',
      'paddingBlock',
      'smaller'
    ],
    ['When I read on mobile, I want more vertical padding.', 'phone', 'paddingBlock', 'larger'],
    ['Tablet padding: 1.25rem left and right. Keep phones and desktop as is.', 'tablet', 'paddingInline', '1.25rem'],
    ['Could you please trim the top and bottom padding on tablets?', 'tablet', 'paddingBlock', 'smaller']
  ])('keeps the requested sides and all unaffected screens in %s', (text, scope, property, value) => {
    const { read, target } = site({ base: { paddingBlock: '48px', paddingInline: '16px' } });
    expect(read(text)).toEqual({ name: 'set_selected_style', target, revision: 7, scope, property, value });
  });
  it.each([
    'When someone reads on a tablet, I want more space between the left and right cards.',
    'On mobile trim the whitespace above and below the product details.',
    'Could you reduce vertical padding on tablets? Also hide the heading.',
    'Phone padding: 23px above and below the content. Leave mobile unchanged.',
    'Phone padding: 23px above and below the caption.',
    'On tablets, leave phones alone and change the columns.',
    'On phones, reduce the vertical padding. Keep the top padding the same.',
    'Trim the space inside the top and bottom of each product card on phones.',
    'Phone padding: 23px left and right on tablets.',
    'Tablet horizontal padding: 2rem. Keep tablets and phones unchanged.',
    'Trim the vertical padding at all sizes. Keep desktop unchanged.',
    'On tablets reduce horizontal padding. Keep larger screens and the cards the same.',
    'Increase the inside gap on phones, please.',
    'Reduce side padding on phones without changing phones.',
    'Reduce side padding on every screen size without changing desktop.',
    'Phones only: give the top margin of the photo 12px.',
    'Phones only: give the top margin another 12px.',
    'On tablet, put a 16px margin above this section and its title.',
    'Can you cut down the vertical padding on mobile by 3px?',
    'Get rid of the padding on both sides of each card on phones.',
    'Put a 12px margin above this section on mobile. Keep phones unchanged.',
    'Put a 12px margin above this section without changing mobile.',
    'Cut down the side padding on phones without changing the background.',
    'Decrease horizontal padding on phones by 1rem.',
    'Do you think we should trim the vertical padding on tablets?',
    'Reduce vertical padding on mobile?',
    'On phones, could you trim the vertical padding by 10%?',
    'Could you trim the whitespace inside the top and bottom edges of this picture on tablets?',
    'Could you trim the top and bottom of my phone picture?',
    'Leave the desktop alone. Trim vertical padding on desktop.',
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
  it('uses a small linked offset when tablet padding follows a site rule above the scale', async () => {
    const { inspectLayout, run, apply, report } = editor('Increase vertical padding on tablets.');
    inspectLayout.mockImplementation(async (_, width) => {
      const r = report(width);
      const first = r.targets[0].elements[0];
      first.computed.paddingBlockStart = first.computed.paddingBlockEnd = 44.8 + width / 20 + 'px';
      return r;
    });
    const result = await run();
    expect(result.ok).toBe(true);
    expect(result.content).toMatchObject({ spacing: '8px', adjust: 'larger', scope: 'tablet', property: 'paddingBlock' });
    expect(apply).toHaveBeenCalledWith(
      [expect.objectContaining({ scope: 'tablet', property: 'paddingBlock', value: 'calc(var(--so-space-section) + var(--so-space-xs))' })],
      7,
      expect.any(String),
      'one'
    );
    const focus = site().read('Increase vertical padding on tablets.')!;
    expect(savedSelection(focus, result.content)).toContain('by 8px on tablets');
    expect(savedSelection(focus, { ...result.content, adjust: 'smaller' })).toBeUndefined();
  });
  it('keeps the page gutter fluid rather than doubling it on narrow phones', () => {
    const { state, read } = site();
    const focus = read('Increase horizontal padding at all sizes.')!;
    const also = read('Reduce horizontal padding at all sizes.')!;
    const current = [320, 390, 767, 768, 834, 1023, 1024, 1280, 1440, 1920].map((w) => Math.min(40, 12.8 + w * 0.024));
    for (const [f, sign] of [
      [focus, '+'],
      [also, '-']
    ] as const)
      expect(spacingStep(state, f, current)).toEqual({
        css: 'calc(var(--so-container-gutter) ' + sign + ' var(--so-space-2xs))',
        by: '4px'
      });
  });
  it('does not invent a responsive token for an unrecognised rule or incomplete sample', () => {
    const { state, read } = site();
    const focus = read('Increase vertical padding on tablets.')!;
    for (const px of [
      [83.2, 86.5],
      [83.2, 86.9, 95.95],
      [95.95, 86.5, 83.2],
      [96, 96, 96]
    ])
      expect(spacingStep(state, focus, px)).toBeUndefined();
  });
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
