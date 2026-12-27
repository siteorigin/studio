/**
 * A style suggestion is a second, isolated component measurement. The
 * caller still owns the choice to preview, edit or discard the change.
 */
import { applyOperations } from '@pipeline/apply';
import type { ComponentDefinition, ProjectState } from '@shared/types';
import { INSPECT_WIDTHS, type ComponentDigest, type ComponentFinding } from './component-inspection';

export type PhoneStyle = { nodeId: string } & ({ property: 'width'; value: 'fill' } | { property: 'color'; value: null });

function paint(value: unknown) {
  return typeof value === 'string'
    ? /^#[a-f\d]{6}$/i.test(value)
    : !!value && typeof value === 'object' && 'token' in value && typeof value.token === 'string';
}

function candidates(def: ComponentDefinition, findings: ComponentFinding[]): PhoneStyle[] {
  if (
    !def.tree ||
    def.owner !== 'project' ||
    def.kind !== 'managed' ||
    Object.keys(def.variantAxes ?? {}).length ||
    Object.keys(def.state ?? {}).length
  )
    return [];
  const rows: PhoneStyle[] = [];
  for (const finding of findings) {
    const id = finding.at?.nodeId;
    if (!id || !Object.hasOwn(def.tree.nodes, id)) continue;
    const node = def.tree.nodes[id];
    if (node.kind !== 'element' && node.kind !== 'text') continue;
    const { phone, base } = node.styles ?? {};
    const width = phone?.width ?? base?.width;
    // Ancestors and descendants can both overflow. Only change the node
    // with a fixed width that cannot possibly fit this viewport.
    if (
      node.kind === 'element' &&
      finding.kind === 'element-overflow' &&
      typeof width === 'string' &&
      /^\d+px$/.test(width) &&
      Number.parseInt(width) > INSPECT_WIDTHS.phone &&
      !phone?.minWidth &&
      !base?.minWidth
    )
      rows.push({ nodeId: id, property: 'width', value: 'fill' });
    // A phone override can inherit the tested desktop text color. Never
    // guess a replacement color or alter shared tokens.
    if (
      node.kind === 'text' &&
      finding.kind === 'low-contrast' &&
      paint(phone?.color) &&
      paint(base?.color) &&
      !phone?.background &&
      JSON.stringify(phone?.color) !== JSON.stringify(base?.color)
    )
      rows.push({ nodeId: id, property: 'color', value: null });
  }
  return rows.filter((row, i) => rows.findIndex((r) => r.nodeId === row.nodeId && r.property === row.property) === i);
}

export async function checkPhoneStyles(
  state: ProjectState,
  def: ComponentDefinition,
  before: ComponentDigest,
  inspect: (trial: ProjectState) => Promise<ComponentDigest>,
  request?: Record<PhoneStyle['property'], boolean>
) {
  const findings = before.comparison?.phoneFindings;
  if (!findings?.length || findings.length > 8) return;
  const styles = candidates(def, findings).filter((row) => !request || request[row.property]);
  if (!styles.length) return;
  // The local check addresses kinds of defect. With two labels or two
  // panels it cannot tell which the author meant. A full MCP inspection
  // still gets every tested operation to consider before a preview.
  if (request && new Set(styles.map((row) => row.property)).size !== styles.length) return;
  const owner = { kind: 'component' as const, id: def.id };
  const operations = styles.map((s) => ({ type: 'node.setStyle' as const, owner, scope: 'phone' as const, ...s }));
  const trial = applyOperations(state, operations).state;
  const after = await inspect(trial);
  const remaining = after.comparison?.phoneFindings;
  if (
    !remaining ||
    after.measured !== before.measured ||
    remaining.length >= findings.length ||
    before.content.scheme !== after.content.scheme
  )
    return;
  // Fewer checks can make a problem appear to disappear. Require at
  // least the original coverage at each width of each individual case.
  if (!before.comparison || !after.comparison) return;
  for (const [i, checks] of before.comparison.checks.entries()) {
    for (const [name, count] of checks) if ((after.comparison.checks[i]?.get(name) ?? -1) < count) return;
  }
  // Remaining problems must be unchanged. A repair may not trade a
  // contrast issue for overflow or move a problem onto a different node.
  if (remaining.some((f) => !findings.some((old) => JSON.stringify(old) === JSON.stringify(f)))) return;
  for (const { nodeId, property } of styles) {
    const kind = property === 'width' ? 'element-overflow' : 'low-contrast';
    if (remaining.some((f) => f.at?.nodeId === nodeId && f.kind === kind)) return;
  }
  return {
    styles,
    findings: findings.length,
    repair: {
      changes: operations.map(({ type, ...input }) => ({ operation: type, input })),
      checked: after.measured,
      remaining: remaining.length,
      note: 'Tested together on a copy. Review all placements in preview. Nothing was edited.'
    }
  };
}
