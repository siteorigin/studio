import { createHelpLookup, helpDefinition, type SiteOriginHelp } from '@agent/help-tools';
import type { StartupChatTool } from './startup-chat';

/** Bind only this Welcome question. Never expose recent projects, design inventory or the chat to Help. */
export function startupHelpTool(help: SiteOriginHelp, question: string, signal: AbortSignal): StartupChatTool {
  return { definition: helpDefinition(), run: createHelpLookup(help, question, 'welcome', signal) };
}
