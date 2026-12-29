/** What a first-time author met editing by hand: a list's collection, a kept brand color, hidden forms and the way to entries. */
import { describe, expect, it } from 'vitest';
import { applyOperations } from '@pipeline/apply';
import { listThemes } from '@catalogue/index';
import { createStarterState } from '@catalogue/starters';
import { installComponent, makeInstance } from '@engine/install';
import { recordedVariation } from '@shared/style-variation';
import { validateState, websiteFormProblems } from '@pipeline/validate';
import { websiteForms } from '@pipeline/website-forms';
import { publishedState } from '@engine/published-state';
import { everySizeEdits } from '@shared/layers';
import type { EditOperation } from '@shared/ops';
import type { InstanceNode, ListProp, ProjectState } from '@shared/types';
import type { ThemePack } from '@catalogue/pack';
import { fieldsForCollection, startConnection } from '../../src/renderer/src/lib/list-connection';
import { indexShown } from '../../src/renderer/src/lib/index-shown';
import { brandFades, ownBrandColors } from '../../src/renderer/src/lib/own-brand';
import { termAlsoEntry } from '../../src/renderer/src/lib/term-entry';

const magazine = () =>
  applyOperations(createStarterState('business', 'Small Things Atlas', false), [
    { type: 'collection.create', collectionId: 'articles', name: 'Articles' },
    { type: 'collection.createTerm', collectionId: 'articles', taxonomyId: 'categories', label: 'Mara Lin', termId: 'mara' },
    {
      type: 'entry.create',
      collectionId: 'articles',
      entryId: 'en_book',
      title: 'The book return',
      draft: false,
      terms: { categories: ['mara'] }
    },
    {
      type: 'collection.create',
      collectionId: 'contributors',
      name: 'Contributors',
      kind: 'structured',
      fields: { job: { type: 'string', label: 'Role' }, portrait: { type: 'image', label: 'Portrait' } }
    },
    { type: 'entry.create', collectionId: 'contributors', entryId: 'en_mara', title: 'Mara Lin', draft: false }
  ] as EditOperation[]).state;

describe('a list shown from a collection', () => {
  const people = {
    type: 'list',
    label: 'People',
    itemLabel: 'Person',
    titleField: 'name',
    fields: {
      name: { type: 'string', label: 'Name', required: true },
      role: { type: 'string', label: 'Role' }
    }
  } as unknown as ListProp;
  const placed = (s: ProjectState) => {
    const home = s.pages[s.site.homePageId];
    return Object.values(home.nodes).find((n): n is InstanceNode => n.kind === 'instance' && Array.isArray(n.props.items))!;
  };

  it('starts on the collection that has its fields, not the first by name, and matches them by label', () => {
    const s = magazine();
    const node = placed(s);
    const owner = { kind: 'page' as const, id: s.site.homePageId };
    const def = s.components[node.definitionId];
    // The real list of this section, asked for a role as a people section's is.
    def.properties.items = { ...people, type: 'list' } as never;
    expect(startConnection(s, owner, node, 'items', people)).toEqual({
      query: { collectionId: 'contributors' },
      fields: { name: 'title', role: 'field.job' }
    });
  });

  it('reads the new collection’s own fields when it moves there, and keeps a choice both have', () => {
    const s = magazine();
    expect(fieldsForCollection(s.collections.contributors, people, { name: 'title', role: 'field.gone' })).toEqual({
      name: 'title',
      role: 'field.job'
    });
    expect(fieldsForCollection(s.collections.articles, people, { name: 'title', role: 'field.job' }).role).toBeUndefined();
    // Left at nothing on purpose where it could be filled, it stays so.
    const { contributors } = s.collections;
    expect(fieldsForCollection(contributors, people, { name: 'title' }, contributors)).toEqual({ name: 'title' });
    // Another field than the one it would be given, chosen by the author.
    expect(fieldsForCollection(s.collections.articles, people, { name: 'title', role: 'excerpt' }).role).toBe('excerpt');
  });

  it('matches a built-in field by its label, and prefers entries visitors see to drafts', () => {
    const wide = { ...people, fields: { name: people.fields.name, summary: { type: 'string', label: 'Excerpt' } } } as unknown as ListProp;
    const s = applyOperations(magazine(), [
      { type: 'collection.create', collectionId: 'news', name: 'News' },
      { type: 'entry.create', collectionId: 'news', entryId: 'en_news', title: 'Open late', publishedAt: '2026-01-02', draft: false },
      { type: 'entry.update', collectionId: 'articles', entryId: 'en_book', draft: true },
      { type: 'entry.update', collectionId: 'contributors', entryId: 'en_mara', draft: true }
    ] as EditOperation[]).state;
    const node = placed(s);
    s.components[node.definitionId].properties.items = { ...wide } as never;
    // Its excerpt by its label, and the collection with something to show.
    expect(startConnection(s, { kind: 'page', id: s.site.homePageId }, node, 'items', wide)).toEqual({
      query: { collectionId: 'news' },
      fields: { name: 'title', summary: 'excerpt' }
    });
  });
});

