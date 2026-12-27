/** Code workspace requests. A page of source is never the basis for
 * replacing an entire file. Patch the original in memory, then give its
 * on-disk hash to the same conditional write the editor uses. */
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { nativeText as t } from '../i18n';
import { MAX_RESULT_CHARS } from '@agent/result';
import { MAX_CODE_FILE_BYTES, type CodeFileRead } from '@shared/code-workspace';
import { diffSequence } from '@shared/editorial/diff';
import type { RequestContext } from './studio-requests';
import { confirmed } from './signals';

const file = z.string().min(1);
const version = z.string().min(1).describe('version from read_code_file, including for a partial read.');
const source = z.string().max(MAX_CODE_FILE_BYTES);
const readChannel = 'project:readCodeFile';
type Read = Extract<CodeFileRead, { ok: true }>;
type Write = RequestContext<typeof readChannel | 'project:saveCodeFile'>;
const refuse = (message: string) => ({ ok: false as const, message });
const stale = () => refuse('The file changed or this version belongs to a different file. Read it again. Nothing was saved.');
// Distinguish a version that permits slicing and patching from the hash
// for a whole-file save. Bind it to the path even for identical files.
const versionOf = (path: string, hash: string) =>
  createHash('sha256')
    .update(JSON.stringify([path, hash]))
    .digest('hex');

export const READ_CODE = z
  .object({
    file,
    version: version.optional(),
    offset: z.number().int().nonnegative().optional().describe('Start at nextOffset from the previous read and send its version.'),
    limit: z
      .number()
      .int()
      .min(2)
      .max(MAX_CODE_FILE_BYTES)
      .optional()
      .describe('Maximum UTF-16 characters. The reply can be shorter to fit.')
  })
  .strict();

export const SAVE_CODE = z
  .object({ file, text: source, hash: z.string().min(1).describe('hash from a complete read. For a slice use patch_code_file.') })
  .strict();
export const PATCH_CODE = z
  .object({
    file,
    version,
    changes: z
      .array(z.object({ find: source.min(1), replace: source }).strict())
      .min(1)
      .max(32)
      .describe('Literal, non-overlapping replacements. Each find must occur just once in the original. Use line breaks as read.')
  })
  .strict();
export const DELETE_CODE = z.object({ file, version }).strict();

/** The gateway limits serialized JSON, not source characters. Escape
 * sequences can cost six characters. Leave room for the receipt. */
function endOfPage(text: string, offset: number, limit: number) {
  const budget = MAX_RESULT_CHARS - 3000;
  let end = Math.min(text.length, offset + Math.min(limit, budget));
  while (JSON.stringify(text.slice(offset, end)).length > budget) end = offset + Math.floor((end - offset) * 0.8);
  if (end < text.length && isContinuation(text, end)) end--;
  return end;
}

const isContinuation = (text: string, i: number) => text.charCodeAt(i) >= 0xdc00 && text.charCodeAt(i) <= 0xdfff;

export async function readCode(
  c: RequestContext<typeof readChannel>,
  { file, version, offset = 0, limit = MAX_CODE_FILE_BYTES }: z.infer<typeof READ_CODE>
) {
  const r = await c.request(readChannel, c.opening, file);
  if (!r.ok) return r;
  const current = versionOf(r.path, r.hash);
  if (version !== undefined && version !== current) return stale();
  if (offset > r.text.length || isContinuation(r.text, offset))
    return refuse('Use a character boundary in the file. Continue at nextOffset from the last read.');
  const end = endOfPage(r.text, offset, limit);
  const complete = offset === 0 && end === r.text.length;
  return {
    ok: true,
    path: r.path,
    readOnly: r.readOnly,
    offset,
    length: r.text.length,
    version: current,
    complete,
    text: r.text.slice(offset, end),
    ...(end < r.text.length ? { nextOffset: end } : {}),
    ...(complete ? { hash: r.hash } : { next: 'Use patch_code_file with version for changes. Only a complete read returns a hash.' })
  };
}

/** Show the changed lines first, even if they were near the end of the file. */
function review(before: string, after: string) {
  const a = before.split('\n'),
    b = after.split('\n');
  const diff = diffSequence(a, b, 300);
  if (!diff) return t('agents.code.contents') + '\n' + after;
  return diff
    .flatMap(({ op, a: i, b: j }) => (op === 'same' ? [] : [op === 'del' ? `− ${i + 1}  ${a[i]}` : `+ ${j + 1}  ${b[j]}`]))
    .join('\n');
}

async function write(c: Write, r: Read, text: string) {
  if (r.readOnly) return refuse(r.readOnly);
  if (text === r.text) return { ok: true, changed: false, version: versionOf(r.path, r.hash) };
  if (Buffer.byteLength(text) > MAX_CODE_FILE_BYTES) return refuse('The edited file is larger than the code workspace can save.');
  const detail = t('agents.code.saveDetail') + '\n\n' + review(r.text, text);
  const no = await confirmed(
    c.answers,
    t('agents.code.save', { path: r.path }),
    t('agents.code.saveAction'),
    detail,
    JSON.stringify([r.hash, text])
  );
  if (no) return no;
  const saved = await c.request('project:saveCodeFile', c.opening, r.path, text, r.hash);
  return saved.ok ? { ok: true, changed: true, version: versionOf(r.path, saved.hash) } : saved;
}

export async function saveCode(c: Write, { file, hash, text }: z.infer<typeof SAVE_CODE>) {
  const r = await c.request(readChannel, c.opening, file);
  if (!r.ok) return r;
  if (endOfPage(r.text, 0, MAX_CODE_FILE_BYTES) < r.text.length)
    return refuse('This file only fits in slices. Use patch_code_file with version. Nothing was saved.');
  if (hash !== r.hash) return stale();
  return write(c, r, text);
}

export async function patchCode(c: Write, { file, version, changes }: z.infer<typeof PATCH_CODE>) {
  const r = await c.request(readChannel, c.opening, file);
  if (!r.ok) return r;
  if (version !== versionOf(r.path, r.hash)) return stale();
  const edits = [];
  for (const [i, { find, replace }] of changes.entries()) {
    const start = r.text.indexOf(find);
    if (start < 0 || r.text.indexOf(find, start + 1) !== -1)
      return refuse(`Change ${i + 1} must match exactly once. Include enough surrounding text to make it unique.`);
    edits.push({ start, end: start + find.length, replace });
  }
  let at = 0;
  const pieces = [];
  for (const { start, end, replace } of edits.sort((a, b) => a.start - b.start)) {
    if (start < at) return refuse('The replacements overlap. Combine them into one change.');
    pieces.push(r.text.slice(at, start), replace);
    at = end;
  }
  pieces.push(r.text.slice(at));
  return write(c, r, pieces.join(''));
}

export async function deleteCode(
  c: RequestContext<typeof readChannel | 'project:deleteCodeFile'>,
  { file, version }: z.infer<typeof DELETE_CODE>
) {
  const r = await c.request(readChannel, c.opening, file);
  if (!r.ok) return r;
  if (r.readOnly) return refuse(r.readOnly);
  if (version !== versionOf(r.path, r.hash)) return stale();
  const no = await confirmed(
    c.answers,
    t('agents.code.delete', { path: r.path }),
    t('agents.delete'),
    t('agents.code.deleteDetail') + '\n\n' + r.text,
    version
  );
  return no ?? (await c.request('project:deleteCodeFile', c.opening, r.path, r.hash));
}
