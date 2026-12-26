/** A call with several reports has one result budget. Always keep counts and say how to get the detail. */
type Fields = Record<string, unknown>;
const count = (items: unknown) => (Array.isArray(items) ? items.length : undefined);

export function layoutSummary(measured: Fields, budget: number): Fields {
  if (JSON.stringify(measured).length <= budget) return measured;
  const { pageId, viewport, width, scheme } = measured;
  const where = { pageId, viewport, width, scheme };
  const r = measured.report as Fields | undefined;
  if (!r || typeof r !== 'object') return { ...where, error: 'Measurement unavailable. Try inspect_layout at this width.' };
  const images = r.images as Fields | undefined;
  return {
    ...where,
    report: {
      documentWidth: r.documentWidth,
      documentHeight: r.documentHeight,
      issueCount: r.issueCount ?? count(r.issues),
      runtimeErrorCount: r.runtimeErrorCount ?? count(r.runtimeErrors),
      ...(images ? { images: { total: images.total, loaded: images.loaded, failed: images.failed, unverified: images.unverified } } : {}),
      detail: 'For individual findings call inspect_layout with viewport set to this width.'
    }
  };
}

export function auditSummary(operation: string, input: Fields, result: Fields): Fields {
  if (JSON.stringify(result).length <= 3000) return result;
  const { status, revision, profile, scope, total, counts, measuredRevision, stale, exportBlocked } = result;
  const more = { operation, input };
  if (result.error || status === 'refused' || result.truncated)
    return { status: 'refused', error: 'Read this check separately for details.', more };
  const totalIn = (list: unknown, omitted: unknown) => (count(list) ?? 0) + (typeof omitted === 'number' ? omitted : 0);
  const projectTotals =
    result.projectTotals ??
    (Array.isArray(result.errors)
      ? {
          errors: totalIn(result.errors, result.omittedErrors),
          warnings: totalIn(result.warnings, result.omittedWarnings)
        }
      : undefined);
  return { status, revision, profile, scope, total, counts, projectTotals, measuredRevision, stale, exportBlocked, more };
}
