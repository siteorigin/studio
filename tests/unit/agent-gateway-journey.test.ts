import { afterEach, expect, it } from 'vitest';
import { closeRigs, rig } from './helpers/agent-gateway';
import type { PageOutline } from '../../src/main/review-outline';

afterEach(closeRigs);
type Item = PageOutline['items'][number];
function tree(items: Item[]) {
  return { items, total: items.length, counts: { headings: 0, links: 0, controls: 0, landmarks: 0, images: 0 } };
}
const heading = { role: 'heading', name: 'Dates', level: 1 };
const field = { role: 'textbox', name: 'Your email', required: true };
const submit = { role: 'button', name: 'Request a place' };
const earlier = { role: 'link', name: 'View dates', occurrence: 1 };
const later = { ...earlier, occurrence: 2 };

async function site() {
  const r = await rig();
  const state = r.session.state;
  const [home, programme, visit] = state.site.pageOrder.map((id) => state.pages[id]);
  const route = programme.route;
  const calls: string[] = [];
  const released: string[] = [];
  const prepare = r.studio.preparePage;
  const release = r.studio.releasePage;
  r.studio.preparePage = async (s, id, opening) => {
    calls.push(id);
    return prepare(s, id, opening);
  };
  r.studio.releasePage = async (key) => {
    released.push(key);
    return release(key);
  };
  const steps = [{ name: 'View dates', occurrence: 2, openDisclosure: 'Menu', to: programme.id }];
  const input = { pageId: home.id, viewport: 390, steps, heading: 'Dates', controls: ['Your email', 'Request a place'] };
  const run = (changes = {}, proposal?: unknown) =>
    r.call('studio_read', { operation: 'check_journey', input: { ...input, ...changes }, proposal });
  const disclosure = { role: 'disclosure', name: 'Menu', expanded: false };
  const closed = { ...tree([disclosure]), reading: tree([disclosure]) };
  const first = tree([earlier, later]);
  const second = tree([heading, field, submit]);
  const start = { reading: first, ...tree([{ ...later, journeyRoute: route }]) };
  const end = { reading: second, ...tree([field, submit]) };
  r.studio.outline = async (_url, width, _signal, request) => {
    expect(width).toBe(390);
    expect(request).toMatchObject({ order: 'tab', orderOnly: true, compareReading: true });
    return { ok: true, outline: calls.at(-1) === home.id ? (request.openDisclosure ? start : closed) : end };
  };
  return { r, run, home, programme, visit, start, end, closed, steps, route, calls, released };
}

it('checks the rendered link and destination in the draft, with the same identities and no changes', async () => {
  const { r, run, home, programme, route, calls, released } = await site();
  const { body: info } = await r.call('studio_context');
  const { body: found } = await r.call('studio_find', { query: 'Check the visitor journey from the homepage to a form', limit: 1 });
  expect(found.found).toMatchObject([{ id: 'check_journey', effect: 'read' }]);
  const { body: proposed } = await r.call('studio_edit', {
    projectId: info.projectId,
    revision: info.revision,
    mode: 'preview',
    changes: [{ operation: 'update_page_seo', input: { pageId: programme.id, seoTitle: 'Dates' } }]
  });
  expect(proposed.status).toBe('proposed');
  const before = structuredClone(r.session.state);
  const { body } = await run({}, proposed.proposal);
  expect(body, JSON.stringify(body)).toMatchObject({
    status: 'verified',
    width: 390,
    proposal: proposed.proposal,
    proposalVersion: proposed.proposalVersion,
    steps: [{ page: home.route, name: 'View dates', occurrence: 2, tab: 1, to: route, openDisclosure: 'Menu', disclosureTab: 1 }],
    arrival: {
      page: route,
      heading: 'Dates',
      controls: [
        { name: field.name, role: 'textbox', required: true, tab: 1 },
        { name: submit.name, role: 'button', tab: 2 }
      ]
    },
    notChecked: expect.arrayContaining(['clicks', 'form submission'])
  });
  expect(calls).toEqual([home.id, programme.id]);
  expect(new Set(released).size).toBe(2);
  expect(r.session.state).toEqual(before);
  expect((await r.call('studio_context')).body.revision).toBe(info.revision);
});

