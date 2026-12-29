import type { MessageBoxOptions } from 'electron';
import { nativeText as t } from '../i18n';
import type { Question } from './signals';

/** A native question has no scrollable review pane. Give long requests
 * numbered pages. Split at line boundaries where possible, never between
 * halves of a character. This text stays inside Studio. */
function pagesOf(text: string): string[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const pages: string[] = [];
  let page: string[] = [];
  let rows = 0;
  for (const line of lines) {
    // Let the dialog wrap text. Adding our own hard breaks can change what
    // a file path, line of code or long address appears to say.
    for (const part of line.match(/.{1,960}/gsu) ?? ['']) {
      const cost = Math.max(1, Math.ceil(part.length / 80));
      if (page.length && rows + cost > 14) {
        pages.push(page.join('\n'));
        page = [];
        rows = 0;
      }
      page.push(part);
      rows += cost;
    }
  }
  if (page.length) pages.push(page.join('\n'));
  return pages;
}

/** Only an actual answer to this question goes back to the tool.
 * Paging, closing, or aborting the dialog can never approve a change. */
export async function askInStudio(
  { question, choices, detail, client }: Question,
  signal: AbortSignal,
  show: (options: MessageBoxOptions) => Promise<{ response: number }>
): Promise<string | null> {
  const who = client ? t('agents.requested', { client }) : t('agents.anonymous');
  const short = question.replace(/\s+/gu, ' ').trim();
  const lengthy = short.length > 300 || /[\n\r]/.test(question);
  const message = lengthy ? t('agents.long') : short;
  const pages = pagesOf([lengthy && question, detail].filter(Boolean).join('\n\n'));
  const options = choices.includes('Cancel') ? choices : [...choices, 'Cancel'];
  const no = options.indexOf('Cancel');
  const labels = options.map((label, i) => (i === no ? t('agents.cancel') : label));
  let at = 0;
  while (!signal.aborted) {
    const buttons = labels.slice();
    const more = at + 1 < pages.length ? buttons.push(t('agents.next')) - 1 : -1;
    const back = at > 0 ? buttons.push(t('agents.previous')) - 1 : -1;
    const part = pages.length > 1 ? t('agents.page', { page: at + 1, count: pages.length }) : '';
    const { response } = await show({
      type: 'question',
      message,
      detail: [who, part, pages[at]].filter(Boolean).join('\n\n'),
      buttons,
      cancelId: no,
      defaultId: no,
      noLink: true,
      signal
    });
    if (signal.aborted || response === no || response < 0) return null;
    if (response === more) at++;
    else if (response === back) at--;
    else return options[response] ?? null;
  }
  return null;
}
