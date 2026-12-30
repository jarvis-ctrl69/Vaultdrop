import { useState } from 'react';
import type { FormEvent } from 'react';
import { createDrop } from '../api/vaultApi';
import type { DropMeta } from '../types/vault';

interface CreateDropFormProps {
  token: string | null;
  onCreated: (drop: DropMeta) => void;
  onPodSeen: (pod: string) => void;
}

export function CreateDropForm({ token, onCreated, onPodSeen }: CreateDropFormProps) {
  const [label, setLabel] = useState('');
  const [secret, setSecret] = useState('');
  const [pin, setPin] = useState('');
  const [ttlSeconds, setTtlSeconds] = useState(900);
  const [maxViews, setMaxViews] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!/^\d{4}$/.test(pin)) {
      setError('PIN must be exactly 4 digits.');
      return;
    }

    setLoading(true);
    try {
      const created = await createDrop(
        { label, secret, pin, ttlSeconds, maxViews },
        token || undefined
      );
      onPodSeen(created.pod);
      onCreated(created);
      setLabel('');
      setSecret('');
      setPin('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create drop.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="card" onSubmit={handleSubmit}>
      <h2>Create Zero-Trust Secret Drop</h2>
      <p className="muted">
        Encrypted with AES-256-GCM. Self-destructs after max views, expiry, or 3 wrong PINs.
      </p>

      {error && <div className="alert alert-error">{error}</div>}

      <label className="field">
        <span>Label (optional)</span>
        <input
          type="text"
          placeholder="e.g. Prod MongoDB .env"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
      </label>

      <label className="field">
        <span>Secret / .env Payload</span>
        <textarea
          rows={5}
          required
          placeholder="MONGO_URI=mongodb+srv://...&#10;JWT_SECRET=..."
          value={secret}
          onChange={(e) => setSecret(e.target.value)}
        />
      </label>

      <div className="grid-3">
        <label className="field">
          <span>4-Digit PIN</span>
          <input
            type="password"
            maxLength={4}
            inputMode="numeric"
            required
            placeholder="4829"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
          />
        </label>

        <label className="field">
          <span>Expires In</span>
          <select
            value={ttlSeconds}
            onChange={(e) => setTtlSeconds(Number(e.target.value))}
          >
            <option value={300}>5 Minutes</option>
            <option value={900}>15 Minutes</option>
            <option value={3600}>1 Hour</option>
          </select>
        </label>

        <label className="field">
          <span>Max Views</span>
          <select
            value={maxViews}
            onChange={(e) => setMaxViews(Number(e.target.value))}
          >
            <option value={1}>1 View (Burn immediately)</option>
            <option value={2}>2 Views</option>
            <option value={3}>3 Views</option>
            <option value={5}>5 Views</option>
          </select>
        </label>
      </div>

      <button type="submit" className="btn btn-primary" disabled={loading}>
        {loading ? 'Encrypting...' : 'Encrypt & Generate Link'}
      </button>
    </form>
  );
}