/** A real local listener is allowed to exit without close(), before and after announcing itself. */
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { expect, it } from 'vitest';
import { GATEWAY_FILE, GATEWAY_FILE_SCHEMA } from '../../src/main/agent-gateway/protocol';
import { GatewayServer } from '../../src/main/agent-gateway/server';
import { closeRigs, rig } from './helpers/agent-gateway';

it.skipIf(process.platform === 'win32').each(['binding', 'running'] as const)('recovers a socket left behind while %s', async (phase) => {
  const userData = mkdtempSync(join(tmpdir(), 'so-leftover-'));
  const record = join(userData, GATEWAY_FILE);
  const server = new GatewayServer({ userData, studio: (await rig()).studio });
  let old: string | undefined;
  try {
    const launch = `
      import {GatewayServer} from './src/main/agent-gateway/server.ts';
      import {promises as fs} from 'node:fs';
      if (process.argv[2] === 'binding') fs.rename = async () => process.exit(0);
      const server=new GatewayServer({studio:{version:'test'},userData:process.argv[1]});
      await server.allow(true);
      process.exit(0);
    `;
    execFileSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', launch, userData, phase], {
      timeout: 15000,
      stdio: 'pipe'
    });
    const read = (file: string) => GATEWAY_FILE_SCHEMA.parse(JSON.parse(readFileSync(file, 'utf8')));
    const file = read(phase === 'binding' ? record + '.tmp' : record);
    old = dirname(file.socket!);
    expect(lstatSync(file.socket!).isSocket()).toBe(true);
    await server.allow(phase === 'running');
    expect(existsSync(old)).toBe(false);
    expect(existsSync(record + '.tmp')).toBe(false);
    const now = read(record);
    expect(now.token !== file.token).toBe(true);
    expect(now.allowed).toBe(phase === 'running');
    if (now.allowed) expect(lstatSync(now.socket!).isSocket()).toBe(true);
  } finally {
    await server.close();
    await closeRigs();
    if (old && dirname(old) === tmpdir() && /^sos-[a-f0-9]{16}$/.test(basename(old))) rmSync(old, { recursive: true, force: true });
    rmSync(userData, { recursive: true, force: true });
  }
});
