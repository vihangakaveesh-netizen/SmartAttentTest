import { createQrToken, QR_TTL_SECONDS, verifyQrToken } from './qr-token';

const SECRET = 'unit-test-secret';
const SESSION_ID = '11111111-1111-1111-1111-111111111111';

describe('QR token (HMAC-SHA256)', () => {
  it('uses a 120 second TTL', () => {
    const now = 1_700_000_000_000;
    const { expiresAt } = createQrToken(SESSION_ID, SECRET, now);
    expect(QR_TTL_SECONDS).toBe(120);
    expect(expiresAt).toBe(now + 120_000);
  });

  it('verifies a freshly signed token', () => {
    const now = 1_700_000_000_000;
    const { token } = createQrToken(SESSION_ID, SECRET, now);
    const result = verifyQrToken(token, SECRET, now + 1_000);
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.payload.sid).toBe(SESSION_ID);
    }
  });

  it('accepts a token exactly at its expiry time', () => {
    const now = 1_700_000_000_000;
    const { token, expiresAt } = createQrToken(SESSION_ID, SECRET, now);
    expect(verifyQrToken(token, SECRET, expiresAt).valid).toBe(true);
  });

  it('rejects an expired token', () => {
    const now = 1_700_000_000_000;
    const { token, expiresAt } = createQrToken(SESSION_ID, SECRET, now);
    expect(verifyQrToken(token, SECRET, expiresAt + 1)).toEqual({
      valid: false,
      reason: 'EXPIRED',
    });
  });

  it('rejects a token signed with another secret', () => {
    const { token } = createQrToken(SESSION_ID, 'other-secret');
    expect(verifyQrToken(token, SECRET)).toEqual({ valid: false, reason: 'BAD_SIGNATURE' });
  });

  it('rejects a tampered payload', () => {
    const { token } = createQrToken(SESSION_ID, SECRET);
    const [, signature] = token.split('.');
    const forgedBody = Buffer.from(
      JSON.stringify({ sid: 'other-session', exp: Date.now() + 999_999, n: 'x' }),
    ).toString('base64url');
    expect(verifyQrToken(`${forgedBody}.${signature}`, SECRET)).toEqual({
      valid: false,
      reason: 'BAD_SIGNATURE',
    });
  });

  it('rejects a tampered signature', () => {
    const { token } = createQrToken(SESSION_ID, SECRET);
    const [body] = token.split('.');
    expect(verifyQrToken(`${body}.${'0'.repeat(64)}`, SECRET)).toEqual({
      valid: false,
      reason: 'BAD_SIGNATURE',
    });
  });

  it('rejects malformed input', () => {
    expect(verifyQrToken('', SECRET)).toEqual({ valid: false, reason: 'MALFORMED' });
    expect(verifyQrToken('abc', SECRET)).toEqual({ valid: false, reason: 'MALFORMED' });
    expect(verifyQrToken('a.b.c', SECRET)).toEqual({ valid: false, reason: 'MALFORMED' });
  });

  it('generates a different token on every rotation', () => {
    const a = createQrToken(SESSION_ID, SECRET, 1_700_000_000_000).token;
    const b = createQrToken(SESSION_ID, SECRET, 1_700_000_000_000).token;
    expect(a).not.toBe(b);
  });
});
