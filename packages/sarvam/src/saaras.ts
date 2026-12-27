import type { Language } from 'label-core';
import { z } from 'zod';
import { SarvamError, type Sarvam } from './client.ts';
import { check, LOCALE } from './reply.ts';

/** Rupees for the longest clip, 30 seconds at 0.49 a minute, before GST: https://docs.sarvam.ai/api/getting-started/pricing */
const CLIP_PRICE = 0.49 / 2;
const MOST_BYTES = 2_000_000;
const MOST_TERMS = 50;
const LONGEST_TERM = 64;

export type Clip = { bytes: Uint8Array<ArrayBuffer>; type: string };
/** Android records WebM and iPhones record MP4. Saaras takes both, and Ogg and WAV. */
const KINDS: { type: string; at: number; start: number[] }[] = [
  { type: 'audio/webm', at: 0, start: [0x1a, 0x45, 0xdf, 0xa3] },
  { type: 'audio/ogg', at: 0, start: [0x4f, 0x67, 0x67, 0x53] },
  { type: 'audio/mp4', at: 4, start: [0x66, 0x74, 0x79, 0x70] },
  { type: 'audio/wav', at: 0, start: [0x52, 0x49, 0x46, 0x46] },
];

export function clipFrom(bytes: Uint8Array<ArrayBuffer>): Clip {
  const kind = KINDS.find(({ at, start }) => start.every((byte, index) => bytes[at + index] === byte));
  if (!kind) throw new SarvamError('refused', null, 'This file is not a recording that Saaras can read.');
  if (bytes.length > MOST_BYTES) throw new SarvamError('refused', null, 'The recording is too long.');
  return { bytes, type: kind.type };
}

const ReplySchema = z.object({ transcript: z.string() });
type How = { mode?: 'transcribe' | 'verbatim'; /** Words that are likely, such as the crop. They help, and prove nothing. */ keyterms?: string[] };

/** The words in a clip of up to 30 seconds, in the script of the language. Null when any language may be spoken. Nothing keeps the clip. https://docs.sarvam.ai/api-reference/speech-to-text/transcribe */
export function hear(sarvam: Sarvam, { bytes, type }: Clip, language: Language | null, { mode = 'transcribe', keyterms = [] }: How = {}): Promise<string> {
  return sarvam.step('hear', CLIP_PRICE, async () => {
    const form = new FormData();
    form.set('file', new Blob([bytes], { type }), `clip.${type.replace('audio/', '')}`);
    form.set('model', 'saaras:v4');
    form.set('mode', mode);
    form.set('language_code', language ? LOCALE[language] : 'unknown');
    const terms = keyterms.filter((term) => term.trim() !== '' && term.length <= LONGEST_TERM).slice(0, MOST_TERMS);
    if (terms.length > 0) form.set('keyterms', JSON.stringify(terms));
    const reply = await sarvam.request('/speech-to-text', { method: 'POST', body: form });
    // The length of the clip is not known here, so it counts as 30 seconds.
    return { value: check(ReplySchema, reply, 'Saaras').transcript.trim(), price: CLIP_PRICE };
  });
}
