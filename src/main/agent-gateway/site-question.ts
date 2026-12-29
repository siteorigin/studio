/** An author reviews the session's own descriptions of changes that affect visitors.
 * Keeping the details separate from the short question leaves room for every
 * address, even for several forms, a long widget or a change to head code. */
import type { FormRoutingChange, FormRoutingReview, FormSends } from '@engine/form-routing';
import { nativeText as t } from '../i18n';

function valueOf(value: unknown): string {
  return value === undefined || value === null || value === ''
    ? t('agents.review.empty')
    : typeof value === 'string'
      ? value
      : JSON.stringify(value);
}

function destinations(forms: FormSends[]): string {
  return forms
    .map(({ service, settings, setting, value }) => {
      const rows = settings ?? (setting ? [{ setting, value }] : []);
      return [service, ...(rows.length ? rows.map((r) => r.setting + ' = ' + valueOf(r.value)) : [t('agents.review.unknown')])].join('\n');
    })
    .join('\n');
}

function formDetail(change: FormRoutingChange): string {
  const { kind, name, label, value, was, where, sends } = change;
  if (kind === 'code') return t('agents.review.formCode', { name });
  const lines = [
    kind === 'default'
      ? t('agents.review.default', { name })
      : kind === 'design'
        ? t('agents.review.design', { old: String(value), name })
        : name
  ];
  if (where) lines.push(where);
  if (kind === 'default' || kind === 'setting') {
    if (label) lines.push(label);
    if ('was' in change) lines.push(t('agents.review.before') + ' → ' + valueOf(was));
    lines.push(t('agents.review.after') + ' → ' + valueOf(value));
  }
  if (sends) {
    lines.push(t('agents.review.destination'));
    if (sends.was?.length) lines.push(t('agents.review.before') + ' → ' + destinations(sends.was));
    lines.push(t('agents.review.after') + ' → ' + (sends.is?.length ? destinations(sends.is) : t('agents.review.empty')));
  }
  return lines.join('\n');
}

/** The first choice keeps the current site. Only this review's affirmative button may grant the edit. */
export function siteQuestion(review: FormRoutingReview) {
  const { changes, headCode, consent, widgets, comments, search } = review;
  const sections: Array<{ title: string; details: string[] }> = [];
  if (changes.length) sections.push({ title: t('agents.review.form'), details: changes.map(formDetail) });
  if (headCode)
    sections.push({
      title: t('agents.review.head'),
      details: [
        t('agents.review.headDetail'),
        t('agents.review.before') + '\n' + valueOf(headCode.before),
        t('agents.review.after') + '\n' + valueOf(headCode.after)
      ]
    });
  if (search) sections.push({ title: t('agents.review.search'), details: [t('agents.review.searchDetail', { address: search.after })] });
  if (consent) sections.push({ title: t('agents.review.consent'), details: [t('agents.review.consentDetail'), consent.loads.join('\n')] });
  if (widgets)
    sections.push({
      title: t('agents.review.widgets'),
      details: [t('agents.review.widgetsDetail'), ...widgets.added.map((item) => [...item.hosts, ...item.scripts].join('\n'))]
    });
  if (comments)
    sections.push({
      title: t('agents.review.comments', { hosts: [...new Set(comments.added.flatMap((a) => a.hosts))].join(', ') }),
      details: comments.added.map(({ collection, provider, hosts }) =>
        t('agents.review.commentsDetail', { collection, provider, hosts: hosts.join(', ') })
      )
    });
  if (!sections.length) throw new Error('The site review has no changes to show.');
  const multiple = sections.length > 1;
  const title = multiple ? t('agents.review.several') : sections[0].title;
  const detail = sections.flatMap((s) => (multiple ? [s.title, ...s.details] : s.details)).join('\n\n');
  const many = multiple || changes.length > 1 || (widgets?.added.length ?? 0) > 1 || (comments?.added.length ?? 0) > 1;
  const allow = t(many ? 'agents.review.allowAll' : 'agents.review.allow');
  return { title, detail, choices: [t('agents.review.keep'), allow], allow };
}
