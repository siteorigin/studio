/**
 * An entry's text: the small tool that changes it a paragraph at a time, what a write would take away from it, and
 * whether what was saved is as long as the request asked for and the reply says.
 */
import { z } from 'zod';
import { normalizeRichText } from '@engine/values';
import { textLength } from '@shared/entry-fields';
import type { EditOperation } from '@shared/ops';
import { isImageBlock, richTextToPlain } from '@shared/richtext';
import type { EntryDoc, ProjectState, RichText } from '@shared/types';
import { blockEditValue, bodyValue, pictureIn, sortedJson } from './collection-tools';
import type { FieldIssue } from './macros';
import { applyFailure, toolError, type ToolOutcome } from './result';
import type { JsonSchema } from './strict-schema';
import type { ToolHost } from './tool-host';

const MAX_TEXT = 40_000;

export const EDIT_ENTRY_TEXT_ARGS = z
  .object({
    action: z
      .enum(['replace', 'add', 'remove', 'write'])
      .describe(
        'replace: one block. add: new paragraphs after a block, or at the end. remove: one block. write: the whole text, only when it is empty or all of it was asked to be rewritten.'
      ),
    block: z
      .number()
      .int()
      .min(0)
      .max(2000)
      .optional()
      .describe(
        'The block, by its number in blocks from read_collection_entry: 0 is the opening. Leave it out to add at the end, or to write.'
      ),
    text: z.string().max(MAX_TEXT).optional().describe('The new text as Markdown, a blank line between paragraphs. Leave it out to remove.')
  })
  .strict();
export type EditEntryTextArgs = z.infer<typeof EDIT_ENTRY_TEXT_ARGS>;

export const EDIT_ENTRY_TEXT_DESCRIPTION =
  'Change this entry’s article text. replace changes one block and keeps every other: block 0 is the opening paragraph. add puts new paragraphs after a block, or at the end; a picture is a paragraph of its own, ![alt](asset:<assetId>) with an assetId from search_assets. remove takes one block out. write sets the whole text, only when it is empty or the author asked to rewrite all of it. The result gives the saved word count.';
export const EDIT_ENTRY_TEXT_BRIEF =
  'Article text. replace: one block (0 is the opening), all others kept. add: paragraphs after a block or at the end, or a picture as ![alt](asset:<assetId>) from search_assets. remove: one block. write: the whole text, only when empty or all of it is to be rewritten. The result gives the saved word count.';
export const FIELDS_ONLY_ENTRY_BRIEF =
  'Change this entry’s details: title, excerpt, search title and description, featured image, categories, custom field values. Only the fields given change. For the article text use edit_entry_text.';

/** What the pinned entry's other tool gives up to edit_entry_text: the whole text, and one block of it. */
export function withoutEntryText(schema: JsonSchema): JsonSchema {
  const { body: _body, blockEdit: _block, ...properties } = (schema as { properties: Record<string, unknown> }).properties;
  return { ...schema, properties } as JsonSchema;
}

const entryAt = (state: ProjectState, collectionId: string, entryId: string): EntryDoc | undefined => {
  const c = Object.hasOwn(state.collections ?? {}, collectionId) ? state.collections[collectionId] : undefined;
  return c && Object.hasOwn(c.entries, entryId) ? c.entries[entryId] : undefined;
};
const bodyOf = (entry: EntryDoc | undefined): RichText => (Array.isArray(entry?.body) ? entry.body : []);
/** Words, with Chinese and Japanese characters counted one by one, as the writer shows them. */
const lengthOf = (body: RichText): number => {
  const { words, characters } = textLength(body);
  return words + characters;
};
const plain = (block: RichText[number]) => richTextToPlain([block]).replace(/\s+/gu, ' ').trim();
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).replace(/[\uD800-\uDBFF]$/u, '') + '…' : s);

/** New words with the old text's pictures, which are the author's: each about as far through the text as it was. */
function withPictures(made: RichText, body: RichText): RichText {
  const words = body.filter((b) => !isImageBlock(b)).length;
  const after = new Map<number, RichText>();
  let passed = 0;
  for (const b of body) {
    if (!isImageBlock(b)) passed++;
    else {
      const at = words ? Math.round((passed / words) * made.length) : made.length;
      after.set(at, [...(after.get(at) ?? []), b]);
    }
  }
  return [...(after.get(0) ?? []), ...made.flatMap((b, i) => [b, ...(after.get(i + 1) ?? [])])];
}

