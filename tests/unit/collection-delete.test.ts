/**
 * Deleting a collection, or a grouping of one, in Content: what the question says goes with it, and why it is refused
 * while something on the site still needs it.
 */
import { describe, expect, it } from 'vitest';
import type { EditOperation } from '@shared/ops';
import type { OwnerRef, ProjectState } from '@shared/types';
import { createStarterState } from '@catalogue/starters';
import { applyOperations } from '@pipeline/apply';
import { taxonomyRemovalProblem } from '@engine/terms';
import { collectionDeletion } from '../../src/renderer/src/lib/collection-delete';

const run = (s: ProjectState, ...ops: unknown[]) => applyOperations(s, ops as EditOperation[]).state;

const site = () =>
  run(
    createStarterState('blank', 'Riverside Studio', false),
    {
      type: 'collection.create',
      collectionId: 'posts',
      taxonomies: { categories: { label: 'Categories', terms: { news: { label: 'News' } } }, tags: { label: 'Tags', terms: {} } }
    },
    { type: 'entry.create', collectionId: 'posts', entryId: 'en_kiln', title: 'Kiln', draft: false, terms: { categories: ['news'] } },
    { type: 'entry.create', collectionId: 'posts', entryId: 'en_clay', title: 'Clay' }
  );
const home = (s: ProjectState): OwnerRef => ({ kind: 'page', id: s.site.homePageId });
const said = (s: ProjectState, id = 'posts') => {
  const d = collectionDeletion(s, id);
  if (!d?.ok) throw new Error(d ? d.reason : 'none');
  return d;
};

describe('deleting a collection', () => {
  it('says its entries, pages and the sections that show it go, and that Undo brings it back', () => {
    const before = site();
    const s = run(before, {
      type: 'node.insert',
      owner: home(before),
      parentId: null,
      componentId: 'blog.posts',
      props: { collection: 'posts' }
    });
    const { body, details } = said(s);
    expect(body).toMatch(/^All 2 /);
    const lost = details.filter((d) => d.kind === 'lose').map((d) => d.text);
    expect(lost).toHaveLength(2);
    expect(lost[0]).toMatch(/^The website loses its index at \/.+\/ and the page of 1 /);
    expect(lost[1]).toMatch(/ in Home will have nothing to show\.$/);
    expect(details.at(-1)).toEqual({ kind: 'undo', text: 'You can undo it.' });
    // The operation the question is about goes through.
    expect(run(s, { type: 'collection.remove', collectionId: 'posts' }).collections.posts).toBeUndefined();
  });

  it('says a section kept to one of its entries shows nothing, whatever other collection there is', () => {
    const before = run(
      site(),
      { type: 'collection.create', collectionId: 'news', name: 'News' },
      { type: 'entry.create', collectionId: 'news', entryId: 'en_glaze', title: 'Glaze', draft: false }
    );
    const showing = (props: object) =>
      said(run(before, { type: 'node.insert', owner: home(before), parentId: null, componentId: 'blog.featured', props })).details.map(
        (d) => d.text
      );
    expect(showing({}).join(' ')).toMatch(/ will show News instead\./);
    const pinned = showing({ entry: 'en_kiln' }).join(' ');
    expect(pinned).toMatch(/ in Home will have nothing to show\./);
    expect(pinned).not.toMatch(/instead/);
  });

  it('is refused, with the reason, while it is synced or a list is filled from it', () => {
    const synced = structuredClone(site());
    synced.collections.posts.settings.sourceId = 'src_sheet';
    expect(collectionDeletion(synced, 'posts')).toMatchObject({ ok: false, reason: expect.stringMatching(/synced/) });

    const before = site();
    const placed = applyOperations(before, [
      { type: 'node.insert', owner: home(before), parentId: null, componentId: 'faq.list' }
    ] as EditOperation[]);
    const connected = run(placed.state, {
      type: 'instance.setListSource',
      owner: home(placed.state),
      nodeId: placed.results[0].nodeId,
      prop: 'items',
      source: { query: { collectionId: 'posts' }, fields: { question: 'title', answer: 'title' } }
    });
    expect(collectionDeletion(connected, 'posts')).toMatchObject({
      ok: false,
      reason: expect.stringMatching(/in Home reads .+ before deleting/)
    });
    expect(collectionDeletion(connected, 'nothing')).toBeNull();
  });
});

describe('removing a grouping', () => {
  it('is refused while a section chooses entries by it, naming the section', () => {
    const s = site();
    expect(taxonomyRemovalProblem(s, 'posts', 'categories')).toBeNull();
    const filtered = run(s, {
      type: 'node.insert',
      owner: home(s),
      parentId: null,
      componentId: 'blog.posts',
      props: { collection: 'posts', category: 'News' }
    });
    expect(taxonomyRemovalProblem(filtered, 'posts', 'categories')).toMatch(
      /^“.+” in Home chooses entries by Categories\. Choose something else there before removing the grouping\.$/
    );
    expect(taxonomyRemovalProblem(filtered, 'posts', 'tags')).toBeNull();
  });
});
