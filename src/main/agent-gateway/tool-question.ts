/** The built-in assistant and an external agent share these tools. Keep
 * their decision identifiers intact. Only the dialog labels are translated. */
import type { ToolConfirmation } from '@agent/tool-confirmation';
import { nativeLocale, nativeText as t } from '../i18n';
import type { Answers, Question } from './signals';

function message(facts: ToolConfirmation, text = ''): Question {
  const lines = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join('\n\n');
  const list = (items: string[]) => items.join('\n');
  const connect = [t('agents.source.connect'), t('agents.source.skip')];
  switch (facts.kind) {
    case 'saveEndpoint': {
      const { path, route, change, origins, fresh, elsewhere, names, unnamed } = facts;
      return {
        question: t(change ? 'agents.endpoint.edit' : 'agents.endpoint.new', { route }),
        choices: [t('agents.endpoint.save'), t('agents.endpoint.keep')],
        detail: lines(
          path,
          t('agents.endpoint.run'),
          change ? t('agents.endpoint.change', change) : '',
          origins.length
            ? list([
                t('agents.endpoint.sites'),
                ...origins.map((address) => (fresh.includes(address) ? t('agents.endpoint.fresh', { address }) : address))
              ])
            : t('agents.endpoint.noSites'),
          elsewhere && t('agents.endpoint.other'),
          names.length ? list([t('agents.endpoint.names'), ...names]) : '',
          unnamed && t('agents.endpoint.unnamed'),
          text
        )
      };
    }
    case 'deleteEndpoint':
      return {
        question: t('agents.endpoint.remove', { route: facts.route }),
        choices: [t('agents.delete'), t('agents.endpoint.leave')],
        detail: lines(t('agents.endpoint.effect'), text)
      };
    case 'testEndpoint':
      return {
        question: t('agents.endpoint.test', { method: facts.method, path: facts.path }),
        choices: [t('agents.endpoint.send'), t('agents.endpoint.skip')],
        detail: lines(t('agents.endpoint.warning'), text)
      };
    case 'demo': {
      const { name, domain, from } = facts;
      return {
        question: from ? t('agents.shop.replace', { name, domain, from }) : t('agents.shop.demo', { name, domain }),
        choices: connect,
        detail: lines(from ? t('agents.shop.changes') : '', t('agents.shop.mock'))
      };
    }
    case 'install':
      return {
        question: t('agents.shop.endpoints', { domain: facts.domain }),
        choices: [t('agents.shop.install'), t('agents.shop.skip')],
        detail: lines(
          t('agents.shop.detail'),
          list(facts.files),
          facts.variables.length ? list([t('agents.shop.variables'), ...facts.variables]) : '',
          text
        )
      };
    case 'connect': {
      const { created, collection, before, after, kind, secrets, missing, changes } = facts.review;
      return {
        question: t(created ? 'agents.source.create' : 'agents.source.modify', { collection, host: after.host }),
        choices: created ? connect : [t('agents.source.allow'), t('agents.review.keep')],
        detail: lines(
          kind,
          before && before.where !== after.where ? list([t('agents.review.before'), before.where]) : '',
          list([t('agents.review.after'), after.where]),
          changes.length ? list([t('agents.source.changes'), ...changes]) : '',
          secrets.length ? list([t('agents.source.credentials'), ...secrets]) : t('agents.source.anonymous'),
          missing.length ? list([t('agents.source.missing'), ...missing]) : '',
          t('agents.source.detail')
        )
      };
    }
    case 'withdraw': {
      const {
        source,
        collection,
        withdrawal: { removal, entries, titles }
      } = facts;
      const remove = removal === 'remove';
      return {
        question: t('agents.source.empty', { source, collection }),
        choices: [t('agents.source.keep'), t(remove ? 'agents.delete' : 'agents.source.drafts')],
        detail: lines(
          t(remove ? 'agents.source.delete' : 'agents.source.unpublish', { count: entries }),
          t('agents.source.reason'),
          list(titles),
          entries > titles.length && t('agents.source.more', { count: entries - titles.length })
        )
      };
    }
    case 'removeFiles': {
      const { files } = facts;
      const one = files.length === 1;
      const replace = one && !files[0].lost;
      return {
        question: one ? t('agents.remove.file', { name: files[0].name }) : t('agents.remove.files', { count: files.length }),
        choices: [t('agents.remove.keep'), ...(replace ? [t('agents.remove.replace')] : []), t('agents.remove.delete')],
        detail: lines(
          ...files.map(({ name, labels, count, lost }) =>
            lines(list([name, t('agents.remove.count', { count }), ...labels]), lost && t('agents.remove.gone'))
          )
        )
      };
    }
    case 'clearControls':
      return {
        question: t('agents.controls.title'),
        choices: [t('agents.controls.keep'), t('agents.controls.clear')],
        detail: lines(
          ...facts.controls.map(({ name, component, range, placements, places }) =>
            list([
              range ? t('agents.controls.change', { name, component, ...range }) : t('agents.controls.remove', { name, component }),
              t('agents.remove.count', { count: placements }),
              ...places
            ])
          )
        )
      };
  }
}

export async function confirmTool(
  answers: Answers,
  question: string,
  choices: string[],
  detail: string | undefined,
  facts: ToolConfirmation
) {
  if (nativeLocale() === 'en') return answers.ask(question, choices, detail);
  const prompt = message(facts, detail);
  if (prompt.choices.length !== choices.length || new Set(prompt.choices).size !== choices.length)
    throw new Error('The editor cannot present all the choices.');
  const answer = await answers.ask(prompt.question, prompt.choices, prompt.detail, JSON.stringify([question, choices, detail]));
  const index = prompt.choices.indexOf(answer);
  if (index < 0) throw new Error('Studio did not receive a choice.');
  return choices[index];
}
