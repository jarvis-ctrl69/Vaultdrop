import { useState } from 'react';
import type { FormEvent } from 'react';
import { login } from '../api/vaultApi';
import type { LoginResponse } from '../types/vault';

interface AuditLoginCardProps {
  onSuccess: (auth: LoginResponse) => void;
}

export function AuditLoginCard({ onSuccess }: AuditLoginCardProps) {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('VaultDrop@2026');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const auth = await login(username, password);
      onSuccess(auth);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="card login-card" onSubmit={handleSubmit}>
      <h2>Workspace Audit & SIEM Login</h2>
      <p className="muted">
        Sign in with JWT auth to view live drops, revoke secrets, and run Red-Team simulations.
      </p>

      {error && <div className="alert alert-error">{error}</div>}

      <label className="field">
        <span>Username</span>
        <input
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />
      </label>

      <label className="field">
        <span>Password</span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </label>

      <button type="submit" className="btn btn-primary" disabled={loading}>
        {loading ? 'Signing in...' : 'Sign In to Audit Console'}
      </button>
    </form>
  );
}