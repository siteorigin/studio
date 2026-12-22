import { pasteCutNotice } from './kept-drafts';
import { toast } from '../store';

/** Say so whenever a paste into any field with a length limit is cut short. A paste a field takes itself is its own. */
export function watchCutPastes(): () => void {
  const on = (e: ClipboardEvent) => {
    const field = e.target;
    if (e.defaultPrevented || !(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return;
    if (field.maxLength < 0 || field.readOnly || field.disabled) return;
    const { selectionStart: from, selectionEnd: to } = field;
    // A field that keeps its selection to itself (an email's) can't say how much of it the paste replaces.
    if (from === null || to === null) return;
    const said = pasteCutNotice(e.clipboardData?.getData('text/plain') ?? '', field.value.length - (to - from), field.maxLength);
    if (said) toast(said);
  };
  // On the window, after every handler of the app's own has had its say.
  window.addEventListener('paste', on);
  return () => window.removeEventListener('paste', on);
}
