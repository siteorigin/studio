/**
 * Where an on-device request lands and when it stops: a section hidden rather than made invisible, a link to a
 * collection's index, one item taken out of a list, a page made from page scope, and the loops a tester sat through.
 */
import { describe, expect, it } from 'vitest';
import { applyOperations } from '@pipeline/apply';
import { createStarterState } from '@catalogue/starters';
import { pageHeadings } from '@generator/checks';
import { manualRoute } from '@agent/device-recovery';
import { localReviewDetails } from '@agent/local-review';
import { repeatedStyleWrites } from '@agent/read-guard';
import { requestedNewPage } from '@agent/scope';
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
    'Create an About the Studio page',
    'Create a page at /events/ and add a page at /visits/.',
    'Add a page at /assets/tour.jpg',
    'Add a page at /events?when=now',
    'Add a page at //print.example/tours/'
  ])('leaves the destination open in: %s', (t) => expect(requestedNewPage(t)).toEqual({}));
  it.each([
    ['Build a Visits page at /garden/visits.', '/garden/visits/'],
    ['Make a page for /bäckerei/ with a menu.', '/backerei/'],
    ['Create a page at /授業/ and link to /contact/.', '/授業/']
  ])('uses the new address in: %s', (text, route) => expect(requestedNewPage(text)).toEqual({ route }));
  it.each([
    'Add a button to the contact page',
    'Add a page title',
    'Make this page warmer',
    'Don’t create a page, just edit the text',
    'Make a two-page spread',
    'Add a page banner above the introduction',
    'Add a hero and keep the rest of the page unchanged',
    'Add a photo, then update the page title'
  ])('is not heard in: %s', (t) => expect(requestedNewPage(t)).toBeUndefined());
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

