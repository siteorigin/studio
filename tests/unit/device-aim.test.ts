/**
 * Where an on-device request lands and when it stops: a section hidden rather than made invisible, a link to a
 * collection's index, one item taken out of a list, a page made from page scope, and the loops a tester sat through.
 */
import { describe, expect, it } from 'vitest';
import { applyOperations } from '@pipeline/apply';
import { createStarterState } from '@catalogue/starters';
import { manualRoute } from '@agent/device-recovery';
import { localReviewDetails } from '@agent/local-review';
import { repeatedStyleWrites } from '@agent/read-guard';
import { asksForNewPage } from '@agent/scope';
import type { CanonicalItem } from '@agent/types';
import { ownVisibility } from '@shared/layers';
import type { EditOperation } from '@shared/ops';
import type { InstanceNode, ProjectState } from '@shared/types';
import { deviceProject, deviceRun } from './helpers/device-run';

const start = () =>
  applyOperations(createStarterState('business', 'Small Things Atlas', false), [
    { type: 'collection.create', collectionId: 'posts', name: 'Articles' },
    {
      type: 'entry.create',
      collectionId: 'posts',
      entryId: 'en_book',
      title: 'The book return',
      publishedAt: '2027-03-02',
      draft: false,
      body: ['Text.']
    }
  ] as EditOperation[]).state;
const placed = (s: ProjectState, definitionId?: string) => {
  const home = s.pages[s.site.homePageId];
  const node = (
    definitionId
      ? Object.values(home.nodes).find((n) => n.kind === 'instance' && n.definitionId === definitionId)
      : home.nodes[home.rootIds[0]]
  ) as InstanceNode;
  return {
    node,
    context: { selection: { owner: { kind: 'page' as const, id: home.id }, instancePath: [], nodeId: node.id }, selectionLabel: 'Section' }
  };
};
const names = (input: { tools: Array<{ function: { name: string } }> }) => input.tools.map((t) => t.function.name);

describe('hiding a section on this computer', () => {
  it('hides it at every size, and refuses to make it invisible in place', async () => {
    const session = await deviceProject(start());
    const { node, context } = placed(session.state);
    const run = await deviceRun(session, 'Hide this section', context, [
      [{ name: 'set_selected_style', args: { property: 'opacity', value: '0' } }],
      [{ name: 'set_selected_style', args: { property: 'hidden', value: 'true' } }],
      { say: 'The section is hidden.' }
    ]);
    expect(JSON.stringify(run.inputs[1].messages.at(-1))).toContain('set hidden to true');
    const now = placed(session.state).node;
    expect(ownVisibility(session.state, now).hiddenAt).toHaveLength(4);
    expect(JSON.stringify(now)).not.toContain('opacity');
    expect(run.result.status).toBe('completed');
    await run.undo();
    expect(placed(session.state).node).toEqual(node);
  });
});

describe('what hiding is held to', () => {
  const hide = (args: object = {}) => [{ name: 'set_selected_style', args: { property: 'hidden', value: 'true', ...args } }];
  it.each([{}, { partId: 'root' }])('hides over a size of its own, asked with %j', async (args) => {
    const first = start();
    const { node, context } = placed(first);
    const state = applyOperations(first, [
      {
        type: 'node.setStyle',
        owner: context.selection.owner,
        nodeId: node.id,
        partId: 'root',
        scope: 'phone',
        property: 'hidden',
        value: false
      }
    ] as EditOperation[]).state;
    const session = await deviceProject(state);
    const { context: here } = placed(session.state);
    await deviceRun(session, 'Hide this section', here, [hide(args), { say: 'Hidden.' }]);
    expect(ownVisibility(session.state, placed(session.state).node).hiddenAt).toHaveLength(4);
  });
  it('refuses the shared header, which nothing could show again', async () => {
    const session = await deviceProject(start());
    const { header } = session.state.site.shell;
    const before = structuredClone(header);
    const run = await deviceRun(
      session,
      'Hide this',
      {
        selection: { owner: { kind: 'shell', id: 'header' }, instancePath: [], nodeId: header.rootIds[0] },
        selectionLabel: 'Header'
      } as never,
      [hide(), { say: 'It cannot be hidden here.' }]
    );
    expect(JSON.stringify(run.inputs[1].messages.at(-1))).toContain('shared by every page');
    expect(session.state.site.shell.header).toEqual(before);
  });
});

