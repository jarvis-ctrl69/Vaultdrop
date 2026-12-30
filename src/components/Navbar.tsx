import type { UserInfo } from '../types/vault';

interface NavbarProps {
  currentPath: string;
  podName: string;
  user: UserInfo | null;
  onNavigate: (path: string) => void;
  onLogout: () => void;
}

export function Navbar({
  currentPath,
  podName,
  user,
  onNavigate,
  onLogout,
}: NavbarProps) {
  const isHome = currentPath === '/';
  const isUnlock = currentPath.startsWith('/drop');
  const isAudit = currentPath.startsWith('/audit');

  return (
    <header className="navbar">
      <div className="nav-brand" onClick={() => onNavigate('/')}>
        <span className="brand-dot" />
        <strong>VaultDrop</strong>
        <span className="badge badge-pod">POD: {podName || 'connecting...'}</span>
      </div>

      <nav className="nav-links">
        <button
          type="button"
          className={`nav-btn ${isHome ? 'active' : ''}`}
          onClick={() => onNavigate('/')}
        >
          Create Drop
        </button>
        <button
          type="button"
          className={`nav-btn ${isUnlock ? 'active' : ''}`}
          onClick={() => onNavigate('/drop')}
        >
          Unlock Secret
        </button>
        <button
          type="button"
          className={`nav-btn ${isAudit ? 'active' : ''}`}
          onClick={() => onNavigate('/audit')}
        >
          Audit & Red-Team
        </button>

        {user && (
          <button type="button" className="nav-btn btn-ghost" onClick={onLogout}>
            Logout ({user.username})
          </button>
        )}
      </nav>
    </header>
  );
}