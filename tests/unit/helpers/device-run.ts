/**
 * One request to Studio's own on-device model, scripted: each step is the tool calls the model sends, or the words it
 * ends with. The run is the real orchestrator over a real project session, so what it reports can be held against what
 * was saved.
 */
import { expect, onTestFinished } from 'vitest';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Orchestrator } from '@agent/orchestrator';
import { offeredTiers } from '@agent/routing';
import type { DeviceInput } from '@agent/on-device';
import type { AiEvent, ChatContext, ChatMessage } from '@shared/api';
import { SITEORIGIN_AI_MODEL } from '@shared/siteorigin-ai';
import type { ProjectState } from '@shared/types';
import { DeviceModels } from '../../../src/main/on-device';
import { ProjectSession } from '../../../src/main/project/session';

export type DeviceStep = { say: string; calls?: Array<{ name: string; args: object }> } | Array<{ name: string; args: object }>;

export async function deviceProject(state: ProjectState): Promise<ProjectSession> {
  const dir = mkdtempSync(join(tmpdir(), 'so-device-run-'));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  return ProjectSession.create(dir, state);
}

export async function deviceRun(
  session: ProjectSession,
  text: string,
  context: Partial<ChatContext>,
  steps: DeviceStep[],
  opts: { answer?: (choices: string[], detail?: string) => string; onStep?: (step: number, orch: Orchestrator, runId: string) => void } = {}
) {
  const device = new DeviceModels();
  const inputs: DeviceInput[] = [];
  const events: AiEvent[] = [];
  const questions: Array<{ text: string; detail?: string }> = [];
  // By its ID: the same words asked twice are two questions, each with its answer.
  const asked = new Set<string>();
  let runId = '';
  device.attach({
    target: 'local-4b',
    windowTokens: 16_384,
    pageEvidence: true,
    sectionEdits: true,
    sectionInserts: true,
    async *generate(input) {
      const n = inputs.length;
      inputs.push(input);
      opts.onStep?.(n, orch, runId);
      const step = steps[n] ?? { say: 'Done.' };
      const [say, calls] = Array.isArray(step) ? ['', step] : [step.say, step.calls ?? []];
      if (say) yield { type: 'text', delta: say };
      yield {
        type: 'done',
        stopReason: calls.length ? 'tool_use' : 'end',
        text: say,
        toolCalls: calls.map((c, i) => ({ id: `call_${n}_${i}`, name: c.name, arguments: JSON.stringify(c.args) }))
      };
    }
  });
  let done!: () => void;
  const idle = new Promise<void>((resolve) => (done = resolve));
  const orch: Orchestrator = new Orchestrator({
    session: () => session,
    routes: async () =>
      offeredTiers({ on: true, local: 'local-4b', offline: true, frontier: { provider: 'openai', model: null, key: false } }),
    offline: () => true,
    codeEnabled: async () => false,
    adapter: async (_signal, want) => device.forChat(want!.onDevice!, want!.model),
    emit: (event) => {
      events.push(event);
      const q = event.kind === 'message' ? event.message?.questions?.at(-1) : undefined;
      if (q?.id && q.answered === undefined && !asked.has(q.id)) {
        asked.add(q.id);
        questions.push({ text: q.text, ...(q.detail ? { detail: q.detail } : {}) });
        const answer = opts.answer?.(q.choices ?? [], q.detail);
        if (answer !== undefined) queueMicrotask(() => orch.answer(event.runId, q.id!, answer));
      }
    },
    compileAll: async () => [],
    inspectLayout: async () => ({ issues: [] }),
    onBusyChange: (busy) => {
      if (!busy) done();
    }
  });
  const home = session.state.site.homePageId;
  const sent = await orch.send(
    text,
    {
      pageId: home,
      pageTitle: session.state.pages[home].title,
      viewport: 1280,
      selectionLabel: null,
      selection: null,
      ...context
    } as ChatContext,
    undefined,
    { provider: 'siteorigin', model: SITEORIGIN_AI_MODEL.id, routed: true }
  );
  expect(sent.ok, JSON.stringify(sent)).toBe(true);
  runId = sent.runId!;
  await idle;
  const last = events.findLast((e) => e.kind === 'message' && e.message?.result);
  const message = (last?.kind === 'message' ? last.message : undefined) as ChatMessage;
  return { inputs, events, questions, message, result: message.result!, undo: () => orch.undoTurn(sent.runId!) };
}
