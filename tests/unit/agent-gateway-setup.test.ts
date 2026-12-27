import { expect, it } from 'vitest';
import { agentSetup } from '../../src/main/agent-gateway/client-setup';

const server = 'siteorigin-studio';

it.each(['linux', 'darwin', 'win32'] as const)('keeps one literal server entry for each %s client', (platform) => {
  const command = platform === 'win32' ? "C:\\O'Neill\\Studio.exe" : "/O'Neill/有 空/Studio $test";
  const script = command + ' "1"/siteorigin.mjs';
  const userData = "Sue's folder\n(\u007f)\\app";
  const { claude, codex, json } = agentSetup(command, script, userData, platform);
  const entry = {
    command,
    args: [script, 'mcp', '--studio'],
    env: { ELECTRON_RUN_AS_NODE: '1', SITEORIGIN_USER_DATA: userData }
  };
  expect(JSON.parse(json)).toEqual({ mcpServers: { [server]: entry } });
  const intro = 'claude mcp add-json ' + server + " '";
  expect(claude.startsWith(intro)).toBe(true);
  expect(claude.endsWith("'")).toBe(true);
  const quoted = claude.slice(intro.length, -1);
  const escape = platform === 'win32' ? "''" : "'\\''";
  expect(quoted.replaceAll(escape, '')).not.toContain("'");
  expect(JSON.parse(quoted.replaceAll(escape, "'"))).toEqual(entry);
  const lines = codex.split('\n');
  expect(lines).toHaveLength(7);
  expect(lines[0]).toBe('[mcp_servers.siteorigin-studio]');
  expect(lines[4]).toBe('[mcp_servers.siteorigin-studio.env]');
  expect(lines[5]).toBe('ELECTRON_RUN_AS_NODE = "1"');
  expect(codex).not.toContain('\u007f');
  expect(codex).toContain('\\u007f');
  expect(JSON.parse(lines[1].replace(/^command = /, ''))).toBe(command);
  expect(JSON.parse(lines[2].replace(/^args = /, ''))).toEqual(entry.args);
  expect(JSON.parse(lines[6].replace(/^SITEORIGIN_USER_DATA = /, ''))).toBe(userData);
});
