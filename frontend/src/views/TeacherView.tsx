import { QRCodeSVG } from 'qrcode.react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, errorMessage, type Api } from '../api/client';
import type { AttendanceSession, CourseModule } from '../api/types';
import { ATTENDEE_POLL_MS, DEFAULT_CLASSROOM, QR_ROTATION_LEAD_SECONDS } from '../config';
import { getCurrentPosition } from '../lib/geo';
import { loadActiveSessionId, saveActiveSessionId } from '../lib/storage';

interface TeacherViewProps {
  api: Api;
}

interface DisplayedToken {
  token: string;
  /** Local epoch ms when the projector rotates to a fresh token. */
  rotateAt: number;
  /** Seconds the token is displayed before rotation (for the countdown bar). */
  windowSeconds: number;
}

export function TeacherView({ api }: TeacherViewProps) {
  const [session, setSession] = useState<AttendanceSession | null>(null);
  const [restoring, setRestoring] = useState(() => loadActiveSessionId() !== null);

  useEffect(() => {
    const storedId = loadActiveSessionId();
    if (!storedId) return;
    let cancelled = false;
    api
      .getSession(storedId)
      .then((restored) => {
        if (!cancelled) setSession(restored);
      })
      .catch(() => {
        if (!cancelled) saveActiveSessionId(null);
      })
      .finally(() => {
        if (!cancelled) setRestoring(false);
      });
    return () => {
      cancelled = true;
    };
  }, [api]);

  const handleCreated = useCallback((created: AttendanceSession) => {
    saveActiveSessionId(created.id);
    setSession(created);
  }, []);

  const handleLeave = useCallback(() => {
    saveActiveSessionId(null);
    setSession(null);
  }, []);

  if (restoring) {
    return <p className="muted">Restoring your session…</p>;
  }
  return session ? (
    <ProjectorMode api={api} session={session} onLeave={handleLeave} />
  ) : (
    <CreateSessionForm api={api} onCreated={handleCreated} />
  );
}

