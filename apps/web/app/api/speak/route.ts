import { SarvamError, soundPrice, speak } from 'sarvam';
import { isOtherSite, readJson, timing } from '../../../server/request.ts';
import { connectSound, isLive } from '../../../server/sarvam.ts';
import { reserve } from '../../../server/spend.ts';
import { speechFor } from '../../../server/speak.ts';

const no = (problem: string, status: number): Response => Response.json({ problem }, { status });

/** The sound of words that label-core made from a checked label, or of a fixed safety text. */
export async function POST(request: Request): Promise<Response> {
  if (isOtherSite(request)) return no('no answer', 403);
  const body = await readJson(request);
  const speech = speechFor(body);
  if (!Array.isArray(speech)) return no(speech ?? 'nothing to say', 400);

  const sarvam = connectSound(speech);
  const price = soundPrice(speech);
  const spend = await reserve(request, price, 'sound');
  if ('refused' in spend) return no(spend.refused, 429);
  try {
    // no-store: the sound stays in the page that asked for it (SPEC section 9).
    const sound = await speak(sarvam, speech, (body as { isSlow?: unknown }).isSlow === true);
    return new Response(sound, { headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store', 'Server-Timing': timing(sarvam, isLive()) } });
  } catch (error) {
    if (!(error instanceof SarvamError)) throw error;
    console.error(`Sarvam: ${error.code}, ${String(error.status)}`);
    return no(error.code, 502);
  } finally {
    await spend.finish(isLive() ? sarvam.spent : 0);
  }
}
