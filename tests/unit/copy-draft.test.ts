import { expect, it } from 'vitest';
import { draftText, sameFigures, searchOpening, selectSentence, sourceEvidence, sourceSentences } from '@agent/copy-draft';

it('offers complete source sentences without clipping them or copying a nearby question', () => {
  const price = 'R650 per person covers the clay, tools and firing.';
  const sentence = '毎週土曜日、丸の内で季節の花を使って生け花を学びます。';
  const source = [
    'Class prices',
    'How much is a workshop?',
    price + ' Please arrive at 9 am.',
    'Where is the studio？',
    price,
    'A long sentence ' + 'x'.repeat(80) + '.',
    '<a href="#">Read the page</a>.',
    sentence,
    'A cut off line of text'
  ].join('\n');
  expect(sourceSentences(source, 60)).toEqual({ sentences: [price, 'Please arrive at 9 am.', sentence], shortened: false });
  expect(sourceSentences(source, 60, price)).toEqual({ sentences: ['Please arrive at 9 am.', sentence], shortened: false });
  expect(sourceSentences('A completely different sentence.', 12)).toEqual({ sentences: [], shortened: false });
  const cut = 'Prices from R119.';
  const crossing = 'x'.repeat(2999 - cut.length) + '\n' + cut + '95 per person.';
  expect(crossing.slice(0, 3000).endsWith(cut)).toBe(true);
  expect(sourceSentences(crossing, 60)).toEqual({ sentences: [], shortened: true });
});

it('keeps local phrase matches literal, ordered and within both the scan and prompt budgets', () => {
  const lines = Array.from({ length: 18 }, (_, i) => 'Look for sign [' + i + '] on the footpath.');
  const list = (s: string, word = 'SIGN [') => sourceSentences(s, 320, undefined, word);
  expect(list(lines.join('\n') + '\n' + lines[0])).toEqual({ sentences: lines, shortened: false });
  expect(list(lines.join('\n') + '\nLook for sign [20].')).toEqual({ sentences: lines, shortened: true });
  expect(list(lines.join('\n'), 'sign [0]')).toEqual({ sentences: [lines[0]], shortened: false });
  const long = lines.map((s) => 'x'.repeat(250) + ' ' + s);
  const limited = list(long.join('\n'));
  expect(limited.sentences).toEqual(long.slice(0, 10));
  expect(limited.shortened).toBe(true);
  expect(list('x'.repeat(60_000) + '\n' + lines[0])).toEqual({ sentences: [], shortened: true });
});

it('copies only the numbered sentence and accepts an explicit abstention', () => {
  const choices = ['The walk takes ten minutes.', 'The shop opens at 10 am.'];
  expect(selectSentence(choices, '{"pick":2}')).toBe(choices[1]);
  expect(selectSentence(choices, '{"pick":0}')).toBeNull();
  for (const reply of ['{"pick":-1}', '{"pick":3}', '{"pick":1.5}', '{"pick":"1"}', '{"pick":1,"text":"Wrong"}', '1', 'not JSON'])
    expect(selectSentence(choices, reply)).toBeUndefined();
});

it('only accepts one non-empty field and discards an echo of the formatting example', () => {
  expect(draftText('{"text":"  Tea at the wheel  "}')).toBe('Tea at the wheel');
  for (const reply of [
    '{"text":" "}',
    '{"text":"..."}',
    '{"text":"Workshops","target":"other"}',
    '[{"text":"Tea"}]',
    '{"text":"Tea"} {"text":"More tea"}',
    'Tea',
    '{"text":null}'
  ])
    expect(draftText(reply)).toBeUndefined();
});

it('distinguishes a rewrite that must keep prices from a summary that can omit one', () => {
  const shelf = 'Mugs from R260, bowls from R320, jugs from R560. Save 10% on the set.';
  expect(sameFigures(shelf, 'Mugs from R260.', false)).toBe(true);
  expect(sameFigures(shelf, 'Mugs from R260.', true)).toBe(false);
  expect(sameFigures(shelf, 'From R260, R320 and R560. Save 10%.', true)).toBe(true);
  for (const claim of ['R260–R560', 'R260 to R320', '$260', 'Save 10', 'Save 10.5%', '3 pots', 'R2600']) {
    expect(sameFigures(shelf, claim, false), claim).toBe(false);
  }
  expect(sameFigures('10:30 to 11:30', '10:30 to 11:30', true)).toBe(true);
  expect(sameFigures('10:30 to 11:30', '11:30 to 10:30', true)).toBe(false);
  expect(sameFigures('石器 ２個', '石器 ３個', true)).toBe(false);
});

it('selects complete opening sentences and bounds unbroken Unicode text', () => {
  const opening = 'The working shelf\n' + 'A bowl from the lower shelf. '.repeat(4).trimEnd();
  expect(searchOpening(opening + ' The Sunday move is another story.')).toBe(opening);
  expect(searchOpening('Le four est chaud.')).toBe('Le four est chaud.');
  const long = '火'.repeat(599) + '🪴'.repeat(300);
  expect(searchOpening(long)).toBe('火'.repeat(599));
});

it.each([
  ['Starts at 8 am', 'Starts at 8 pm'],
  ['Open until 7:30 p.m.', 'Open until 7:30'],
  ['Tickets cost € 55', 'Tickets cost £ 55'],
  ['Tickets cost R 800', 'Tickets cost USD 800'],
  ['Deposit of 2\u202f400 EUR', 'Deposit of 2\u202f400 USD'],
  ['Adults pay R 150, children pay R 75', 'Adults and children pay R 150 each, R 150 total'],
  ['Store at −10°C', 'Store at 10°C'],
  ['Bake at 220 °C', 'Bake at 220 °F'],
  ['Weighs 5 kg', 'Weighs 5 g'],
  ['Walk 7 km', 'Walk 7 miles'],
  ['Save 15 %', 'Save 15'],
  ['Bake for 25 minutes', 'Bake for 25 hours'],
  ['Starts at 8:30 am. Ends at 3:30 pm.', '8:30 am to 3:30 pm']
])('keeps the meaning of the figures in “%s”', (source, changed) => {
  expect(sameFigures(source, changed, false)).toBe(false);
  expect(sameFigures(source, changed, true)).toBe(false);
});

it('keeps ranges in rewrites, allows omissions in summaries and recognizes common presentation changes', () => {
  expect(sameFigures('R600–R800', 'R600 and R800', true)).toBe(false);
  expect(sameFigures('8 am – 10 am', '8 a.m. to 10 AM', true)).toBe(true);
  expect(sameFigures('R600–R800', 'From R 600', false)).toBe(true);
  expect(sameFigures('R 1\u00a0200 per class at 9 am', '9 am class for R1200', false)).toBe(true);
  expect(sameFigures('−10°C to –5 °C', '−10°C to –5 °C', true)).toBe(true);
  expect(sameFigures('Monday to Friday, 9:00 am–5:30 pm.', 'Weekdays 9:00am–5:30pm.', true)).toBe(true);
});

it('compares against the source itself and quotes an exact bounded passage near the suggested words', () => {
  const last = 'On Sunday we moved the serving pieces one level up.';
  const source = 'Some dishes came out of the draining rack. '.repeat(12) + last;
  expect(sourceEvidence(source, last)).toEqual({ verbatim: true });
  const evidence = sourceEvidence(source, 'The serving pieces went up a level on Thursday.');
  expect(evidence.sourceQuote).toContain(last);
  expect(evidence.sourceQuote!.length).toBeLessThanOrEqual(190);
  expect(source).toContain(evidence.sourceQuote);
  expect(evidence.sourceQuote).not.toContain('Thursday');
});