describe('the brand color an author chose', () => {
  const theme = {
    tokens: [
      { id: 'color.brand', value: '#0055aa' },
      { id: 'color.brand-strong', value: '#003366' },
      { id: 'color.on-brand', value: '#ffffff' }
    ]
  } as unknown as Pick<ThemePack, 'tokens'>;
  const styled = (overrides: Record<string, unknown>, variation?: Record<string, unknown>) =>
    ({
      site: { themeId: 'foundation' },
      tokens: { overrides, custom: [], ...(variation ? { variation: { id: 'almanac', name: 'Almanac', tokens: variation } } : {}) }
    }) as unknown as ProjectState;

  it('is told from the theme’s and from the variation’s, and comes with the colors made for it', () => {
    // The text and hover colors on it stay with it, changed or not: another look's can't be read on it.
    expect(ownBrandColors(styled({ 'color.brand': '#aa3300', 'color.brand-strong': '#882200' }), theme)).toEqual([
      ['color.brand', '#aa3300'],
      ['color.brand-strong', '#882200'],
      ['color.on-brand', '#ffffff']
    ]);
    const almanac = { 'color.brand': '#556b2f', 'color.on-brand': '#f0f0e0' };
    expect(recordedVariation(styled(almanac, almanac).tokens)).toBeTruthy();
    expect(ownBrandColors(styled(almanac, almanac), theme)).toEqual([]);
    expect(ownBrandColors(styled({ ...almanac, 'color.brand': '#aa3300' }, almanac), theme)).toEqual([
      ['color.brand', '#aa3300'],
      ['color.brand-strong', '#003366'],
      ['color.on-brand', '#f0f0e0']
    ]);
    expect(ownBrandColors(styled({}), theme)).toEqual([]);
    expect(ownBrandColors(styled({ 'color.brand': '#0055aa' }), theme)).toEqual([]);
    expect(ownBrandColors(styled({ 'color.brand-strong': '#882200' }), theme)).toEqual([]);
  });
});

describe('a brand color kept over another look', () => {
  it('is said to fade where the new background hides it', () => {
    const s = createStarterState('blank', 'Test Studio', false);
    const on = (brand: string, background: string) =>
      brandFades({ ...s, tokens: { ...s.tokens, overrides: { 'color.brand': brand, 'color.background': background } } });
    expect(on('#0e1a16', '#101010')).toBe(true);
    expect(on('#0e1a16', '#ffffff')).toBe(false);
    // Followed through a style it is linked to, and kept as the color it is rather than the link.
    const linked = {
      ...s,
      tokens: { ...s.tokens, overrides: { 'color.brand': { token: 'color.text' }, 'color.text': '#123456', 'color.background': '#123457' } }
    };
    expect(brandFades(linked as never)).toBe(true);
    expect(
      ownBrandColors(
        linked as never,
        listThemes().find((t) => t.id === s.site.themeId)!
      )[0]
    ).toEqual(['color.brand', '#123456']);
  });
});

