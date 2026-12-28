// Direct native generation, with no model server. A loopback stand-in for SiteOrigin catches unexpected escalation.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { MockOpenAIServer, textReply, toolCallReply } from '../unit/mock-openai-server.ts';
import { headingChat } from './fixtures/heading-chat.mjs';
import { launchDevice } from './fixtures/device-app.mjs';
import { clickPreview, eventually, scratch, step } from './harness.mjs';

const { WORK, SHOTS, cleanup } = scratch('ai-on-device');
const server = await new MockOpenAIServer().start();
const { app, win, errors } = await launchDevice(WORK, {
  SITEORIGIN_TEST_DEVICE: '1',
  // A developer's normal Help endpoint must be ignored during automated runs.
  SITEORIGIN_HELP_URL: server.baseURL + '/help',
  SITEORIGIN_HOSTED_AI_URL: new URL(server.baseURL).origin
}).catch(async (error) => {
  await server.stop();
  cleanup();
  throw error;
});
try {
  const install = (target, tool, args, promptTokens) =>
    app.evaluate(
      (_electron, { target, tool, args, promptTokens }) => {
        const models = globalThis[Symbol.for('siteorigin.test.device')];
        const old = globalThis.releaseTestStudent;
        const requests = (globalThis.studentRequests = []);
        globalThis.releaseTestStudent = models.attach({
          target,
          windowTokens: target === 'local-0.8b' ? 12288 : 16384,
          ...(promptTokens ? { countInputTokens: () => promptTokens } : {}),
          async *generate(body, signal) {
            requests.push(body);
            if (!tool) {
              if (!signal.aborted) await new Promise((resolve) => signal.addEventListener('abort', resolve, { once: true }));
              return;
            }
            if (requests.length === 1)
              yield {
                type: 'done',
                text: '',
                stopReason: 'tool_use',
                toolCalls: [{ id: 'edit', name: tool, arguments: JSON.stringify(args) }]
              };
            else
              yield {
                type: 'done',
                text: 'I updated the heading.',
                stopReason: 'end',
                toolCalls: []
              };
          }
        });
        old?.();
      },
      { target, tool, args, promptTokens }
    );
  const status = () => win.evaluate(() => window.builder.ai.bundledModel());
  const title = 'A home to grow into';
  await win.evaluate(() => window.builder.app.setSettings({ ai: { provider: 'siteorigin', routing: 'automatic', frontier: null } }));
  assert.equal((await status()).state, 'unavailable');
  // The runtime's template uses more space than the editor's estimate on this small request.
  await install('local-0.8b', 'set_selected_text', { field: 'heading', text: title }, 2048);
  assert.deepEqual(await status(), { state: 'ready', target: 'local-0.8b', model: 'Studio One Small', windowTokens: 12288 });
  const { heading, initial, hero, snapshot, send, messages } = await headingChat(win, WORK);
  const checkMeter = async (size, model) => {
    await win.locator('.composer .context-meter').click();
    await eventually(async () => {
      assert.ok((await win.locator('.context-popover-count').innerText()).endsWith(`of ${size} tokens`));
      assert.ok((await win.locator('.context-popover-note').first().innerText()).includes(model));
    });
    await win.keyboard.press('Escape');
    await win.locator('.context-popover-count').waitFor({ state: 'hidden' });
  };
  const expectTurn = async (request, model, tool) => {
    const result = await send(request);
    assert.equal(result.status, 'completed', result.summary);
    assert.equal(result.canUndo, true);
    const last = (await messages()).at(-1);
    assert.equal(last.model.provider, 'local');
    assert.equal(last.model.id, model);
    assert.equal(last.model.tier, 'local');
    const bodies = await app.evaluate(() => globalThis.studentRequests);
    assert.equal(bodies.length, 2);
    const [first, next] = bodies;
    assert.ok(first.tools.length <= 4);
    assert.ok(first.tools.some((t) => t.function.name === tool));
    assert.equal(first.messages[0].role, 'system');
    assert.ok(first.messages[0].content.length < 1000);
    assert.ok(first.maxOutputTokens > 4096);
    assert.equal(next.messages.at(-1).name, tool);
    assert.equal(next.messages.at(-1).tool_call_id, 'edit');
    assert.deepEqual(next.messages.at(-2).tool_calls[0].function, {
      name: tool,
      arguments: tool === 'set_selected_text' ? { field: 'heading', text: title } : { property: 'color', value: 'red' }
    });
    assert.equal(server.requests.length, 0);
  };
  step('automatic editing follows the loaded model and never contacts the server for selected text or color');
  await checkMeter('12.3k', 'Studio One Small');
  await expectTurn(`Set this heading to "${title}".`, 'siteorigin-qwen3.5-0.8b', 'set_selected_text');
  assert.equal(await app.evaluate(() => globalThis.studentRequests[0].maxOutputTokens), 12288 - 2048);
  const renamed = structuredClone(initial);
  hero(renamed).props.heading = title;
  assert.deepEqual(await snapshot(), renamed);
  await eventually(async () => assert.equal(await heading.innerText(), title));
  await install('local-2b', 'set_selected_style', { property: 'color', value: 'red' });
  assert.deepEqual(await status(), { state: 'ready', target: 'local-2b', model: 'Studio One Standard', windowTokens: 16384 });
  await checkMeter('16.4k', 'Studio One Standard');
  await expectTurn('Make the heading red.', 'siteorigin-qwen3.5-2b', 'set_selected_style');
  const colored = structuredClone(renamed);
  hero(colored).overrides = { ...hero(colored).overrides, heading: { base: { color: 'red' } } };
  assert.deepEqual(await snapshot(), colored);
  await eventually(async () => assert.equal(await heading.evaluate((el) => getComputedStyle(el).color), 'rgb(255, 0, 0)'));
  await win.screenshot({ path: join(SHOTS, 'on-device.png') });
  await win.locator('.msg-ai').last().getByRole('button', { name: 'Undo all', exact: true }).click();
  await eventually(async () => assert.deepEqual(await snapshot(), renamed));
  step('without a test endpoint, a Help handoff ends in one generation with local manual access');
  await install('local-2b', 'ask_siteorigin_help', {});
  await win.getByRole('button', { name: /^What your next message does: Edit/ }).click();
  await win.getByRole('menuitemradio', { name: /^Ask/ }).click();
  const help = await send('Where do I change the shared colors in this theme?');
  assert.equal(help.status, 'no-changes', help.summary);
  assert.equal(help.canUndo, false);
  assert.equal((await messages()).at(-1).model.id, 'siteorigin-qwen3.5-2b');
  const byline = await win.locator('.turn-model').last().innerText();
  assert.match(byline, /Studio One Standard on this computer/);
  assert.doesNotMatch(byline, /Local model|tier/);
  await win
    .getByText(
      'Automatic routing may send your next message and recent chat with Studio One Standard and Studio One Small to a hosted model. Those messages leave this computer.',
      { exact: true }
    )
    .waitFor();
  const [question, followup] = await app.evaluate(() => globalThis.studentRequests);
  assert.ok(question.tools.some((t) => t.function.name === 'ask_siteorigin_help'));
  assert.ok(!question.tools.some((t) => /^(update_|set_|apply_|style_|upsert_)/.test(t.function.name)));
  assert.doesNotMatch(question.messages[0].content, /Create a redesigned copy/);
  assert.equal(followup, undefined, 'Help needs no second generation');
  assert.match(help.summary, /Online Help is unavailable/);
  assert.match(help.summary, /Studio Help from the Help menu/);
  assert.equal((await messages()).at(-1).activities.filter((a) => a.tool === 'ask_siteorigin_help' && a.status === 'done').length, 1);
  assert.equal(server.requests.length, 0);
  assert.deepEqual(await snapshot(), renamed);
  await win.locator('.msg-ai').last().getByText('SiteOrigin Help, site unchanged', { exact: true }).waitFor();
  // The menu can close with the pointer on Start fresh. Its tip must leave the composer usable.
  const askMode = win.getByRole('button', { name: /^What your next message does: Ask/ });
  await win.getByRole('button', { name: 'Start fresh', exact: true }).hover();
  const freshTip = win.locator('.tip-state:visible').filter({ hasText: 'Starts a new conversation' });
  await freshTip.waitFor();
  const tipBounds = await freshTip.boundingBox();
  const modeBounds = await askMode.boundingBox();
  assert.ok(tipBounds && modeBounds && tipBounds.y + tipBounds.height <= modeBounds.y, 'Start fresh tip covers Ask');
  await win.screenshot({ path: join(SHOTS, 'on-device-ask.png') });
  await win.keyboard.press('Escape');
  await freshTip.waitFor({ state: 'hidden' });
  await win.screenshot({ path: join(SHOTS, 'on-device-help.png'), animations: 'disabled' });
  await askMode.click();
  await win.getByRole('menuitemradio', { name: /^Edit/ }).click();
  step('pin this chat to the loaded weights, then change the load without sending the draft elsewhere');
  await win.locator('.composer-model').click();
  const deviceChoice = win.getByRole('menuitemradio', { name: 'Studio One Standard on this computer only' });
  await deviceChoice.waitFor();
  await deviceChoice.getByText('Studio One', { exact: true }).waitFor();
  await win.screenshot({ path: join(SHOTS, 'on-device-menu.png'), animations: 'disabled' });
  await deviceChoice.click();
  await win.locator('.composer-model').getByText('Studio One', { exact: true }).waitFor();
  await win.getByRole('button', { name: /^This chat: Studio One Standard on this computer/ }).waitFor();
  assert.equal(await win.getByText(/Automatic routing may send/).count(), 0);
  await checkMeter('16.4k', 'Studio One Standard');
  await install('local-2b', 'set_selected_text', { field: 'heading', text: 'Find your garden' });
  const pinned = await send('Set this heading to "Find your garden".');
  assert.equal(pinned.status, 'completed', pinned.summary);
  assert.deepEqual((await messages()).at(-1).model, {
    provider: 'local',
    id: 'siteorigin-qwen3.5-2b',
    label: 'Studio One Standard',
    onDevice: 'local-2b'
  });
  await eventually(async () => assert.equal(await heading.innerText(), 'Find your garden'));
  await win.locator('.msg-ai').last().getByRole('button', { name: 'Undo all', exact: true }).click();
  await eventually(async () => assert.deepEqual(await snapshot(), renamed));
  step('confirm a new card and a rename together, without changing the heading or asking for new copy');
  await install('local-2b', 'set_selected_text', { field: 'heading', text: 'Wrong field' });
  const pageId = renamed.site.homePageId;
  const services = Object.values(renamed.pages[pageId].nodes).find(
    (n) => n.kind === 'instance' && n.definitionId === 'foundation.features.grid'
  );
  const layers = win.locator('.rail [aria-label="Layers"]');
  if ((await layers.getAttribute('aria-pressed')) !== 'true') await layers.click();
  await win.locator('.layers-tree [role="treeitem"][data-node="' + services.id + '"]').click();
  const chat = win.locator('.rail-right [data-rail="ai"]');
  if ((await chat.getAttribute('aria-pressed')) !== 'true') await chat.click();
  const pendingCards = send('Rename the first card to “Kitchen layouts” and add a card about colour matching.');
  const approval = win.locator('.question-card');
  await approval.getByText(/Colour matching.*no description/).waitFor({ timeout: 15000 });
  assert.deepEqual(await snapshot(), renamed);
  await approval.getByRole('button', { name: 'Apply changes', exact: true }).click();
  const cards = await pendingCards;
  assert.equal(cards.status, 'completed', cards.summary);
  assert.equal(cards.canUndo, true);
  assert.deepEqual(await app.evaluate(() => globalThis.studentRequests), []);
  const saved = (await snapshot()).pages[pageId].nodes[services.id];
  const [first, ...others] = services.props.items;
  assert.deepEqual(saved.props.items.slice(0, -1), [{ ...first, title: 'Kitchen layouts' }, ...others]);
  assert.equal(saved.props.items.at(-1).title, 'Colour matching');
  assert.equal(saved.props.items.at(-1).description, '');
  assert.deepEqual(saved, { ...services, props: { ...services.props, items: saved.props.items } });
  await win.locator('.msg-ai').last().getByRole('button', { name: 'Undo all', exact: true }).click();
  await eventually(async () => assert.deepEqual(await snapshot(), renamed));
  step('answer a spacing question from actual theme measurements without asking the model to guess');
  await install('local-2b', 'set_selected_style', { property: 'paddingBlock', value: '0px' });
  const dimensions = await send('How much vertical padding does this section have on phones? Explain only.');
  assert.equal((await messages()).at(-2).context.mode, 'ask');
  assert.equal(dimensions.status, 'no-changes', dimensions.summary);
  assert.equal(dimensions.canUndo, false);
  assert.deepEqual(await app.evaluate(() => globalThis.studentRequests), []);
  assert.match((await messages()).at(-1).text, /390px.*64\.3px.*padding/);
  assert.deepEqual(await snapshot(), renamed);
  step('measure default section spacing in the phone preview and step it down without changing other screen sizes');
  await install('local-2b', 'set_selected_style', { scope: 'phone', property: 'paddingBlock', value: 'smaller' });
  const spaced = await send('This section has too much space above and below it on phones. Reduce it on phones only.');
  assert.equal(spaced.status, 'completed', spaced.summary);
  assert.equal(spaced.canUndo, true);
  assert.equal(await app.evaluate(() => globalThis.studentRequests.length), 1);
  assert.match((await messages()).at(-1).text, /48px/);
  assert.equal(server.requests.length, 0);
  const smaller = structuredClone(renamed);
  smaller.pages[pageId].nodes[services.id].overrides = {
    ...services.overrides,
    root: { ...services.overrides?.root, phone: { paddingBlock: { token: 'space.2xl' } } }
  };
  assert.deepEqual(await snapshot(), smaller);
  await win.locator('.msg-ai').last().getByRole('button', { name: 'Undo all', exact: true }).click();
  await eventually(async () => assert.deepEqual(await snapshot(), renamed));
  if ((await layers.getAttribute('aria-pressed')) === 'true') await layers.click();
  await clickPreview(win, heading);
  if ((await chat.getAttribute('aria-pressed')) !== 'true') await chat.click();
  step('unload the pinned weights during generation and recover on the same model');
  await install('local-2b', null, null);
  const pending = send('Change this heading to "A different garden".');
  await eventually(async () => assert.equal(await app.evaluate(() => globalThis.studentRequests.length), 1));
  await app.evaluate(() => globalThis.releaseTestStudent());
  const interrupted = await pending;
  assert.equal(interrupted.status, 'failed', interrupted.summary);
  assert.match(interrupted.summary, /no longer loaded/);
  assert.equal(server.requests.length, 0);
  assert.deepEqual(await snapshot(), renamed);
  await install('local-2b', 'set_selected_text', { field: 'heading', text: 'Unused' });
  await win.getByRole('button', { name: /^This chat: Studio One Standard on this computer/ }).waitFor();
  const draft = 'An unsent message';
  await win.fill('.composer textarea', draft);
  await install('local-0.8b', 'set_selected_text', { field: 'heading', text: 'Unused' });
  // What it says depends on this computer's downloads: always the size by name, and never to wait for nothing.
  const paused = win.locator('.chat-connect [role="status"]').filter({
    hasText:
      /^Studio One Standard (needs a download\. Connect to the internet|can't be downloaded here\. Choose another model|isn’t on this computer|isn’t available right now|can’t run)/
  });
  await paused.waitFor();
  assert.equal(await win.locator('.composer textarea').count(), 0);
  assert.ok(await win.getByRole('button', { name: 'New conversation', exact: true }).isEnabled());
  const editDraft = win.getByRole('button', { name: 'Edit unsent draft' });
  await editDraft.waitFor();
  assert.deepEqual(await app.evaluate(() => globalThis.studentRequests), []);
  await win.screenshot({ path: join(SHOTS, 'on-device-paused.png') });
  await editDraft.click();
  await eventually(async () => assert.equal(await win.inputValue('.composer textarea'), draft));
  await eventually(async () => assert.ok(await win.locator('.composer textarea').evaluate((el) => el === document.activeElement)));
  assert.equal(await win.locator('.composer .send-btn').count(), 0);
  assert.deepEqual(await app.evaluate(() => globalThis.studentRequests), []);
  assert.equal(server.requests.length, 0);
  await app.evaluate(() => globalThis.releaseTestStudent());
  assert.equal((await status()).state, 'unavailable');
  await paused.waitFor();
  assert.equal(server.requests.length, 0);
  step('the same weights come back to the same chat, with the draft still unsent');
  await install('local-2b', 'set_selected_text', { field: 'heading', text: 'Unused' });
  await win.getByRole('button', { name: /^This chat: Studio One Standard on this computer/ }).waitFor();
  await win.locator('.composer .send-btn').waitFor();
  assert.equal(await win.inputValue('.composer textarea'), draft);
  assert.equal(await paused.count(), 0);
  assert.deepEqual(await app.evaluate(() => globalThis.studentRequests), []);
  await app.evaluate(() => globalThis.releaseTestStudent());
  await paused.waitFor();
  assert.equal(server.requests.length, 0);
  await win.getByRole('button', { name: 'Choose another model' }).click();
  await win.getByRole('menuitemradio', { name: /^Automatic:/ }).click();
  await eventually(async () => assert.equal(await win.inputValue('.composer textarea'), draft));
  await checkMeter('1M', 'Studio Two');
  server.script(
    { body: JSON.stringify({ access_token: 'test-session-on-loopback', expires_in: 900, token_type: 'Bearer' }) },
    toolCallReply('update_selected_props', { props: { heading: 'Open doors' } }, { id: 'hosted' }),
    textReply('I changed the heading.')
  );
  const result = await send('Change this heading to "Open doors".');
  assert.equal(result.status, 'completed', result.summary);
  assert.equal((await messages()).at(-1).model.id, 'siteorigin-qwen4-35b-a3b');
  assert.deepEqual(
    server.requests.map((r) => r.url),
    ['/v1/sessions', '/v1/chat/completions', '/v1/chat/completions']
  );
  await eventually(async () => assert.equal(await heading.innerText(), 'Open doors'));
  assert.deepEqual(errors, []);
  console.log('Native edits, undo, local guidance, pinning, replacement and explicit routing after unloading passed.');
} finally {
  await app.close();
  await server.stop();
  cleanup();
}
