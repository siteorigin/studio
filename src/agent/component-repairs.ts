/**
 * A style suggestion is a second, isolated component measurement. The
 * caller still owns the choice to preview, edit or discard the change.
 */
import { effectiveTokens } from '@engine/effective-tokens';
import { findParent } from '@engine/tree';
import { parseColor } from '@shared/color';
import { resolvedCss } from '@shared/color-scheme';
import { contrastBetween, TEXT_CONTRAST } from '@shared/contrast';
import { applyOperations } from '@pipeline/apply';
import type { ComponentDefinition, ProjectState } from '@shared/types';
import { INSPECT_WIDTHS, type ComponentDigest, type ComponentFinding } from './component-inspection';

export type PhoneStyle = { nodeId: string } & (
  | { property: 'width'; value: 'fill' }
  | { property: 'minWidth'; value: '0px' }
  | { property: 'color'; value: null | { token: 'color.text' | 'color.on-inverse' } }
);

type Request = { width: boolean; color: boolean };
const tooWide = (value: unknown) =>
  typeof value === 'string' && /^\d+(?:\.\d+)?px$/.test(value) && Number.parseFloat(value) > INSPECT_WIDTHS.phone;

function paint(value: unknown) {
  return typeof value === 'string'
    ? /^#[a-f\d]{6}$/i.test(value)
    : !!value && typeof value === 'object' && 'token' in value && typeof value.token === 'string';
}

/** Pick just one trial. Prefer the usual text colour unless a solid
 * backdrop calls for the theme's inverse ink. The rendered check still
 * decides, including inherited styles, transparency and long text. */
function phoneInk(state: ProjectState, tree: NonNullable<ComponentDefinition['tree']>, id: string) {
  const tokens = effectiveTokens(state);
  const color = (token: string) => parseColor(resolvedCss(tokens, token) ?? '');
  const text = color('color.text');
  const inverse = color('color.on-inverse');
  if (text && inverse) {
    let nodeId: string | undefined = id;
    for (let i = 0; nodeId && i < 8; i++) {
      const styles = tree.nodes[nodeId]?.styles;
      const paint = styles?.phone?.background ?? styles?.base?.background;
      if (paint) {
        const bg =
          typeof paint === 'string'
            ? parseColor(paint)
            : typeof paint === 'object' && 'token' in paint && typeof paint.token === 'string'
              ? color(paint.token)
              : null;
        if (bg && bg.a === 1 && contrastBetween(bg, text) < TEXT_CONTRAST && contrastBetween(bg, inverse) >= TEXT_CONTRAST)
          return 'color.on-inverse';
        break;
      }
      nodeId = findParent(tree, nodeId)?.parentId ?? undefined;
    }
  }
  return 'color.text';
}

function candidates(state: ProjectState, def: ComponentDefinition, findings: ComponentFinding[], request?: Request): PhoneStyle[] {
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
    // An ancestor's overflow can be reported on several children as
    // well. Only change a length which cannot fit this viewport. A
    // minimum can be intentional, so keep it unless asked to fix width.
    if (finding.kind === 'element-overflow' && (!request || request.width)) {
      const minWidth = phone?.minWidth ?? base?.minWidth;
      if (minWidth && !(request?.width && tooWide(minWidth))) continue;
      if (tooWide(phone?.width ?? base?.width)) rows.push({ nodeId: id, property: 'width', value: 'fill' });
      if (tooWide(minWidth)) rows.push({ nodeId: id, property: 'minWidth', value: '0px' });
    }
    if (node.kind === 'text' && finding.kind === 'low-contrast' && (!request || request.color)) {
      // Prefer removing an override. Where there is no different base
      // colour to inherit, try the site's text colour on phones alone.
      if (paint(phone?.color) && paint(base?.color) && JSON.stringify(phone?.color) !== JSON.stringify(base?.color))
        rows.push({ nodeId: id, property: 'color', value: null });
      else if (request?.color) rows.push({ nodeId: id, property: 'color', value: { token: phoneInk(state, def.tree, id) } });
    }
  }
  return rows.filter((row, i) => rows.findIndex((r) => r.nodeId === row.nodeId && r.property === row.property) === i);
}

export async function checkPhoneStyles(
  state: ProjectState,
  def: ComponentDefinition,
  before: ComponentDigest,
  inspect: (trial: ProjectState) => Promise<ComponentDigest>,
  request?: Request
) {
  if (!before.comparison) return;
  const { phoneFindings: findings, desktopFindings: desktop } = before.comparison;
  if (!findings.length || findings.length > 8) return;
  // A general suggestion must stand on its own. For an explicit phone
  // repair the same defect may also exist on desktop. Preserve it there.
  if (
    desktop.length &&
    (!request || desktop.some((f) => !f.at?.nodeId || !findings.some((p) => p.kind === f.kind && p.at?.nodeId === f.at?.nodeId)))
  )
    return;
  const styles = candidates(state, def, findings, request);
  if (!styles.length) return;
  // The local check addresses kinds of defect. With two labels or two
  // panels it cannot tell which the author meant. A full MCP inspection
  // still gets every tested operation to consider before a preview.
  if (request) {
    const widths = styles.filter((row) => row.property !== 'color');
    if (new Set(widths.map((row) => row.nodeId)).size > 1 || styles.length - widths.length > 1) return;
  }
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
  if (!after.comparison || JSON.stringify(desktop) !== JSON.stringify(after.comparison.desktopFindings)) return;
  for (const [i, checks] of before.comparison.checks.entries()) {
    for (const [name, count] of checks) if ((after.comparison.checks[i]?.get(name) ?? -1) < count) return;
  }
  // Remaining problems must be unchanged. A repair may not trade a
  // contrast issue for overflow or move a problem onto a different node.
  if (remaining.some((f) => !findings.some((old) => JSON.stringify(old) === JSON.stringify(f)))) return;
  for (const { nodeId, property } of styles) {
    const kind = property === 'color' ? 'low-contrast' : 'element-overflow';
    if (remaining.some((f) => f.at?.nodeId === nodeId && f.kind === kind)) return;
  }
  return {
    styles,
    findings: findings.length,
    desktop: desktop.length,
    repair: {
      changes: operations.map(({ type, ...input }) => ({ operation: type, input })),
      checked: after.measured,
      remaining: remaining.length,
      ...(desktop.length ? { desktopUnchanged: true } : {}),
      note:
        (desktop.length ? 'Desktop issues remain. The count covers phone findings. ' : '') +
        'Tested together on a copy. Review all placements in preview. Nothing was edited.'
    }
  };
}
