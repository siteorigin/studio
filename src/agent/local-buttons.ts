/** A button is often described by the words on it. The section title alone can
 * send a small model to a different button, especially when both are banners. */
import type { EditOperation } from '@shared/ops';
import { isUntouchedStarterPart } from '@shared/starter-parts';
import type { InstanceNode, ProjectState } from '@shared/types';
import { fieldQuotes, quotedLabels, quotes } from './quoted-text';
import { copyOnly, requestedCopy, starterRewrite } from './paragraph';
import { libraryImage } from './asset-tools';

// The local editor cannot see the canvas. The description on the placement
// can distinguish two pictures even when they share a library asset.
const PHOTO_REQUEST =
  /(?:^|[^\p{L}])(?:alt(?:[- ]?text)?|photos?|photographs?|pictures?|images?|imagens?|imágenes|fotos?|fotografías?|bild(?:er)?|immagin[ei]|afbeelding(?:en)?|isithombe|izithombe)(?!\p{L})|照片|图片|圖片|图像|画像|写真|사진|이미지/iu;

/** A no-op is evidence of the stored destination, not of what the author intended. */
export function unchangedLink(target: string, destination: string) {
  return {
    changed: false,
    target,
    destination,
    note: 'This link already points there. Check the button and destination against the request. If they match, confirm the existing link without claiming an edit.'
  };
}

function buttons(state: ProjectState, pageId: string) {
  const page = Object.hasOwn(state.pages, pageId) && state.pages[pageId];
  if (!page) return [];
  return page.rootIds.flatMap((nodeId) => {
    const n = page.nodes[nodeId];
    if (n?.kind !== 'instance') return [];
    const fields = state.components[n.definitionId]?.properties ?? {};
    return Object.entries(fields).flatMap(([field, schema]) => {
      if (schema.type !== 'string' || schema.format || !field.endsWith('Label')) return [];
      const stem = field.slice(0, -5);
      if (fields[stem]?.type !== 'link' && fields[stem + 'Link']?.type !== 'link') return [];
      const label = Object.hasOwn(n.props, field) ? n.props[field] : schema.default;
      // An empty label is still a possible write target. A mistaken edit could expose a dormant button.
      return typeof label === 'string' ? [{ nodeId, field, label }] : [];
    });
  });
}

/** A quoted section after an explicit direction is stronger than a quoted
 * control label. Check it against the chosen destination, never use the
 * words in an instruction to the model. */
