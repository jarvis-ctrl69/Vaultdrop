import type { DropMeta, SiemEvent } from '../types/vault';

interface AuditTableProps {
  drops: DropMeta[];
  events: SiemEvent[];
  summary: { total: number; active: number; burned: number };
  onRevoke: (id: string) => void;
  onRefresh: () => void;
}

export function AuditTable({
  drops,
  events,
  summary,
  onRevoke,
  onRefresh,
}: AuditTableProps) {
  return (
    <div className="audit-stack">
      <div className="card">
        <div className="card-header">
          <h2>Secret Drops Audit ({summary.active} Active / {summary.burned} Burned)</h2>
          <button type="button" className="btn btn-secondary" onClick={onRefresh}>
            Refresh
          </button>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Label</th>
                <th>Status</th>
                <th>Views Left</th>
                <th>Wrong PINs</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {drops.length === 0 ? (
                <tr>
                  <td colSpan={6} className="muted">
                    No active or recently burned drops.
                  </td>
                </tr>
              ) : (
                drops.map((d) => (
                  <tr key={d.id}>
                    <td><code>{d.id}</code></td>
                    <td>{d.label}</td>
                    <td>
                      <span className={`badge badge-${d.status}`}>
                        {d.status.toUpperCase()}
                      </span>
                    </td>
                    <td>{d.remainingViews}/{d.maxViews}</td>
                    <td>{d.wrongAttempts}/{d.maxWrongAttempts}</td>
                    <td>
                      {d.status === 'active' ? (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => onRevoke(d.id)}
                        >
                          Burn Now
                        </button>
                      ) : (
                        <span className="muted">{d.burnedReason || 'destroyed'}</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h2>Recent Pod SIEM Events (Loki Preview)</h2>
        <div className="log-list">
          {events.map((ev, idx) => (
            <div key={`${ev.timestamp}-${idx}`} className="log-row">
              <span className={`sev sev-${ev.severity.toLowerCase()}`}>{ev.severity}</span>
              <code>{ev.event}</code>
              <span className="muted">{ev.ip}</span>
              <span>{ev.message}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}