it('never guesses between duplicate links, follows a different destination or skips an unreachable link', async () => {
  const { run, steps, visit, home, calls, released } = await site();
  const check = async (step: object, reason: string) => {
    const { body } = await run({ steps: [step] });
    expect(body).toMatchObject({ status: 'blocked', at: 1, reason, page: home.route, steps: [] });
  };
  await check({ name: 'View dates', openDisclosure: 'Menu' }, 'ambiguous');
  await check({ ...steps[0], occurrence: 1 }, 'tab');
  await check({ ...steps[0], occurrence: 3 }, 'missing');
  await check({ ...steps[0], to: visit.route }, 'destination');
  expect(calls).toEqual(Array(4).fill(home.id));
  expect(new Set(released).size).toBe(4);
});

it('distinguishes missing, disabled, renamed and inaccessible controls, and refuses incomplete readings', async () => {
  const { run, start, end, route } = await site();
  const wrong = (await run({ heading: 'Wrong heading' })).body;
  expect(wrong).toMatchObject({ status: 'blocked', at: 2, reason: 'heading', page: route, heading: 'Wrong heading' });
  expect(wrong.arrival).not.toHaveProperty('heading');
  expect((await run({ controls: ['Confirm'] })).body).toMatchObject({ status: 'blocked', at: 2, reason: 'missing' });
  end.reading.items[1] = { ...field, disabled: true };
  expect((await run()).body).toMatchObject({ status: 'blocked', at: 2, reason: 'disabled' });
  end.reading.items[1] = field;
  end.items[0] = { ...field, controlAtRest: null };
  expect((await run()).body).toMatchObject({ status: 'blocked', at: 2, reason: 'tab' });
  start.reading.total++;
  expect((await run()).body).toMatchObject({ status: 'incomplete', at: 1 });
});

it('never treats a URL label or a simulated action as a verified native link', async () => {
  const { run, start, route, r } = await site();
  start.items[0] = { ...later, destination: route };
  expect((await run()).body).toMatchObject({ status: 'blocked', at: 1, reason: 'link' });
  r.studio.outline = async () => ({ ok: false, reason: 'failed', detail: 'Unmeasured menu' });
  expect((await run()).body).toMatchObject({ status: 'incomplete', at: 1, message: 'Unmeasured menu' });
});

it('requires a bounded path of local links and declines an unavailable start before loading a page', async () => {
  const { run, calls, steps } = await site();
  for (const changes of [
    { pageId: 'missing' },
    { steps: [] },
    { steps: Array(5).fill(steps[0]) },
    { steps: [{ name: 'Submit', click: true }] },
    { controls: [''] },
    { url: 'https://visitor.example/' },
    { steps: [{ name: 'Buy', occurrence: 0 }] },
    { steps: [{ name: 'Buy', to: 'https://shop.example/' }] }
  ]) {
    expect((await run(changes)).isError, JSON.stringify(changes)).toBe(true);
  }
  expect(calls).toHaveLength(0);
});

it('checks the disclosure itself before inspecting the links it would reveal', async () => {
  const { run, r, closed, calls } = await site();
  closed.items = [];
  closed.total = 0;
  const { body } = await run();
  expect(body).toMatchObject({ status: 'blocked', reason: 'tab', at: 1, disclosure: 'Menu' });
  expect(calls).toHaveLength(1);
  expect((await r.call('studio_context')).body.proposals).toEqual([]);
});

it('does not certify hidden pages or a route that only exists in an earlier version', async () => {
  const { run, programme, r, steps, start } = await site();
  const change = async (input: Record<string, unknown>) => {
    const { error } = await r.session.apply({ operations: [{ type: 'page.update', pageId: programme.id, ...input }] } as never, {
      label: 'By hand',
      source: 'user',
      codeAllowed: true
    });
    expect(error?.message).toBeUndefined();
  };
  await change({ passwordProtected: true });
  expect((await run()).isError).toBe(true);
  expect((await run({ steps: [{ ...steps[0], to: undefined }] })).body).toMatchObject({ status: 'blocked', reason: 'route' });
  await change({ passwordProtected: false });
  start.items[0].journeyRoute = '/old-location/';
  expect((await run()).body).toMatchObject({ status: 'blocked', reason: 'route' });
});

