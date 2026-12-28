/**
 * Finding an operation in ordinary words: "stack the cards on phones" finds the grid stacker, "put it live" finds
 * publishing. A plain weighted word match over the catalogue, with the words people use for the editor's own terms, so
 * it answers at once, offline and the same way every time.
 */
import { HEX_COLOR_RE, isNamedColor } from '@shared/color-names';
import type { Area, Effect, Entry } from './catalogue';

/** Words that mean the same here, each group folded to its first. */
const SAME: readonly (readonly string[])[] = [
  ['phone', 'phones', 'mobile', 'smartphone', 'handheld', 'small-screen'],
  ['tablet', 'ipad'],
  ['desktop', 'laptop', 'computer'],
  ['stack', 'stacked', 'collapse', 'single-column', 'one-column'],
  ['grid', 'columns', 'column', 'card', 'cards', 'tiles'],
  ['style', 'styles', 'styling', 'css', 'look', 'appearance', 'restyle'],
  ['color', 'colors', 'palette', 'recolor'],
  ['font', 'fonts', 'typeface', 'typography'],
  ['width', 'wide', 'wider', 'widths'],
  ['center', 'centered', 'centering'],
  ['alignment', 'align', 'aligned'],
  ['sticky', 'stick'],
  ['radius', 'round', 'rounded', 'rounding'],
  ['space', 'spacing', 'padding', 'margin', 'gap', 'gaps'],
  ['text', 'copy', 'words', 'wording', 'typo', 'typos', 'spelling', 'heading', 'headline', 'title', 'paragraph'],
  ['image', 'images', 'picture', 'pictures', 'photo', 'photos', 'photograph', 'photographs', 'graphic'],
  ['page', 'pages', 'screen'],
  ['site', 'website', 'websites'],
  ['excerpt', 'excerpts', 'summary', 'summaries', 'teaser', 'teasers'],
  ['breadcrumb', 'breadcrumbs'],
  ['homepage', 'home'],
  ['section', 'sections', 'block', 'blocks', 'band'],
  ['menu', 'navigation', 'nav', 'navbar'],
  ['link', 'links', 'url', 'address', 'href'],
  ['create', 'add', 'new', 'make', 'insert', 'build', 'start'],
  ['remove', 'delete', 'drop', 'trash', 'discard', 'erase'],
  ['change', 'edit', 'update', 'modify', 'set', 'fix', 'correct', 'adjust', 'tweak', 'rewrite'],
  ['move', 'reorder', 'order', 'sort', 'rearrange', 'shift'],
  ['use', 'uses', 'used', 'using', 'usage'],
  ['customize', 'customization'],
  ['mention', 'mentions', 'mentioned', 'contain', 'occurrence', 'occurrences', 'appears', 'contains', 'say', 'says'],
  ['across', 'everywhere', 'throughout', 'sitewide', 'globally'],
  ['duplicate', 'clone', 'copies'],
  ['publish', 'deploy', 'live', 'launch', 'release', 'golive', 'ship'],
  ['host', 'hosting', 'hosts', 'hosted', 'provider'],
  ['local', 'locally'],
  ['suggest', 'suggested', 'suggestion', 'suggestions'],
  ['box', 'boxes', 'bounds', 'bounding'],
  ['check', 'validate', 'verify', 'test', 'inspect', 'audit', 'lint', 'problems', 'issues', 'health'],
  ['screenshot', 'screenshots', 'look', 'see', 'show', 'render', 'preview', 'capture'],
  ['visual', 'visually'],
  ['version', 'versions', 'snapshot', 'backup', 'checkpoint', 'restore'],
  ['compare', 'comparison', 'difference', 'differences', 'diff', 'different'],
  ['undo', 'revert', 'rollback', 'back', 'reverse'],
  ['post', 'posts', 'entry', 'entries', 'article', 'articles', 'blog', 'news', 'journal', 'story', 'stories', 'piece', 'pieces'],
  ['author', 'authors', 'writer', 'writers'],
  ['collection', 'collections', 'database', 'cms'],
  ['component', 'components', 'widget', 'widgets', 'module'],
  ['search', 'find', 'lookup', 'where', 'locate'],
  ['seo', 'google', 'ranking', 'meta', 'metadata', 'sitemap'],
  ['shop', 'shopify', 'store', 'product', 'products', 'ecommerce'],
  ['code', 'source', 'svelte', 'javascript', 'script'],
  ['endpoint', 'endpoints', 'api', 'backend', 'server'],
  ['export', 'download', 'save-as', 'zip'],
  ['import', 'upload', 'bring', 'importing'],
  ['theme', 'themes', 'template', 'templates'],
  ['redirect', 'redirects', 'moved', '301'],
  ['available', 'availability', 'options'],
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
  // Keep the same ranking, including literal keyword matches, in both spellings.
  [/\b(re)?colour(s|ed|ing)?\b/g, '$1color$2'],
  [/\b(custom|summar)is(e|es|ed|ing|ation)\b/g, '$1iz$2'],
  [/\bcentre(d?)\b/g, 'center$1'],
  [/\bcentring\b/g, 'centering'],
  [/\bcatalogue(s?)\b/g, 'catalog$1'],
  [/\blicence(s?)\b/g, 'license$1'],
  [/\bone (?:[a-z-]+ ){0,3}per row\b|\bone (?:in|to) a row\b|\b(?:one|single)[- ]column\b/g, ' stack grid '],
  [/\b(?:take|grab|capture) (?:a |an )?(?:picture|image|shot)\b|\bscreen[- ]shot\b/g, ' screenshot '],
  [/\b(?:picture|image|shot) of (?:the |my |our |this )?(?=(?:home ?page|page|website|site|screen|section|layout)\b)/g, ' screenshot '],
  [/\bif (?:i|we) (?:change|edit|update|remove|delete)\b/g, ' impact '],
  [/\bword press\b/g, ' wordpress '],
  // A number belongs to the business. The device on its own describes a viewport.
  [/\b(?:phone|mobile|cell|telephone)[- ]+(?:number|no)\b/g, ' contact telephone '],
  [/\b(?:new|separate) (?:browser )?(?:tab|window)\b/g, ' link tab window '],
  [/\bhome page\b/g, ' homepage '],
  [/\bhow (?:big|wide|tall|high|far apart)\b/g, ' measure '],
  [/\bpage snapshot\b/g, ' page screenshot '],
  [/\b(?:what|which) (\w+) can (?:i|we) add\b/g, ' available $1 '],
  [/\blook for\b/g, ' search '],
  [/\bwhat (?:sets|controls|determines) (?=(?:[a-z'-]+ ){0,3}(?:colou?r|font|size|spacing|gap|padding|margin|width)\b)/g, ' why style '],
  [/\bprice list\b/g, ' pricing '],
  [/\brename (?:the |an? |one )?(?=(?:plan|tier|item|card|dish)\b)/g, ' edit list '],
  [/\b(?:take|give|show) (?:me |us )?(?:a )?(?:photo|picture|image|shot) of\b/g, ' screenshot '],
  [
    /\b(?:change|swap|replace) (?:the |this |our |my )?(?:image|logo|picture|asset|photo)(?= (?:everywhere|across|throughout|in the library)\b)/g,
    ' replace library image '
  ],
  [/\b(?:check|verify|test|inspect) (?:the |my |our )?(?:live|deployed|public) (?:website|site)\b/g, ' check live deployment '],
  [/\b(?:create|start|build|make) (?:(?:me|us) )?(?:an? |the )?(?:brand )?new (?:[a-z]+ )?(?:website|site)\b/g, ' create website project '],
  // A page name can also be the name of a starter. Keep questions about
  // the sections on that page separate from requests to build one.
  [
    /\b(?:which|what|list|show|get|read)(?: me)? (?:(?:the|its|all) ){0,2}(?:sections|blocks)\b(?= (?:are (?:on|in)|does|do|from|of|on|in) (?:[a-z'-]+ ){0,4}(?:page|homepage)\b)/g,
    ' read page sections structure '
  ],
  [/\b(?:page (?:contents|structure(?:d)?)|(?:contents|structure) of (?:[a-z'-]+ ){0,4}page)\b/g, ' read page sections structure '],
  // Path searches describe an arrival, not a link's text or visual style.
  [/\b(?:leads?|links?|go(?:es)?|takes?) to (?:the |a )?(?:right|correct|expected|wrong)\b/g, ' link destination journey '],
  [/\bwhere (?:does )?(?:the |this |my )?link (?:go(?:es)?|leads?)\b/g, ' link destination journey '],
  [
    /\b(?:visitors?|users?|customers?) (?:get to|reach)\b|\bkeyboard navigation from\b|\bcan (?:i|we) get to\b(?=.{0,52}\b(?:forms?|pages?|checkout)\b)/g,
    ' visitor journey reach '
  ],
  [/\b(?:follow(?:ing)? (?:[a-z'-]+ ){0,3}links|link (?:chain|(?:actually )?points? (?:at|to)))\b/g, ' link journey destination '],
  // Listing objects is different from asking for a picture or a list edit.
  [
    /\b(?:list|enumerate|show|get)(?: me)? (?:(?:(?:all|my|our|the|available|current) ){0,3}pages|every page)\b(?=\s*(?:[?!.]|$|(?:on|in|of|including)\b))/g,
    ' page inventory '
  ],
  [/\b(?:which|what) pages (?:do (?:we|i) have|are (?:there|available))\b/g, ' page inventory '],
  [/\bpages (?:(?:still |are )?(?:use|using)|contain (?:this|the) (?:shared )?(?=section|block|component))\b/g, ' page references '],
  [/\bmake (?:this|the|that) page (?:an? )?(?=draft\b|password[- ]protected\b)/g, ' change page settings '],
  [
    /\b(?:put|move) (?:the )?(?:first|second|third|fourth|fifth|last|\d+(?:st|nd|rd|th)?) (?=(?:plan|tier|card|item|link|feature)\b)/g,
    ' reorder list '
  ],
  [/\b(?:served|serving) (?:the |our )?(?:latest|right|correct|current) version\b/g, ' live deployment '],
  [/\b(?:find|found) (?:us |me |(?:(?:the|my|this|our) )?(?:website|site) )?on google\b/g, ' seo visibility google '],
  [/\b(?:how many pages(?=\s*(?:[?!.]|$|(?:do|does|are)\b))|page list)\b/g, ' page inventory '],
  [/\b(?:let me\b[^.!?]{0,60}\bmyself|hand\b[^.!?]{0,50}\bback to me|take me (?:back )?to)\b/g, ' editor select handoff '],
  [
    /\b(?:move|put|reposition) (?=[^.!?]{1,60}\b(?:section|block|hero|form|banner)\b[^.!?]{0,20}\b(?:above|below)\b)/g,
    ' reposition section move '
  ],
  [
    /\b(?:missing|lack|lacking|without|no) (?:image |photo )?(?:alt(?:ernative)?s?(?: text)?|image descriptions?)\b/g,
    ' accessibility missing alt '
  ],
  [/\b(?:source|project) archive\b/g, ' source project zip '],
  [/\blook inside\b/g, ' inspect inside '],
  // "Look different" asks about styling. "Look at" can still request a picture.
  [/\blooks? different\b/g, ' style difference '],
  [/\bscreenshots?\b/g, ' visual screenshot '],
  [/\bwire[- ]frames?\b/g, ' wireframe '],
  [/\bsearch engines?\b/g, ' seo visibility '],
  [/\bcall to action\b/g, ' cta '],
  [/\bset up\b/g, ' create '],
  [/\b(?:runs?|running|spills?|spilling) (?:off|over|outside)\b/g, ' overflow '],
  [
    /\b(?:wider than|too wide for) (?:the |a )?(?:display|screen|viewport)\b|\b(?:scroll(?:s|ing)? (?:sideways|horizontally)|horizontal scrolling)\b/g,
    ' overflow '
  ],
  [/\b(?:type scale|type size|sizing for headings)\b/g, ' typography scale '],
  [/\b(?:not found|missing[- ]page|404|page that (?:isn['’]t there|does(?: not|n['’]t) exist))\b/g, ' 404 missing '],
  [/\b(?:posts|articles|entries|items) (?:per|on each) page\b/g, ' archive page size '],
  [/\b(?:fade|fading|slide|sliding) in\b|\bcome(?:s)? into view\b/g, ' entrance motion '],
  [/\b(?:breadcrumb |trail of (?:links to )?)parent pages\b/g, ' breadcrumbs '],
  [/\b(?:draft copy of|copy of (?:the |a |this )?page)\b/g, ' duplicate draft page '],
  [/\b(?:opening|banner) (?:photo|image|button)\b/g, ' hero $& '],
  [/\b(?:main|primary) color\b/g, ' brand palette '],
  [/\bcall (?:the |this )?page\b|\bpage (?:itself )?should be titled\b/g, ' rename page '],
  [/\b(?:rename|retitle) (?:(?:the|a|this|current|selected|home) ){0,2}page\b/g, ' rename page '],
  [/\brestore point\b/g, ' checkpoint '],
  [/\bhand[- ]?(?:off|over)\b/g, ' handoff '],
  // "Give me the source of a component" is a read. "Give a developer
  // the source project" calls for a handoff, even with no mention of export.
  [/^(?:give (?:me|us)|share|show) (?:an? |the |this )?(?=(?:source|code)\b.{0,48}\b(?:component|widget)\b)/g, ' read '],
  [/\b(?:send|share) (?:an? |the |our |this )?(?=(?:source|project|editable)\b)/g, ' handoff '],
  [/\bgive (?:an? |the |our |my )?(?:client|colleague|developer|designer|team)\b(?=.{0,40}\b(?:source|project|editable)\b)/g, ' handoff '],
  [/^how (?:do|can|would) (?:i|we)\b/g, ' documentation '],
  [/\bgo live\b|\bput (?:it |the site )?live\b|\bput (?:it )?online\b/g, ' publish '],
  [/\b(?:alt|alternative) text\b/g, ' alt alternative wording '],
  [/\b(?:last|previously) (?:published|deployed)\b/g, ' publishing status '],
  [/\broll(?:ing)? back\b|\bgo back to\b/g, ' undo version '],
  [/\bhead code\b|\btracking code\b|\banalytics\b/g, ' site head code '],
  [/\bsocial (?:image|card|preview)\b|\bshar(?:e|ing) image\b/g, ' seo image '],
  [/\blink preview\b/g, ' seo social preview '],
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

/** Expand only what the caller says. An indexed keyword such as "smaller" can also describe a compressed image. */
function addIntentWords(surrounding: string[], intent: string) {
  // A request about the size, alignment or position of an element is a style edit,
  // even if the caller describes the problem instead of naming the property.
  if (
    /\b(?:centre|centred|centring|center(?:ed|ing)?|align|sticky|stick|bigger|larger|smaller|taller|narrower|shorter|too (?:big|small|large|tall|short|narrow))\b/i.test(
      intent
    ) &&
    !/\b(?:bytes?|files?|compress|wording|words|copy|rewrite|seo|title|sentence|paragraph|notes?)\b/i.test(intent)
  ) {
    surrounding.push('style', 'element');
  }
  // A page's address belongs to the page. Its canonical address and
  // the title in a search result can be set separately.
  if (
    /\bpage\b/i.test(intent) &&
    /\b(?:url|address|slug|path)\b/i.test(intent) &&
    /\b(?:change|edit|rename|set|update|move)\b/i.test(intent) &&
    !/\b(?:seo|canonical|preview|social|redirect|link|email|public|domain|site|website)\b/i.test(intent)
  )
    surrounding.push('route', 'settings');
  if (
    /^(?:list|show|get|give|read|enumerate|what|which)\b/i.test(intent) &&
    /\b(?:page (?:names|titles|routes|urls)|(?:names?|titles?|urls?|routes?) of (?:each|every|all|the)(?: my| our| the)? pages?)\b/i.test(
      intent
    ) &&
    !/\b(?:seo|browser|social|sharing|headings?)\b/i.test(intent)
  )
    surrounding.push('inventory', 'index');
  if (/\b(?:last|past|recent|since|today|yesterday)\b/i.test(intent) && /\b(?:changes?|changed|edits?|edited|updates?)\b/i.test(intent))
    surrounding.push('history', 'recent');
  if (
    /\b(?:copy|clone|duplicate)\b/i.test(intent) &&
    /\b(?:to|on|onto) (?:an? |the )?(?:another|other|different|second) page\b/i.test(intent)
  )
    surrounding.push('copy', 'another');
  if (/\b(?:add|insert|put|place)\b/i.test(intent) && /\b(?:above|below|under|beneath)\b/i.test(intent)) surrounding.push('section');
}

interface Indexed {
  entry: Entry;
  id: Set<string>;
  title: Set<string>;
  keywords: Set<string>;
  summary: Set<string>;
  literal: Set<string>;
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
      summary: terms(entry.summary),
      literal: new Set(rawWords([entry.id, entry.title, ...(entry.keywords ?? [])].join(' ')))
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
    // A replacement title or path can itself name a different operation. Prefer
    // the intent around it, retaining whole quoted searches and exact IDs.
    const intent = query
      .replace(/\bpages (?:still )?(?:contain|mention|say)\s+(?=["“'‘])/giu, 'pages mention text ')
      .replace(/\bcopy of\s+(?=\/)/giu, 'duplicate page ')
      .replace(/\bin (?:“[^”]+”|"[^"]+"),?\s+(?:rename|retitle)\s+(?=["“])/giu, 'retitle article ')
      .replace(/“[^”]*”|"[^"]*"|(?:^|\s)(?:'.*?'|‘.*?’)(?=$|[\s.,!?:;])|(?:^|\s)\/(?:[\p{L}\d_-]+\/)+/gu, ' ')
      .replace(/\s+/gu, ' ');
    // “Make this button red” styles an existing target. Quoted names and paths have already been removed.
    const color = /\b(?:make|change|turn|paint|set)\b.{0,80}\s(#[\da-f]{3,8}|[a-z]+)[.!?\s]*$/i.exec(intent)?.[1];
    const social = /\bshar(?:e|es|ing|ed)\b/iu.test(intent) && /\bpreview\b/iu.test(intent);
    const surrounding = rawWords(social ? intent + ' social seo' : intent);
    addIntentWords(surrounding, intent);
    if (color && (HEX_COLOR_RE.test(color) || isNamedColor(color))) surrounding.push('style', 'color');
    const literal = new Set(surrounding.length ? surrounding : rawWords(query));
    const words = new Set([...literal].flatMap(folded));
    if (!words.size) return exact ? [] : wanted.slice(start, end).map((i) => found(i.entry));
    // Prefer edits for requests to change something and reads for questions about the current site.
    const first = [...words][0];
    const changing = ['change', 'create', 'remove', 'move', 'duplicate', 'undo'].includes(first);
    // Mentioning two widths distinguishes a layout check from a request for
    // one value. Leave edits, rules and screenshots with their own tools.
    if (
      !changing &&
      !social &&
      /\b(?:fonts?|typography|line[- ]height|letter[- ]spacing|sizes?|gaps?|grid tracks?|computed|text colou?rs?)\b/i.test(intent) &&
      !/\b(?:rules?|screenshots?|wireframes?|why|override)\b/i.test(intent) &&
      /\b(?:phones?|mobile|tablets?|desktops?|\d{3,4}(?:px)?) (?:and|vs\.?|versus) (?:phones?|mobile|tablets?|desktops?|\d{3,4}(?:px)?)\b/i.test(
        intent
      )
    ) {
      words.add('compare');
      words.add('width');
    }
    // "Which projects can I open?" asks for a list. "Open a project"
    // still suggests the action. Give the noun priority over incidental
    // matches in commands or summaries.
    const listing =
      !changing && /^(?:list|enumerate|which|what|show|how many)\b/.test(exact) && !words.has('visual') && !words.has('compare');
    const inspecting =
      !changing &&
      (/^(?:is|are|what|when|where|which|who|why|how (?:many|much))\b/.test(exact) ||
        ['read', 'view', 'measure', 'check', 'search'].includes(first) ||
        (listing && ['show', 'list', 'enumerate'].includes(first)) ||
        literal.has('screenshot'));
    const nouns = listing ? [...literal].filter((w) => w.endsWith('s')).flatMap(folded) : [];
    const scored = wanted.map((i) => {
      if (i.entry.id.toLowerCase() === exact) return { entry: i.entry, score: Infinity };
      let score = 0;
      let hit = 0;
      for (const w of words) {
        const by = (i.id.has(w) ? 3 : 0) + (i.title.has(w) ? 3 : 0) + (i.keywords.has(w) ? 3 : 0) + (i.summary.has(w) ? 1 : 0);
        if (by) hit++;
        score += by * (this.weight.get(w) ?? 0);
      }
      // A specific word such as “product” or “screenshot” also counts in its own right.
      for (const w of literal) if (i.literal.has(w)) score += 2 * (this.weight.get(folded(w)[0]) ?? 0);
      // An entry holding every word asked comes before one holding a single word many times over.
      score *= 0.5 + hit / words.size;
      // Prefer a tool for the whole job. A direct request to move or replace an object can name the raw operation precisely.
      if (i.entry.kind === 'operation' && !(literal.has(first) && i.id.has(first) && (first === 'move' || first === 'replace')))
        score *= 0.65;
      if (nouns.length && i.id.has('list') && i.entry.effect === 'read' && nouns.some((w) => i.id.has(w) || i.title.has(w))) score *= 1.7;

      if (changing && i.entry.effect === 'read') score *= 0.6;
      if (inspecting && i.entry.effect !== 'read') score *= 0.6;
      // Naming an object alone is weak evidence that the author wants to remove it.
      if (i.id.has('remove') && !words.has('remove')) score *= 0.25;
      return { entry: i.entry, score };
    });
    return scored
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score || (a.entry.id < b.entry.id ? -1 : 1))
      .slice(start, end)
      .map((s) => found(s.entry));
  }
}
