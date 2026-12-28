/**
 * Set the gateway to what Settings hold once a change to them has ended. Requests from Settings can overlap: one that
 * turned access on may finish, and open the gateway, after a later one already cut agents off but before that one's
 * save. So a withdrawal closes the gateway again here, whatever it did at its start.
 */
export async function followAgentAccess(
  change: { withdraw: boolean; saved: boolean },
  wanted: boolean,
  allow: (on: boolean) => Promise<void>
): Promise<void> {
  // One that could not be saved never opens it for a request that turned access on meanwhile.
  if (wanted && change.withdraw && !change.saved) return;
  await allow(wanted);
}
