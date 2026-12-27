import { describe, expect, it } from 'vitest';
import { createStarterState } from '@catalogue/starters';
import { applyOperations } from '@pipeline/apply';
import type { StyleProps } from '@shared/types';
import { EVAL_CASES } from '../../scripts/eval/cases';

const task = EVAL_CASES.find((c) => c.id === 'mobile-spacing-override')!;
const before = createStarterState('business', 'Harbour Lane Studio', false);
const home = before.pages[before.site.homePageId];
const nodeId = home.rootIds[2];
const owner = { kind: 'page' as const, id: home.id };

function result(phone: StyleProps, other?: 'tablet' | 'wide') {
  const after = applyOperations(before, [
    ...Object.entries(phone).map(([property, value]) => ({
      type: 'node.setStyle' as const,
      owner,
      nodeId,
      partId: 'root',
      scope: 'phone' as const,
      property,
      value
    })),
    ...(other
      ? [{ type: 'node.setStyle' as const, owner, nodeId, partId: 'root', scope: other, property: 'paddingBlock', value: '32px' }]
      : [])
  ]).state;
  return task
    .grade({ before, after, status: 'completed' })
    .filter((c) => !c.pass)
    .map((c) => c.id);
}

describe('phone spacing benchmark', () => {
  it('checks a reduction of both logical sides across phone widths', () => {
    const accepted: StyleProps[] = [
      { paddingBlock: '32px' },
      { paddingBlock: '1.5rem' },
      { paddingBlock: { token: 'space.lg' } },
      { paddingBlockStart: '1rem', paddingBlockEnd: '24px' },
      { paddingBlock: 'clamp(16px, 4vw, 40px)' }
    ];
    for (const phone of accepted) expect(result(phone)).toEqual([]);
  });
  const rejected: StyleProps[] = [
    { paddingBlockStart: '20px' },
    { paddingBlockStart: '0px', paddingBlockEnd: '0px' },
    { paddingBlock: '0' },
    { paddingBlock: '100px' },
    { paddingBlock: { token: 'space.section' } },
    { paddingBlock: '15vw' },
    { paddingBlockStart: '24px', paddingBlockEnd: '120px' },
    { paddingBlock: '24px', marginBlockEnd: '8px' },
    { paddingBlock: '24px', hidden: true },
    { marginBlockStart: '0px', marginBlockEnd: '0px' }
  ];
  it.each(rejected)('rejects a missing, removed, increased or unrelated change %o', (phone) => {
    expect(result(phone)).not.toEqual([]);
  });
  it.each(['tablet', 'wide'] as const)('does not accept a change that leaks to %s', (scope) => {
    expect(result({ paddingBlock: '24px' }, scope)).not.toEqual([]);
  });
});
