/** Reads of the exact documents the agent is looking at, including unsaved proposals. */
import { z } from 'zod';
import { TARGET } from './surface';
import { themeFontTokens } from '@engine/apply-helpers';
import { assetPlaces } from '@engine/asset-places';
import { dependentsOf } from '@engine/definitions';
import { getNode, getTree, instancesOf } from '@engine/tree';
import { effectiveTokens } from '@engine/effective-tokens';
import { declaredTokens, literalTokenUses, tokenUsePlaces } from '@engine/tokens';
import { librarySearchable } from '@agent/asset-tools';
import { pagesShowingChange } from '@agent/preview-check';
import { itemStylesOf } from '@shared/item-styles';
import { linkedPresetLayers, presetById, presetUses } from '@shared/element-presets';
import { hasDarkPalette } from '@shared/color-scheme';
import { familyUses } from '@shared/fonts';
import { partVariable } from '@shared/part-variables';
import { scopeForWidth } from '@shared/responsive-scopes';
import { responsiveReport } from './responsive-report';
import { siteLayout } from './site-layout';
import { RESPONSIVE_ARGS } from './responsive-args';
import { ruleToken } from '@shared/start-styles';
import { styleProvenance, type ProvenanceEntry } from '@shared/style-provenance';
import { followToken, STYLE_PROP_MAP, VIEWPORT_PRESETS, type StyleLayer } from '@shared/styles';
import { CONTAINER_SCOPES, STYLE_STATES, type ProjectState } from '@shared/types';
import { placementLayers } from '@shared/variants';
import { selectionOf } from './agent-tools';
import type { Entry } from './catalogue';
import { itemProblem } from './targets';
import { sectionQuery } from './find-section';
import type { CallContext } from './work';
import { localAdvice } from './local-assistant';
import { batchSchema, inspectCopyBatch } from './copy-drafts';
import { choicesSchema } from './copy-review';
import { generatedCss } from './generated-css';
import { journey } from './journey';
import { outline } from './outline';
import { layoutBoxes } from './layout-boxes';

type Result = Record<string, unknown> | string;
export type QueryContext = CallContext & {
  /** Recheck the opening and version during a long read and identify it in continuations. */
  current(): object;
  proposalBase?: { state: ProjectState; revision: number };
  copyChoices?: (items: number[]) => Result;
};
type Read<T> = (state: ProjectState, args: T, context: QueryContext) => Result | Promise<Result>;

export interface Query extends Entry {
  kind: 'query';
  effect: 'read';
  read: Read<unknown>;
}

const query = <S extends z.ZodType>(
  e: Omit<Query, 'kind' | 'effect' | 'schema' | 'read'> & { schema: S; read: Read<z.infer<S>> }
): Query => ({ ...e, kind: 'query', effect: 'read', read: (state, args, context) => e.read(state, args as z.infer<S>, context) });

