/** Reply locally only when the click and the owner's words are
 * unambiguous. A match can describe the current field, show an unsaved
 * draft or explain why a different selection is needed. It cannot write. */
import { maskCode } from '@shared/chat-mentions';
import { parseCodeTextPath } from '@shared/code-text';
import { stemHelpWord } from '@shared/help-docs/tokenize';
import { placementItems } from '@shared/item-styles';
import type { ListItem, ListProp, ProjectState } from '@shared/types';
import { draftText } from './device-recovery';
import { itemWords, listInReadingOrder, mentionedItems } from './local-items';
import { fieldQuotes } from './quoted-text';
import type { SelectionTarget } from './selection';

// A possible future price in the preamble is not a request to set it.
// Only compare plain amounts in the same currency. Leave ranges, group
// separators, units and conversions to the assistant.
function priceQuestion(command: string, shown: unknown) {
  if (typeof shown !== 'string') return;
  const amount = /^(\p{Sc})(\d{1,9}(?:\.\d{1,2})?)$/u.exec(shown);
  if (!amount) return;
  const question =
    /^(?:(?:we|i) (?:might|may) [^.!?]+\.\s+)?is (?:this (?:price|one)|the selected price) (under|over|below|above|less than|more than) (\p{Sc})(\d{1,9}(?:\.\d{1,2})?)\?$/u.exec(
      command
    );
  if (!question || question[2] !== amount[1]) return;
  const lower = ['under', 'below', 'less than'].includes(question[1]);
  const yes = lower ? Number(amount[2]) < Number(question[3]) : Number(amount[2]) > Number(question[3]);
  return { summary: (yes ? 'Yes.' : 'No.') + ' The selected price is ' + shown + '. Nothing changed.' };
}

// "The desk price" may refer to a row called "Oak desk". Use a
// distinctive word from the list's titles only to prevent a wrong-row
// offer. No amount of resemblance grants access to the other row.
function otherTitle(subject: string, field: string, list: ListProp, rows: ListItem[], index: number) {
  const key = list.titleField;
  if (!key || !subject.endsWith(' ' + field)) return false;
  const term = subject.slice(0, -field.length - 1);
  if (!/^\p{L}{4,40}$/u.test(term)) return false;
  const stem = stemHelpWord(term);
  const hits = rows.filter(
    (row) =>
      typeof row[key] === 'string' &&
      itemWords(row[key])
        .split(' ')
        .some((w) => stemHelpWord(w) === stem)
  );
  return hits.length === 1 && hits[0].id !== rows[index].id;
}

/** Only for a verified click in one plain-text list field. An explicit
 * request to see a literal without applying it can use a draft card.
 * A clearly different destination needs a fresh selection. Never retarget
 * a write, even if another field or row matches the request. */
