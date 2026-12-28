/** Geometry comparisons share the targets, mounts and measurements of inspect_layout. */
import { afterEach, expect, it, vi } from 'vitest';
import { closeRigs, rig } from './helpers/agent-gateway';

afterEach(closeRigs);

const operation = 'compare_layout';
const element = (x = 0, y = 0) => ({ visible: true, box: { x, y, width: 220, height: 80 } });
const hidden = { visible: false, box: null };
const report = (
  width: number,
  elements: Array<ReturnType<typeof element> & { textFlow?: unknown; computed?: unknown; layout?: unknown }> = [element()]
) => ({
  viewportWidth: width,
  documentWidth: width,
  documentHeight: 1600,
  targets: [{ visible: true, elements }]
});

async function project() {
  const r = await rig();
  const pageId = r.session.state.site.homePageId;
  const nodeId = r.session.state.pages[pageId].rootIds[0];
  const ref = { owner: { kind: 'page' as const, id: pageId }, nodeId };
  const input = { pageId: '/', refs: [ref], widths: [390, 767, 768, 1280] };
  const inspect = (options = {}, proposal?: unknown, signal?: AbortSignal) =>
    r.call('studio_read', { operation, proposal, input: { ...input, ...options } }, signal);
  const preview = async () => {
    const answer = await r.call('studio_edit', {
      mode: 'preview',
      changes: [{ operation: 'set_text', input: { target: ref, field: 'heading', text: 'Coastal walks from the pier' } }]
    });
    expect(answer.body.status).toBe('proposed');
    return answer.body.proposal;
  };
  const mount = vi.spyOn(r.studio, 'preparePage');
  const release = vi.spyOn(r.studio, 'releasePage');
  return { r, ref, pageId, input, inspect, preview, mount, release };
}

it('measures each snapshot once per width and reports only the prior boxes that differ', async () => {
  const { r, ref, pageId, inspect, preview, mount, release } = await project();
  const { state, revision } = r.session;
  const proposal = await preview();
  const saved: number[] = [];
  const proposed: number[] = [];
  r.studio.inspectPage = async ({ targets, width, pageId: id }, _signal, target) => {
    expect(id).toBe(pageId);
    expect(targets).toMatchObject([ref]);
    const base = target.state() === state;
    (base ? saved : proposed).push(width);
    const stacked = !base && width < 768;
    const row = report(width, [element(), stacked ? element(0, 96) : element(240)]);
    if (stacked) row.documentHeight += 96;
    if (width === 390 && !stacked) row.documentWidth = 460;
    return row;
  };
  const response = await inspect({ compare: 'saved' }, proposal);
  expect(response.body).toMatchObject({ pageId, proposal, proposalVersion: 1, comparedWithRevision: revision, refs: [ref] });
  const before = [
    [0, 0, 220, 80],
    [240, 0, 220, 80]
  ];
  const after = [
    [0, 0, 220, 80],
    [0, 96, 220, 80]
  ];
  expect(response.body.views).toEqual(
    [390, 767, 768, 1280].map((width) => ({
      width,
      documentWidth: width,
      viewport: width < 768 ? 'phone' : width === 768 ? 'tablet' : 'desktop',
      documentHeight: width < 768 ? 1696 : 1600,
      targets: width < 768 ? [{ ref: 1, boxes: after, before }] : [{ ref: 1, boxes: before }],
      changedRefs: width < 768 ? [1] : [],
      ...(width < 768 ? { heightBefore: 1600 } : {}),
      ...(width === 390 ? { widthBefore: 460 } : {})
    }))
  );
  expect(response.images).toBeUndefined();
  expect(saved).toEqual([390, 767, 768, 1280]);
  expect(proposed).toEqual(saved);
  expect(mount).toHaveBeenCalledTimes(2);
  expect(release).toHaveBeenCalledTimes(2);
  expect(r.session.state).toBe(state);
});

