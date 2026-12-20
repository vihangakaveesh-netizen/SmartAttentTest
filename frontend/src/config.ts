import type { Role } from './api/types';

/** API base URL from VITE_API_URL. Empty means same-origin relative requests. */
export const API_URL = (import.meta.env.VITE_API_URL ?? '').trim().replace(/\/+$/, '');

/** Public demo password; must match DEMO_PASSWORD on the backend. */
export const DEMO_PASSWORD = (import.meta.env.VITE_DEMO_PASSWORD ?? '').trim();

export const DEMO_ACCOUNTS: ReadonlyArray<{ role: Role; label: string; email: string }> = [
  { role: 'TEACHER', label: 'Demo Teacher', email: 'teacher@demo.smartattend.app' },
  { role: 'STUDENT', label: 'Demo Student', email: 'student@demo.smartattend.app' },
  { role: 'ADMIN', label: 'Demo Admin', email: 'admin@demo.smartattend.app' },
];

/** Fallback classroom coordinates (Colombo) used when the browser cannot provide a location. */
export const DEFAULT_CLASSROOM = { lat: 6.9271, lng: 79.8612, radiusMeters: 100 } as const;

/** The projector fetches a new token this many seconds before the current one expires. */
export const QR_ROTATION_LEAD_SECONDS = 5;

/** How often the projector refreshes the live attendee count. */
export const ATTENDEE_POLL_MS = 5000;
