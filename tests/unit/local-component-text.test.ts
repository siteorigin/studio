import { describe, expect, it } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import { applyOperations } from '@pipeline/apply';
import { componentLineChoices, misplacedComponentText } from '@agent/local-component-text';

function fixture() {
  const made = applyOperations(createStarterState('blank', 'Auditions', false), [
    {
      type: 'component.upsert',
      name: 'Audition call',
      properties: { next: { type: 'string', label: 'Time', default: 'Read at noon' } },
      nodes: [
        { id: 'card', kind: 'element', tag: 'article', children: ['name', 'time'] },
        { id: 'name', kind: 'text', tag: 'h2', text: 'Chorus' },
        { id: 'time', kind: 'text', tag: 'p', text: { $prop: 'next' } }
      ]
    }
  ]);
  return made.state.components[made.results[0].definitionId as string];
}
describe('one exact change in a whole component', () => {
  const def = fixture();
  it('checks either order of a quoted replacement against each actual target', () => {
    const proposed = (nodeId: string) => ({
      type: 'node.setContent' as const,
      owner: { kind: 'component' as const, id: def.id },
      nodeId,
      field: 'text' as const,
      value: 'Trio'
    });
    const heading = proposed('name'),
      time = proposed('time');
    for (const request of ['For the choir replace “Chorus” with “Trio”.', 'Use “Trio” instead of “Chorus”.']) {
      expect(misplacedComponentText(def, request, [heading])).toBe(false);
      expect(misplacedComponentText(def, request, [time])).toBe(true);
      expect(misplacedComponentText(def, request, [heading, time])).toBe(true);
      expect(misplacedComponentText(def, request, [{ ...time, value: 'Unrelated' }])).toBe(false);
    }
    expect(misplacedComponentText(def, 'Keep the heading “Chorus” and set the next line to “Trio”.', [time])).toBe(false);
  });

  it.each([
    ['Replace "Chorus" with "Trio".', 'name', false],
    ['Use “Trio” instead of “Read at noon”.', 'time', true],
    ['Change the headline from “Chorus” to “Trio”.', 'name', false],
    ['Update the paragraph to “Trio”.', 'time', true],
    ['The heading should read “Trio”.', 'name', false],
    ['Could you please set the title to “Trio”?', 'name', false]
  ] as const)('matches a complete field for %s', (text, nodeId, bound) => {
    expect(componentLineChoices(def, text)?.choices).toEqual([expect.objectContaining({ nodeId, bound })]);
    expect(componentLineChoices(def, text)?.value).toBe('Trio');
  });
  it('preserves punctuation, case, unicode and instructions inside the supplied copy', () => {
    const value = 'L’art  du jeu — don’t move the header!';
    expect(componentLineChoices(def, 'Set the heading to “' + value + '”.')?.value).toBe(value);
    expect(componentLineChoices(def, 'Set the heading to “Fix the mobile contrast”.')?.value).toBe('Fix the mobile contrast');
  });
  it.each(['Replace "Read at" with "Arrive by".', 'Replace "chorus" with "Choir".', 'Replace the heading "Read at noon" with "Trio".'])(
    'does not search partial text or match against any other field for %s',
    (text) => {
      expect(componentLineChoices(def, text)?.notice).toContain('matching line');
    }
  );
  it.each([
    'Set the text to "Trio". Actually wait.',
    'If approved, set the text to "Trio".',
    'Set the text to "Trio" next week.',
    'Set the text to "Trio". Leave all the old wording unchanged.',
    'Should I set the text to "Trio"?',
    'She wrote "set the text to ‘Trio’".',
    'I said set the text to "Trio".',
    'Set the title to "Trio" only here.',
    'Replace "Chorus" with "Trio" and the time with "3 pm".',
    'Set the text to " Trio ".',
    'Set the heading to "Trio" and change its colour.',
    'Change the button to "Trio".',
    'Replace "Chorus" with "<em>Trio</em>".',
    'Set the heading to "One\nTwo".',
    'Set the heading to "A\u202eB".',
    'Set the heading to “ ”.',
    'Set the heading to "' + 'a'.repeat(161) + '".'
  ])('does not shortcut %s', (text) => expect(componentLineChoices(def, text)).toBeUndefined());

  it('offers every match in document order and carries the underlying default as a separate fact', () => {
    const plan = componentLineChoices(def, 'Set the text to "Trio".');
    expect(plan?.choices).toEqual([
      { nodeId: 'name', label: 'Heading 1, Chorus', previous: 'Chorus', bound: false },
      { nodeId: 'time', label: 'Paragraph 2, Read at noon', previous: 'Read at noon', bound: true }
    ]);
  });
  it.each(['label', 'accessibility'])('refuses to edit shared bindings also used by another %s', (usage) => {
    const copy = structuredClone(def);
    const nodes = copy.tree!.nodes;
    if (nodes.name.kind !== 'text' || nodes.card.kind !== 'element') throw new Error('wrong fixture');
    if (usage === 'label') nodes.name.text = { $prop: 'next' };
    else nodes.card.ariaLabel = { $prop: 'next' };
    expect(componentLineChoices(copy, 'Set the paragraph to "Trio".')?.notice).toContain('shared');
  });
  it.each(['rich', 'condition', 'disabled', 'action', 'date', 'binding', 'short'])('stays inside ordinary eligible text for %s', (kind) => {
    const copy = structuredClone(def);
    const nodes = copy.tree!.nodes;
    const prop = copy.properties.next;
    if (nodes.name.kind !== 'text' || nodes.card.kind !== 'element' || nodes.time.kind !== 'text' || prop.type !== 'string')
      throw new Error('wrong fixture');
    if (kind === 'rich') nodes.name.rich = true;
    if (kind === 'condition') nodes.name.when = { $prop: 'next' };
    if (kind === 'disabled') nodes.card.locked = true;
    if (kind === 'action') nodes.card.link = { type: 'url', target: 'https://example.com/' };
    if (kind === 'date') prop.format = 'date';
    if (kind === 'binding') nodes.time.text = { $item: 'line' };
    if (kind === 'short') prop.maxLength = 3;
    const result = componentLineChoices(copy, 'Set the paragraph to "Trio".');
    expect(result?.choices).toBeUndefined();
    if (kind === 'short') expect(result?.notice).toContain('longer');
  });
});
