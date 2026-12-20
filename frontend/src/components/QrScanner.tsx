import { Html5Qrcode } from 'html5-qrcode';
import { useCallback, useEffect, useRef, useState } from 'react';

const READER_ELEMENT_ID = 'smartattend-qr-reader';

interface QrScannerProps {
  onDecode: (text: string) => void;
}

/** Webcam QR scanner built on html5-qrcode. Stops itself after the first successful decode. */
export function QrScanner({ onDecode }: QrScannerProps) {
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const decodedRef = useRef(false);
  const onDecodeRef = useRef(onDecode);
  const [active, setActive] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onDecodeRef.current = onDecode;
  }, [onDecode]);

  const stop = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    if (scanner) {
      try {
        if (scanner.isScanning) await scanner.stop();
        scanner.clear();
      } catch {
        // Camera already released.
      }
    }
    setActive(false);
  }, []);

  const start = useCallback(async () => {
    if (scannerRef.current) return;
    setError(null);
    setStarting(true);
    decodedRef.current = false;
    const scanner = new Html5Qrcode(READER_ELEMENT_ID);
    scannerRef.current = scanner;
    try {
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          if (decodedRef.current) return;
          decodedRef.current = true;
          onDecodeRef.current(decodedText.trim());
          void stop();
        },
        () => {
          // Per-frame "no QR found" callbacks are expected; ignore them.
        },
      );
      setActive(true);
    } catch (err) {
      setError(
        err instanceof Error && err.message
          ? `Camera unavailable: ${err.message}`
          : 'Camera unavailable. Allow camera access or paste the token manually.',
      );
      await stop();
    } finally {
      setStarting(false);
    }
  }, [stop]);

  useEffect(() => {
    return () => {
      void stop();
    };
  }, [stop]);

  return (
    <div className="scanner">
      <div id={READER_ELEMENT_ID} className={active ? 'qr-reader qr-reader--active' : 'qr-reader'} />
      {!active && !starting && <p className="muted small">Camera is off.</p>}
      <div className="row">
        {active ? (
          <button type="button" className="btn btn--ghost" onClick={() => void stop()}>
            Stop camera
          </button>
        ) : (
          <button type="button" className="btn" onClick={() => void start()} disabled={starting}>
            {starting ? 'Starting camera…' : 'Start webcam scanner'}
          </button>
        )}
      </div>
      {error && <p className="alert alert--error">{error}</p>}
    </div>
  );
}