it('checks what an arrival control does as well as its name', async () => {
  const { run } = await site();
  const question = { name: field.name, role: 'textbox', required: true };
  const button = { name: submit.name, role: 'button' };
  const check = async (control: object) => (await run({ controls: [control, button] })).body;
  expect(await check(question)).toMatchObject({
    status: 'verified',
    arrival: {
      controls: [
        { ...question, tab: 1 },
        { ...button, tab: 2 }
      ]
    }
  });
  expect(await check({ ...question, role: 'button' })).toMatchObject({
    status: 'blocked',
    reason: 'role',
    name: field.name,
    actual: 'textbox'
  });
  expect(await check({ ...question, required: false })).toMatchObject({ status: 'blocked', reason: 'required', actual: true });
  expect(await check({ ...button, required: true })).toMatchObject({ status: 'blocked', reason: 'required', actual: false });
  expect(await check(button)).toMatchObject({ status: 'blocked', reason: 'duplicate' });
});

it('retains the successful steps before a wrong turn and releases every page', async () => {
  const { run, steps, end, route, home, visit, released, calls, programme } = await site();
  const forward = { role: 'link', name: 'Book', journeyRoute: visit.route };
  end.reading.items.push(forward);
  end.reading.total++;
  end.items.push(forward);
  end.total++;
  const path: { name: string; to: string }[] = [...steps, { name: 'Book', to: home.route }];
  expect((await run({ steps: path })).body).toMatchObject({
    status: 'blocked',
    reason: 'destination',
    at: 2,
    page: route,
    to: visit.route,
    steps: [{ to: route }]
  });
  expect(calls).toEqual([home.id, programme.id]);
  path[1].to = visit.route;
  expect((await run({ steps: path })).body).toMatchObject({
    status: 'verified',
    steps: [{ to: route }, { to: visit.route, tab: 3 }],
    arrival: { page: visit.route }
  });
  expect(calls.slice(2)).toEqual([home.id, programme.id, visit.id]);
  expect(new Set(released).size).toBe(5);
});

it('cannot return a verified result after another editor saves a change mid-check', async () => {
  const { run, r, programme, released } = await site();
  const inspect = r.studio.outline;
  let changed = false;
  r.studio.outline = async (...args) => {
    if (!changed) {
      changed = true;
      const { error } = await r.session.apply({ operations: [{ type: 'page.update', pageId: programme.id, title: 'Changed' }] } as never, {
        label: 'By hand',
        source: 'user',
        codeAllowed: true
      });
      expect(error?.message).toBeUndefined();
    }
    return inspect(...args);
  };
  const result = await run();
  expect(result.isError).toBe(true);
  expect(result.body.status).not.toBe('verified');
  expect(released.length).toBeGreaterThan(0);
});

it('surfaces Project health findings on the destination while keeping the keyboard evidence', async () => {
  const fixture = await site();
  const { r, start, steps, run } = fixture;
  const { body: ctx } = await r.call('studio_context');
  const path = '/enquiries/';
  const { body: draft } = await r.call('studio_edit', {
    projectId: ctx.projectId,
    revision: ctx.revision,
    mode: 'preview',
    changes: [
      {
        operation: 'upsert_page_with_sections',
        input: {
          slug: path,
          title: 'Enquiries',
          sections: [{ componentId: 'contact.form', props: { heading: heading.name, submitLabel: submit.name, endpoint: '' } }]
        }
      }
    ]
  });
  expect(draft.status, JSON.stringify(draft).slice(0, 480)).toBe('proposed');
  expect((await run({}, draft.proposal)).body).toMatchObject({ status: 'verified' });
  start.items[0].journeyRoute = path;
  const input = { steps: [{ ...steps[0], to: path }] };
  const result = await run(input, draft.proposal);
  expect(result.body).toMatchObject({
    status: 'review',
    reason: 'form_setup',
    arrival: {
      page: path,
      controls: [{ name: field.name }, { name: submit.name }],
      formIssues: [{ code: 'FORM_UNCONNECTED', owner: { kind: 'page' }, nodeId: expect.any(String) }]
    }
  });
  const { end } = fixture;
  end.reading.items[2] = { ...submit, disabled: true };
  expect((await run(input, draft.proposal)).body).toMatchObject({
    status: 'blocked',
    reason: 'disabled',
    arrival: { formIssues: [{ code: 'FORM_UNCONNECTED' }], controls: [{ name: field.name }] }
  });
  expect((await run({ ...input, controls: undefined }, draft.proposal)).body).toMatchObject({
    status: 'verified',
    arrival: { page: path, controls: [] }
  });
});
