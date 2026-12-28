/**
 * How the bridge an agent starts (`siteorigin mcp --studio`) finds and talks to the app running on this computer: a
 * file in the app's own data folder that only this user can read, naming a local socket and the token to open it with.
 * No port is opened, and nothing off this computer can reach it. Messages are JSON, one a line.
 */
import { z } from 'zod';

export const GATEWAY_FILE = 'agent-gateway.json';
/** Raised when the messages below change: a bridge from another release is told to use the app's own. */
export const GATEWAY_PROTOCOL = 2;

/** Never recycle an old key to make room for a new one. Bound the bridge and Studio separately. */
export const MAX_RETRY_KEYS = 10_000;
export const RETRY_KEYS_FULL =
  'This connection has reached its limit of 10,000 different keys. Check the project and destination, then restart the agent for new changes.';

/** The file's own shape. `socket` is null while the app is closed or connecting is turned off. */
export const GATEWAY_FILE_SCHEMA = z.object({
  protocol: z.number(),
  allowed: z.boolean(),
  socket: z.string().nullable(),
  token: z.string().nullable()
});
export type GatewayFile = z.infer<typeof GATEWAY_FILE_SCHEMA>;

/** The bridge's first message. `session` is its own for as long as it runs, so a dropped socket loses no proposals. */
export const HELLO = z.object({
  hello: z.literal(GATEWAY_PROTOCOL),
  token: z.string(),
  session: z.string().min(8).max(100),
  client: z.string().max(200)
});
export const CALL = z.strictObject({ id: z.number().int(), tool: z.string(), args: z.unknown() });
export const CANCEL = z.strictObject({ cancel: z.number().int() });

/** The longest line either end takes. */
export const MAX_LINE = 64 * 1024 * 1024;