it('compares occupied lines independently of equal boxes and discards everything except the measurements', async () => {
  const { r, inspect, preview } = await project();
  const proposal = await preview();
  const wide = { widths: [211], lastLineWords: 4 };
  const narrow = { widths: [126, 50], lastLineWords: 1 };
  const flags: (boolean | undefined)[] = [];
  r.studio.inspectPage = async ({ width, computed }, _signal, target) => {
    flags.push(computed);
    const changed = target.state() !== r.session.state && width === 390;
    const textFlow = { ...(changed ? narrow : wide), words: 'private content' };
    return report(width, [{ ...element(), textFlow }]);
  };
  const { body } = await inspect({ widths: [390, 768], text: true, compare: 'saved' }, proposal);
  expect(flags).toEqual([true, true, true, true]);
  const boxes = [[0, 0, 220, 80]];
  expect(body.views).toEqual([
    expect.objectContaining({
      width: 390,
      changedRefs: [],
      targets: [{ ref: 1, boxes, text: [narrow], beforeText: [wide], textChanged: true }]
    }),
    expect.objectContaining({ width: 768, changedRefs: [], targets: [{ ref: 1, boxes, text: [wide], textChanged: false }] })
  ]);
  expect(JSON.stringify(body)).not.toContain('private content');
  const plain = await inspect({ widths: [390] });
  expect(flags.at(-1)).toBeUndefined();
  expect(plain.body.views).toEqual([expect.objectContaining({ targets: [{ ref: 1, boxes }] })]);
});

it('compares the requested computed styles across contexts even when the boxes are identical', async () => {
  const { r, inspect, preview } = await project();
  const proposal = await preview();
  const flags: (boolean | undefined)[] = [];
  r.studio.inspectPage = async ({ width, computed }, _signal, target) => {
    flags.push(computed);
    const phone = width === 390 && target.state() !== r.session.state;
    const styles = { fontSize: phone ? '16px' : '18px', fontWeight: '600', color: '#fff', backgroundImage: 'private path' };
    return report(width, [
      { ...element(), computed: styles },
      { ...element(230), computed: { ...styles, color: '#000' } }
    ]);
  };
  const { body } = await inspect({ widths: [390, 768], styles: ['fontSize', 'fontWeight'], compare: 'saved' }, proposal);
  expect(flags).toEqual([true, true, true, true]);
  expect(body.styleSets).toEqual([
    { id: 1, fontSize: '16px', fontWeight: '600' },
    { id: 2, fontSize: '18px', fontWeight: '600' }
  ]);
  const boxes = [
    [0, 0, 220, 80],
    [230, 0, 220, 80]
  ];
  expect(body.views).toEqual([
    expect.objectContaining({
      width: 390,
      changedRefs: [],
      targets: [{ ref: 1, boxes, styleIds: [1, 1], beforeStyleIds: [2, 2], stylesChanged: true }]
    }),
    expect.objectContaining({ width: 768, changedRefs: [], targets: [{ ref: 1, boxes, styleIds: [2, 2], stylesChanged: false }] })
  ]);
  expect(JSON.stringify(body)).not.toContain('private path');
  const plain = await inspect({ widths: [390] });
  expect(flags.at(-1)).toBeUndefined();
  expect(plain.body.styleSets).toBeUndefined();
  expect(plain.body.views).toEqual([expect.objectContaining({ targets: [{ ref: 1, boxes }] })]);
});

it('compares requested logical spacing independently of a fixed box and only asks the preview for those values', async () => {
  const { r, inspect, preview } = await project();
  const proposal = await preview();
  const styles = ['paddingBlockStart', 'paddingBlockEnd', 'marginBlockStart', 'marginBlockEnd'];
  const requested: unknown[] = [];
  r.studio.inspectPage = async ({ width, computed, styleFields }, _signal, target) => {
    requested.push({ computed, styleFields });
    const padding = target.state() !== r.session.state && width < 768 ? '17px' : '48px';
    return report(width, [
      {
        ...element(),
        computed: {
          paddingBlockStart: padding,
          paddingBlockEnd: padding,
          marginBlockStart: '8px',
          marginBlockEnd: '0px',
          boxSizing: 'border-box'
        }
      }
    ]);
  };
  const { body } = await inspect({ widths: [767, 768], styles, compare: 'saved' }, proposal);
  expect(requested).toEqual(Array(4).fill({ computed: true, styleFields: styles }));
  expect(body.styleSets).toEqual(
    ['17px', '48px'].map((padding, i) => ({
      id: i + 1,
      paddingBlockStart: padding,
      paddingBlockEnd: padding,
      marginBlockStart: '8px',
      marginBlockEnd: '0px'
    }))
  );
  expect(body.views).toMatchObject([
    { width: 767, changedRefs: [], targets: [{ styleIds: [1], beforeStyleIds: [2], stylesChanged: true }] },
    { width: 768, changedRefs: [], targets: [{ styleIds: [2], stylesChanged: false }] }
  ]);
  await inspect({ widths: [390], text: true });
  expect(requested.at(-1)).toEqual({ computed: true, styleFields: [] });
});