export function quotedLinkTarget(text: string) {
  const matches = quotes(text).filter((q) => {
    const prefix = normalize(text.slice(Math.max(0, q.start - 120), q.start));
    return (
      !/\b(?:not|never|except|instead of|don't|don’t)\b/u.test(prefix) &&
      /(?:\b(?:jump|scroll)(?: down| straight)? to|\b(?:directly|straight) to|\b(?:to|at) (?:the )?(?:section|heading)|\b(?:la )?(?:section|rubrique)|\b(?:la )?sección)$/u.test(
        prefix
      )
    );
  });
  return matches.length === 1 ? matches[0].value : undefined;
}

function photos(state: ProjectState, n: InstanceNode) {
  const fields = state.components[n.definitionId]?.properties;
  return Object.entries(n.props).flatMap(([field, value]) => {
    if (
      fields?.[field]?.type !== 'image' ||
      !value ||
      typeof value !== 'object' ||
      !('assetId' in value) ||
      !libraryImage(state, value.assetId) ||
      ('decorative' in value && value.decorative) ||
      !('alt' in value) ||
      typeof value.alt !== 'string' ||
      value.alt.length > 160
    )
      return [];
    const description = value.alt.trim().replace(/\s+/gu, ' ');
    return description ? [[field, description]] : [];
  });
}

/** Reuse the budget of the current page. Never displace a section or show a
 * label from a section missing from the glance. A fresh read is still needed. */
export function withSectionCues(state: ProjectState, glance: Record<string, unknown>, text: string, budget: number, indent?: number) {
  if (typeof glance.id !== 'string' || !Array.isArray(glance.sections)) return glance;
  const names = quotedLabels(text);
  const page = state.pages[glance.id];
  if (!page) return glance;
  const sections: Record<string, unknown>[] = glance.sections;
  const matches = names.size ? buttons(state, glance.id).filter((b) => names.has(b.label)) : [];
  const fits = (candidate: typeof glance) => JSON.stringify(candidate, null, indent).length <= budget;
  let current = sections;
  if (matches.length) {
    const labelled = sections.map((section) => {
      const found = matches.filter((b) => b.nodeId === section.id);
      // Keep button labels at the same depth as the edit tool's props.
      return found.length ? { ...section, props: Object.fromEntries(found.map((b) => [b.field, b.label])) } : section;
    });
    if (fits({ ...glance, sections: labelled })) current = labelled;
  }
  // People often distinguish two placements of the same design by the small
  // label above the heading. Keep quoted button matches first in the budget.
  const nodes = current.map((s) => (typeof s.id === 'string' ? page.nodes[s.id] : undefined));
  const labelled = current.map((section, i) => {
    const n = nodes[i];
    if (n?.kind !== 'instance') return section;
    const field = state.components[n.definitionId]?.properties.eyebrow;
    const value = n.props.eyebrow;
    if (field?.type !== 'string' || field.format || typeof value !== 'string' || value.length > 64) return section;
    const eyebrow = value.trim().replace(/\s+/gu, ' ');
    if (!eyebrow || eyebrow === section.text) return section;
    const repeated = nodes.some((other, j) => i !== j && other?.kind === 'instance' && other.definitionId === n.definitionId);
    return repeated || names.has(eyebrow) ? { ...section, eyebrow } : section;
  });
  if (labelled.some((s, i) => s !== current[i]) && fits({ ...glance, sections: labelled })) current = labelled;
  const copy = requestedCopy(page, text);
  // "Keep the photos" in a rewrite doesn't ask for image descriptions.
  // Repeating them here can turn alt text into the new introduction. The
  // current, complete text follows in read_page, once, with its own IDs.
  const rewrite = copy.length && copyOnly(text);
  if (!rewrite && PHOTO_REQUEST.test(text)) {
    const pictured = current.map((section, i) => {
      const n = nodes[i];
      if (n?.kind !== 'instance') return section;
      const images = photos(state, n);
      return images.length ? { ...section, images: Object.fromEntries(images) } : section;
    });
    // Prefer a complete comparison. Showing only the first photo biases the model towards it.
    if (pictured.some((s, i) => s !== current[i]) && fits({ ...glance, sections: pictured })) current = pictured;
  }
  if (copy.length) {
    const starter = starterRewrite(state, page.id, text, copy);
    const targets = current.map((original) => {
      const section =
        starter &&
        typeof original.id === 'string' &&
        (starter.has(original.id) || isUntouchedStarterPart(state, { kind: 'section', pageId: page.id, nodeId: original.id }))
          ? { id: original.id, starter: true }
          : original;
      const fields = copy.filter((t) => t.section === section.id);
      return fields.length
        ? {
            ...section,
            textToCheck: fields.map(({ nodeId, field, original, clear }) => ({
              nodeId,
              field,
              ...(!rewrite ? { text: original.slice(0, 180) } : {}),
              ...(clear ? { check: 'If this is the requested line to remove, set text to "".' } : {})
            })),
            hint: 'The opening and the story are separate. Call read_page with pageId alone to see both. Then use rewrite_page_copy if offered. Write distinct paragraphs using only the author’s facts.'
          }
        : section;
    });
    if (fits({ ...glance, sections: targets })) current = targets;
  }
  return current === sections ? glance : { ...glance, sections: current };
}

// Number and placement must agree. A heading in the "second event" does
// not necessarily mean the section labelled "Event 02" after a reorder.
function numberedSection(state: ProjectState, nodes: InstanceNode[], request: string) {
  const match = /\b(first|second|third|fourth|fifth|last) ([\p{L}\p{N} -]{2,64}?)(?:['’]s)? (?:heading|title) (?:to|with)$/u.exec(request);
  if (!match) return;
  const [, order, name] = match;
  const numbered = nodes.flatMap((n) => {
    const schema = state.components[n.definitionId]?.properties.eyebrow;
    const label = n.props.eyebrow;
    if (schema?.type !== 'string' || schema.format || typeof label !== 'string' || label.length > 64) return [];
    const parts = /^(.+?)\s+(\d{1,3})$/u.exec(normalize(label));
    return parts && parts[1] === name ? [{ id: n.id, number: Number(parts[2]) }] : [];
  });
  if (numbered.length < 2 || numbered.some(({ number }, i) => number !== i + 1)) return;
  const index = order === 'last' ? numbered.length - 1 : ['first', 'second', 'third', 'fourth', 'fifth'].indexOf(order);
  return numbered[index]?.id;
}

function normalize(text: string) {
  return text.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();
}

function picturedSection(state: ProjectState, nodes: InstanceNode[], request: string) {
  const match =
    /\b(?:heading|title) (?:above|over|below|under|beside|next to) (?:the |a )?(?:photo|picture|image) of (?:the |a |an )?([\p{L}\p{N} -]{5,80}) (?:to|with)$/u.exec(
      request
    );
  if (!match) return;
  const subject = match[1];
  if (subject.split(' ').filter((w) => w.length >= 3).length < 2) return;
  const matches = nodes.filter((n) =>
    photos(state, n).some(([, description]) =>
      (' ' + normalize(description).replace(/[^\p{L}\p{N}-]+/gu, ' ') + ' ').includes(' ' + subject + ' ')
    )
  );
  return matches.length === 1 ? matches[0].id : undefined;
}

// The first quote identifies a section. A request to replace its heading
// must leave the small label above that heading alone. Match only explicit
// instructions so a direct request to rename the label can still go through.
const sectionHeading = [
  /(?:^| )(?:change|set|replace|update|rename) (?:only )?(?:the )?(?:main )?(?:heading|headline|title) (?:of|in|for) (?:the )?(?:section|block)$/u,
  /(?:^| )(?:cambia|sustituye|reemplaza|actualiza) (?:(?:solo|sólo|únicamente) )?el (?:título|encabezado) (?:de la sección|del bloque)$/u,
  /(?:^| )(?:change|remplace|modifie) (?:uniquement )?le titre (?:de la section|du bloc)$/u,
  /(?:^| )(?:mude|altere|substitua|troque) (?:apenas )?o título (?:da sec?ção|do bloco)$/u
];

function replacesSectionLabel(node: InstanceNode, text: string, proposed: unknown) {
  const { eyebrow, heading } = node.props;
  if (typeof eyebrow !== 'string' || typeof heading !== 'string' || !heading.trim() || normalize(heading) === normalize(eyebrow))
    return false;
  const pair = fieldQuotes(text);
  if (pair.length !== 2) return false;
  const [label, replacement] = pair;
  if (!label.value || label.value !== eyebrow.trim() || replacement.value !== proposed || !replacement.value) return false;
  if (!/^(?:to|with|por|a|par|para)$/u.test(normalize(text.slice(label.end, replacement.start)))) return false;
  const prefix = normalize(text.slice(0, label.start));
  return sectionHeading.some((pattern) => pattern.test(prefix));
}

/** A direct heading replacement can name a section by its short label
 * or the description of its photo. A unique conflict calls for another
 * read, never silently redirect the model's edit or quote site text. */
export function misplacedHeading(state: ProjectState, text: string, operations: EditOperation[]) {
  if (operations.length !== 1 || text.length > 400) return;
  const [op] = operations;
  if (op.type !== 'instance.setProp' || op.owner.kind !== 'page' || op.itemId || op.field) return;
  if (op.prop !== 'heading' && op.prop !== 'eyebrow') return;
  const page = state.pages[op.owner.id];
  if (!page?.rootIds.includes(op.nodeId)) return;
  if (op.prop === 'eyebrow') {
    const section = page.nodes[op.nodeId];
    if (section?.kind !== 'instance' || !replacesSectionLabel(section, text, op.value)) return;
    const schema = state.components[section.definitionId]?.properties.heading;
    if (schema?.type !== 'string' || schema.format) return;
    return 'Nothing changed. The quoted section name is the small label above its heading. Keep the label and retry edit_section on this section with field "heading" and the requested text.';
  }
  const pair = quotes(text);
  if (pair.length !== 1 || !pair[0].value || op.value !== pair[0].value) return;
  const request = normalize(text.slice(0, pair[0].start));
  if (!/\b(?:change|set|rename|replace|update)\b/u.test(request) || /\b(?:not|except|keep|leave|ignore|skip|instead)\b/u.test(request))
    return;
  const nodes = page.rootIds.map((id) => page.nodes[id]).filter((n): n is InstanceNode => n?.kind === 'instance');
  const id = numberedSection(state, nodes, request) ?? picturedSection(state, nodes, request);
  if (!id || id === op.nodeId || !/^[\w-]{1,64}$/u.test(id)) return;
  const node = page.nodes[id];
  if (node?.kind !== 'instance' || state.components[node.definitionId]?.properties.heading?.type !== 'string') return;
  return `That heading belongs to a different section. Nothing was applied. Read nodeId ${id} with read_page and check the section against the request before editing.`;
}

// A small revision to an existing heading can land on an unrelated section.
// Treat it as a reason to compare the two, never as permission to retarget.
function headingWords(value: string) {
  return normalize(value).match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
}

function oneWordApart(a: string[], b: string[]) {
  const shorter = Math.min(a.length, b.length);
  if (shorter < 5 || Math.abs(a.length - b.length) > 1) return false;
  let head = 0;
  while (head < shorter && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < shorter - head && a.at(-1 - tail) === b.at(-1 - tail)) tail++;
  return head > 0 && tail > 0 && head + tail === Math.max(a.length, b.length) - 1;
}

export function similarHeadingElsewhere(state: ProjectState, text: string, operations: EditOperation[]) {
  const [op] = operations;
  if (
    operations.length !== 1 ||
    op.type !== 'instance.setProp' ||
    op.owner.kind !== 'page' ||
    op.itemId ||
    op.field ||
    op.prop !== 'heading' ||
    typeof op.value !== 'string'
  )
    return;
  const quoted = quotes(text);
  if (quoted.length !== 1 || quoted[0].value !== op.value) return;
  const next = headingWords(op.value);
  if (next.length < 5) return;
  const page = state.pages[op.owner.id];
  if (!page?.rootIds.includes(op.nodeId)) return;
  function heading(id: string) {
    const node = page.nodes[id];
    if (node?.kind !== 'instance') return;
    const field = state.components[node.definitionId]?.properties.heading;
    const value = node.props.heading;
    if (field?.type === 'string' && !field.format && typeof value === 'string' && value.trim() && value.length <= 160) return value;
  }
  const previous = heading(op.nodeId);
  if (!previous || normalize(previous) === normalize(op.value) || oneWordApart(headingWords(previous), next)) return;
  const instruction = text.slice(0, quoted[0].start) + ' ' + text.slice(quoted[0].end);
  if (normalize(instruction).includes(normalize(previous))) return;
  let other;
  for (const id of page.rootIds) {
    if (id === op.nodeId) continue;
    const value = heading(id);
    if (!value || !oneWordApart(headingWords(value), next)) continue;
    if (other || !/^[\w-]{1,64}$/u.test(id)) return;
    other = { id, value };
  }
  if (other) return { previous, proposed: op.value, other, page: page.title, section: page.rootIds.indexOf(op.nodeId) + 1 };
}

/** A list item copied into both columns can mean the model has confused
 * two neighbouring lists. Only ask for another read if the author quoted
 * a unique heading from a different list and supplied the new copy once. */
export function misplacedListEntry(state: ProjectState, text: string, operations: EditOperation[]) {
  if (operations.length !== 1) return;
  const [op] = operations;
  if (
    op.type !== 'instance.listInsert' ||
    op.owner.kind !== 'page' ||
    typeof op.item?.value !== 'string' ||
    op.item.label !== op.item.value
  )
    return;
  const pair = quotes(text);
  if (pair.length !== 2 || !pair[0].value || !pair[1].value || pair[1].value !== op.item.value) return;
  const heading = normalize(pair[0].value);
  if (heading === normalize(pair[1].value)) return;
  const page = state.pages[op.owner.id];
  if (!page?.rootIds.includes(op.nodeId)) return;
  const matches = page.rootIds.filter((id) => {
    const item = page.nodes[id];
    return item?.kind === 'instance' && typeof item.props.heading === 'string' && normalize(item.props.heading) === heading;
  });
  const [id] = matches;
  if (matches.length !== 1 || id === op.nodeId || !/^[\w-]{1,64}$/u.test(id)) return;
  const node = page.nodes[id];
  if (node.kind !== 'instance') return;
  const fields = state.components[node.definitionId]?.properties;
  const lists = Object.entries(fields ?? {}).filter(([, field]) => field.type === 'list' && !field.feed);
  if (!lists.length) return;
  const reason = `The value and label repeat the same text in a different section from the quoted heading. Nothing was applied. Read nodeId ${id} with read_page`;
  const check = reason + ' and check its list fields before inserting the item.';
  // Repeating the rejected fields on the right node is a common second error.
  // Offer a shape only for an unambiguous list with a single text field.
  const [key, list] = lists[0];
  if (lists.length !== 1 || list.type !== 'list' || Object.hasOwn(node.listSources ?? {}, key)) return check;
  const cells = Object.entries(list.fields);
  if (cells.length !== 1) return check;
  const [cell, spec] = cells[0];
  const name = /^[a-zA-Z][a-zA-Z0-9_]{0,63}$/u;
  if (!name.test(key) || !name.test(cell) || spec.type !== 'string' || spec.format) return check;
  return (
    reason +
    `. Check the heading. For that list use edit_section with action "insert", field "${key}" and just values.${cell}. Do not reuse the previous fields.`
  );
}

/** A link suggestion sometimes turns into a label or heading replacement
 * after a rejected field. Do not turn an inferred project address into page
 * copy. Keep literal text supplied by the author and genuine link edits. */
export function misplacedDestination(state: ProjectState, text: string, operations: EditOperation[]) {
  for (const op of operations) {
    if (
      op.type !== 'instance.setProp' ||
      op.owner.kind !== 'page' ||
      op.itemId ||
      op.field ||
      typeof op.value !== 'string' ||
      (op.prop !== 'heading' && !op.prop.endsWith('Label'))
    )
      continue;
    const value = op.value.trim();
    if (!value || text.includes(value)) continue;
    const address = value.split('#', 1)[0];
    if (!address || (!Object.hasOwn(state.pages, value) && !Object.values(state.pages).some((p) => p.route === address))) continue;
    const node = state.pages[op.owner.id]?.nodes[op.nodeId];
    if (node?.kind !== 'instance') continue;
    const schema = state.components[node.definitionId]?.properties[op.prop];
    if (schema?.type !== 'string' || schema.format) continue;
    return 'That would replace visible text with a page address or ID. Nothing was applied. Read the intended section and check its link field. If the link already points there, leave it unchanged.';
  }
}

function buttonRename(text: string) {
  const pair = fieldQuotes(text);
  if (pair.length !== 2) return;
  const [old, next] = pair;
  if (!old.value || !next.value || old.value === next.value) return;
  const between = text.slice(old.end, next.start).trim();
  if (!/^(?:(?:link |button )?(?:label|text) )?(?:to|with|→|->|por|par|durch|zu|na|改为|改成)$/iu.test(between)) return;
  const command = /^(?:(?:in|on) (?:the )?([\p{L}\p{N} '-]{1,80}), )?(?:please )?(?:change|replace|update|rename|set)(?: the)?$/iu.exec(
    text.slice(0, old.start).trim()
  );
  const keep =
    !!command &&
    /^[.,!]?\s*(?:and )?(?:keep|leave) (?:its|the) (?:current |existing )?(?:destination|link|url)(?: unchanged| as it is| alone)?[.!]?$/iu.test(
      text.slice(next.end).trim()
    );
  return { old: old.value, text: next.value, keep, location: command?.[1] };
}

/** A label-only edit must not activate a dormant button. Identify a
 * unique existing label, then require a current read before offering it. */
export function preservedButton(state: ProjectState, pageId: string, text: string) {
  const rename = buttonRename(text);
  if (!rename?.keep) return;
  if (rename.location) {
    const title = state.pages[pageId]?.title;
    if (!title) return;
    const location = normalize(rename.location);
    if (![title, title + ' page', title + ' banner', title + ' hero'].some((name) => normalize(name) === location)) return;
  }
  const matches = buttons(state, pageId).filter((b) => b.label === rename.old);
  if (matches.length !== 1) return;
  const [button] = matches;
  if (state.pages[pageId].nodes[button.nodeId].locked) return;
  return { ...button, text: rename.text };
}

/** Handle only a direct quoted replacement. Leave other instructions and
 * ambiguous labels to the ordinary read and edit checks. Never retarget a write. */
export function misplacedButton(state: ProjectState, text: string, operations: EditOperation[], revised = false) {
  const rename = buttonRename(text);
  if (!rename) return;
  for (const op of operations) {
    if (op.type !== 'instance.setProp' || op.owner.kind !== 'page' || op.itemId || op.field) continue;
    if (rename.keep && !revised) {
      const node = state.pages[op.owner.id]?.nodes[op.nodeId];
      if (node?.kind === 'instance' && state.components[node.definitionId]?.properties[op.prop]?.type === 'link') {
        const button = preservedButton(state, op.owner.id, text);
        return button ? buttonReadHint(button) : 'Keep the existing destination. Nothing was applied. Change only the requested label.';
      }
    }
    if (op.value !== rename.text) continue;
    const page = buttons(state, op.owner.id);
    const current = page.find((b) => b.nodeId === op.nodeId && b.field === op.prop);
    if (!current || current.label === rename.old) continue;
    const source = page.filter((b) => b.label === rename.old);
    if (source.length === 1)
      return `That would rename a different button. Nothing was applied. Read nodeId ${source[0].nodeId} with read_page and check its ${source[0].field} against the requested wording.`;
  }
}

export function buttonReadHint(button: { nodeId: string; field: string }) {
  return `Keep the destination unchanged. Nothing was applied. Use read_page with nodeId ${button.nodeId} and check its ${button.field} before changing the label.`;
}
