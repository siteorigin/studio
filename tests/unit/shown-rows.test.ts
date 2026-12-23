/**
 * The rows of a list a theme's section shows, as its release declares them (`shownRows`, #7051): a section given a
 * whole collection may show some of its entries, and the site's search, Find and Replace and Project health read those.
 */
import { describe, expect, it } from 'vitest';
import type { ThemePack } from '@catalogue/pack';
import { applyOperations } from '@pipeline/apply';
import { renderedContent, unlinkedButtons } from '@generator/checks';
import { GenerationCache } from '@generator/cache';
import { buildSearchIndex, generateSearchIndex } from '@generator/search';
import { P } from '@catalogue/dsl';
import { shownRowsProblems } from '@shared/shown-when';
import type { EditOperation } from '@shared/ops';
import type { ComponentDefinition, InstanceNode, LinkValue, ProjectState, PropSchema, RowStep } from '@shared/types';
import { placedOn, secondTheme, withSecondTheme } from './fixtures/second-bundled-theme';

const NONE: LinkValue = { type: 'none', target: '' };
const link = (label: string) => ({ type: 'link', label, default: NONE });
const entry = (target: string): LinkValue => ({ type: 'entry', target });

/** The rows the section below shows: its `choices` and `offers`. */
const ROWS: Record<string, RowStep[]> = {
  items: [
    {
      filter: [
        { lacks: ['relatedSlug'] },
        { links: { 'items.service': 'relatedSlug' } },
        { links: { 'items.secondService': 'relatedSlug' } },
        { links: { 'items.related': 'relatedSlug' } }
      ]
    },
    { prefer: { options: { view: ['starts'] }, has: ['items.kicker'] } }
  ],
  services: [
    { filter: { has: ['services.title'] } },
    { filter: [{ lacks: ['selectedOnly'] }, { links: { 'services.page': 'servicePage' } }, { links: { 'services.page': 'secondPage' } }] }
  ]
};

const SOURCE = `<script>
	import { has } from '../runtime/util.js';
	let { items = [], view = 'all', relatedSlug = '', services = [], selectedOnly = false, servicePage = null, secondPage = null, so_text, so_id = undefined, class: className = '' } = $props();
	const slug = $derived(relatedSlug?.trim());
	const to = (link) => !!link?.href?.split(/[?#]/, 1)[0].replace(/\\/$/, '').endsWith('/' + slug);
	const related = $derived(items.filter((item) => !slug || to(item.service) || to(item.secondService) || item.related?.some((b) => b.spans?.some((s) => to(s.link)))));
	const starts = $derived(related.filter((item) => view === 'starts' && has(item.kicker)));
	const choices = $derived(starts.length ? starts : related);
	const offers = $derived(services.filter((s) => has(s.title) && (!selectedOnly || (s.page?.href && [servicePage?.href, secondPage?.href].includes(s.page.href)))));
</script>

<section class={['guide', className]} id={so_id}>
	{#each choices as item (item.id)}<h3 data-so-text={so_text?.('items.title', item.id)}>{item.title}</h3><p data-so-text={so_text?.('items.description', item.id)}>{item.description}</p>{/each}
	{#each offers as offer (offer.id)}<h3 data-so-text={so_text?.('services.title', offer.id)}>{offer.title}</h3><p data-so-text={so_text?.('services.rate', offer.id)}>{offer.rate}</p>{/each}
</section>
`;

const PROPERTIES = {
  items: {
    type: 'list',
    label: 'Choices',
    itemLabel: 'Choice',
    default: [],
    fields: {
      title: P.str('Title', ''),
      kicker: P.str('Kicker', ''),
      description: P.str('Description', ''),
      service: link('Service'),
      secondService: link('Second service'),
      related: { ...P.rich('Related', []), codeForm: 'blocks' }
    }
  },
  view: {
    type: 'enum',
    label: 'View',
    default: 'all',
    options: [
      { value: 'all', label: 'All' },
      { value: 'starts', label: 'Starting choices' }
    ]
  },
  relatedSlug: P.str('Limit to', ''),
  services: {
    type: 'list',
    label: 'Services',
    itemLabel: 'Service',
    default: [],
    fields: { title: P.str('Title', ''), page: link('Page'), rate: P.str('Rate', '') }
  },
  selectedOnly: { type: 'boolean', label: 'Selected only', default: false },
  servicePage: link('Service'),
  secondPage: link('Second service')
} as unknown as ComponentDefinition['properties'];

