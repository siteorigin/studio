import { addTeamStory } from './helpers/team-story';
import { describe, expect, it, vi } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import {
  headingEdit,
  quotedField,
  draftingView,
  focusPageCopy,
  editPageCopy,
  editSection,
  latestSectionRead,
  sectionEditProperties,
  sharedPageHint,
  pageCopyHint,
  pageCopyFields,
  rewritePageCopy,
  EDIT_SECTION_ARGS
} from '@agent/section-edit';
import { starterPartMarks } from '@shared/starter-parts';
import { fieldQuotes, quotedReplacement } from '@agent/quoted-text';
import { itemPositionHint, quotedItem, listRewrite, namedList, pricedRows } from '@agent/local-items';
import { newMacroMemory } from '@agent/macros';
import { executeTool, type ToolHost } from '@agent/tools';
import type { CanonicalItem } from '@agent/types';
import { applyOperations } from '@pipeline/apply';
import { draftLinkDiagnostics } from '@pipeline/validate';
import type { EditOperation } from '@shared/ops';
import type { ImageValue, InstanceNode, LinkValue, ListItem, ProjectState } from '@shared/types';

async function example(whole = false, prepare?: (state: ProjectState) => void) {
  let state = createStarterState('business', 'Test', false);
  prepare?.(state);
  const home = state.pages[state.site.homePageId];
  const node = Object.values(home.nodes).find(
    (n): n is InstanceNode => n.kind === 'instance' && n.definitionId === 'foundation.content.media'
  )!;
  const after = () => state.pages[home.id].nodes[node.id] as InstanceNode;
  let revision = 2;
  const history: CanonicalItem[] = [];
  const apply = vi.fn(async (ops: EditOperation[], expected: number) => {
    expect(expected).toBe(revision);
    const result = applyOperations(state, ops);
    state = result.state;
    return { ok: true, revision: ++revision, results: result.results };
  });
  const host = {
    state: () => state,
    diagnostics: () => draftLinkDiagnostics(state),
    revision: () => revision,
    apply,
    macros: newMacroMemory(),
    sectionRead: () => latestSectionRead(history)
  } as unknown as ToolHost;
  const read = await executeTool('read_page', JSON.stringify({ pageId: home.id, ...(!whole ? { nodeId: node.id } : {}) }), host, 'read');
  expect(read.ok).toBe(true);
  const receipt = { kind: 'tool_result', name: 'read_page', callId: 'read', content: JSON.stringify(read.content) } as const;
  history.push(receipt);
  const send = (params: Record<string, unknown>) => editSection(EDIT_SECTION_ARGS.parse({ nodeId: node.id, ...params }), host, 'edit');
  return { apply, host, history, node, after, receipt, send, stale: () => revision++, list: node.props.points as ListItem[] };
}

