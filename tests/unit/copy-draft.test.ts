import { expect, it } from 'vitest';
import { draftText, sameFigures, searchOpening, selectSentence, sourceEvidence, sourceSentences, summaryPrompt } from '@agent/copy-draft';

it('offers complete source sentences without clipping them or copying a nearby question', () => {
  const price = 'R650 per person covers the clay, tools and firing.';
  const sentence = '毎週土曜日、丸の内で季節の花を使って生け花を学びます。';
  const longSentence = 'A long sentence ' + 'x'.repeat(80) + '.';
  const source = [
    'Class prices',
    'How much is a workshop?',
    price + ' Please arrive at 9 am.',
    'Where is the studio？',
    price,
    longSentence,
    '<a href="#">Read the page</a>.',
    sentence,
    'A cut off line of text'
  ].join('\n');
  expect(sourceSentences(source, 60)).toEqual({
    sentences: [price, 'Please arrive at 9 am.', sentence],
    shortened: false,
    overLimit: { count: 1, shortest: longSentence.length }
  });
  expect(sourceSentences(source, 60, price)).toEqual({
    sentences: ['Please arrive at 9 am.', sentence],
    shortened: false,
    overLimit: { count: 1, shortest: longSentence.length }
  });
  expect(sourceSentences('A completely different sentence.', 12)).toEqual({
    sentences: [],
    shortened: false,
    overLimit: { count: 1, shortest: 'A completely different sentence.'.length }
  });
  const cut = 'Prices from R119.';
  const crossing = 'x'.repeat(2999 - cut.length) + '\n' + cut + '95 per person.';
  expect(crossing.slice(0, 3000).endsWith(cut)).toBe(true);
  expect(sourceSentences(crossing, 60)).toEqual({ sentences: [], shortened: true });
});

it('keeps local phrase matches literal, ordered and within both the scan and prompt budgets', () => {
  const lines = Array.from({ length: 18 }, (_, i) => 'Look for sign [' + i + '] on the footpath.');
  const list = (s: string, word = 'SIGN [') => sourceSentences(s, 320, undefined, { contains: word });
  expect(list(lines.join('\n') + '\n' + lines[0])).toEqual({ sentences: lines, shortened: false });
  expect(list(lines.join('\n') + '\nLook for sign [20].')).toEqual({ sentences: lines, shortened: true });
  expect(list(lines.join('\n'), 'sign [0]')).toEqual({ sentences: [lines[0]], shortened: false });
  const long = lines.map((s) => 'x'.repeat(250) + ' ' + s);
  const limited = list(long.join('\n'));
  expect(limited.sentences).toEqual(long.slice(0, 10));
  expect(limited.shortened).toBe(true);
  expect(list('x'.repeat(60_000) + '\n' + lines[0])).toEqual({ sentences: [], shortened: true });
});

