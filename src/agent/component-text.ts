/** A design's own text, in the same order as its structure. The default and
 * a placement's choice are separate values, even when they have the same words. */
import {
  isBinding,
  type Binding,
  type TextNode,
  type PropSchema,
  type ComponentDefinition,
  type InstanceNode,
  type NodeTree,
  type OwnerRef
} from '@shared/types';
import { propBindingSchema, propBindingValue } from '@shared/bindings';
import { richTextToPlain, toRichText } from '@shared/richtext';
import { documentOrder, STRUCTURE_CHARS } from './context';

interface Words {
  binding?: Binding;
  rich?: true;
  text?: string;
  excerpt?: string;
  type?: PropSchema['type'];
}
interface TextLayer extends Words {
  nodeId: string;
  field: 'text' | 'label';
  tag?: TextNode['tag'];
  uses?: number;
  override?: Words;
}

function words(value: unknown, rich: boolean): Words {
  if (isBinding(value)) return { binding: value };
  if (rich) return value === undefined ? { rich: true } : { rich: true, excerpt: excerpt(richTextToPlain(toRichText(value))) };
  if (typeof value !== 'string') return {};
  return value.length > 240 ? { excerpt: excerpt(value) } : { text: value };
}

// Never present a shortened or flattened value as an exact replacement target.
function excerpt(text: string) {
  return Array.from(text.slice(0, 320)).slice(0, 160).join('');
}

export function componentTextNodes(def: ComponentDefinition, tree: NodeTree, instance?: InstanceNode) {
  const rows = documentOrder(tree).flatMap<TextLayer>((nodeId) => {
    const n = tree.nodes[nodeId];
    if (n?.kind !== 'text' && n?.kind !== 'link') return [];
    const field = n.kind === 'text' ? 'text' : 'label';
    const value = n.kind === 'text' ? n.text : n.label;
    const binding = isBinding(value) ? value : undefined;
    const prop = binding && '$prop' in binding ? binding : undefined;
    const schema = prop && propBindingSchema(def.properties, prop);
    const rich = (n.kind === 'text' && !!n.rich) || schema?.type === 'richtext';
    const current = binding ? schema?.default : value;
    const result = schema && schema.type !== 'string' && !rich ? { type: schema.type } : words(current, rich);
    const choice = instance && prop && Object.hasOwn(instance.props, prop.$prop) ? instance.props[prop.$prop] : undefined;
    const override = prop && choice !== undefined ? words(isBinding(choice) ? choice : propBindingValue(choice, prop), rich) : undefined;
    return [
      {
        nodeId,
        field,
        ...(n.kind === 'text' ? { tag: n.tag } : {}),
        ...(binding ? { binding } : {}),
        ...result,
        ...(override ? { override } : {})
      }
    ];
  });
  // Multiple layers can share the same default. Count across all pages of results.
  const key = (r: TextLayer) => (r.binding && '$prop' in r.binding ? JSON.stringify([r.binding.$prop, r.binding.field]) : undefined);
  const counts = new Map<string, number>();
  for (const row of rows) {
    const k = key(row);
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return rows.map((r) => {
    const uses = counts.get(key(r) ?? '') ?? 0;
    return uses > 1 ? { ...r, uses } : r;
  });
}

export function componentTextPage(def: ComponentDefinition, tree: NodeTree, offset = 0, placed?: { node: InstanceNode; owner: OwnerRef }) {
  const rows = componentTextNodes(def, tree, placed?.node);
  const nodes: TextLayer[] = [];
  // Fit as many short labels as we can. A count limit would make a list
  // of short lines take more round trips than reading the whole design.
  let room = STRUCTURE_CHARS / 2;
  let i = Math.min(offset, rows.length);
  for (; i < rows.length; i++) {
    const row = rows[i];
    room -= JSON.stringify(row).length + 1;
    if (nodes.length && room < 0) break;
    nodes.push(row);
  }
  return {
    nodes,
    offset,
    total: rows.length,
    next: i < rows.length ? i : null,
    ...(placed ? { placement: { owner: placed.owner, nodeId: placed.node.id } } : {}),
    note: 'Own text and button labels in document order. For $prop, text is the default and uses counts text layers sharing it. An override belongs to this placement. Read the full field before replacing an excerpt.'
  };
}