/** Acme with a directory that chooses the rows it shows, declaring them as `shownRows` says. */
function guideTheme(shownRows: ComponentDefinition['shownRows'] = ROWS): ThemePack {
  const pack = secondTheme(['content.steps', 'site.search']);
  const components = pack.components.map((c) => {
    if (c.componentId !== 'content.steps') return c;
    const { copyFields: _c, outline: _o, shownWhen: _s, paint: _p, clippedPictures: _k, slots: _t, handles: _h, ...base } = c;
    return {
      ...base,
      properties: PROPERTIES,
      parts: { root: { nodeId: 'root', label: 'Section' } },
      variantAxes: {},
      source: SOURCE,
      ...(shownRows ? { shownRows } : {})
    } as ComponentDefinition;
  });
  return { ...pack, components };
}

const apply = (s: ProjectState, ops: unknown[]) => applyOperations(s, ops as EditOperation[]).state;
const LANGUAGES = 'languages';
const ORDER = { sort: [{ field: 'entryOrder', direction: 'asc' }] };
const ITEMS = {
  title: 'title',
  kicker: 'field.route',
  description: 'excerpt',
  service: 'field.service',
  secondService: 'field.secondService'
};

/**
 * A translation firm: two services with a rate each and three language pairs linked to the services they belong to. Home
 * shows the services, a service's page the pairs linked to it, and a pair's page the rates of its services.
 */
function firm(pack: ThemePack): { state: ProjectState; home: string } {
  const { state: placed, placed: ids } = placedOn(pack);
  let s = apply(placed, [
    {
      type: 'collection.create',
      collectionId: LANGUAGES,
      name: 'Languages',
      kind: 'structured',
      hasBody: false,
      pages: { detail: true, archive: false },
      route: '/languages/'
    },
    {
      type: 'collection.update',
      collectionId: LANGUAGES,
      fields: { route: P.str('Route', ''), rate: P.str('Rate', ''), service: link('Service'), secondService: link('Second service') }
    },
    ...[
      { entryId: 'en_interpreting', title: 'Interpreting', values: { route: 'Meetings', rate: '$85 per hour' } },
      { entryId: 'en_translation', title: 'Translation', values: { route: 'Documents', rate: '$0.18 per word' } },
      {
        entryId: 'en_french',
        title: 'English and French',
        values: { service: entry('en_interpreting'), secondService: entry('en_translation') }
      },
      { entryId: 'en_spanish', title: 'English and Spanish', values: { service: entry('en_interpreting') } },
      { entryId: 'en_italian', title: 'Italian to English', values: { service: entry('en_translation') } }
    ].map((e, i) => ({ type: 'entry.create', collectionId: LANGUAGES, draft: false, publishedAt: `2026-11-0${9 - i}`, ...e }))
  ]);
  s = structuredClone(s);
  const home = s.pages[s.site.homePageId].nodes[ids['content.steps']] as InstanceNode;
  home.props = { ...home.props, view: 'starts' };
  home.listSources = { items: { query: { collectionId: LANGUAGES, ...ORDER }, fields: ITEMS } } as never;
  // Each entry's page is its title and the section, limited to the entry.
  const template = s.collections[LANGUAGES].settings.template;
  const guide: InstanceNode = {
    ...structuredClone(home),
    id: 'guide',
    props: {
      view: 'all',
      relatedSlug: { $entry: 'slug' },
      selectedOnly: true,
      servicePage: { $entry: 'field.service' },
      secondPage: { $entry: 'field.secondService' }
    } as never,
    listSources: {
      items: { query: { collectionId: '$current', excludeCurrent: true, ...ORDER }, fields: ITEMS },
      services: {
        query: { collectionId: '$current', where: [{ field: 'field.route', op: 'exists' }], ...ORDER },
        fields: { title: 'title', page: 'entryLink', rate: 'field.rate' }
      }
    } as never
  };
  template.rootIds = ['guide'];
  template.nodes = { guide };
  return { state: s, home: home.id };
}

const TITLES = ['Interpreting', 'Translation', 'English and French', 'English and Spanish', 'Italian to English'];

const matching = (s: ProjectState, word: string) =>
  buildSearchIndex(s)
    .filter((e) => `${e.title}\n${e.text}`.includes(word))
    .map((e) => e.title)
    .sort();
