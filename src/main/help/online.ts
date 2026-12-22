import { nativeText as t } from '../i18n';
import type { SiteOriginHelp } from '@agent/help-tools';
import { HELP_ANSWER_MAX_BYTES, helpQuestion, helpReply, type HelpQuestion } from '@shared/help-docs/online';
import { HELP_SOURCES_MAX } from '@shared/help-docs/ref';
import { HELP_QUERY_MAX } from '@shared/help-docs/types';
import type { EditorLocale } from '@shared/i18n/locales';
import type { HelpService } from './service';

/** The desktop needs no developer configuration. Tests must opt in to a local fixture. */
export function helpServiceUrl(automated: boolean, env: NodeJS.ProcessEnv = process.env): string | undefined {
  if (automated) return env.SITEORIGIN_TEST_HELP_URL;
  return env.SITEORIGIN_HELP_URL ?? 'https://mcp.siteorigin.com/v1/help';
}

interface HelpOptions {
  url?: string;
  automated?: boolean;
  locale(): EditorLocale;
  offline(): boolean;
  confirm(request: HelpQuestion, local: boolean, signal: AbortSignal): Promise<boolean>;
  manual: Pick<HelpService, 'search' | 'read'>;
  send?: typeof fetch;
}

/** The developer simulator or a SiteOrigin service. Never redirect a question to another destination. */
function endpoint(value: string | undefined, automated = false) {
  if (!value || !URL.canParse(value)) return;
  const url = new URL(value);
  if (url.username || url.password || url.hash || url.search) return;
  const local = url.protocol === 'http:' && url.hostname === '127.0.0.1' && !!url.port;
  const siteOrigin = url.hostname === 'siteorigin.com' || url.hostname.endsWith('.siteorigin.com');
  if (local || (!automated && url.protocol === 'https:' && !url.port && siteOrigin)) return { url, local };
}

async function readReply(response: Response) {
  if (
    response.status !== 200 ||
    !response.body ||
    response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json'
  ) {
    await response.body?.cancel();
    throw new Error('Help unavailable');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let text = '';
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > HELP_ANSWER_MAX_BYTES) throw new Error('Help response too long');
      text += decoder.decode(value, { stream: true });
    }
    return helpReply.parse(JSON.parse(text + decoder.decode()));
  } finally {
    await reader.cancel().catch(() => {});
  }
}

/** Retry-After may be delay seconds or an HTTP date. No automatic retry, even after the cooldown. */
function retryAt(value: string | null) {
  const now = Date.now();
  const until = value && /^\d+$/.test(value) ? now + Number(value) * 1000 : Date.parse(value ?? '');
  return Number.isFinite(until) && until >= now ? Math.min(until, now + 86_400_000) : now + 60_000;
}

export function createSiteOriginHelp(options: HelpOptions): SiteOriginHelp {
  const destination = endpoint(options.url, options.automated);
  let retryAfter = 0;
  return async (question, _surface, signal) => {
    const locale = options.locale();
    const request = helpQuestion.safeParse({ question });
    // Links from the offline reader go straight to the author. No manual content enters inference.
    const manual = async (answer: string) => {
      signal.throwIfAborted();
      const hits = await options.manual
        .search({ text: question.trim().slice(0, HELP_QUERY_MAX), locale, limit: HELP_SOURCES_MAX }, { signal })
        .catch(() => []);
      signal.throwIfAborted();
      return { answer, sources: hits.map(({ ref }) => ({ ref })) };
    };
    if (!request.success) return manual(t('dialogs.help.shorten'));
    if (!destination || options.offline()) return manual(t('dialogs.help.unavailable'));
    if (Date.now() < retryAfter) return manual(t('dialogs.help.limit'));
    signal.throwIfAborted();
    if (!(await options.confirm(request.data, destination.local, signal))) return manual(t('dialogs.help.declined'));
    signal.throwIfAborted();
    if (options.offline()) return manual(t('dialogs.help.unavailable'));
    if (Date.now() < retryAfter) return manual(t('dialogs.help.limit'));
    try {
      const response = await (options.send ?? fetch)(destination.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(request.data),
        redirect: 'error',
        credentials: 'omit',
        signal: AbortSignal.any([signal, AbortSignal.timeout(30000)])
      });
      if (response.status === 429) {
        retryAfter = retryAt(response.headers.get('retry-after'));
        await response.body?.cancel();
        return manual(t('dialogs.help.limit'));
      }
      const reply = await readReply(response);
      signal.throwIfAborted();
      const sources = [];
      for (const ref of new Set(reply.sources)) {
        const read = await options.manual.read(ref, locale).catch(() => null);
        signal.throwIfAborted();
        if (read?.status === 'ok' && read.section.ref === ref) sources.push({ ref });
      }
      return { answer: reply.response, sources };
    } catch {
      return manual(t('dialogs.help.unavailable'));
    }
  };
}
