import { describe, expect, it } from 'vitest';
import { cutToFit, pasteCutNotice } from '../../src/renderer/src/lib/kept-drafts';

describe('a paste longer than its field', () => {
  it('says how much of it went in, and says nothing of one that fits', () => {
    expect(pasteCutNotice('a'.repeat(80), 0, 80)).toBeNull();
    expect(pasteCutNotice('a'.repeat(1200), 0, 80)).toBe(
      'Only the first 80 of 1,200 characters were pasted. This field holds up to 80 characters.'
    );
    expect(pasteCutNotice('a'.repeat(30), 60, 80)).toBe(
      'Only the first 20 of 30 characters were pasted. This field holds up to 80 characters.'
    );
  });

  it('says when a full field took none of it', () => {
    expect(pasteCutNotice('more', 80, 80)).toBe('Nothing was pasted. This field holds up to 80 characters.');
  });

  it('counts an emoji as the one character a person sees, and never cuts one in half', () => {
    expect(pasteCutNotice('😀'.repeat(80), 0, 80)).toBe(
      'Only the first 40 of 80 characters were pasted. This field holds up to 80 characters.'
    );
    expect(cutToFit(`${'a'.repeat(79)}😀`, 80)).toBe('a'.repeat(79));
    expect(cutToFit('short', 80)).toBe('short');
  });

  it('counts a line break once, however the clipboard writes it', () => {
    expect(pasteCutNotice('a\r\nb', 0, 3)).toBeNull();
  });
});
