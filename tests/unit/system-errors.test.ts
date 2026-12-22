import { describe, expect, it } from 'vitest';
import { systemErrorWords } from '../../src/renderer/src/lib/system-errors';

describe('an error the computer gave with a code of its own', () => {
  it('is said in plain words, without the code or the path of a file Studio keeps', () => {
    expect(systemErrorWords("EACCES: permission denied, open '/Users/someone/userdata/.23c3.tmp'")).toBe(
      'This computer didn’t let SiteOrigin Studio read or save a file it needs.'
    );
    expect(systemErrorWords('ENOSPC: no space left on device, write')).toBe('Your disk is full. Free up some space and try again.');
    expect(systemErrorWords('EBUSY: resource busy or locked, rename')).toMatch(/^Another app is using a file/);
  });

  it('is left as it is when it already says what happened', () => {
    expect(systemErrorWords('That conversation has gone.')).toBeNull();
    expect(systemErrorWords('The server answered EACCES: try later')).toBeNull();
  });
});
