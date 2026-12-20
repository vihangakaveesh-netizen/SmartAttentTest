import { createHmac, randomBytes, timingSafeEqual } from 'crypto';

export const QR_TTL_SECONDS = 120;

export interface QrPayload {
  /** Attendance session id */
  sid: string;
  /** Expiry as epoch milliseconds */
  exp: number;
  /** Random nonce so every rotation yields a distinct token */
  n: string;
}

export type QrVerification =
  | { valid: true; payload: QrPayload }
  | { valid: false; reason: 'MALFORMED' | 'BAD_SIGNATURE' | 'EXPIRED' };

function sign(body: string, secret: string): string {
  return createHmac('sha256', secret).update(body).digest('hex');
}

/** Creates a `<base64url payload>.<hex HMAC-SHA256>` token valid for QR_TTL_SECONDS. */
export function createQrToken(
  sessionId: string,
  secret: string,
  now: number = Date.now(),
): { token: string; expiresAt: number } {
  const payload: QrPayload = {
    sid: sessionId,
    exp: now + QR_TTL_SECONDS * 1000,
    n: randomBytes(8).toString('hex'),
  };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  return { token: `${body}.${sign(body, secret)}`, expiresAt: payload.exp };
}

/** Verifies structure, signature (constant-time) and expiry of a QR token. */
export function verifyQrToken(
  token: string,
  secret: string,
  now: number = Date.now(),
): QrVerification {
  const parts = typeof token === 'string' ? token.split('.') : [];
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, reason: 'MALFORMED' };
  }
  const [body, signature] = parts;

  const expected = Buffer.from(sign(body, secret), 'hex');
  const provided = Buffer.from(signature, 'hex');
  if (provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
    return { valid: false, reason: 'BAD_SIGNATURE' };
  }

  let payload: QrPayload;
  try {
    const parsed: unknown = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    const candidate = parsed as Partial<QrPayload>;
    if (
      typeof candidate.sid !== 'string' ||
      typeof candidate.exp !== 'number' ||
      typeof candidate.n !== 'string'
    ) {
      return { valid: false, reason: 'MALFORMED' };
    }
    payload = { sid: candidate.sid, exp: candidate.exp, n: candidate.n };
  } catch {
    return { valid: false, reason: 'MALFORMED' };
  }

  if (now > payload.exp) {
    return { valid: false, reason: 'EXPIRED' };
  }
  return { valid: true, payload };
}
