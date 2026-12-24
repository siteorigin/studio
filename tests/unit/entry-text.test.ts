/**
 * An article's text in the assistant's hands: a change to one paragraph never takes the others with it, and what the
 * reply says of the text is what was saved. The cases are ones a tester met with the on-device model.
 */
import { describe, expect, it } from 'vitest';
import { applyOperations } from '@pipeline/apply';
import { createStarterState } from '@catalogue/starters';
import { changedText, entryTextLosses, isLargeLoss, requestedWords, wordsShort, wrongWordCount } from '@agent/entry-text';
import { richTextToPlain } from '@shared/richtext';
import { textChange } from '@shared/entry-changes';
import type { EditOperation } from '@shared/ops';
import type { ProjectState } from '@shared/types';
import { docChanges } from '../../src/main/project/turn-review';
import { deviceProject, deviceRun } from './helpers/device-run';

const OPENING =
  'The slot in the library wall stays open all night, and a woman stops there on her way home with three novels under her arm.';
const SECOND = 'The flap is heavier than it looks. It was made to swing shut behind the last book so that rain could not follow it in.';
const THIRD = 'Nobody signs for anything. In the morning a librarian empties the bin and the shelves fill up again.';
const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');

function blog(body: unknown = [OPENING, SECOND, THIRD], draft = true): ProjectState {
  return applyOperations(createStarterState('business', 'Small Things Atlas', false), [
    { type: 'collection.create', collectionId: 'posts' },
    { type: 'entry.create', collectionId: 'posts', entryId: 'en_book', title: 'The book return that never closes', draft, body }
  ] as EditOperation[]).state;
}
const post = { post: { collectionId: 'posts', entryId: 'en_book', title: 'The book return that never closes' } };
const read = { name: 'read_collection_entry', args: { collectionId: 'posts', entryId: 'en_book' } };
const edit = (args: object) => ({ name: 'edit_entry_text', args });
const bodyOf = (s: { state: ProjectState }) => s.state.collections.posts.entries.en_book.body;
const paragraphs = (s: { state: ProjectState }) => bodyOf(s).map((b) => richTextToPlain([b]));

describe('editing an article on this computer', () => {
  it('tightens the opening paragraph and keeps every other', async () => {
    const session = await deviceProject(blog());
    const run = await deviceRun(session, 'Tighten the opening paragraph of the post “The book return that never closes”', post, [
      [read],
      [edit({ action: 'replace', block: 0, text: 'The library slot stays open all night.' })],
      { say: 'I tightened the opening paragraph.' }
    ]);
    expect(run.result.status).toBe('completed');
    expect(paragraphs(session)).toEqual(['The library slot stays open all night.', SECOND, THIRD]);
    // The whole-text and block-locator arguments that led to the loss are not in its menu.
    const upsert = run.inputs[0].tools.find((t) => t.function.name === 'upsert_collection_entry')!;
    expect(Object.keys((upsert.function.parameters as { properties: object }).properties)).not.toEqual(expect.arrayContaining(['body']));
    expect(run.inputs[0].messages[0].content).toContain('edit_entry_text');
    await run.undo();
    expect(paragraphs(session)).toEqual([OPENING, SECOND, THIRD]);
  });

  it('sends back a fragment sent as the whole article, then takes the one-paragraph change', async () => {
    const session = await deviceProject(blog());
    const run = await deviceRun(session, 'Tighten the opening paragraph', post, [
      [read],
      [edit({ action: 'write', text: 'The library slot stays open all night.' })],
      [edit({ action: 'replace', block: 0, text: 'The library slot stays open all night.' })],
      { say: 'Done. The rest of the article is unchanged.' }
    ]);
    expect(run.questions).toEqual([]);
    expect(paragraphs(session)).toEqual(['The library slot stays open all night.', SECOND, THIRD]);
  });

  it('asks the author before paragraphs go, naming them, and keeps them unless told to', async () => {
    const session = await deviceProject(blog());
    const fragment = edit({ action: 'write', text: 'The library slot stays open all night.' });
    const run = await deviceRun(session, 'Tighten the opening paragraph', post, [[read], [fragment], [fragment], { say: 'Tightened.' }], {
      answer: (choices) => choices[0]
    });
    expect(run.questions).toHaveLength(1);
    expect(run.questions[0].detail).toContain('The flap is heavier than it looks');
    expect(run.questions[0].detail).toMatch(/would go from \d+ to 7 words/);
    expect(paragraphs(session)).toEqual([OPENING, SECOND, THIRD]);
    expect(run.result.status).toBe('no-changes');
  });

  it('writes an empty article and adds to it, and reads the count back from what was saved', async () => {
    const session = await deviceProject(blog([]));
    const run = await deviceRun(session, 'Write a 220–300-word essay in short paragraphs', post, [
      [read],
      [edit({ action: 'write', text: words(54) })],
      // The tester's run ended here, calling 54 words 257.
      { say: 'The body is one paragraph of 257 words.' },
      [edit({ action: 'add', text: `${words(90)}\n\n${words(100)}` })],
      { say: 'The essay has 244 words.' }
    ]);
    expect(run.result.status).toBe('completed');
    expect(bodyOf(session)).toHaveLength(3);
    expect(JSON.stringify(run.inputs[3].messages)).toContain('has 54 words, fewer than the request asks for');
  });

  it('never calls an essay finished that is still a fragment', async () => {
    const session = await deviceProject(blog([]));
    const claim = { say: 'The body is one paragraph of 257 words.' };
    const run = await deviceRun(session, 'Write a 220–300-word essay in short paragraphs', post, [
      [read],
      [edit({ action: 'write', text: words(54) })],
      claim,
      claim
    ]);
    expect(run.result.status).toBe('partial');
    expect(run.result.summary).toContain('has 54 words, fewer than you asked for');
    expect(run.result.summary).not.toContain('257');
  });

  it('shows no claim of success before the change it announces has run', async () => {
    const session = await deviceProject(blog());
    const run = await deviceRun(session, 'Tighten the opening paragraph', post, [
      [read],
      { say: 'I applied the change to the opening.', calls: [edit({ action: 'replace', block: 9, text: 'Short.' })] },
      { say: 'No paragraph has that number, so nothing was changed.' }
    ]);
    // Neither as it streams nor in the message each step sends.
    expect(JSON.stringify(run.events)).not.toContain('I applied the change');
    expect(paragraphs(session)).toEqual([OPENING, SECOND, THIRD]);
  });
});

