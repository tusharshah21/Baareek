import type { Sarvam } from 'sarvam';
import { isLive } from './sarvam.ts';

/** Another site must not be able to spend the credits. */
export const isOtherSite = (request: Request): boolean => request.headers.get('sec-fetch-site') === 'cross-site';
export const phoneOf = (request: Request): string => request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';

const PRODUCTS: Record<string, string> = { 'check the photo': 'clef', 'read the label': 'extract', speak: 'bulbul', hear: 'saaras', decide: 'prism', translate: 'translate', word: 'words' };
/** Which Sarvam product did each step, in milliseconds, for the panel in judge mode: https://www.w3.org/TR/server-timing/ */
export const timing = ({ calls }: Sarvam, isReal: boolean): string =>
  calls.map(({ what, seconds }) => `${PRODUCTS[what] ?? 'other'};dur=${Math.round(seconds * 1000)}${isReal ? '' : ';desc="practice"'}`).join(', ');

/** For the log of the host, in live mode only. Names, times and sizes: never words, a key or the address of a phone. A server that woke up just now was slower to start. */
export function logTime(what: string, started: number, sarvam?: Sarvam, bytes = 0): void {
  if (!isLive()) return;
  const ms = `${String(Math.round(performance.now() - started))} ms`;
  const steps = sarvam?.calls.map((call) => `, ${PRODUCTS[call.what] ?? 'other'} ${String(Math.round(call.seconds * 1000))} ms`).join('');
  console.info(sarvam ? `Time: ${what}${steps ?? ''}, whole ${ms}, ${String(Math.round(bytes / 1024))} KB, server awake ${String(Math.round(process.uptime()))} s` : `Time: ${what} ${ms}`);
}

/** Also when the size is not known before the body arrives. */
export const isTooLarge = (request: Request, most: number): boolean => request.headers.has('transfer-encoding') || !(Number(request.headers.get('content-length')) <= most);

const MOST_CHARACTERS = 1_000_000;
/** Null for anything that is too large or is not JSON. */
export async function readJson(request: Request): Promise<unknown> {
  return isTooLarge(request, MOST_CHARACTERS) ? null : parseJson(await request.text());
}
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}
