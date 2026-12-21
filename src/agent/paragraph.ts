import { maskCode } from '@shared/chat-mentions';
import { withoutQuotedText } from './quoted-text';
import type { EditOperation } from '@shared/ops';
import type { GraphNode, NodeTree, OwnerRef, ProjectState } from '@shared/types';
import { isUntouchedStarterPart } from '@shared/starter-parts';

// A paragraph can be assembled from independently styled words. A full rewrite
// keeps its container and plain spans. Links, anchors, locked layers, bindings
// and non-text content must still be edited individually.
const PLAIN_SPAN = new Set(['id', 'kind', 'tag', 'text', 'name', 'styles', 'startStyles']);

export function inlineParagraph(tree: NodeTree, node: GraphNode) {
  if (node.kind !== 'element' || node.tag !== 'p' || node.locked || node.link || !node.children.length || node.children.length > 32) return;
  const plain: string[] = [];
  let value = '';
  for (const id of node.children) {
    const span = tree.nodes[id];
    if (span?.kind !== 'text' || span.tag !== 'span' || typeof span.text !== 'string' || Object.keys(span).some((k) => !PLAIN_SPAN.has(k)))
      return;
    if (!span.styles && !span.startStyles) plain.push(id);
    value += span.text;
  }
  if (plain.length) return { nodeId: node.id, value, plain, children: node.children };
}

/** One reviewed batch. A line break in a span isn't a paragraph, so keep a real
 * paragraph for each block, with the original container's styling inherited. */
export function replaceInlineParagraph(
  owner: OwnerRef,
  group: NonNullable<ReturnType<typeof inlineParagraph>>,
  text: string
): EditOperation[] | undefined {
  const blocks = text.split(/\r?\n[ \t]*\r?\n(?:\s*\r?\n)*/u);
  if (blocks.some((b) => !b.trim()) || blocks.length > group.plain.length) return;
  const keep = group.plain.slice(0, blocks.length);
  const ops: EditOperation[] = [];
  if (blocks.length > 1) ops.push({ type: 'node.setContent', owner, nodeId: group.nodeId, field: 'tag', value: 'div' });
  keep.forEach((nodeId, index) => {
    if (blocks.length > 1) ops.push({ type: 'node.setContent', owner, nodeId, field: 'tag', value: 'p' });
    ops.push(
      { type: 'node.setContent', owner, nodeId, field: 'text', value: blocks[index] },
      { type: 'node.rename', owner, nodeId, name: 'Text' }
    );
  });
  for (const nodeId of group.children) if (!keep.includes(nodeId)) ops.push({ type: 'node.remove', owner, nodeId });
  return ops;
}

interface RequestedCopy {
  section: string;
  nodeId: string;
  field: 'text' | 'paragraph';
  original: string;
  label: string;
  clear?: true;
  removeNames?: string[];
}

const instruction = (request: string) => withoutQuotedText(maskCode(request));

