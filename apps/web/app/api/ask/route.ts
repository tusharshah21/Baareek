import { after } from 'next/server';
import { clipFrom, SarvamError } from 'sarvam';
import { answerQuestion } from '../../../server/ask.ts';
import { checkBack, rightAnswer } from '../../../server/back.ts';
import { isOtherSite, isTooLarge, logTime, parseJson, timing } from '../../../server/request.ts';
import { connectQuestion, isLive, MOST_FOR_ONE_QUESTION } from '../../../server/sarvam.ts';
import { reserve } from '../../../server/spend.ts';

const MOST_BYTES = 3_000_000;
const no = (problem: string, status: number): Response => Response.json({ problem }, { status });

/** One question asked aloud about a checked label, or one answer said back (`back` in the body). The clip lives only in this request. */
export async function POST(request: Request): Promise<Response> {
  const started = performance.now();
  if (isOtherSite(request)) return no('no answer', 403);
  if (isTooLarge(request, MOST_BYTES)) return no('not a recording', 413);
  const form = await request.formData().catch(() => null);
  const [clip, about, mode] = [form?.get('clip'), form?.get('about'), form?.get('mode')];
  if (!(clip instanceof Blob) || typeof about !== 'string') return no('not a recording', 400);
  if (mode !== (isLive() ? 'live' : 'practice')) return no('reload', 409);

  const body = parseJson(about);
  const isBack = typeof (body as { back?: unknown } | null)?.back === 'string';
  const sarvam = connectQuestion(isBack ? rightAnswer(body) : {});
  const spend = await reserve(request, MOST_FOR_ONE_QUESTION, 'question');
  if ('refused' in spend) return no(spend.refused, 429);
  try {
    const question = { sarvam, clip: clipFrom(new Uint8Array(await clip.arrayBuffer())), body };
    const reply = await (isBack ? checkBack(question) : answerQuestion(question));
    if (!reply) return no('no answer', 400);
    return Response.json(reply, { headers: { 'Cache-Control': 'no-store', 'Server-Timing': timing(sarvam, isLive()) } });
  } catch (error) {
    if (!(error instanceof SarvamError)) throw error;
    console.error(`Sarvam: ${error.code}, ${String(error.status)}`);
    return no(error.code, 502);
  } finally {
    // The reply does not wait for every check. None may start a call that is not counted.
    sarvam.stop();
    logTime('question', started, sarvam, clip.size);
    // An alarm does not wait for the money to be counted. If this never runs, the highest price stays counted.
    const spent = isLive() ? sarvam.mostSpent : 0;
    after(() => spend.finish(spent));
  }
}