const styles = query({
  id: 'inspect_styles',
  title: 'Which style wins at a width',
  summary:
    'Trace layout and style rules on one target in the saved site or a proposal. Shows the winning size, design, variant, placement or item, including token values. Use inspect_layout to measure what rendered.',
  area: 'design',
  keywords: [
    'inherited',
    'css',
    'rule',
    'rules',
    'why',
    'explain',
    'comes',
    'source',
    'where',
    'override',
    'cascade',
    'font',
    'size',
    'mobile',
    'phone',
    'breakpoint',
    'responsive',
    'columns',
    'color',
    'computed',
    'spacing'
  ],
  related: ['inspect_element', 'style_element', 'find_references', 'inspect_layout'],
  schema: z
    .object({
      target: TARGET,
      properties: z
        .array(z.string().min(1))
        .min(1)
        .max(8)
        .describe('Style control IDs from inspect_element, for example columns, gap or color.'),
      width: z.number().int().min(1).max(10000).default(VIEWPORT_PRESETS.desktop).describe('Viewport width in CSS pixels.'),
      state: z.enum(STYLE_STATES).optional(),
      container: z.enum(CONTAINER_SCOPES).optional().describe('Include rules for this container width range when known.'),
      scheme: z.enum(['light', 'dark']).default('light')
    })
    .strict(),
  read(state, i) {
    if (i.scheme === 'dark' && !hasDarkPalette(state.tokens)) return 'This site has one palette. Omit scheme.';
    const at = selectionOf(i.target);
    if (typeof at === 'string') return at;
    const { owner, nodeId, itemId } = at;
    const node = getNode(getTree(state, owner), nodeId);
    const partId = at.partId ?? 'root';
    const def = node.kind === 'instance' ? state.components[node.definitionId] : undefined;
    let layers: Array<StyleLayer & { presetId?: string }>;
    if (node.kind === 'instance') {
      if (!def || (partId !== 'root' && !Object.hasOwn(def.parts, partId)))
        return 'This part does not exist here. Use inspect_element to find its parts.';
      const problem = itemId && itemProblem(def, node, partId, itemId);
      if (problem) return problem;
      const own = itemId ? itemStylesOf(def, node, partId, itemId) : node.overrides?.[partId];
      layers = placementLayers(def, node, partId, own, itemId);
    } else {
      if (at.partId || itemId) return 'This element has no component parts or items. Leave out partId and itemId.';
      layers = [...linkedPresetLayers(state.tokens, node), { styles: node.styles, strength: 1 }];
    }
    const unknown = i.properties.find((prop) => !Object.hasOwn(STYLE_PROP_MAP, prop) && !partVariable(def, partId, prop));
    if (unknown) return `Unknown style property "${unknown}". Use inspect_element for the available controls.`;
    const tokens = effectiveTokens(state, i.scheme);
    const screen = scopeForWidth(i.width);
    function origin(index: number) {
      const layer = layers[index];
      if (layer.presetId) return { source: 'preset', presetId: layer.presetId };
      if (layer.look) return { source: 'variant', ...layer.look };
      if (!def) return { source: owner.kind === 'component' ? 'design' : 'node' };
      if (itemId && index === layers.length - 1) return { source: 'item' };
      return { source: index === layers.length - (itemId ? 2 : 1) ? 'placement' : 'design' };
    }
    const rule = (r: ProvenanceEntry) => {
      const token = ruleToken(r.prop, r.value);
      return {
        ...origin(r.layer),
        scope: r.scope,
        ...(r.state ? { state: r.state } : {}),
        property: r.prop,
        value: r.value,
        ...(token ? { tokenValue: followToken(tokens, token) } : {}),
        ...(r.winsSide ? { partial: true } : {}),
        ...(r.losesSides ? { overriddenSides: r.losesSides } : {}),
        ...(r.loss ? { reason: r.loss.kind === 'beaten' ? r.loss.how : r.loss.kind } : {})
      };
    };
    const trace = (prop: string) => {
      const rules = styleProvenance({
        prop,
        layers,
        ownLayer: layers.length - 1,
        scope: screen,
        state: i.state ?? null,
        preview: screen,
        measuredRange: i.container
      });
      const other = rules.filter((r) => !r.wins && !r.winsSide);
      return {
        winning: rules.filter((r) => r.wins || r.winsSide).map(rule),
        ...(other.length ? { other: other.slice(0, 8).map(rule) } : {}),
        ...(other.length > 8 ? { moreRules: other.length - 8 } : {})
      };
    };
    return {
      target: i.target,
      ...(def ? { definitionId: def.id } : {}),
      width: i.width,
      screen,
      scheme: i.scheme,
      ...(i.container ? { container: i.container } : {}),
      ...(i.state ? { state: i.state } : {}),
      styles: Object.fromEntries([...new Set(i.properties)].map((p) => [p, trace(p)])),
      evidence:
        'Studio style rules only. Theme CSS, code and inherited browser values can affect the rendered page. An empty winning list means no matching Studio rule.'
    };
  }
});

