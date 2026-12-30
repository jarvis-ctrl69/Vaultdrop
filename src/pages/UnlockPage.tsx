import { UnlockDropCard } from '../components/UnlockDropCard';

interface UnlockPageProps {
  dropId: string;
  onPodSeen: (pod: string) => void;
}

export function UnlockPage({ dropId, onPodSeen }: UnlockPageProps) {
  return (
    <section className="page">
      <UnlockDropCard key={dropId} initialDropId={dropId} onPodSeen={onPodSeen} />
    </section>
  );
}