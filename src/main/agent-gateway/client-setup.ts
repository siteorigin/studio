/** Setup for the desktop bridge. Only the executable, script and profile
 * directory go on the clipboard. The bridge reads connection details when it runs. */
import type { AgentAccess } from '@shared/api';

const server = 'siteorigin-studio';
// JSON basic strings are also TOML basic strings, except for the unescaped DEL character.
const toml = (text: string) => JSON.stringify(text).replaceAll('\u007f', '\\u007f');

export function agentSetup(command: string, bridge: string, userData: string, platform: NodeJS.Platform): AgentAccess['config'] {
  const args = [bridge, 'mcp', '--studio'];
  const env = { ELECTRON_RUN_AS_NODE: '1', SITEORIGIN_USER_DATA: userData };
  const entry = { command, args, env };
  // Claude Code's add-json takes one entry. Quote it as one literal
  // argument in PowerShell 7.3+ on Windows or a POSIX shell elsewhere.
  const quoted = JSON.stringify(entry).replaceAll("'", platform === 'win32' ? "''" : "'\\''");
  const table = 'mcp_servers.' + server;
  return {
    claude: `claude mcp add-json ${server} '${quoted}'`,
    codex: [
      `[${table}]`,
      `command = ${toml(command)}`,
      `args = [${args.map(toml).join(', ')}]`,
      '',
      `[${table}.env]`,
      ...Object.entries(env).map(([key, value]) => key + ' = ' + toml(value))
    ].join('\n'),
    json: JSON.stringify({ mcpServers: { [server]: entry } }, null, 2)
  };
}
