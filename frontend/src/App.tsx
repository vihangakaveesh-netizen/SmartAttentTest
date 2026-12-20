import { useCallback, useEffect, useMemo, useState } from 'react';
import { createApi } from './api/client';
import type { AuthResponse } from './api/types';
import { loadAuth, loadTheme, saveActiveSessionId, saveAuth, saveTheme, type Theme } from './lib/storage';
import { AdminView } from './views/AdminView';
import { LoginView } from './views/LoginView';
import { StudentView } from './views/StudentView';
import { TeacherView } from './views/TeacherView';

type AdminTab = 'analytics' | 'projector';

export default function App() {
  const [auth, setAuth] = useState<AuthResponse | null>(() => loadAuth());
  const [theme, setTheme] = useState<Theme>(() => loadTheme());
  const [adminTab, setAdminTab] = useState<AdminTab>('analytics');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
  }, [theme]);

  const handleLogin = useCallback((next: AuthResponse) => {
    saveAuth(next);
    setAuth(next);
  }, []);

  const logout = useCallback(() => {
    saveAuth(null);
    saveActiveSessionId(null);
    setAuth(null);
    setAdminTab('analytics');
  }, []);

  const api = useMemo(() => (auth ? createApi(auth.accessToken, logout) : null), [auth, logout]);

  const themeToggle = (
    <button
      type="button"
      className="btn btn--ghost btn--icon"
      onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
    >
      {theme === 'dark' ? '☀' : '☾'}
    </button>
  );

  if (!auth || !api) {
    return (
      <>
        <div className="floating-toggle">{themeToggle}</div>
        <LoginView onLogin={handleLogin} />
      </>
    );
  }

  const { user } = auth;

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar__brand">
          <strong>SmartAttend</strong>
          <span className={`badge badge--${user.role.toLowerCase()}`}>{user.role}</span>
        </div>
        <div className="row">
          <span className="muted small topbar__user">{user.name}</span>
          {themeToggle}
          <button type="button" className="btn btn--ghost" onClick={logout}>
            Sign out
          </button>
        </div>
      </header>

      <main className="content">
        {user.role === 'ADMIN' && (
          <nav className="tabs" aria-label="Admin views">
            <button
              type="button"
              className={adminTab === 'analytics' ? 'tab tab--active' : 'tab'}
              onClick={() => setAdminTab('analytics')}
            >
              Analytics
            </button>
            <button
              type="button"
              className={adminTab === 'projector' ? 'tab tab--active' : 'tab'}
              onClick={() => setAdminTab('projector')}
            >
              Projector mode
            </button>
          </nav>
        )}

        {user.role === 'TEACHER' && <TeacherView api={api} />}
        {user.role === 'STUDENT' && <StudentView api={api} />}
        {user.role === 'ADMIN' && (adminTab === 'analytics' ? <AdminView api={api} /> : <TeacherView api={api} />)}
      </main>
    </div>
  );
}
