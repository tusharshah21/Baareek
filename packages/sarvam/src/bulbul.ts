import { Speech, type Language } from 'label-core';
import { z } from 'zod';
import { GST, SarvamError, type Sarvam } from './client.ts';
import { check, LOCALE } from './reply.ts';

/** Rupees for one character, before GST: https://docs.sarvam.ai/api/getting-started/pricing */
const CHARACTER_PRICE = 2 / 1000;
const LONGEST_TEXT = 2500;
/** 1 is the usual speed of the voice, and 0.5 the slowest. Nobody has listened to this one yet. */
const SLOW = 0.8;
/** Calm reading voices. A person has to listen to each one before release. */
const VOICES: Record<Language, string> = { en: 'simran_en_narration', hi: 'simran_hi_narration', te: 'kavitha_te_narration' };

/** An ID3 tag, or the first frame of MPEG layer 3. AAC starts almost the same, with another layer. */
const MP3 = /^(?:ID3|\xff[\xe2\xe3\xf2\xf3\xfa\xfb])/;

const textOf = (parts: Speech[]): string => parts.map((part) => part.text).join(' ');
/** Rupees with GST for these words. Known before they are sent. */
export const soundPrice = (parts: Speech[]): number => textOf(parts).length * CHARACTER_PRICE * GST;

const ReplySchema = z.object({ audios: z.tuple([z.base64()]) });

/**
 * Turns checked words into an MP3 file. Only label-core can make a Speech, so nothing else can be spoken (SPEC R1 to R3).
 * Keep the sound private: SPEC section 9. https://docs.sarvam.ai/api-reference/text-to-speech/convert
 */
export async function speak(sarvam: Sarvam, parts: Speech[], isSlow = false): Promise<Uint8Array<ArrayBuffer>> {
  const [first] = parts;
  if (!first || !parts.every((part) => Speech.isReal(part))) throw new Error('Only a Speech from label-core can be spoken.');
  if (parts.some(({ language }) => language !== first.language)) throw new Error('One clip has one language.');
  const text = textOf(parts);
  if (text.length > LONGEST_TEXT) throw new Error(`One clip can have at most ${LONGEST_TEXT} characters.`);

  const price = text.length * CHARACTER_PRICE;
  return sarvam.step('speak', price, async () => {
    const body = JSON.stringify({
      model: 'bulbul:v4-flash',
      text,
      language_code: LOCALE[first.language],
      speaker: VOICES[first.language],
      enable_preprocessing: true,
      ...(isSlow && { pace: SLOW }),
      // No bitrate: this endpoint ignores it, and only the streaming ones take it.
      output_audio_codec: 'mp3',
    });
    const reply = await sarvam.request('/text-to-speech', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    const sound = atob(check(ReplySchema, reply, 'Bulbul').audios[0]);
    if (!MP3.test(sound)) throw new SarvamError('bad reply', null, 'The reply from Bulbul is not an MP3 file.');
    return { value: Uint8Array.from(sound, (letter) => letter.charCodeAt(0)), price };
  });
}
