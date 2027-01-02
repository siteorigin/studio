import { describe, expect, it } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import { localCopyChange } from '@agent/local-copy-change';
import type { Authority } from '@agent/scope';
import type { InstanceNode, ListItem } from '@shared/types';

function setup() {
  const state = createStarterState('business', 'Test', false);
  const page = state.pages[state.site.homePageId];
  page.title = 'Evening tour';
  const hero = page.nodes[page.rootIds[0]] as InstanceNode;
  const header = state.site.shell.header;
  const nav = header.nodes[header.rootIds[0]] as InstanceNode;
  const links = nav.props.links as ListItem[];
  links[0].label = 'Tours';
  hero.props.heading = 'Book a tour today';
  hero.props.lead = 'Meet at 7 pm. Ten spots per tour. Return at 9 pm.';
  const run = (request: string, authority: Authority = { kind: 'page', pageId: page.id, label: page.title }) =>
    localCopyChange(state, authority, request);
  return { run, hero, links, page, nav };
}

describe('direct on-device edits to existing text', () => {
  it.each([
    'Rename “Tours” to “Dates” in the navigation.',
    'Change the “Tours” menu item to “Dates”.',
    'Please update the navigation so “Tours” reads “Dates”.',
    'In the shared header navigation, rename the “Tours” link to “Dates”.',
    'Please change the menu label “Tours” to “Dates”. Keep the destination unchanged.'
  ])('addresses a navigation item by ID for %s', (request) => {
    const { run, links, nav } = setup();
    expect(run(request)?.summary).toContain('Whole site');
    expect(run(request, { kind: 'site' })?.operation).toEqual({
      type: 'instance.setProp',
      owner: { kind: 'shell', id: 'header' },
      nodeId: nav.id,
      prop: 'links',
      field: 'label',
      itemId: links[0].id,
      value: 'Dates'
    });
    links[1].label = 'Tours';
    expect(run(request, { kind: 'site' })).toEqual({ summary: expect.any(String) });
  });

  it('does not infer an item or change styles when only the repeated part is selected', () => {
    const { run, nav, links } = setup();
    const authority: Authority = {
      kind: 'selection',
      owner: { kind: 'shell', id: 'header' },
      nodeId: nav.id,
      label: 'Menu links',
      part: { regionNodeId: 'link', partId: 'link' }
    };
    expect(run('Change this label to “Dates”.', authority)).toEqual({ summary: expect.stringContaining('Whole site') });
    expect(run('Rename the menu label “Tours” to “Dates”.', authority)).toEqual({ summary: expect.stringContaining('Whole site') });
    const selected = { ...authority, part: { ...authority.part!, itemId: links[0].id } };
    expect(run('Change this label to “Dates”.', selected)?.operation).toMatchObject({
      itemId: links[0].id,
      field: 'label',
      value: 'Dates'
    });
  });

  it('does not mistake a URL for label text', () => {
    expect(setup().run('Change the header link “Tours” to “/trips/”.', { kind: 'site' })).toEqual({
      summary: expect.stringContaining('destination')
    });
  });

  it('splices literal text, including replacement metacharacters, only once', () => {
    const { run } = setup();
    expect(run('In the introduction, replace “Ten spots” with “$& seats”.')?.operation).toMatchObject({
      value: 'Meet at 7 pm. $& seats per tour. Return at 9 pm.'
    });
    for (const old of ['pm', 'weekend'])
      expect(run('Replace “' + old + '” with “noon” in the introduction.')).toEqual({ summary: expect.any(String) });
  });

  it('keeps changes to a word within the selected heading and respects word boundaries', () => {
    const { run, page, hero } = setup();
    const authority: Authority = { kind: 'selection', owner: { kind: 'page', id: page.id }, nodeId: hero.id, label: 'Heading' };
    expect(run('Replace just the word “tour” in this heading with “cruise”.', authority)?.operation).toMatchObject({
      nodeId: hero.id,
      prop: 'heading',
      value: 'Book a cruise today'
    });
    expect(run('Replace the word “day” in this heading with “for”.', authority)).toEqual({ summary: expect.any(String) });
  });

  it('requires a unique count with the requested unit and a matching page', () => {
    const { run, hero } = setup();
    const request = 'The evening tour now has 12 spots instead of 10. Update the introduction on the tour page.';
    expect(run(request, { kind: 'site' })?.operation).toMatchObject({ value: 'Meet at 7 pm. Twelve spots per tour. Return at 9 pm.' });
    for (const changed of [request.replace('spots', 'tickets'), request.replace('tour page', 'other page'), request.replace('10', '7')])
      expect(run(changed)).toEqual({ summary: expect.any(String) });
    hero.props.lead = '10 spots now and ten spots later.';
    expect(run(request)).toEqual({ summary: expect.any(String) });
  });

  it.each([
    'Do not change the menu label “Tours” to “Dates”.',
    'Change the main button from “Tours” to “Dates”. Leave the menu alone.',
    'Replace “Ten” with “Twelve” in the introduction. Keep the time and change the price.',
    'What would happen if I replace “Ten” with “Twelve” in the introduction?',
    'Set the introduction to “A new paragraph.”',
    'Replace “Ten” with “Twelve” in the introduction and edit the page heading.',
    'In the introduction, replace “Ten” with “Twelve” in the code `example`.'
  ])('leaves other instructions to the normal edit workflow for %s', (request) => expect(setup().run(request)).toBeUndefined());
});
