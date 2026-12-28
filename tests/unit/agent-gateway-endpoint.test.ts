import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { waitForPreviewEndpoints } from '../../src/main/project/endpoint-preview';
import { createAgentEndpoints } from '../../src/main/project/agent-endpoints';
import { rig, closeRigs } from './helpers/agent-gateway';

afterEach(closeRigs);
describe('testing a local endpoint over MCP', () => {
  it('separates completing the tool, the HTTP status and the result of exact assertions', async () => {
    const r = await rig();
    r.settings.developerMode = true;
    const folder = join(r.session.dir, 'src/routes/api/estimate');
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, '+server.js'), 'export function POST() {}');
    const fetch = vi.fn(async () =>
      Response.json({ items: [{ unit: 36000, stock: null }], backOffice: 'only in the preview' }, { status: 201 })
    );
    const ready = vi.fn(async (_files: string[]) => true);
    const host = r.studio.runHost;
    r.studio.runHost = () => ({
      ...host(r.session),
      endpoints: (_session, runId, signal) =>
        createAgentEndpoints({
          session: r.session,
          runId,
          signal,
          blocked: async () => null,
          stillAllowed: () => true,
          previewReady: ready,
          preview: () => 'http://127.0.0.1:5180',
          restartPreview: () => undefined,
          fetch
        })
    });
    const send = (unit: number, path = 'items[0].unit') =>
      r.call('studio_act', {
        operation: 'test_endpoint',
        input: {
          method: 'POST',
          path: '/api/estimate',
          body: '{}',
          expect: {
            status: 201,
            json: [
              { path, equals: unit },
              { path: 'items[0].stock', equals: null }
            ]
          }
        }
      });
    expect((await send(36000, 'items[].unit')).isError).toBe(true);
    expect(r.asked).toHaveLength(0);
    expect((await send(36000)).isError).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
    r.author.answer = () => 'Send it';
    const before = await r.call('studio_context', {});
    const answer = await send(36000);
    expect(answer.isError).toBeUndefined();
    expect(answer.body).toMatchObject({
      status: 'done',
      httpStatus: 201,
      met: true,
      projectId: before.body.projectId,
      revision: before.body.revision
    });
    expect(JSON.stringify(answer.body)).not.toMatch(/backOffice|only in the preview/);
    const wrong = await send(360);
    expect(wrong.body).toMatchObject({ status: 'done', httpStatus: 201, met: false });
    expect(JSON.stringify(wrong.body)).not.toContain('36000');
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(r.asked).toHaveLength(3);
    expect(ready).toHaveBeenCalledWith(['src/routes/api/estimate/+server.js']);
    ready.mockResolvedValueOnce(false);
    expect((await send(36000)).isError).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(r.asked).toHaveLength(4);
    expect((await r.call('studio_context', {})).body.revision).toBe(before.body.revision);
  });
});

it('waits for a new endpoint in the development server’s route table without calling any site handler', async () => {
  const { session } = await rig();
  const root = join(session.dir, '.svelte-kit/generated/dev');
  mkdirSync(root, { recursive: true });
  const file = join(root, 'app-manifest.js');
  const files = ['src/routes/api/(shop)/estimate/+server.ts'];
  const table = (id: string, endpoint: boolean) =>
    writeFileSync(file, 'export const routes = [\n' + JSON.stringify({ id, page: true, endpoint }) + '\n];');
  writeFileSync(file, 'export const routes = [');
  expect(await waitForPreviewEndpoints(session.dir, files, () => true, 0)).toBe(false);
  table('/api/estimate', true);
  expect(await waitForPreviewEndpoints(session.dir, files, () => true, 0)).toBe(false);
  table('/api/(shop)/estimate', false);
  expect(await waitForPreviewEndpoints(session.dir, files, () => true, 0)).toBe(false);
  const wait = waitForPreviewEndpoints(session.dir, files, () => true);
  table('/api/(shop)/estimate', true);
  expect(await wait).toBe(true);
  expect(await waitForPreviewEndpoints(session.dir, files, () => false)).toBe(false);
});
