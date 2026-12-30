import { useCallback, useEffect, useState } from 'react';
import { getAuditDrops, getAuditEvents, revokeDrop } from '../api/vaultApi';
import { AttackSimulatorPanel } from '../components/AttackSimulatorPanel';
import { AuditLoginCard } from '../components/AuditLoginCard';
import { AuditTable } from '../components/AuditTable';
import type { DropMeta, LoginResponse, SiemEvent } from '../types/vault';

interface AuditPageProps {
  token: string | null;
  onLoginSuccess: (auth: LoginResponse) => void;
  onPodSeen: (pod: string) => void;
}

export function AuditPage({ token, onLoginSuccess, onPodSeen }: AuditPageProps) {
  const [drops, setDrops] = useState<DropMeta[]>([]);
  const [events, setEvents] = useState<SiemEvent[]>([]);
  const [summary, setSummary] = useState({ total: 0, active: 0, burned: 0 });
  const [error, setError] = useState('');

  const refreshData = useCallback(
    async (authToken: string) => {
      try {
        const [dropsRes, eventsRes] = await Promise.all([
          getAuditDrops(authToken),
          getAuditEvents(authToken, 25),
        ]);
        setDrops(dropsRes.drops);
        setSummary(dropsRes.summary);
        setEvents(eventsRes.events);
        setError('');
        onPodSeen(dropsRes.pod);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load audit data.');
      }
    },
    [onPodSeen]
  );

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    (async () => {
      try {
        const [dropsRes, eventsRes] = await Promise.all([
          getAuditDrops(token),
          getAuditEvents(token, 25),
        ]);
        if (!cancelled) {
          setDrops(dropsRes.drops);
          setSummary(dropsRes.summary);
          setEvents(eventsRes.events);
          setError('');
          onPodSeen(dropsRes.pod);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load audit data.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token, onPodSeen]);

  async function handleRevoke(id: string) {
    if (!token) return;
    await revokeDrop(id, token);
    await refreshData(token);
  }

  if (!token) {
    return (
      <section className="page">
        <AuditLoginCard onSuccess={onLoginSuccess} />
      </section>
    );
  }

  return (
    <section className="page">
      {error && <div className="alert alert-error">{error}</div>}
      <AttackSimulatorPanel
        token={token}
        onSimulated={() => refreshData(token)}
        onPodSeen={onPodSeen}
      />
      <AuditTable
        drops={drops}
        events={events}
        summary={summary}
        onRevoke={handleRevoke}
        onRefresh={() => refreshData(token)}
      />
    </section>
  );
}