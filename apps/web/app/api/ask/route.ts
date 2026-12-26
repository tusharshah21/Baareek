import { clipFrom, SarvamError } from 'sarvam';
import { answerQuestion } from '../../../server/ask.ts';
import { isOtherSite, parseJson, phoneOf, timing } from '../../../server/request.ts';
import { connectQuestion, isLive, limits, MOST_FOR_ONE_QUESTION } from '../../../server/sarvam.ts';

const MOST_BYTES = 3_000_000;
const no = (problem: string, status: number): Response => Response.json({ problem }, { status });

/** One question asked aloud about a checked label. The clip lives only in this request. */
export async function POST(request: Request): Promise<Response> {
  if (isOtherSite(request)) return no('no answer', 403);
  if (!(Number(request.headers.get('content-length')) <= MOST_BYTES)) return no('not a recording', 413);
  const form = await request.formData().catch(() => null);
  const [clip, about, mode] = [form?.get('clip'), form?.get('about'), form?.get('mode')];
  if (!(clip instanceof Blob) || typeof about !== 'string') return no('not a recording', 400);
  if (mode !== (isLive() ? 'live' : 'practice')) return no('reload', 409);

  const sarvam = connectQuestion();
  const refused = limits.start(phoneOf(request), MOST_FOR_ONE_QUESTION, Date.now(), 'question');
  if (refused) return no(refused, 429);
  try {
    const reply = await answerQuestion({ sarvam, clip: clipFrom(new Uint8Array(await clip.arrayBuffer())), body: parseJson(about) });
    if (!reply) return no('no answer', 400);
    return Response.json(reply, { headers: { 'Cache-Control': 'no-store', 'Server-Timing': timing(sarvam, isLive()) } });
  } catch (error) {
    if (!(error instanceof SarvamError)) throw error;
    console.error(`Sarvam: ${error.code}, ${String(error.status)}`);
    return no(error.code, 502);
  } finally {
    limits.finish(MOST_FOR_ONE_QUESTION, isLive() ? sarvam.mostSpent : 0);
  }
}
