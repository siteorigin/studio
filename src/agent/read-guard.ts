import { canonicalJson } from '@shared/starter-parts';
import { MAX_RESULT_CHARS } from './result';
import type { CanonicalItem } from './types';

const projectReads = new Set(['read_component', 'read_layout', 'read_project', 'read_page', 'inspect_element']);

const checkTools = new Set(['validate_project', 'inspect_layout', 'inspect_component']);

interface ReadReceipt {
  revision: number;
  ok: boolean;
  error?: { code: string };
  topic?: string;
  appearance?: unknown;
  opened?: { view: string };
}

/** Most recent complete replies, at one revision, ending at the first break.
 * A bad field name can loop indefinitely. A transient error still gets a retry. */
function* recentReads(items: readonly CanonicalItem[]) {
  let revision: number | undefined;
  for (let end = items.length; end > 0;) {
    let i = end;
    while (i && items[i - 1].kind === 'tool_result') i--;
    const index = i - 1;
    const turn = items[index];
    if (end === i || turn?.kind !== 'assistant' || turn.toolCalls.length !== end - i) return;
    const reads = [];
    for (const call of turn.toolCalls) {
      const result = items[i++];
      if (result.kind !== 'tool_result' || result.name !== call.name || result.callId !== call.id) return;
      try {
        const receipt: ReadReceipt = JSON.parse(result.content);
        if (result.isError ? receipt?.ok !== false || receipt.error?.code !== 'INVALID_ARGUMENT' : receipt?.ok !== true) return;
        if (!Number.isSafeInteger(receipt.revision) || (revision !== undefined && revision !== receipt.revision)) return;
        revision = receipt.revision;
        const args = JSON.parse(call.arguments || '{}');
        if (!args || typeof args !== 'object' || Array.isArray(args)) return;
        reads.push({ name: call.name, args, result, receipt });
      } catch {
        return;
      }
    }
    yield reads;
    end = index;
  }
}

/** A small local model can keep reopening the same panel or looking up controls
 * long after reading Help. Count entire replies, so a batch counts as one turn. */
export function finishNavigation(
  items: readonly CanonicalItem[],
  readHelp: boolean,
  appearance?: { owner: unknown; nodeId: string }
): boolean {
  let repeatedView = true;
  let opened: string | undefined;
  let placementOnly = !!appearance;
  let locatedStyle = false;
  let rounds = 0;
  for (const reads of recentReads(items)) {
    rounds++;
    for (const { name, args, result, receipt } of reads) {
      if (name !== 'open_in_editor' && name !== 'locate_field' && name !== 'inspect_element') return false;
      if (appearance && placementOnly) {
        const target = args.target;
        if (!result.isError && name === 'locate_field' && target?.kind === 'style') locatedStyle = true;
        placementOnly =
          (name === 'inspect_element' &&
            args.nodeId === appearance.nodeId &&
            canonicalJson(args.owner) === canonicalJson(appearance.owner) &&
            (result.isError || !!receipt.appearance)) ||
          (name === 'locate_field' &&
            (target?.kind === 'colors' ||
              ((target?.kind === 'style' || target?.kind === 'prop') &&
                target.nodeId === appearance.nodeId &&
                canonicalJson(target.owner) === canonicalJson(appearance.owner))));
      }
      if (result.isError || reads.length !== 1 || name !== 'open_in_editor' || !receipt.opened?.view) repeatedView = false;
      else {
        const key = canonicalJson(receipt.opened);
        if (opened !== undefined && opened !== key) repeatedView = false;
        opened = key;
      }
    }
    if (placementOnly && locatedStyle && (readHelp || rounds === 2)) return true;
    if (rounds === 3 && (repeatedView || placementOnly)) return true;
    if (rounds === (readHelp ? 5 : 8)) return true;
  }
  return false;
}

/** The model can vary a bad field or an overlong question on every attempt.
 * Count only complete, rejected turns with invalid arguments at one revision. */
export function repeatedRejections(items: readonly CanonicalItem[], tools: ReadonlySet<string>): boolean {
  let rounds = 0;
  for (const reads of recentReads(items)) {
    if (!reads.every(({ name, result }) => result.isError && tools.has(name))) return false;
    if (++rounds === 3) return true;
  }
  return false;
}

const lookups = new Set([...projectReads, 'locate_field']);
export const rejectedLookups = (items: readonly CanonicalItem[]) => repeatedRejections(items, lookups);
/** A device can keep trying a different viewport as the inspection offset.
 * Valid continuations and errors such as a busy preview always break the streak. */