it('keeps incomplete style evidence distinct from an unchanged property and from text wrapping', async () => {
  const { r, inspect, preview } = await project();
  const proposal = await preview();
  const textFlow = { widths: [110], lastLineWords: 2 };
  const visible = { ...element(), textFlow };
  const computed = { display: 'grid', gridTemplateColumns: '100px 100px' };
  r.studio.inspectPage = async ({ width }, _signal, target) => {
    if (width === 768) return report(width, [visible]);
    const after = target.state() !== r.session.state;
    return report(width, [{ ...visible, computed: after ? { display: 'block' } : computed }]);
  };
  const { body } = await inspect(
    { widths: [390, 768], styles: ['display', 'gridTemplateColumns'], text: true, compare: 'saved' },
    proposal
  );
  expect(body.styleSets).toEqual([
    { id: 1, display: 'block', gridTemplateColumns: null },
    { id: 2, ...computed }
  ]);
  expect(body.views).toMatchObject([
    { targets: [{ styleIds: [1], beforeStyleIds: [2], stylesChanged: null, text: [textFlow], textChanged: false }] },
    { targets: [{ styleIds: [null], stylesChanged: null, textChanged: false }] }
  ]);
});

it('withholds shortened style values and never treats two long identical prefixes as a match', async () => {
  const { r, inspect, preview } = await project();
  const proposal = await preview();
  r.studio.inspectPage = async ({ width }) =>
    report(width, [
      { ...element(), computed: { fontFamily: 'a'.repeat(239) + '…' } },
      { ...element(), computed: { fontFamily: 'b'.repeat(241) } }
    ]);
  const { body } = await inspect({ widths: [390], styles: ['fontFamily'], compare: 'saved' }, proposal);
  expect(body.styleSets).toEqual([{ id: 1, fontFamily: null }]);
  expect(body.views).toMatchObject([{ targets: [{ styleIds: [1, 1], stylesChanged: null }] }]);
});

it('never counts missing text measurements as evidence of unchanged wrapping', async () => {
  const { r, inspect, preview } = await project();
  const proposal = await preview();
  const textFlow = { widths: [201], lastLineWords: 3 };
  r.studio.inspectPage = async ({ width }, _signal, target) => {
    const complete = target.state() === r.session.state && width === 390;
    return report(width, [complete ? { ...element(), textFlow } : element()]);
  };
  const { body } = await inspect({ widths: [390, 768], text: true, compare: 'saved' }, proposal);
  expect(body.views).toMatchObject([
    { targets: [{ text: [null], textChanged: null, beforeText: [textFlow] }] },
    { targets: [{ text: [null], textChanged: null }] }
  ]);
});

it('keeps hidden matches distinct from missing nodes and measures each requested width in order', async () => {
  const { r, ref, inspect, mount, release } = await project();
  const heading = { ...ref, partId: 'heading' };
  const frames = vi.fn(async ({ width }: { width: number }) => ({
    ...report(width),
    targets: [
      { visible: false, elements: [] },
      { visible: true, elements: [hidden, element(16, 200), hidden] }
    ]
  }));
  r.studio.inspectPage = frames;
  const { body } = await inspect({ refs: [ref, heading], widths: [1280, 390] });
  expect(body.refs).toEqual([ref, heading]);
  expect(body.views).toEqual(
    [1280, 390].map((width) => ({
      width,
      documentWidth: width,
      documentHeight: 1600,
      viewport: width === 390 ? 'phone' : 'desktop',
      targets: [
        { ref: 1, boxes: [] },
        { ref: 2, boxes: [null, [16, 200, 220, 80], null] }
      ]
    }))
  );
  expect(body).not.toHaveProperty('comparedWithRevision');
  expect(mount).toHaveBeenCalledTimes(1);
  expect(release).toHaveBeenCalledTimes(1);
  expect(frames).toHaveBeenCalledTimes(2);
});