export async function runEditEntryText(args: EditEntryTextArgs, host: ToolHost, callId: string): Promise<ToolOutcome> {
  const pin = host.entryLimit?.() ?? null;
  const refuse = (message: string) => toolError('INVALID_ARGUMENT', `${message} Nothing was changed.`);
  if (!pin) return refuse('No entry is open. Use upsert_collection_entry with its entryId.');
  const state = host.state();
  const revision = host.revision();
  const entry = entryAt(state, pin.collectionId, pin.entryId);
  if (!entry) return refuse('The entry is no longer in its collection.');
  const body = bodyOf(entry);
  const { action, block } = args;
  if (action !== 'write' && !body.length && action !== 'add')
    return refuse('The entry has no text yet. Use action "write" with the whole text.');
  if ((action === 'replace' || action === 'remove') && block === undefined)
    return refuse(`Send block, the number of the one block to ${action}, from read_collection_entry.`);
  if (block !== undefined && action !== 'write' && block >= body.length && !(action === 'add' && !body.length))
    return refuse(`The text has ${body.length} block${body.length === 1 ? '' : 's'}, numbered 0 to ${body.length - 1}.`);
  // The number is one the model read. A block taken out or put in since moves those after it, so the block it saw under
  // that number has to be the one there now.
  const read = host.macros?.entryRead;
  const seen = read?.collectionId === pin.collectionId && read.entryId === pin.entryId && read.body === sortedJson(body) ? read : undefined;
  if (block !== undefined && action !== 'write' && host.macros && body.length && seen?.blocks[block] === undefined)
    return refuse(
      seen?.partial?.block === block
        ? `You have read only part of block ${block}. Read on with read_collection_entry and offset ${seen.partial.to}, then send this change.`
        : 'The block numbers are not the ones you last read. Read the entry again with read_collection_entry, then send this change in your next reply.'
    );
  if (action === 'replace' && isImageBlock(body[block!]))
    return refuse(`Block ${block} is a picture. Choose a block of text, or use pictureEdit in upsert_collection_entry.`);
  let made: RichText = [];
  if (action !== 'remove') {
    if (!args.text?.trim()) return refuse('Send text: the new words.');
    const picture = pictureIn(args.text) !== null;
    if (picture && action !== 'add')
      return refuse('This changes words alone. Leave picture lines out of text, or use action "add" for a new picture.');
    try {
      const issues: FieldIssue[] = [];
      const sent = picture ? bodyValue(args.text.trim().split(/\n[ \t]*\n/), [], state, issues) : args.text;
      if (issues.length) return refuse(`${issues[0].message.replace(/\.$/, '')}.`);
      made = normalizeRichText(sent, state, 'the text', undefined, { article: true, held: body });
    } catch (e) {
      return refuse((e as Error).message);
    }
    if (!made.length) return refuse('Send text: the new words.');
  }
  const at = action === 'add' ? (block === undefined ? body.length : Math.min(block + 1, body.length)) : (block ?? 0);
  const pictures = action === 'write' ? body.filter(isImageBlock).length : 0;
  let next = action === 'write' ? withPictures(made, body) : [...body.slice(0, at), ...made, ...body.slice(action === 'add' ? at : at + 1)];
  // One block for another as blockEdit stores it: a list inside a list stays as deep, and nothing beside it is joined to it.
  if (action === 'replace' && made.length === 1) {
    const issues: FieldIssue[] = [];
    const stored = blockEditValue({ block: block!, hash: '', revision, text: args.text! }, body, state, issues);
    if (!stored)
      return refuse('Stored there, this would join or change the block beside it. Send the same kind of block as the one it replaces.');
    next = stored;
  }
  const op = { type: 'entry.update', collectionId: pin.collectionId, entryId: pin.entryId, body: next } as EditOperation;
  const res = await host.apply([op], revision, `Edit the text of “${clip(entry.title, 60)}”`, callId, {
    collectionWrite: { kind: 'entry', collectionId: pin.collectionId, entryId: pin.entryId }
  });
  if (!res.ok) return applyFailure(res, res.error?.code === 'STALE_REVISION' ? 'Read the entry again first.' : undefined);
  // Read back from the project, never from what was sent.
  const saved = bodyOf(entryAt(host.state(), pin.collectionId, pin.entryId));
  // The numbers the model holds are good up to the change, and past it only when one block took another's place.
  if (host.macros) {
    delete host.macros.entryReadNew;
    if (!seen) delete host.macros.entryRead;
    else {
      const from = action === 'write' ? 0 : at;
      const inPlace = action === 'replace' && saved.length === body.length;
      // One the save joined to the block beside it (a list to a list) is no longer the one that was read.
      const blocks = (inPlace ? seen.blocks : seen.blocks.slice(0, from)).map((b, i) =>
        b !== undefined && b === sortedJson(saved[i] ?? null) ? b : undefined
      );
      if (inPlace) blocks[from] = sortedJson(saved[from]);
      host.macros.entryRead = { collectionId: pin.collectionId, entryId: pin.entryId, body: sortedJson(saved), blocks };
    }
  }
  return {
    ok: true,
    mutated: true,
    ops: [op],
    results: res.results,
    content: {
      ok: true,
      revision: res.revision,
      collectionId: pin.collectionId,
      entryId: pin.entryId,
      ...(action === 'replace' || action === 'remove' ? { replaced: clip(plain(body[block!]), 200) } : {}),
      savedWords: lengthOf(saved),
      savedBlocks: saved.length,
      ...(pictures
        ? {
            pictures,
            note: 'The pictures were kept, spread through the new text about where they were. Tell the author to check their places.'
          }
        : {}),
      ...(action === 'write' ? {} : { blocksKept: body.length - (action === 'add' ? 0 : 1) })
    }
  };
}

