/** Inspect clean CSS on the same snapshot as inspect_styles, without generating the entire website or reading disk. */
import { z } from 'zod';
import { sourceHash } from '@engine/apply-helpers';
import { generateRouteCss, libraryFiles, routeCssFile, splitsRouteCss, STYLES_DIR, type RouteStyleOwner } from '@generator/index';
import { websiteState } from '@generator/primitives';
import { inGenerationRun } from '@generator/structured-data';
import { previewPage } from '@shared/inspect-target';
import type { ProjectState } from '@shared/types';

const range = {
  offset: z.number().int().nonnegative().default(0).describe('Start at nextOffset from the last reply.'),
  hash: z.string().min(1).optional().describe('Give the returned hash to require the same stylesheet.'),
  find: z.string().min(1).max(300).optional().describe('Find a literal, case-sensitive selector, value or rule from offset.')
};
const schema = z.discriminatedUnion('sheet', [
  z.object({ sheet: z.enum(['tokens', 'theme', 'components', 'site', 'global']), ...range }).strict(),
  z
    .object({
      sheet: z.literal('route'),
      pageId: z.string().min(1).describe('A page ID, entry ID or public route including an archive.'),
      ...range
    })
    .strict()
]);

// A large sheet can exceed the tool result budget. Keep CSS intact across adjacent slices.
function excerpt(path: string, source: string, splitByRoute: boolean, input: z.infer<typeof schema>) {
  const total = source.length;
  const hash = sourceHash(source);
  if (input.hash && input.hash !== hash) return 'The stylesheet changed. Read it again from the start.';
  if (input.offset > total) return 'The offset is beyond this stylesheet. Read it again from the start.';
  const details = { path, exists: true, total, hash, splitByRoute };
  const match = input.find ? source.indexOf(input.find, input.offset) : undefined;
  if (match === -1) return { ...details, found: false };
  const boundary = (at: number) => ((source.codePointAt(at - 1) ?? 0) > 0xffff ? at - 1 : at);
  const offset = boundary(match === undefined ? input.offset : Math.max(0, match - 300));
  const end = boundary(Math.min(total, offset + (input.find ? 1200 : 8000)));
  const css = source.slice(offset, end);
  if (match !== undefined && input.find) {
    const next = source.indexOf(input.find, match + input.find.length);
    return { ...details, offset, css, found: true, match, ...(next < 0 ? {} : { nextOffset: next }) };
  }
  return { ...details, offset, css, ...(end === total ? {} : { nextOffset: end }) };
}

function read(state: ProjectState, input: z.infer<typeof schema>) {
  const site = websiteState(state);
  const splitByRoute = splitsRouteCss(site);
  if (input.sheet !== 'route') {
    const path = `${STYLES_DIR}/${input.sheet}.css`;
    const make = libraryFiles(site, {}, (_key, generate) => generate(site)).get(path);
    const css = make?.();
    return css == null ? 'The generator has no such stylesheet.' : excerpt(path, css, splitByRoute, input);
  }
  const page = previewPage(site, input.pageId);
  if (!page) return 'Unknown page, entry or archive. Use a page ID, an entry ID or a public route.';
  const owner: RouteStyleOwner =
    page.kind === 'page' ? { kind: 'page', id: page.id } : { kind: page.kind === 'entry' ? 'template' : 'archive', id: page.collectionId };
  const css = splitByRoute && generateRouteCss(site, owner);
  if (!css) {
    if (input.hash) return 'There is no longer a separate stylesheet for this route.';
    const reason = splitByRoute
      ? 'This layout has no rules of its own. Check site.css and components.css.'
      : 'With custom CSS the site keeps all route rules in site.css.';
    return { exists: false, splitByRoute, reason };
  }
  return excerpt(routeCssFile(owner), css, splitByRoute, input);
}

export const generatedCss = {
  id: 'read_generated_css',
  title: 'Read a generated stylesheet',
  summary: 'Read or search the CSS generated from a saved project or proposal. Use inspect_styles to trace a value on one element.',
  detail:
    'Choose tokens, theme defaults, components, site rules, global custom CSS or one route. Route rules can be part of site.css. ' +
    'Continue with nextOffset and hash. With find, nextOffset points to the next match. Without it the pieces join to form the file.',
  area: 'code',
  code: true,
  keywords: ['stylesheet', 'generated', 'css', 'selector', 'rules'],
  related: ['inspect_styles', 'read_generated_code'],
  schema,
  read: (state: ProjectState, input: z.infer<typeof schema>) => inGenerationRun(() => read(state, input))
} as const;
