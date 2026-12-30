import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { getDropMeta, unlockDrop } from '../api/vaultApi';
import type { DropMeta, UnlockResponse } from '../types/vault';

interface UnlockDropCardProps {
  initialDropId: string;
  onPodSeen: (pod: string) => void;
}

export function UnlockDropCard({ initialDropId, onPodSeen }: UnlockDropCardProps) {
  const [dropId, setDropId] = useState(initialDropId);
  const [lookupInput, setLookupInput] = useState(initialDropId);
  const [meta, setMeta] = useState<DropMeta | null>(null);
  const [pin, setPin] = useState('');
  const [unlocked, setUnlocked] = useState<UnlockResponse | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);


  useEffect(() => {
    if (!dropId) return;
    let cancelled = false;

    (async () => {
      try {
        const res = await getDropMeta(dropId);
        if (!cancelled) {
          setMeta(res);
          setError('');
          onPodSeen(res.pod);
        }
      } catch (err) {
        if (!cancelled) {
          setMeta(null);
          setError(err instanceof Error ? err.message : 'Drop not found or expired.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [dropId, onPodSeen]);

  async function handleLookup(e: FormEvent) {
    e.preventDefault();
    const cleaned = lookupInput.trim().split('/drop/').pop() || '';
    setUnlocked(null);
    setError('');
    setDropId(cleaned);
  }

  async function handleUnlock(e: FormEvent) {
    e.preventDefault();
    if (!dropId) return;
    setError('');

    try {
      const res = await unlockDrop(dropId, pin);
      setUnlocked(res);
      setPin('');
      onPodSeen(res.pod);
      const updatedMeta = await getDropMeta(dropId).catch(() => null);
      if (updatedMeta) setMeta(updatedMeta);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unlock failed.');
      const updatedMeta = await getDropMeta(dropId).catch(() => null);
      if (updatedMeta) setMeta(updatedMeta);
    }
  }

  async function copySecret() {
    if (!unlocked) return;
    await navigator.clipboard.writeText(unlocked.secret);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="card">
      <h2>Unlock Secret Drop</h2>

      <form className="copy-row" onSubmit={handleLookup}>
        <input
          type="text"
          placeholder="Paste Drop ID or /drop/<id> link"
          value={lookupInput}
          onChange={(e) => setLookupInput(e.target.value)}
        />
        <button type="submit" className="btn btn-secondary">
          Check Status
        </button>
      </form>

      {error && <div className="alert alert-error">{error}</div>}

      {meta && (
        <div className="meta-box">
          <div className="card-header">
            <strong>{meta.label}</strong>
            <span className={`badge badge-${meta.status}`}>{meta.status.toUpperCase()}</span>
          </div>
          <p className="muted">
            Views left: <strong>{meta.remainingViews}/{meta.maxViews}</strong> • Wrong PINs:{' '}
            <strong>{meta.wrongAttempts}/{meta.maxWrongAttempts}</strong> • TTL:{' '}
            <strong>{meta.ttlRemainingSeconds}s</strong>
          </p>
        </div>
      )}

      {meta?.status === 'active' && !unlocked && (
        <form className="unlock-form" onSubmit={handleUnlock}>
          <label className="field">
            <span>Enter 4-Digit PIN</span>
            <input
              type="password"
              maxLength={4}
              inputMode="numeric"
              required
              placeholder="••••"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            />
          </label>
          <button type="submit" className="btn btn-primary">
            Decrypt & View Secret
          </button>
        </form>
      )}

      {unlocked && (
        <div className="secret-reveal">
          <div className="card-header">
            <strong>Decrypted Payload</strong>
            <button type="button" className="btn btn-secondary" onClick={copySecret}>
              {copied ? 'Copied!' : 'Copy Secret'}
            </button>
          </div>
          <pre>{unlocked.secret}</pre>
          <p className="muted">
            {unlocked.burnedNow
              ? '🔥 This was the final view—the secret has now been permanently burned.'
              : `Remaining views: ${unlocked.remainingViews}`}
          </p>
        </div>
      )}
    </div>
  );
}