/** How Studio Help's topics are grouped: by what a person is doing, not by article ID. */

/**
 * Studio's built-in guides grouped by what a person is doing, in the order they meet it. A group lists the guides it
 * names first, in that order, then every other guide whose ID starts with one of its prefixes, so a new article in
 * `documentation/` joins its group without a change here.
 */
export const GUIDE_CATEGORIES: ReadonlyArray<{
  id: 'start' | 'design' | 'components' | 'media' | 'content' | 'site' | 'seo' | 'ai' | 'deliver' | 'together' | 'importing' | 'code';
  articles: readonly string[];
  prefixes: readonly string[];
}> = [
  {
    id: 'start',
    articles: ['start.overview', 'start.install', 'start.first-site', 'editing.first-edits', 'start.workspace', 'start.projects'],
    prefixes: ['start.']
  },
  { id: 'design', articles: ['design.select', 'design.insert', 'editing.screen-sizes'], prefixes: ['design.', 'styles.'] },
  { id: 'components', articles: ['components.overview', 'components.create'], prefixes: ['components.'] },
  { id: 'media', articles: ['media.assets', 'editing.pictures'], prefixes: ['media.'] },
  { id: 'content', articles: ['editing.collections', 'content.writing'], prefixes: ['content.'] },
  {
    id: 'site',
    articles: ['editing.pages', 'editing.links', 'editing.contact-form', 'editing.shop', 'site.settings'],
    prefixes: ['site.']
  },
  { id: 'seo', articles: ['seo.overview'], prefixes: ['seo.', 'health.'] },
  { id: 'ai', articles: ['ai.setup', 'ai.chat', 'editing.offline-editor', 'editing.ai-agents', 'editing.page-folder'], prefixes: ['ai.'] },
  { id: 'deliver', articles: ['editing.publishing', 'publishing.choose-a-host'], prefixes: ['publishing.'] },
  { id: 'together', articles: ['history.versions', 'editing.sharing'], prefixes: ['history.', 'together.'] },
  { id: 'importing', articles: ['importing.wordpress'], prefixes: ['importing.'] },
  { id: 'code', articles: ['code.developer-mode', 'editing.code-and-sync'], prefixes: ['code.'] }
];

export type GuideCategory = (typeof GUIDE_CATEGORIES)[number]['id'];

const CATEGORY_OF = new Map(GUIDE_CATEGORIES.flatMap((cat) => cat.articles.map((id) => [id, cat.id] as const)));

/** The group a guide belongs to, or null when none takes it. */
export const guideCategory = (article: string): GuideCategory | null =>
  CATEGORY_OF.get(article) ?? GUIDE_CATEGORIES.find((cat) => cat.prefixes.some((prefix) => article.startsWith(prefix)))?.id ?? null;

/** `guides`, each a guide's sections in order, in their groups (empty ones left out), and those no group takes. */
export function groupGuides<T extends { article: string }>(guides: readonly T[][]) {
  const byId = new Map(guides.map((sections) => [sections[0].article, sections]));
  const groups: Array<{ id: GuideCategory; items: T[][] }> = [];
  for (const { id, articles } of GUIDE_CATEGORIES) {
    const named = articles.flatMap((article) => (byId.has(article) ? [byId.get(article)!] : []));
    const rest = guides.filter(([{ article }]) => guideCategory(article) === id && !articles.includes(article));
    if (named.length || rest.length) groups.push({ id, items: [...named, ...rest] });
  }
  return { groups, ungrouped: guides.filter(([{ article }]) => guideCategory(article) === null) };
}