const textOf = (s: ProjectState, title: string) => buildSearchIndex(s).find((e) => e.title === title)!.text;
/** The titles of the rows read on Home, given these properties of its placement. */
const rowsOnHome = (s: ProjectState, id: string, props: Record<string, unknown> = {}, connected = true) => {
  const next = structuredClone(s);
  const page = next.pages[next.site.homePageId];
  const node = page.nodes[id] as InstanceNode;
  node.props = { ...node.props, ...props } as never;
  if (!connected) delete node.listSources;
  return renderedContent(next, page)
    .filter((c) => c.nodeId === id && !c.custom && /items\|[^|]*\|title$|^$/.test(c.at ?? ''))
    .map((c) => c.value)
    .filter(Boolean);
};

describe('the rows a section shows (#7051)', () => {
  it('finds a page by the connected rows it shows, on pages and entries', async () => {
    const pack = guideTheme();
    await withSecondTheme(pack, () => {
      const { state } = firm(pack);
      // Neither Home, which shows the services, nor Translation, which Spanish is not linked to.
      expect(matching(state, 'Spanish')).toEqual(['English and Spanish', 'Interpreting']);
      expect(matching(state, 'Italian')).toEqual(['Italian to English', 'Translation']);
      expect(matching(state, 'French')).toEqual(['English and French', 'Interpreting', 'Translation']);
      // A pair's page has the rates of its own services, both of them when it has two.
      expect(matching(state, '$85')).toEqual(['English and French', 'English and Spanish']);
      expect(matching(state, '$0.18')).toEqual(['English and French', 'Italian to English']);
      expect(textOf(state, 'Home').split('\n')).toEqual(expect.arrayContaining(['Interpreting', 'Translation']));
    });
  });

  it('reads every row of a section that declares nothing', async () => {
    const pack = guideTheme(undefined as never);
    delete pack.components.find((c) => c.componentId === 'content.steps')!.shownRows;
    await withSecondTheme(pack, () => {
      const { state } = firm(pack);
      expect(
        textOf(state, 'Home')
          .split('\n')
          .filter((line) => TITLES.includes(line))
      ).toEqual(TITLES);
      expect(matching(state, '$85')).toContain('Italian to English');
    });
  });

  it('follows the services a pair offers when the website is generated again', async () => {
    const pack = guideTheme();
    await withSecondTheme(pack, () => {
      const cache = new GenerationCache();
      const index = (s: ProjectState) => {
        const run = cache.run(s, false);
        const content = run.file('search-index.js', generateSearchIndex);
        run.finish();
        return content;
      };
      let { state } = firm(pack);
      const update = (values: Record<string, unknown>) =>
        (state = apply(state, [{ type: 'entry.update', collectionId: LANGUAGES, entryId: 'en_spanish', values }]));
      const before = index(state);
      expect(before).toBe(generateSearchIndex(state));
      update({ secondService: entry('en_translation') });
      expect(matching(state, 'Spanish')).toEqual(['English and Spanish', 'Interpreting', 'Translation']);
      expect(index(state)).toBe(generateSearchIndex(state));
      expect(index(state)).not.toBe(before);
      expect(matching(state, '$0.18')).toEqual(['English and French', 'English and Spanish', 'Italian to English']);
      update({ service: NONE });
      expect(matching(state, 'Spanish')).toEqual(['English and Spanish', 'Translation']);
      expect(matching(state, '$85')).toEqual(['English and French']);
      expect(matching(state, '$0.18')).toEqual(['English and French', 'English and Spanish', 'Italian to English']);
      expect(index(state)).toBe(generateSearchIndex(state));
    });
  });

  it('matches a service at its new address, and none that is not published', async () => {
    const pack = guideTheme();
    await withSecondTheme(pack, () => {
      const { state } = firm(pack);
      const renamed = apply(state, [{ type: 'entry.update', collectionId: LANGUAGES, entryId: 'en_translation', slug: 'documents' }]);
      expect(matching(renamed, 'Italian')).toEqual(['Italian to English', 'Translation']);
      const draft = apply(state, [{ type: 'entry.update', collectionId: LANGUAGES, entryId: 'en_translation', draft: true }]);
      expect(matching(draft, '$0.18')).toEqual([]);
    });
  });

  it('shows every row when none is preferred, choosing among the rows the step before left', async () => {
    const pack = guideTheme();
    await withSecondTheme(pack, () => {
      const { state, home } = firm(pack);
      expect(rowsOnHome(state, home)).toEqual(['Interpreting', 'Translation']);
      expect(rowsOnHome(state, home, { view: 'all' })).toHaveLength(5);
      // No starting choice is linked to a service, so the pairs that are all show.
      expect(rowsOnHome(state, home, { relatedSlug: ' translation ' })).toEqual(['English and French', 'Italian to English']);
      expect(rowsOnHome(state, home, { relatedSlug: 'lation' })).toEqual([]);
    });
  });

  it('keeps the rows a value not known yet decides, in a layout read without an entry', async () => {
    const pack = guideTheme();
    await withSecondTheme(pack, () => {
      const { state } = firm(pack);
      const rows = (props: Record<string, unknown>) => {
        const next = structuredClone(state);
        const { template } = next.collections[LANGUAGES].settings;
        const node = template.nodes.guide as InstanceNode;
        node.props = { ...node.props, ...props } as never;
        node.listSources!.items.query.collectionId = LANGUAGES;
        node.listSources!.services.query.collectionId = LANGUAGES;
        return renderedContent(next, template).flatMap((c) => (!c.custom && c.value ? [c.value] : []));
      };
      const pairs = ['English and French', 'English and Spanish', 'Italian to English'];
      expect(rows({})).toEqual(expect.arrayContaining([...pairs, '$85 per hour', '$0.18 per word']));
      // Whether the services are there is not known, so neither is whether the pairs are left out for them.
      expect(rows({ view: 'starts' })).toEqual(expect.arrayContaining(pairs));
      expect(rows({ view: 'starts', relatedSlug: '' })).not.toContain('English and Spanish');
    });
  });

  it('reads links in rich text, and rows typed into the section', async () => {
    const pack = guideTheme();
    await withSecondTheme(pack, () => {
      const { state, home } = firm(pack);
      const related = [{ type: 'p', spans: [{ text: 'Documents', link: entry('en_translation') }] }];
      const typed = [
        { id: 'a', title: 'Letters', related },
        { id: 'b', title: 'Calls', related: [{ type: 'p', spans: [{ text: 'translation' }] }] }
      ];
      const next = structuredClone(state);
      const page = next.pages[next.site.homePageId];
      const node = page.nodes[home] as InstanceNode;
      delete node.listSources;
      node.props = { ...node.props, items: typed, relatedSlug: 'translation' } as never;
      const read = renderedContent(next, page).filter((c) => c.nodeId === home && !c.custom && c.value);
      expect(read.map((c) => c.value)).toEqual(['Letters']);
    });
  });

  /** The words read of `rows` typed into the section's `list`, with these steps and properties. */
  const typed = (list: 'items' | 'services', rows: unknown[], props: Record<string, unknown>, shownRows = ROWS) => {
    const pack = guideTheme(shownRows);
    return withSecondTheme(pack, () => {
      const next = structuredClone(firm(pack).state);
      const page = next.pages[next.site.homePageId];
      const node = Object.values(page.nodes).find((n) => n.kind === 'instance' && n.listSources) as InstanceNode;
      delete node.listSources;
      node.props = { ...props, [list]: rows } as never;
      return renderedContent(next, page).flatMap((c) => (c.nodeId === node.id && !c.custom && c.value ? [c.value] : []));
    });
  };

  it('compares addresses as the section does', async () => {
    const page = (extra: object = {}) => ({ ...entry('en_translation'), ...extra });
    const offers = [
      { id: 'a', title: 'Plain', page: page() },
      { id: 'b', title: 'Part', page: page({ anchor: 'rates' }) },
      { id: 'c', title: 'Nowhere', page: NONE },
      { id: 'd', title: '', rate: 'Never shown', page: page() }
    ];
    // The same address in full, and never one link that goes nowhere for another.
    expect(await typed('services', offers, { selectedOnly: true, servicePage: page() })).toEqual(['Plain']);
    expect(await typed('services', offers, { selectedOnly: true, secondPage: page({ anchor: 'rates' }) })).toEqual(['Part']);
    expect(await typed('services', offers, { selectedOnly: true })).toEqual([]);
    expect(await typed('services', offers, { selectedOnly: false })).toEqual(['Plain', 'Part', 'Nowhere']);
    // The last part of an address, whatever follows it.
    const choices = [
      { id: 'a', title: 'Query', service: page({ query: '?from=home', anchor: 'rates' }) },
      { id: 'b', title: 'Other', service: entry('en_interpreting') }
    ];
    expect(await typed('items', choices, { relatedSlug: 'translation' })).toEqual(['Query']);
    // A list with no steps of its own beside one that has some.
    expect(await typed('services', offers, { selectedOnly: true }, { items: ROWS.items })).toEqual([
      'Plain',
      'Part',
      'Nowhere',
      'Never shown'
    ]);
  });

  it('settles what it can when a value is not known', async () => {
    const rows = [
      { id: 'a', title: 'A', kicker: 'K' },
      { id: 'b', title: 'B', description: 'D' },
      { id: 'c', title: 'C' }
    ];
    const titles = async (steps: RowStep[]) =>
      (await typed('items', rows, { relatedSlug: { $entry: 'slug' } }, { items: steps })).filter((v) =>
        ['A', 'B', 'C'].includes(v as string)
      );
    const unknown = 'relatedSlug';
    expect(await titles([{ filter: { has: [unknown] } }])).toEqual(['A', 'B', 'C']);
    // A condition that fails leaves a row out, and one that holds keeps it for certain, whatever else is not known.
    expect(await titles([{ filter: { has: [unknown, 'items.kicker'] } }])).toEqual(['A']);
    expect(await titles([{ filter: [{ has: [unknown] }, { has: ['items.kicker'] }] }, { prefer: { has: ['items.kicker'] } }])).toEqual([
      'A'
    ]);
    // Nothing preferred leaves every row as certain as it was.
    expect(await titles([{ prefer: { has: ['items.service'] } }, { prefer: { has: ['items.kicker'] } }])).toEqual(['A']);
    // B may not be there, so preferring it leaves the others in.
    expect(
      await titles([{ filter: [{ lacks: ['items.description'] }, { has: [unknown] }] }, { prefer: { has: ['items.description'] } }])
    ).toEqual(['A', 'B', 'C']);
  });

  /** Foundation's grid as Acme has it, leaving out the cards its code does not show: those without a title, unless told. */
  const gridTheme = (shownRows?: ComponentDefinition['shownRows'], shows = 'has(item.title)'): ThemePack => {
    const pack = secondTheme(['features.grid']);
    const [grid] = pack.components;
    const source = grid.source!.replace(/\{#each items as/, `{#each items.filter((item) => ${shows}) as`);
    expect(source).not.toBe(grid.source);
    return { ...pack, components: [{ ...grid, source, ...(shownRows ? { shownRows } : {}) }] };
  };
  const TITLED: ComponentDefinition['shownRows'] = { items: [{ filter: { has: ['items.title'] } }] };

  it('reports no button in a row the section leaves out, nor finds its picture’s words', async () => {
    const image = (alt: string) => ({ assetId: 'photo', alt });
    const cards = [
      { id: 'a', title: '', linkLabel: 'Never shown', link: NONE, image: image('A hidden desk') },
      { id: 'b', title: 'Shown', linkLabel: 'Read more', link: NONE, image: image('A shown desk') }
    ];
    const read = (pack: ThemePack) =>
      withSecondTheme(pack, () => {
        const { state } = placedOn(pack, { 'features.grid': { items: cards.map(({ image: _i, ...card }) => card) } });
        const page = state.pages[state.site.homePageId];
        const node = Object.values(page.nodes).find((n) => n.kind === 'instance') as InstanceNode;
        node.props = { ...node.props, items: cards } as never;
        state.assets.assets.photo = {
          id: 'photo',
          name: 'photo',
          file: 'photo.png',
          mime: 'image/png',
          bytes: 1,
          hash: 'photo',
          kind: 'image',
          createdAt: '2026-01-01T00:00:00.000Z'
        };
        const alts = (which: true | 'all') => renderedContent(state, page, { alts: which }).flatMap((c) => (c.alt ? [c.alt.alt] : []));
        return { buttons: unlinkedButtons(state, page).map((b) => b.label), found: alts(true), all: alts('all') };
      });
    const every = ['A hidden desk', 'A shown desk'];
    expect(await read(gridTheme())).toEqual({ buttons: ['Never shown', 'Read more'], found: every, all: every });
    // The list of every picture still has it, for the words of one that shows once the card has a title.
    expect(await read(gridTheme(TITLED))).toEqual({ buttons: ['Read more'], found: ['A shown desk'], all: every });
  });

  it('chooses rows by the look the placement has', async () => {
    const axisOf = (pack: ThemePack) => Object.entries(pack.components[0].variantAxes!).find(([, a]) => Object.keys(a.options).length > 1)!;
    const [axis, { options }] = axisOf(gridTheme());
    // One that is not the default, which a look not known must not be read as.
    const usual = gridTheme().components[0].variantAxes![axis].default;
    const chosen = Object.keys(options).find((o) => o !== usual)!;
    const pack = gridTheme(
      { items: [{ filter: [{ variant: { [axis]: [chosen] } }, { has: ['items.description'] }] }] },
      `variant_${axis} === '${chosen}' || has(item.description)`
    );
    const titles = (variant: unknown) =>
      withSecondTheme(pack, () => {
        const { state } = placedOn(pack);
        const page = state.pages[state.site.homePageId];
        const node = Object.values(page.nodes).find((n) => n.kind === 'instance') as InstanceNode;
        node.props = { ...node.props, items: [{ id: 'a', title: 'Bare', description: '' }] } as never;
        node.variants = { [axis]: variant } as never;
        return renderedContent(state, page).flatMap((c) => (c.value === 'Bare' ? [c.value] : []));
      });
    expect(await titles(chosen)).toEqual(['Bare']);
    expect(await titles(usual)).toEqual([]);
    // A look an entry decides, in a layout read without one, may be any.
    expect(await titles({ $entry: 'field.look' })).toEqual(['Bare']);
  });

  it('refuses a declaration that names what the section does not have', () => {
    const def = guideTheme().components.find((c) => c.componentId === 'content.steps')!;
    const problems = (shownRows: unknown) => shownRowsProblems({ ...def, shownRows });
    const one = (w: unknown) => problems({ items: [{ filter: w }] });
    expect(problems(ROWS)).toEqual([]);
    expect(problems([])).toEqual([expect.stringMatching(/must map list properties/)]);
    expect(problems({ view: ROWS.items })).toEqual([expect.stringMatching(/“view” is not one of the component’s lists/)]);
    expect(problems({ items: [] })).toEqual([expect.stringMatching(/1 to 10 steps/)]);
    expect(problems({ items: [{ filter: { has: ['view'] }, prefer: { has: ['view'] } }] })).toEqual([
      expect.stringMatching(/not one filter or one prefer/)
    ]);
    expect(one([])).toEqual([expect.stringMatching(/gives no sets/)]);
    expect(one({})).toEqual([expect.stringMatching(/not variant, has, lacks, options and links/)]);
    expect(one({ parts: [['root']] })).toEqual([expect.stringMatching(/not variant, has, lacks, options and links/)]);
    expect(one({ has: ['services.title'] })).toEqual([expect.stringMatching(/“services.title” is a field of a list/)]);
    expect(one({ variant: { tone: ['dark'] } })).toEqual([expect.stringMatching(/the variant “tone”/)]);
    expect(one({ options: { relatedSlug: ['x'] } })).toEqual([expect.stringMatching(/“relatedSlug” is not a choice/)]);
    expect(one({ options: { view: ['none'] } })).toEqual([expect.stringMatching(/options “view” does not have/)]);
    expect(one({ links: { 'items.title': 'relatedSlug' } })).toEqual([expect.stringMatching(/“items.title” is not a link, or rich text/)]);
    expect(one({ links: { 'items.service': 'selectedOnly' } })).toEqual([expect.stringMatching(/“selectedOnly” is not a link or text/)]);
    expect(one({ links: { 'items.nothing': 'relatedSlug' } })).toEqual([expect.stringMatching(/no “nothing” field/)]);
    expect(one({ links: { 'items.service': 'nothing' } })).toEqual([expect.stringMatching(/“nothing” is not one of/)]);
    expect(one({ options: { nothing: ['x'] } })).toEqual([expect.stringMatching(/“nothing” is not one of/)]);
    expect(one({ has: 'items.title' })).toEqual([expect.stringMatching(/has must be a list of property paths/)]);
    expect(one(Array.from({ length: 11 }, () => ({ has: ['view'] })))).toEqual([expect.stringMatching(/more than 10 sets/)]);
    expect(problems({ items: Array.from({ length: 11 }, () => ({ filter: { has: ['view'] } })) })).toEqual([
      expect.stringMatching(/1 to 10 steps/)
    ]);
    // Rich text the code is given as plain words has no links to follow.
    const items = def.properties.items as Extract<PropSchema, { type: 'list' }>;
    const wordsOnly = { ...def.properties, items: { ...items, fields: { ...items.fields, related: P.rich('Related', []) } } };
    expect(shownRowsProblems({ ...def, properties: wordsOnly, shownRows: ROWS })).toEqual([
      expect.stringMatching(/“items.related” is not a link, or rich text the code is given as blocks/)
    ]);
    expect(one({ links: { 'items.service': 1 } })).toEqual([expect.stringMatching(/must name a property path/)]);
    expect(shownRowsProblems({ ...def, kind: 'managed', shownRows: ROWS })).toEqual([expect.stringMatching(/only a code component/)]);
  });
});
