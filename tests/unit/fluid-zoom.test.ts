import { describe, expect, it } from 'vitest';
import { TYPE_SCALES, fluidSize, scaleMetrics } from '../../src/shared/type-scale';
import { fluidZoomIssues, fluidZoomIssuesFor } from '../../src/shared/fluid-zoom';
import type { TokenDef } from '../../src/shared/types';

const levels = (v: string, lookup?: (n: string) => string | null) => fluidZoomIssues(v, lookup).map((i) => i.level);

describe('fluid zoom check (WCAG 1.4.4)', () => {
  it('passes compliant and non-fluid sizes', () => {
    expect(levels('16px')).toEqual([]);
    expect(levels('1.5rem')).toEqual([]);
    expect(levels('clamp(1rem, 0.5rem + 2vw, 2rem)')).toEqual([]);
    expect(levels('clamp(1rem, 1rem + 2vw, 2.5rem)')).toEqual([]);
    expect(levels(fluidSize(18, 36))).toEqual([]);
    expect(levels('calc(1rem + 2vw)')).toEqual([]);
  });
  it('errors when the largest size is more than 2.5 times the smallest', () => {
    const [i] = fluidZoomIssues('clamp(1rem, 1rem + 4vw, 3rem)');
    expect(i).toMatchObject({ level: 'error', suggestion: '40px (2.5rem)' });
    expect(levels(fluidSize(16, 41))).toEqual(['error']);
  });
  it('warns when the preferred size has no positive rem part', () => {
    expect(fluidZoomIssues('clamp(1rem, 3vw, 2rem)')[0]).toMatchObject({ level: 'warning', suggestion: '0.49rem + 2.26vw' });
    expect(levels('clamp(1rem, 3vw - 0.5rem, 2rem)')).toEqual(['warning']);
    expect(levels('clamp(1rem, 20px + 1vw, 2rem)')).toEqual(['warning']);
  });
  it('reads small, large and dynamic viewport units and rounds a suggestion down', () => {
    expect(levels('clamp(1rem, 6dvw, 4rem)')).toEqual(['error', 'warning']);
    expect(fluidZoomIssues('clamp(1.25rem, 1.25rem + 1vw, 4rem)')[0].suggestion).toBe('50px (3.125rem)');
    expect(fluidZoomIssues('clamp(17px, 1rem + 5vw, 60px)')[0].suggestion).toBe('42px (2.625rem)');
  });
  it('resolves a fallback holding a function', () => {
    expect(levels('clamp(1rem, 1rem + 5vw, var(--so-x, calc(4rem)))')).toEqual(['error']);
  });
  it('resolves deeper fallbacks, rounds suggestions safely and skips mixed viewport units', () => {
    expect(levels('clamp(1rem, 1rem + 5vw, var(--x, calc(var(--y, 4rem))))')).toEqual(['error']);
    expect(levels('clamp(1.38rem, 1rem + 1vw, 3.45rem)')).toEqual([]);
    expect(levels('clamp(1rem, 1rem + 5vw, calc(4rem + 100lvw - 100svw))')).toEqual([]);
  });
  it('suggests a size in between that passes and reaches the largest size on no narrower a screen, lowered or not', () => {
    // The fixed part in pixels, the vw part, and the two ends.
    for (const [lo, fixed, vw, hi] of [
      [16, 0, 3, 32],
      [24, 0, 4, 40],
      [16, 0, 5, 40],
      [16, 0, 12, 40],
      [16, -8, 3, 32],
      [16, 20, 1, 32],
      [16, 32, 1, 64],
      [16, 0, 5, 64],
      [16, -8, 3, 64]
    ]) {
      const at = `clamp(${lo}px, ${fixed}px + ${vw}vw, ${hi}px)`;
      const issue = fluidZoomIssues(at).find((i) => i.level === 'warning')!;
      const m = /^([\d.]+)rem \+ ([\d.]+)vw$/.exec(issue.suggestion)!;
      expect(m, at).not.toBeNull();
      const reaches = (px: number, rate: number, size: number) => ((size - px) / rate) * 100;
      for (const top of [hi, Math.min(hi, lo * 2.5)]) {
        expect(levels(`clamp(${lo}px, ${issue.suggestion}, ${top}px)`), at).toEqual(top > lo * 2.5 ? ['error'] : []);
        expect(reaches(Number(m[1]) * 16, Number(m[2]), top), `${at} to ${top}`).toBeGreaterThanOrEqual(reaches(fixed, vw, top) - 0.01);
      }
    }
    expect(fluidZoomIssues('clamp(16px, 32px + 1vw, 64px)')[1].suggestion).toBe('2rem + 1vw');
    expect(fluidZoomIssues('clamp(16px, 40px - 1vw, 32px)')[0].suggestion).toBe('2.5rem - 1vw');
  });
  it('suggests a size in between for one that does not grow at all, or whose ends are the same', () => {
    expect(levels(`clamp(1rem, ${fluidZoomIssues('clamp(1rem, 20px, 2rem)')[0].suggestion}, 2rem)`)).toEqual([]);
    expect(fluidZoomIssues('clamp(1rem, 3vw, 1rem)')[0].suggestion).toBe('1rem');
  });
  it('reports both', () => {
    expect(levels('clamp(1rem, 5vw, 4rem)')).toEqual(['error', 'warning']);
  });
  it('resolves chained token references first', () => {
    const tokens: TokenDef[] = [
      { id: 'size.lo', label: 'Lo', group: 'space', value: { token: 'size.lo2' } },
      { id: 'size.lo2', label: 'Lo2', group: 'space', value: '1rem' },
      { id: 'size.hi', label: 'Hi', group: 'space', value: '4rem' }
    ] as TokenDef[];
    expect(fluidZoomIssuesFor(tokens, 'clamp(var(--so-size-lo), 1rem + 2vw, var(--so-size-hi))').map((i) => i.level)).toEqual(['error']);
    expect(fluidZoomIssuesFor(tokens, 'clamp(var(--so-size-lo), 1rem + 2vw, var(--so-missing))')).toEqual([]);
    expect(fluidZoomIssuesFor(tokens, 'clamp(var(--so-size-lo), 1rem + 2vw, var(--so-missing, 2rem))')).toEqual([]);
  });
  it('finds nothing wrong with the bundled type scales', () => {
    for (const scale of TYPE_SCALES)
      for (const [role, m] of Object.entries(scaleMetrics(scale.id)))
        expect([scale.id, role, fluidZoomIssues(m.size)]).toEqual([scale.id, role, []]);
  });
});