describe('a block’s number', () => {
  it('is refused once an earlier change has moved the blocks, until the entry is read again', async () => {
    const session = await deviceProject(blog([OPENING, SECOND, THIRD, 'Four.', 'Five.']));
    const run = await deviceRun(
      session,
      'Remove the second paragraph and replace the fourth',
      post,
      [
        [read],
        [edit({ action: 'remove', block: 1 })],
        [edit({ action: 'replace', block: 3, text: 'New four.' })],
        [read],
        [edit({ action: 'replace', block: 2, text: 'New four.' })],
        { say: 'Removed one paragraph and replaced another.' }
      ],
      { answer: (choices) => choices.find((c) => !/keep|cancel|don/i.test(c)) ?? choices[0] }
    );
    expect(JSON.stringify(run.inputs[3].messages.at(-1))).toContain('Read the entry again');
    expect(paragraphs(session)).toEqual([OPENING, THIRD, 'New four.', 'Five.']);
  });

  it('keeps pictures near their places in a rewrite, and says so', async () => {
    const state = blog([]);
    const picture = (id: string) => ({ type: 'image', assetId: id, alt: id });
    for (const id of ['a_one', 'a_two'])
      state.assets.assets[id] = {
        id,
        name: id,
        file: `static/assets/${id}-1a2b3c4d.jpg`,
        mime: 'image/jpeg',
        bytes: 1,
        width: 10,
        height: 10,
        hash: id,
        kind: 'image',
        createdAt: '2026-01-01T00:00:00.000Z'
      };
    const start = applyOperations(state, [
      {
        type: 'entry.update',
        collectionId: 'posts',
        entryId: 'en_book',
        body: [OPENING, picture('a_one'), SECOND, THIRD, picture('a_two'), 'End.']
      }
    ] as unknown as EditOperation[]).state;
    const session = await deviceProject(start);
    const run = await deviceRun(session, 'Rewrite the whole article', post, [
      [read],
      [edit({ action: 'write', text: 'One.\n\nTwo.\n\nThree.\n\nFour.' })],
      { say: 'Rewrote the article.' }
    ]);
    expect(bodyOf(session).map((b) => ('assetId' in b ? b.assetId : richTextToPlain([b])))).toEqual([
      'One.',
      'a_one',
      'Two.',
      'Three.',
      'a_two',
      'Four.'
    ]);
    expect(JSON.stringify(run.inputs[2].messages.at(-1))).toContain('check their places');
  });
});

