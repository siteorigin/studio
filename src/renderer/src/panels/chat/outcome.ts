import { createElement } from 'react';
import { BookOpen, CircleAlert, CircleCheck, CircleDashed, CircleStop, Info, TriangleAlert } from 'lucide-react';
import type { ChatMessage } from '@shared/api';
import { storedDirections } from '@shared/design-directions';

/** How a finished turn is headed: one icon and one word per outcome, never color alone. */
export function outcome(
  r: Pick<NonNullable<ChatMessage['result']>, 'status' | 'ask' | 'beforeHelp' | 'incomplete' | 'versionsSaved' | 'directions'>
) {
  if (r.status === 'no-changes' && r.incomplete) return { icon: createElement(CircleDashed), label: 'Not finished' };
  // A handoff may have offered the installed manual when the author declined or Help was offline.
  if (r.beforeHelp && r.status === 'no-changes') return { icon: createElement(BookOpen), label: 'SiteOrigin Help, site unchanged' };
  // A question read the site and could not change it, which is what its heading says.
  if (r.ask && r.status === 'no-changes') return { icon: createElement(BookOpen), label: 'Answered, site unchanged' };
  // A saved version changes nothing in the site, and is no change to undo: the card says what it did (#1406).
  if (r.status === 'no-changes' && r.versionsSaved?.length)
    return { icon: createElement(CircleCheck), label: 'Version saved, site unchanged' };
  if (r.status === 'no-changes' && r.directions) {
    const count = storedDirections(r.directions).length;
    if (count) return { icon: createElement(CircleCheck), label: `${count} ${count === 1 ? 'direction' : 'directions'} proposed` };
  }
  switch (r.status) {
    case 'completed':
      return { icon: createElement(CircleCheck), label: 'Completed' };
    case 'partial':
      return { icon: createElement(CircleDashed), label: 'Partly done' };
    case 'no-changes':
      return { icon: createElement(Info), label: 'No changes made' };
    case 'cancelled':
      return { icon: createElement(CircleStop), label: 'Stopped' };
    case 'failed':
      return { icon: createElement(CircleAlert), label: 'Failed' };
    case 'conflicted':
      return { icon: createElement(TriangleAlert), label: 'Needs your review' };
    default:
      return { icon: createElement(CircleAlert), label: String(r.status) };
  }
}
