/** Whether AI agents on this computer may connect: off unless turned on, kept across a restart, and only ever on or off. */
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const userData = mkdtempSync(join(tmpdir(), 'so-agent-setting-'));
vi.mock('electron', () => ({ app: { getPath: () => userData, isPackaged: false } }));
afterAll(() => rmSync(userData, { recursive: true, force: true }));

const settingsFile = join(userData, 'settings.json');
async function freshSettings(file: object | null) {
  vi.resetModules();
  if (file) writeFileSync(settingsFile, JSON.stringify(file));
  else rmSync(settingsFile, { force: true });
  return import('../../src/main/settings');
}

describe('the agent access setting', () => {
  beforeEach(() => rmSync(settingsFile, { force: true }));

  it('is off by default, and off for settings saved before it existed', async () => {
    expect((await (await freshSettings(null)).loadSettings()).settings.agentAccess).toBe(false);
    const older = (await (await freshSettings({ settings: { appearance: 'dark' } })).loadSettings()).settings;
    expect(older).toMatchObject({ agentAccess: false, appearance: 'dark' });
  });

  it('is kept on across a restart, and off again once turned off', async () => {
    const { updateSettings } = await freshSettings(null);
    expect((await updateSettings({ agentAccess: true })).agentAccess).toBe(true);
    expect(JSON.parse(readFileSync(settingsFile, 'utf8')).settings.agentAccess).toBe(true);
    const again = await freshSettings(JSON.parse(readFileSync(settingsFile, 'utf8')));
    expect((await again.loadSettings()).settings.agentAccess).toBe(true);
    expect((await again.updateSettings({ agentAccess: false })).agentAccess).toBe(false);
    expect(JSON.parse(readFileSync(settingsFile, 'utf8')).settings.agentAccess).toBe(false);
  });

  it('stays disconnected when saving either change fails', async () => {
    const { loadSettings, updateSettings } = await freshSettings(null);
    await loadSettings();
    const cannotSave = async (agentAccess: boolean) => {
      rmSync(settingsFile, { force: true });
      mkdirSync(settingsFile);
      try {
        await expect(updateSettings({ agentAccess })).rejects.toThrow();
        expect((await loadSettings()).settings.agentAccess).toBe(false);
      } finally {
        rmSync(settingsFile, { recursive: true, force: true });
      }
    };
    await cannotSave(true);
    expect((await updateSettings({ agentAccess: true })).agentAccess).toBe(true);
    await cannotSave(false);
    await updateSettings({ appearance: 'dark' });
    expect(JSON.parse(readFileSync(settingsFile, 'utf8')).settings.agentAccess).toBe(false);
  });

  it('withdraws agent access when AI is off, including on restart and after enabling AI again', async () => {
    const { updateSettings } = await freshSettings(null);
    expect((await updateSettings({ agentAccess: true })).agentAccess).toBe(true);
    expect((await updateSettings({ ai: { enabled: false } })).agentAccess).toBe(false);
    expect(JSON.parse(readFileSync(settingsFile, 'utf8')).settings.agentAccess).toBe(false);
    expect((await updateSettings({ agentAccess: true })).agentAccess).toBe(false);
    expect((await updateSettings({ ai: { enabled: true } })).agentAccess).toBe(false);
    expect((await updateSettings({ agentAccess: true })).agentAccess).toBe(true);
    const again = await freshSettings({ settings: { agentAccess: true, ai: { enabled: false } } });
    expect((await again.loadSettings()).settings.agentAccess).toBe(false);
    expect((await again.updateSettings({ ai: { enabled: true } })).agentAccess).toBe(false);
  });

  it('reads anything but true as off, and refuses a value that is not on or off, keeping the one in use', async () => {
    for (const odd of ['yes', 1, null, {}])
      expect((await (await freshSettings({ settings: { agentAccess: odd } })).loadSettings()).settings.agentAccess).toBe(false);
    const { updateSettings } = await freshSettings({ settings: { agentAccess: true } });
    const s = await updateSettings({ agentAccess: 'no' as unknown as boolean, appearance: 'light' });
    expect(s).toMatchObject({ agentAccess: true, appearance: 'light' });
    const off = await freshSettings(null);
    expect(await off.updateSettings({ agentAccess: 'yes' as unknown as boolean })).toMatchObject({ agentAccess: false });
  });
});
