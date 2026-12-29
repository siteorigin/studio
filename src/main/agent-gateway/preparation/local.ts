/** Ready-to-review changes built on the agent's current connection. */
import type { z } from 'zod';
import type { Reply } from '../gateway';
import type { PreparedEdits } from './plans';
import { prepareList } from './list';
import { helperAdvice, type expected, type guideRequest, type guide, type changeList, type prepare } from './args';
import { prepareGuide, type Read } from './bind';
import { type feedbackRequest, pinnedFeedback } from './feedback';

export type Preparation = {
  memory: PreparedEdits;
  read: Read;
  projectId: string;
  revision: number;
  signal: AbortSignal;
};

export async function reviewFeedback(
  { memory, read, projectId, revision, signal }: Preparation,
  input: z.infer<typeof feedbackRequest>
): Promise<Reply> {
  const ask = async (page: string | undefined, values: Record<string, unknown>) => {
    const context = { projectId, revision, reuse: true as const, page, values };
    const result = await prepareGuide(context, false, async () => pinnedFeedback, read);
    signal.throwIfAborted();
    return memory.retain({ task: pinnedFeedback.goal, guide: pinnedFeedback, context, local: false }, result);
  };
  if ('fill' in input) {
    if (input.fill.inspect) return memory.inspect(input.fill.prepared, read);
    const result = await memory.fill(input.fill, async (_task, _guide, context) => {
      if (context.projectId !== projectId || context.revision !== revision)
        return { body: { status: 'unavailable', message: 'Review the comments on the current revision.' } };
      return ask(context.page, context.values ?? {});
    });
    return result ?? { body: { status: 'unavailable', message: 'Choose rows from the latest review or read prepare_feedback again.' } };
  }
  const { page, ...values } = input;
  return ask(page, values);
}

/** The client can supply a template or resume the exact local plan. No
 * consultation with the service is needed for a correction or a preview. */
export async function checkGuide(
  { memory, read, projectId, revision, signal }: Preparation,
  input: z.infer<typeof guideRequest>
): Promise<Reply> {
  const refuse = (message: string): Reply => ({ body: { status: 'unavailable', message } });
  const check = async (
    task: string | string[],
    plan: z.infer<typeof changeList> | z.infer<typeof guide>,
    context: z.infer<typeof prepare>,
    local: boolean,
    model?: string,
    before?: z.infer<typeof expected>
  ): Promise<Reply> => {
    if (projectId !== context.projectId || revision !== context.revision)
      return refuse('The project or revision changed. Read studio_context again.');
    let result: Reply;
    let helper: ReturnType<typeof helperAdvice>;
    if (plan.status === 'list') {
      if (!Array.isArray(task) || task.length !== plan.items.length || plan.items.some((e, i) => e.task !== task[i]))
        return refuse('Choose one task for each row, in order.');
      result = await prepareList(context, plan, read);
      if (local) helper = { mode: 'direct', reason: 'This list needs no local model.' };
    } else {
      if (context.targets) return refuse('Use a separate target for each row of a change list.');
      result = await prepareGuide(
        context,
        local,
        async (ready, device) => {
          helper = helperAdvice(plan, local, ready && (!model || model === device), context);
          return helper === false ? undefined : plan;
        },
        read,
        before
      );
      if (helper === false && local)
        return { body: { status: 'retry_direct', message: 'Studio One changed. Look up this guide without a model.' } };
    }
    signal.throwIfAborted();
    if (helper && !result.isError && result.body.status !== 'unavailable') result.body.helper = helper;
    return context.reuse ? memory.retain({ task, guide: plan, context, local, expected: before }, result) : result;
  };
  if ('fill' in input) {
    if (input.fill.inspect) return memory.inspect(input.fill.prepared, read);
    return (await memory.fill(input.fill, check)) ?? refuse('Check the requested fields and row numbers or prepare the list again.');
  }
  const { task, local = false, prepare: options, template, model } = input;
  if (typeof options.reuse === 'string') {
    if (template || model) return refuse('Resume without a new template or model.');
    const saved = memory.resume(options.reuse, task, options, local);
    if (!saved) return refuse('The plan expired or its scope changed. Prepare again with the original values.');
    return check(task, saved.guide, saved.context, local, undefined, saved.expected);
  }
  return template ? check(task, template, options, local, model, input.expected) : refuse('Supply a guide or a prepared ID.');
}
