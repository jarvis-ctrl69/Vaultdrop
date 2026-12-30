import { useCallback, useEffect, useState } from 'react';
import { getHealth } from './api/vaultApi';
import { Navbar } from './components/Navbar';
import { AuditPage } from './pages/AuditPage';
import { HomePage } from './pages/HomePage';
import { UnlockPage } from './pages/UnlockPage';
import type { LoginResponse, UserInfo } from './types/vault';

export function App() {
  const [path, setPath] = useState(() => window.location.pathname);
  const [podName, setPodName] = useState('');
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem('vaultdrop_token')
  );
  const [user, setUser] = useState<UserInfo | null>(() => {
    const raw = localStorage.getItem('vaultdrop_user');
    return raw ? (JSON.parse(raw) as UserInfo) : null;
  });

  const navigate = useCallback((nextPath: string) => {
    window.history.pushState({}, '', nextPath);
    setPath(nextPath);
  }, []);

  useEffect(() => {
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    getHealth()
      .then((h) => setPodName(h.pod))
      .catch(() => setPodName('offline'));
  }, []);

  function handleLoginSuccess(auth: LoginResponse) {
    localStorage.setItem('vaultdrop_token', auth.token);
    localStorage.setItem('vaultdrop_user', JSON.stringify(auth.user));
    setToken(auth.token);
    setUser(auth.user);
    setPodName(auth.pod);
  }

  function handleLogout() {
    localStorage.removeItem('vaultdrop_token');
    localStorage.removeItem('vaultdrop_user');
    setToken(null);
    setUser(null);
  }

  const dropMatch = path.match(/^\/drop\/([^/]+)/);
  const dropId = dropMatch ? decodeURIComponent(dropMatch[1]) : '';

  return (
    <div className="app-shell">
      <Navbar
        currentPath={path}
        podName={podName}
        user={user}
        onNavigate={navigate}
        onLogout={handleLogout}
      />
      <main className="main-container">
        {path.startsWith('/drop') ? (
          <UnlockPage dropId={dropId} onPodSeen={setPodName} />
        ) : path.startsWith('/audit') ? (
          <AuditPage
            token={token}
            onLoginSuccess={handleLoginSuccess}
            onPodSeen={setPodName}
          />
        ) : (
          <HomePage
            token={token}
            onOpenDrop={(id) => navigate(`/drop/${id}`)}
            onPodSeen={setPodName}
          />
        )}
      </main>
    </div>
  );
}

export default App;