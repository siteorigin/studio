/** Literal edits a device can make without regenerating the surrounding copy.
 * Resolve against the live document, then submit through the normal scope and
 * revision checks. A reference to the shared menu never identifies a page CTA. */
import { maskCode } from '@shared/chat-mentions';
import { placementItems } from '@shared/item-styles';
import type { EditOperation } from '@shared/ops';
import type { ProjectState } from '@shared/types';
import { fieldQuotes } from './quoted-text';
import type { Authority } from './scope';

type Plan = { operation?: EditOperation; summary: string };

function menuLabel(state: ProjectState, authority: Authority, old: string | undefined, value: string): Plan {
  if (/^(?:[a-z]+:|[/?#]|www\.)/i.test(value))
    return { summary: 'Give the new menu label in words. To change the destination, select the link in Inspector. Nothing changed.' };
  const select = {
    summary: 'Choose Whole site and give the current and new menu labels. The current label must identify one header link. Nothing changed.'
  };
  if (authority.kind === 'page') return { summary: 'The menu is in the shared header. Choose Whole site to rename it. Nothing changed.' };
  if (authority.kind === 'selection' && authority.part && !authority.part.itemId) return select;
  if (authority.kind !== 'site' && authority.kind !== 'selection') return select;
  const header = state.site.shell.header;
  const matches = header.rootIds.flatMap((nodeId) => {
    const node = header.nodes[nodeId];
    if (node?.kind !== 'instance' || node.listSources?.links) return [];
    const def = state.components[node.definitionId];
    const links = def?.properties.links;
    if (links?.type !== 'list' || links.feed || links.fields.label?.type !== 'string' || links.fields.link?.type !== 'link') return [];
    if (
      authority.kind === 'selection' &&
      (authority.owner.kind !== 'shell' || authority.owner.id !== 'header' || authority.nodeId !== nodeId)
    )
      return [];
    const picked = authority.kind === 'selection' ? authority.part?.itemId : undefined;
    if (!picked && old === undefined) return [];
    return placementItems(def, node, 'links')
      .filter((item) => (!picked || item.id === picked) && (old === undefined || item.label === old))
      .map((item) => ({ nodeId, item }));
  });
  if (matches.length !== 1) return select;
  const { nodeId, item } = matches[0];
  if (header.nodes[nodeId].locked) return { summary: 'The header is locked. Nothing changed.' };
  if (item.label === value) return { summary: 'The menu link already has that label. Nothing changed.' };
  return {
    operation: {
      type: 'instance.setProp',
      owner: { kind: 'shell', id: 'header' },
      nodeId,
      prop: 'links',
      itemId: item.id,
      field: 'label',
      value
    },
    summary: 'Changed the shared menu label from “' + item.label + '” to “' + value + '”.'
  };
}

// A partial edit is a splice, never a new value for the entire field.
// Missing or repeated text needs clarification, not a guessed occurrence.
function spliceOnce(previous: string, old: string, next: string, word: boolean) {
  const start = previous.indexOf(old);
  if (start < 0 || previous.lastIndexOf(old) !== start) return;
  const left = previous.slice(0, start);
  const right = previous.slice(start + old.length);
  if (word && (/[\p{L}\p{N}_]$/u.test(left) || /^[\p{L}\p{N}_]/u.test(right))) return;
  return left + next + right;
}

const counts =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(
    ' '
  );
function count(s: string) {
  return /^(?:0|[1-9]\d{0,5})$/.test(s) ? Number(s) : counts.indexOf(s);
}

// Only change a count attached to the same noun. Keep the site's spelling
// convention even when the request used digits for a number written in words.
function replaceCount(previous: string, old: string, next: string, noun: string) {
  const from = count(old);
  const to = count(next);
  if (from < 0 || to < 0) return;
  const matches = [...previous.matchAll(/(?<![\w.,-])([a-z]+|\d+) (?=([a-z]+)\b)/gi)];
  const found = matches.filter((m) => count(m[1].toLowerCase()) === from && m[2].toLowerCase() === noun);
  if (found.length !== 1) return;
  const [match] = found;
  const source = match[1];
  const replacement = /^\d/.test(source) ? String(to) : (counts[to] ?? String(to));
  const value = /^[A-Z]/.test(source) ? replacement[0].toUpperCase() + replacement.slice(1) : replacement;
  return previous.slice(0, match.index) + value + previous.slice(match.index + source.length);
}

function containsWords(text: string, phrase: string) {
  return (' ' + text.toLowerCase().replace(/[^a-z]+/g, ' ') + ' ').includes(' ' + phrase + ' ');
}

const clarify = { summary: 'Select the text to change and give its exact current wording. Nothing changed.' };

// Remove only a trailing preservation instruction. If it contains another
// edit, leave the whole request to the regular conversation.
function singleInstruction(words: string) {
  const suffix = /(?:[.,] | (?:but |and )?)(?:keep|leave|preserve|without changing|preserving) ([a-z ]+)$/.exec(words);
  if (!suffix) return words;
  if (/\b(?:set|change|replace|add|rename|update|move|delete|remove|rewrite|instead|except|then|also|not)\b/.test(suffix[1])) return;
  const instruction = words.slice(0, suffix.index);
  if (/\b(?:menu|navigation|header)\b/.test(instruction) && /\b(?:menu|navigation|header)\b/.test(suffix[1])) return;
  return instruction;
}

function menuRequest(words: string) {
  return (
    /^(?:change|rename|set|update) (?:the )?(?:(?:menu|navigation|header) (?:item|link|label|menu label) @|@ (?:menu|navigation|header) (?:item|link|label)) to @$/.test(
      words
    ) ||
    /^(?:change|rename) @ to @ in the (?:shared )?(?:menu|navigation|header)$/.test(words) ||
    /^(?:change|update) the (?:main )?(?:menu|navigation) so @ reads @$/.test(words) ||
    /^in the (?:shared )?header(?: navigation)?, (?:rename|change) the @ link to @$/.test(words)
  );
}

export function localCopyChange(state: ProjectState, authority: Authority, request: string): Plan | undefined {
  if (request.length > 600 || request.includes('@') || maskCode(request) !== request) return;
  const quotes = fieldQuotes(request);
  if (quotes.length > 2 || quotes.some((q) => !q.value || q.value !== request.slice(q.start + 1, q.end - 1))) return;
  let masked = request;
  for (const q of [...quotes].reverse()) masked = masked.slice(0, q.start) + '@' + masked.slice(q.end);
  const words = singleInstruction(
    masked
      .toLowerCase()
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/^please /, '')
      .replace(/[.!]$/, '')
  );
  if (!words) return;
  const values = quotes.map((q) => q.value);
  const selectedHeader = authority.kind === 'selection' && authority.owner.kind === 'shell' && authority.owner.id === 'header';
  if (
    authority.kind === 'page' &&
    /^(?:(?:can|could) you )?rename the [a-z ]+ link in the (?:main |shared )?(?:menu|navigation) to @\??$/.test(words)
  )
    return menuLabel(state, authority, undefined, values[0]);
  if (menuRequest(words)) return menuLabel(state, authority, values[0], values[1]);
  if (selectedHeader && /^(?:change this label|rename the link in the header) to @$/.test(words))
    return menuLabel(state, authority, undefined, values[0]);

  const heading = /^replace(?: just| only)?(?: the (?:word|phrase))? @ in this heading with @$/.test(words);
  const prefix = /^(?:add|insert) @ at the (?:start|beginning) of the (?:introduction|intro)$/.test(words);
  const replace =
    /^in the intro(?:duction)?,? (?:replace|change)(?: only| just)? @ (?:with|to) @$/.test(words) ||
    /^(?:replace|change)(?: only| just)? @ (?:with|to) @ in the intro(?:duction)?$/.test(words) ||
    /^change(?: only| just)? the [a-z ]+ in the intro(?:duction)? from @ to @$/.test(words);
  const quantity =
    /^the (?<subject>[a-z ]+) now has (?<next>\w+) (?<noun>[a-z]+) instead of (?<old>\w+)\. update the introduction(?: on the (?<page>[a-z ]+) page)?$/.exec(
      words
    )?.groups;
  if (!heading && !prefix && !replace && !quantity) return;
  if (/\b(?:not|except|also|then|delete|remove|rewrite)\b/.test(words)) return;
  const selected = authority.kind === 'selection' && authority.owner.kind === 'page' ? authority : undefined;
  const prop = heading ? 'heading' : 'lead';
  const label = heading ? 'heading' : 'introduction';
  if (heading && !selected) return;
  if (authority.kind !== 'site' && authority.kind !== 'page' && !selected) return;
  const pageId = authority.kind === 'page' ? authority.pageId : selected?.owner.id;
  // Whole site has no implied page. Only an exact, unique title can pick one.
  const pages = pageId
    ? [state.pages[pageId]]
    : Object.values(state.pages).filter((page) => page.title.toLowerCase() === quantity?.subject);
  if (pages.length !== 1 || !pages[0]) return clarify;
  const [page] = pages;
  if (quantity?.page && !containsWords(page.title, quantity.page)) return clarify;
  const node = page.nodes[selected?.nodeId ?? page.rootIds[0]];
  if (node?.kind !== 'instance' || node.locked) return clarify;
  const field = state.components[node.definitionId]?.properties[prop];
  if (field?.type !== 'string' || field.format) return clarify;
  const previous = node.props[prop] ?? field.default;
  if (typeof previous !== 'string' || !previous) return clarify;
  if (quantity && !containsWords(page.title, quantity.subject) && !containsWords(previous, quantity.subject)) return clarify;
  const value = quantity
    ? replaceCount(previous, quantity.old, quantity.next, quantity.noun)
    : prefix
      ? values[0] + ' ' + previous
      : spliceOnce(previous, values[0], values[1], words.includes('the word '));
  if (value === undefined) return clarify;
  if (value === previous) return { summary: 'The ' + label + ' already has that wording. Nothing changed.' };
  return {
    operation: { type: 'instance.setProp', owner: { kind: 'page', id: page.id }, nodeId: node.id, prop, value },
    summary: value.length <= 250 ? 'Updated the ' + label + ' to “' + value + '”.' : 'Updated the ' + label + '.'
  };
}
