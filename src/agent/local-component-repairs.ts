/** Evidence for one Studio One component check. Keep it in the run, independently of
 * the model's text, tool arguments, and any trimming of the conversation. */
import { isLocalStudent } from '@shared/ai-students';
import { turnSteers } from '@shared/api';
import { hasDarkPalette } from '@shared/color-scheme';
import type { EditOperation } from '@shared/ops';
import { INSPECT_WIDTHS, type ComponentDigest } from './component-inspection';
import type { PhoneStyle } from './component-repairs';
import { phoneRequest, type PhoneRequest } from './local-component-goal';
import type { RunAttempt } from './orchestrator-attempt';
import type { RunTools } from './run-tools';
import type { ToolDefinition } from './types';

type Offer = { revision: number; styles: PhoneStyle[] };
export interface PhoneReview {
  definitionId: string;
  request: PhoneRequest;
  measured?: { revision: number; problems: string[]; desktop: string[] };
  offer?: Offer;
}

export function startPhoneReview(a: RunAttempt): PhoneReview | undefined {
  if (
    !(a.teacher ? isLocalStudent(a.teacher) : a.ad?.onDevice) ||
    !a.minimal ||
    !a.runHost.inspectComponent ||
    a.delegation ||
    a.rebuild ||
    a.ask ||
    a.session.readOnly ||
    a.authority.kind !== 'component' ||
    a.run.deviceAdvice ||
    turnSteers(a.msg).length
  )
    return;
  const { definitionId } = a.authority;
  const def = a.session.state.components[definitionId];
  if (
    !def?.tree ||
    def.owner !== 'project' ||
    def.kind !== 'managed' ||
    hasDarkPalette(a.session.state.tokens) ||
    Object.keys(def.variantAxes ?? {}).length ||
    Object.keys(def.state ?? {}).length
  )
    return;
  const request = phoneRequest(a.userMsg.text);
  if (request) return { definitionId, request };
}

// A checked change never carries over to a new instruction, even on the same revision.
export function currentPhoneReview(a: RunAttempt) {
  const review = a.phoneReview;
  if (review && a.authority.kind === 'component' && review.definitionId === a.authority.definitionId && !turnSteers(a.msg).length)
    return review;
}

/** The receipt shows exactly what the model can send back for this change. */
export function phoneSuggestions(styles: PhoneStyle[], findings: number, remaining: number, desktopFindings: number) {
  const { phone, desktop } = INSPECT_WIDTHS;
  const left = remaining
    ? 'This leaves ' + remaining + (remaining === 1 ? ' other finding unchanged. ' : ' other findings unchanged. ')
    : '';
  return {
    summary: `Phone (${phone}px) has ${findings} ${findings === 1 ? 'finding' : 'findings'}. Desktop (${desktop}px) ${desktopFindings ? 'still has issues. This change leaves them unchanged.' : 'has none.'}`,
    possibleChanges: [{ scope: 'phone', styles }],
    note:
      'For the requested fix, call style_definition_element using possibleChanges. ' +
      left +
      (styles.some((s) => s.value === null) ? 'null removes a phone override. ' : '') +
      'Then inspect_component again.'
  };
}

export function recordPhoneCheck(review: PhoneReview, revision: number, digest: ComponentDigest, styles?: PhoneStyle[]) {
  const proof = digest.comparison;
  review.measured = proof
    ? {
        revision,
        problems: [...new Set(proof.phoneFindings.map((f) => f.kind))],
        desktop: [...new Set(proof.desktopFindings.map((f) => f.kind))]
      }
    : undefined;
  if (styles && proof) review.offer = { revision, styles };
  else if (review.offer?.revision === revision) review.offer = undefined;
}

const required = (properties: Record<string, unknown>) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false
});
const choices = (values: string[]) => ({ type: 'string', enum: [...new Set(values)] });
function phoneTool(rows: PhoneStyle[]): ToolDefinition {
  const group = rows.length > 1;
  const values = [...new Set(rows.map((r) => r.value))].map((v) =>
    v === null ? { type: 'null' } : typeof v === 'string' ? choices([v]) : required({ token: choices([v.token]) })
  );
  const nodeId = choices(rows.map((r) => r.nodeId));
  const items = required({
    ...(group ? { nodeId } : {}),
    property: choices(rows.map((r) => r.property)),
    value: values.length === 1 ? values[0] : { anyOf: values }
  });
  const brief = group
    ? 'Use all requested styles from possibleChanges to repair the phone layout. Then inspect_component.'
    : 'For the requested repair, ' + rows[0].property + ' on ' + rows[0].nodeId + ' at phone width. Inspect again after every repair.';
  return {
    name: 'style_definition_element',
    description: brief,
    brief,
    parameters: required({
      ...(group ? {} : { nodeId }),
      scope: choices(['phone']),
      styles: { type: 'array', items, minItems: rows.length, maxItems: rows.length }
    })
  };
}

