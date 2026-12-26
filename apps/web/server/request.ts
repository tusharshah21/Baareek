import type { Sarvam } from 'sarvam';

/** Another site must not be able to spend the credits. */
export const isOtherSite = (request: Request): boolean => request.headers.get('sec-fetch-site') === 'cross-site';
export const phoneOf = (request: Request): string => request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';

const PRODUCTS: Record<string, string> = { 'check the photo': 'clef', 'read the label': 'extract', speak: 'bulbul', hear: 'saaras', decide: 'prism', translate: 'translate', word: 'words' };
/** Which Sarvam product did each step, in milliseconds, for the panel in judge mode: https://www.w3.org/TR/server-timing/ */
export const timing = ({ calls }: Sarvam, isReal: boolean): string =>
  calls.map(({ what, seconds }) => `${PRODUCTS[what] ?? 'other'};dur=${Math.round(seconds * 1000)}${isReal ? '' : ';desc="practice"'}`).join(', ');

const MOST_CHARACTERS = 1_000_000;
/** Null for anything that is too large or is not JSON. */
export async function readJson(request: Request): Promise<unknown> {
  return Number(request.headers.get('content-length')) <= MOST_CHARACTERS ? parseJson(await request.text()) : null;
}
export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}
