import type { Speech } from 'label-core';
import { EXTRACT_REPLY, MOCK_JOB, mockSarvam, PRISM_REPLY, Sarvam } from 'sarvam';
import { Limits } from './limits.ts';
import type { Side } from './read.ts';
import { key } from './seal.ts';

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

/** A quiet tone, about as long as the words would take. Nobody can mistake it for a voice. */
function tone(letters: number): string {
  const rate = 8000;
  const samples = Math.ceil((letters / 15) * rate);
  const head = Buffer.alloc(44);
  head.write('RIFF', 0, 'latin1');
  head.writeUInt32LE(36 + samples, 4);
  head.write('WAVEfmt ', 8, 'latin1');
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate, 28);
  head.writeUInt16LE(1, 32);
  head.writeUInt16LE(8, 34);
  head.write('data', 36, 'latin1');
  head.writeUInt32LE(samples, 40);
  const wave = Buffer.from(Uint8Array.from({ length: samples }, (_, at) => 128 + Math.round(12 * Math.sin((at * 2 * Math.PI * 330) / rate))));
  return Buffer.concat([head, wave]).toString('base64');
}

export function connectSound(speech: Speech[]): Sarvam {
  const letters = speech.reduce((sum, { text }) => sum + text.length, 0);
  if (isLive()) return new Sarvam({ key: process.env.SARVAM_API_KEY ?? '', limit: MOST_FOR_ONE_SOUND });
  const { fetch } = mockSarvam({ '/text-to-speech': { audios: [tone(letters)] } });
  return new Sarvam({ key: 'practice', limit: MOST_FOR_ONE_SOUND, fetch });
}