/** What a batch would take out of an entry's text. */
export interface TextLoss {
  collectionId: string;
  entryId: string;
  title: string;
  /** The blocks that go, in their own words; a picture by its alt text. */
  removed: string[];
  /** Whether anything new is written where they were: without it, taking them out is all the change does. */
  replaced: boolean;
  wordsBefore: number;
  wordsAfter: number;
  /** The text as it was, so a refusal is remembered for this text alone. */
  was: string;
}

/**
 * The entries a batch leaves with fewer blocks of text or pictures than they had. A block changed in place is no loss,
 * nor is a rewrite with as many blocks and at least half the words: that is what was asked for when a text is rewritten.
 */
export function entryTextLosses(before: ProjectState, operations: readonly EditOperation[]): TextLoss[] {
  const losses: TextLoss[] = [];
  for (const op of operations) {
    if (op.type !== 'entry.update' || op.body === undefined) continue;
    const entry = entryAt(before, op.collectionId, op.entryId);
    const was = bodyOf(entry);
    if (!entry || !was.length) continue;
    const stored = (v: unknown) => normalizeRichText(v, before, 'the text', undefined, { article: true, held: was });
    let now: RichText;
    try {
      now = stored(op.body);
    } catch {
      // What the engine refuses, it refuses in its own words.
      continue;
    }
    // Both as a write stores them, so a block kept in an older form is not taken for one changed. A text that would no
    // longer be accepted (a picture gone from Assets) can still be lost, and is compared as it stands.
    let had = was;
    try {
      had = stored(was);
    } catch {}
    const left = new Map<string, number>();
    for (const b of now) left.set(sortedJson(b), (left.get(sortedJson(b)) ?? 0) + 1);
    const gone = had.filter((b) => {
      const key = sortedJson(b);
      const n = left.get(key) ?? 0;
      if (n) left.set(key, n - 1);
      return !n;
    });
    const added = [...left.values()].reduce((n, x) => n + x, 0);
    const wordsBefore = lengthOf(was);
    const wordsAfter = lengthOf(now);
    // Several blocks swapped for as many short ones is the article gone all the same.
    const fragment = gone.length > 1 && isLargeLoss({ wordsBefore, wordsAfter });
    if (!fragment && gone.length <= added && now.filter(isImageBlock).length >= had.filter(isImageBlock).length) continue;
    losses.push({
      collectionId: op.collectionId,
      entryId: op.entryId,
      title: entry.title,
      removed: gone.map((b) => (isImageBlock(b) ? `Picture: ${b.alt || 'no alt text'}` : plain(b))).filter(Boolean),
      replaced: added > 0,
      wordsBefore,
      wordsAfter,
      was: sortedJson(was)
    });
  }
  return losses;
}

