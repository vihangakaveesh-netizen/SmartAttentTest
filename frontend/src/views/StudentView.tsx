import { useCallback, useState, type FormEvent } from 'react';
import { errorMessage, type Api } from '../api/client';
import type { ScanResult } from '../api/types';
import { QrScanner } from '../components/QrScanner';
import { getCurrentPosition, type Coordinates } from '../lib/geo';
import { getDeviceId } from '../lib/storage';

interface StudentViewProps {
  api: Api;
}

export function StudentView({ api }: StudentViewProps) {
  const [token, setToken] = useState('');
  const [location, setLocation] = useState<Coordinates | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleDecode = useCallback((text: string) => {
    setToken(text);
    setResult(null);
    setError(null);
  }, []);

  async function captureLocation(): Promise<Coordinates | null> {
    setLocating(true);
    setLocationError(null);
    try {
      const position = await getCurrentPosition();
      setLocation(position);
      return position;
    } catch (err) {
      setLocationError(errorMessage(err));
      return null;
    } finally {
      setLocating(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setResult(null);
    const trimmed = token.trim();
    if (!trimmed) {
      setError('Scan the projected QR code or paste the token first.');
      return;
    }
    // Always take a fresh fix at submit time; the server does the authoritative geofence check.
    const position = await captureLocation();
    if (!position) return;

    setSubmitting(true);
    try {
      const response = await api.scan({
        token: trimmed,
        lat: position.lat,
        lng: position.lng,
        deviceId: getDeviceId(),
      });
      setResult(response);
      if (response.recorded) setToken('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="stack">
      <section className="card">
        <h2>1. Scan the classroom QR code</h2>
        <QrScanner onDecode={handleDecode} />
      </section>

      <section className="card">
        <h2>2. Confirm & submit</h2>
        <form className="form" onSubmit={(e) => void handleSubmit(e)}>
          <label>
            QR token (filled by the scanner, or paste it manually)
            <textarea
              rows={3}
              maxLength={1024}
              spellCheck={false}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="eyJzaWQiOi...<signature>"
            />
          </label>

          <div className="row">
            <button type="button" className="btn btn--ghost" onClick={() => void captureLocation()} disabled={locating}>
              {locating ? 'Locating…' : 'Check my location'}
            </button>
            <button type="submit" className="btn" disabled={submitting || locating || token.trim() === ''}>
              {submitting ? 'Submitting…' : 'Submit attendance'}
            </button>
          </div>

          {location && (
            <p className="muted small">
              Your location: {location.lat.toFixed(5)}, {location.lng.toFixed(5)}
              {location.accuracy !== undefined && ` (±${Math.round(location.accuracy)} m)`}
            </p>
          )}
          {locationError && <p className="alert alert--error">{locationError}</p>}
          {error && <p className="alert alert--error">{error}</p>}
        </form>
      </section>

      {result && <ScanResultCard result={result} />}
    </div>
  );
}

function ScanResultCard({ result }: { result: ScanResult }) {
  const pass = result.recorded && result.withinGeofence;
  const fill = Math.min(100, (result.distanceMeters / Math.max(1, result.radiusMeters)) * 100);
  return (
    <section className={pass ? 'card result result--pass' : 'card result result--fail'} aria-live="polite">
      <h2>{pass ? 'Geofence passed' : 'Geofence failed'}</h2>
      <p>{result.message}</p>
      <p className="result__distance">
        <strong>{result.distanceMeters} m</strong> from the classroom (allowed radius {result.radiusMeters} m)
      </p>
      <div className="countdown">
        <div
          className={pass ? 'countdown__bar' : 'countdown__bar countdown__bar--low'}
          style={{ width: `${fill}%` }}
        />
      </div>
    </section>
  );
}