it('refuses invalid widths, unknown addresses, wrong targets or absent proposals before starting a measurement', async () => {
  const { inspect, ref, mount } = await project();
  for (const invalid of [
    { refs: [] },
    { styles: [] },
    { styles: ['fontSize', 'fontSize'] },
    { styles: ['display', 'color', 'opacity', 'fontSize', 'fontWeight', 'textAlign', 'fontFamily', 'fontStyle', 'overflowX'] },
    { styles: ['--custom'] },
    { styles: ['backgroundImage'] },
    { styles: ['innerText'] },
    { refs: [{ ...ref, nodeId: 'n_missing' }] },
    { refs: [{ ...ref, owner: { kind: 'page', id: 'pg_other' } }] },
    { refs: [{ ...ref, itemId: 'it_unknown' }] },
    { refs: [ref, ref] },
    { pageId: '/not-found/' },
    { compare: 'saved' },
    { widths: [] },
    { widths: [239] },
    { widths: [2561] },
    { widths: [390, 390] },
    { widths: [300, 400, 500, 600, 700] }
  ])
    expect((await inspect(invalid)).isError, JSON.stringify(invalid)).toBe(true);
  expect(mount).not.toHaveBeenCalled();
});

it('rejects incomplete measurements instead of reporting unchanged bounds', async () => {
  const { r, inspect, preview, release } = await project();
  const proposal = await preview();
  const { state } = r.session;
  const wrong = [
    { error: 'This page went away.' },
    null,
    report(400),
    { ...report(390), targets: [] },
    { ...report(390), targets: [{ visible: true, elements: [{ ...element(), measured: false }] }] },
    { ...report(390), targets: [{ visible: true, elements: [{ ...hidden, visible: true }] }] },
    { ...report(390), targets: [{ visible: false, elements: [element()] }] },
    { ...report(390), targets: [{ visible: true, elements: [element()], omittedElements: 1 }] }
  ];
  for (const missing of wrong) {
    r.studio.inspectPage = async ({ width }, _signal, target) => (target.state() === state ? missing : report(width));
    const response = await inspect({ widths: [390], compare: 'saved' }, proposal);
    expect(response.isError, JSON.stringify(missing)).toBe(true);
    expect(response.body.message).toMatch(/starting revision.*390/i);
    expect(response.body).not.toHaveProperty('views');
  }
  expect(release).toHaveBeenCalledTimes(wrong.length * 2);
  expect(r.session.state).toBe(state);
});

it.each(['done', 'cancel', 'fail'] as const)(
  'uses the three measuring windows but keeps the mount until all of them settle, %s',
  async (outcome) => {
    const { r, inspect, release } = await project();
    const stop = new AbortController();
    const started: number[] = [];
    const finish = new Map<number, () => void>();
    r.studio.inspectPage = async ({ width }) => {
      started.push(width);
      if (width !== 1280) await new Promise<void>((resolve) => finish.set(width, resolve));
      if (width === 767 && outcome === 'fail') throw new Error('A measurement stopped.');
      return report(width);
    };
    const result = inspect({}, undefined, stop.signal);
    try {
      await vi.waitFor(() => expect(started).toEqual([390, 767, 768]));
      if (outcome === 'cancel') stop.abort();
      finish.get(767)!();
      finish.get(768)!();
      await new Promise((resolve) => setImmediate(resolve));
      expect(release).not.toHaveBeenCalled();
      finish.get(390)!();
      const reply = await result;
      if (outcome === 'done') {
        expect(started).toEqual([390, 767, 768, 1280]);
        expect(reply.body.views).toMatchObject(started.map((width) => ({ width })));
      } else {
        expect(started).toEqual([390, 767, 768]);
        expect(reply.isError).toBe(true);
        expect(reply.body).not.toHaveProperty('views');
      }
      expect(release).toHaveBeenCalledTimes(1);
    } finally {
      stop.abort();
      for (const complete of finish.values()) complete();
      await result;
    }
  }
);

it('releases the isolated page on cancellation without calling later widths', async () => {
  const { r, inspect, release } = await project();
  const stop = new AbortController();
  let count = 0;
  r.studio.inspectPage = async ({ width }) => {
    if (++count === 2) stop.abort();
    return report(width);
  };
  const response = await inspect({}, undefined, stop.signal);
  expect(response.isError).toBe(true);
  expect(response.body).not.toHaveProperty('views');
  expect(count).toBe(2);
  expect(release).toHaveBeenCalledTimes(1);
});

