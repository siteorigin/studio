/**
 * Finding an operation in ordinary words: "stack the cards on phones" finds the grid stacker, "put it live" finds
 * publishing. A plain weighted word match over the catalogue, with the words people use for the editor's own terms, so
 * it answers at once, offline and the same way every time.
 */
import type { Area, Effect, Entry } from './catalogue';

/** Words that mean the same here, each group folded to its first. */
const SAME: readonly (readonly string[])[] = [
  ['phone', 'phones', 'mobile', 'smartphone', 'handheld', 'small-screen'],
  ['tablet', 'ipad'],
  ['desktop', 'laptop', 'computer', 'wide'],
  ['stack', 'stacked', 'collapse', 'single-column', 'one-column'],
  ['grid', 'columns', 'column', 'card', 'cards', 'tiles'],
  ['style', 'styles', 'styling', 'css', 'look', 'appearance', 'restyle'],
  ['color', 'colors', 'colour', 'colours', 'palette', 'recolor'],
  ['font', 'fonts', 'typeface', 'typography'],
  ['space', 'spacing', 'padding', 'margin', 'gap', 'gaps'],
  ['text', 'copy', 'words', 'wording', 'typo', 'typos', 'spelling', 'heading', 'headline', 'title', 'paragraph'],
  ['image', 'images', 'picture', 'pictures', 'photo', 'photos', 'graphic'],
  ['page', 'pages', 'screen'],
  ['section', 'sections', 'block', 'blocks', 'band'],
  ['menu', 'navigation', 'nav', 'navbar'],
  ['link', 'links', 'url', 'address', 'href'],
  ['create', 'add', 'new', 'make', 'insert', 'build', 'start'],
  ['remove', 'delete', 'drop', 'trash', 'discard', 'erase'],
  ['change', 'edit', 'update', 'modify', 'set', 'fix', 'correct', 'adjust', 'tweak', 'rewrite'],
  ['move', 'reorder', 'order', 'sort', 'rearrange', 'shift'],
  ['duplicate', 'clone', 'copies'],
  ['publish', 'deploy', 'live', 'launch', 'release', 'golive', 'ship', 'host', 'hosting'],
  ['check', 'validate', 'verify', 'test', 'inspect', 'audit', 'lint', 'problems', 'issues', 'health'],
  ['screenshot', 'look', 'see', 'show', 'render', 'preview', 'capture'],
  ['version', 'versions', 'snapshot', 'backup', 'checkpoint', 'restore'],
  ['undo', 'revert', 'rollback', 'back'],
  ['post', 'posts', 'entry', 'entries', 'article', 'articles', 'blog', 'news'],
  ['collection', 'collections', 'database', 'cms'],
  ['component', 'components', 'widget', 'widgets', 'module'],
  ['search', 'find', 'lookup', 'where', 'locate'],
  ['seo', 'google', 'ranking', 'meta', 'metadata', 'sitemap'],
  ['shop', 'shopify', 'store', 'product', 'products', 'ecommerce'],
  ['code', 'source', 'svelte', 'javascript', 'script'],
  ['endpoint', 'endpoints', 'api', 'backend', 'server'],
  ['export', 'download', 'save-as', 'zip'],
  ['import', 'upload', 'bring', 'wordpress'],
  ['theme', 'themes', 'template', 'templates'],
  ['redirect', 'redirects', 'moved', '301'],
  ['header', 'masthead', 'topbar'],
  ['footer', 'copyright'],
  ['shell', 'shared'],
  ['animation', 'animate', 'motion', 'hover', 'transition'],
  ['help', 'docs', 'documentation', 'guide', 'how'],
  ['speed', 'performance', 'fast', 'slow'],
  ['domain', 'domains', 'dns']
];
const FOLD = new Map(SAME.flatMap((group) => group.map((w) => [w, group[0]] as const)));
/** "look" is a style and a screenshot: a word in two groups counts for both. */
const ALSO = new Map<string, string[]>();
for (const group of SAME) for (const w of group) if (FOLD.get(w) !== group[0]) ALSO.set(w, [...(ALSO.get(w) ?? []), group[0]]);

const STOP = new Set(
  'a an and are as at be by can do for from get has have how i in into is it its me my of on one or our please per so that the their them then there these this those to up us we what when which will with you your'.split(
    ' '
  )
);

