import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const VISIT = 12 * 60 * 60 * 1000;
/** Only for practice. It changes each time the server starts. */
const practiceKey = randomBytes(32);

/** Throws without a key in live mode, and on Vercel, where each copy of the server would make its own. */
export function key(): Buffer {
  const text = process.env.READING_SIGNING_KEY ?? '';
  if (/^[0-9a-f]{64}$/i.test(text)) return Buffer.from(text, 'hex');
  if (process.env.SARVAM_LIVE === 'yes' || process.env.VERCEL) throw new Error('READING_SIGNING_KEY must be 64 hex characters.');
  return practiceKey;
}

/**
 * The phone carries the reading between requests, so nothing is saved here. It can neither read nor change it:
 * a person must not see the dose the AI read before typing their own.
 */
export function seal(value: object, now = Date.now()): string {
  const start = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), start);
  const body = Buffer.concat([cipher.update(JSON.stringify({ value, until: now + VISIT }), 'utf8'), cipher.final()]);
  return Buffer.concat([start, cipher.getAuthTag(), body]).toString('base64url');
}

/** Null if it was changed, is too old, or was not made here. */
export function open(text: string, now = Date.now()): unknown {
  const bytes = Buffer.from(text, 'base64url');
  if (bytes.length <= 28) return null;
  const cipher = createDecipheriv('aes-256-gcm', key(), bytes.subarray(0, 12), { authTagLength: 16 });
  cipher.setAuthTag(bytes.subarray(12, 28));
  let plain: string;
  try {
    plain = Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString('utf8');
  } catch {
    return null;
  }
  const { value, until } = JSON.parse(plain) as { value: unknown; until: number };
  return now <= until ? value : null;
}
