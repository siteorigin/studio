import { expect, it } from 'vitest';
import { draftText, sameFigures, searchOpening, sourceEvidence } from '@agent/copy-draft';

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
