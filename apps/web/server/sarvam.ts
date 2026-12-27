import type { Speech } from 'label-core';
import { EXTRACT_REPLY, MOCK_JOB, mockSarvam, PRISM_REPLY, Sarvam } from 'sarvam';
import { Limits } from './limits.ts';
import { key } from './seal.ts';

export type Side = 'table' | 'front';

/** Real calls cost money, so they need a setting that the project owner turns on. */
export const isLive = (): boolean => process.env.SARVAM_LIVE === 'yes';
/** Rupees with GST. One photo costs about 1.25, and 2.73 at the very most. */
export const MOST_FOR_ONE_PHOTO = 3;
/** 2,500 characters, the longest text that Bulbul takes. */
const MOST_FOR_ONE_SOUND = 6;

const number = (name: string, usual: number): number => {
  const set = process.env[name]?.trim();
  const value = set ? Number(set) : usual;
  // 0 stops the spending.
  return value >= 0 ? value : usual;
};
export const RUPEES_PER_DAY = number('RUPEES_PER_DAY', 50);
export const limits = new Limits({ photosPerHour: number('PHOTOS_PER_HOUR', 20), soundsPerHour: number('SOUNDS_PER_HOUR', 60), questionsPerHour: number('QUESTIONS_PER_HOUR', 60), rupeesPerDay: RUPEES_PER_DAY });

/** The front of the made-up pack. public/made-up-front.svg shows the same. */
const FRONT = { ...EXTRACT_REPLY, result: { ...EXTRACT_REPLY.result, uses: [], signal_word: 'DANGER', triangle_colour: 'blue', protective_gear: [], storage_disposal: null } };

export function connect(side: Side): Sarvam {
  if (!isLive()) return pretend(side);
  // Before anything is paid for.
  key();
  return new Sarvam({ key: process.env.SARVAM_API_KEY ?? '', limit: MOST_FOR_ONE_PHOTO });
}

/** Reads the made-up label, whatever the photo shows. Calls nothing, and costs nothing. */
export function pretend(side: Side): Sarvam {
  const { fetch } = mockSarvam(side === 'front' ? { [`${MOCK_JOB}/results`]: FRONT } : {});
  return new Sarvam({ key: 'practice', limit: MOST_FOR_ONE_PHOTO, fetch, wait: () => Promise.resolve() });
}

/** Rupees with GST, for the longest clip and every check at its highest price. */
export const MOST_FOR_ONE_QUESTION = 4;
/** In practice nobody listens to the clip. The question is always "How much should I use?", unless `replies` has another one. */
export function connectQuestion(replies: Record<string, unknown> = {}): Sarvam {
  if (isLive()) return new Sarvam({ key: process.env.SARVAM_API_KEY ?? '', limit: MOST_FOR_ONE_QUESTION });
  const { fetch } = mockSarvam({ '/v2/systemone': PRISM_REPLY, ...replies });
  return new Sarvam({ key: 'practice', limit: MOST_FOR_ONE_QUESTION, fetch });
}

/**
 * One frame of MP3: 24 ms of a quiet tone, 192 bytes, 64 kbit/s, 24 kHz, one channel. Written by hand, not recorded.
 * The header, then the side information, then one frequency line (16, about 340 Hz). The rest is empty.
 */
const FRAME = Buffer.alloc(192);
FRAME.write('fff384c0000058271000084200ff40', 'hex');
/** About as long as the words would take. Nobody can mistake it for a voice. The same format as the real one, so practice tries it on each phone. */
const tone = (letters: number): string => Buffer.concat(Array.from({ length: Math.ceil(letters / 15 / 0.024) }, () => FRAME)).toString('base64');

export function connectSound(speech: Speech[]): Sarvam {
  const letters = speech.reduce((sum, { text }) => sum + text.length, 0);
  if (isLive()) return new Sarvam({ key: process.env.SARVAM_API_KEY ?? '', limit: MOST_FOR_ONE_SOUND });
  const { fetch } = mockSarvam({ '/text-to-speech': { audios: [tone(letters)] } });
  return new Sarvam({ key: 'practice', limit: MOST_FOR_ONE_SOUND, fetch });
}