describe('a form hidden at every size', () => {
  it('is no form of the website’s until it shows again', () => {
    const s = createStarterState('blank', 'Test Studio', false);
    const home = s.pages[s.site.homePageId];
    const node = makeInstance(s.components[installComponent(s, 'contact.form')], { provider: 'endpoint', endpoint: '' });
    home.nodes[node.id] = node;
    home.rootIds.push(node.id);
    expect(websiteForms(publishedState(s))).toHaveLength(1);
    expect(websiteFormProblems(s).length).toBeGreaterThan(0);
    const owner = { kind: 'page' as const, id: home.id };
    const hide = (from: ProjectState, on: boolean) =>
      applyOperations(
        from,
        everySizeEdits(from, from.pages[home.id].nodes[node.id], on).map((e) => ({
          type: 'node.setStyle',
          owner,
          nodeId: node.id,
          ...(e.partId ? { partId: e.partId } : {}),
          scope: e.scope,
          property: 'hidden',
          value: e.value
        })) as EditOperation[]
      ).state;
    const hidden = hide(s, true);
    expect(websiteForms(publishedState(hidden))).toEqual([]);
    expect(websiteFormProblems(hidden)).toEqual([]);
    expect(websiteForms(publishedState(hide(hidden, false)))).toHaveLength(1);
  });
});

describe('a form inside something hidden', () => {
  const withForm = () => {
    const s = createStarterState('blank', 'Test Studio', false);
    const home = s.pages[s.site.homePageId];
    const node = makeInstance(s.components[installComponent(s, 'contact.form')], { provider: 'endpoint', endpoint: '' });
    home.nodes[node.id] = node;
    home.nodes.n_box = { id: 'n_box', kind: 'element', tag: 'div', children: [node.id] } as never;
    home.rootIds.push('n_box');
    return { s, home, node };
  };
  const unconnected = (s: ProjectState) => validateState(s).filter((d) => d.code === 'FORM_UNCONNECTED').length;

  it('asks nothing of the author while what holds it is hidden, or the two hide it at every size between them', () => {
    const { s, home, node } = withForm();
    expect([unconnected(s), websiteFormProblems(s).length, websiteForms(publishedState(s)).length]).toEqual([1, 1, 1]);
    home.nodes.n_box.styles = { base: { hidden: true } };
    const hidden = structuredClone(s);
    expect([unconnected(hidden), websiteFormProblems(hidden).length, websiteForms(publishedState(hidden)).length]).toEqual([0, 0, 0]);
    home.nodes.n_box.styles = { phone: { hidden: true }, tablet: { hidden: true } };
    (home.nodes[node.id] as InstanceNode).overrides = { root: { desktop: { hidden: true }, wide: { hidden: true } } };
    const between = structuredClone(s);
    expect([unconnected(between), websiteFormProblems(between).length, websiteForms(publishedState(between)).length]).toEqual([0, 0, 0]);
    // On one size it still shows.
    (home.nodes[node.id] as InstanceNode).overrides = { root: { desktop: { hidden: true } } };
    home.nodes.n_box.styles = { phone: { hidden: true } };
    const some = structuredClone(s);
    expect([unconnected(some), websiteForms(publishedState(some)).length]).toEqual([1, 1]);
  });

  it('is not the website’s where a component’s own design hides it', () => {
    const { s, home, node } = withForm();
    const inner = structuredClone(home.nodes[node.id]);
    const design = {
      id: 'project.card',
      name: 'Card',
      kind: 'managed',
      owner: 'project',
      category: 'content',
      properties: {},
      parts: { root: { nodeId: 'root', label: 'Card' } },
      slots: {},
      variants: {},
      tree: {
        rootIds: ['root'],
        nodes: {
          root: { id: 'root', kind: 'element', tag: 'div', children: ['box'] },
          box: { id: 'box', kind: 'element', tag: 'div', children: [inner.id], styles: { base: { hidden: true } } },
          [inner.id]: inner
        }
      }
    };
    s.components['project.card'] = design as never;
    home.nodes = { n_card: { id: 'n_card', kind: 'instance', definitionId: 'project.card', props: {} } as never };
    home.rootIds = ['n_card'];
    expect(websiteForms(publishedState(s))).toEqual([]);
    const shown = structuredClone(s);
    delete (shown.components['project.card'].tree!.nodes.box as { styles?: unknown }).styles;
    expect(websiteForms(publishedState(shown))).toHaveLength(1);
  });
});