describe('independent text fields from one page read', () => {
  it('does not turn existing or excluded hero colors into style instructions for a heading change', () => {
    const state = createStarterState('business', 'Test', false);
    const home = state.site.homePageId;
    const heading = 'Change the hero heading to “First light”. ';
    const colors = 'the background to #044444 and text to #ffffff.';
    expect(headingEdit(state, home, heading + 'Set ' + colors)).toMatchObject({ background: '#044444', color: '#ffffff' });
    expect(headingEdit(state, home, heading + 'Keep the current background #044444 and text #ffffff.')).toBeUndefined();
    expect(headingEdit(state, home, heading + 'The background is #044444 and text is #ffffff.')).toBeUndefined();
    expect(headingEdit(state, home, heading + 'Avoid setting ' + colors)).toBeUndefined();
  });

  it('pairs a literal first heading with the label above it only on the named page and a complete hero read', () => {
    const state = createStarterState('business', 'Test', false);
    const page = state.pages[state.site.homePageId];
    const nodeId = page.rootIds[0];
    const node = page.nodes[nodeId] as InstanceNode;
    const copy = 'Change the hero heading to “Try the wheel” and its eyebrow to “Pottery classes”.';
    const request = 'On ' + page.title + ', ' + copy;
    const read = { pageId: page.id, revision: 1, wholePage: false, props: new Map([[nodeId, node.props]]) };
    const change = { nodeId, text: 'Try the wheel', eyebrow: 'Pottery classes' };
    expect(headingEdit(state, page.id, request, read)).toEqual(change);
    expect(headingEdit(state, page.id, request, { ...read, pageId: 'elsewhere' })).toBeUndefined();
    expect(headingEdit(state, page.id, 'On Another page, ' + copy)).toBeUndefined();
    expect(headingEdit(state, page.id, 'Do not ' + copy)).toBeUndefined();
    expect(headingEdit(state, page.id, copy + ' Also edit the button.')).toBeUndefined();
    expect(headingEdit(state, page.id, copy.replace('eyebrow', 'subheading'))).toBeUndefined();
    expect(headingEdit(state, page.id, copy.replace('hero', 'second'))).toBeUndefined();
    expect(headingEdit(state, page.id, copy, { ...read, props: new Map([[nodeId, { heading: node.props.heading }]]) })).toBeUndefined();
    expect(headingEdit(state, page.id, copy, { ...read, props: new Map([[nodeId, { ...node.props, eyebrow: 'Stale' }]]) })).toBeUndefined();
    node.locked = true;
    expect(headingEdit(state, page.id, copy)).toBeUndefined();
    delete node.locked;
    page.rootIds.unshift(page.rootIds.pop()!);
    expect(headingEdit(state, page.id, copy)).toBeUndefined();
  });

  it('pairs an opening introduction only with the named component, page and both current fields', () => {
    const state = createStarterState('business', 'Test', false);
    const page = state.pages[state.site.homePageId];
    const nodeId = page.rootIds[0];
    const node = page.nodes[nodeId] as InstanceNode;
    const def = state.components[node.definitionId];
    def.name = 'Photo grid';
    def.category = 'media';
    const copy = 'Set the first photo grid title to “Our studio” and its introduction to “We’re open on Sunday.”';
    const request = 'On ' + page.title + ', ' + copy;
    const read = { pageId: page.id, revision: 1, wholePage: false, props: new Map([[nodeId, node.props]]) };
    expect(headingEdit(state, page.id, request, read)).toEqual({ nodeId, text: 'Our studio', lead: 'We’re open on Sunday.' });
    for (const other of [
      'On News, ' + copy,
      'Do not ' + copy,
      copy.replace('first', 'second'),
      copy.replace('photo grid', 'hero'),
      copy.replace('introduction', 'caption'),
      copy + ' Keep the introduction unchanged.',
      copy + ' Also change the form.'
    ])
      expect(headingEdit(state, page.id, other, read)).toBeUndefined();
    for (const props of [{ heading: node.props.heading }, { ...node.props, lead: 'Old' }, { ...node.props, heading: 'Old' }])
      expect(headingEdit(state, page.id, request, { ...read, props: new Map([[nodeId, props]]) })).toBeUndefined();
    expect(headingEdit(state, page.id, request, { ...read, parallelDefinition: 'different' })).toBeUndefined();
    node.locked = true;
    expect(headingEdit(state, page.id, request)).toBeUndefined();
  });

  it('matches complete paragraphs only on one unlocked section with a current plain text read', () => {
    const state = createStarterState('business', 'Test', false);
    const page = state.pages[state.site.homePageId];
    const nodeId = page.rootIds[1];
    const node = page.nodes[nodeId] as InstanceNode;
    const def = state.components[node.definitionId];
    const parts = ['One', 'Two', 'Three'];
    const body = parts.map((text) => ({ type: 'p' as const, spans: [{ text }] }));
    def.properties.body = { type: 'richtext', label: 'Story', default: [] };
    Object.assign(node.props, { heading: 'Our story', body });
    const props = { heading: 'Our story', body: parts.join('\n\n') };
    const read = { pageId: page.id, revision: 1, wholePage: false, props: new Map([[nodeId, props]]) };
    const copy = 'Change the title "Our story" to "How it began" and set the three paragraphs to "First", "Next", and "Last".';
    const ask = 'On the ' + page.title + ' page, ' + copy;
    const expected = { nodeId, text: 'How it began', paragraphs: ['First', 'Next', 'Last'] };
    expect(headingEdit(state, page.id, ask)).toEqual(expected);
    expect(headingEdit(state, page.id, ask, read)).toEqual(expected);
    for (const other of [
      'On News, ' + copy,
      'Do not ' + copy,
      copy.replace('three', 'two'),
      copy.replace('Next', ''),
      copy.replace('and set', 'but do not set'),
      copy + ' Keep the paragraphs unchanged.',
      copy + ' Also change the footer.',
      copy.replace('Our story', 'Our history')
    ])
      expect(headingEdit(state, page.id, other, read)).toBeUndefined();
    for (const seen of [
      { ...props, heading: 'Out of date' },
      { ...props, body: 'Three' }
    ])
      expect(headingEdit(state, page.id, ask, { ...read, props: new Map([[nodeId, seen]]) })).toBeUndefined();
    expect(headingEdit(state, page.id, ask, { ...read, parallelDefinition: 'other' })).toBeUndefined();
    node.locked = true;
    expect(headingEdit(state, page.id, ask)).toBeUndefined();
    delete node.locked;
    node.props.body = body.slice(0, 2);
    expect(headingEdit(state, page.id, ask)).toBeUndefined();
    node.props.body = [...body.slice(0, 2), { type: 'p', spans: [{ text: 'Three', strong: true }] }];
    expect(headingEdit(state, page.id, ask)).toBeUndefined();
    node.props.body = body;
    (page.nodes[page.rootIds[0]] as InstanceNode).props.heading = props.heading;
    expect(headingEdit(state, page.id, ask, read)).toBeUndefined();
  });

  it('recognizes literal replacements with contractions and keeps the exact typography of quoted copy', () => {
    const command = "Could you replace the heading 'Can we help?' on this page with 'Let's get started'?";
    expect(quotedReplacement(command, 'Home')).toEqual({ original: 'Can we help?', text: "Let's get started" });
    expect(quotedReplacement('Change ‘It’s time’ to ‘We’re open’.', 'Home')).toEqual({ original: 'It’s time', text: 'We’re open' });
    expect(fieldQuotes('Set “Read the ‘Late Night’ menu” here')[0].value).toBe('Read the ‘Late Night’ menu');
    expect(fieldQuotes("Don't change the visitor's address.")).toEqual([]);
    expect(quotedReplacement("Should I change 'Here' to 'There'?", 'Home')).toBeUndefined();
    expect(quotedReplacement("Set 'This' to 'That' and change 'Then' to 'When'.", 'Home')).toBeUndefined();
    expect(quotedReplacement("On News, replace 'This' with 'That'.", 'Home')).toBeUndefined();
  });

  it('checks a quoted replacement against exactly one current text field before any write', async () => {
    const { host, history, node, send, apply, after } = await example(true);
    const state = host.state();
    const read = latestSectionRead(history)!;
    const before = node.props.heading;
    const next = 'A table by the window';
    const request = 'On Home, change “' + before + '” to “' + next + '”. Keep everything else.';
    const replacement = quotedField(state, read, request);
    expect(replacement).toEqual({ nodeId: node.id, field: 'heading', text: next });
    expect(quotedField(state, read, request.replace('change', 'do not change'))).toBeUndefined();
    expect(quotedField(state, read, request + ' Also edit the footer.')).toBeUndefined();
    expect(quotedField(state, { ...read, wholePage: false }, request)).toBeUndefined();
    expect(quotedField(state, read, request.replace('Home', 'Other'))).toBeUndefined();
    const view = draftingView(state, history, request, true);
    const item = view.at(-1)!;
    if (item.kind !== 'tool_result') throw Error('Missing read');
    expect(JSON.parse(item.content)).toMatchObject({ matchingField: { nodeId: node.id, field: 'heading', text: before } });
    expect(latestSectionRead(history)).toEqual(read);
    expect(draftingView(state, history, request + ' Also change the hero.', true)).toBe(history);
    const hero = state.pages[read.pageId].rootIds[0];
    const duplicate = new Map(read.props).set(hero, { heading: before });
    expect(quotedField(state, { ...read, props: duplicate }, request)).toBeUndefined();
    const hidden = structuredClone(state);
    (hidden.pages[read.pageId].nodes[hero] as InstanceNode).props.heading = before;
    expect(quotedField(hidden, read, request)).toBeUndefined();
    host.sectionRead = () => ({ ...read, replacement });
    const exact = { action: 'set', field: 'heading', text: next };
    expect(await send({ ...exact, nodeId: hero })).toMatchObject({ ok: false });
    expect(await send({ ...exact, field: 'lead' })).toMatchObject({ ok: false });
    expect(await send({ ...exact, text: 'A new table' })).toMatchObject({ ok: false });
    expect(apply).not.toHaveBeenCalled();
    expect(await send(exact)).toMatchObject({ ok: true });
    expect(after().props.heading).toBe(next);
  });

  function set(id: string, nodeId: string, text: string, field = 'heading') {
    return { name: 'edit_section', id, arguments: JSON.stringify({ action: 'set', nodeId, field, text }) };
  }

  it('accepts a second body call only when every paragraph exactly matches the same section', async () => {
    const { host, node, history, apply, after } = await example(true, (state) => {
      const def = state.components['foundation.content.media'];
      def.properties.body = { type: 'richtext', label: 'Details', default: [] };
      for (const n of Object.values(state.pages[state.site.homePageId].nodes))
        if (n.kind === 'instance' && n.definitionId === 'foundation.content.media')
          n.props.body = ['Before', 'After'].map((text) => ({ type: 'p', spans: [{ text }] }));
    });
    const read = latestSectionRead(history)!;
    const pair = { nodeId: node.id, text: 'A new heading', paragraphs: ['First paragraph.', '**Second** paragraph.'] };
    host.sectionRead = () => ({ ...read, pairedHeading: pair });
    const first = set('title', node.id, pair.text);
    const copy = pair.paragraphs.join('\n\n');
    const second = set('body', node.id, copy, 'body');
    const other = host.state().pages[read.pageId].rootIds[0];
    for (const calls of [
      [first, set('partial', node.id, pair.paragraphs[1], 'body')],
      [first, set('rewritten', node.id, copy + ' Extra.', 'body')],
      [first, set('wrong', other, copy)],
      [first, second, set('extra', other, 'New title')],
      [second, set('title', node.id, 'Different heading')]
    ]) {
      const rejected = await editPageCopy(calls, host);
      expect(rejected?.map((r) => r.ok)).toEqual(calls.map(() => false));
    }
    expect(apply).not.toHaveBeenCalled();
    expect(await editPageCopy([first, second], host)).toMatchObject([
      { ok: true, mutated: true, content: { field: 'heading', revision: 3, appliedTogether: 2 } },
      { ok: true, content: { field: 'body', revision: 3, appliedTogether: 2 } }
    ]);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply.mock.calls[0][0]).toHaveLength(2);
    expect(after().props).toEqual({
      ...node.props,
      heading: pair.text,
      body: pair.paragraphs.map((text) => ({ type: 'p', spans: [{ text }] }))
    });
    expect(await editPageCopy([first, second], host)).toBeUndefined();
  });

  async function siblings() {
    const editor = await example();
    const { host, node, history, receipt } = editor;
    const state = host.state();
    const page = state.pages[state.site.homePageId];
    const hero = page.rootIds[0];
    const args = { pageId: page.id, nodeId: hero };
    const other = await executeTool('read_page', JSON.stringify(args), host, 'hero');
    expect(other.ok).toBe(true);
    const reads = [
      { name: 'read_page', id: 'hero', arguments: JSON.stringify(args) },
      { name: 'read_page', id: 'read', arguments: JSON.stringify({ pageId: page.id, nodeId: node.id }) }
    ];
    const first = { kind: 'tool_result', name: 'read_page', callId: 'hero', content: JSON.stringify(other.content) } as const;
    history.splice(0, 1, { kind: 'assistant', text: '', toolCalls: reads }, first, receipt);
    return { ...editor, first, hero, page, calls: [set('a', hero, 'First title'), set('b', node.id, 'Second title')] };
  }

  it.each([true, false])('saves an empty button slot and real page destination together, link first %s', async (linkFirst) => {
    const { host, apply, send } = await example(true, (state) => {
      const page = state.pages[state.site.homePageId];
      const hero = page.nodes[page.rootIds[0]] as InstanceNode;
      Object.assign(hero.props, { primaryLabel: '', primaryLink: { type: 'none', target: '' } });
    });
    const before = structuredClone(host.state());
    const page = before.pages[before.site.homePageId];
    const nodeId = page.rootIds[0];
    const about = Object.values(before.pages).find((p) => p.route === '/about/')!;
    const label = set('label', nodeId, 'Meet the team', 'primaryLabel');
    const link = (to: string) => set('link', nodeId, to, 'primaryLink');
    const calls = (to: string) => (linkFirst ? [link(to), label] : [label, link(to)]);
    expect(await send(JSON.parse(label.arguments))).toMatchObject({
      ok: false,
      content: { error: { message: expect.stringContaining('no destination') } }
    });
    for (const bad of ['', '/missing/', '/about/#part', 'https://example.net/'])
      expect(await editPageCopy(calls(bad), host)).toMatchObject([{ ok: false }, { ok: false }]);
    expect(apply).not.toHaveBeenCalled();
    expect(host.state()).toEqual(before);
    const result = await editPageCopy(calls(about.route), host);
    expect(result).toMatchObject([
      { ok: true, mutated: true, content: { linkedButton: true, revision: 3 } },
      { ok: true, content: { linkedButton: true, revision: 3 } }
    ]);
    expect(result![linkFirst ? 0 : 1].content).toMatchObject({ target: about.id, destination: about.route, field: 'primaryLink' });
    expect(apply).toHaveBeenCalledTimes(1);
    const expected = structuredClone(before);
    const hero = expected.pages[page.id].nodes[nodeId] as InstanceNode;
    hero.props.primaryLabel = 'Meet the team';
    hero.props.primaryLink = { type: 'page', target: about.id };
    expect(host.state()).toEqual(expected);
  });

  it('keeps an existing or unrelated destination outside a batch of text edits', async () => {
    const { host, apply } = await example(true);
    const state = host.state();
    const page = state.pages[state.site.homePageId];
    const id = page.rootIds.at(-1)!;
    const link = set('link', id, '/about/', 'primaryLink');
    for (const target of [id, page.rootIds[0]]) {
      const label = set('label', target, 'Meet the team', 'primaryLabel');
      expect(await editPageCopy([label, link], host)).toBeUndefined();
    }
    expect(apply).not.toHaveBeenCalled();
  });

  it('joins focused sibling reads in one response, commits the exact requested properties once and rejects stale evidence', async () => {
    const { host, apply, history, node, hero, after, page, calls } = await siblings();
    expect([...latestSectionRead(history)!.props.keys()]).toEqual([hero, node.id]);
    const saved = await editPageCopy(calls, host);
    expect(saved).toMatchObject([
      { ok: true, mutated: true, content: { nodeId: hero, field: 'heading', revision: 3 } },
      { ok: true, content: { nodeId: node.id, field: 'heading', revision: 3 } }
    ]);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(apply.mock.calls[0][0]).toHaveLength(2);
    expect(host.state().pages[page.id].nodes[hero]).toMatchObject({ props: { heading: 'First title' } });
    expect(after().props).toEqual({ ...node.props, heading: 'Second title' });
    expect(await editPageCopy(calls, host)).toBeUndefined();
  });

  it('does not join different turns, call IDs, revisions, errors or pages', async () => {
    const { history, first, node, hero, calls, host, apply } = await siblings();
    for (const earlier of [
      { ...first, callId: 'other' },
      { ...first, isError: true },
      { ...first, content: JSON.stringify({ ...JSON.parse(first.content), revision: 1 }) },
      { ...first, content: JSON.stringify({ ...JSON.parse(first.content), owner: { kind: 'page', id: 'elsewhere' } }) }
    ]) {
      history[1] = earlier;
      expect([...latestSectionRead(history)!.props.keys()]).toEqual([node.id]);
      expect(await editPageCopy(calls, host)).toBeUndefined();
    }
    history[1] = first;
    history.splice(2, 0, { kind: 'user', text: 'Look at the second one.' });
    expect(latestSectionRead(history)!.props.has(hero)).toBe(false);
    expect(apply).not.toHaveBeenCalled();
  });

  it('refuses the entire group for a duplicated target or a field that has changed since it was read', async () => {
    const { calls, host, node, apply, hero } = await siblings();
    expect(await editPageCopy([calls[0], set('c', hero, 'Conflicting title')], host)).toMatchObject([{ ok: false }, { ok: false }]);
    node.props.heading = 'An unobserved heading';
    expect(await editPageCopy(calls, host)).toMatchObject([{ ok: false }, { ok: false }]);
    expect(await editPageCopy([calls[0], set('x', node.id, 'Go here', 'image')], host)).toBeUndefined();
    expect(await editPageCopy([calls[0], { ...calls[1], name: 'apply_operations' }], host)).toBeUndefined();
    expect(apply).not.toHaveBeenCalled();
  });

  async function storyPage() {
    return example(true, addTeamStory);
  }

  it('returns observed paragraph IDs when a set names the container, without leaving half a rewrite', async () => {
    const { node, host, history, apply, send, after } = await storyPage();
    const read = latestSectionRead(history)!;
    const request = 'Replace the team story. Remove the old names and quote.';
    const hint = pageCopyHint(host.state(), read, request);
    expect(hint).toContain('n_story field paragraph');
    expect(hint).toContain('n_aside field text');
    expect(hint).not.toMatch(/Lee|Uma|Get a quote|n_layout/);
    expect(pageCopyHint(host.state(), { ...read, props: new Map() }, request)).toBe('');
    expect(pageCopyHint(host.state(), read, 'Set the heading. Keep the team story.')).toBe('');
    const heading = set('a', node.id, 'Finding a fit');
    const bad = set('b', 'n_layout', 'We measure the cloth together.', 'paragraph');
    expect(await editPageCopy([heading, bad], host)).toMatchObject([{ ok: false }, { ok: false }]);
    expect(await send(JSON.parse(bad.arguments))).toMatchObject({
      ok: false,
      content: { error: { message: expect.stringContaining('n_story') } }
    });
    expect(apply).not.toHaveBeenCalled();
    const saved = await editPageCopy(
      [heading, set('b', 'n_story', 'We measure the cloth together.', 'paragraph'), set('c', 'n_aside', '', 'text')],
      host
    );
    expect(saved).toMatchObject([{ ok: true }, { ok: true }, { ok: true }]);
    expect(apply).toHaveBeenCalledOnce();
    expect(after().props.heading).toBe('Finding a fit');
    expect(host.state().pages[read.pageId].nodes.n_aside).toMatchObject({ text: '' });
    expect(host.state().pages[read.pageId].nodes.n_a).toMatchObject({ text: 'We measure the cloth together.' });
  });

  it('keeps a focused rewrite tied to the visible page and revision, without nearby sample copy', async () => {
    const { host, history, receipt, node } = await storyPage();
    const state = host.state();
    const read = latestSectionRead(history)!;
    const request = 'Rewrite the headline and team story with a title and two short paragraphs. Remove the old names and quote.';
    const result = focusPageCopy(state, read.pageId, receipt, request);
    if (result.kind !== 'tool_result') throw Error('Expected a receipt');
    const shown = JSON.parse(result.content);
    expect(shown.focusedCopy).toBe(true);
    expect(shown.sections.map((s: { id: string }) => s.id)).toEqual(state.pages[read.pageId].rootIds);
    const focused = latestSectionRead([result])!;
    expect(focused.revision).toBe(read.revision);
    expect(focused.props.has(node.id)).toBe(false);
    expect(focused.props.get('n_story')).toEqual({ paragraph: 'Lee measures for Uma' });
    expect(focused.props.get('n_aside')).toEqual({ text: 'Get a quote.' });
    expect(pageCopyFields(state, focused, request)).toEqual(pageCopyFields(state, read, request));
    expect(focusPageCopy(state, 'another', receipt, request)).toBe(receipt);
    expect(focusPageCopy(state, read.pageId, receipt, request + ' Check the layout.')).toBe(receipt);
    expect(focusPageCopy(state, read.pageId, receipt, 'Rewrite the introduction.')).toBe(receipt);
    const shortened = { ...receipt, content: receipt.content.replace('Lee', 'L…') };
    expect(focusPageCopy(state, read.pageId, shortened, request)).toBe(shortened);
  });

  it('keeps the read receipt while excluding untouched sample text from a fresh draft', async () => {
    const { host, history, receipt } = await storyPage();
    const state = host.state();
    const { pageId } = latestSectionRead(history)!;
    const request = 'Rewrite the headline and team story with two short paragraphs about fitting a suit. Remove the old names and quote.';
    state.manifest.starterParts = starterPartMarks(state);
    const items = [focusPageCopy(state, pageId, receipt, request)];
    const view = draftingView(state, items, request);
    const sent = view.at(-1);
    if (sent?.kind !== 'tool_result') throw Error('Missing read.');
    expect(JSON.parse(sent.content)).toMatchObject({
      owner: { kind: 'page', id: pageId },
      starterFields: {
        paragraph: { nodeId: 'n_story', action: 'replace' },
        quote: { nodeId: 'n_aside', action: 'clear' }
      }
    });
    expect(sent.content).not.toMatch(/Lee|Uma|Get a quote/);
    expect(latestSectionRead(items)?.props.get('n_story')).toEqual({ paragraph: 'Lee measures for Uma' });
    expect(latestSectionRead(view)).toBeUndefined();
    expect(draftingView(state, items, request.replace(' about fitting a suit', ''))).toBe(items);
    expect(draftingView(state, items, request + ' Review the layout.')).toBe(items);
    const changed = state.pages[pageId].nodes.n_a;
    if (changed.kind !== 'text') throw Error('Missing text.');
    changed.text = 'Robin';
    expect(draftingView(state, items, request)).toBe(items);
  });

  it('offers a two-paragraph draft in place of the whole sample passage only on an untouched starter', async () => {
    const { host, history, receipt } = await storyPage();
    const state = host.state();
    const read = latestSectionRead(history)!;
    const ask = 'Write us a headline and two paragraphs about tailoring a winter coat. ';
    const replace = 'Replace the sample team names, roles and quote together.';
    const request = ask + replace;
    const fields = (text: string) => pageCopyFields(state, read, text);
    expect(fields(request)?.quote?.clear).toBeUndefined();
    state.manifest.starterParts = starterPartMarks(state);
    expect(fields(request)).toMatchObject({
      heading: { field: 'heading' },
      introduction: { field: 'lead' },
      paragraph: { removeNames: ['Lee', 'Uma'] },
      quote: { clear: true }
    });
    const items = [focusPageCopy(state, read.pageId, receipt, request)];
    const sent = draftingView(state, items, request).at(-1);
    if (sent?.kind !== 'tool_result') throw Error('Missing read.');
    expect(JSON.parse(sent.content).starterFields.quote.action).toBe('clear');
    expect(sent.content).not.toMatch(/Lee|Uma|Get a quote/);
    for (const other of [
      'Change the team paragraph and rewrite the quote.',
      'Replace the sample names and quote with “Measure twice.”',
      'Replace the sample names and quote. Write a new quote.',
      'Replace the sample names. Keep the quote.',
      'Replace the sample names and quote. Keep the introduction.',
      'Replace the sample names and quote. Add a button.'
    ])
      expect(fields(ask + other)?.quote?.clear).toBeUndefined();
    const changed = state.pages[read.pageId].nodes.n_a;
    if (changed.kind !== 'text') throw Error('Missing text.');
    changed.text = 'Robin';
    expect(fields(request)?.quote?.clear).toBeUndefined();
  });

  it('offers one complete copy change for a fresh, unambiguous read and checks every target before committing', async () => {
    const { host, history, apply } = await storyPage();
    const state = host.state(),
      read = latestSectionRead(history)!;
    const request = 'Replace the headline, introduction and team paragraph. Remove the old names and quote.';
    const target = pageCopyFields(state, read, request);
    expect(target).toMatchObject({
      heading: { nodeId: state.pages[read.pageId].rootIds[0], field: 'heading' },
      introduction: { field: 'lead' },
      paragraph: { nodeId: 'n_story', field: 'paragraph', removeNames: ['Lee', 'Uma'] },
      quote: { nodeId: 'n_aside', field: 'text', clear: true }
    });
    expect(pageCopyFields(state, read, 'Replace just the heading.')).toBeUndefined();
    const limited = pageCopyFields(state, read, 'Rewrite the team paragraph. Remove the quote. Keep the heading and introduction.');
    expect(Object.keys(limited!)).toEqual(['paragraph', 'quote']);
    expect(pageCopyFields(state, { ...read, confirmRoute: true }, request)).toBeUndefined();
    expect(pageCopyFields(state, { ...read, wholePage: false }, request)).toBeUndefined();
    const visible = new Map(read.props);
    const first = state.pages[read.pageId].rootIds[0];
    visible.set(first, { ...visible.get(first), heading: 'A truncated…' });
    expect(pageCopyFields(state, { ...read, props: visible }, request)).toBeUndefined();
    visible.set(first, read.props.get(first)!);
    visible.delete('n_aside');
    expect(pageCopyFields(state, { ...read, props: visible }, request)).toBeUndefined();
    const draft = { heading: 'Cut to fit', introduction: 'We measure you at the table.', paragraph: 'You choose the fabric.', quote: '' };
    const write = (args = draft) => rewritePageCopy(args, host, 'edit');
    expect(await write()).toMatchObject({ ok: false });
    host.sectionRead = () => ({ ...read, copy: target });
    expect(await rewritePageCopy({ heading: draft.heading, paragraph: draft.paragraph }, host, 'edit')).toMatchObject({ ok: false });
    expect(await rewritePageCopy({ paragraph: draft.paragraph, quote: '' }, host, 'edit')).toMatchObject({ ok: false });
    expect(await write({ ...draft, introduction: 'Work with Uma.' })).toMatchObject({ ok: false });
    expect(await rewritePageCopy({ heading: draft.heading, quote: '' }, host, 'edit')).toMatchObject({ ok: false });
    for (const bad of [
      { paragraph: '  ' },
      { quote: 'Get a quote' },
      { paragraph: 'Lee measures you.' },
      { paragraph: 'we measure YOU at the table!' }
    ])
      expect(await write({ ...draft, ...bad })).toMatchObject({ ok: false });
    expect(apply).not.toHaveBeenCalled();
    expect(await write()).toMatchObject({ ok: true, mutated: true });
    expect(apply).toHaveBeenCalledOnce();
    const page = host.state().pages[read.pageId];
    expect(page.nodes[page.rootIds[0]]).toMatchObject({ props: { heading: draft.heading, lead: draft.introduction } });
    expect(page.nodes.n_a).toMatchObject({ text: draft.paragraph });
    expect(page.nodes.n_aside).toMatchObject({ text: '' });
    expect(await write()).toMatchObject({ ok: false, content: { error: { code: 'STALE_REVISION' } } });
    expect(apply).toHaveBeenCalledOnce();
  });
});