function editObjects(request: string) {
  // Look at the object of a positive edit, not copy being supplied ("replace
  // the heading with a quote") or a preservation clause ("leave the quote").
  return request.split(/[.!?;\n]|\bbut\b/i).flatMap((c) => {
    const object = c.split(/\b(?:keep|leave|preserve|except|without|avoid|don['’]t|not|never)\b/i)[0];
    return [
      ...object.matchAll(
        /\b(replace|rewrite|remove|drop|delete|take out|clear|change)\s+(.+?)(?=\s*\b(?:replace|rewrite|remove|drop|delete|take out|clear|change|with|to)\b|$)/gi
      )
    ];
  });
}

const TWO_PARAGRAPHS = /\b(?:two|2)\s+(?:(?:short|brief|new|distinct)\s+)*paragraphs\b/i;

/** Only include the opening when the author wants to change it. A rewrite
 * of the story alone must leave the introduction and heading alone. */
export function requestedOpening(request: string) {
  request = instruction(request);
  const objects = editObjects(request).filter(([, verb]) => /^(?:replace|rewrite|change)$/i.test(verb));
  // "Write a heading" also asks for new words. Only accept a direct
  // object at the start of a request, never "write about the heading".
  const opening = request.match(
    /^\s*(?:(?:could|can|would) you )?(?:please )?write (?:us |me )?(?:(?:the|an?|our) (?:(?:short|brief|new|opening|about) )*)?(headline|heading|h1|title|introduction|intro|lead|supporting text)\b/i
  );
  const subjects = objects.map(([, , text]) => text.replace(/\b(?:team|staff) (?:intro(?:duction)?|lead)\b/gi, ''));
  if (opening) subjects.push(opening[1]);
  const preserve = request.match(/\b(?:keep|leave|preserve|except|without|avoid|don['’]t|not|never)\b[^.!?;\n]*/gi) ?? [];
  const wants = (field: RegExp) => subjects.some((text) => field.test(text)) && !preserve.some((text) => field.test(text));
  const heading = wants(/\b(?:headline|heading|h1|title)\b/i);
  const intro = /\b(?:introduction|intro|lead|opening paragraph|supporting text)\b/i;
  const lead = wants(intro);
  // A paired rewrite of the opening and story can use one paragraph in each.
  // An explicit request to keep the lead takes priority.
  const pair = heading && TWO_PARAGRAPHS.test(request) && !preserve.some((text) => intro.test(text));
  return { heading, lead: lead || pair };
}

/** Once every field in a page rewrite is committed, a copy-only request can
 * go straight to its report. Leave the rest of the menu for additional work.
 * A preservation clause doesn't request a change to a photo or its layout. */
export function copyOnly(request: string) {
  const actions = instruction(request)
    .split(/[.!?;\n]|\bbut\b/i)
    .map((clause) => clause.replace(/\b(?:keep|leave|preserve)\b[^,]*$/i, ''))
    .join(' ');
  return (
    !!editObjects(actions).length &&
    !/\b(?:add|insert|make|create|move|sort|check|review|verify|show|preview|also|set|give|save|copy|duplicate|hide|delete|open|styles?|colou?rs?|images?|photos?|alt|captions?|links?|buttons?|layout|pages?|headings|titles|footer|menu|description|seo|fonts?|columns?|phone|tablets?|desktop)\b/i.test(
      actions
    )
  );
}

/** A team introduction can be nine styled layers and the line that follows it can
 * be another branch of the same section. Identify the text the author explicitly
 * asked to replace. This is a reminder, never permission to edit or remove it. */
export function requestedCopy(page: NodeTree, request: string): RequestedCopy[] {
  const clauses = editObjects(instruction(request));
  if (!clauses.length) return [];
  const names = clauses.find(([, , words]) =>
    /\b(?:(?:team|staff) (?:story|names|paragraph|introduction)|(?:old|sample|starter|example|placeholder|their|the|all|people[’']s) names)\b/i.test(
      words
    )
  );
  const quote = clauses.find(([, , words]) =>
    /\b(?:pull[- ]?)?quote\b(?!\s+(?:button|form|link|marks?|request|page))|(?:^|\s)quotation\b/i.test(words)
  );
  const clears = (clause: RegExpMatchArray | undefined) => clause && /^(?:remove|drop|delete|take out|clear)$/i.test(clause[1]);
  const clear = clears(quote);
  const removeNames = clauses.some((match) => clears(match) && /\bnames\b/i.test(match[2])) || replaceSamplePassage(request);
  if (!names && !quote) return [];

  const groups: RequestedCopy[] = [];
  const lines: RequestedCopy[] = [];
  const seen = new Set<string>();
  function visit(section: string, nodeId: string) {
    if (seen.has(nodeId)) return;
    seen.add(nodeId);
    const node = page.nodes[nodeId];
    if (!node || node.locked || ('link' in node && node.link)) return;
    if (node.kind === 'element') {
      const group = names && inlineParagraph(page, node);
      if (group) {
        const names = group.children.flatMap((id) => {
          const layer = page.nodes[id];
          return layer.kind === 'text' && /\bname$/i.test(layer.name ?? '') && typeof layer.text === 'string' && layer.text.trim()
            ? [layer.text.trim()]
            : [];
        });
        if (names.length >= 2)
          groups.push({
            section,
            nodeId,
            field: 'paragraph',
            original: group.value,
            label: 'the paragraph with the names',
            ...(removeNames ? { removeNames: names } : {})
          });
      }
      for (const child of node.children) visit(section, child);
    } else if (quote && node.kind === 'text' && node.tag === 'p' && !node.rich && typeof node.text === 'string' && node.text.trim())
      lines.push({
        section,
        nodeId,
        field: 'text',
        original: node.text,
        label: 'the separate line of text',
        ...(clear ? { clear: true as const } : {})
      });
  }
  for (const root of page.rootIds) visit(root, root);
  // An ambiguous match leaves the choice with the author. An unlabelled line is
  // only a candidate when it is the sole text beside the named paragraph.
  const group = groups.length === 1 ? groups[0] : undefined;
  const named = lines.filter((t) => /\bquote\b/i.test(page.nodes[t.nodeId].name ?? '') || request.includes(t.original));
  const possible = named.length ? named : lines.filter((t) => group && t.section === group.section && t.original.length <= 160);
  return [...(group ? [group] : []), ...(possible.length === 1 ? possible : [])];
}

/** A request for two paragraphs replacing the sample names and quote
 * together. A separately requested quote or any supplied wording needs
 * its own decision. An actual starter check is still required. */
export function replaceSamplePassage(request: string) {
  if (request !== instruction(request) || !TWO_PARAGRAPHS.test(request) || request.match(/\bquote\b/gi)?.length !== 1) return false;
  return request
    .split(/[.!?;\n]/)
    .some((clause) =>
      /^\s*(?:please )?replace (?:the )?(?:starter|sample|placeholder|example) (?:team |staff )?names(?:,? (?:and )?roles)?,? and (?:the )?(?:pull )?quote(?: together| as part of (?:it|this|the rewrite))?\s*$/i.test(
        clause
      )
    );
}

/** A fresh subject supplied for an untouched starter can stand on its own.
 * Keep the old words available when revising the author's writing or when
 * the prompt asks for a change of tone and supplies no replacement facts. */
export function starterRewrite(state: ProjectState, pageId: string, request: string, copy?: RequestedCopy[]) {
  const page = state.pages[pageId];
  if (
    !page ||
    !copyOnly(request) ||
    !requestedOpening(request).lead ||
    !/\b(?:about|describing|explaining|focused on)\s+[\p{L}\p{N}]+(?:\s+[\p{L}\p{N}]+){2}/iu.test(instruction(request))
  )
    return;
  const targets = copy ?? requestedCopy(page, request);
  if (!targets.some((target) => target.field === 'paragraph' && target.removeNames?.length)) return;
  const ids = new Set([page.rootIds[0], ...targets.map((t) => t.section)]);
  if ([...ids].every((nodeId) => isUntouchedStarterPart(state, { kind: 'section', pageId, nodeId }))) return ids;
}

const normalized = (s: string) => s.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
const wordsOf = (text: string) =>
  ' ' +
  normalized(text)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim() +
  ' ';
export const includesName = (text: string, name: string) => wordsOf(text).includes(wordsOf(name));
export const sameWords = (a: string, b: string) => wordsOf(a) === wordsOf(b);

/** Check the saved words. A leading newline isn't a rewrite, and shortening
 * a quotation doesn't clear it. A repeated introduction isn't a second paragraph. */
export function remainingCopy(start: NodeTree, current: NodeTree, request: string) {
  const pending: Array<{
    section: string;
    nodeId: string;
    field: RequestedCopy['field'] | 'heading' | 'lead';
    label: string;
    reason: string;
  }> = [];
  const targets = requestedCopy(start, request);
  if (!targets.length) return pending;
  // A focused read followed by individual edits can bypass the combined form.
  // Check the same opening fields, including an empty introduction never filled.
  const first = start.nodes[start.rootIds[0]];
  const saved = current.nodes[first?.id];
  if (
    targets.some((t) => t.field === 'paragraph') &&
    first?.kind === 'instance' &&
    saved?.kind === 'instance' &&
    first.definitionId === saved.definitionId &&
    !first.locked
  ) {
    const opening = requestedOpening(request);
    for (const field of ['heading', 'lead'] as const) {
      const original = first.props[field],
        text = saved.props[field];
      if (!opening[field] || typeof original !== 'string' || typeof text !== 'string') continue;
      if (!normalized(text) || normalized(text) === normalized(original)) {
        pending.push({
          section: first.id,
          nodeId: first.id,
          field,
          label: field === 'heading' ? 'the opening heading' : 'the introduction',
          reason: !normalized(text) ? 'The replacement is missing.' : 'The wording is unchanged.'
        });
      }
    }
  }
  for (const target of targets) {
    const { field, nodeId, original, clear } = target;
    const node = current.nodes[nodeId];
    if (!node) continue;
    if (field === 'text') {
      if (node.kind !== 'text' || typeof node.text !== 'string') continue;
      const text = normalized(node.text);
      if (clear && text) pending.push({ ...target, reason: 'The line to remove is still there.' });
      else if (text === normalized(original)) pending.push({ ...target, reason: 'The wording is unchanged.' });
      continue;
    }
    const group = inlineParagraph(current, node);
    const blocks = !group && node.kind === 'element' && node.tag === 'div' ? node.children.map((id) => current.nodes[id]) : [];
    const value =
      group?.value ??
      (blocks.length && blocks.every((n) => n?.kind === 'text' && n.tag === 'p' && typeof n.text === 'string')
        ? blocks.map((n) => (n.kind === 'text' ? n.text : '')).join(' ')
        : undefined);
    if (value === undefined) continue;
    const text = normalized(value);
    if (text === normalized(original)) pending.push({ ...target, reason: 'The wording is unchanged.' });
    else if (target.removeNames?.some((name) => includesName(text, name)))
      pending.push({ ...target, reason: 'The new wording still includes a name you asked to remove.' });
    else if (TWO_PARAGRAPHS.test(instruction(request))) {
      const repeated = current.rootIds.some((id) => {
        const root = current.nodes[id];
        return root.kind === 'instance' && typeof root.props.lead === 'string' && normalized(root.props.lead) === text;
      });
      if (repeated) pending.push({ ...target, reason: 'It repeats the introduction. Write a distinct second paragraph.' });
    }
  }
  return pending;
}
