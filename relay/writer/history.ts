import type { MailboxClient } from './api';
import { all, type GrantRecord, type SubmissionRecord } from './db';
import { h } from './dom';
import { send } from './outbox';
import { formatTime, submissionStatus } from './status';

/**
 * The list of what the writer sent for one assignment, newest first: each submission's state in words and any
 * feedback. The words themselves stay in the writer above it, to read and copy.
 */

export async function historyList(
  client: MailboxClient,
  grant: GrantRecord,
  assignmentId: string,
  onChange: () => void
): Promise<HTMLElement | null> {
  const records = (await all('outbox', { name: 'grantKey', value: grant.key }))
    .filter((r) => r.assignmentId === assignmentId)
    .sort((a, b) => b.sealedAt - a.sealedAt);
  if (!records.length) return null;
  return h(
    'section',
    { class: 'history', 'aria-labelledby': 'history-title' },
    h('h2', { id: 'history-title', class: 'section-title' }, 'Sent'),
    h('ul', { class: 'history-list' }, ...records.map((r) => historyItem(client, grant, r, onChange)))
  );
}

function historyItem(client: MailboxClient, grant: GrantRecord, record: SubmissionRecord, onChange: () => void): HTMLElement {
  const status = submissionStatus(record, Date.now(), grant.claim.expiresAt);
  // Once the link has ended the mailbox takes nothing more from it.
  const retry =
    !record.receipt && !record.refused && grant.claim.expiresAt > Date.now()
      ? h(
          'button',
          {
            type: 'button',
            class: 'button small',
            on: {
              click: (e) => {
                const button = e.currentTarget as HTMLButtonElement;
                button.disabled = true;
                // A send that fails before it records anything (this browser's storage refused) leaves the button to try again.
                void (async () => {
                  if (grant.claim.expiresAt > Date.now()) await send(client, grant, record);
                })().then(onChange, () => (button.disabled = false));
              }
            }
          },
          'Try again now'
        )
      : null;
  return h(
    'li',
    { class: `history-item tone-${status.tone}`, 'data-submission': record.submissionId },
    h(
      'div',
      { class: 'history-head' },
      h('span', { class: 'history-title' }, record.title.trim() || 'Untitled'),
      h('span', { class: `badge tone-${status.tone}`, 'data-status': status.label }, status.label)
    ),
    h('p', { class: 'muted small' }, `Sealed ${formatTime(record.sealedAt)}`),
    h('p', { class: 'history-detail' }, status.detail),
    status.feedback ? h('blockquote', { class: 'feedback' }, status.feedback) : null,
    retry ? h('div', { class: 'row' }, retry) : null
  );
}