it('does not use a new page as evidence of its own earlier layout', async () => {
  const { r, inspect, mount } = await project();
  const pageId = 'pg_open';
  const owner = { kind: 'page', id: pageId };
  const opened = await r.call('studio_edit', {
    mode: 'preview',
    changes: [
      { operation: 'page.create', input: { pageId, title: 'Open day', route: '/open/' } },
      { operation: 'node.insert', input: { owner, newNodeId: 'n_plans', componentId: 'pricing.plans' } }
    ]
  });
  expect(opened.body.status, JSON.stringify(opened.body)).toBe('proposed');
  const options = { pageId: '/open/', refs: [{ owner, nodeId: 'n_plans' }], widths: [390] };
  expect((await inspect({ ...options, compare: 'saved' }, opened.body.proposal)).body.message).toMatch(/starting revision/);
  const check = await r.call('studio_read', {
    operation: 'check_responsive',
    proposal: opened.body.proposal,
    input: { pageId: options.pageId, compare: 'saved' }
  });
  expect(check.body.message).toMatch(/starting revision/);
  expect(mount).not.toHaveBeenCalled();
  r.studio.inspectPage = async ({ width }) => report(width);
  const current = await inspect(options, opened.body.proposal);
  expect(current.body).toMatchObject({ pageId, views: [{ width: 390 }] });
  expect(current.body).not.toHaveProperty('comparedWithRevision');
});

it('follows a specific timetable entry by the same markers as its screenshot', async () => {
  const { r, pageId, inspect, ref } = await project();
  const owner = ref.owner;
  const nodeId = 'n_timetable';
  const inserted = await r.call('studio_edit', {
    changes: [{ operation: 'node.insert', input: { owner, componentId: 'content.schedule', newNodeId: nodeId } }]
  });
  expect(inserted.body.status).toBe('applied');
  const { state } = r.session;
  const row = state.pages[pageId].nodes[nodeId];
  if (row.kind !== 'instance') throw new Error('Missing timetable');
  const list = state.components[row.definitionId].properties.items;
  if (list.type !== 'list') throw new Error('Not a list');
  const itemId = ((row.props.items ?? list.default) as { id: string }[])[0].id;
  const item = { owner, nodeId, itemId };
  const capture = vi.spyOn(r.studio, 'shoot');
  await r.call('studio_look', { pageId, target: item, widths: [390], measure: false });
  const target = capture.mock.calls[0][4]?.target;
  expect(target).toMatchObject({
    list: 'items',
    members: expect.arrayContaining([expect.objectContaining({ bind: 'items.title#' + itemId })])
  });
  const measured = vi.spyOn(r.studio, 'inspectPage').mockResolvedValue(report(390));
  expect((await inspect({ refs: [item], widths: [390] })).body).toMatchObject({ refs: [item], views: [{ width: 390 }] });
  expect(measured.mock.calls[0][0].targets).toEqual([target]);
  for (const wrong of [
    { ...item, itemId: 'some-other-id' },
    { ...item, itemId: '' },
    { ...item, partId: 'time' }
  ])
    expect((await inspect({ refs: [wrong], widths: [390] })).isError).toBe(true);
  expect(measured).toHaveBeenCalledTimes(1);
  expect(capture).toHaveBeenCalledTimes(1);

  // The time is a column-wide styling part, but its text belongs to one row.
  const field = { ...item, field: 'time' };
  const marker = { ctx: 'page:' + pageId, node: nodeId, items: '', list: 'items', bind: 'items.time#' + itemId };
  await r.call('studio_look', { pageId, target: field, widths: [390], measure: false });
  expect(capture.mock.calls[1]?.[4]?.target).toEqual(marker);
  const result = await inspect({ refs: [field], widths: [390], text: true });
  expect(result.body).toMatchObject({ refs: [field], views: [{ width: 390 }] });
  expect(measured.mock.calls[1][0].targets).toEqual([marker]);
  for (const invalid of [
    { owner, nodeId, field: 'time' },
    { ...field, partId: 'root' },
    { ...field, itemId: 'missing' },
    { ...field, field: 'items.time' },
    { ...field, field: 'missing' },
    { ...field, field: '' }
  ]) {
    expect((await inspect({ refs: [invalid], widths: [390] })).isError).toBe(true);
    expect((await r.call('studio_look', { pageId, target: invalid, widths: [390], measure: false })).isError).toBe(true);
  }
  expect(measured).toHaveBeenCalledTimes(2);
  expect(capture).toHaveBeenCalledTimes(2);
});