describe('what a write takes out of an article', () => {
  it('is still counted when a picture in the old text is gone from Assets', () => {
    const s = blog();
    bodyOf({ state: s }).push({ type: 'image', assetId: 'a_gone', alt: 'Gone' } as never);
    expect(
      entryTextLosses(s, [{ type: 'entry.update', collectionId: 'posts', entryId: 'en_book', body: ['Short.'] } as EditOperation])
    ).toHaveLength(1);
  });

  const update = (body: unknown): EditOperation[] => [
    { type: 'entry.update', collectionId: 'posts', entryId: 'en_book', body } as EditOperation
  ];
  it('is nothing for a paragraph changed in place, one added, or a rewrite as long', () => {
    const s = blog();
    for (const body of [
      ['New.', SECOND, THIRD],
      [OPENING, SECOND, THIRD, 'More.'],
      ['One.', 'Two.', 'Three.']
    ])
      expect(entryTextLosses(s, update(body))).toEqual([]);
  });
  it('names each paragraph that goes', () => {
    const [loss] = entryTextLosses(blog(), update(['Short.']));
    expect(loss).toMatchObject({ replaced: true, wordsAfter: 1 });
    expect(loss.removed).toHaveLength(3);
    expect(isLargeLoss(loss)).toBe(true);
    const [one] = entryTextLosses(blog(), update([OPENING, SECOND]));
    expect(one).toMatchObject({ replaced: false, removed: [THIRD] });
    expect(isLargeLoss(one)).toBe(false);
  });
});

describe('the length a request asks for', () => {
  it.each([
    ['Write a 220–300-word fictional essay', 220, 300],
    ['between 220 and 300 words please', 220, 300],
    ['Make it about 250 words', 250, 250],
    ['Write a 1,200-word guide', 1200, 1200],
    ['Write an essay about the flap, 220–300 words, in short paragraphs', 220, 300],
    ['Shorten the article to about 250 words', 250, 250]
  ])('%s', (request, low, high) => {
    const range = requestedWords(request)!;
    expect(wordsShort(range, low)).toBeNull();
    expect(wordsShort(range, high)).toBeNull();
    expect(wordsShort(range, Math.round(low / 3))).toBe('short');
    expect(wordsShort(range, high * 2)).toBe('long');
  });
  it('reads a limit as a limit', () => {
    expect(wordsShort(requestedWords('Keep it under 100 words')!, 20)).toBeNull();
    expect(wordsShort(requestedWords('Write at least 200 words')!, 900)).toBeNull();
    const most = requestedWords('Keep it to no more than 300 words')!;
    expect([wordsShort(most, 250), wordsShort(most, 320)]).toEqual([null, 'long']);
  });
  it.each([
    'Write a 30-word excerpt',
    'Shorten the opening paragraph to 40 words',
    'Add 50 words about the flap',
    'The body has only 54 words',
    'Write a 200-word essay and a 400-word guide',
    'Add about 50 words on the flap',
    'Cut it by about 100 words',
    'Shorten the conclusion to 50 words',
    'Write a closing section of 80 words',
    'Mention that we now offer a 500-word editing package',
    'Make the article say that our reports run to a 500-word limit',
    'Change the title'
  ])('is not named by: %s', (request) => expect(requestedWords(request)).toBeNull());
  it('spots a count that is none of the text’s', () => {
    const text = { words: 54, was: 0 };
    expect(wrongWordCount('One paragraph of 257 words.', 'Write an essay', text)).toBe(257);
    expect(wrongWordCount('It has 54 words.', 'Write an essay', text)).toBeNull();
    expect(wrongWordCount('The excerpt is 25 words.', 'Write an excerpt', text)).toBeNull();
    expect(wrongWordCount('I added a paragraph of 80 words.', 'Add a paragraph', text)).toBeNull();
    expect(wrongWordCount('Within your 220–300 words.', 'Write 220–300 words', text)).toBeNull();
    expect(wrongWordCount('I cut 203 words.', 'Cut it down', { words: 54, was: 257 })).toBeNull();
  });
});

describe('the record of an entry’s change', () => {
  it('says how much of the text changed, and each field by name', () => {
    const before = blog();
    const after = applyOperations(before, [
      { type: 'entry.update', collectionId: 'posts', entryId: 'en_book', excerpt: 'A slot in a wall.', body: ['Short.'] }
    ] as EditOperation[]).state;
    const entry = (s: ProjectState) => s.collections.posts.entries.en_book;
    expect(changedText(before, after)).toMatchObject({ entryId: 'en_book', words: 1 });
    const path = 'siteorigin/collections/posts/entries/en_book.json';
    const rows = docChanges({ path, before: entry(before), after: entry(after) }, after);
    expect(rows).toEqual([
      { owner: entry(after).title, property: 'Excerpt', change: 'added', after: 'A slot in a wall.' },
      { owner: entry(after).title, property: 'Text', change: 'changed', detail: expect.stringMatching(/^\d+ to 1 words, 3 parts to 1$/) }
    ]);
    expect(textChange(entry(before).body, entry(before).body)).toBeNull();
  });
});
