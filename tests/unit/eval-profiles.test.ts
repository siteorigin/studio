import { describe, expect, it } from 'vitest';
import { PROVIDER_MODELS } from '@agent/models';
import { studentModel, teacherCapabilities, TEACHER_TARGETS } from '@agent/teacher';
import { requestToolsTool } from '@agent/tool-groups';
import type { ToolDefinition } from '@agent/types';
import { EVAL_CASES } from '../../scripts/eval/cases';
import { answerReview, scriptedRun, ScriptedAdapter, type ReplayProfile } from '../../scripts/eval/harness';

const tool = (name: string): ToolDefinition => ({ name, description: name, parameters: {} });

function replay(profile: ReplayProfile, id: string) {
  const { options, capabilities } = scriptedRun(profile);
  const adapter = options.adapter(
    EVAL_CASES.find((c) => c.id === id)!,
    () => {
      throw new Error('Unexpected project read');
    }
  );
  expect(adapter).toBeInstanceOf(ScriptedAdapter);
  expect(adapter.capabilities()).toEqual(capabilities);
  return async (...tools: ToolDefinition[]) => {
    const request = { model: options.model, system: '', items: [], tools, maxOutputTokens: 1000 };
    for await (const event of adapter.streamTurn(request, new AbortController().signal)) {
      if (event.type !== 'done') throw new Error(`Unexpected event ${event.type}`);
      return event.toolCalls.map((c) => [c.name, JSON.parse(c.arguments)]);
    }
    throw new Error('The script did not answer');
  };
}

describe('offline profile evaluation', () => {
  it('limits scripted approvals to the exact editor dialog and the entire planned change', () => {
    const review = EVAL_CASES.find((c) => c.id === 'paste-copy-onto-intro-page')!.scriptedReviews![0];
    const q = {
      own: true as const,
      text: 'Remove this content from the site?',
      detail: review.detail,
      choices: ['Keep the content', 'Remove content']
    };
    expect(answerReview(q, review)).toBe('Remove content');
    expect(answerReview(q)).toBe('Keep the content');
    expect(answerReview(q, { kind: 'link', detail: q.detail })).toBe('Keep the content');
    expect(answerReview({ ...q, detail: q.detail + '\nAnother section' }, review)).toBe('Keep the content');
    expect(answerReview({ ...q, own: undefined }, review)).toBeUndefined();
    expect(answerReview({ ...q, widen: true }, review)).toBeUndefined();
    expect(answerReview({ ...q, proposedCopy: [{ label: 'Title', text: 'New' }] }, review)).toBeUndefined();
    expect(answerReview({ ...q, choices: q.choices.toReversed() }, review)).toBeUndefined();
    expect(answerReview({ ...q, choices: [...q.choices, 'Continue'] }, review)).toBeUndefined();
    expect(answerReview({ ...q, text: 'Change this form?' }, review)).toBeUndefined();
  });

  it('supplies the list description only for a matching title, position and choice set', () => {
    const review = EVAL_CASES.find((c) => c.id === 'edit-list-items')!.scriptedReviews![0];
    const q = {
      own: true as const,
      text: 'To include a description, reply with its exact words in quotes. Choose Apply changes for the title alone.',
      detail: review.detail,
      choices: ['Keep the original', 'Apply changes']
    };
    expect(answerReview(q, review)).toEqual('“We check in after handover.”');
    expect(answerReview(q)).toBe('Keep the original');
    expect(answerReview({ ...q, detail: q.detail.replace('Item 4', 'Item 3') }, review)).toBe('Keep the original');
    expect(answerReview({ ...q, detail: q.detail + ' A new price.' }, review)).toBe('Keep the original');
    expect(answerReview({ ...q, choices: q.choices.toReversed() }, review)).toBeUndefined();
    expect(answerReview({ ...q, own: undefined }, review)).toBeUndefined();
  });

  it.each(TEACHER_TARGETS)('replays %s with the same model ID and capabilities as the teacher target', (profile) => {
    const { options, capabilities } = scriptedRun(profile);
    expect(options.provider).toBe(profile === 'siteorigin' ? 'siteorigin' : 'local');
    expect(options.model).toBe(studentModel(profile));
    expect(capabilities).toEqual(teacherCapabilities(profile));
  });
  it('uses the default frontier profile and rejects unknown targets', () => {
    const { options, capabilities } = scriptedRun('frontier');
    expect(options.model).toBe(PROVIDER_MODELS.openai[0].id);
    expect(capabilities.toolSelection).toBe('progressive');
    expect(() => scriptedRun('unlisted')).toThrow('--scripted-profile');
  });
  it.each(TEACHER_TARGETS)('opens the page editing group on every compact %s menu', async (profile) => {
    const step = replay(profile, 'add-services-page-nav');
    const calls = await step(requestToolsTool(['page_options']));
    if (teacherCapabilities(profile).toolSelection === 'compact') expect(calls).toEqual([['request_tools', { groups: ['page_options'] }]]);
    else expect(calls[0][0]).toBe('upsert_page_with_sections');
  });
  it('requests only the groups on the menu and skips an already open group without spending a turn', async () => {
    const brand = replay('frontier', 'brand-retheme');
    const direct = await brand(tool('update_site_brand'), requestToolsTool(['checks']));
    expect(direct).toEqual([['update_site_brand', expect.objectContaining({ siteName: 'Harbour Plumbing' })]]);
    const local = replay('local-2b', 'brand-retheme');
    expect(await local(requestToolsTool(['checks', 'brand']))).toEqual([['request_tools', { groups: ['brand'] }]]);
    expect(await local(tool('update_site_brand'))).toEqual(direct);
    const page = replay('local-0.8b', 'add-services-page-nav');
    expect(await page(requestToolsTool(['assets', 'page_options']))).toEqual([['request_tools', { groups: ['page_options'] }]]);
  });
  it('makes a heading edit with the actual field tool on each menu', async () => {
    const text = 'Calm rooms, clear plans';
    expect(await replay('local-0.8b', 'copy-edit-hero-heading')(tool('set_selected_text'))).toEqual([
      ['set_selected_text', { field: 'heading', text }]
    ]);
    expect(await replay('siteorigin', 'copy-edit-hero-heading')(tool('update_selected_props'))).toEqual([
      ['update_selected_props', { props: { heading: text } }]
    ]);
  });
});
