import type { AuthResponse } from '../api/types';

const AUTH_KEY = 'smartattend.auth';
const ACTIVE_SESSION_KEY = 'smartattend.activeSession';
const DEVICE_KEY = 'smartattend.deviceId';
const THEME_KEY = 'smartattend.theme';

export type Theme = 'light' | 'dark';

/** Auth lives in sessionStorage so the token is dropped when the tab closes. */
export function loadAuth(): AuthResponse | null {
  try {
    const raw = sessionStorage.getItem(AUTH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthResponse>;
    if (typeof parsed.accessToken !== 'string' || !parsed.user) return null;
    return parsed as AuthResponse;
  } catch {
    return null;
  }
}

export function saveAuth(auth: AuthResponse | null): void {
  if (auth) sessionStorage.setItem(AUTH_KEY, JSON.stringify(auth));
  else sessionStorage.removeItem(AUTH_KEY);
}

export function loadActiveSessionId(): string | null {
  return sessionStorage.getItem(ACTIVE_SESSION_KEY);
}

export function saveActiveSessionId(id: string | null): void {
  if (id) sessionStorage.setItem(ACTIVE_SESSION_KEY, id);
  else sessionStorage.removeItem(ACTIVE_SESSION_KEY);
}

function randomId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Stable per-browser identifier sent with scans so the server can flag shared devices. */
export function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) {
    id = randomId();
    localStorage.setItem(DEVICE_KEY, id);
  }
  return id;
}

export function loadTheme(): Theme {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function saveTheme(theme: Theme): void {
  localStorage.setItem(THEME_KEY, theme);
}
