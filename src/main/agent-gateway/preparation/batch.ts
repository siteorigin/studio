/** Copy planning uses the editor's own eligible fields. The service supplies a
 * generic request. Only the caller can supply answers, on this revision. */
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import type { Reply } from '../gateway';

const request = z.strictObject({ request: z.record(z.string(), z.json()), sources: z.boolean().optional() });
const change = z.object({
  operation: z.enum(['set_text', 'entry.update', 'page.update']),
  input: z.record(z.string(), z.json()),
  fromCopy: z.string().length(17)
});
const result = z.object({
  projectId: z.string(),
  revision: z.number(),
  task: z.string(),
  items: z.array(z.looseObject({ item: z.string() })),
  skipped: z.array(z.unknown()),
  omitted: z.array(z.string()).optional(),
  maxCharacters: z.number(),
  nextOffset: z.number().optional(),
  changes: z.array(change).optional()
});

export async function prepareBatch(
  context: { projectId: string; revision: number; values: Record<string, unknown>; goal: string; verify: string },
  input: Record<string, unknown>,
  draft: Record<string, unknown> | undefined,
  inspect: (input: Record<string, unknown>) => Promise<Reply>
) {
  const { values, projectId, revision, goal, verify } = context;
  const refuse = (message: string) => ({ reply: { body: { status: 'unavailable', message } } });
  const check = request.safeParse(input);
  if (!check.success || (draft && !isDeepStrictEqual(draft, check.data.request))) return refuse('Check the batch with inspect_copy_batch.');
  // A generic guide can ask for a selector. It cannot discard the caller's
  // subset, reorder its members, or substitute a whole collection.
  const selectors = { pages: 'pages', entries: 'entries', collection: 'collectionId', collectionId: 'collectionId' };
  for (const [field, key] of Object.entries(selectors)) {
    if (Object.hasOwn(values, field) && !isDeepStrictEqual(values[field], check.data.request[key]))
      return refuse('Check the requested scope. Use the same pages, entries or collection for this batch.');
  }
  const { offset, replacements, contains, onlyMatch, instruction, includeChoices, acrossArticle } = values;
  if (
    'acrossArticle' in check.data.request ||
    (acrossArticle !== undefined &&
      (acrossArticle !== true ||
        check.data.request.task !== 'excerpts' ||
        check.data.request.verbatim !== true ||
        contains !== undefined ||
        onlyMatch !== undefined))
  )
    return refuse(
      'Only the caller can sample verbatim excerpts with prepare.values.acrossArticle set to true. Omit contains and onlyMatch.'
    );
  if ('includeChoices' in check.data.request || (includeChoices !== undefined && typeof includeChoices !== 'boolean'))
    return refuse('Only the caller may request skipped sentences with prepare.values.includeChoices set to true.');
  if (includeChoices && (!check.data.request.verbatim || onlyMatch))
    return refuse('Use includeChoices with a verbatim model draft. Omit onlyMatch.');
  // A general quotation needs no subject test. With a fact to find, the
  // device checks it a second time. Only the caller can choose that fact.
  const criterion = draft?.verbatim === true ? instruction : undefined;
  if (criterion !== undefined && (typeof criterion !== 'string' || !criterion.trim() || criterion.trim().length > 500))
    return refuse('Describe the fact to look for in one to 500 characters, or omit instruction for a general quote.');
  if (check.data.request.verbatim === true && 'instruction' in check.data.request && check.data.request.instruction !== criterion)
    return refuse('Supply the fact to look for locally in prepare.values.instruction.');
  if (
    'contains' in check.data.request ||
    'onlyMatch' in check.data.request ||
    (contains !== undefined && (typeof contains !== 'string' || check.data.request.verbatim !== true))
  )
    return refuse('Only the caller may narrow a verbatim request with prepare.values.contains.');
  if (
    onlyMatch !== undefined &&
    (onlyMatch !== true || typeof contains !== 'string' || draft || replacements !== undefined || instruction !== undefined)
  )
    return refuse('Use onlyMatch with a literal phrase in contains. Omit replacements and instruction.');
  if (offset !== undefined && (typeof offset !== 'number' || !Number.isSafeInteger(offset) || offset < 0))
    return refuse('Supply an offset from the previous batch.');
  if (draft && replacements !== undefined) return refuse('Set local to false to use your own answers.');
  const target = {
    ...check.data.request,
    ...(acrossArticle ? { acrossArticle: true } : {}),
    ...(draft && includeChoices ? { includeChoices: true } : {}),
    ...(criterion === undefined ? {} : { instruction: criterion }),
    ...(offset === undefined ? {} : { offset }),
    ...(contains === undefined ? {} : { contains }),
    ...(onlyMatch ? { onlyMatch } : {})
  };
  const answer = await inspect({
    request: target,
    sources: !draft && !onlyMatch && replacements === undefined,
    ...(replacements === undefined ? {} : { replacements })
  });
  if (answer.isError) return { reply: answer };
  const parsed = result.safeParse(answer.body);
  if (!parsed.success || parsed.data.projectId !== projectId || parsed.data.revision !== revision)
    return refuse('Check the project and revision, then inspect a smaller batch.');
  const { changes, items, skipped, omitted, nextOffset, maxCharacters } = parsed.data;
  const shortened = items.filter((item) => item.shortenedSource === true).map((item) => item.item);
  const summary = {
    eligible: items.length,
    ...(acrossArticle ? { acrossArticle: true } : {}),
    skipped,
    ...(shortened.length ? { shortenedItems: shortened } : {}),
    ...(omitted?.length ? { omitted } : {}),
    ...(nextOffset !== undefined ? { nextOffset } : {}),
    maxCharacters
  };
  if (!items.length || changes?.length === 0)
    return { reply: { body: { status: 'unchanged', saved: false, projectId, revision, goal, verify, batch: summary } } };
  if (draft || onlyMatch) return { draft: target, summary };
  if (changes) return { changes, summary };
  const next = items.some((item) => item.sentences !== undefined)
    ? 'In prepare.values.replacements give one {item, sentence} per eligible item. Sentence numbers start at 1.'
    : 'In prepare.values.replacements give one {item, text} per eligible item.';
  return {
    reply: {
      body: {
        status: 'needs_input',
        projectId,
        revision,
        goal,
        fields: ['replacements'],
        batch: { ...summary, items },
        next: next + ' Copy each item ID exactly. Use {item, skip:true} to leave one unchanged.',
        verify
      }
    }
  };
}
