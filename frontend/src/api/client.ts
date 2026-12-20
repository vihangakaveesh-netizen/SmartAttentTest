import { API_URL } from '../config';
import type {
  AttendanceSession,
  AuthResponse,
  CourseModule,
  CreateSessionInput,
  QrTokenResponse,
  ScanInput,
  ScanResult,
} from './types';

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const NETWORK_MESSAGE =
  'Cannot reach the API. The free Render instance may be cold-starting; retry in about 30 seconds.';

interface SendOptions {
  method?: 'GET' | 'POST';
  body?: unknown;
  token?: string;
  accept?: string;
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const data: unknown = await response.json();
    if (data && typeof data === 'object' && 'message' in data) {
      const message = (data as { message: unknown }).message;
      if (Array.isArray(message)) return message.map(String).join('; ');
      if (typeof message === 'string' && message.length > 0) return message;
    }
  } catch {
    // Non-JSON error body; fall through to the status text.
  }
  return response.statusText || `Request failed with status ${response.status}`;
}

async function send(path: string, options: SendOptions = {}): Promise<Response> {
  const headers: Record<string, string> = { Accept: options.accept ?? 'application/json' };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new ApiError(NETWORK_MESSAGE, 0);
  }

  if (!response.ok) {
    throw new ApiError(await readErrorMessage(response), response.status);
  }
  return response;
}

async function sendJson<T>(path: string, options: SendOptions = {}): Promise<T> {
  const response = await send(path, options);
  return (await response.json()) as T;
}

export function login(email: string, password: string): Promise<AuthResponse> {
  return sendJson<AuthResponse>('/api/auth/login', { method: 'POST', body: { email, password } });
}

export interface Api {
  listModules(): Promise<CourseModule[]>;
  createSession(input: CreateSessionInput): Promise<AttendanceSession>;
  getSession(id: string): Promise<AttendanceSession>;
  getQrToken(id: string): Promise<QrTokenResponse>;
  scan(input: ScanInput): Promise<ScanResult>;
  exportCsvText(): Promise<string>;
  exportCsvBlob(): Promise<Blob>;
}

/** Authenticated client. Calls onUnauthorized when the JWT is rejected so the app can log out. */
export function createApi(token: string, onUnauthorized: () => void): Api {
  async function guarded<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) onUnauthorized();
      throw error;
    }
  }

  const id = (value: string) => encodeURIComponent(value);

  return {
    listModules: () => guarded(() => sendJson<CourseModule[]>('/api/modules', { token })),
    createSession: (input) =>
      guarded(() => sendJson<AttendanceSession>('/api/sessions', { method: 'POST', body: input, token })),
    getSession: (sessionId) =>
      guarded(() => sendJson<AttendanceSession>(`/api/sessions/${id(sessionId)}`, { token })),
    getQrToken: (sessionId) =>
      guarded(() => sendJson<QrTokenResponse>(`/api/sessions/${id(sessionId)}/qr-token`, { token })),
    scan: (input) =>
      guarded(() => sendJson<ScanResult>('/api/attendance/scan', { method: 'POST', body: input, token })),
    exportCsvText: () =>
      guarded(async () => (await send('/api/attendance/export.csv', { token, accept: 'text/csv' })).text()),
    exportCsvBlob: () =>
      guarded(async () => (await send('/api/attendance/export.csv', { token, accept: 'text/csv' })).blob()),
  };
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return 'Something went wrong';
}
