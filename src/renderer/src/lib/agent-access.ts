/** The live list can change while the first answer from the app is on its way. */
import { useEffect, useState } from 'react';
import type { AgentAccess } from '@shared/api';
import { api } from '../store/api';

export function useAgentAccess() {
  const [access, setAccess] = useState<AgentAccess | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    let heard: AgentAccess['connected'] | null = null;
    const off = api.on('agents:changed', (connected) => {
      heard = connected;
      setAccess((a) => a && { ...a, connected });
    });
    api.app.agentAccess().then(
      (a) => live && setAccess(heard ? { ...a, connected: heard } : a),
      () => live && setFailed(true)
    );
    return () => {
      live = false;
      off();
    };
  }, []);
  const counts = new Map<string, number>();
  for (const { client } of access?.connected ?? []) counts.set(client, (counts.get(client) ?? 0) + 1);
  const names = [...counts].map(([client, n]) => (n === 1 ? client : `${client} (${n})`)).join(', ');
  return { access, failed, names };
}
