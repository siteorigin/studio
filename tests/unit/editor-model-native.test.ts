import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import { editorPlan } from '../../src/main/editor-models/catalogue';
import { openNative } from '../../src/main/editor-models/native';
import type { EditorBackend } from '@shared/editor-models';

const launch = vi.hoisted(() => vi.fn());
vi.mock('node:child_process', async (importOriginal) => ({
  ...(await importOriginal<typeof import('node:child_process')>()),
  spawn: launch
}));

/** An in-memory pipe. No child process and no device required. */
function pipe(backend: EditorBackend, toolContext?: boolean, context: unknown = 24576, chatContext?: boolean) {
  const stdin = new PassThrough(),
    stdout = new PassThrough();
  const child = Object.assign(new EventEmitter(), {
    stdin,
    stdout,
    exitCode: null,
    killed: false,
    kill: vi.fn(() => {
      child.killed = true;
      queueMicrotask(() => child.emit('close'));
    })
  });
  launch.mockImplementationOnce(() => {
    queueMicrotask(() => stdout.write(JSON.stringify({ ready: true, backend, toolContext, context, chatContext }) + '\n'));
    return child;
  });
  const frames: Array<{ id: number; limit: number; prompt: number[] }> = [];
  stdin.setEncoding('utf8').on('data', (s: string) => frames.push(JSON.parse(s)));
  const answer = (id: number) => stdout.write(JSON.stringify({ id, tokens: [42], stop: 'eos' }) + '\n');
  return { child, frames, answer };
}
describe('preparing the native editor engine', () => {
  it('requires a verified helper with enough context and enforces the selected limit on the pipe', async () => {
    const plan = editorPlan('darwin-arm64', 'local-4b', 'q4', 'balanced', 131072);
    const signal = new AbortController().signal;
    for (const limit of [24576, 400000, '262144']) {
      const old = pipe('mlx', true, limit);
      await expect(openNative('.tmp/device', plan, false, signal)).rejects.toThrow('engine stopped');
      expect(old.child.kill).toHaveBeenCalledOnce();
    }
    const { frames, child } = pipe('mlx', true, 262144);
    const engine = await openNative('.tmp/device', plan, false, signal);
    const ids = Array(131072 - 1024).fill(248069);
    const request = engine.generate(ids, 1024, signal, 'continue');
    child.stdout.write('{"id":1,"pro');
    child.stdout.write('cessed":2000}\n{"id":1,"processed":4000}\n{"id":1,"tokens":[7],"stop":"eos","cachedTokens":129000}\n');
    expect(await request).toEqual({ tokens: [7], stop: 'eos', cachedTokens: 129000 });
    expect(frames[0].prompt).toHaveLength(ids.length);
    await expect(engine.generate([...ids, 2], 1024, signal)).rejects.toThrow('engine stopped');
    expect(frames).toHaveLength(1);
  });

  it('renews the stall timer only while a large request advances and still stops immediately', async () => {
    vi.useFakeTimers();
    try {
      const plan = editorPlan('linux-x64', 'local-2b', 'q6', 'balanced', 65536);
      for (const stop of [true, false]) {
        const { child } = pipe('cpu', true, 262144);
        const controller = new AbortController();
        const engine = await openNative('.tmp/device', plan, true, controller.signal);
        const reply = engine.generate(Array(30000).fill(1), 128, controller.signal);
        const rejected = expect(reply).rejects.toThrow('engine stopped');
        vi.advanceTimersByTime(179000);
        child.stdout.write('{"id":1,"processed":2000}\n');
        vi.advanceTimersByTime(179000);
        expect(child.kill).not.toHaveBeenCalled();
        if (stop) controller.abort();
        else vi.advanceTimersByTime(1001);
        await rejected;
        expect(child.kill).toHaveBeenCalledOnce();
      }
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps a slow CPU read below 24K alive only while the token count increases', async () => {
    vi.useFakeTimers();
    try {
      const { child, answer } = pipe('cpu', true, 262144, true);
      const signal = new AbortController().signal;
      const engine = await openNative('.tmp/device', editorPlan('win32-x64', 'local-4b'), true, signal);
      const progress = vi.fn();
      const ids = Array(16384).fill(198);
      const pending = engine.generate(ids, 128, signal, 'start', 0, progress);
      vi.advanceTimersByTime(140000);
      child.stdout.write('{"id":1,"processed":8192}\n');
      vi.advanceTimersByTime(90000);
      answer(1);
      await expect(pending).resolves.toMatchObject({ stop: 'eos' });
      expect(progress.mock.calls).toEqual([[50]]);
      const stalled = engine.generate(ids, 128, signal);
      child.stdout.write('{"id":2,"processed":512}\n{"id":2,"processed":512}\n');
      await expect(stalled).rejects.toThrow('engine stopped');
      expect(child.kill).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it('reports the fraction of the input already read without counting generation toward it', async () => {
    const { child, answer } = pipe('mlx', true, 262144, true);
    const signal = new AbortController().signal;
    const engine = await openNative('.tmp/device', editorPlan('darwin-arm64', 'local-4b', 'q6', 'balanced', 131072), false, signal);
    const progress = vi.fn();
    try {
      const pending = engine.generate(Array(100000).fill(1), 512, signal, 'start', 0, progress);
      child.stdout.write('{"id":1,"processed":20000}\n{"id":1,"processed":99999}\n{"id":1,"processed":100016}\n');
      answer(1);
      await pending;
      expect(progress.mock.calls).toEqual([[20], [99], [100]]);
      const short = engine.generate([1, 2], 512, signal, 'start', 0, progress);
      answer(2);
      await short;
      expect(progress).toHaveBeenCalledTimes(3);
    } finally {
      await engine.close();
    }
  });

  it.each([
    { id: 1, processed: 2000 },
    { id: 1, processed: 1999 },
    { id: 1, processed: 30129 },
    { id: 2, processed: 3000 },
    { id: 1, processed: 2001.5 },
    { id: 1, processed: 2001, tokens: [3] },
    { id: 1, tokens: [3], stop: 'eos', cachedTokens: 1 }
  ])('refuses invalid progress or an unexpected cache hit %j', async (frame) => {
    const { child } = pipe('mlx', true, 262144);
    const signal = new AbortController().signal;
    const engine = await openNative('.tmp/device', editorPlan('darwin-arm64', 'local-4b', 'q6', 'balanced', 262144), false, signal);
    const progress = vi.fn();
    const reply = engine.generate(Array(30000).fill(1), 128, signal, 'start', undefined, progress);
    child.stdout.write('{"id":1,"processed":2000}\n' + JSON.stringify(frame) + '\n');
    await expect(reply).rejects.toThrow('engine stopped');
    expect(progress.mock.calls).toEqual([[6]]);
  });

  it.each([true, false])('negotiates active chat checkpoints independently of immediate tool receipts (%s)', async (chatContext) => {
    const { frames, answer } = pipe('mlx', true, 262144, chatContext);
    const signal = new AbortController().signal;
    const engine = await openNative('.tmp/device', editorPlan('darwin-arm64', 'local-4b'), false, signal);
    try {
      const pending = engine.generate([1, 2, 3], 4, signal, 'start', 2);
      answer(1);
      await pending;
      expect(frames[0]).toEqual({
        id: 1,
        prompt: [1, 2, 3],
        limit: 4,
        toolContext: 'start',
        ...(chatContext ? { chatCheckpoint: 2 } : {})
      });
    } finally {
      await engine.close();
    }
  });

  it('waits for the GPU before reporting ready, then starts a separate context for the first chat', async () => {
    const { child, frames, answer } = pipe('vulkan');
    const plan = editorPlan('win32-x64', 'local-2b');
    const stop = new AbortController();
    const done = vi.fn();
    const loading = openNative('.tmp/gpu', plan, false, stop.signal);
    void loading.then(done);
    await vi.waitFor(() => expect(frames).toHaveLength(1));
    expect(done).not.toHaveBeenCalled();
    expect(frames[0]).toEqual({ id: 1, prompt: Array(512).fill(198), limit: 2 });
    answer(1);
    const gpu = await loading;
    expect(gpu.backend).toBe('vulkan');
    const response = gpu.generate([1, 2, 3], 8, stop.signal);
    expect(frames[1]).toEqual({ id: 2, prompt: [1, 2, 3], limit: 8 });
    answer(2);
    expect(await response).toEqual({ tokens: [42], stop: 'eos' });
    await gpu.close();
    expect(child.kill).toHaveBeenCalledOnce();
  });
  it('stops a cancelled GPU load before a chat can use it', async () => {
    const { child, frames } = pipe('vulkan');
    const stop = new AbortController();
    const loading = openNative('.tmp/gpu', editorPlan('win32-x64', 'local-0.8b'), false, stop.signal);
    await vi.waitFor(() => expect(frames).toHaveLength(1));
    stop.abort();
    await expect(loading).rejects.toThrow('engine stopped');
    expect(child.kill).toHaveBeenCalledOnce();
  });
  it.each([
    ['cpu', undefined, true],
    ['mlx', undefined, false],
    ['mlx', true, true],
    ['vulkan', undefined, false],
    ['vulkan', true, true]
  ] as const)('negotiates tool follow-ups on %s with capability %s', async (backend, capability, enabled) => {
    const { frames, answer } = pipe(backend, capability);
    const signal = new AbortController().signal;
    const platform = backend === 'mlx' ? 'darwin-arm64' : backend === 'vulkan' ? 'win32-x64' : 'linux-x64';
    const loading = openNative('.tmp/device', editorPlan(platform, 'local-2b'), false, signal);
    if (backend === 'vulkan') {
      await vi.waitFor(() => expect(frames).toHaveLength(1));
      expect(frames[0]).not.toHaveProperty('toolContext');
      answer(1);
    }
    const device = await loading;
    expect(device.supportsToolContext).toBe(enabled);
    try {
      for (const mode of ['start', 'continue', undefined] as const) {
        const response = device.generate([1, 2], 4, signal, mode);
        const id = frames.length;
        const context = enabled && mode ? { toolContext: mode } : {};
        answer(id);
        await response;
        expect(frames.at(-1)).toStrictEqual({ id, prompt: [1, 2], limit: 4, ...context });
      }
    } finally {
      await device.close();
    }
  });

  it.each(['compact', 'balanced', 'fast'] as const)('passes the %s memory option separately from CPU fallback', async (buffers) => {
    for (const backend of ['mlx', 'cpu'] as const) {
      const apple = backend === 'mlx';
      pipe(backend);
      const device = await openNative(
        '.tmp/device',
        editorPlan(apple ? 'darwin-arm64' : 'win32-x64', 'local-2b', 'q6', buffers),
        !apple,
        new AbortController().signal
      );
      const [, args, options] = launch.mock.calls.at(-1)!;
      expect(args.slice(1)).toEqual([...(apple ? [] : ['--cpu']), ...(buffers === 'balanced' ? [] : ['--' + buffers])]);
      expect(options.windowsHide).toBe(true);
      await device.close();
    }
  });

  it.each(['cpu', 'mlx'] as const)('skips GPU preparation for %s', async (backend) => {
    const { frames } = pipe(backend);
    const device = await openNative(
      '.tmp/device',
      editorPlan(backend === 'mlx' ? 'darwin-arm64' : 'win32-x64', 'local-2b'),
      backend === 'cpu',
      new AbortController().signal
    );
    expect(frames).toEqual([]);
    await device.close();
  });
});