export const rejectedChecks = (items: readonly CanonicalItem[]) => repeatedRejections(items, checkTools);

/** The device sometimes keeps incrementing an offset after the last finding.
 * Wait for two redundant reads of the same tail. Keep real pagination,
 * a different scope, a changed finding or a new revision available. */
export function repeatsValidationTail(items: readonly CanonicalItem[]): boolean {
  if (items.length < 6) return false;
  let last: { key: string; offset: number; rows: unknown[] } | undefined;
  for (let i = items.length - 6; i < items.length; i += 2) {
    const turn = items[i];
    const result = items[i + 1];
    if (turn.kind !== 'assistant' || turn.toolCalls.length !== 1 || result.kind !== 'tool_result' || result.isError) return false;
    const call = turn.toolCalls[0];
    if (call.name !== 'validate_project' || call.name !== result.name || call.id !== result.callId) return false;
    try {
      const { offset, ...args } = JSON.parse(call.arguments);
      const report = JSON.parse(result.content);
      const { list } = args;
      if (
        args.profile !== 'project' ||
        report.profile !== 'project' ||
        report.ok !== true ||
        !Number.isSafeInteger(report.revision) ||
        (list !== 'warnings' && list !== 'errors') ||
        !Number.isSafeInteger(offset) ||
        offset < 0
      )
        return false;
      const total = report.projectTotals?.[list];
      const rows = report[list];
      if (!Array.isArray(rows) || !Number.isSafeInteger(total) || total < 0 || rows.length !== Math.max(0, total - offset)) return false;
      const key = canonicalJson({ args, revision: report.revision, total });
      if (
        last &&
        (last.key !== key || last.offset > offset || canonicalJson(last.rows.slice(offset - last.offset)) !== canonicalJson(rows))
      )
        return false;
      last = { key, offset, rows };
    } catch {
      return false;
    }
  }
  return true;
}

function repeatsBatches(items: readonly CanonicalItem[], checksOnly: boolean, passes: 2 | 3 = 3) {
  const recent: string[] = [];
  for (const reads of recentReads(items)) {
    const batch = [];
    for (const { name, args, result } of reads) {
      if (checksOnly ? !checkTools.has(name) || result.isError : !(checkTools.has(name) || projectReads.has(name))) return false;
      batch.push([name, canonicalJson(args), result.content]);
    }
    recent.push(JSON.stringify(batch));
    if (recent.length % passes !== 0) continue;
    const width = recent.length / passes;
    if (width > 1 || checksOnly || batch.length > 1) {
      const same = recent.every((r, k) => r === recent[k % width]);
      if (checksOnly || same) return same;
    }
  }
  return false;
}

/** Three identical check replies including arguments, results and revision. */
export const repeatedChecks = (items: readonly CanonicalItem[]) => repeatsBatches(items, true);

const QUESTION_READS = 3 * 8;

/** A question keeps three passes of eight reads. An edit can walk many more sections before
 * repeating, so keep up to its call limit within the same text budget. Context budgeting shortens
 * older results in place. Match by object identity, never a model's call ID. Leave the prompt untouched. */
export function projectReadWindow(
  items: readonly CanonicalItem[],
  originals: Map<CanonicalItem, string>,
  limit = QUESTION_READS
): CanonicalItem[] {
  let start = items.length;
  let results = 0;
  let remaining = QUESTION_READS * MAX_RESULT_CHARS;
  while (start) {
    const item = items[start - 1];
    if (item.kind === 'tool_result') {
      remaining -= (originals.get(item) ?? item.content).length;
      if (++results > limit || remaining < 0) break;
    } else if (item.kind !== 'assistant') break;
    start--;
  }
  const recent = items.slice(start);
  const contents = recent.map((item) => originals.get(item));
  originals.clear();
  return recent.map((item, i) => {
    if (item.kind !== 'tool_result' || !(projectReads.has(item.name) || checkTools.has(item.name))) return item;
    const content = contents[i] ?? item.content;
    originals.set(item, content);
    return content === item.content ? item : { ...item, content };
  });
}

/**
 * A batch of element reads can alternate with another inspection or check
 * indefinitely. Warn on two passes, stop on three. Single calls keep their own
 * retry budget. Require complete batches with matching arguments, receipts and revision.
 */
export const repeatsProjectReadCycle = (items: readonly CanonicalItem[], passes: 2 | 3 = 3) => repeatsBatches(items, false, passes);

/** Reordered lookups can hide a read loop. Short sequences get several
 * passes. On a wider scan, warn after two entire replies and stop after
 * six that contain only facts already checked before that stretch.
 * A new section, a changed result or an author instruction breaks it. */
