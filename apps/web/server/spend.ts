import { logTime, phoneOf } from './request.ts';
import { isLive, limits, RUPEES_PER_DAY } from './sarvam.ts';

/** From Supabase, and only for the server. Null when neither is set. */
function database(): { url: string; secret: string } | null {
  const { SUPABASE_URL: url = '', SUPABASE_SECRET_KEY: secret = '' } = process.env;
  if (!url && !secret) return null;
  if (!url || !secret) throw new SpendError('Set both SUPABASE_URL and SUPABASE_SECRET_KEY, or neither.');
  return { url, secret };
}

/** This computer, or a phone on the same Wi-Fi. */
const NEAR = /^(?:localhost|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+|\[::1\])(?::\d+)?$/;

/** The day it was added to, or null when that would pass the limit. See daily_spend.sql. */
async function addSpend({ url, secret }: { url: string; secret: string }, amount: number, day?: string): Promise<string | null> {
  const started = performance.now();
  const response = await fetch(`${url}/rest/v1/rpc/add_spend`, {
    method: 'POST',
    // A secret key goes in this header only: https://supabase.com/docs/guides/api/api-keys
    headers: { apikey: secret, 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount, most: RUPEES_PER_DAY, ...(day && { on_day: day }) }),
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  }).finally(() => { logTime('Supabase', started); });
  if (!response.ok) throw new SpendError(`Supabase said ${String(response.status)}.`);
  const reply: unknown = await response.json();
  return typeof reply === 'string' ? reply : null;
}
/** Only words from this file go in the log. The words of any other error can hold the key. */
class SpendError extends Error {}
const why = (error: unknown): string => (error instanceof SpendError ? error.message : 'Supabase did not answer, or its settings are wrong.');

type Spend = { refused: 'busy' | 'daily limit' | 'no answer' } | { finish: (rupees: number) => Promise<void> };
/** Takes the highest price before a paid call. `finish` gives back what was not used. Without a sure answer nothing is paid. */
export async function reserve(request: Request, highest: number, what: 'photo' | 'sound' | 'question'): Promise<Spend> {
  const started = Date.now();
  const refused = limits.start(phoneOf(request), highest, started, what);
  if (refused) return { refused };
  const finish = (rupees: number) => { limits.finish(highest, rupees, started); };
  const here: Spend = { finish: (rupees) => { finish(rupees); return Promise.resolve(); } };
  if (!isLive()) return here;
  try {
    const base = database();
    if (!base) {
      if (!NEAR.test(request.headers.get('host') ?? '')) throw new SpendError('no database for the daily limit');
      return here;
    }
    const day = await addSpend(base, highest);
    if (!day) {
      finish(0);
      return { refused: 'daily limit' };
    }
    return {
      finish: async (rupees) => {
        finish(rupees);
        // If this fails, the highest price stays counted, so the limit comes sooner and never later.
        await addSpend(base, rupees - highest, day).catch((error: unknown) => { console.error(`Daily limit: ${why(error)}`); });
      },
    };
  } catch (error) {
    finish(0);
    console.error(`Daily limit: ${why(error)}`);
    return { refused: 'no answer' };
  }
}
