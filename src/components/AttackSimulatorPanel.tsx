import { useState } from 'react';
import { runSimulation } from '../api/vaultApi';
import type { SimulationResult, SimulationScenario } from '../types/vault';

interface AttackSimulatorPanelProps {
  token: string;
  onSimulated: () => void;
  onPodSeen: (pod: string) => void;
}

const SCENARIOS: { id: SimulationScenario; label: string; style: string }[] = [
  { id: 'pin_bruteforce', label: '🔥 Simulate PIN Brute-Force', style: 'btn-danger' },
  { id: 'link_scan', label: '🕵️ Simulate Link Scan (404s)', style: 'btn-warn' },
  { id: 'jwt_tamper', label: '🛡️ Simulate JWT Tampering', style: 'btn-warn' },
  { id: 'normal_traffic', label: '✅ Simulate Normal Unlock', style: 'btn-secondary' },
];

export function AttackSimulatorPanel({
  token,
  onSimulated,
  onPodSeen,
}: AttackSimulatorPanelProps) {
  const [busy, setBusy] = useState<SimulationScenario | null>(null);
  const [lastResult, setLastResult] = useState<SimulationResult | null>(null);
  const [error, setError] = useState('');

  async function trigger(scenario: SimulationScenario) {
    setBusy(scenario);
    setError('');
    try {
      const res = await runSimulation(scenario, token);
      setLastResult(res);
      onPodSeen(res.pod);
      onSimulated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Simulation failed.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="card">
      <h2>Red-Team Attack Simulator</h2>
      <p className="muted">
        Trigger real SIEM logs and Prometheus metric spikes for live Grafana & Kubernetes demos.
      </p>

      <div className="sim-grid">
        {SCENARIOS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`btn ${s.style}`}
            disabled={busy !== null}
            onClick={() => trigger(s.id)}
          >
            {busy === s.id ? 'Running...' : s.label}
          </button>
        ))}
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {lastResult && (
        <div className="alert alert-info">
          <strong>[{lastResult.pod}]</strong> {lastResult.summary}
        </div>
      )}
    </div>
  );
}