const windowArgs = {
  limit: z.number().int().min(1).max(40).default(12),
  offset: z.number().int().nonnegative().default(0)
};

function tokenPlaces(state: ProjectState, tokenId: string) {
  const uses = tokenUsePlaces(state).get(tokenId);
  const places: Array<{ kind: string; id?: string; label: string }> = [];
  if (uses) {
    const add = (kind: string, group: Map<string, string>) => {
      for (const [id, label] of group) places.push({ kind, id, label });
    };
    add('page', uses.pages);
    add('shared', uses.shared);
    add('component', uses.components);
    add('token', uses.styles);
    add('darkToken', uses.dark);
    add('preset', uses.presets);
    add('elementDefault', uses.elements);
  }
  for (const label of literalTokenUses(state, tokenId)) places.push({ kind: 'css', label });
  return places;
}

const references = query({
  id: 'find_references',
  title: 'Where a component, file, token or preset is used',
  summary:
    'Find uses by one ID. Lists placements of a component, links to a style preset, places using a library file or font family, or places linking to a design token.',
  detail:
    'For components, usedOn follows nested designs, imports and shared headers and footers. Token results group saved links by owner and list literal CSS references separately. Theme defaults and runtime code can have further effects.',
  area: 'component',
  keywords: [
    'uses',
    'references',
    'instances',
    'placed',
    'shared',
    'affected',
    'everywhere',
    'pages',
    'impact',
    'asset',
    'image',
    'token',
    'preset',
    'header',
    'footer'
  ],
  related: ['read_component', 'inspect_element', 'inspect_styles', 'search_assets'],
  schema: z.union([
    z
      .object({
        ...windowArgs,
        definitionId: z.string().min(1).describe('The installed component ID from inspect_element or read_page.'),
        pageOffset: z.number().int().nonnegative().default(0).describe('Continue usedOn with its nextPageOffset.')
      })
      .strict(),
    z.object({ ...windowArgs, assetId: z.string().min(1) }).strict(),
    z.object({ ...windowArgs, tokenId: z.string().min(1) }).strict(),
    z.object({ ...windowArgs, presetId: z.string().min(1) }).strict()
  ]),
  read(state, input) {
    const { limit, offset } = input;
    const page = (refs: unknown[]) => ({
      total: refs.length,
      references: refs.slice(offset, offset + limit),
      ...(offset + limit < refs.length ? { nextOffset: offset + limit } : {})
    });
    if ('assetId' in input) {
      const { assetId } = input;
      const asset = librarySearchable(state, assetId);
      if (!asset) return 'No such library file. Use search_assets to find its assetId.';
      if (asset.kind === 'font' && asset.font) {
        const { family } = asset.font;
        return { assetId, family, ...page(familyUses(state, family, themeFontTokens(state))) };
      }
      return { assetId, ...page(assetPlaces(state, assetId)) };
    }
    if ('tokenId' in input) {
      const { tokenId } = input;
      if (!declaredTokens(state).some((d) => d.id === tokenId)) return 'No such token. Use read_project to find the site’s tokens.';
      return { tokenId, ...page(tokenPlaces(state, tokenId)) };
    }
    if ('presetId' in input) {
      const { presetId } = input;
      if (!presetById(state.tokens, presetId))
        return 'No such linked style preset. Use inspect_styles to see which preset supplies a rule.';
      return { presetId, ...page((presetUses(state).get(presetId) ?? []).map((target) => ({ target }))) };
    }
    const { definitionId, pageOffset } = input;
    if (!Object.hasOwn(state.components, definitionId))
      return 'No such component is installed. Read the placement with inspect_element and use its definitionId.';
    const placements = instancesOf(state, definitionId);
    const code = dependentsOf(state, definitionId);
    const { pages, collectionIds } = pagesShowingChange(state, [definitionId]);
    const total = placements.length + code.length;
    const references = [
      ...placements.slice(offset, offset + limit).map(({ owner, node, label }) => ({
        kind: 'placement',
        label,
        target: { owner, nodeId: node.id }
      })),
      ...code
        .slice(Math.max(0, offset - placements.length), Math.max(0, offset + limit - placements.length))
        .map(({ id, name }) => ({ kind: 'code', definitionId: id, name }))
    ];
    return {
      definitionId,
      total,
      placements: placements.length,
      codeDependencies: code.length,
      usedOn: {
        totalPages: pages.length,
        pageIds: pages.slice(pageOffset, pageOffset + 60),
        ...(pages.length > pageOffset + 60 ? { nextPageOffset: pageOffset + 60 } : {}),
        ...(collectionIds.length ? { collectionIds } : {})
      },
      references,
      ...(offset + limit < total ? { nextOffset: offset + limit } : {})
    };
  }
});