function CreateSessionForm({
  api,
  onCreated,
}: {
  api: Api;
  onCreated: (session: AttendanceSession) => void;
}) {
  const [modules, setModules] = useState<CourseModule[]>([]);
  const [modulesError, setModulesError] = useState<string | null>(null);
  const [moduleId, setModuleId] = useState('');
  const [title, setTitle] = useState('Lecture 1: Introduction');
  const [lat, setLat] = useState<string>(String(DEFAULT_CLASSROOM.lat));
  const [lng, setLng] = useState<string>(String(DEFAULT_CLASSROOM.lng));
  const [radius, setRadius] = useState<string>(String(DEFAULT_CLASSROOM.radiusMeters));
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .listModules()
      .then((list) => {
        if (cancelled) return;
        setModules(list);
        if (list.length > 0) setModuleId((current) => current || list[0].id);
      })
      .catch((err: unknown) => {
        if (!cancelled) setModulesError(errorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [api]);

  async function fillMyLocation() {
    setLocating(true);
    setLocationNote(null);
    try {
      const position = await getCurrentPosition();
      setLat(position.lat.toFixed(6));
      setLng(position.lng.toFixed(6));
      setLocationNote(
        position.accuracy !== undefined
          ? `Classroom set to your location (±${Math.round(position.accuracy)} m).`
          : 'Classroom set to your location.',
      );
    } catch (err) {
      setLocationNote(errorMessage(err));
    } finally {
      setLocating(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const parsedLat = Number(lat);
    const parsedLng = Number(lng);
    const parsedRadius = Math.round(Number(radius));
    if (!Number.isFinite(parsedLat) || parsedLat < -90 || parsedLat > 90) {
      setError('Latitude must be between -90 and 90.');
      return;
    }
    if (!Number.isFinite(parsedLng) || parsedLng < -180 || parsedLng > 180) {
      setError('Longitude must be between -180 and 180.');
      return;
    }
    if (!Number.isFinite(parsedRadius) || parsedRadius < 10 || parsedRadius > 5000) {
      setError('Radius must be between 10 and 5000 meters.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await api.createSession({
        moduleId,
        title: title.trim(),
        lat: parsedLat,
        lng: parsedLng,
        radiusMeters: parsedRadius,
      });
      onCreated(created);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card">
      <h2>Start an attendance session</h2>
      <p className="muted">
        Students must scan the projected QR code from inside the classroom geofence.
      </p>
      {modulesError && <p className="alert alert--error">{modulesError}</p>}
      <form className="form" onSubmit={(e) => void handleSubmit(e)}>
        <label>
          Module
          <select required value={moduleId} onChange={(e) => setModuleId(e.target.value)}>
            {modules.length === 0 && <option value="">Loading modules…</option>}
            {modules.map((m) => (
              <option key={m.id} value={m.id}>
                {m.code} · {m.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Session title
          <input required maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <div className="grid-3">
          <label>
            Classroom latitude
            <input inputMode="decimal" required value={lat} onChange={(e) => setLat(e.target.value)} />
          </label>
          <label>
            Classroom longitude
            <input inputMode="decimal" required value={lng} onChange={(e) => setLng(e.target.value)} />
          </label>
          <label>
            Radius (m)
            <input
              type="number"
              min={10}
              max={5000}
              step={1}
              required
              value={radius}
              onChange={(e) => setRadius(e.target.value)}
            />
          </label>
        </div>
        <div className="row">
          <button type="button" className="btn btn--ghost" onClick={() => void fillMyLocation()} disabled={locating}>
            {locating ? 'Locating…' : 'Use my current location'}
          </button>
          <button type="submit" className="btn" disabled={submitting || !moduleId}>
            {submitting ? 'Creating…' : 'Create session & open projector'}
          </button>
        </div>
        {locationNote && <p className="muted small">{locationNote}</p>}
        {error && <p className="alert alert--error">{error}</p>}
      </form>
    </section>
  );
}

function ProjectorMode({
  api,
  session,
  onLeave,
}: {
  api: Api;
  session: AttendanceSession;
  onLeave: () => void;
}) {
  const [qr, setQr] = useState<DisplayedToken | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [attendeeCount, setAttendeeCount] = useState(session.attendeeCount ?? 0);
  const [showToken, setShowToken] = useState(false);
  const [copied, setCopied] = useState(false);
  const fetchingRef = useRef(false);
  const projectorRef = useRef<HTMLDivElement>(null);

  const rotate = useCallback(async () => {
    if (fetchingRef.current) return;
    fetchingRef.current = true;
    try {
      const response = await api.getQrToken(session.id);
      // Use the server TTL with the local clock so client clock skew cannot break rotation.
      const windowSeconds = Math.max(5, response.ttlSeconds - QR_ROTATION_LEAD_SECONDS);
      setQr({ token: response.token, rotateAt: Date.now() + windowSeconds * 1000, windowSeconds });
      setQrError(null);
      setCopied(false);
    } catch (err) {
      setQrError(errorMessage(err));
    } finally {
      fetchingRef.current = false;
    }
  }, [api, session.id]);

  useEffect(() => {
    void rotate();
  }, [rotate]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);

  const remainingMs = qr ? Math.max(0, qr.rotateAt - now) : 0;
  const expired = qr !== null && remainingMs === 0;

  useEffect(() => {
    if (expired && !qrError) void rotate();
  }, [expired, qrError, rotate]);

  useEffect(() => {
    let cancelled = false;
    const poll = async () => {
      try {
        const latest = await api.getSession(session.id);
        if (!cancelled && typeof latest.attendeeCount === 'number') setAttendeeCount(latest.attendeeCount);
      } catch (err) {
        if (!cancelled && err instanceof ApiError && err.status === 404) onLeave();
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), ATTENDEE_POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [api, session.id, onLeave]);

  async function copyToken() {
    if (!qr) return;
    try {
      await navigator.clipboard.writeText(qr.token);
      setCopied(true);
    } catch {
      setShowToken(true);
    }
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void projectorRef.current?.requestFullscreen?.();
    }
  }

  const secondsLeft = Math.ceil(remainingMs / 1000);
  const progress = qr ? Math.min(100, (remainingMs / (qr.windowSeconds * 1000)) * 100) : 0;

  return (
    <section className="card projector" ref={projectorRef}>
      <header className="projector__header">
        <div>
          <h2>{session.title}</h2>
          <p className="muted small">
            Geofence: {session.radiusMeters} m around {session.lat.toFixed(5)}, {session.lng.toFixed(5)}
          </p>
        </div>
        <div className="stat">
          <span className="stat__value" aria-live="polite">
            {attendeeCount}
          </span>
          <span className="stat__label">checked in</span>
        </div>
      </header>

      <div className="projector__qr">
        {qr ? (
          <QRCodeSVG value={qr.token} size={320} level="M" marginSize={2} className="qr" />
        ) : (
          <div className="qr qr--placeholder">{qrError ? 'QR unavailable' : 'Generating QR…'}</div>
        )}
      </div>

      <div className="countdown" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
        <div
          className={secondsLeft <= 15 ? 'countdown__bar countdown__bar--low' : 'countdown__bar'}
          style={{ width: `${progress}%` }}
        />
      </div>
      <p className="center muted">
        {qr ? `New signed code in ${secondsLeft}s` : 'Waiting for token…'}
      </p>

      {qrError && (
        <div className="alert alert--error row">
          <span>{qrError}</span>
          <button type="button" className="btn btn--ghost" onClick={() => void rotate()}>
            Retry
          </button>
        </div>
      )}

      <div className="row row--center">
        <button type="button" className="btn btn--ghost" onClick={toggleFullscreen}>
          Toggle fullscreen
        </button>
        <button type="button" className="btn btn--ghost" onClick={() => void copyToken()} disabled={!qr}>
          {copied ? 'Token copied' : 'Copy token (manual fallback)'}
        </button>
        <button type="button" className="btn btn--ghost" onClick={() => setShowToken((v) => !v)} disabled={!qr}>
          {showToken ? 'Hide token' : 'Show token'}
        </button>
        <button type="button" className="btn btn--danger" onClick={onLeave}>
          Leave projector
        </button>
      </div>
      {showToken && qr && <pre className="token">{qr.token}</pre>}
    </section>
  );
}
