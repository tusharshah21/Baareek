/** Another site must not be able to spend the credits. */
export const isOtherSite = (request: Request): boolean => request.headers.get('sec-fetch-site') === 'cross-site';
export const phoneOf = (request: Request): string => request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';

const MOST_CHARACTERS = 1_000_000;
/** Null for anything that is too large or is not JSON. */
export async function readJson(request: Request): Promise<unknown> {
  if (!(Number(request.headers.get('content-length')) <= MOST_CHARACTERS)) return null;
  try {
    return JSON.parse(await request.text()) as unknown;
  } catch {
    return null;
  }
}
