/** A short instruction about one line of a component. An exact replacement
 * can use the same defaults the editor and read_component show, without
 * asking a small model to reconstruct a node ID or retype the new words. */
import { bindingSites } from '@engine/schema';
import { maskCode } from '@shared/chat-mentions';
import type { EditOperation } from '@shared/ops';
import type { ComponentDefinition } from '@shared/types';
import { componentTextNodes } from './component-text';
import { fieldQuotes } from './quoted-text';

function plain(text: unknown): text is string {
  return typeof text === 'string' && !!text && text.trim() === text && text.length <= 160 && !/[\p{Cc}\p{Cf}<>“”]/u.test(text);
}

const subject = /^(?:(?:this|the|its) )?(heading|headline|title|paragraph|words|text|wording|copy|message|label)(?: in this component)?$/;
function instruction(request: string) {
  if (request.length > 560 || request !== maskCode(request)) return;
  const quoted = fieldQuotes(request);
  if (!quoted.length || quoted.length > 2 || quoted.some((q) => !plain(q.value) || request.slice(q.start + 1, q.end - 1) !== q.value))
    return;
  // Only grammar outside the quotes is case or space insensitive.
  const words = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
  const first = quoted[0];
  const last = quoted.at(-1)!;
  const prefix = words(request.slice(0, first.start)).replace(/^(?:(?:can|could|would) you )?(?:please )?/, '');
  const suffix = words(request.slice(last.end))
    .replace(/[.!?]$/, '')
    .replace(/^[.!,] ?|^(?:and|but) /, '');
  if (
    suffix &&
    suffix !== 'please' &&
    suffix !== 'nothing else' &&
    !/^everywhere this (?:component|design) appears$/.test(suffix) &&
    !/^(?:keep|leave|preserve) (?:(?:the|its|all) )?(?:rest|everything else|styles?|styling|appearance|colou?rs?)(?: (?:unchanged|as is|alone|exactly the same))?$/.test(
      suffix
    ) &&
    !/^without changing (?:its|the) (?:style|appearance)$/.test(suffix)
  )
    return;

  const command = /^(?:change|update|set|edit|replace|rename|switch)(?: (?:only|just))?(?: (.+))?$/;
  if (quoted.length === 2) {
    const join = words(request.slice(first.end, last.start));
    if (prefix === 'use' && /^(?:instead of|in place of)$/.test(join)) return { previous: last.value, value: first.value };
    const action = command.exec(prefix.replace(/ from$/, ''));
    if (!action || !/^(?:to|with|→|->)$/.test(join)) return;
    const noun = action[1] && subject.exec(action[1])?.[1];
    if (action[1] && !noun) return;
    return { previous: first.value, value: last.value, noun };
  }
  const action = command.exec(prefix);
  const what =
    action?.[1]?.match(/^(.+) (?:to|to read|to say|with)$/)?.[1] ??
    /^(?:make|i want|i need) (.+?) (?:to )?(?:say|read)$/.exec(prefix)?.[1] ??
    /^(.+) (?:should|must) (?:say|read)$/.exec(prefix)?.[1];
  const noun = what && subject.exec(what)?.[1];
  if (noun) return { value: first.value, noun };
}

/** An instruction with additional context may still go through the model.
 * If it copied the new words exactly but chose the wrong text layer, stop
 * the batch and let it read the design. Never silently redirect a write. */
export function misplacedComponentText(def: ComponentDefinition, request: string, operations: EditOperation[]) {
  if (!def?.tree || request.length > 2000) return false;
  const quoted = fieldQuotes(request);
  if (quoted.length !== 2) return false;
  const join = request.slice(quoted[0].end, quoted[1].start).trim().toLowerCase();
  const reversed = /^(?:instead of|in place of)$/.test(join);
  if (!reversed && !/^(?:to|with|→|->)$/.test(join)) return false;
  const [previous, next] = reversed ? [quoted[1], quoted[0]] : quoted;
  if (!previous.value || previous.value === next.value) return false;
  let rows: ReturnType<typeof componentTextNodes> | undefined;
  for (const op of operations) {
    if (
      op.type !== 'node.setContent' ||
      op.owner.kind !== 'component' ||
      op.owner.id !== def.id ||
      (op.field !== 'text' && op.field !== 'label') ||
      op.value !== next.value
    )
      continue;
    rows ??= componentTextNodes(def, def.tree);
    if (rows.some((r) => r.text === previous.value) && !rows.some((r) => r.nodeId === op.nodeId && r.text === previous.value)) return true;
  }
  return false;
}

export function componentLineChoices(def: ComponentDefinition, request: string) {
  const edit = instruction(request);
  if (
    !edit ||
    def.kind !== 'managed' ||
    def.owner !== 'project' ||
    !def.tree ||
    Object.keys(def.variantAxes ?? {}).length ||
    Object.keys(def.state ?? {}).length
  )
    return;
  // Stay on ordinary text. A conditional, repeated, linked or rich layer may
  // show something different from its default or have a destination to change.
  const nodes = Object.values(def.tree.nodes);
  if (
    nodes.some(
      (n) =>
        n.locked ||
        n.when ||
        n.unless ||
        !['element', 'text', 'image', 'icon', 'divider'].includes(n.kind) ||
        (n.kind === 'element' && (n.link || n.action))
    )
  )
    return;
  const rows = componentTextNodes(def, def.tree);
  if (!rows.length || rows.length > 8) return;
  const sites = bindingSites(def);
  const choices = [];
  for (const [i, row] of rows.entries()) {
    if (row.rich || !plain(row.text) || typeof row.tag !== 'string') return;
    const heading = /^h[1-6]$/.test(row.tag);
    if (edit.previous !== undefined && row.text !== edit.previous) continue;
    if (edit.noun === 'paragraph' && row.tag !== 'p') continue;
    if (['heading', 'title', 'headline'].includes(edit.noun ?? '') && !heading) continue;
    if (row.binding) {
      if (!('$prop' in row.binding) || row.binding.field !== undefined) return;
      const key = row.binding.$prop;
      const prop = def.properties[key];
      if (prop?.type !== 'string' || prop.format) return;
      if (sites.some((s) => '$prop' in s.binding && s.binding.$prop === key && (s.node.id !== row.nodeId || s.field !== 'text')))
        return {
          notice: 'That wording is shared by more than one field. Open the component properties to check which uses should change.'
        };
      if (prop.maxLength !== undefined && edit.value.length > prop.maxLength)
        return { notice: 'The new text is longer than this field allows. Try a shorter line.' };
    }
    const kind = heading ? 'Heading' : row.tag === 'p' ? 'Paragraph' : 'Text';
    const label = kind + ' ' + (i + 1) + ', ' + row.text;
    choices.push({ nodeId: row.nodeId, previous: row.text, bound: !!row.binding, label });
  }
  if (!choices.length) return { notice: 'I couldn’t find a matching line in this component. Check the original text or select the layer.' };
  return { choices, value: edit.value };
}
