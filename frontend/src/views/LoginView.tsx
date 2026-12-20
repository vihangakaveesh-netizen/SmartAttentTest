import { useRef, useState, type FormEvent } from 'react';
import { errorMessage, login } from '../api/client';
import type { AuthResponse } from '../api/types';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '../config';

interface LoginViewProps {
  onLogin: (auth: AuthResponse) => void;
}

export function LoginView({ onLogin }: LoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  async function attempt(loginEmail: string, loginPassword: string, label: string) {
    setError(null);
    setPending(label);
    try {
      onLogin(await login(loginEmail, loginPassword));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void attempt(email.trim(), password, 'form');
  }

  function handleDemo(demoEmail: string, label: string) {
    if (!DEMO_PASSWORD) {
      setEmail(demoEmail);
      passwordRef.current?.focus();
      return;
    }
    void attempt(demoEmail, DEMO_PASSWORD, label);
  }

  return (
    <main className="login">
      <section className="card login__card">
        <h1>SmartAttend</h1>
        <p className="muted">
          Rotating HMAC-SHA256 QR attendance with server-side Haversine geofencing.
        </p>

        <div className="demo-buttons">
          {DEMO_ACCOUNTS.map((account) => (
            <button
              key={account.role}
              type="button"
              className={`btn btn--role btn--${account.role.toLowerCase()}`}
              disabled={pending !== null}
              onClick={() => handleDemo(account.email, account.label)}
            >
              {pending === account.label ? 'Signing in…' : `1-Click ${account.label}`}
            </button>
          ))}
        </div>

        <div className="divider">
          <span>or sign in</span>
        </div>

        <form onSubmit={handleSubmit} className="form">
          <label>
            Email
            <input
              type="email"
              autoComplete="username"
              required
              maxLength={254}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label>
            Password
            <input
              ref={passwordRef}
              type="password"
              autoComplete="current-password"
              required
              maxLength={72}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button type="submit" className="btn" disabled={pending !== null}>
            {pending === 'form' ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        {pending && (
          <p className="muted small">
            First request after idle can take ~30s while the free API instance wakes up.
          </p>
        )}
        {error && <p className="alert alert--error">{error}</p>}
      </section>
    </main>
  );
}
