import { describe, expect, it } from 'vitest';
import { editorCacheBytes } from '../../src/shared/editor-models';
import {
  editorBuffers,
  editorIdleDelay,
  editorMemory,
  editorWindow,
  editorWorkingMemory,
  recommendEditor
} from '../../src/main/editor-models/memory';

const GiB = 1024 ** 3;

describe('editor model memory guidance', () => {
  it('estimates one attention history at the chosen precision and two small recurrent states', () => {
    const MiB = 1024 ** 2;
    expect(editorCacheBytes('local-4b', 24576)).toBe((768 + 100) * MiB);
    expect(editorCacheBytes('local-4b', 65536)).toBe((1088 + 100) * MiB);
    expect(editorCacheBytes('local-4b', 131072)).toBe((2176 + 100) * MiB);
    expect(editorCacheBytes('local-4b', 262144)).toBe((2304 + 100) * MiB);
    expect(editorCacheBytes('local-0.8b', 262144)).toBe((864 + 38) * MiB);
    expect(editorCacheBytes('local-2b', 131072)).toBe((816 + 38) * MiB);
  });

  it('allows for uncompressed CPU values through 128K and the largest allocation below a 256K limit', () => {
    const MiB = 1024 ** 2;
    const windows = 'win32-x64';
    expect(editorCacheBytes('local-4b', 24576, windows, 'cpu')).toBe((768 + 100) * MiB);
    expect(editorCacheBytes('local-4b', 65536, windows, 'cpu')).toBe((1568 + 100) * MiB);
    expect(editorCacheBytes('local-4b', 131072, windows, 'cpu')).toBe((3136 + 100) * MiB);
    expect(editorCacheBytes('local-4b', 262144, windows, 'cpu')).toBe((3136 + 100) * MiB);
    expect(editorCacheBytes('local-2b', 262144, windows, 'cpu')).toBe((1176 + 38) * MiB);
    expect(editorCacheBytes('local-4b', 131072, windows, 'vulkan')).toBe((2176 + 100) * MiB);
    const pending = editorWorkingMemory(windows, 'local-4b', 3 * GiB, 'balanced', 131072);
    expect(pending).toBe(editorWorkingMemory(windows, 'local-4b', 3 * GiB, 'balanced', 131072, 'cpu'));
    expect(pending).toBeGreaterThan(editorWorkingMemory(windows, 'local-4b', 3 * GiB, 'balanced', 131072, 'vulkan'));
  });

  it('defaults conservatively and reserves the largest window for explicit selection', () => {
    const large = { total: 32 * GiB, available: 10 * GiB };
    expect(editorWindow(0, large, 0)).toBe(131072);
    expect(editorWindow(0, large, 6)).toBe(65536);
    expect(editorWindow(0, large, 3)).toBe(24576);
    expect(editorWindow(0, { total: 8 * GiB, available: 6 * GiB }, 0)).toBe(24576);
    expect(editorWindow(262144, large, 6)).toBe(262144);
    const memory = (n: 24576 | 65536 | 131072 | 262144) => editorWorkingMemory('darwin-arm64', 'local-4b', 3 * GiB, 'balanced', n);
    expect(memory(65536)).toBeGreaterThan(memory(24576));
    expect(memory(131072)).toBeGreaterThan(memory(65536));
    expect(memory(262144)).toBeGreaterThanOrEqual(memory(131072));
    expect(memory(262144) - memory(24576)).toBeLessThanOrEqual(1.5 * GiB);
  });

  it.each([
    [32, 10, 'local-4b'],
    [24, 8, 'local-4b'],
    [24, 7.9, 'local-2b'],
    [16, 12, 'local-2b'],
    [16, 6, 'local-2b'],
    [11, 4, 'local-2b'],
    [8, 6, 'local-0.8b'],
    [32, 3, 'local-0.8b'],
    [8, 2, 'local-0.8b'],
    [4, 3, null],
    [64, 1.9, null],
    [16, 0, null]
  ] as const)('uses both %i GiB installed and %f GiB available', (total, available, choice) => {
    const memory = { total: total * GiB, available: available * GiB };
    expect(recommendEditor(memory)).toBe(choice);
    expect(editorIdleDelay(memory)).toBe(available < 2 ? 15_000 : 180_000);
  });
  it('uses smaller buffers under pressure while honouring manual choices', () => {
    const free = { total: 16 * GiB, available: 8 * GiB };
    expect(editorBuffers('auto', free)).toBe('balanced');
    expect(editorBuffers('auto', { ...free, total: 8 * GiB })).toBe('compact');
    expect(editorBuffers('auto', { ...free, available: 3 * GiB })).toBe('compact');
    expect(editorBuffers('fast', { ...free, available: 3 * GiB })).toBe('fast');
    expect(editorBuffers('compact', free)).toBe('compact');
    expect(editorBuffers('auto', free, 3, 3 * GiB)).toBe('balanced');
    expect(editorBuffers('auto', free, 3, 3 * GiB + 1)).toBe('compact');
    expect(editorBuffers('fast', free, 3, 4 * GiB)).toBe('fast');
    expect(editorIdleDelay(free, 'compact')).toBe(60_000);
    expect(editorIdleDelay({ ...free, available: GiB }, 'fast')).toBe(15_000);
  });

  it('estimates helper memory from the actual download, size, platform and buffers', () => {
    for (const platform of ['linux-x64', 'win32-x64', 'darwin-arm64'] as const) {
      for (const size of ['local-0.8b', 'local-2b', 'local-4b'] as const) {
        const [small, normal, fast] = (['compact', 'balanced', 'fast'] as const).map((p) =>
          editorWorkingMemory(platform, size, GiB + 1, p)
        );
        expect(small).toBeGreaterThan(GiB);
        expect(normal).toBeGreaterThan(small);
        expect(fast).toBeGreaterThan(normal);
        expect(normal % (GiB / 4)).toBe(0);
        expect(editorWorkingMemory(platform, size, 2 * GiB + 1, 'balanced')).toBe(normal + GiB);
      }
    }
  });

  it('reports allocatable memory within the system limit', () => {
    const { total, available } = editorMemory();
    expect(total).toBeGreaterThan(0);
    expect(available).toBeGreaterThanOrEqual(0);
    expect(available).toBeLessThanOrEqual(total);
  });
});