// The small editor only has to identify the requested styles in one measurement.
// An operation is still checked against the exact batch below, independently
// of what the adapter can represent in its JSON schema.
export function phoneMenu(a: RunAttempt, actual: RunTools): RunTools | undefined {
  if (actual.mode !== 'definition') return;
  const review = currentPhoneReview(a);
  if (!review || !actual.tools.some((t) => t.name === 'inspect_component')) return;
  const reads = actual.tools.filter((t) => t.name === 'inspect_component' || t.name === 'read_component');
  const checked = review.measured?.revision === a.session.revision;
  const offer = review.offer;
  if (
    checked &&
    actual.tools.some((t) => t.name === 'style_definition_element') &&
    !a.mutated &&
    offer?.revision === a.session.revision &&
    typeof review.request === 'object'
  ) {
    return {
      ...actual,
      phoneStyles: offer,
      tools: [phoneTool(offer.styles), ...reads],
      adviceStep:
        'For the requested repair, call style_definition_element now with the requested rows in possibleChanges. Then inspect_component. If the request is only for information, answer without editing.'
    };
  }
  if (checked)
    return {
      ...actual,
      tools: [],
      adviceStep: 'Give a brief report of the component check. Do not guess contrast values or claim unmeasured changes.'
    };
  const adviceStep =
    typeof review.request === 'string'
      ? 'Inspect this design. Give advice only. Say what you found at each width. Nothing was changed.'
      : a.mutated
        ? 'Now inspect_component to see what still needs fixing.'
        : 'Inspect this component first at phone and desktop widths. Use inspect_component with just its definitionId.';
  return { ...actual, tools: reads, adviceStep };
}

export function exactPhoneEdit(review: PhoneReview, styles: PhoneStyle[], ops: EditOperation[]) {
  return (
    styles.length === ops.length &&
    styles.every((row) =>
      ops.some(
        (op) =>
          op.type === 'node.setStyle' &&
          op.owner.kind === 'component' &&
          op.owner.id === review.definitionId &&
          op.scope === 'phone' &&
          !op.state &&
          !op.itemId &&
          !op.partId &&
          !op.variant &&
          op.nodeId === row.nodeId &&
          op.property === row.property &&
          JSON.stringify(op.value) === JSON.stringify(row.value)
      )
    )
  );
}

/** Keep the decision about a possible edit with the model. Only finish
 * a completed check here, after all calls in this reply have settled. */
export function checkedPhoneReply(a: RunAttempt) {
  const review = currentPhoneReview(a);
  if (!review || a.run.learn || a.editRefused || review.measured?.revision !== a.session.revision) return;
  if (!a.mutated && review.offer?.revision === a.session.revision) return;
  return phoneSummary(a);
}

function issueLabels(issues: string[]) {
  const labels = new Set<string>();
  for (const issue of issues) {
    switch (issue) {
      case 'low-contrast':
        labels.add('low text contrast');
        break;
      case 'element-overflow':
      case 'horizontal-overflow':
        labels.add('content wider than the screen');
        break;
      case 'clipped-text':
        labels.add('text cut off');
        break;
      case 'text-overflow':
        labels.add('text outside its box');
        break;
      case 'overlap':
        labels.add('overlapping elements');
        break;
      case 'small-tap-target':
        labels.add('small tap targets');
        break;
      case 'spacing-collapse':
        labels.add('missing gaps between elements');
        break;
      default:
        labels.add('other layout issues');
    }
  }
  return [...labels];
}

export function phoneSummary(a: RunAttempt) {
  const review = currentPhoneReview(a);
  if (!review) return;
  const { offer, measured } = review;
  const edited = a.executedOps.length > 0;
  const parts: string[] = [];
  if (edited) {
    if (!offer || !exactPhoneEdit(review, offer.styles, a.executedOps)) return;
    const changes = new Set(
      offer.styles.map((s) => {
        if (s.property === 'minWidth') return 'let the panel shrink below its minimum width';
        if (s.property === 'width') return 'set the width to fill the available space';
        if (s.value === null) return 'removed the text color override';
        return s.value.token === 'color.on-inverse' ? 'used the site’s text color for dark backgrounds' : 'used the site’s text color';
      })
    );
    parts.push('On phones, I ' + [...changes].join(' and ') + '.');
  }
  if (!measured || measured.revision !== a.session.revision) {
    if (edited) return parts[0] + ' Check the result at phone and desktop widths in Preview.';
    // A model can answer from the surrounding page or an earlier request
    // without checking this component. A review needs its own evidence.
    if (typeof review.request === 'string')
      return 'I could not verify the component at both phone and desktop widths. Nothing was changed.';
    return;
  }
  const labels = issueLabels(measured.problems);
  const desktop = issueLabels(measured.desktop);
  const widths = INSPECT_WIDTHS;
  if (!labels.length && !desktop.length)
    parts.push('The component check found no layout or readability issues at ' + widths.phone + ' px and ' + widths.desktop + ' px.');
  else {
    parts.push(
      'At ' +
        widths.phone +
        ' px, the component check found ' +
        (labels.join(' and ') || 'no issues') +
        '. ' +
        (desktop.length
          ? 'At ' + widths.desktop + ' px it found ' + desktop.join(' and ') + '.'
          : 'It found no issues at ' + widths.desktop + ' px.')
    );
    if (review.request === 'review') {
      const fixes = [];
      if (measured.problems.includes('element-overflow')) fixes.push('fit the panel to the available width');
      if (measured.problems.includes('low-contrast')) fixes.push('choose a text color that contrasts with the background');
      if (fixes.length) parts.push('In the phone styles, ' + fixes.join(' and ') + '. Check all placements in Preview.');
    }
  }
  if (!edited) parts.push('Nothing was changed.');
  if (review.request === 'clarify' && labels.length > 1) parts.push('Which issue should I fix first?');
  return parts.join(' ');
}