describe('a link to a collection’s index', () => {
  it('is checked with the author when the request names neither end of it', () => {
    const state = start();
    const { node, context } = placed(state);
    const op = {
      type: 'instance.setProp',
      owner: context.selection.owner,
      nodeId: node.id,
      prop: 'primaryLink',
      value: { type: 'collection', target: 'posts' }
    } as EditOperation;
    const page = Object.values(state.pages).find((p) => p.id !== state.site.homePageId)!;
    node.props.primaryLink = { type: 'page', target: page.id };
    expect(localReviewDetails(state, [op], 'Remove the phone number.').links).toHaveLength(1);
    expect(localReviewDetails(state, [op], 'Open the Articles index.').links).toEqual([]);
    // Its ID inside another word is no mention of it.
    expect(localReviewDetails(state, [op], 'Say “Read our blogposts” on the button.').links).toHaveLength(1);
  });

  it('can be chosen for a button, and follows the collection', async () => {
    const session = await deviceProject(start());
    const { context } = placed(session.state);
    const route = session.state.collections.posts.settings.route;
    const run = await deviceRun(session, 'Change the button to say “Read the articles” and open the Articles index', context, [
      [{ name: 'set_selected_button', args: { field: 'primaryLabel', label: 'Read the articles', page: route } }],
      { say: 'Changed the button.' }
    ]);
    expect(JSON.stringify(run.inputs[0].tools)).toContain(JSON.stringify(route));
    expect(placed(session.state).node.props).toMatchObject({
      primaryLabel: 'Read the articles',
      primaryLink: { type: 'collection', target: 'posts' }
    });
  });
});

describe('one item of a list', () => {
  it('can be removed by a request to remove it, from the first step', async () => {
    const session = await deviceProject(start());
    const { node, context } = placed(session.state, 'foundation.features.grid');
    const items = node.props.items as Array<{ id: string }>;
    const run = await deviceRun(
      session,
      'Remove only the last card',
      context,
      [[{ name: 'edit_selected_list', args: { prop: 'items', action: 'remove', itemId: items.at(-1)!.id } }], { say: 'Removed it.' }],
      { answer: (choices) => choices.find((c) => /allow|yes|remove|go ahead|apply/i.test(c)) ?? choices.at(-1)! }
    );
    expect(names(run.inputs[0])).toContain('edit_selected_list');
    expect(placed(session.state, 'foundation.features.grid').node.props.items).toEqual(items.slice(0, -1));
  });
});

it('lets the owner edit again after a stale list selection ends a request before inference', async () => {
  const session = await deviceProject(start());
  const { node, context } = placed(session.state, 'foundation.features.grid');
  const before = structuredClone(session.state);
  const marker = { ...context, scope: 'selection' as const, selectionText: 'items.title#gone' };
  const run = await deviceRun(session, 'Replace the selected title.', marker, []);
  expect(run.result).toMatchObject({ status: 'no-changes', summary: expect.stringContaining('Select the words') });
  expect(run.inputs).toHaveLength(0);
  expect(session.state).toEqual(before);
  expect(session.activeRun?.id).toBeUndefined();
  const change = await session.apply(
    { operations: [{ type: 'instance.setProp', owner: context.selection.owner, nodeId: node.id, prop: 'heading', value: 'Our services' }] },
    { source: 'user', label: 'Change the heading' }
  );
  expect(change.ok).toBe(true);
  expect(placed(session.state, 'foundation.features.grid').node.props.heading).toBe('Our services');
});