const PHRASES: readonly (readonly [RegExp, string])[] = [
  [/\bone per row\b|\bone (?:in|to) a row\b|\b(?:one|single)[- ]column\b/g, ' stack grid '],
  [/\bgo live\b|\bput (?:it |the site )?live\b|\bput (?:it )?online\b/g, ' publish '],
  [/\balt text\b/g, ' image alt '],
  [/\broll(?:ing)? back\b|\bgo back to\b/g, ' undo version '],
  [/\bhead code\b|\btracking code\b|\banalytics\b/g, ' site head code '],
  [/\bsocial (?:image|card|preview)\b|\bshar(?:e|ing) image\b/g, ' seo image '],
  [/\bcontact form\b|\bforms?\b/g, ' form ']
];

function rawWords(text: string): string[] {
  let t = text.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  for (const [re, by] of PHRASES) t = t.replace(re, by);
  return t.split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !STOP.has(w));
}
function folded(word: string): string[] {
  const stem = FOLD.has(word) ? word : word.length > 4 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word;
  return [FOLD.get(stem) ?? stem, ...(ALSO.get(stem) ?? [])];
}
const terms = (text: string) => new Set(rawWords(text).flatMap(folded));

interface Indexed {
  entry: Entry;
  id: Set<string>;
  title: Set<string>;
  keywords: Set<string>;
  summary: Set<string>;
}

export interface Found {
  id: string;
  title: string;
  summary: string;
  effect: Effect;
  area: Area;
  previewable?: boolean;
  developerModeRequired?: true;
}

const SUMMARY_CHARS = 220;
const short = (s: string) => (s.length <= SUMMARY_CHARS ? s : `${s.slice(0, SUMMARY_CHARS).replace(/\s+\S*$/, '')}…`);
export const found = (e: Entry): Found => ({
  id: e.id,
  title: e.title,
  summary: short(e.summary),
  effect: e.effect,
  area: e.area,
  ...(e.effect === 'edit' ? { previewable: !e.liveOnly } : {}),
  ...(e.code ? { developerModeRequired: true as const } : {})
});

export class Discovery {
  private readonly index: Indexed[];
  /** How telling a word is: one most entries hold says little. */
  private readonly weight = new Map<string, number>();

  constructor(entries: readonly Entry[]) {
    this.index = entries.map((entry) => ({
      entry,
      id: terms(entry.id.replace(/[._]/g, ' ')),
      title: terms(entry.title),
      keywords: terms((entry.keywords ?? []).join(' ')),
      summary: terms(entry.summary)
    }));
    const held = new Map<string, number>();
    for (const i of this.index)
      for (const w of new Set([...i.id, ...i.title, ...i.keywords, ...i.summary])) held.set(w, (held.get(w) ?? 0) + 1);
    for (const [w, n] of held) this.weight.set(w, Math.log(1 + entries.length / n));
  }

  search(query: string, opts: { effect?: Effect; area?: Area; limit?: number; offset?: number } = {}): Found[] {
    const wanted = this.index.filter(
      ({ entry }) => (!opts.effect || entry.effect === opts.effect) && (!opts.area || entry.area === opts.area)
    );
    const start = opts.offset ?? 0;
    const end = start + (opts.limit ?? 8);
    const exact = query.trim().toLowerCase();
    const words = terms(query);
    if (!words.size) return exact ? [] : wanted.slice(start, end).map((i) => found(i.entry));
    // A request to change a thing should find the edit ahead of reads that also mention it.
    const changing = ['change', 'create', 'remove', 'move', 'duplicate'].includes([...words][0]);
    const scored = wanted.map((i) => {
      let score = i.entry.id.toLowerCase() === exact ? 100 : 0;
      let hit = 0;
      for (const w of words) {
        const by = (i.id.has(w) ? 3 : 0) + (i.title.has(w) ? 3 : 0) + (i.keywords.has(w) ? 3 : 0) + (i.summary.has(w) ? 1 : 0);
        if (by) hit++;
        score += by * (this.weight.get(w) ?? 0);
      }
      // An entry holding every word asked comes before one holding a single word many times over.
      score *= 0.5 + hit / words.size;
      // The checked tools do whole jobs: a raw operation of the same words comes after them.
      if (i.entry.kind === 'operation') score *= 0.65;
      if (changing && i.entry.effect === 'read') score *= 0.6;
      return { entry: i.entry, score };
    });
    return scored
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score || (a.entry.id < b.entry.id ? -1 : 1))
      .slice(start, end)
      .map((s) => found(s.entry));
  }
}