/** Whether a loss is large enough to check with any model: more than half the words of a text worth calling one. */
export const isLargeLoss = (l: Pick<TextLoss, 'wordsBefore' | 'wordsAfter'>) => l.wordsBefore >= 40 && l.wordsAfter < l.wordsBefore / 2;

/** What the author reads for it. */
export const LOSS_AUTHOR = 'This would have removed other parts of the text, so nothing was changed.';

/**
 * What a model hears the first time a write would drop blocks: what goes, and the tool of its own that changes one
 * paragraph (`textTool`: it was offered edit_entry_text). `asks`: the author is asked next, so it is not told to insist.
 */
export function lossRefusal(l: TextLoss, { textTool, asks }: { textTool: boolean; asks: boolean }): string {
  const narrow = textTool
    ? 'To change one paragraph, use edit_entry_text with action "replace" and its block number: the others stay.'
    : 'To change one paragraph, use upsert_collection_entry with blockEdit for it: the others stay.';
  const insist = asks ? '' : ' If the author asked for the text to be cut this much, send the same change again.';
  return `Nothing was changed. This would leave “${clip(l.title, 60)}” with ${l.wordsAfter} of its ${l.wordsBefore} words and take out ${l.removed.length} block${l.removed.length === 1 ? '' : 's'}, starting with “${clip(l.removed[0] ?? '', 80)}”. ${narrow}${insist}`;
}

/** The range of words a request asks a text to have. */
export interface WordRange {
  min: number;
  max: number;
}

const NUMBER = String.raw`(\d{1,3}(?:,\d{3})+|\d+)`;
const ASKED_WORDS = new RegExp(String.raw`(?:${NUMBER}\s*(?:-|–|—|to|and)\s*)?${NUMBER}[\s-]*words?\b`, 'gi');
/** What a length can be about besides the whole text. */
const OTHER_TEXT =
  /\b(?:excerpt|summary|description|title|headline|heading|caption|alt|bio|intro(?:duction)?|quote|sentence|opening|paragraph|section|conclusion|ending|closing|part|lead|answer|bullet|each|every)\b/i;
/** Asking for the text to be written, or to be made another length. */
const WRITES =
  /\b(?:write|draft|compose|create|make|keep|bring|get|expand|extend|lengthen|shorten|condense|trim|cut|reduce|rewrite|turn|need|want|aim|limit)\b/i;