describe('a new page asked for from one page', () => {
  it.each([true, false])('asks for the reach it needs before the model starts, allowed: %s', async (allow) => {
    const session = await deviceProject(start());
    const run = await deviceRun(session, 'Create a Visit page with opening hours', { scope: 'page' }, [{ say: 'What are your hours?' }], {
      answer: (choices) => (allow ? choices[0] : choices.at(-1)!)
    });
    expect(run.questions[0].text).toContain('Creating a page needs access beyond');
    if (allow) expect(JSON.stringify(run.inputs[0].messages)).toMatch(/allowedScope[^,}]*whole site/i);
    else {
      expect(run.inputs).toHaveLength(0);
      expect(run.result).toMatchObject({ status: 'no-changes', summary: expect.stringContaining('No page was created') });
      expect(session.activeRun?.id).toBeUndefined();
      const next = await deviceRun(session, 'Check the page.', { scope: 'page' }, [{ say: 'I left the page as it was.' }]);
      expect(next.inputs.length).toBeGreaterThan(0);
      expect(next.result.status).toBe('no-changes');
    }
  });
  it.each([
    'Create a Visit page',
    'Please add a new page for events',
    'make me a landing page',
    'Add a button to the header and create a Visit page',
    'Create an About the Studio page'
  ])('is heard in: %s', (t) => expect(asksForNewPage(t)).toBe(true));
  it.each([
    'Add a button to the contact page',
    'Add a page title',
    'Make this page warmer',
    'Don’t create a page, just edit the text',
    'Make a two-page spread',
    'Add a page banner above the introduction',
    'Add a hero and keep the rest of the page unchanged',
    'Add a photo, then update the page title'
  ])('is not heard in: %s', (t) => expect(asksForNewPage(t)).toBe(false));
});