it('sets a character budget and gives a fact-based pattern even for a compact search snippet', () => {
  const { system, prompt } = summaryPrompt('search_descriptions', 'Atelier de reliure du quartier.', 'fr', undefined, 72);
  expect(system).toMatch(/example/i);
  expect(system).not.toContain('Station Road');
  expect(prompt).toContain('72 characters');
  expect(prompt).toContain('fr');
  expect(prompt).toContain('Atelier de reliure');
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
    '{"text":"We [service] for [audience] in [place]."}',
    '{"text":"Pottery for [audience]."}',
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

it.each([
  ['The meeting point is St. Mary’s Church.', 'meeting point'],
  ['We are at No. 35 Beach Street.', 'beach'],
  ['We open at 9 a.m. Monday to Friday.', 'we open'],
  ['Tickets cost approx. £12.', 'tickets'],
  ['We open every day except Dec. 25 and Jan. 1.', 'except'],
  ['Dr. Naidoo sees patients on Tuesdays.', 'Naidoo'],
  ['Visites avec Mme. Garnier le soir.', 'visites'],
  ['Fragen Sie Prof. Weber nach der Route.', 'route'],
  ['La consulta del Sr. Martínez empieza a las ocho.', 'Martínez']
])('keeps the complete sentence for “%s”', (line, contains) => {
  const tail = 'Bookings close at noon.';
  const source = line + ' ' + tail;
  expect(sourceSentences(source, 220)).toEqual({ sentences: [line, tail], shortened: false });
  expect(sourceSentences(source, 220, undefined, { contains }).sentences).toEqual([line]);
  expect(sourceSentences(source, line.length - 1, undefined, { contains }).sentences).toEqual([]);
  expect(sourceEvidence(source, line)).toEqual({ verbatim: true });
});

it('does not join a new paragraph to an abbreviation or merge unrelated sentences that follow the clock', () => {
  expect(sourceSentences('Arrive by 9 a.m. Tickets cost £12.', 100).sentences).toEqual(['Arrive by 9 a.m.', 'Tickets cost £12.']);
  expect(sourceSentences('Ask for Dr.\nBookings close at noon.', 100).sentences).toEqual(['Bookings close at noon.']);
});
it('keeps a price or date whole at the end of an opening, including next to a different script', () => {
  for (const end of ['R1250 per group', '£1,250.25 per class', '12:30 on Tuesdays', '12 500 EUR in total']) {
    const prefix = 'ก'.repeat(598);
    expect(searchOpening(prefix + end)).toBe(prefix);
  }
});
it('quotes the actual condition when a writer copies a misleading fragment', () => {
  const source = 'Children under 8 are welcome only on Tuesdays and only with a parent.';
  const text = 'Children under 8 are welcome';
  expect(sourceEvidence(source, text)).toEqual({ sourceQuote: source });
  expect(sourceEvidence(source, source)).toEqual({ verbatim: true });
});

it.each([
  ['A 30 day guarantee', 'A 30 week guarantee'],
  ['A 30-day guarantee', 'A 30-minute guarantee'],
  ['The salary is £45k', 'The salary is £45'],
  ['We raised £3 million', 'We raised £3 billion'],
  ['Opens 12 June', 'Opens 12 July'],
  ['Arrive on June 12', 'Arrive on July 12'],
  ['Children under 12 go free', 'Children over 12 go free'],
  ['£75 per day', '£75 per week'],
  ['£75 per person', '£75 per couple'],
  ['Not suitable for children under 8', 'Suitable for children under 8'],
  ['You can’t take a bike', 'You can take a bike'],
  ['No pets on board', 'Pets on board'],
  ['Walk 3 kilometres', 'Walk 3 metres'],
  ['Add 2 litres', 'Add 2 millilitres'],
  ['Add 2 liters', 'Add 2 milliliters'],
  ['6 feet high', '6 inches high'],
  ['Add 1½ cups', 'Add 1 cup'],
  ['½ price on Fridays', '¼ price on Fridays'],
  ['100 MB', '100 GB'],
  ['60 W lamp', '60 kW lamp'],
  ['Room 4b', 'Room 4c'],
  ['Pair of 12V lamps', 'Pair of 12 lamps'],
  ['2 × 4 m', '2 and 4 m'],
  ['A mass of 1,250 kg', 'A mass of 1250 kg'],
  ['Starts at £1,25', 'Starts at £125'],
  ['TRY 450 per person', 'USD 450 per person']
])('retains units, dates, signs and qualifications from “%s” in a rewrite', (source, changed) => {
  expect(sameFigures(source, changed, true)).toBe(false);
});

it.each([
  ['Open from 9 am until 5 pm', 'Open 9 am to 5 pm'],
  ['Between R600 and R800', 'R600–R800'],
  ['Opens 12 June', 'Opens 12 Jun.'],
  ['TRY 3 FREE CLASSES', 'Try 3 free classes'],
  ['ALL 12 ROOMS', 'All 12 rooms'],
  ['TOP 10 TIPS', 'Top 10 tips'],
  ['The full fee is £1,200.', 'The full fee is £1200.'],
  ['Rate R1,200.50', 'Rate R1 200.50'],
  ['Weekly pottery classes – 12 places', 'Weekly pottery classes, 12 places'],
  ['9:00 am', '9 am'],
  ['7.30pm', '7:30pm'],
  ['A 30-minute class', 'A 30 minute class'],
  ['A 90 min class', 'A 90 minute class'],
  ['5 kg bag', '5-kilogram bag'],
  ['Walk 3 kilometres', 'Walk 3 kilometers'],
  ['Walk 250 metres', 'Walk 250 m'],
  ['15 percent off', '15% off'],
  ['You cannot bring pets', "You can't bring pets"]
])('accepts equivalent formatting of “%s”', (source, edited) => {
  expect(sameFigures(source, edited, true)).toBe(true);
});

it('does not turn a condition into a positive claim in a summary, or require an unrelated negative sentence', () => {
  const source = 'Visitors can walk the trail. It is not suitable for children under 8.';
  expect(sameFigures(source, 'Visitors can walk the trail.', false)).toBe(true);
  expect(sameFigures(source, 'It is suitable for children under 8.', false)).toBe(false);
  expect(sameFigures(source, 'It is not suitable for children under 8.', false)).toBe(true);
  expect(sameFigures('A room is £75 per night.', 'A room is £75 per week.', false)).toBe(false);
});

it('samples the article in order and reports that it left out eligible sentences', () => {
  const body = Array.from(
    { length: 15 },
    (_, i) => 'Record ' + i + ' in the visitors’ book mentions ' + 'clay '.repeat(52) + 'and a kiln.'
  );
  const lines = ['What does it cost?', body[0], ...body, 'A statement too long to quote here ' + 'x'.repeat(300) + '.'];
  expect(sourceSentences(lines.join('\n'), 320, undefined, { acrossArticle: true })).toEqual({
    sentences: body.filter((_, i) => i % 2 === 0),
    shortened: true,
    overLimit: { count: 1, shortest: lines.at(-1)!.length }
  });
  expect(sourceSentences(body.slice(0, 8).join('\n'), 320, body[0], { acrossArticle: true })).toEqual({
    sentences: body.slice(1, 8),
    shortened: false
  });
  const cut = 'It costs £10.';
  const crossing = 'x'.repeat(59_999 - cut.length) + '\n' + cut + '95 a day.';
  expect(sourceSentences(crossing, 220, undefined, { acrossArticle: true })).toEqual({ sentences: [], shortened: true });
});

it('keeps rare headline terms in the sample, in reading order, without crowding out the opening or ending', () => {
  const lines = Array.from({ length: 50 }, (_, i) => 'The winter register includes the item marked ' + i + '.');
  lines[1] = 'The CAFE\u0301 stays open on New Year’s Eve.';
  lines[2] = 'The last running of the Umgeni tram leaves at five.';
  lines[3] = 'A tram always has the right of way.';
  const from = (title?: string) => sourceSentences(lines.join('\n'), 220, undefined, { acrossArticle: true, title }).sentences;
  const chosen = from('Winter café hours and Umgeni tram');
  expect(chosen).toHaveLength(8);
  expect(chosen.slice(0, 3)).toEqual([lines[0], lines[1], lines[2]]);
  expect(chosen).toContain(lines[35]);
  expect(chosen.at(-1)).toBe(lines.at(-1));
  expect(chosen).toEqual(lines.filter((line) => chosen.includes(line)));
  expect(from('The winter register')).toEqual(from());
  expect(from('Umgeni tram')).toEqual(from('Umgeni Umgeni tram tram'));
  expect(from('A different subject')).toEqual(from());
});

it('never reintroduces the previous excerpt, an incomplete sentence or a filtered phrase on a title match', () => {
  const lines = Array.from({ length: 22 }, (_, i) => 'Installers returned to finish room ' + i + '.');
  const old = 'The wharf is open to visitors after lunch.';
  const source = [old, 'When will the wharf close?', 'The wharf reopens', ...lines].join('\n');
  const sample = sourceSentences(source, 220, old, { acrossArticle: true, title: 'Wharf' });
  expect(sample.sentences.every((line) => lines.includes(line))).toBe(true);
  expect(sourceSentences(source, 220, old, { contains: 'Wharf', title: 'Installers' }).sentences).toEqual([]);
  expect(sourceSentences(source, 220, old, { title: 'Wharf' })).toEqual(sourceSentences(source, 220, old));
});