const WHOLE_TEXT =
  /^\s*(?:[\p{L}'’-]+\s+){0,3}(?:essay|article|post|piece|story|guide|text|body|copy|draft|version|entry|review|report|profile)\b/iu;
const ABOUT = String.raw`(?:(?:about|around|roughly|approximately|approx\.?|nearly|almost|some|exactly|another|a further|an extra|up to|at least|at most|between)\s+)*`;
/** Words for how much changes, or how long it is now: never how long it is to end up. */
const NOT_A_TARGET = new RegExp(
  String.raw`\b(?:(?:add|adds|adding|cut|cutting|remove|trim|drop|lose|by|from|another|more|extra|first|last|is|are|was|has|have|only|currently|still|shows|counts?|says?)\s+${ABOUT}|(?:another|more|extra)\s+)$`,
  'i'
);
/** What stands right before a length that is asked for: nothing, the verb, or a word that leads into it. */
const LEADS_IN = new RegExp(
  String.raw`(?:^|\b(?:to|into|in|of|at|a|an|the|under|over|below|within|than|maximum|minimum|be|it|use|is|write|draft|need|want|text|body|article|essay|post|length)|\()\s*${ABOUT}$`,
  'i'
);
const CHANGES_LENGTH = /\b(?:cut|shorten|reduce|trim|condense|tighten|expand|extend|lengthen|grow|bring|take|get|go|turn)\b/i;
const amount = (s: string) => Number(s.replace(/,/g, ''));
const CEILING = /\b(?:at most|under|up to|below|fewer than|less than|maximum(?: of)?|no (?:more|longer) than|within)\s*$/i;
const FLOOR = /\b(?:at least|over|more than|minimum(?: of)?|no (?:less|fewer) than)\s*$/i;
/** "no more than" ends as "more than" does, and "no fewer than" as "fewer than". */
const limitBefore = (before: string): 'most' | 'least' | null =>
  CEILING.test(before) && !/\bno (?:fewer|less) than\s*$/i.test(before) ? 'most' : FLOOR.test(before) ? 'least' : null;
const limitAfter = (after: string): 'most' | 'least' | null =>
  /^\s*(?:or (?:less|fewer|under|below)|max(?:imum)?|at (?:the )?most|tops)\b/i.test(after)
    ? 'most'
    : /^\s*(?:or (?:more|over|above)|min(?:imum)?|at (?:the )?least)\b/i.test(after)
      ? 'least'
      : null;

/**
 * The length a request asks its whole text to have ("a 220–300-word essay", "make it about 250 words", "under 400
 * words"), or null. Null too for more than one length, for one about a part of the text or how much to add or cut, and
 * for one the text is only to mention ("our 500-word editing package"): held to the wrong figure, a run would cut or pad
 * an article that was right.
 */
export function requestedWords(request: string): WordRange | null {
  const found: WordRange[] = [];
  for (const m of request.matchAll(ASKED_WORDS)) {
    const before =
      request
        .slice(0, m.index)
        .split(/[.;:!?\n,]/)
        .at(-1) ?? '';
    const after = request.slice(m.index + m[0].length).split(/[.;:!?\n,]|\band\b/)[0] ?? '';
    if (OTHER_TEXT.test(before) || OTHER_TEXT.test(after.split(/\s+/).slice(0, 4).join(' '))) continue;
    // "from 500 to 100 words" names how long it is, then how long it is to be.
    // Asked of a text to be written, it is a range like any other.
    const from = !!m[1] && /\bfrom\s*$/i.test(before);
    const fromTo = from && CHANGES_LENGTH.test(before);
    if ((!from && NOT_A_TARGET.test(before)) || /^\s*(?:more|fewer|less|longer|shorter)\b/i.test(after)) continue;
    // "Shorten the opening paragraph, keep it under 40 words": the length is the part's named just before.
    const said = request.slice(0, m.index);
    const refersBack = /\b(?:it|that|this|them|these|those)\b/i.test(before);
    const lead = refersBack
      ? said
          .split(/(?<=[.!?\n])\s*/)
          .slice(-2)
          .join(' ')
      : (said.split(/[.!?\n]/).at(-1) ?? '');
    if (OTHER_TEXT.test(lead) && !WHOLE_TEXT.test(after) && !/\b(?:essay|article|whole|entire|post|piece|story|guide)\b/i.test(before))
      continue;
    // A few words that are only a length ("between 220 and 300 words please") are the author saying how long.
    // Said of the text to write ("a 300-word essay"), or as its length ("to 300 words"), by a request to write it.
    const asks =
      WRITES.test(before) || (/^\s*(?:\S+\s*)?$/.test(before) && (WRITES.test(request) || request.trim().split(/\s+/).length <= 8));
    const described = /-\s*words?$/i.test(m[0]) || /^\s+(?:essay|article|post|piece|story|guide)\b/i.test(after);
    if (!asks || !(described ? WHOLE_TEXT.test(after) : from || LEADS_IN.test(before))) continue;
    // "Turn this 500-word post into ...": how long it is already.
    if (described && /\b(?:this|that|the|my|our|your|existing|current|original)\s*$/i.test(before)) continue;
    const high = amount(m[2]);
    if (!high) continue;
    if (m[1] && !fromTo) {
      const low = amount(m[1]);
      if (low < high) found.push({ min: low * 0.9, max: high * 1.1 });
      continue;
    }
    const limit = limitBefore(before) ?? limitAfter(after);
    if (limit === 'most') found.push({ min: 0, max: high });
    else if (limit === 'least') found.push({ min: high, max: Infinity });
    else found.push({ min: high * 0.8, max: high * 1.2 });
  }
  return found.length === 1 ? found[0] : null;
}

/** The one entry whose text differs between two states, with the length it has now; null for none, or several. */
export function changedText(
  before: ProjectState,
  after: ProjectState
): { collectionId: string; entryId: string; title: string; words: number; was: number } | null {
  let found: ReturnType<typeof changedText> = null;
  for (const [collectionId, c] of Object.entries(after.collections ?? {})) {
    if (before.collections?.[collectionId] === c) continue;
    for (const entry of Object.values(c.entries)) {
      const old = entryAt(before, collectionId, entry.id);
      if (old === entry || sortedJson(bodyOf(old)) === sortedJson(bodyOf(entry))) continue;
      if (found) return null;
      found = { collectionId, entryId: entry.id, title: entry.title, words: lengthOf(bodyOf(entry)), was: lengthOf(bodyOf(old)) };
    }
  }
  return found;
}

/** “The body is one paragraph of …” */
const ALL_OF_IT =
  /^\s*(?:it(?:['’]s| is)\s+)?(?:now\s+)?(?:one|a single) paragraph\b|\b(?:body|article|essay|post|text|entry|piece|draft)\s+is\s+(?:now\s+)?(?:one|a single|an?)\s+paragraph\b/i;

/** What leads into the length the text is said to have now: "The article now has", "its final length is". */
const COUNT_NOW =
  /\b(?:(?:now|currently)\s+(?:has|is|at|runs(?:\s+to)?|contains|comes\s+to|totals|stands\s+at)|(?:has|is)\s+now|(?:saved|final|new)\s+(?:word\s+)?(?:count|length|total|text|version)\s+(?:is|has))\s+(?:(?:about|around|roughly|approximately|nearly|almost|exactly|under|over|at least|at most|up to|less than|more than)\s+)*$/i;

/**
 * A word count the reply gives that is none of the text's: its length now, before, or the difference. A figure the
 * request names is its target, which requestedWords holds the text to.
 */
export function wrongWordCount(reply: string, request: string, text: { words: number; was: number }): number | null {
  const asked = new Set([...request.matchAll(/\d[\d,]*/g)].map((m) => amount(m[0])));
  for (const m of reply.matchAll(new RegExp(String.raw`${NUMBER}[\s-]*words?\b`, 'gi'))) {
    const said = amount(m[1]);
    // The length of an excerpt or of one paragraph is no claim about the text, unless it is given as all there is.
    const before =
      reply
        .slice(0, m.index)
        .split(/[.;!?\n]/)
        .at(-1) ?? '';
    const after = reply
      .slice(m.index + m[0].length)
      .split(/\s+/)
      .slice(0, 3)
      .join(' ');
    if (OTHER_TEXT.test(after) || (OTHER_TEXT.test(before) && !ALL_OF_IT.test(before))) continue;
    const near = (n: number) => Math.abs(said - n) <= Math.max(5, n * 0.1);
    // "I rewrote the first 30 words" counts a stretch of it, and "under 100 words" is right when it is.
    if (/\b(?:first|last|next|opening|final)\s*$/i.test(before)) continue;
    const limit = limitBefore(before) ?? limitAfter(after);
    if (limit && (limit === 'most' ? text.words <= said : text.words >= said)) continue;
    // Said to be its length now, only its length now will do.
    if (said >= 20 && COUNT_NOW.test(before) && !/^\s*(?:more|fewer|less|longer|shorter)\b/i.test(after) && !near(text.words)) return said;
    if (said >= 20 && !asked.has(said) && ![text.words, text.was, Math.abs(text.words - text.was)].some(near)) return said;
  }
  return null;
}

/** How the saved text falls short of the length asked for, or null when it does not. */
export function wordsShort(range: WordRange, words: number): 'short' | 'long' | null {
  return words < Math.floor(range.min) ? 'short' : words > Math.ceil(range.max) ? 'long' : null;
}
