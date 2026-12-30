import { useState } from 'react';
import { CreateDropForm } from '../components/CreateDropForm';
import { ShareLinkCard } from '../components/ShareLinkCard';
import type { DropMeta } from '../types/vault';

interface HomePageProps {
  token: string | null;
  onOpenDrop: (id: string) => void;
  onPodSeen: (pod: string) => void;
}

export function HomePage({ token, onOpenDrop, onPodSeen }: HomePageProps) {
  const [createdDrop, setCreatedDrop] = useState<DropMeta | null>(null);

  return (
    <section className="page">
      {createdDrop ? (
        <ShareLinkCard
          drop={createdDrop}
          onOpenDrop={onOpenDrop}
          onReset={() => setCreatedDrop(null)}
        />
      ) : (
        <CreateDropForm
          token={token}
          onCreated={setCreatedDrop}
          onPodSeen={onPodSeen}
        />
      )}
    </section>
  );
}