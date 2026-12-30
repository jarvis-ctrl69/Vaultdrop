import { useState } from 'react';
import type { DropMeta } from '../types/vault';

interface ShareLinkCardProps {
  drop: DropMeta;
  onOpenDrop: (id: string) => void;
  onReset: () => void;
}

export function ShareLinkCard({ drop, onOpenDrop, onReset }: ShareLinkCardProps) {
  const [copied, setCopied] = useState(false);
  const shareUrl = `${window.location.origin}/drop/${drop.id}`;

  async function handleCopy() {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="card highlight-card">
      <div className="card-header">
        <h2>Secret Drop Ready</h2>
        <span className="badge badge-active">ACTIVE</span>
      </div>

      <p className="muted">
        Label: <strong>{drop.label}</strong> • Max Views: <strong>{drop.maxViews}</strong> •
        Served by: <strong>{drop.pod}</strong>
      </p>

      <div className="copy-row">
        <input type="text" readOnly value={shareUrl} />
        <button type="button" className="btn btn-primary" onClick={handleCopy}>
          {copied ? 'Copied!' : 'Copy Link'}
        </button>
      </div>

      <div className="actions-row">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => onOpenDrop(drop.id)}
        >
          Open Unlock Page
        </button>
        <button type="button" className="btn btn-ghost" onClick={onReset}>
          Create Another Drop
        </button>
      </div>
    </div>
  );
}