import { after } from 'next/server';
import { SarvamError, soundPrice, speak } from 'sarvam';
import { isOtherSite, logTime, readJson, timing } from '../../../server/request.ts';
import { connectSound, isLive } from '../../../server/sarvam.ts';
import { reserve } from '../../../server/spend.ts';
import { speechFor } from '../../../server/speak.ts';

/** The two safety cards, made once and kept in memory, so that they play for free, also when a limit is used up. They say nothing about a person or a label. */
const kept = new Map<string, Uint8Array<ArrayBuffer>>();
const HEADERS = { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' };
const no = (problem: string, status: number): Response => Response.json({ problem }, { status });

/** The sound of words that label-core made from a checked label, or of a fixed safety text. */
export async function POST(request: Request): Promise<Response> {
  const started = performance.now();
  if (isOtherSite(request)) return no('no answer', 403);
  const body = await readJson(request);
  const speech = speechFor(body);
  if (!Array.isArray(speech)) return no(speech ?? 'nothing to say', 400);

  const { say, isSlow, language, asWords } = body as { say?: unknown; isSlow?: unknown; language?: unknown; asWords?: unknown };
  // For a voice in another language than the screen. The same words, and nothing is paid.
  if (asWords === true) return Response.json({ words: speech.map(({ text }) => text).join(' ') }, { headers: { 'Cache-Control': 'no-store' } });
  const card = say === 'emergency' || say === 'distress' ? `${say} ${String(language)} ${String(isSlow === true)}` : null;
  const ready = card && kept.get(card);
  if (ready) return new Response(ready, { headers: HEADERS });

  const sarvam = connectSound(speech);
  const price = soundPrice(speech);
  const spend = await reserve(request, price, 'sound');
  if ('refused' in spend) return no(spend.refused, 429);
  let bytes = 0;
  try {
    // no-store: the sound stays in the page that asked for it (SPEC section 9).
    const sound = await speak(sarvam, speech, isSlow === true);
    bytes = sound.length;
    if (card) kept.set(card, sound);
    return new Response(sound, { headers: { ...HEADERS, 'Server-Timing': timing(sarvam, isLive()) } });
  } catch (error) {
    if (!(error instanceof SarvamError)) throw error;
    console.error(`Sarvam: ${error.code}, ${String(error.status)}`);
    return no(error.code, 502);
  } finally {
    logTime('sound', started, sarvam, bytes);
    const spent = isLive() ? sarvam.spent : 0;
    after(() => spend.finish(spent));
  }
}
