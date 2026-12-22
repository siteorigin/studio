import { z } from 'zod';
import { HELP_SOURCES_MAX, parseHelpRef } from './ref';

export const HELP_QUESTION_MAX_BYTES = 16 * 1024;
export const HELP_ANSWER_MAX_BYTES = 24 * 1024;

/** See docs/documentation-question-api.md. Neither side needs a conversation, model or project identifier. */
export const helpQuestion = z.strictObject({
  question: z.string().trim().min(1).max(2048)
});

export const helpReply = z.strictObject({
  // The installed reader owns links and actions. The service returns plain text.
  response: z
    .string()
    .trim()
    .min(1)
    .max(4000)
    .refine((text) => !/(?:\]\s*\(|<\/?(?:a|img|script|tool_call|think)\b|(?:https?|javascript|data|file|help):\/\/)/iu.test(text)),
  sources: z
    .array(z.string().refine((ref) => !!parseHelpRef(ref)))
    .max(HELP_SOURCES_MAX)
    .default([])
});

export type HelpQuestion = z.infer<typeof helpQuestion>;
export type HelpReply = z.infer<typeof helpReply>;