it('suggests a responsive padding adjustment only for a matching site rule at three or more widths', async () => {
  const { r, inspect } = await project();
  const widths = [768, 834, 1023];
  let discrepancy = 0;
  r.studio.inspectPage = async ({ width }) => {
    const px = 44.8 + width / 20 + (width === 834 ? discrepancy : 0) + 'px';
    return report(width, [
      {
        ...element(),
        computed: {
          writingMode: 'horizontal-tb',
          paddingBlockStart: px,
          paddingBlockEnd: px,
          marginBlockStart: '0px',
          marginBlockEnd: '0px'
        }
      }
    ]);
  };
  const values = async (sizes: number[]) => (await inspect({ widths: sizes, spacing: 'vertical' })).body.paddingSteps;
  const smaller = { token: 'space.3xl', css: '72px' };
  expect(await values(widths)).toEqual([
    { ref: 1, smaller, larger: { css: 'calc(var(--so-space-section) + var(--so-space-xs))', by: '8px' } }
  ]);
  expect(await values(widths.slice(0, 2))).toEqual([{ ref: 1, smaller }]);
  discrepancy = 0.1;
  expect(await values(widths)).toEqual([{ ref: 1, smaller }]);
});

it('compares the causes of vertical space and offers site tokens that work across all requested widths', async () => {
  const { r, preview, inspect, mount, release } = await project();
  const state = r.session.state;
  const proposal = await preview();
  const widths = [320, 390, 767];
  let calls = 0;
  r.studio.inspectPage = async ({ width, computed, styleFields }, _signal, target) => {
    calls++;
    expect(computed).toBe(true);
    expect(styleFields).toEqual(['paddingBlockStart', 'paddingBlockEnd', 'marginBlockStart', 'marginBlockEnd', 'writingMode', 'display']);
    const px = target.state() === state ? 80 : width === 320 ? 47 : 64.3;
    return report(width, [
      {
        ...element(),
        computed: {
          writingMode: 'horizontal-tb',
          paddingBlockStart: px + 'px',
          paddingBlockEnd: px + 'px',
          marginBlockStart: '6px',
          marginBlockEnd: '-2px',
          display: 'grid'
        },
        layout: { above: { element: 'not for the agent', space: 7, paddingBottom: 48 }, below: { space: -2, paddingTop: 32 } }
      }
    ]);
  };
  const { body } = await inspect({ widths, spacing: 'vertical', styles: ['display', 'writingMode'], compare: 'saved' }, proposal);
  expect(body).toMatchObject({
    spacingAxis: 'vertical',
    paddingSteps: [{ ref: 1, smaller: { token: 'space.xl', css: '32px' }, larger: { token: 'space.3xl', css: '72px' } }]
  });
  expect(body.styleSets).toEqual([{ id: 1, display: 'grid', writingMode: 'horizontal-tb' }]);
  expect(body.views).toMatchObject(
    widths.map((width, i) => {
      const size = i === 0 ? 47 : 64.3;
      const rest = { margin: [6, -2], separation: [7, -2], facingPadding: [48, 32] };
      return {
        width,
        targets: [
          {
            spacing: [{ padding: [size, size], ...rest }],
            beforeSpacing: [{ padding: [80, 80], ...rest }],
            spacingChanged: true,
            stylesChanged: false
          }
        ],
        changedRefs: []
      };
    })
  );
  expect(JSON.stringify(body)).not.toContain('not for the agent');
  expect(calls).toBe(6);
  expect(mount).toHaveBeenCalledTimes(2);
  expect(release).toHaveBeenCalledTimes(2);
});