export function selectedItemReply(
  state: ProjectState,
  target: SelectionTarget,
  request: string
): { summary: string; replacementDraft?: string } | undefined {
  const { texts, owner, itemId } = target;
  if (
    !itemId ||
    texts?.pickedItem !== itemId ||
    texts.paths.length !== 1 ||
    owner.kind !== 'page' ||
    request.length > 560 ||
    maskCode(request) !== request
  )
    return;
  const path = parseCodeTextPath(texts.paths[0]);
  const node = state.pages[owner.id]?.nodes[target.nodeId];
  if (!path?.field || node?.kind !== 'instance') return;
  const def = state.components[node.definitionId];
  const list = def?.properties[path.prop];
  if (list?.type !== 'list' || list.feed || !Object.hasOwn(list.fields, path.field)) return;

  const { field: selected } = path;
  const rows = listInReadingOrder(def, node, path.prop, placementItems(def, node, path.prop));
  const index = rows.findIndex((r) => r.id === itemId);
  if (index < 0) return;
  const quotes = fieldQuotes(request);
  const different = {
    summary: 'A different item is selected. Select the text in the item you want to change and try again. Nothing changed.'
  };
  // The old literal is evidence about the destination. A proposed new
  // literal, including one equal to another row's contents, never is.
  if (quotes.length === 2) {
    const [old, next] = quotes;
    const current = rows[index][selected];
    if (
      /^(?:please )?(?:replace|change|update)\s*$/i.test(request.slice(0, old.start).trim()) &&
      /^(?:with|to)$/i.test(request.slice(old.end, next.start).trim()) &&
      /^[.!]?$/.test(request.slice(next.end).trim()) &&
      typeof current === 'string' &&
      !current.includes(old.value) &&
      rows.some((r) => r[selected] === old.value)
    )
      return different;
    return;
  }
  if (quotes.length > 1) return;
  const quote = quotes[0];
  const command = (quote ? request.slice(0, quote.start) + '…' + request.slice(quote.end) : request)
    .toLowerCase()
    .replaceAll('’', "'")
    .trim()
    .replace(/^please /, '')
    .replace(/\s+/g, ' ')
    .replace(/[.!]$/, '');
  if (quote && draftOnly(command)) {
    const replacementDraft = draftText(quote.value);
    return {
      summary: replacementDraft
        ? 'Here is the proposed text. Nothing changed on the page.'
        : 'The page is unchanged. For a text preview, put just the replacement words in quotes.',
      replacementDraft
    };
  }
  // A question or a comparison between candidates is for the model. For
  // a change, inspect the destination, never the author's supplied text.
  if (command.includes('?')) return !quote && selected === 'price' ? priceQuestion(command, rows[index][selected]) : undefined;
  const intent = command
    .replace(/^(?:leave|keep) [^.!?,]{1,100}[.! ,] (?:and )?(?=(?:change|edit|update|set|replace)\b)/, '')
    .replace(/\p{Sc}\d+(?:[.,]\d+)*/gu, '…')
    .replace(/\b\d{1,2}(?::\d\d)? ?(?:am|pm)\b/g, '…')
    .replace(/^only /, '');
  const change = /^(?:set|change|replace|update|make|edit|move|rename) (?:only |just )?(.+?)(?: (?:to|with|read|say))? …(?:[,. ]|$)/.exec(
    intent
  );
  const destination =
    change?.[1] ??
    /^put … in (.+?)(?: column)? for this \w+/.exec(intent)?.[1] ??
    /^(.+?)(?: (?:above|below) it)? (?:needs to|should) (?:say|be|read) …$/.exec(intent)?.[1] ??
    /^it's (.+?) that should (?:cost|say|read|be) …/.exec(intent)?.[1];
  if (!destination) return;
  const subject = destination.replace(/^(?:the selected |the |this |its |selected )/, '');
  const keys = Object.keys(list.fields).map((k) => k.toLowerCase());
  const nouns = [...keys, 'item', 'row', 'card', 'class', 'dish', 'heading'];
  const multiple = /^(?:all |both |every |each )(?:(?:the|two|three|four|five|\d+) )?([a-z]+)$/.exec(subject)?.[1];
  if (multiple && nouns.some((key) => multiple === key || multiple === key + 's' || multiple === key + 'es'))
    return { summary: 'Only one field of one item is selected. Select the whole section to change several items. Nothing changed.' };
  // A person's first and last name are parts of their own name.
  // “First item name” and “last item name” still locate another row.
  if (selected === 'name' && /^(?:first|last) name$/.test(subject) && /^(?:person|member|team member)$/i.test(list.itemLabel)) return;
  const ordinal = /\b(first|second|third|fourth|fifth|last) (?:\w+ )?(\w+)$/.exec(subject);
  if (ordinal && nouns.includes(ordinal[2])) {
    const wanted = ordinal[1] === 'last' ? rows.length - 1 : ['first', 'second', 'third', 'fourth', 'fifth'].indexOf(ordinal[1]);
    if (wanted !== index) return different;
  }
  const [other, second] = mentionedItems(subject, list, rows);
  if (
    other &&
    !second &&
    other.item !== index + 1 &&
    (other.start === 0 || /\b(?:of|for|on) $/.test(itemWords(subject).slice(0, other.start)))
  )
    return different;

  const field = intent.startsWith('rename ') && keys.includes('name') ? 'name' : subject.replace(/ of (?:this|the selected) item$/, '');
  const picked = selected.toLowerCase();
  if (otherTitle(subject, picked, list, rows, index)) return different;
  if (/^[a-z]+$/.test(field) && keys.includes(field)) {
    if (field === picked) return;
    return { summary: 'Only one field of this item is selected. Select its ' + field + ' and try again. Nothing changed.' };
  }
  const pageField = /^(?:page (title|heading)|(title|heading) (?:at the top of|on) (?:the|this) page)$/.exec(subject);
  if (pageField)
    return { summary: 'Only one item is selected. Select the page ' + (pageField[1] ?? pageField[2]) + ' and try again. Nothing changed.' };
  // In "change the address for the dining room", the words "the dining
  // room" locate the row. They are not the words to be replaced.
  if (
    other &&
    !second &&
    other.item === index + 1 &&
    other.start > 0 &&
    /^(\w+) (?:for|of) (?:the )?$/.test(itemWords(subject).slice(0, other.start)) &&
    itemWords(other.label) === itemWords(String(rows[index][selected])) &&
    !field.startsWith(picked + ' ')
  )
    return { summary: 'The label identifying this item is selected. Select the text to change and try again. Nothing changed.' };
  if (intent.includes('keep the same ' + picked) || intent.includes('leave the ' + picked + ' as it is'))
    return { summary: 'Only the field you asked to keep is selected. Select the text to change and try again. Nothing changed.' };
}

function draftOnly(command: string) {
  return (
    /^(?:preview|draft|give me a preview of|show me how (?:it|this) would (?:look|read) (?:as|with)) …(?: here)?[,.]? (?:but )?(?:make no (?:changes|edits)|without (?:changing|saving) (?:it|anything)|do not save(?: it)?)$/.test(
      command
    ) ||
    /^how would … (?:read|look)(?: here)?\? (?:just show me, )?leave it unsaved$/.test(command) ||
    /^show [\w ]{1,80} as … in a draft\. leave (?:the \w+|it) alone$/.test(command)
  );
}