const responsive = query({
  id: 'check_responsive',
  title: 'Check a page on phone, tablet and desktop',
  summary:
    'Measure overflow, clipping, contrast and tap targets. Check complete, findings and unlistedContrast. With compare, changes lists added, removed and changed groups at fully measured widths only. A removed finding may belong to a hidden or removed element. Review unchanged findings on the proposal without compare.',
  area: 'check',
  keywords: ['mobile', 'responsive', 'launch', 'overflow', 'contrast', 'clipping', 'tap', 'regressions', 'layouts', 'broken'],
  related: ['inspect_layout', 'studio_look', 'inspect_outline'],
  schema: RESPONSIVE_ARGS,
  read: responsiveReport
});

const copyBatch = query({
  id: 'inspect_copy_batch',
  title: 'Check a batch of site copy',
  summary:
    'Identify eligible fields and skip reasons before a rewrite, search description or excerpt batch. No model or edits. Request sources to write directly, then supply answers for a studio_edit preview.',
  detail:
    'Copy each item ID exactly. Sentence numbers start at one. Keep the same filters, length limit and offset. Send the returned changes with fromCopy intact. If nextOffset is present inspect another window. For shortenedSource, use contains for a phrase, acrossArticle to sample verbatim excerpts or read the full document. A skipped item does not prove a fact is absent. Review all changes and check the revision before using them.',
  area: 'content',
  keywords: [
    'eligibility',
    'blank',
    'batch',
    'existing',
    'verbatim',
    'sentence',
    'extract',
    'excerpts',
    'bulk',
    'questions',
    'rewrites',
    'skipped'
  ],
  related: ['draft_site_copy', 'list_collection_entries', 'set_text', 'entry.update', 'page.update'],
  schema: batchSchema,
  read: inspectCopyBatch
});

const copyChoices = query({
  id: 'inspect_copy_choices',
  title: 'Review original sentences for individual copy drafts',
  summary:
    'Use studio_read with the proposal from a verbatim draft_site_copy batch. Get the original numbered sentences for just the drafts or skipped canRevise items you want to check. No model call.',
  detail:
    'Use the item numbers from the latest review. Read the words before selecting a sentence. The first sentence is 1. Send {item, sentence} in revise_copy_drafts with the returned proposal and proposalVersion.',
  area: 'content',
  keywords: ['choices', 'sources', 'sentence', 'review', 'exception', 'canRevise'],
  related: ['revise_copy_drafts', 'draft_site_copy', 'inspect_copy_batch'],
  schema: choicesSchema,
  read: (_state, { items }, ctx) => ctx.copyChoices?.(items) ?? 'Give the proposal from a verbatim draft_site_copy batch.'
});

export const QUERIES = [
  query(sectionQuery),
  styles,
  references,
  query(localAdvice),
  copyBatch,
  copyChoices,
  query(generatedCss),
  query(outline),
  query(journey),
  query(layoutBoxes),
  query(siteLayout),
  responsive
];
