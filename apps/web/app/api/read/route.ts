import { readPhoto } from '../../../server/read.ts';
import { connect, isLive, limits, MOST_FOR_ONE_PHOTO } from '../../../server/sarvam.ts';

/** Extract can take minutes. */
export const maxDuration = 300;
const MOST_BYTES = 4_400_000;
const no = (problem: string, status: number): Response => Response.json({ problem }, { status });

export async function POST(request: Request): Promise<Response> {
  // Another site must not be able to spend the credits.
  if (request.headers.get('sec-fetch-site') === 'cross-site') return no('no answer', 403);
  if (!(Number(request.headers.get('content-length')) <= MOST_BYTES)) return no('not a photo', 413);
  const form = await request.formData().catch(() => null);
  const [photo, side, before] = [form?.get('photo'), form?.get('side'), form?.get('sealed')];
  if (!(photo instanceof Blob) || photo.size > MOST_BYTES || (side !== 'table' && side !== 'front')) return no('not a photo', 400);

  // A page from before the mode changed would show the wrong picture beside the questions.
  const mode = form?.get('mode') ?? null;
  if (mode !== null && mode !== (isLive() ? 'live' : 'practice')) return no('reload', 409);

  const sarvam = connect(side);
  const phone = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const refused = limits.start(phone, MOST_FOR_ONE_PHOTO);
  if (refused) return no(refused, 429);
  let spent = MOST_FOR_ONE_PHOTO;
  try {
    const reply = await readPhoto({ sarvam, bytes: new Uint8Array(await photo.arrayBuffer()), side, ...(typeof before === 'string' && { before }) });
    spent = isLive() ? sarvam.spent : 0;
    return Response.json(reply, { status: 'problem' in reply ? 422 : 200, headers: { 'Cache-Control': 'no-store' } });
  } finally {
    limits.finish(MOST_FOR_ONE_PHOTO, spent);
  }
}