describe('building a new page on this computer', () => {
  const create = (slug: string) => ({
    name: 'upsert_page_with_sections',
    args: {
      slug,
      title: 'Visits',
      sections: [
        { componentId: 'hero.centered', props: { heading: 'Saturday visits' } },
        { componentId: 'content.text', props: { heading: 'Times', body: 'Our garden opens at noon on Saturdays.' } }
      ]
    }
  });

  it.each([
    ['Create a Visits page with the heading “Saturday visits”.', true],
    ['Create a Visits page. Use the main heading "Saturday visits".', true],
    ['Make a page headed ‘Saturday visits’ and add the opening hours.', true],
    ['Create a Visits page with the heading "Saturday visits". Use H2.', false],
    ['Create a Visits page with the heading "Saturday visits" as Heading 2.', false],
    ['Create a Visits page with the subheading "Saturday visits".', false],
    ['Create a Visits page with the heading "Evening visits".', false],
    ['Create a Visits page, using "Saturday visits" for reference.', false],
    ['Create a Visits page and create a second page with the heading “Saturday visits”.', false],
    ['Create a Visits page. Do not use the heading “Saturday visits”.', false],
    ['Create a Visits page with the heading “Saturday visits” or “Sunday visits”.', false]
  ] as const)('uses just an explicit new page heading as the title for “%s”', async (prompt, promote) => {
    const session = await deviceProject(start());
    const before = session.state;
    const page = create('visits');
    const section = {
      componentId: 'content.text',
      props: { heading: 'Saturday visits', headingLevel: 'h2', body: 'We open at noon on Saturdays.' }
    };
    const run = await deviceRun(session, prompt, {}, [
      [{ ...page, args: { ...page.args, sections: [section] } }],
      { say: 'I added Visits.' }
    ]);
    expect(run.result.status).toBe('completed');
    const target = Object.values(session.state.pages).find((p) => p.route === '/visits/')!;
    const { outline, review } = pageHeadings(session.state, target.id, { shell: false });
    expect(outline.map((h) => [h.level, h.text])).toEqual([[promote ? 1 : 2, 'Saturday visits']]);
    expect(review.missingTitle).toBe(!promote);
    if (promote) expect(JSON.stringify(run.inputs[1].messages)).toContain('Heading 1');
    for (const [id, p] of Object.entries(before.pages)) expect(session.state.pages[id]).toEqual(p);
    await run.undo();
    expect(session.state).toEqual(before);
  });

  it('follows a changed level instruction after a reference read', async () => {
    const session = await deviceProject(start());
    const before = session.state;
    const page = create('visits');
    const section = {
      componentId: 'content.text',
      props: { heading: 'Saturday visits', headingLevel: 'h2', body: 'Open at noon on Saturdays.' }
    };
    const run = await deviceRun(
      session,
      'Make a Visits page headed “Saturday visits”.',
      {},
      [
        [{ name: 'read_page', args: { pageId: before.site.homePageId } }],
        [{ ...page, args: { ...page.args, sections: [section] } }],
        { say: 'Visits uses a Heading 2.' }
      ],
      {
        onStep: (step, orch, id) => {
          if (step === 0) expect(orch.steer(id, 'Make that heading a Heading 2.').ok).toBe(true);
        }
      }
    );
    expect(run.result.status).toBe('completed');
    expect(JSON.stringify(run.inputs[1].messages)).toContain('Make that heading a Heading 2.');
    const target = Object.values(session.state.pages).find((p) => p.route === '/visits/')!;
    expect(pageHeadings(session.state, target.id, { shell: false }).outline.map((h) => [h.level, h.text])).toEqual([
      [2, 'Saturday visits']
    ]);
    await run.undo();
    expect(session.state).toEqual(before);
  });

  it('keeps a different primary heading and the section levels chosen around it', async () => {
    const session = await deviceProject(start());
    const before = session.state;
    const page = create('visits');
    const sections = page.args.sections.map((section, i) => ({
      ...section,
      props: { ...section.props, headingLevel: i === 0 ? 'h2' : 'h1' }
    }));
    const run = await deviceRun(session, 'Create a Visits page with the heading “Saturday visits”.', {}, [
      [{ ...page, args: { ...page.args, sections } }],
      { say: 'Visits is ready.' }
    ]);
    const added = Object.values(session.state.pages).find((p) => p.route === '/visits/')!;
    expect(pageHeadings(session.state, added.id, { shell: false }).outline.map((h) => [h.level, h.text])).toEqual([
      [2, 'Saturday visits'],
      [1, 'Times']
    ]);
    await run.undo();
    expect(session.state).toEqual(before);
  });

  it('keeps the address the author gave, including after a reference lookup', async () => {
    const session = await deviceProject(start());
    const before = session.state;
    const run = await deviceRun(session, 'Create a Visits page at /garden/visits/ with opening hours.', {}, [
      [{ name: 'read_page', args: { pageId: before.site.homePageId } }],
      [create('visits')],
      [create('garden/visits')],
      { say: 'Visits is ready.' }
    ]);
    const schema = (i: number) => run.inputs[i].tools.find((t) => t.function.name === 'upsert_page_with_sections')?.function.parameters;
    for (const i of [0, 1, 2]) expect(schema(i)).toMatchObject({ properties: { slug: { enum: ['/garden/visits/'] } } });
    expect(run.result.status).toBe('completed');
    const added = Object.values(session.state.pages).filter((p) => !Object.hasOwn(before.pages, p.id));
    expect(added.map((p) => p.route)).toEqual(['/garden/visits/']);
    await run.undo();
    expect(session.state).toEqual(before);
  });

  it.each(['/about/', '/', '/api/', '/events/bad_slug/'])(
    'keeps a new page at an unavailable address %s for the author to resolve',
    async (route) => {
      const session = await deviceProject(start());
      const before = session.state;
      const run = await deviceRun(session, `Add a Visits page at ${route}.`, {}, [
        [create('about')],
        [create('visits')],
        { say: 'I made a Visits page.' }
      ]);
      expect(run.result.status).toBe('no-changes');
      expect(run.result.summary).toContain(route);
      expect(run.inputs).toHaveLength(0);
      expect(session.state).toEqual(before);
    }
  );

  it.each([
    'Create a Visits page with a link to the page at /contact/.',
    'Create a page with the heading “Find the page at /news/”.',
    'Add a Visits page using the image at /garden.jpg.',
    'Create a Visits page. Link to the page at /garden/.',
    'Add a page about the website at https://studio.example/visits/.'
  ])('keeps the destination open when given a reference, %s', async (prompt) => {
    const session = await deviceProject(start());
    const run = await deviceRun(session, prompt, {}, [[create('visits')], { say: 'Visits is ready.' }]);
    expect(run.result.status).toBe('completed');
    expect(Object.values(session.state.pages).some((p) => p.route === '/visits/')).toBe(true);
  });

  it('keeps an old address working even when the model picks the slug', async () => {
    const session = await deviceProject(applyOperations(start(), [{ type: 'redirect.add', from: '/garden/', to: '/about/' }]).state);
    const before = session.state;
    const run = await deviceRun(session, 'Create a page about garden visits.', {}, [[create('garden')], { say: 'Visits is ready.' }]);
    expect(run.result.status).toBe('no-changes');
    expect(session.state).toEqual(before);
  });

  it('can get more references from page options while building at an explicit address', async () => {
    const session = await deviceProject(start());
    const before = session.state;
    const pageId = before.site.homePageId;
    const run = await deviceRun(session, 'Create a page at /garden/visits/ styled like home.', {}, [
      [{ name: 'read_page', args: { pageId } }],
      [{ name: 'request_tools', args: { groups: ['page_options'] } }],
      [{ name: 'read_page', args: { pageId, nodeId: before.pages[pageId].rootIds[1] } }],
      [create('garden/visits')],
      { say: 'The visits page is ready.' }
    ]);
    expect(names(run.inputs[0])).toContain('read_page');
    expect(names(run.inputs[1])).not.toContain('read_page');
    expect(names(run.inputs[1])).toContain('upsert_page_with_sections');
    expect(names(run.inputs[1])).toContain('request_tools');
    expect(names(run.inputs[2])).toContain('read_page');
    expect(run.result.status).toBe('completed');
    for (const [id, p] of Object.entries(before.pages)) expect(session.state.pages[id]).toEqual(p);
  });

  it('finishes the new page after an incomplete first pass without changing an existing one', async () => {
    const session = await deviceProject(start());
    const before = session.state;
    const first = create('visits');
    first.args.sections = first.args.sections.slice(0, 1);
    const run = await deviceRun(session, 'Build a Visits page with opening hours.', {}, [
      [first],
      { say: 'The page is ready.' },
      [{ name: 'read_page', args: { pageId: before.site.homePageId } }],
      [create('about')],
      [create('visits')],
      { say: 'The page and the times are ready.' }
    ]);
    for (const [id, p] of Object.entries(before.pages)) expect(session.state.pages[id]).toEqual(p);
    expect(names(run.inputs[3])).not.toContain('add_section');
    expect(names(run.inputs[3])).toContain('upsert_page_with_sections');
    expect(Object.values(session.state.pages).find((p) => p.route === '/visits/')?.rootIds).toHaveLength(2);
    expect(run.result.status).toBe('completed');
    await run.undo();
    expect(session.state).toEqual(before);
  });

  it('reads an existing page as a reference without turning it into the destination', async () => {
    const session = await deviceProject(start());
    const before = session.state;
    const pageId = before.site.homePageId;
    const run = await deviceRun(session, 'Create a Visits page with our opening hours.', {}, [
      [{ name: 'read_page', args: { pageId } }],
      [create('visits')],
      { say: 'Added Visits.' }
    ]);
    expect(names(run.inputs[1])).not.toContain('add_section');
    expect(names(run.inputs[1])).not.toContain('edit_section');
    expect(names(run.inputs[1])).toContain('upsert_page_with_sections');
    expect(run.result.status).toBe('completed');
    expect(Object.values(session.state.pages).find((p) => p.route === '/visits/')?.title).toBe('Visits');
    for (const [id, page] of Object.entries(before.pages)) expect(session.state.pages[id]).toEqual(page);
    await run.undo();
    expect(session.state).toEqual(before);
  });

  it.each([
    ['link to it from the header', 'header', 'addToHeaderNav'],
    ['link it from the header menu', 'header', 'addToHeaderNav'],
    ['put it in the footer menu', 'footer', 'addToFooterNav']
  ] as const)('offers just the requested menu on the page call for “%s”', async (request, shell, field) => {
    const session = await deviceProject(start());
    const before = session.state;
    const page = create('visits');
    const run = await deviceRun(session, 'Create a Visits page with the opening hours, and ' + request + '.', {}, [
      [{ name: 'read_page', args: { pageId: before.site.homePageId } }],
      [{ ...page, args: { ...page.args, [field]: true } }],
      { say: 'Visits is ready.' }
    ]);
    expect(names(run.inputs[0])).toContain('read_page');
    expect(names(run.inputs[1])).not.toContain('read_page');
    expect(names(run.inputs[1])).toContain('request_tools');
    for (const input of run.inputs.slice(0, 2)) {
      const schema = input.tools.find((t) => t.function.name === 'upsert_page_with_sections')?.function.parameters;
      expect(schema).toMatchObject({ properties: { [field]: { type: 'boolean' } } });
      expect(schema).not.toHaveProperty('properties.' + (shell === 'header' ? 'addToFooterNav' : 'addToHeaderNav'));
      expect(schema).not.toHaveProperty('properties.translationOf');
    }
    expect(run.result.status).toBe('completed');
    const target = Object.values(session.state.pages).find((p) => p.route === '/visits/');
    expect(target).toBeDefined();
    const part = session.state.site.shell[shell];
    const links = (part.nodes[part.rootIds[0]] as InstanceNode).props.links;
    expect(links).toEqual(
      expect.arrayContaining([expect.objectContaining({ link: expect.objectContaining({ type: 'page', target: target!.id }) })])
    );
    for (const [id, p] of Object.entries(before.pages)) expect(session.state.pages[id]).toEqual(p);
    await run.undo();
    expect(session.state).toEqual(before);
  });

  it('recognises the page suggestion in the editor', () => {
    expect(
      requestedNewPage('Create a new FAQ page with the questions people ask most, with short answers, and link it from the header menu')
    ).toEqual({ menu: 'header' });
    expect(requestedNewPage('Add a page at /books/ and link it from the footer.')).toEqual({ route: '/books/', menu: 'footer' });
  });

  it('leaves a cancelled link out of the page tool and the final check', async () => {
    const session = await deviceProject(start());
    const before = session.state;
    const run = await deviceRun(
      session,
      'Make a Visits page and put it in the footer.',
      {},
      [[{ name: 'read_page', args: { pageId: before.site.homePageId } }], [create('visits')], { say: 'Visits is ready.' }],
      {
        onStep: (step, orch, id) => {
          if (step === 0) expect(orch.steer(id, 'Leave the footer alone. Just create the page.').ok).toBe(true);
        }
      }
    );
    const fields = (i: number) => run.inputs[i].tools.find((t) => t.function.name === 'upsert_page_with_sections')?.function.parameters;
    expect(fields(0)).toHaveProperty('properties.addToFooterNav');
    expect(fields(1)).toHaveProperty('properties.sections');
    expect(fields(1)).not.toHaveProperty('properties.addToFooterNav');
    expect(run.result.status).toBe('completed');
    expect(session.state.site.shell).toEqual(before.site.shell);
    await run.undo();
    expect(session.state).toEqual(before);
  });

  const contactPage = (type: 'email' | 'tel', value: string, target: string) => {
    const page = create('visits');
    const section = {
      componentId: 'contact.details',
      props: { heading: 'Talk to the guides', items: [{ label: 'Tour desk', value, link: { type, target } }] }
    };
    return { ...page, args: { ...page.args, sections: [...page.args.sections, section] } };
  };
  const visitRequest = 'Create a Visits page with opening hours and contact details.';

  it.each([
    ['email', 'tours@woods.example', 'admin@woods.example'],
    ['tel', '+1 202 555 0142', '+1 202 555 0189']
  ] as const)('reports a new %s contact mismatch and leaves the choice of destination to the author', async (type, value, target) => {
    const session = await deviceProject(start());
    const before = session.state;
    const run = await deviceRun(session, visitRequest, {}, [[contactPage(type, value, target)], { say: 'All links work.' }]);
    expect(session.diagnostics()).toContainEqual(expect.objectContaining({ code: 'CONTACT_LINK_MISMATCH' }));
    const targetPage = Object.values(session.state.pages).find((p) => p.route === '/visits/')!;
    const details = targetPage.nodes[targetPage.rootIds.at(-1)!] as InstanceNode;
    expect(details.props.items).toMatchObject([{ value, link: { type, target } }]);
    expect(run.result.status).toBe('partial');
    expect(run.result.summary).toContain('contact link');
    expect(run.result.incomplete).toBeFalsy();
    expect(run.result.summary).not.toContain('Press Continue');
    expect(run.result.summary).not.toContain(value);
    expect(run.result.summary).not.toContain(target);
    expect(run.result.checks).toContainEqual(expect.objectContaining({ status: 'issue', text: expect.stringContaining('contact link') }));
    expect(run.result.checks).not.toContainEqual({ status: 'pass', text: expect.stringContaining('links and references are valid') });
    expect(run.message.text).not.toContain('All links work.');
    const saved = structuredClone(session.state);
    await run.undo();
    expect(session.state).toEqual(before);

    // In a separate session the existing issue does not prevent an unrelated page edit.
    const reopened = await deviceProject(saved);
    const workshop = create('workshop');
    workshop.args.title = 'Workshop';
    const next = await deviceRun(reopened, 'Create a Workshop page with its hours.', {}, [[workshop], { say: 'I added Workshop.' }]);
    expect(next.result.status).toBe('completed');
    expect(next.result.checks).not.toContainEqual({ status: 'pass', text: expect.stringContaining('links and references are valid') });
    await next.undo();
    expect(reopened.state).toEqual(saved);
  });

  it.each([
    ['email', 'tours@woods.example', 'tours@woods.example', false],
    ['tel', '+1 202 555 0142', '+12025550142', false],
    ['email', 'tours@woods.example', 'admin@woods.example', true]
  ] as const)(
    'leaves the check to Project health when the %s contact matches or the rule is off (%s to %s)',
    async (type, value, target, off) => {
      const state = start();
      if (off) state.manifest.healthRules = { CONTACT_LINK_MISMATCH: 'off' };
      const session = await deviceProject(state);
      const before = session.state;
      const run = await deviceRun(session, visitRequest, {}, [[contactPage(type, value, target)], { say: 'Visits is ready.' }]);
      expect(session.diagnostics().some((d) => d.code === 'CONTACT_LINK_MISMATCH')).toBe(off);
      expect(run.result.status).toBe('completed');
      expect(run.result.checks?.some((c) => c.text.includes('links and references are valid'))).toBe(!off);
      await run.undo();
      expect(session.state).toEqual(before);
    }
  );

  it('still offers to finish the missing navigation when a contact also needs the author', async () => {
    const session = await deviceProject(start());
    const before = session.state;
    const run = await deviceRun(session, 'Create a Visits page and put it in the footer.', {}, [
      [contactPage('email', 'tours@woods.example', 'admin@woods.example')],
      { say: 'Everything is ready.' }
    ]);
    expect(run.result.status).toBe('partial');
    expect(run.result.summary).toContain('contact link');
    expect(run.result.summary).toContain('footer');
    expect(run.result.incomplete).toBe(true);
    expect(run.result.summary).toContain('Press Continue');
    expect(run.message.text).not.toContain('Everything is ready.');
    await run.undo();
    expect(session.state).toEqual(before);
  });

  it('checks the requested menu before accepting a completion claim without adding a link itself', async () => {
    const session = await deviceProject(start());
    const before = session.state;
    const run = await deviceRun(session, 'Add a Visits page and link it in the header.', {}, [
      [create('visits')],
      { say: 'Visits is in the menu.' }
    ]);
    expect(run.result.status).toBe('partial');
    expect(run.result.summary).toContain('header');
    expect(run.result.summary).not.toContain('Visits is in the menu.');
    expect(session.state.site.shell).toEqual(before.site.shell);
    expect(Object.values(session.state.pages).find((p) => p.route === '/visits/')).toBeDefined();
    await run.undo();
    expect(session.state).toEqual(before);
  });

  it.each([
    'Create a Visits page and do not link it in the header.',
    'Create a Visits page but never add it to the footer.',
    'Add a Visits page and link to the header.',
    'Create a Visits page with a restaurant menu.',
    'Create a Visits page with the text “Join the club and link it in the header.”',
    'Create a Visits page. I will put it in the footer.',
    'Create a Visits page and add a Tours page and put it in the footer.',
    'Create a Visits page and link it in the header if the owner approves.'
  ])('leaves the menu choice to the normal page settings for “%s”', (text) => {
    expect(requestedNewPage(text)).toEqual({});
  });

  it('keeps page options available after the author grants site access and can retry with a free address', async () => {
    const session = await deviceProject(start());
    const before = session.state;
    const requested = create('visits');
    const run = await deviceRun(
      session,
      'Add a Visits page and link it in the header.',
      { scope: 'page' },
      [
        [{ name: 'request_tools', args: { groups: ['page_options'] } }],
        [create('about')],
        [{ ...requested, args: { ...requested.args, addToHeaderNav: true } }],
        { say: 'Added Visits to the menu.' }
      ],
      { answer: (choices) => choices[0] }
    );
    expect(run.questions[0].text).toContain('Creating a page needs access beyond');
    expect(run.result.status).toBe('completed');
    const page = Object.values(session.state.pages).find((p) => p.route === '/visits/');
    expect(page).toBeDefined();
    const { header } = session.state.site.shell;
    const links = (header.nodes[header.rootIds[0]] as InstanceNode).props.links;
    expect(links).toEqual(
      expect.arrayContaining([expect.objectContaining({ link: expect.objectContaining({ type: 'page', target: page!.id }) })])
    );
    for (const [id, p] of Object.entries(before.pages)) expect(session.state.pages[id]).toEqual(p);
    await run.undo();
    expect(session.state).toEqual(before);
  });

  it('does not announce a page the model never built', async () => {
    const session = await deviceProject(start());
    const before = session.state;
    const run = await deviceRun(session, 'Create a Visits page.', {}, [{ say: 'I added a new Visits page.' }]);
    expect(run.result.status).toBe('no-changes');
    expect(run.message.text).not.toContain('I added a new Visits page');
    expect(session.state).toEqual(before);
  });

  it('still offers insertion on an existing page when the author asks for a section', async () => {
    const session = await deviceProject(start());
    const pageId = session.state.site.homePageId;
    const run = await deviceRun(session, 'Add an opening hours section to the home page.', {}, [
      [{ name: 'read_page', args: { pageId } }],
      { say: 'Which hours should I use?' }
    ]);
    expect(names(run.inputs[1])).toContain('add_section');
  });

  it('does not keep the new-page form after the author changes the request', async () => {
    const session = await deviceProject(start());
    const before = session.state;
    const pageId = before.site.homePageId;
    const run = await deviceRun(
      session,
      'Create a Visits page.',
      {},
      [[{ name: 'read_project', args: {} }], [{ name: 'read_page', args: { pageId } }], { say: 'Which hours should I use?' }],
      {
        onStep: (i, orch, id) => {
          if (i === 0) expect(orch.steer(id, 'Add the opening hours to Home instead.').ok).toBe(true);
        }
      }
    );
    expect(names(run.inputs[2])).toContain('add_section');
    expect(session.state).toEqual(before);
  });

  it('keeps the read tool during a repeated batch of several references until the normal cycle limit', async () => {
    const session = await deviceProject(start());
    const before = session.state;
    const pageId = before.site.homePageId;
    const pair = () => before.pages[pageId].rootIds.slice(0, 2).map((nodeId) => ({ name: 'read_page', args: { pageId, nodeId } }));
    const run = await deviceRun(session, 'Build a Visits page.', {}, [pair(), pair(), [create('visits')], { say: 'Visits is ready.' }]);
    expect(names(run.inputs[2])).toContain('read_page');
    expect(names(run.inputs[2])).toContain('upsert_page_with_sections');
    expect(run.result.status).toBe('completed');
    expect(Object.values(session.state.pages).find((p) => p.route === '/visits/')?.rootIds).toHaveLength(2);
    for (const [id, page] of Object.entries(before.pages)) expect(session.state.pages[id]).toEqual(page);
  });

  it.each([{ indices: [0, 0] }, { indices: [0, 1, 0, 1] }])(
    'breaks a repeated reference lookup before creating a page, $indices',
    async ({ indices }) => {
      const session = await deviceProject(start());
      const before = session.state;
      const pageId = before.site.homePageId;
      const lookup = (i: number) => [{ name: 'read_page', args: { pageId, nodeId: before.pages[pageId].rootIds[i] } }];
      const run = await deviceRun(session, 'Build a Visits page.', {}, [
        [{ name: 'read_page', args: { pageId } }],
        ...indices.map(lookup),
        [create('visits')],
        { say: 'Visits is ready.' }
      ]);
      const turn = indices.length + 1;
      expect(names(run.inputs[turn - 1])).toContain('read_page');
      expect(names(run.inputs[turn])).not.toContain('read_page');
      expect(names(run.inputs[turn])).toContain('upsert_page_with_sections');
      expect(names(run.inputs[turn + 1])).toContain('read_page');
      expect(run.result.status).toBe('completed');
      expect(Object.values(session.state.pages).find((p) => p.route === '/visits/')?.rootIds).toHaveLength(2);
      for (const [id, page] of Object.entries(before.pages)) expect(session.state.pages[id]).toEqual(page);
    }
  );

  it.each(['home', '/', 'about', '/about/'])('will not turn a request for a new page into an update at %s', async (slug) => {
    const session = await deviceProject(start());
    const before = session.state;
    const run = await deviceRun(session, 'Add a new Visits page.', {}, [[create(slug)], { say: 'Added Visits.' }]);
    expect(session.state).toEqual(before);
    expect(run.result.status).toBe('no-changes');
    expect(run.result.summary).not.toContain('Added Visits');
  });
});
