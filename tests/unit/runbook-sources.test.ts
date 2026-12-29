import { expect, it } from 'vitest';
import { inputSources } from '../../src/main/agent-gateway/preparation/sources';

function describeInputs(input: Record<string, string | { [key: string]: string } | { label: string }[]>, values: Record<string, unknown>) {
  return inputSources(
    {
      status: 'guide',
      goal: 'Update the courses',
      focus: { componentId: 'courses.list', equals: { field: 'heading', value: 'current' } },
      verify: 'Review the course names.',
      steps: [{ tool: 'studio_edit', operation: 'set_content', input }]
    },
    new Map([['target', { pageId: 'home', nodeId: 'summer' }]]),
    values
  );
}

it('escapes field paths, treats a supplied value as a unit and never echoes its contents', () => {
  const result = describeInputs(
    { target: '$target', props: { 'cost~/group': '$price' }, items: '$courses' },
    {
      current: 'Courses',
      node: 'summer',
      price: '$target',
      courses: [{ label: '$price' }]
    }
  );
  expect(result).toEqual({
    details: { sources: [{ inputs: { '/target': 'studio', '/props/cost~0~1group': '$price', '/items': '$courses' } }] },
    review: false
  });
});
it('reviews service text in nested rows even when it is identical to the supplied value', () => {
  const result = describeInputs({ items: [{ label: '$first' }, { label: 'Autumn' }] }, { first: 'Spring', second: 'Autumn' });
  expect(result).toEqual({
    details: {
      sources: [{ inputs: { '/items/0/label': '$first', '/items/1/label': 'service' }, review: ['/items/1/label'] }],
      unusedValues: ['second']
    },
    review: true
  });
});
