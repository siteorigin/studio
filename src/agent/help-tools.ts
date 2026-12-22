/** SiteOrigin Help answers the author's question. The model only decides whether to hand it over. */
import { z } from 'zod';
import { storedHelpSources, type HelpSource } from '@shared/help-docs/ref';
import { toolError, type ToolOutcome } from './result';
import type { ToolDefinition } from './types';

export const ASK_HELP = 'ask_siteorigin_help';
export const HELP_ARGS = z.strictObject({});
export const HELP_DESCRIPTION =
  'Hand off questions about using SiteOrigin Studio. Call this alone with {}. Studio shows its answer directly. For facts about this site, read the project.';

export function helpDefinition(): ToolDefinition {
  const parameters = z.toJSONSchema(HELP_ARGS, { io: 'input' }) as Record<string, unknown>;
  delete parameters.$schema;
  return { name: ASK_HELP, description: HELP_DESCRIPTION, parameters };
}

export interface HelpAnswer {
  answer: string;
  sources: HelpSource[];
}

export type SiteOriginHelp = (question: string, surface: 'editor' | 'welcome', signal: AbortSignal) => Promise<HelpAnswer>;

export const HELP_UNAVAILABLE = 'Online Help is unavailable. Open Studio Help from the Help menu to search the manual on this computer.';

/**
 * Capture only the original message. No model-provided text, project data, tool result, attachment or
 * earlier chat can enter the request. Keep the service reply outside the model transcript, including when
 * the author also asked for an edit. A repeated call reuses the decision, even after a refusal or failure.
 */
export function createHelpLookup(
  help: SiteOriginHelp,
  question: string,
  surface: 'editor' | 'welcome',
  signal: AbortSignal
): (raw: string) => Promise<ToolOutcome> {
  let pending: Promise<HelpAnswer | undefined> | undefined;
  const stopped = () => toolError('CANCELLED', 'The request was stopped.');
  return async (raw) => {
    if (signal.aborted) return stopped();
    let args: unknown;
    try {
      args = JSON.parse(raw);
    } catch {
      return toolError('INVALID_ARGUMENT', 'Arguments were not valid JSON.');
    }
    const parsed = HELP_ARGS.safeParse(args);
    if (!parsed.success) return toolError('INVALID_ARGUMENT', 'Send {} to ask SiteOrigin Help.');
    pending ??= new Promise<HelpAnswer | undefined>((resolve) => {
      // Stop promptly even if a platform dialog or a manual reader is still closing.
      const stop = () => resolve(undefined);
      signal.addEventListener('abort', stop, { once: true });
      void Promise.resolve()
        .then(() => (signal.aborted ? undefined : help(question, surface, signal)))
        .then(resolve, () => resolve({ answer: HELP_UNAVAILABLE, sources: [] }))
        .finally(() => signal.removeEventListener('abort', stop));
    });
    const reply = await pending;
    if (!reply || signal.aborted) return stopped();
    return {
      ok: true,
      content: { handedOff: true },
      helpAnswer: { answer: reply.answer, sources: storedHelpSources(reply.sources) }
    };
  };
}