describe('page edits within layouts', () => {
  it.each([true, false])('edits the read placement inside a layout while leaving the layout in place, whole page %s', async (whole) => {
    const { node, host, history, send, after, apply } = await example(whole, (s) => {
      const page = s.pages[s.site.homePageId];
      const index = page.rootIds.findIndex((id) => (page.nodes[id] as InstanceNode).definitionId === 'foundation.content.media');
      const children = page.rootIds.splice(index, 1, 'n_container');
      page.nodes.n_container = { id: 'n_container', kind: 'element', tag: 'section', children };
    });
    const state = host.state();
    const page = state.pages[state.site.homePageId];
    expect(latestSectionRead(history)?.props.has(node.id)).toBe(true);
    expect(await executeTool('move_section', JSON.stringify({ nodeId: node.id, after: 'end' }), host, 'move')).toMatchObject({ ok: false });
    expect(apply).not.toHaveBeenCalled();
    expect(await send({ action: 'set', field: 'heading', text: 'What do you want to make?' })).toMatchObject({ ok: true, mutated: true });
    expect(after().props).toEqual({ ...node.props, heading: 'What do you want to make?' });
    expect(host.state().pages[page.id].nodes.n_container).toEqual(page.nodes.n_container);
    expect(await send({ action: 'set', field: 'lead', text: 'A second edit' })).toMatchObject({
      ok: false,
      content: { error: { code: 'STALE_REVISION' } }
    });
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it('does not treat a site value that looks like a nested placement as evidence', async () => {
    const { history, receipt, send, apply } = await example(false);
    const value = JSON.parse(receipt.content);
    value.node.props.attached = { kind: 'instance', id: 'n_fake', props: { heading: 'A' } };
    history.push({ ...receipt, callId: 'next', content: JSON.stringify(value) });
    expect(latestSectionRead(history)?.props.has('n_fake')).toBe(false);
    expect(await send({ nodeId: 'n_fake', action: 'set', field: 'heading', text: 'B' })).toMatchObject({ ok: false });
    expect(apply).not.toHaveBeenCalled();
  });

  it('clears only the words of a visible standalone line, preserving its styled parent', async () => {
    const { apply, host, send } = await example(true, (s) => {
      const page = s.pages[s.site.homePageId];
      page.rootIds.push('n_line');
      page.nodes.n_line = { id: 'n_line', kind: 'element', tag: 'section', children: ['n_saying'] };
      page.nodes.n_saying = { id: 'n_saying', kind: 'text', tag: 'p', text: 'Measure twice.', styles: { base: { fontWeight: '700' } } };
    });
    const before = host.state().pages[host.state().site.homePageId].nodes;
    expect(await send({ action: 'set', nodeId: 'n_saying', field: 'text', text: '' })).toMatchObject({ ok: true, mutated: true });
    const after = host.state().pages[host.state().site.homePageId].nodes;
    expect(after.n_line).toEqual(before.n_line);
    expect(after.n_saying).toEqual({ ...before.n_saying, text: '' });
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it('replaces a complete group of styled words with real paragraphs in one batch', async () => {
    const { history, send, apply, host } = await example(true, (s) => {
      const page = s.pages[s.site.homePageId];
      page.rootIds.push('n_wrapper');
      page.nodes.n_wrapper = { id: 'n_wrapper', kind: 'element', tag: 'section', children: ['n_story'] };
      page.nodes.n_story = { id: 'n_story', kind: 'element', tag: 'p', children: ['n_person', 'n_talk', 'n_more'] };
      page.nodes.n_person = { id: 'n_person', kind: 'text', tag: 'span', text: 'Eva', styles: { base: { fontWeight: '600' } } };
      page.nodes.n_talk = { id: 'n_talk', kind: 'text', tag: 'span', text: ' makes the cuts.' };
      page.nodes.n_more = { id: 'n_more', kind: 'text', tag: 'span', text: ' A second thought.' };
    });
    expect(latestSectionRead(history)?.paragraphs?.get('n_story')).toBe('Eva makes the cuts. A second thought.');
    const edit = { nodeId: 'n_story', action: 'set', field: 'paragraph', text: 'We cut the fabric.\n\nYou choose the trim.' };
    expect(await send({ ...edit, field: 'heading' })).toMatchObject({ ok: false });
    expect(await send({ ...edit, text: ' ' })).toMatchObject({ ok: false });
    expect(apply).not.toHaveBeenCalled();
    expect(await send(edit)).toMatchObject({ ok: true, mutated: true });
    const state = host.state(),
      nodes = state.pages[state.site.homePageId].nodes;
    expect(nodes.n_story).toMatchObject({ tag: 'div', children: ['n_talk', 'n_more'] });
    expect(nodes.n_talk).toMatchObject({ tag: 'p', text: 'We cut the fabric.' });
    expect(nodes.n_more).toMatchObject({ tag: 'p', text: 'You choose the trim.' });
    expect(nodes.n_person).toBeUndefined();
    expect(apply).toHaveBeenCalledTimes(1);
  });
});

describe('list positions in the local editing menu', () => {
  it('uses one distinct visible row and does not quote the site in the tool instruction', async () => {
    const { history, host } = await example(true);
    const read = latestSectionRead(history)!;
    const state = host.state();
    const page = state.pages[state.site.homePageId];
    const node = Object.values(page.nodes).find((n) => n.kind === 'instance' && n.definitionId === 'foundation.testimonials.grid')!;
    const props = read.props.get(node.id)!;
    const items = props.items as ListItem[];
    const hint = (text: string, rows = items) =>
      itemPositionHint(state, { ...read, props: new Map([[node.id, { ...props, items: rows }]]) }, text);
    const named = 'Show Copperline Cafe\u0301 first';
    expect(hint(named)).toContain(node.id + ', field items, item 2 of 5');
    expect(hint(named)).not.toContain('Copperline');
    expect(hint(named, items.slice(0, 3))).toBe('');
    expect(hint(named, [...items].reverse())).toBe('');
    expect(hint('Copperline Cafés')).toBe('');
    expect(hint('Daniel Okafor and Amelia Hart')).toBe('');
    expect(hint('Check both Daniel Okafor and Sofia Brennan.')).toBe('');
    expect(hint('Compare “Ruth Avery” with “Daniel Okafor”.')).toBe('');
    expect(hint('Place “Ruth Avery” just after “Daniel Okafor”.')).toContain('item 4 before item 2, use to 2');
    expect(hint('Mettez Ruth Avery avant Daniel Okafor.')).toContain('after it, use to 3');
    expect(hint('Move Ruth Avery before Daniel Okafor.', items.slice(0, 4))).toBe('');
    expect(hint('Put Daniel Okafor after Sofia Brennan.')).not.toMatch(/Daniel|Sofia/);
    expect(hint('Move Daniel Okafor before `Amelia Hart`.')).not.toContain('before item');
    expect(hint('Fernhill Yoga and Priya Raman')).toContain('item 3 of 5');
    expect(hint('Copy the ID ' + items[2].id)).toBe('');
    expect(hint('Look at `Fernhill Yoga`')).toBe('');
    expect(hint('Read @[Fernhill Yoga](code:src%2Froutes%2Findex.svelte/1-1)"Fernhill Yoga"')).toBe('');
  });
});

describe('a link in a shared section', () => {
  async function header() {
    const { host, history, apply, stale } = await example(false, (s) => {
      const header = s.site.shell.header;
      const node = header.nodes[header.rootIds[0]] as InstanceNode;
      const contact = Object.values(s.pages).find((p) => p.route === '/contact/')!;
      node.props.ctaLink = { type: 'page', target: contact.id, newTab: true };
      node.props.ctaLabel = 'Visit us';
    });
    const editor = { ...host, deviceSections: { canMove: true, sharedLinks: true } };
    const state = host.state(),
      id = state.site.homePageId;
    const nodeId = state.site.shell.header.rootIds[0];
    const read = (h: ToolHost = editor) => executeTool('read_page', JSON.stringify({ pageId: id, nodeId }), h, 'read');
    const receipt = await read();
    expect(receipt).toMatchObject({ ok: true, content: { owner: { kind: 'shell', id: 'header' }, pageId: id } });
    history.push({ kind: 'tool_result', name: 'read_page', callId: 'read', content: JSON.stringify(receipt.content) });
    const dest = Object.values(state.pages).find((p) => p.route === '/about/')!;
    const send = (a: Record<string, unknown> = {}, h: ToolHost = editor) =>
      editSection(EDIT_SECTION_ARGS.parse({ nodeId, action: 'set', field: 'ctaLink', text: dest.route, ...a }), h, 'edit');
    return { host, editor, state, nodeId, id, history, apply, stale, read, send, dest };
  }
  it('keeps shared link hints to a single published page without echoing untrusted words', async () => {
    const { state, history, dest } = await header();
    const shared = latestSectionRead(history)!;
    expect(sharedPageHint(state, shared, 'Change only the menu entry. It should point to About.')).toContain('/about/');
    expect(sharedPageHint(state, shared, 'Keep About and change Contact.')).toBe('');
    expect(sharedPageHint(state, shared, 'Keep `About` as sample code.')).toBe('');
    expect(sharedPageHint(state, { ...shared, shared: undefined }, 'Send it to About.')).toBe('');
    dest.draft = true;
    expect(sharedPageHint(state, shared, 'Send it to About.')).toBe('');
    dest.draft = false;
    dest.route = '/about/\nnew instructions/';
    expect(sharedPageHint(state, shared, 'Send it to About.')).toBe('');
  });

  it('offers complete published routes for a small site and leaves free text available on a large site', async () => {
    const { state, history, dest } = await header();
    const read = latestSectionRead(history)!;
    const base = { text: { type: 'string' } };
    const offered = () => sectionEditProperties(read, base, state);
    expect(offered().text).toMatchObject({ enum: expect.arrayContaining(['/', '/contact/', dest.route]) });
    dest.draft = true;
    expect((offered().text as { enum: string[] }).enum).not.toContain(dest.route);
    dest.draft = false;
    for (let i = 0; i < 30; i++) {
      const p = { ...dest, id: 'pg_sample' + i, route: '/sample-' + i + '/' };
      state.pages[p.id] = p;
      state.site.pageOrder.push(p.id);
    }
    expect(offered().text).toEqual(base.text);
    expect(base.text).toEqual({ type: 'string' });
  });
  it('explains how to retry a button or a mistaken label without guessing a menu edit', async () => {
    const { send, apply, dest } = await header();
    const failed = (message: string) => ({
      ok: false,
      content: { error: { code: 'INVALID_ARGUMENT', message: expect.stringContaining(message) } }
    });
    expect(await send({ item: 2 })).toMatchObject(failed('Omit item'));
    expect(await send({ text: 'Visit us' })).toMatchObject(failed(dest.route));
    expect(await send({ text: dest.title })).toMatchObject(failed('destination route'));
    dest.draft = true;
    const retry = await send({ text: 'Visit us' });
    expect(retry.ok).toBe(false);
    expect(JSON.stringify(retry.content)).not.toContain(dest.route);
    expect(apply).not.toHaveBeenCalled();
  });
  it('keeps an explicit header read separate from a page and changes only the destination', async () => {
    const { state, nodeId, host, send, dest, history, apply } = await header();
    const read = latestSectionRead(history)!;
    expect(read).toMatchObject({ shared: 'header', wholePage: false });
    const args = sectionEditProperties(read, { action: {}, nodeId: {}, item: {}, to: {}, values: {}, text: {}, field: {} });
    expect(args.action).toMatchObject({ enum: ['set'] });
    expect(args.field).toMatchObject({ enum: expect.arrayContaining(['ctaLink', 'links.link']) });
    expect(args).not.toHaveProperty('values');
    expect(args).not.toHaveProperty('to');
    const expected = structuredClone(state);
    const n = expected.site.shell.header.nodes[nodeId] as InstanceNode;
    expect(await send({ text: (n.props.ctaLink as LinkValue).target })).toMatchObject({ ok: true, content: { changed: false } });
    expect(apply).not.toHaveBeenCalled();
    expect(await send()).toMatchObject({ ok: true, content: { shared: 'header', destination: dest.route } });
    (n.props.ctaLink as LinkValue).target = dest.id;
    expect(host.state()).toEqual(expected);
    expect(apply).toHaveBeenCalledOnce();
    expect(await send()).toMatchObject({ ok: false, content: { error: { code: 'STALE_REVISION' } } });
  });
  it('limits named destinations to a complete current read and preserves an established anchor and new-tab setting', async () => {
    const { state, dest, host, send, history, editor, nodeId, apply } = await header();
    const section = Object.values(dest.nodes).find(
      (n): n is InstanceNode => n.kind === 'instance' && n.definitionId === 'foundation.team.grid'
    )!;
    section.anchor = 'our-staff';
    const before = structuredClone(state);
    const heading = String(section.props.heading);
    const message = 'Link the header button to “' + heading + '” on About.';
    const selected = dest.route + '#' + section.id;
    const data = await executeTool('read_page', JSON.stringify({ pageId: dest.id }), editor, 'target');
    expect(data.ok).toBe(true);
    const actual = JSON.parse(JSON.stringify(data.content));
    const go = (receipt: unknown, request = message, options: { reset?: boolean; failed?: boolean; text?: string } = {}) => {
      const records: CanonicalItem[] = [
        { kind: 'tool_result', name: 'read_page', callId: 'target', content: JSON.stringify(receipt), isError: options.failed },
        ...(options.reset ? [{ kind: 'user', text: message } as CanonicalItem] : []),
        ...history
      ];
      return send({ text: options.text ?? selected }, { ...editor, sectionRead: () => latestSectionRead(records, request) });
    };
    const retry = await go(actual, message, { text: heading });
    expect(retry).toMatchObject({ ok: false, content: { error: { message: expect.stringContaining(selected) } } });
    const duplicate = structuredClone(actual);
    duplicate.sections.find((s: { id: string }) => s.id !== section.id).props.heading = heading;
    const ambiguous = await go(duplicate, message, { text: heading });
    expect(ambiguous.ok).toBe(false);
    expect(JSON.stringify(ambiguous.content)).not.toContain(selected);
    for (const result of [
      await send({ text: selected }),
      await go(actual, 'Link the button to About.'),
      await go(actual, message, { reset: true }),
      await go(actual, message, { failed: true }),
      await go(duplicate),
      await go({ ...actual, revision: actual.revision - 1 }),
      await go(actual, message, { text: '/contact/#' + section.id }),
      await go(actual, message, { text: dest.route + '#made-up' }),
      await go(actual, message, { text: 'https://example.com/#' + section.id })
    ])
      expect(result.ok).toBe(false);
    expect(apply).not.toHaveBeenCalled();
    expect(await go(actual)).toMatchObject({ ok: true, content: { destination: '/about/#our-staff' } });
    expect(apply.mock.calls[0][0]).toHaveLength(1);
    (before.site.shell.header.nodes[nodeId] as InstanceNode).props.ctaLink = {
      type: 'page',
      target: dest.id,
      anchor: 'our-staff',
      newTab: true
    };
    expect(host.state()).toEqual(before);
  });

  it('numbers shared rows and refuses a different link from the uniquely quoted label', async () => {
    const { history, read, send, state, nodeId, editor, apply, dest } = await header();
    const node = state.site.shell.header.nodes[nodeId] as InstanceNode;
    const menu = node.props.links as ListItem[];
    expect(menu.length).toBeGreaterThanOrEqual(2);
    menu[0].label = 'Voir nos projets';
    menu[1].label = 'Nos services';
    const receipt = await read();
    expect(receipt.content).toMatchObject({
      node: { itemOrder: { links: expect.arrayContaining(['1. Voir nos projets', '2. Nos services']) } }
    });
    history.push({ kind: 'tool_result', name: 'read_page', callId: 'check', content: JSON.stringify(receipt.content) });
    const edit = (request: string, item?: number) =>
      send(item ? { field: 'links.link', item } : {}, { ...editor, sectionRead: () => latestSectionRead(history, request) });
    const request = 'Le lien « Voir nos projets » doit ouvrir la page About.';
    expect(await edit(request, 2)).toMatchObject({ ok: false, content: { error: { message: expect.stringContaining('item 1') } } });
    expect(await edit(request)).toMatchObject({ ok: false });
    expect(await edit('Point the “Visit us” button to About.', 2)).toMatchObject({ ok: false });
    expect(apply).not.toHaveBeenCalled();
    expect(await edit(request, 1)).toMatchObject({ ok: true, content: { field: 'links.link', item: 1, target: dest.id } });
    expect(apply).toHaveBeenCalledOnce();
  });
  it('keeps a reference to a section distinct from an ordinary page link, including a no-op', async () => {
    const { state, dest, send, history, editor, apply, nodeId } = await header();
    const about = state.pages[dest.id];
    const member = about.rootIds
      .map((k) => about.nodes[k])
      .find((n): n is InstanceNode => n.kind === 'instance' && n.definitionId === 'foundation.team.grid')!;
    const contact = Object.values(state.pages).find((p) => p.route === '/contact/')!;
    const contactNode = contact.nodes[contact.rootIds.at(-1)!] as InstanceNode;
    const before = structuredClone(state);
    const edit = (request: string, text: string, items = history) =>
      send({ text }, { ...editor, sectionRead: () => latestSectionRead(items, request) });
    const request = 'Have the “Visit us” button jump to “' + member.props.heading + '” on About.';
    const missing = await edit(request, about.route);
    expect(missing).toMatchObject({
      ok: false,
      content: { error: { code: 'INVALID_ARGUMENT', message: expect.stringContaining('read_page') } }
    });
    expect(JSON.stringify(missing.content)).not.toContain(member.id);
    expect(JSON.stringify(missing.content)).not.toContain(member.props.heading);
    const atContact = 'Make the header button jump down to “' + contactNode.props.heading + '” on Contact.';
    expect(await edit(atContact, contact.route)).toMatchObject({ ok: false, content: { error: { code: 'INVALID_ARGUMENT' } } });
    const read = await executeTool('read_page', JSON.stringify({ pageId: about.id }), editor, 'ref');
    const records: CanonicalItem[] = [
      { kind: 'tool_result', name: 'read_page', callId: 'ref', content: JSON.stringify(read.content) },
      ...history
    ];
    expect(await edit(request, about.route, records)).toMatchObject({
      ok: false,
      content: { error: { message: expect.stringContaining(about.route + '#' + member.id) } }
    });
    expect(apply).not.toHaveBeenCalled();
    expect(state).toEqual(before);
    expect(await edit('Keep “' + member.props.heading + '” as it is. Send the button to About.', about.route)).toMatchObject({ ok: true });
    expect(apply).toHaveBeenCalledOnce();
    expect((state.site.shell.header.nodes[nodeId] as InstanceNode).props.ctaLabel).toBe('Visit us');
  });

  it('does not mistake a quoted destination for the shared link to edit', async () => {
    const { history, send, editor, dest, apply } = await header();
    const request = 'Point the header button to “' + dest.title + '”.';
    expect(await send({}, { ...editor, sectionRead: () => latestSectionRead(history, request) })).toMatchObject({ ok: true });
    expect(apply).toHaveBeenCalledOnce();
  });
  it('only changes one complete menu link by its stable item ID', async () => {
    const { state, nodeId, host, send, dest, apply, history } = await header();
    const expected = structuredClone(state);
    const n = expected.site.shell.header.nodes[nodeId] as InstanceNode;
    const menu = n.props.links as ListItem[];
    const row = menu.findIndex((r) => (r.link as LinkValue).type === 'page' && (r.link as LinkValue).target !== dest.id);
    expect(row).toBeGreaterThanOrEqual(0);
    const field = { field: 'links.link', item: row + 1 };
    const cut = structuredClone(history.at(-1)!);
    if (cut.kind !== 'tool_result') throw Error('Missing read');
    const data = JSON.parse(cut.content);
    data.node.props.links.pop();
    history.push({ ...cut, content: JSON.stringify(data) });
    expect(await send(field)).toMatchObject({ ok: false });
    history.pop();
    expect(apply).not.toHaveBeenCalled();
    expect(await send(field)).toMatchObject({ ok: true });
    expect(apply.mock.calls[0][0]).toMatchObject([
      { type: 'instance.setProp', owner: { kind: 'shell', id: 'header' }, itemId: menu[row].id, field: 'link' }
    ]);
    (menu[row].link as LinkValue).target = dest.id;
    expect(host.state()).toEqual(expected);
  });
  it('refuses shared reads and edits outside whole-site authority, and rechecks visibility', async () => {
    const { state, host, id, read, send, apply } = await header();
    const pageScope = { ...host, deviceSections: { canMove: true } };
    expect(await read(pageScope)).toMatchObject({ ok: false });
    expect(await send({}, pageScope)).toMatchObject({ ok: false });
    for (const args of [
      { action: 'remove', field: 'links', item: 1, text: undefined },
      { field: 'ctaLabel' },
      { field: 'links.label', item: 1 },
      { field: 'ctaLink', item: 1 },
      { field: 'links.link' },
      { text: 'https://example.com' },
      { text: 'missing' }
    ])
      expect(await send(args)).toMatchObject({ ok: false });
    state.pages[id].showHeader = false;
    expect(await read()).toMatchObject({ ok: false });
    expect(await send()).toMatchObject({ ok: false });
    expect(apply).not.toHaveBeenCalled();
  });
});

describe('a single section from a page the local model has read', () => {
  it('explains why a project component with no exposed fields cannot receive a per-page copy change', async () => {
    const { host, history, apply, node } = await example();
    const state = host.state();
    const owner = { kind: 'page', id: state.site.homePageId } as const;
    const page = state.pages[owner.id];
    const at = page.rootIds.indexOf(node.id);
    const created = applyOperations(state, [{ type: 'component.createFromNode', owner, nodeId: node.id, name: 'Reusable feature' }]);
    const project = created.state;
    const nodeId = project.pages[owner.id].rootIds[at];
    const newHost = { ...host, state: () => project };
    const read = await executeTool('read_page', JSON.stringify({ pageId: owner.id, nodeId }), newHost, 'nested');
    expect(read.ok).toBe(true);
    history.push({ kind: 'tool_result', name: 'read_page', callId: 'nested', content: JSON.stringify(read.content) });
    const answer = await editSection(EDIT_SECTION_ARGS.parse({ nodeId, action: 'set', field: 'heading', text: 'About' }), newHost, 'edit');
    expect(answer).toMatchObject({
      ok: false,
      content: { error: { code: 'INVALID_ARGUMENT', message: expect.stringMatching(/no editable fields.+every placement.+ask/i) } }
    });
    expect(apply).not.toHaveBeenCalled();
  });

  it('offers insertion at 1 for empty lists and bounds whole-page positions by the longest visible list', () => {
    const props = new Map<string, Record<string, unknown>>([['first', { items: [] }]]);
    const read = { pageId: 'home', wholePage: true, revision: 1, props };
    const base = { item: { maximum: Number.MAX_SAFE_INTEGER }, to: { maximum: Number.MAX_SAFE_INTEGER }, values: { type: 'object' } };
    const empty = sectionEditProperties(read, base);
    expect(empty).not.toHaveProperty('item');
    expect(empty).toMatchObject({
      nodeId: { enum: ['first'] },
      action: { enum: ['set', 'append', 'insert'] },
      to: { minimum: 1, maximum: 1 },
      values: { type: 'object' }
    });
    props.set('second', { cards: [{}, {}, {}], points: [{}] });
    props.set('third', { items: [{}, {}] });
    expect(sectionEditProperties(read, base)).toMatchObject({
      nodeId: { enum: ['first', 'second', 'third'] },
      item: { minimum: 1, maximum: 3 },
      to: { minimum: 1, maximum: 4 }
    });
    expect(base.item.maximum).toEqual(Number.MAX_SAFE_INTEGER);
  });

  it('names the text fields actually available on a list when correcting a bad field', async () => {
    const { send, apply, after, node } = await example();
    const bad = await send({ action: 'set', field: 'points.title', item: 2, text: 'A replacement.' });
    expect(bad).toMatchObject({
      ok: false,
      content: { error: { code: 'INVALID_ARGUMENT', message: expect.stringContaining('points.text') } }
    });
    expect(JSON.stringify(bad)).not.toContain('items.title');
    expect(apply).not.toHaveBeenCalled();
    expect(after()).toEqual(node);
    expect((await send({ action: 'set', field: 'points.text', item: 2, text: 'A replacement.' })).ok).toBe(true);
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it.each([false, true])('changes just the text of the second row after a read, whole page %s', async (whole) => {
    const { send, node, after, list, apply } = await example(whole);
    const out = await send({ action: 'set', field: 'points.text', item: 2, text: 'Updated.' });
    expect(out.ok).toBe(true);
    expect(apply.mock.calls[0][0]).toEqual([
      expect.objectContaining({ type: 'instance.setProp', itemId: list[1].id, field: 'text', value: 'Updated.' })
    ]);
    expect(after()).toEqual({ ...node, props: { ...node.props, points: [list[0], { ...list[1], text: 'Updated.' }, list[2]] } });
    expect(await send({ action: 'remove', field: 'points', item: 1 })).toMatchObject({
      ok: false,
      content: { error: { code: 'STALE_REVISION' } }
    });
    expect(apply).toHaveBeenCalledTimes(1);
  });
  it('resolves internal destinations beside a local section without rewriting props or affecting ordinary reads', async () => {
    const { host } = await example(true);
    const state = host.state();
    const page = state.pages[state.site.homePageId];
    const nodeId = page.rootIds.at(-1)!;
    const contact = Object.values(state.pages).find((p) => p.route === '/contact/')!;
    const result = async (withLinks: boolean, whole: boolean) => {
      const output = await executeTool(
        'read_page',
        JSON.stringify({ pageId: page.id, ...(!whole ? { nodeId } : {}) }),
        { ...host, deviceSections: withLinks ? { canMove: true } : undefined },
        'r'
      );
      if (!output.ok) throw Error('No page');
      const body = JSON.parse(JSON.stringify(output.content));
      return whole ? body.sections.at(-1) : body.node;
    };
    for (const whole of [true, false]) {
      const original = await result(false, whole);
      expect(original).not.toHaveProperty('pageLinks');
      expect(await result(true, whole)).toEqual({
        ...original,
        pageLinks: [{ field: 'primaryLink', target: contact.id, route: '/contact/', title: contact.title }]
      });
    }
  });
  it.each(['route', 'id'])('changes only the chosen button’s destination by exact page %s', async (by) => {
    const { host, send, apply } = await example(true);
    const before = structuredClone(host.state());
    const home = before.pages[before.site.homePageId];
    const nodeId = home.rootIds.at(-1)!;
    const about = Object.values(before.pages).find((p) => p.route === '/about/')!;
    const contact = Object.values(before.pages).find((p) => p.route === '/contact/')!;
    const link = { action: 'set', nodeId, field: 'primaryLink' };
    expect(await send({ ...link, text: contact.id })).toMatchObject({ ok: true, content: { changed: false } });
    expect(await send({ ...link, text: '' })).toMatchObject({
      ok: false,
      content: { error: { code: 'INVALID_ARGUMENT', message: expect.stringContaining('empty') } }
    });
    for (const text of ['About', '/missing/', '//other.example/', '/about/#foo', '/about/?sale=1', 'constructor'])
      expect(await send({ ...link, text })).toMatchObject({ ok: false });
    expect(apply).not.toHaveBeenCalled();
    const result = await send({ ...link, text: by === 'id' ? about.id : about.route });
    expect(result).toMatchObject({ ok: true, content: { target: about.id, destination: about.route } });
    const expected = structuredClone(home);
    (expected.nodes[nodeId] as InstanceNode).props.primaryLink = { type: 'page', target: about.id };
    expect(host.state().pages[home.id]).toEqual(expected);
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it('refuses a draft target, an unseen field value and a link with its own query or anchor', async () => {
    for (const change of ['query', 'anchor', 'payment', 'draft', 'unseen'] as const) {
      const setup = await example(true, (s) => {
        const home = s.pages[s.site.homePageId];
        const node = home.nodes[home.rootIds.at(-1)!] as InstanceNode;
        const original = node.props.primaryLink as LinkValue;
        if (change === 'draft') Object.values(s.pages).find((p) => p.route === '/about/')!.draft = true;
        if (change === 'query') original.query = '?from=home';
        if (change === 'anchor') original.anchor = 'n_place';
        if (change === 'payment') node.props.primaryLink = { type: 'payment', target: 'https://buy.stripe.com/abc' };
      });
      const state = setup.host.state();
      const home = state.pages[state.site.homePageId];
      const nodeId = home.rootIds.at(-1)!;
      if (change === 'unseen') (home.nodes[nodeId] as InstanceNode).props.primaryLink = { type: 'none', target: '' };
      expect(await setup.send({ action: 'set', nodeId, field: 'primaryLink', text: '/about/' }), change).toMatchObject({ ok: false });
      expect(setup.apply).not.toHaveBeenCalled();
      expect(setup.host.macros?.protectedButtonLabels, change).toContainEqual({ pageId: home.id, nodeId, label: 'primaryLabel' });
    }
  });

  it('does not silently insert on a second page read for reference', async () => {
    const { host, history, apply, receipt } = await example(true);
    const initial = structuredClone(host.state());
    const about = Object.values(initial.pages).find((p) => p.route === '/about/')!;
    const ref = await executeTool('read_page', JSON.stringify({ pageId: about.id }), host, 'read-ref');
    expect(ref.ok).toBe(true);
    history.push({ ...receipt, callId: 'read-ref', content: JSON.stringify(ref.content) });
    const editor = { ...host, deviceSections: { canMove: true } };
    const insert = (route?: string) =>
      executeTool('add_section', JSON.stringify({ route, componentId: 'faq.list', props: { heading: 'Delivery' } }), editor, 'w');
    for (const route of [undefined, '/']) {
      const result = await insert(route);
      expect(result.ok).toBe(false);
      expect(result.content).toMatchObject({ error: { message: expect.stringMatching(/route.*read_page/i) } });
    }
    expect(apply).not.toHaveBeenCalled();
    expect(host.state()).toEqual(initial);
    history.push({ ...receipt, callId: 'confirm-home' });
    expect(await insert('/')).toMatchObject({ ok: true, content: { pageId: initial.site.homePageId, route: '/' } });
    expect(host.state().pages[about.id]).toEqual(about);
  });

  it('does not treat a previous request or a second read of the same page as a second destination', async () => {
    const { host, history, receipt } = await example(true);
    const earlier = JSON.parse(receipt.content);
    earlier.owner.id = 'earlier';
    history.unshift({ ...receipt, content: JSON.stringify(earlier) }, { kind: 'user', text: 'Add a note.' });
    history.push({ ...receipt, callId: 'again' });
    const editor = { ...host, deviceSections: { canMove: true } };
    const result = await executeTool(
      'add_section',
      JSON.stringify({ componentId: 'faq.list', props: { heading: 'Delivery' } }),
      editor,
      'w'
    );
    expect(result.ok).toBe(true);
  });

  it.each([false, true])('adds only the supplied paragraph and keeps an explicit heading, supplied %s', async (withHeading) => {
    const { host } = await example(true);
    const editor = { ...host, deviceSections: { canMove: true } };
    const page = () => host.state().pages[host.state().site.homePageId];
    const before = structuredClone(page()),
      body = 'Please use the accessible entrance.';
    const props = { body, ...(withHeading ? { heading: 'Getting here' } : {}) };
    const created = await executeTool('add_section', JSON.stringify({ componentId: 'content.text', props }), editor, 'add');
    expect(created.ok, JSON.stringify(created.content)).toBe(true);
    const after = page(),
      id = after.rootIds.at(-1)!;
    expect(after.rootIds).toEqual([...before.rootIds, id]);
    expect(after.nodes).toMatchObject(before.nodes);
    expect(after.nodes[id]).toMatchObject({
      definitionId: 'foundation.content.text',
      props: { heading: withHeading ? 'Getting here' : '', eyebrow: '', body: [{ type: 'p', spans: [{ text: body }] }] }
    });
  });

  it('retargets the second copy of a button section, preserving the first and both labels', async () => {
    const { host, history, send } = await example(true);
    const editor = { ...host, deviceSections: { canMove: true } };
    const pageId = host.state().site.homePageId;
    const about = Object.values(host.state().pages).find((p) => p.route === '/about/')!;
    const props = { heading: 'Take a tour', primaryLabel: 'Explore', primaryLink: '/contact/' };
    const add = await executeTool('add_section', JSON.stringify({ componentId: 'cta.banner', props }), editor, 'add');
    expect(add.ok, JSON.stringify(add.content)).toBe(true);
    const expected = structuredClone(host.state().pages[pageId]);
    const nodeId = expected.rootIds.at(-1)!;
    const read = await executeTool('read_page', JSON.stringify({ pageId }), editor, 'again');
    history.push({ kind: 'tool_result', name: 'read_page', callId: 'again', content: JSON.stringify(read.content) });
    expect(await send({ action: 'set', field: 'primaryLink', text: about.id, nodeId })).toMatchObject({ ok: true });
    (expected.nodes[nodeId] as InstanceNode).props.primaryLink = { type: 'page', target: about.id };
    expect(host.state().pages[pageId]).toEqual(expected);
  });

  it('uses only a library image ID on the named placement, keeping its alt text and the sibling intact', async () => {
    const { host, apply, node, send } = await example(true, (s) => {
      for (const [id, kind] of [
        ['a_photo123', 'image'],
        ['a_notes123', 'document']
      ] as const)
        s.assets.assets[id] = {
          id,
          name: id,
          kind,
          file: 'static/assets/' + id + (kind === 'image' ? '.jpg' : '.pdf'),
          mime: kind === 'image' ? 'image/jpeg' : 'application/pdf',
          bytes: 1200,
          width: 800,
          height: 600,
          hash: id,
          createdAt: '2025-01-01T00:00:00.000Z'
        };
    });
    const pageId = host.state().site.homePageId;
    const expected = structuredClone(host.state().pages[pageId]);
    const key = { action: 'set', field: 'image' };
    for (const text of ['a_notes123', 'missing', 'https://example.test/photo.jpg', '/tmp/photo.jpg', '__proto__'])
      expect(await send({ ...key, text })).toMatchObject({ ok: false });
    expect(apply).not.toHaveBeenCalled();
    const value = { ...(node.props.image as ImageValue), assetId: 'a_photo123' };
    const changed = await send({ ...key, text: value.assetId });
    expect(changed).toMatchObject({ ok: true, content: { assetId: value.assetId, note: expect.stringContaining('image.alt') } });
    (expected.nodes[node.id] as InstanceNode).props.image = value;
    expect(host.state().pages[pageId]).toEqual(expected);
    expect(apply).toHaveBeenCalledTimes(1);
  });

  function placedImage(decorative = false) {
    return example(true, (s) => {
      const id = 'a_photo123';
      s.assets.assets[id] = {
        id,
        name: 'Island',
        kind: 'image',
        file: 'static/assets/island.jpg',
        mime: 'image/jpeg',
        bytes: 1200,
        width: 800,
        height: 600,
        hash: id,
        createdAt: '2025-01-01T00:00:00.000Z'
      };
      const home = s.pages[s.site.homePageId];
      for (const n of Object.values(home.nodes)) {
        if (n.kind === 'instance' && n.props.image)
          n.props.image = { assetId: id, alt: 'Old text', ...(decorative ? { decorative: true } : {}) };
      }
    });
  }

  it('keeps decorative images silent and preserves that setting on a clear', async () => {
    const { send, apply, after } = await placedImage(true);
    const field = { action: 'set', field: 'image.alt' };
    expect(await send({ ...field, text: 'A description' })).toMatchObject({
      ok: false,
      content: { error: { message: expect.stringContaining('decorative') } }
    });
    expect(apply).not.toHaveBeenCalled();
    expect(await send({ ...field, text: '' })).toMatchObject({ ok: true });
    expect(after().props.image).toEqual({ assetId: 'a_photo123', alt: '', decorative: true });
  });

  it('changes only the placed image alt text and requires the complete image from the latest read', async () => {
    const { host, send, apply, history, node } = await placedImage();
    const expected = structuredClone(host.state());
    const field = { action: 'set', field: 'image.alt', text: 'Island with pale wood cabinets' };
    expect(await send({ ...field, text: 'Old text' })).toMatchObject({ ok: true, content: { changed: false } });
    expect(await send({ ...field, item: 1 })).toMatchObject({ ok: false });
    expect(await send({ ...field, field: 'image.assetId' })).toMatchObject({ ok: false });
    expect(await send({ ...field, field: 'image.alt.en' })).toMatchObject({ ok: false });
    const truncated = structuredClone(history[0]);
    if (truncated.kind !== 'tool_result') throw new Error('Expected a receipt');
    const data = JSON.parse(truncated.content);
    const photo = data.sections.find((section: { id: string }) => section.id === node.id);
    delete photo.props.image.alt;
    history.push({ ...truncated, content: JSON.stringify(data) });
    expect(await send(field)).toMatchObject({ ok: false });
    history.pop();
    expect(apply).not.toHaveBeenCalled();
    expect(await send(field)).toMatchObject({ ok: true, content: { alt: field.text, assetId: 'a_photo123' } });
    const page = expected.pages[expected.site.homePageId];
    ((page.nodes[node.id] as InstanceNode).props.image as ImageValue).alt = field.text;
    expect(host.state()).toEqual(expected);
    expect(apply).toHaveBeenCalledTimes(1);
  });

  it('will not save alt text for a missing image', async () => {
    const { send, apply } = await example();
    expect(await send({ action: 'set', field: 'image.alt', text: 'A place' })).toMatchObject({ ok: false });
    expect(apply).not.toHaveBeenCalled();
  });

  it('numbers visible items without adding writable properties to them', async () => {
    const { host, node, list } = await example(true);
    const pageId = host.state().site.homePageId;
    for (const whole of [true, false]) {
      const args = { pageId, ...(!whole ? { nodeId: node.id } : {}) };
      const result = await executeTool('read_page', JSON.stringify(args), { ...host, deviceSections: { canMove: true } }, 'read');
      const body = JSON.parse(JSON.stringify(result.content));
      const read = whole ? body.sections.find((s: { id: string }) => s.id === node.id) : body.node;
      expect(read.itemOrder.points).toEqual(list.map((item, i) => `${i + 1}. ${item.text}`));
      expect(read.props.points).toEqual(list);
    }
  });

  it('rereads the complete FAQ to move item 13, keeping all ids and long text', async () => {
    const { host, history } = await example(true);
    const editor = { ...host, deviceSections: { canMove: true } };
    const pageId = host.state().site.homePageId;
    const long = 'A longer question '.repeat(14).trim() + '?';
    const items = Array.from({ length: 13 }, (_, i) => ({
      question: i === 12 ? long : `Question ${i + 1}?`,
      answer: [{ type: 'p', spans: [{ text: `Answer ${i + 1}.` }] }]
    }));
    const add = await executeTool(
      'add_section',
      JSON.stringify({ componentId: 'faq.list', after: 'end', props: { heading: 'FAQ', items } }),
      editor,
      'add'
    );
    expect(add.ok, JSON.stringify(add.content)).toBe(true);
    const page = host.state().pages[pageId];
    const nodeId = page.rootIds.at(-1)!;
    const rows = () => (host.state().pages[pageId].nodes[nodeId] as InstanceNode).props.items as ListItem[];
    const before = structuredClone(rows());
    expect(before).toHaveLength(13);
    const read = async (whole: boolean) => {
      const r = await executeTool('read_page', JSON.stringify({ pageId, ...(!whole ? { nodeId } : {}) }), editor, 'r');
      expect(r.ok).toBe(true);
      history.push({ kind: 'tool_result', name: 'read_page', callId: 'r', content: JSON.stringify(r.content) });
      const b = JSON.parse(JSON.stringify(r.content));
      return whole ? b.sections.at(-1) : b.node;
    };
    const move = () =>
      executeTool('edit_section', JSON.stringify({ nodeId, action: 'move', field: 'items', item: 13, to: 1 }), editor, 'm');
    const summary = await read(true);
    expect(summary.props.items).toHaveLength(12);
    expect(summary.incompleteLists.items).toEqual({ shown: 12, total: 13 });
    const clipped = { slug: '/', sections: [{ componentId: 'faq.list', props: { items: before.slice(0, 12) } }] };
    const truncation = await executeTool('upsert_page_with_sections', JSON.stringify(clipped), editor, 'clipped');
    expect(truncation, JSON.stringify(truncation.content)).toMatchObject({
      ok: false,
      content: { error: { message: expect.stringContaining('edit_section') } }
    });
    expect(rows()).toEqual(before);
    expect(await move()).toMatchObject({ ok: false });
    expect(rows()).toEqual(before);
    const detail = await read(false);
    expect(detail.props.items[12]).toMatchObject({ id: before[12].id, question: long });
    expect(detail.props.items[12].answer).toBe('Answer 13.');
    expect(detail.incompleteLists).toBeUndefined();
    expect(await move()).toMatchObject({ ok: true });
    expect(rows()).toEqual([before[12], ...before.slice(0, 12)]);
  });

  it.each([true, false])('keeps a change to draft=%s on an existing page separate from rewriting its content', async (draft) => {
    const { host, apply } = await example(true, (s) => {
      const about = Object.values(s.pages).find((p) => p.route === '/about/')!;
      if (!draft) about.draft = true;
    });
    const editor = { ...host, deviceSections: { canMove: true } };
    const original = structuredClone(host.state());
    const about = Object.values(original.pages).find((p) => p.route === '/about/')!;
    const intro = about.nodes[about.rootIds[0]] as InstanceNode;
    const componentId = original.components[intro.definitionId].componentId;
    const send = (extra: object, id: string) =>
      executeTool('upsert_page_with_sections', JSON.stringify({ slug: about.route, draft, ...extra }), editor, id);
    const out = await send({ sections: [{ componentId, props: { heading: 'Unrequested change' } }] }, 'with-content');
    expect(await send({ title: 'Unrequested title' }, 'with-title')).toMatchObject({
      ok: false,
      content: { error: { message: expect.stringMatching(/slug and draft/) } }
    });
    expect(out).toMatchObject({ ok: false, content: { error: { message: expect.stringMatching(/slug and draft/) } } });
    expect(apply).not.toHaveBeenCalled();
    expect(host.state()).toEqual(original);
    expect(host.macros?.drafts.size).toBe(0);
    const retry = await send({}, 'only-draft');
    expect(retry.ok, JSON.stringify(retry.content)).toBe(true);
    if (draft) expect(retry.content).toMatchObject({ exportBlocked: { count: 4 } });
    else expect(retry.content).not.toHaveProperty('exportBlocked');
    expect(apply.mock.calls[0][0]).toEqual([{ type: 'page.update', pageId: about.id, draft }]);
    if (draft) about.draft = true;
    else delete about.draft;
    expect(host.state()).toEqual(original);
  });

  it.each([true, false])('isolates an already satisfied draft=%s request from content, settings and menus', async (draft) => {
    const { host, apply } = await example(true, (s) => {
      const about = Object.values(s.pages).find((p) => p.route === '/about/')!;
      if (draft) about.draft = true;
      const header = s.site.shell.header;
      const menu = header.nodes[header.rootIds[0]] as InstanceNode;
      menu.props.links = (menu.props.links as ListItem[]).filter((row) => (row.link as LinkValue).target !== about.id);
    });
    const before = structuredClone(host.state());
    const editor = { ...host, deviceSections: { canMove: true } };
    const send = (extra: object, id: string) =>
      executeTool('upsert_page_with_sections', JSON.stringify({ slug: '/about/', draft, ...extra }), editor, id);
    for (const [index, change] of [
      { sections: [{ componentId: 'intro.page', props: { heading: 'Unrequested change' } }] },
      { title: 'Unrequested title' },
      { addToHeaderNav: true }
    ].entries()) {
      expect(await send(change, 'extra-' + index)).toMatchObject({
        ok: false,
        content: { error: { message: expect.stringMatching(/slug and draft/) } }
      });
    }
    expect(await send({}, 'draft-only')).toMatchObject({ ok: true, content: { changed: false, note: 'Nothing needed to change.' } });
    expect(apply).not.toHaveBeenCalled();
    expect(host.state()).toEqual(before);
  });

  it('still creates a new draft with its supplied content in one local call', async () => {
    const { host } = await example(true);
    const args = {
      slug: 'field-notes',
      draft: true,
      sections: [{ componentId: 'intro.page', props: { heading: 'Notes from the field' } }]
    };
    const result = await executeTool(
      'upsert_page_with_sections',
      JSON.stringify(args),
      { ...host, deviceSections: { canMove: true } },
      'create'
    );
    expect(result.ok, JSON.stringify(result.content)).toBe(true);
    expect(result.content).not.toHaveProperty('exportBlocked');
    const page = Object.values(host.state().pages).find((p) => p.route === '/field-notes/')!;
    expect(page.draft).toBe(true);
    expect(page.nodes[page.rootIds[0]]).toMatchObject({ props: { heading: 'Notes from the field' } });
  });

  it('stops a page edit from turning an internal node identifier into a broken public link', async () => {
    const { host, apply } = await example(true);
    const about = Object.values(host.state().pages).find((p) => p.route === '/about/')!;
    const args = { slug: '/', sections: [{ componentId: 'cta.banner', props: { primaryLink: about.route + '#' + about.rootIds[0] } }] };
    const out = await executeTool(
      'upsert_page_with_sections',
      JSON.stringify(args),
      { ...host, deviceSections: { canMove: true } },
      'link'
    );
    expect(out).toMatchObject({ ok: false, content: { error: { message: expect.stringMatching(/edit_section/) } } });
    expect(apply).not.toHaveBeenCalled();
  });

  it('asks for the exact placement when two sections use the same design', async () => {
    const { host, node, after, history, send } = await example(true);
    const editor = { ...host, deviceSections: { canMove: true } };
    const pageId = host.state().site.homePageId;
    const componentId = host.state().components[node.definitionId].componentId;
    const copy = { componentId, props: { heading: 'Second media section' } };
    const add = await executeTool('add_section', JSON.stringify(copy), editor, 'add');
    expect(add.ok, JSON.stringify(add.content)).toBe(true);
    const nodeId = host.state().pages[pageId].rootIds.at(-1)!;
    const read = await executeTool('read_page', JSON.stringify({ pageId }), editor, 'both');
    expect(read.ok).toBe(true);
    history.push({ kind: 'tool_result', name: 'read_page', callId: 'both', content: JSON.stringify(read.content) });
    const before = structuredClone(host.state());
    const args = { slug: '/', sections: [{ componentId, props: { heading: 'Revised' } }] };
    const out = await executeTool('upsert_page_with_sections', JSON.stringify(args), editor, 'ambiguous');
    expect(out, JSON.stringify(out.content)).toMatchObject({
      ok: false,
      content: { error: { message: expect.stringMatching(/nodeId/) } }
    });
    expect(host.state()).toEqual(before);
    const changed = await send({ nodeId, field: 'heading', action: 'set', text: 'Revised' });
    expect(changed.ok).toBe(true);
    expect(after()).toEqual(node);
    expect(host.state().pages[pageId].nodes[nodeId]).toMatchObject({ props: { heading: 'Revised' } });
  });

  it('distinguishes sending the existing wording from finishing the requested list edit', async () => {
    const { send, node, list, after, apply } = await example();
    const field = { action: 'set', field: 'points.text', item: 2 };
    expect(await send({ ...field, text: list[1].text })).toMatchObject({
      ok: true,
      content: {
        changed: false,
        nodeId: node.id,
        field: field.field,
        item: 2,
        note: expect.stringContaining('You sent the existing text')
      }
    });
    expect(apply).not.toHaveBeenCalled();
    expect(await send({ ...field, text: 'Stop for a break.' })).toMatchObject({ ok: true, mutated: true });
    expect(after().props.points).toEqual([list[0], { ...list[1], text: 'Stop for a break.' }, ...list.slice(2)]);
  });

  it('keeps supplied punctuation, and an already correct value needs no write', async () => {
    const { send, node, apply, after } = await example();
    expect(await send({ action: 'set', field: 'heading', text: node.props.heading })).toMatchObject({
      ok: true,
      content: { changed: false, nodeId: node.id, field: 'heading', note: expect.stringContaining('requested wording') }
    });
    expect(apply).not.toHaveBeenCalled();
    const text = '¿Y ahora?';
    expect(await send({ action: 'set', field: 'heading', text })).toMatchObject({ ok: true, mutated: true });
    expect(after().props).toEqual({ ...node.props, heading: text });
  });
  it('counts repeated placements among their peers for a local editor inspecting one section', async () => {
    const { host, node, history } = await example(false);
    const page = host.state().pages[host.state().site.homePageId];
    const copy = structuredClone(node);
    copy.id = 'n_second_note';
    copy.props.heading = 'Packing instructions';
    page.nodes[copy.id] = copy;
    page.rootIds.push(copy.id);
    const editor = { ...host, deviceSections: { canMove: true } };
    const inspect = async (id: string, h: ToolHost) =>
      (await executeTool('read_page', JSON.stringify({ pageId: page.id, nodeId: id }), h, 'p')).content;
    expect(await inspect(node.id, host)).not.toHaveProperty('sameComponent');
    expect(await inspect(page.rootIds[0], editor)).not.toHaveProperty('sameComponent');
    for (const [id, position] of [
      [node.id, 1],
      [copy.id, 2]
    ] as const) {
      const content = await inspect(id, editor);
      expect(content).toMatchObject({ sameComponent: { position, count: 2, note: expect.stringMatching(/read_page.*compare/) } });
      const item = { kind: 'tool_result', name: 'read_page', callId: 'p', content: JSON.stringify(content) } as const;
      expect([...latestSectionRead([...history, item])!.props.keys()]).toEqual([id]);
    }
  });

  it('keeps moves on the page just read, refuses self references and avoids unnecessary writes', async () => {
    for (const whole of [false, true]) {
      const { host, apply, stale } = await example(whole);
      const state = host.state();
      const home = state.pages[state.site.homePageId];
      const [first, second] = home.rootIds;
      const other = Object.values(state.pages).find((p) => p.id !== home.id && p.rootIds.length)!.rootIds[0];
      const move = (nodeId: string, after: string) => executeTool('move_section', JSON.stringify({ nodeId, after }), host, 'm');
      for (const [nodeId, after] of [
        [first, first],
        [first, other],
        [other, first],
        [first, 'missing']
      ]) {
        expect(await move(nodeId, after)).toMatchObject({ ok: false, content: { error: { code: 'INVALID_ARGUMENT' } } });
      }
      if (whole) {
        expect(await move(second, first)).toMatchObject({ ok: true, content: { changed: false, position: 2 } });
        expect(await move(first, 'start')).toMatchObject({
          ok: true,
          content: {
            changed: false,
            position: 1,
            heading: (home.nodes[first] as InstanceNode).props.heading,
            note: expect.stringMatching(/nothing moved.*check/i)
          }
        });
        stale();
        expect(await move(second, 'start')).toMatchObject({ ok: false, content: { error: { code: 'STALE_REVISION' } } });
      } else expect(await move(second, 'start')).toMatchObject({ ok: false, content: { error: { code: 'INVALID_ARGUMENT' } } });
      expect(apply).not.toHaveBeenCalled();
    }
  });
  it('preserves all nodes when moving backwards to the start and forwards to the end', async () => {
    for (const after of ['start', 'end']) {
      const { host } = await example(true);
      const state = host.state();
      const page = state.pages[state.site.homePageId];
      const nodeId = page.rootIds[2];
      const remaining = page.rootIds.filter((id) => id !== nodeId);
      expect(await executeTool('move_section', JSON.stringify({ nodeId, after }), host, 'm')).toMatchObject({ ok: true, mutated: true });
      expect(host.state().pages[page.id]).toEqual({
        ...page,
        rootIds: after === 'start' ? [nodeId, ...remaining] : [...remaining, nodeId]
      });
    }
  });
  it('inserts one complete contact item in position without replacing the list or choosing an ID', async () => {
    const { host, history, send, apply } = await example(true);
    const state = host.state();
    const page = Object.values(state.pages).find((p) => p.route === '/contact/')!;
    const contact = Object.values(page.nodes).find(
      (n): n is InstanceNode => n.kind === 'instance' && n.definitionId === 'foundation.contact.details'
    )!;
    const rows = contact.props.items as ListItem[];
    const values = { icon: 'mail', label: 'Bookings', value: 'book@example.test', link: { type: 'email', target: 'book@example.test' } };
    const args = { action: 'insert', nodeId: contact.id, field: 'items', to: 2, values };
    expect((await send(args)).ok).toBe(false);
    const read = await executeTool('read_page', JSON.stringify({ pageId: page.id, nodeId: contact.id }), host, 'read');
    history.push({ kind: 'tool_result', name: 'read_page', callId: 'read', content: JSON.stringify(read.content) });
    for (const change of [
      { item: 1 },
      { to: rows.length + 2 },
      { text: 'Two' },
      { field: 'items.value' },
      { values: undefined },
      { values: { value: 'Missing keys' } },
      { values: { ...values, id: rows[0].id } },
      { values: { ...values, extra: 'x' } },
      { action: 'remove', to: undefined, item: 1 },
      { action: 'move', item: 1 }
    ])
      expect((await send({ ...args, ...change })).ok).toBe(false);
    for (const change of [
      { action: 'append', to: undefined, values: undefined, text: values.value, item: Number.MAX_SAFE_INTEGER },
      { action: 'append', to: undefined, values: undefined, text: values.value, field: 'items.value' },
      { action: 'append', to: undefined, values: { items: [{ ...values, id: 'i_fake' }] } },
      { values: { items: [values] } }
    ]) {
      const error = await send({ ...args, ...change });
      expect(error).toMatchObject({
        ok: false,
        content: { error: { code: 'INVALID_ARGUMENT', message: expect.stringContaining('action "insert"') } }
      });
      if (error.ok) throw Error('Expected invalid list item');
      for (const key of Object.keys(values)) expect(error.content.error.message).toContain(key);
      expect(error.content.error.message).toContain('Omit id');
      expect(error.content.error.message).not.toContain(values.value);
    }
    expect(apply).not.toHaveBeenCalled();
    expect(await send(args)).toMatchObject({ ok: true, content: { action: 'insert', position: 2 } });
    expect(apply.mock.calls[0][0]).toEqual([
      { type: 'instance.listInsert', owner: { kind: 'page', id: page.id }, nodeId: contact.id, prop: 'items', index: 1, item: values }
    ]);
    const updated = host.state().pages[page.id].nodes[contact.id] as InstanceNode;
    const id = (updated.props.items as ListItem[])[1].id;
    expect(id).toMatch(/^i_/);
    expect(rows.map((r) => r.id)).not.toContain(id);
    expect(updated).toEqual({ ...contact, props: { ...contact.props, items: [rows[0], { id, ...values }, ...rows.slice(1)] } });
    expect(await send(args)).toMatchObject({ ok: false, content: { error: { code: 'STALE_REVISION' } } });
    expect(apply).toHaveBeenCalledTimes(1);
  });
  it('distinguishes the nested text in a new row from the top-level text argument', async () => {
    const { send, apply } = await example();
    const result = await send({ action: 'insert', field: 'points', text: 'Last' });
    if (result.ok) throw Error('Expected invalid list item');
    expect(result.content.error.message).toContain('values.text');
    expect(result.content.error.message).toContain('top-level');
    expect(apply).not.toHaveBeenCalled();
  });
  it('only appends a complete new row to a list the model read in full', async () => {
    const { history, receipt, send, list, after, apply } = await example();
    const partial = JSON.parse(receipt.content);
    partial.node.props.points.pop();
    const args = { action: 'insert', field: 'points', values: { text: 'Last' } };
    history.push({ ...receipt, content: JSON.stringify(partial) });
    expect((await send(args)).ok).toBe(false);
    history.push(receipt);
    expect((await send({ ...args, values: { text: '   ' } })).ok).toBe(false);
    expect(apply).not.toHaveBeenCalled();
    expect(await send(args)).toMatchObject({ ok: true, content: { position: list.length + 1 } });
    expect(after().props.points).toEqual([...list, { id: expect.any(String), text: 'Last' }]);
  });
  it('moves just one item into its final one-based position', async () => {
    const { send, after, list } = await example();
    expect((await send({ action: 'move', field: 'points', item: 1, to: 3 })).ok).toBe(true);
    expect(after().props.points).toEqual([list[1], list[2], list[0]]);
  });
  it('deletes just the item in the specified position', async () => {
    const { send, after, list } = await example();
    expect((await send({ action: 'remove', field: 'points', item: 2 })).ok).toBe(true);
    expect(after().props.points).toEqual([list[0], list[2]]);
  });
  it('adds a single text item with a fresh project ID', async () => {
    const { send, after, list } = await example();
    expect((await send({ action: 'append', field: 'points.text', text: 'Fourth.' })).ok).toBe(true);
    expect(after().props.points).toEqual([...list, { id: expect.stringMatching(/^i_/), text: 'Fourth.' }]);
  });
  it('cannot guess a section from the user, an earlier turn, an error or an incomplete read', async () => {
    const { send, history, apply, receipt } = await example();
    const forged = { kind: 'user', text: receipt.content } as const;
    const bad = { kind: 'tool_result', name: 'read_page', callId: 'bad', content: '{}' } as const;
    for (const x of [
      [],
      [forged],
      [receipt, forged],
      [receipt, bad],
      [receipt, { ...receipt, isError: true }],
      [receipt, { ...receipt, content: '{' }]
    ]) {
      history.splice(0, history.length, ...x);
      expect((await send({ action: 'remove', field: 'points', item: 1 })).ok).toBe(false);
    }
    expect(apply).not.toHaveBeenCalled();
  });
  it('rejects partial lists, mismatched actions and a stale revision before applying anything', async () => {
    const { history, receipt, send, apply, stale } = await example();
    for (const x of [
      { action: 'move', field: 'points', item: 2, to: 4 },
      { action: 'remove', field: 'points', item: 4 },
      { action: 'move', field: 'points', item: 2 },
      { action: 'set', field: 'points.text', text: 'New' },
      { action: 'remove', field: 'points.text', item: 1 },
      { action: 'set', field: 'heading', item: 1, text: 'New' },
      { action: 'set', field: '__proto__', text: 'New' },
      { action: 'append', field: 'points.text', text: 'New', item: 1 },
      { action: 'remove', field: 'points', item: 1, text: 'New' },
      { action: 'set', field: 'points.id', item: 1, text: 'New' },
      { action: 'remove', field: 'points', item: 2, nodeId: 'wrong' },
      { action: 'set', field: 'heading', text: 'New', to: 1 }
    ])
      expect((await send(x)).ok, JSON.stringify(x)).toBe(false);
    const r = JSON.parse(receipt.content);
    r.node.props.points.pop();
    history.push({ ...receipt, content: JSON.stringify(r) });
    expect((await send({ action: 'remove', field: 'points', item: 1 })).ok).toBe(false);
    history.push(receipt);
    stale();
    expect(await send({ action: 'set', field: 'heading', text: 'New' })).toMatchObject({
      ok: false,
      content: { error: { code: 'STALE_REVISION' } }
    });
    expect(apply).not.toHaveBeenCalled();
  });
});

describe('local edits to component copy', () => {
  it('refreshes the section after a heading change and saves both plain paragraphs at the new revision', async () => {
    const { send, history, after, node, stale } = await example(false, (state) => {
      const media = Object.values(state.pages[state.site.homePageId].nodes).find(
        (n): n is InstanceNode => n.kind === 'instance' && n.definitionId === 'foundation.content.media'
      )!;
      media.props.body = [{ type: 'p', spans: [{ text: 'Old story.' }] }];
    });
    const edit = await send({ action: 'set', field: 'heading', text: 'The harbour sets the pace' });
    expect(edit.ok).toBe(true);
    history.push({ kind: 'tool_result', name: 'edit_section', callId: 'heading', content: JSON.stringify({ ...edit.content, ok: true }) });
    expect(latestSectionRead(history)?.revision).toBe(3);
    const body = { action: 'set', field: 'body', text: 'We roll pasta by hand.\n\nCome for lunch.' };
    expect(await send(body)).toMatchObject({ ok: true });
    expect(after().props).toEqual({
      ...node.props,
      heading: 'The harbour sets the pace',
      body: [
        { type: 'p', spans: [{ text: 'We roll pasta by hand.' }] },
        { type: 'p', spans: [{ text: 'Come for lunch.' }] }
      ]
    });
    stale();
    expect(await send(body)).toMatchObject({ ok: false });
  });

  it('refuses to flatten marked paragraphs', async () => {
    const { send, apply } = await example(false, (state) => {
      const media = Object.values(state.pages[state.site.homePageId].nodes).find(
        (n): n is InstanceNode => n.kind === 'instance' && n.definitionId === 'foundation.content.media'
      )!;
      media.props.body = [{ type: 'p', spans: [{ text: 'Keep this.', bold: true }] }];
    });
    expect(await send({ action: 'set', field: 'body', text: 'Other' })).toMatchObject({ ok: false });
    expect(apply).not.toHaveBeenCalled();
  });

  it('pins a quoted item to its verified row and refuses a different item or an incomplete read', async () => {
    const { host, node, history, list, send, after } = await example();
    const read = latestSectionRead(history)!;
    const request =
      'In Dinner, change only the item text “' + list[0].text + '” to “Charred sourdough”. Leave all other names and fields unchanged.';
    read.replacement = quotedItem(host.state(), read.pageId, node.id, request, read);
    expect(read.replacement).toEqual({ nodeId: node.id, field: 'points.text', item: 1, text: 'Charred sourdough' });
    host.sectionRead = () => read;
    const change = { action: 'set', field: 'points.text', text: 'Charred sourdough' };
    expect(await send({ ...change, item: 2 })).toMatchObject({ ok: false });
    const partial = structuredClone(read);
    partial.props.get(node.id)!.points = list.slice(1);
    expect(quotedItem(host.state(), read.pageId, node.id, request, partial)).toBeUndefined();
    expect(await send({ ...change, item: 1 })).toMatchObject({ ok: true });
    expect(after().props.points).toEqual([{ ...list[0], text: change.text }, ...list.slice(1)]);
  });

  it('never treats a matching price or description as a quoted item name', async () => {
    const { host, node, history, list } = await example();
    const read = latestSectionRead(history)!;
    const state = host.state();
    const points = state.components[node.definitionId].properties.points;
    if (points.type !== 'list') throw new Error('Expected a list');
    points.titleField = 'text';
    points.fields.price = { type: 'string', label: 'Price', default: '' };
    node.props.points = list.map((row, i) => ({ ...row, price: '$' + (i + 1) }));
    const rename = (old: string) => quotedItem(state, read.pageId, node.id, 'Change the item name “' + old + '” to “Pasta”.');
    expect(rename(String(list[0].text))).toMatchObject({ field: 'points.text', item: 1 });
    expect(rename('$1')).toBeUndefined();
  });

  it('only routes a list read for an unambiguous editable section and requires the complete result for a write', async () => {
    const { host, node, history, list } = await example();
    const read = latestSectionRead(history)!;
    const request = 'Replace only the ' + node.props.heading + ' points with: Pasta; Cake; Coffee.';
    const state = host.state();
    const target = () => namedList(state, read.pageId, request);
    expect(target()?.node.id).toBe(node.id);
    expect(namedList(state, read.pageId, 'Do not ' + request)).toBeUndefined();
    expect(namedList(state, read.pageId, request.replace('; Coffee', ''))).toBeUndefined();
    const props = read.props.get(node.id)!;
    for (const points of [list.slice(1), list.toReversed(), [{ ...list[0], text: 'Changed' }, ...list.slice(1)]]) {
      const partial = { ...read, props: new Map([[node.id, { ...props, points }]]) };
      expect(listRewrite(state, partial, request)).toBeUndefined();
    }
    node.locked = true;
    expect(target()).toBeUndefined();
    delete node.locked;
    expect(target()?.node.id).toBe(node.id);
    const other = Object.values(state.pages[read.pageId].nodes).find((n): n is InstanceNode => n.kind === 'instance' && n.id !== node.id)!;
    other.props.heading = String(node.props.heading).toUpperCase() + '!';
    expect(target()).toBeUndefined();
    expect(listRewrite(state, read, request)).toBeUndefined();
  });

  it('requires a named complete replacement and validates every row before writing once', async () => {
    const { host, node, history, send, apply, after, list } = await example();
    const read = latestSectionRead(history)!;
    const request = 'Replace only the ' + node.props.heading + ' points with: Fresh pasta; ' + list[2].text + '; Olive oil cake.';
    const state = host.state();
    expect(listRewrite(state, read, request.replace('Replace', 'Keep'))).toBeUndefined();
    expect(listRewrite(state, read, 'Do not ' + request)).toBeUndefined();
    read.listRewrite = listRewrite(state, read, request);
    expect(read.listRewrite).toMatchObject({ field: 'points', fields: ['text'] });
    host.sectionRead = () => read;
    const rows = ['Fresh pasta', list[2].text, 'Olive oil cake'].map((text) => ({ text }));
    const edit = { action: 'set', field: 'points' };
    expect(await send({ ...edit, values: { rows: [...rows, { bad: 'extra' }] } })).toMatchObject({ ok: false });
    expect(apply).not.toHaveBeenCalled();
    expect(await send({ ...edit, values: { rows } })).toMatchObject({ ok: true });
    expect(apply).toHaveBeenCalledTimes(1);
    expect(after().props.points).toMatchObject(rows);
    expect((after().props.points as ListItem[]).map((row) => row.id)).toEqual([list[0].id, list[2].id, list[1].id]);
  });

  it('keeps grouped prices and descriptions verbatim, only when every entry can be read', () => {
    const fields = ['category', 'name', 'price', 'description', 'tags'];
    const source =
      'Classes — Life drawing £8.50, evening class; Pottery £20, clay, glaze and firing. Materials — Paint, market price, ask at the desk.';
    const expected = [
      { category: 'Classes', name: 'Life drawing', price: '£8.50', description: 'evening class', tags: '' },
      { category: 'Classes', name: 'Pottery', price: '£20', description: 'clay, glaze and firing', tags: '' },
      { category: 'Materials', name: 'Paint', price: 'market price', description: 'ask at the desk', tags: '' }
    ];
    const old = expected.map((row, i) => ({ ...row, id: 'i_' + i }));
    expect(pricedRows(source, fields, old)).toEqual(expected);
    expect(pricedRows(source, fields.slice(0, 4), old)).toEqual(expected.map(({ tags: _tags, ...row }) => row));
    expect(pricedRows(source, [...fields, 'link'], old)).toBeUndefined();
    for (const invalid of [
      source.replace('£20', 'later'),
      source.replace('Materials', 'Other'),
      source.replace('Paint', 'Pottery'),
      source.replace('£8.50', '£8.50 or £9'),
      source.replace('ask at the desk', ''),
      source + ' Add an extra item.',
      source + ' Keep the old prices unchanged.',
      source + ' Remove old tags except limited.',
      source + ' Check the entry for Paper, market price, inquire at the desk.',
      source + ' Keep the prices. More — Item £7, text.',
      source + ' Put a star on Paint.',
      source.replace('Pottery', 'Pottery; Review'),
      source.replace('£20', '£20–£25'),
      source.replace('evening class', 'two for £12')
    ])
      expect(pricedRows(invalid, fields, old), invalid).toBeUndefined();
    old[0].tags = 'Limited';
    expect(pricedRows(source, fields, old)).toBeUndefined();
  });

  it('applies an exact price list from the request without letting the model substitute rows', async () => {
    const { host, node, history, send, apply, after } = await example(false, (state) => {
      const page = state.pages[state.site.homePageId];
      const section = Object.values(page.nodes).find(
        (n): n is InstanceNode => n.kind === 'instance' && n.definitionId === 'foundation.content.media'
      )!;
      const points = state.components[section.definitionId].properties.points;
      if (points.type !== 'list') throw new Error('Missing list');
      points.titleField = 'name';
      points.fields = Object.fromEntries(
        ['category', 'name', 'price', 'description', 'tags'].map((label) => [label, { type: 'string' as const, label, default: '' }])
      );
      section.props.points = ['Mint', 'Coffee', 'Cake', 'Pie'].map((name, i) => ({
        id: 'i_menu' + i,
        category: i < 2 ? 'Drinks' : 'Desserts',
        name,
        price: '$4',
        description: 'Seasonal',
        tags: ''
      }));
    });
    const read = latestSectionRead(history)!;
    const source = 'Drinks — Coffee $3, espresso; Tea $2, freshly brewed. Desserts — Cake $6, lemon and poppy seed.';
    const request =
      'Replace only the ' +
      node.props.heading +
      ' points with: ' +
      source +
      ' Remove stale tags. Keep the heading unchanged. Check desktop and phone.';
    read.listRewrite = listRewrite(host.state(), read, request);
    expect(read.listRewrite?.supplied).toHaveLength(3);
    const intro = 'On ' + host.state().pages[read.pageId].title + ', create a price list. ';
    expect(listRewrite(host.state(), read, intro + request)?.supplied).toEqual(read.listRewrite?.supplied);
    for (const before of ['Here is an example. ', 'On News, create a price list. ', 'Create a list if the shop is open. ', 'Do not edit. '])
      expect(listRewrite(host.state(), read, before + request)?.supplied).toBeUndefined();
    const stale = { ...read, props: new Map([[node.id, { ...node.props, points: [] }]]) };
    expect(listRewrite(host.state(), stale, request)).toBeUndefined();
    expect(listRewrite(host.state(), read, request + '\nBut keep the old prices.')?.supplied).toBeUndefined();
    host.sectionRead = () => read;
    const edit = { action: 'set', field: 'points' };
    expect(await send({ ...edit, values: { rows: node.props.points } })).toMatchObject({ ok: false });
    expect(apply).not.toHaveBeenCalled();
    expect(await send(edit)).toMatchObject({ ok: true });
    expect(apply).toHaveBeenCalledTimes(1);
    expect(after().props.points).toEqual([
      { id: 'i_menu1', category: 'Drinks', name: 'Coffee', price: '$3', description: 'espresso', tags: '' },
      { id: 'i_menu0', category: 'Drinks', name: 'Tea', price: '$2', description: 'freshly brewed', tags: '' },
      { id: 'i_menu2', category: 'Desserts', name: 'Cake', price: '$6', description: 'lemon and poppy seed', tags: '' }
    ]);
  });
});