describe('the way from an index to its entries', () => {
  it('is known from the index on the canvas and from its layout, and from nothing else', () => {
    const state = magazine();
    const at = {
      snapshot: { state },
      templateMode: null,
      definitionMode: null,
      sitePreviewAt: null,
      postPreviewAt: null,
      workspace: null,
      postView: 'write',
      mode: 'edit',
      post: null
    } as unknown as Parameters<typeof indexShown>[0];
    const route = state.collections.articles.settings.route!;
    expect(indexShown({ ...at, mode: 'preview', sitePreviewAt: route })).toBe('articles');
    expect(indexShown({ ...at, templateMode: { collectionId: 'articles', archive: true } as never })).toBe('articles');
    expect(indexShown({ ...at, templateMode: { collectionId: 'articles' } as never })).toBeNull();
    expect(indexShown({ ...at, templateMode: { collectionId: 'articles', asPage: true } as never })).toBe('articles');
    expect(indexShown(at)).toBeNull();
    // A page visited in Preview, over the layout left open; an index reached from an entry's preview; a writer or a
    // component on top; a collection since removed.
    const layout = { collectionId: 'articles', archive: true } as never;
    expect(indexShown({ ...at, templateMode: layout, mode: 'preview', sitePreviewAt: '/nowhere/' })).toBeNull();
    const post = { mode: 'preview', postView: 'preview', post: { collectionId: 'articles', entryId: 'en_book' } } as never;
    expect(indexShown({ ...at, ...(post as object), postPreviewAt: route })).toBe('articles');
    expect(indexShown({ ...at, ...(post as object), postPreviewAt: null })).toBeNull();
    expect(indexShown({ ...at, workspace: 'seo', templateMode: layout })).toBeNull();
    expect(indexShown({ ...at, definitionMode: {} as never, templateMode: layout })).toBeNull();
    expect(indexShown({ ...at, templateMode: { collectionId: 'gone', archive: true } as never })).toBeNull();
  });
});

describe('a term with the name of an entry elsewhere', () => {
  it('is pointed out while it is chosen, each one, by name and in other collections alone', () => {
    const { collections } = applyOperations(magazine(), [
      { type: 'collection.createTerm', collectionId: 'articles', taxonomyId: 'categories', label: 'Tom Okafor', termId: 'tom' },
      { type: 'collection.createTerm', collectionId: 'articles', taxonomyId: 'categories', label: 'The book return', termId: 'same' },
      { type: 'entry.create', collectionId: 'contributors', entryId: 'en_tom', title: 'Tom Okafor ', draft: false }
    ] as EditOperation[]).state;
    const { articles } = collections;
    const mara = { title: 'Mara Lin', collection: 'Contributors', noun: 'category' };
    expect(termAlsoEntry(collections, articles, articles.entries.en_book)).toEqual([mara]);
    expect(termAlsoEntry(collections, articles, { terms: { categories: ['tom', 'mara'] } }).map((e) => e.title.trim())).toEqual([
      'Tom Okafor',
      'Mara Lin'
    ]);
    expect(termAlsoEntry(collections, articles, { terms: { categories: ['same'] } })).toEqual([]);
    expect(termAlsoEntry(collections, articles, { terms: {} })).toEqual([]);
  });
});
