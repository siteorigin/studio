import { describe, expect, it } from 'vitest';
import { copyOnly, inlineParagraph, remainingCopy, replaceInlineParagraph, requestedCopy, requestedOpening } from '@agent/paragraph';
import type { NodeTree, TextNode } from '@shared/types';

function example() {
  const name = (id: string, text: string): TextNode => ({
    kind: 'text',
    id,
    tag: 'span',
    name: 'Name',
    text,
    styles: { base: { fontWeight: '600' } }
  });
  return {
    rootIds: ['hero', 'team'],
    nodes: {
      hero: { kind: 'instance', id: 'hero', definitionId: 'hero', props: { lead: 'We draw a chalk outline together.' } },
      team: { kind: 'element', id: 'team', tag: 'section', children: ['people', 'remark'] },
      people: { kind: 'element', id: 'people', tag: 'p', children: ['a', 'words', 'b'] },
      a: name('a', 'Sam'),
      words: { kind: 'text', id: 'words', tag: 'span', text: ' measures for ' },
      b: name('b', 'Fran'),
      remark: { kind: 'text', id: 'remark', tag: 'p', text: 'Measure twice, cut once.' }
    }
  } satisfies NodeTree;
}

describe('a whole paragraph of styled words', () => {
  it('marks only requested fields for verification and respects preservation instructions', () => {
    const tree = example();
    const targets = (request: string) => requestedCopy(tree, request).map((t) => t.nodeId);
    expect(targets('Rewrite the team story and remove the quote.')).toEqual(['people', 'remark']);
    expect(targets('Replace the team paragraph but leave the quote alone.')).toEqual(['people']);
    expect(targets('Remove the old names, not the quote.')).toEqual(['people']);
    expect(targets('Replace the team paragraph with a quote.')).toEqual(['people']);
    expect(targets('Rewrite the team paragraph and keep the quote.')).toEqual(['people']);
    expect(targets("Don't replace the team paragraph. Change the headline.")).toEqual([]);
    expect(targets('Do not remove the names or quote.')).toEqual([]);
    expect(targets('Change the headline without removing the old names.')).toEqual([]);
    expect(targets('Set the caption to “Notes. Remove the old names and quote.”')).toEqual([]);
    expect(targets('Add a note saying "Rewrite the team story and remove the quote."')).toEqual([]);
    expect(targets("Replace the heading with 'remove the old names and quote'")).toEqual([]);
    expect(targets('Use this literal string, `Remove the old names and quote`.')).toEqual([]);
    const line: TextNode = tree.nodes.remark;
    line.name = 'Pull quote';
    expect(targets('Remove the quote button.')).toEqual([]);
    expect(targets('Remove the quote.')).toEqual(['remark']);
    expect(requestedCopy(tree, 'Change the pull quote.')[0].clear).toBeUndefined();
    expect(requestedCopy(tree, 'Clear the pull quote.')[0].clear).toBe(true);
  });

  it('checks the named paragraph and adjacent line when the author asks to remove starter names and a quote', () => {
    const before = example();
    const after = structuredClone(before);
    after.nodes.hero.props.lead = 'We draw the first line with you.';
    for (const type of ['sample', 'starter', 'example', 'placeholder']) {
      const request =
        'Rewrite the heading and our story. Use two short paragraphs about drawing in chalk. Take out the ' + type + ' names and quote.';
      expect(requestedCopy(before, request)).toMatchObject([
        { field: 'paragraph', removeNames: ['Sam', 'Fran'] },
        { field: 'text', clear: true }
      ]);
      expect(remainingCopy(before, after, request).map((p) => p.nodeId)).toEqual(['people', 'remark']);
      expect(requestedCopy(before, 'Preserve the ' + type + ' names and quote.')).toEqual([]);
    }
  });

  it('respects the opening fields the author asks for in a combined rewrite', () => {
    expect(requestedOpening('Replace the heading and team story with a new title and two brief paragraphs.')).toEqual({
      heading: true,
      lead: true
    });
    expect(requestedOpening('Replace the team story with two paragraphs. Keep the heading.')).toEqual({ heading: false, lead: false });
    expect(requestedOpening('Rewrite the heading and team story in two paragraphs. Preserve the introduction.')).toEqual({
      heading: true,
      lead: false
    });
    expect(requestedOpening('Change the supporting text. Keep our headline as it is.')).toEqual({ heading: false, lead: true });
    expect(requestedOpening('Rewrite the team introduction.')).toEqual({ heading: false, lead: false });
  });

  it('recognizes a direct request to write the opening, keeping preserved fields and quoted examples out', () => {
    const pair = { heading: true, lead: true };
    const neither = { heading: false, lead: false };
    expect(requestedOpening('Could you write us a short About headline and two brief paragraphs?')).toEqual(pair);
    expect(requestedOpening('Please write a new heading and two short paragraphs.')).toEqual(pair);
    expect(requestedOpening('Write a title and two paragraphs. Leave the introduction alone.')).toEqual({ heading: true, lead: false });
    expect(requestedOpening('Write a title and two paragraphs. Keep the existing title.')).toEqual(neither);
    expect(requestedOpening('Write the introduction. Leave the heading alone.')).toEqual({ heading: false, lead: true });
    expect(requestedOpening('Write a caption about the headline and two paragraphs.')).toEqual(neither);
    expect(requestedOpening('Write about headline writing in two paragraphs.')).toEqual(neither);
    expect(requestedOpening('Do not write a new headline. Rewrite only the team story in two paragraphs.')).toEqual(neither);
    expect(requestedOpening('Change the team paragraph to “Write a headline and two paragraphs.”')).toEqual(neither);
  });

  it('keeps the menu open on mixed requests and disregards quoted instructions', () => {
    const rewrite = 'Rewrite the introduction and team story with two brief paragraphs.';
    expect(copyOnly(rewrite)).toBe(true);
    expect(copyOnly(rewrite + ' Keep the two pictures and heading.')).toBe(true);
    expect(copyOnly('Rewrite the headline to “Check the layout.” Rewrite the team paragraph.')).toBe(true);
    expect(copyOnly('“Rewrite the heading.”')).toBe(false);
    for (const other of ['Check the layout.', 'Change the colors.', 'Add a button.', 'Show me a preview.']) {
      expect(copyOnly(rewrite + ' ' + other)).toBe(false);
    }
  });

  it('checks each opening field even when individual section edits changed the other parts', () => {
    const start = example(),
      current = example();
    Object.assign(start.nodes.hero.props, { heading: 'First fitting' });
    Object.assign(current.nodes.hero.props, { heading: 'First fitting' });
    current.nodes.people.children = ['words'];
    current.nodes.words.text = 'We pin the sleeves and you try moving your arms.';
    const request = 'Rewrite the opening headline and team paragraph with a title and two brief paragraphs.';
    expect(remainingCopy(start, current, request).map((t) => t.field)).toEqual(['heading', 'lead']);
    expect(remainingCopy(start, current, 'Rewrite just the team paragraph.')).toEqual([]);
    current.nodes.hero.props.lead = '';
    expect(remainingCopy(start, current, request)[1].reason).toContain('missing');
    Object.assign(current.nodes.hero.props, { heading: 'A jacket fitted as you move', lead: 'Show us where the sleeve pulls.' });
    expect(remainingCopy(start, current, request)).toEqual([]);
  });

  it('avoids choosing between multiple possible lines or names', () => {
    const page: NodeTree = example();
    page.nodes.line2 = { kind: 'text', id: 'line2', tag: 'p', text: 'Hello again' };
    const team = page.nodes.team;
    if (team.kind === 'element') team.children.push('line2');
    const request = 'Change the old names and remove the quote.';
    expect(requestedCopy(page, request).map((t) => t.nodeId)).toEqual(['people']);
    expect(requestedCopy(page, request + ' “Measure twice, cut once.”').map((t) => t.nodeId)).toEqual(['people', 'remark']);
    if (team.kind === 'element') team.locked = true;
    expect(requestedCopy(page, request)).toEqual([]);
  });

  it('compares the actual paragraphs and an explicit removal even after a second edit', () => {
    const page = example(),
      current = example();
    const request = 'Replace the team story with two brief paragraphs. Remove the quote.';
    current.nodes.remark.text = 'Cut once.';
    current.nodes.people.children = ['words'];
    current.nodes.words.text = '  ' + current.nodes.hero.props.lead.toUpperCase() + '\n';
    let pending = remainingCopy(page, current, request);
    expect(pending.map((t) => t.nodeId)).toEqual(['people', 'remark']);
    expect(pending[0].reason).toContain('repeats');
    expect(pending[1].reason).toContain('still there');
    expect(remainingCopy(page, current, 'Replace the team story. Rewrite the quote.')).toEqual([]);
    current.nodes.remark.text = '';
    current.nodes.words.text = '\n Sam   measures for Fran ';
    pending = remainingCopy(page, current, request);
    expect(pending.map((t) => t.nodeId)).toEqual(['people']);
    current.nodes.words.text = 'We adjust the pattern while you try it on.';
    expect(remainingCopy(page, current, request)).toEqual([]);
  });

  it('catches remaining names where their removal is explicit and matches whole words only', () => {
    const page = example(),
      current = example();
    const request = 'Replace the team paragraph. Remove their names.';
    current.nodes.people.children = ['words'];
    current.nodes.words.text = 'We take the measurements with Fran.';
    expect(remainingCopy(page, current, request)[0].reason).toContain('includes a name');
    expect(remainingCopy(page, current, 'Rewrite the team story but keep their names.')).toEqual([]);
    current.nodes.words.text = 'We use sample fabric from France.';
    expect(remainingCopy(page, current, request)).toEqual([]);
  });

  it('declines mixed or protected content and does not discard extra paragraphs', () => {
    const page = example();
    const group = inlineParagraph(page, page.nodes.people)!;
    expect(group.plain).toEqual(['words']);
    expect(replaceInlineParagraph({ kind: 'page', id: 'page' }, group, 'First.\n\nSecond.')).toBeUndefined();
    for (const extra of [{ locked: true }, { link: { type: 'url', url: '/' } }, { anchor: 'a' }, { rich: [] }, { kind: 'image' }]) {
      const tree = example();
      Object.assign(tree.nodes.words, extra);
      expect(inlineParagraph(tree, tree.nodes.people)).toBeUndefined();
    }
  });
});
