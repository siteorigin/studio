import { describe, expect, it } from 'vitest';
import type { InstanceNode } from '@shared/types';
import { propertiesHash, type EditOperation } from '@shared/ops';
import { createStarterState } from '@catalogue/starters';
import { applyOperations, sourceHash } from '@pipeline/apply';
import { applySourcePatch } from '../../src/agent/code-tools';
import type { ToolHost } from '../../src/agent/tools';

describe('apply_source_patch giving a property a type its content does not fit', () => {
  it('says it takes two patches, and the two do it', async () => {
    const source = '<p>Hi</p>\n';
    const made = applyOperations(createStarterState('blank', 'Test Studio', false), [
      { type: 'component.createCode', name: 'Note', source, properties: { a: { type: 'string', label: 'A' } } }
    ]);
    const definitionId = made.results[0].definitionId as string;
    const owner = { kind: 'page' as const, id: made.state.site.homePageId };
    const placed = applyOperations(made.state, [{ type: 'node.insert', owner, parentId: null, definitionId, props: { a: 'words' } }]);
    let state = placed.state;
    const host = {
      revision: () => 1,
      apply: async (ops: EditOperation[]) => {
        try {
          state = applyOperations(state, ops).state;
          return { ok: true, revision: 1 };
        } catch (e) {
          return { ok: false, revision: 1, error: { code: 'VALIDATION_FAILED', message: (e as Error).message, recoverable: true } };
        }
      },
      compileAll: async () => []
    } as unknown as ToolHost;
    const patch = (properties: Record<string, unknown>) =>
      applySourcePatch(
        {
          definitionId,
          expectedRevision: 1,
          expectedHash: sourceHash(source),
          properties,
          expectedPropertiesHash: propertiesHash(state.components[definitionId].properties)
        } as Parameters<typeof applySourcePatch>[0],
        state,
        host,
        'c1'
      );
    const flag = { a: { type: 'boolean', label: 'A' } };
    const refused = await patch(flag);
    expect(refused.ok).toBe(false);
    expect((refused.content as { error: { message: string } }).error.message).toMatch(
      /add it again to start over\. That takes two patches: one whose properties leave it out, then one whose properties add it\./
    );
    expect((await patch({})).ok).toBe(true);
    expect((await patch(flag)).ok).toBe(true);
    expect((state.pages[owner.id].nodes[placed.results[0].nodeId as string] as InstanceNode).props).toEqual({});
  });
});
