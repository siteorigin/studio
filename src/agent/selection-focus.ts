/** Narrow the on-device menu for one explicit task only. A match never
 * grants permission. The selection and all fields are rechecked at apply. */
import type { SpacingFocus } from './selection-spacing';
import { maskCode } from '@shared/chat-mentions';
import { fieldQuotes, withoutQuotedText } from './quoted-text';

interface ButtonRequest {
  field: string;
  label: string;
  route: string;
}

export type SelectionFocus =
  | SpacingFocus
  | { name: 'set_selected_button'; button: ButtonRequest }
  | { name: 'stack_selected_grid'; pairs: boolean; sequence?: string[]; columnOrder?: string[] };

export interface SelectedGrid {
  layers: { name: string; kind: string }[];
  /** A plain, auto-placed row of images and the text immediately below it. */
  columnOrder?: string[];
}

// A single request for visual stacking on phones needs no structural
// tools. A second action or an instruction about the source order does.
export function requestedStack(request: string, { layers: children, columnOrder }: SelectedGrid): SelectionFocus | undefined {
  if (request.length > 500 || maskCode(request) !== request) return;
  // The screen size can be in the problem statement. Keep this to a
  // description followed by one change. A second task needs the full menu.
  const text = withoutQuotedText(request)
    .trim()
    .replace(
      /^(?:the |my )?(?:phone|mobile) (?:view|layout) (?:is|looks) (?:too )?(?:cramped|narrow|squashed|squeezed|crowded)\.\s+/i,
      'On phones, '
    )
    .replace(/,\s*keeping (?:the )?(?:desktop|wider) layout(?: unchanged)?(?=[.!]|$)/i, '');
  const [action, ...rest] = text
    .split(/[.!?\n]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (
    !action ||
    /[?;]/.test(text) ||
    !/\b(?:on|for|at) (?:the )?(?:phones?|mobile|small screens?)\b/i.test(action) ||
    !/\b(?:stack|one column|single column)\b/i.test(action) ||
    /\b(?:not|never|instead|unless|except|don['’]t|also|replace|insert|add|set|edit|rename|adjust|change|remove|hide|delete|resize|style|link|check|review|verify|preview|colou?rs?|columns|gaps?|spacing|sizes|desktop|tablets?|layers|source|DOM|reading|screen reader)\b/i.test(
      action
    ) ||
    rest.some(
      (clause) =>
        (!/^(?:keep|leave|preserve)\b/i.test(clause) &&
          !/^(?:the )?(?:pictures|photos|images) and (?:all )?(?:the )?(?:text|captions|copy) must stay(?: unchanged)?$/i.test(clause)) ||
        /\b(?:also|then|and (?:add|change|set|move|make|delete|remove|edit|adjust|check))\b/i.test(clause)
    )
  )
    return;
  const pairs =
    !/\b(?:above|before each|first the (?:captions?|text))\b/i.test(action) &&
    /\b(?:with|under|below|after|followed by)\b/i.test(action) &&
    /\b(?:caption|description|label|text)s?\b/i.test(action) &&
    /\beach (?:image|photo|picture|caption|description|label)\b/i.test(action) &&
    children.every(({ kind }) => kind === 'image' || kind === 'text') &&
    children.filter(({ kind }) => kind === 'image').length * 2 === children.length;
  // Only bind an explicit sequence when every layer is named exactly
  // once and the author lists them with "then".
  let sequence: string[] | undefined;
  const steps = request.split(/\bthen\b/i);
  if (steps.length === children.length) {
    const labels = steps.map((step) => children.filter((c) => step.toLowerCase().includes(c.name.toLowerCase())));
    if (labels.every((found) => found.length === 1)) {
      const order = labels.map(([child]) => child.name);
      if (new Set(order).size === children.length) sequence = order;
    }
  }
  return { name: 'stack_selected_grid', pairs, ...(sequence ? { sequence } : pairs && columnOrder ? { columnOrder } : {}) };
}

/** A single quoted label in an explicit request for a new button. */
export function newButtonCopy(request: string) {
  if (request.length > 500 || maskCode(request) !== request) return;
  const pair = fieldQuotes(request);
  if (pair.length !== 1 || !pair[0].value) return;
  const { start, end, value: label } = pair[0];
  const intro = request.slice(0, start).trim().replace(/\s+/gu, ' ');
  const add = /^(?:please )?(?:add|insert|create|put|place) (?:a )?(?:new )?(button (?:saying|called|named|labelled|labeled) )?$/i;
  const command = add.exec(intro + ' ');
  if (!command) return;
  let rest = request.slice(end).trim().replace(/\s+/gu, ' ').replace(/[.!]$/, '');
  if (!command[1]) {
    if (!/^button\b/i.test(rest)) return;
    rest = rest.slice('button'.length).trim();
  }
  return { label, rest };
}

export function requestedButton(request: string) {
  const copy = newButtonCopy(request);
  if (!copy) return;
  const { label, rest } = copy;
  // A trailing preservation instruction is fine. A second action (even
  // one after "Keep…") needs the rest of the editor's menu.
  const [action, keep, extra] = rest.split(/\. /);
  if (extra !== undefined) return;
  if (keep) {
    if (!/^(?:keep|leave) /i.test(keep)) return;
    const unchanged = keep.replace(/^(?:keep|leave) /i, '').replace(/ (?:alone|as (?:it is|they are)|unchanged)$/i, '');
    if (
      !unchanged
        .split(/, (?:and )?| and /i)
        .every((part) => /^(?:everything else|the rest|(?:the )?(?:text|copy|design|photos?|images?|styles?|layout|heading))$/i.test(part))
    )
      return;
  }
  const destination = action
    .replace(/^(?:below|under|after) (?:the |this )?(?:intro(?:duction)?|opening|text|lead)\b/i, '')
    .replace(/^,?\s*(?:and )?/i, '');
  const link = /^(?:link(?:ing)? (?:it )?to|that (?:opens|links to|goes to)) (?:the )?(.+?)(?: page)?$/i.exec(destination);
  if (!link) return;
  const requested = link[1].toLowerCase();
  return { label, requested };
}

// Values are project data. Only quote short names which render as plain
// text, never turn the content of a label into chat links or formatting.
function plainName(value: unknown): value is string {
  return typeof value === 'string' && /^[\p{L}\p{N}][\p{L}\p{M}\p{N} ’'?!&()-]{0,69}$/u.test(value);
}

export function savedButton(words: string, pageTitle: unknown) {
  const label = plainName(words) ? 'the “' + words + '” button' : 'the button';
  const title = plainName(pageTitle) ? pageTitle : 'the selected page';
  return 'Added ' + label + ' and linked it to ' + title + '. Check the link in Preview.';
}

export function savedSelection(focus: SelectionFocus, receipt: Record<string, unknown>) {
  if (focus.name === 'set_selected_button') {
    if (receipt.page !== focus.button.route || receipt.field !== focus.button.field) return;
    return savedButton(focus.button.label, receipt.pageTitle);
  }
  if (focus.name === 'set_selected_style') {
    if (
      receipt.scope !== focus.scope ||
      receipt.property !== focus.property ||
      typeof receipt.spacing !== 'string' ||
      !/^\d+(?:\.\d+)?(?:px|rem)$/.test(receipt.spacing)
    )
      return;
    const label = {
      paddingBlock: 'vertical padding',
      paddingInline: 'horizontal padding',
      marginBlockStart: 'top margin',
      marginBlockEnd: 'bottom margin'
    }[focus.property];
    const size = { phone: 'on phones', tablet: 'on tablets', base: 'at all sizes' }[focus.scope];
    if (receipt.adjust !== undefined) {
      if (receipt.adjust !== focus.value || (focus.value !== 'larger' && focus.value !== 'smaller')) return;
      const direction = focus.value === 'larger' ? 'Increased' : 'Reduced';
      return direction + ' the section’s responsive ' + label + ' by ' + receipt.spacing + ' ' + size + '. Check the spacing in Preview.';
    }
    return 'Set the section’s ' + label + ' to ' + receipt.spacing + ' ' + size + '. Check the spacing in Preview.';
  }
  const order = receipt.visualOrder;
  if (receipt.scope !== 'phone' || receipt.columns !== 1 || !Array.isArray(order)) return;
  const sequence =
    order.every(plainName) && order.join(', ').length <= 200 ? ' From top to bottom you’ll see ' + order.join(', ') + '.' : '';
  return (
    'The grid now stacks in one column on phones.' +
    sequence +
    ' Wider layouts and the order in Layers are unchanged. Check the phone layout in Preview.'
  );
}
