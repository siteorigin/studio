/** What the computer's own refusals mean for the author, in place of a code and the path of a file Studio keeps. */
const SYSTEM_ERRORS: Array<[RegExp, string]> = [
  [/^(EACCES|EPERM|EROFS): /, 'This computer didn’t let SiteOrigin Studio read or save a file it needs.'],
  [/^(ENOSPC|EDQUOT): /, 'Your disk is full. Free up some space and try again.'],
  [/^EBUSY: /, 'Another app is using a file SiteOrigin Studio needs. Close it there and try again.']
];

/** `text`, an error's message, in plain words when it is one the computer gave with a code of its own; null for any other. */
export const systemErrorWords = (text: string): string | null => SYSTEM_ERRORS.find(([code]) => code.test(text))?.[1] ?? null;
