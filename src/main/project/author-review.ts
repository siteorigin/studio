/** The same author questions apply to the result of a whole change, whether
 * it came from the assistant, a proposed edit or project history. */
import type { ProjectState } from '@shared/types';
import { formRoutingChanges } from '@engine/form-routing';
import { headCodeChange } from '@engine/head-code-review';
import { widgetChange } from '@engine/widgets';
import { commentHostChange } from '@engine/comment-review';
import { searchServiceChange } from '@engine/search-review';
import { consentChange } from '@pipeline/consent-review';

export function authorChanges(before: ProjectState, after: ProjectState, start?: ProjectState) {
  let consent = consentChange(before, after);
  // Integrations can be removed before consent is switched off, then
  // added back. If consent changed earlier in the turn, compare what
  // would load now with what the author already allowed in this turn.
  if (!consent && start && start !== before && start.site.privacyConsent && !before.site.privacyConsent) {
    const overall = consentChange(start, after);
    if (overall && overall.key !== consentChange(start, before)?.key) consent = overall;
  }
  return {
    routing: formRoutingChanges(before, after),
    site: {
      headCode: headCodeChange(before, after),
      search: searchServiceChange(before, after),
      consent,
      widgets: widgetChange(before, after),
      comments: commentHostChange(before, after)
    }
  };
}

export function needsAuthor(before: ProjectState, after: ProjectState): boolean {
  const { routing, site } = authorChanges(before, after);
  return routing.length > 0 || Object.values(site).some(Boolean);
}