it('reads left and right in physical order for RTL, leaves unmatched boxes unknown and keeps asymmetric padding', async () => {
  const { r, inspect } = await project();
  r.studio.inspectPage = async ({ width }) => {
    const pending = width === 390;
    const styles = {
      direction: 'rtl',
      writingMode: 'horizontal-tb',
      paddingInlineStart: '22px',
      paddingInlineEnd: '12px',
      marginInlineStart: '1px',
      marginInlineEnd: '2px'
    };
    const item = {
      ...element(),
      visible: !pending,
      waitingForEntrance: pending ? true : undefined,
      computed: styles,
      layout: { left: { space: 0, paddingRight: 9 }, right: { space: 10 } }
    };
    return {
      ...report(width),
      targets: [
        {
          visible: !pending,
          elements: pending ? [item] : [item, { ...element(), computed: { ...styles, writingMode: 'vertical-rl' } }, hidden]
        }
      ]
    };
  };
  const { body } = await inspect({ widths: [390, 834], spacing: 'horizontal' });
  const values = { padding: [12, 22], margin: [2, 1], separation: [0, 10], facingPadding: [9, 0] };
  expect(body.views).toEqual([
    expect.objectContaining({ targets: [{ ref: 1, boxes: [null], spacing: [{ ...values, waitingForEntrance: true }] }] }),
    expect.objectContaining({ targets: [expect.objectContaining({ spacing: [values, null, null] })] })
  ]);
  expect(body).not.toHaveProperty('paddingSteps');
  expect(body).not.toHaveProperty('styleSets');
});

it('leaves spacing out by default, marks missing evidence and rejects an overfull measurement before opening the preview', async () => {
  const { r, inspect, preview, mount } = await project();
  const proposal = await preview();
  expect((await inspect({ spacing: 'horizontal', styles: ['display', 'alignItems', 'rowGap', 'fontSize'] })).isError).toBe(true);
  expect((await inspect({ spacing: 'horizontal', styles: ['display', 'alignItems', 'rowGap'] })).isError).toBe(true);
  expect(mount).not.toHaveBeenCalled();
  r.studio.inspectPage = async ({ width }) => report(width);
  const { body } = await inspect({ widths: [390], spacing: 'vertical', compare: 'saved' }, proposal);
  expect(body.views).toMatchObject([{ targets: [{ spacing: [null], spacingChanged: null }] }]);
  expect(body).not.toHaveProperty('paddingSteps');
  const plain = await inspect({ widths: [390] });
  expect(plain.body.views).toEqual([expect.objectContaining({ targets: [{ ref: 1, boxes: [[0, 0, 220, 80]] }] })]);
  expect(plain.body).not.toHaveProperty('spacingUnits');
});

it('separates incomplete neighbour evidence from unchanged values and animation state', async () => {
  const { r, inspect, preview } = await project();
  const proposal = await preview(),
    state = r.session.state;
  r.studio.inspectPage = async ({ width }, _signal, target) => {
    const before = target.state() === state;
    const pending = before && width === 767;
    const computed = {
      writingMode: 'horizontal-tb',
      paddingBlockStart: '24px',
      paddingBlockEnd: '24px',
      marginBlockStart: '0px',
      marginBlockEnd: '0px'
    };
    const layout = { below: { space: width === 768 && before ? 12 : 0 }, incomplete: width === 390 };
    const row = { ...element(), visible: !pending, waitingForEntrance: pending ? true : undefined, computed, layout };
    return { ...report(width), targets: [{ visible: !pending, elements: [row] }] };
  };
  const { body } = await inspect({ widths: [390, 767, 768], spacing: 'vertical', compare: 'saved' }, proposal);
  expect(body.views).toMatchObject([
    { targets: [{ spacingChanged: null, spacing: [{ separation: null, facingPadding: null, padding: [24, 24] }] }] },
    { targets: [{ spacingChanged: false }], changedRefs: [1] },
    {
      targets: [{ spacingChanged: true, spacing: [{ separation: [null, 0] }], beforeSpacing: [{ separation: [null, 12] }] }],
      changedRefs: []
    }
  ]);
});

it.each([{ runtimeErrorCount: 1 }, { runtimeErrors: ['Unrendered block'] }])(
  'does not infer reliable spacing from a broken preview, %o',
  async (errors) => {
    const { r, inspect } = await project();
    r.studio.inspectPage = async ({ width }) => ({ ...report(width), ...errors });
    const result = await inspect({ widths: [390], spacing: 'vertical' });
    expect(result.isError).toBe(true);
    expect(JSON.stringify(result.body)).toContain('inspect_layout');
    expect(JSON.stringify(result.body)).not.toContain('Unrendered block');
  }
);