export function revisitedProjectReads(items: readonly CanonicalItem[], passes: 2 | 3 = 3): boolean {
  return earlierPasses(items, passes, passes, 2) || earlierPasses(items, passes === 2 ? 2 : 6, 1, 4);
}

/** Count each turn at most once, even when a batch repeats an ID. */
function earlierPasses(items: readonly CanonicalItem[], replies: number, passes: number, distinct: number) {
  if (items.length < 2 * (replies + passes)) return false;
  const latest = new Map<string, string>();
  let missing = new Set<string>();
  let turns = 0;
  let completed = 0;
  for (const reads of recentReads(items)) {
    for (const { name, args, result } of reads) {
      if (!projectReads.has(name) || result.isError) return false;
      const key = name + ':' + canonicalJson(args);
      const known = latest.get(key);
      if (known !== undefined && known !== result.content) return false;
      if (turns < replies) latest.set(key, result.content);
      else missing.delete(key);
    }
    turns++;
    if (turns < replies || missing.size) continue;
    if (latest.size < distinct) return false;
    if (turns > replies) completed++;
    if (completed === passes) return true;
    missing = new Set(latest.keys());
  }
  return false;
}

/** Count consecutive single reads of the same project data or the same invalid arguments.
 * Only a deterministic rejection at the same revision counts. Never stop on a transient error. */
export function repeatedProjectReads(items: readonly CanonicalItem[]): number {
  let count = 0;
  let args: string | undefined;
  const last = items.at(-1);
  if (last?.kind !== 'tool_result') return 0;
  if (!projectReads.has(last.name)) return 0;
  if (last.isError) {
    try {
      const result = JSON.parse(last.content);
      if (result?.ok !== false || !Number.isSafeInteger(result.revision) || result.error?.code !== 'INVALID_ARGUMENT') return 0;
    } catch {
      return 0;
    }
  }
  for (let i = items.length - 1; i > 0; i -= 2) {
    const read = items[i];
    const turn = items[i - 1];
    if (read.kind !== 'tool_result' || !!read.isError !== !!last.isError || read.name !== last.name || read.content !== last.content) break;
    if (turn.kind !== 'assistant' || turn.toolCalls.length !== 1) break;
    const [call] = turn.toolCalls;
    if (call.id !== read.callId || call.name !== read.name || (count && args !== call.arguments)) break;
    args = call.arguments;
    count++;
  }
  return count;
}

const styleWrites = new Set(['set_selected_style', 'style_selected_element', 'set_selected_colors']);

/**
 * A small model restyling the same thing over and over, each change landing, so no receipt tells it to stop: the same
 * changes three replies running, the same properties of the same parts four running whatever their values, or five
 * replies that only went back to what was styled already. Several different things to style are none of these.
 */
export function repeatedStyleWrites(items: readonly CanonicalItem[]): boolean {
  // Each reply that did nothing but style, newest first: what it sent, and what it changed.
  const turns: Array<{ calls: string; targets: string[] }> = [];
  for (let i = items.length - 1; i > 0; i--) {
    const done = new Set<string>();
    for (let item = items[i]; item?.kind === 'tool_result' && !item.isError; item = items[--i]) done.add(item.callId);
    const turn = items[i];
    if (!done.size || turn?.kind !== 'assistant' || turn.toolCalls.length !== done.size) break;
    if (!turn.toolCalls.every((c) => done.has(c.id) && styleWrites.has(c.name))) break;
    try {
      const calls = turn.toolCalls.map((c) => canonicalJson([c.name, JSON.parse(c.arguments)])).sort();
      const targets = turn.toolCalls.flatMap((c) => {
        const { value: _value, styles, background: _background, color: _color, ...rest } = JSON.parse(c.arguments);
        const properties: unknown[] = Array.isArray(styles) && styles.length ? styles.map((s) => s?.property) : [null];
        return properties.map((p) => canonicalJson([c.name, rest, p]));
      });
      turns.push({ calls: calls.join(), targets: [...new Set(targets)].sort() });
    } catch {
      break;
    }
  }
  const alike = (n: number, key: (t: (typeof turns)[number]) => string) =>
    turns.length >= n && turns.slice(0, n).every((t) => key(t) === key(turns[0]));
  if (alike(3, (t) => t.calls) || alike(4, (t) => t.targets.join())) return true;
  const styled = new Set<string>();
  let again = 0;
  for (const { targets } of turns.reverse()) {
    if (targets.every((t) => styled.has(t))) again++;
    for (const t of targets) styled.add(t);
  }
  return again >= 5;
}