describe('a run that only repeats itself', () => {
  const styled = (args: object[], isError = false): CanonicalItem[] =>
    args.flatMap((a, i) => [
      { kind: 'assistant', text: '', toolCalls: [{ id: `c${i}`, name: 'set_selected_style', arguments: JSON.stringify(a) }] },
      { kind: 'tool_result', callId: `c${i}`, name: 'set_selected_style', content: '{"ok":true}', ...(isError ? { isError } : {}) }
    ]) as CanonicalItem[];
  const size = (value: string, property = 'fontSize') => ({ property, value });

  it('is told apart from one with several things to style', () => {
    expect(repeatedStyleWrites(styled([size('1rem'), size('1rem')]))).toBe(false);
    expect(repeatedStyleWrites(styled([size('1rem'), size('1rem'), size('1rem')]))).toBe(true);
    expect(repeatedStyleWrites(styled(['1', '2', '3'].map((v) => size(v))))).toBe(false);
    expect(repeatedStyleWrites(styled(['1', '2', '3', '4'].map((v) => size(v))))).toBe(true);
    const each = ['color', 'fontSize', 'gap', 'radius', 'background', 'lineHeight', 'opacity', 'maxWidth'].map((p) => size('1', p));
    expect(repeatedStyleWrites(styled(each.slice(0, 7)))).toBe(false);
    // Eight different things, and a ninth to come, are a request with a lot in it.
    expect(repeatedStyleWrites(styled(each))).toBe(false);
    const back = ['gap', 'color', 'radius', 'color', 'gap'].map((p, i) => size(String(i + 2), p));
    expect(repeatedStyleWrites(styled([...each, ...back.slice(0, 4)]))).toBe(false);
    expect(repeatedStyleWrites(styled([...each, ...back]))).toBe(true);
    expect(repeatedStyleWrites(styled([size('1rem'), size('1rem'), size('1rem')], true))).toBe(false);
  });

  it('is told by replies of several changes too', () => {
    const round = (n: number): CanonicalItem[] =>
      [
        {
          kind: 'assistant',
          text: '',
          toolCalls: ['paddingInline', 'paddingBlock'].map((p) => ({
            id: `${p}${n}`,
            name: 'set_selected_style',
            arguments: JSON.stringify(size(`${n}rem`, p))
          }))
        },
        ...['paddingInline', 'paddingBlock'].map((p) => ({
          kind: 'tool_result',
          callId: `${p}${n}`,
          name: 'set_selected_style',
          content: '{"ok":true}'
        }))
      ] as CanonicalItem[];
    expect(repeatedStyleWrites([1, 2, 3].flatMap(round))).toBe(false);
    expect(repeatedStyleWrites([1, 2, 3, 4].flatMap(round))).toBe(true);
  });

  it('hears what the author says before a change sent three times ends it', async () => {
    const session = await deviceProject(start());
    const { context } = placed(session.state);
    const pad = (value: string) => [{ name: 'set_selected_style', args: { property: 'paddingBlock', value } }];
    const run = await deviceRun(
      session,
      'Set the vertical padding to 1rem',
      context,
      [pad('1rem'), pad('1rem'), pad('1rem'), pad('2rem'), { say: 'The padding is 2rem.' }],
      {
        onStep: (step, orch, id) => {
          if (step === 2) expect(orch.steer(id, 'Use 2rem instead').ok).toBe(true);
        }
      }
    );
    expect(JSON.stringify(run.inputs[3].messages)).toContain('Use 2rem instead');
    expect(JSON.stringify(placed(session.state).node)).toContain('2rem');
    expect(run.result.status).toBe('completed');
  });

  it('ends after a few restylings of one thing, saying what is left', async () => {
    const session = await deviceProject(start());
    const { context } = placed(session.state);
    const restyle = (value: string) => [{ name: 'set_selected_style', args: { property: 'paddingBlock', value } }];
    const run = await deviceRun(session, 'Make the footer links tidier', context, [
      restyle('1rem'),
      restyle('2rem'),
      restyle('3rem'),
      restyle('4rem'),
      { say: 'I only changed the spacing. The links are as they were.' }
    ]);
    expect(run.inputs).toHaveLength(5);
    expect(JSON.stringify(run.inputs[4].messages.at(-1))).toContain('You keep changing the same styles');
    expect(run.inputs[4].tools ?? []).toEqual([]);
    expect(JSON.stringify(placed(session.state).node)).toContain('4rem');
    expect(run.message.text).toContain('The links are as they were');
  });

  it.each(['same lookups', 'new lookup', 'author instruction'])(
    'checks what changed when a local model rearranges reads across replies, %s',
    async (reason) => {
      const session = await deviceProject(start());
      const pageId = session.state.site.homePageId;
      const roots = session.state.pages[pageId].rootIds;
      expect(roots.length).toBeGreaterThanOrEqual(3);
      const batch = (...indices: number[]) => indices.map((i) => ({ name: 'read_page', args: { pageId, nodeId: roots[i] } }));
      const before = structuredClone(session.state);
      const run = await deviceRun(
        session,
        'Check the existing homepage sections and add a page about workshops.',
        { scope: 'site' },
        [
          batch(0, 1, 2),
          batch(2, 0, 1),
          batch(1, 2, 0),
          batch(1),
          batch(2, 0),
          reason === 'new lookup' ? [{ name: 'read_page', args: { pageId } }] : batch(0, 2),
          { say: 'I have only checked the existing sections.' }
        ],
        {
          onStep: (step, orch, id) => {
            if (reason === 'author instruction' && step === 5) expect(orch.steer(id, 'Just report what you found so far.').ok).toBe(true);
          }
        }
      );
      expect(JSON.stringify(run.inputs[4].messages)).toContain('same result twice');
      if (reason !== 'same lookups') {
        expect(run.inputs).toHaveLength(7);
        if (reason === 'author instruction') expect(JSON.stringify(run.inputs[6].messages)).toContain('Just report what you found so far.');
        expect(session.state).toEqual(before);
        return;
      }
      expect(run.inputs).toHaveLength(6);
      expect(run.result.status).toBe('failed');
      expect(run.result.summary).toBe(
        'The assistant kept checking the same content without making any changes. Try asking for one change to one page at a time.'
      );
      expect(session.state).toEqual(before);
    }
  );

  it.each(['recheck', 'different page', 'steer'])('detects a long unordered second tour of the site, %s', async (reason) => {
    const session = await deviceProject(start());
    const pageId = session.state.site.homePageId;
    const roots = session.state.pages[pageId].rootIds;
    const other = Object.keys(session.state.pages).find((id) => id !== pageId)!;
    expect(other).toBeTruthy();
    const before = structuredClone(session.state);
    const batch = (...keys: string[]) =>
      keys.map((k) => ({
        name: 'read_page',
        args: k === 'other' ? { pageId: other } : k === 'page' ? { pageId } : { pageId, nodeId: roots[Number(k)] }
      }));
    const run = await deviceRun(
      session,
      'Check the sections before improving the site.',
      { scope: 'site' },
      [
        batch('0', '1'),
        batch('page', '2'),
        batch('2', '0'),
        batch('1', 'page'),
        batch('page', '1'),
        batch('0', '2'),
        batch('2', 'page'),
        batch('1', reason === 'different page' ? 'other' : '2'),
        { say: 'I have only checked the existing sections.' }
      ],
      {
        onStep: (step, orch, id) => {
          if (reason === 'steer' && step === 7) expect(orch.steer(id, 'Just report your findings.').ok).toBe(true);
        }
      }
    );
    expect(session.state).toEqual(before);
    expect(JSON.stringify(run.inputs[4].messages)).toContain('same result twice');
    if (reason === 'recheck') {
      expect(run.inputs).toHaveLength(8);
      expect(run.result.status).toBe('failed');
      expect(run.result.summary).toContain('without making any changes');
    } else {
      expect(run.inputs).toHaveLength(9);
      if (reason === 'steer') expect(JSON.stringify(run.inputs[8].messages)).toContain('Just report your findings.');
    }
  });

  it('hears what the author says before it is stopped for repeating a read', async () => {
    const session = await deviceProject(start());
    const read = [{ name: 'read_page', args: { pageId: session.state.site.homePageId } }];
    const run = await deviceRun(
      session,
      'Look at the page before changing its introduction.',
      { scope: 'site' },
      [read, read, read, read, { say: 'Which words would you like?' }],
      {
        onStep: (step, orch, id) => {
          if (step === 3) expect(orch.steer(id, 'Use the word “small” in it').ok).toBe(true);
        }
      }
    );
    expect(run.inputs.length).toBeGreaterThan(4);
    expect(JSON.stringify(run.inputs[4].messages)).toContain('Use the word “small” in it');
  });

  it('gives advice that fits what was open', async () => {
    const session = await deviceProject(start());
    const read = [{ name: 'read_page', args: { pageId: session.state.site.homePageId } }];
    const run = await deviceRun(session, 'Tidy this', { scope: 'site', listing: { collectionId: 'posts', name: 'Articles' } }, [
      read,
      read,
      read,
      read,
      read
    ]);
    expect(run.inputs).toHaveLength(4);
    expect(run.result.status).toBe('failed');
    expect(run.result.summary).toContain('SEO view');
    expect(run.result.summary).not.toContain('Layers');
    expect(manualRoute({ post: { collectionId: 'posts', entryId: 'e', title: 'T' } })).toContain('Content');
    expect(manualRoute(undefined)).toBeNull();
  });
});

describe('an index open in Pages', () => {
  it('brings the tool that writes its description, from the first step', async () => {
    const session = await deviceProject(start());
    const description = 'Short essays about the small public things a town keeps for everyone who walks past.';
    const run = await deviceRun(
      session,
      'Write a meta description for the Articles index',
      { scope: 'site', listing: { collectionId: 'posts', name: 'Articles' } },
      [[{ name: 'update_archive_seo', args: { collectionId: 'posts', description } }], { say: 'Wrote the description.' }]
    );
    expect(names(run.inputs[0])).toContain('update_archive_seo');
    // The model is told which index is open, not only given the tool.
    const told = JSON.stringify(run.inputs[0].messages);
    expect(told).toContain('currentCollectionPage');
    expect(told).toContain('update_archive_seo writes its search title');
    expect(session.state.collections.posts.settings.description).toBe(description);
  });
});
