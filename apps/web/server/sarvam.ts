import { EXTRACT_REPLY, MOCK_JOB, mockSarvam, Sarvam } from 'sarvam';
import { Limits } from './limits.ts';
import type { Side } from './read.ts';
import { key } from './seal.ts';

/** Real calls cost money, so they need a setting that the project owner turns on. */
export const isLive = (): boolean => process.env.SARVAM_LIVE === 'yes';
/** Rupees with GST. One photo costs about 1.25, and 2.73 at the very most. */
export const MOST_FOR_ONE_PHOTO = 3;

const number = (name: string, usual: number): number => {
  const value = Number(process.env[name]);
  return value > 0 ? value : usual;
};
export const limits = new Limits({ photosPerHour: number('PHOTOS_PER_HOUR', 20), rupeesPerDay: number('RUPEES_PER_DAY', 50) });

/** The front of the made-up pack. public/made-up-front.svg shows the same. */
const FRONT = { ...EXTRACT_REPLY, result: { ...EXTRACT_REPLY.result, uses: [], signal_word: 'DANGER', triangle_colour: 'blue', protective_gear: [], storage_disposal: null } };

export function connect(side: Side): Sarvam {
  if (isLive()) {
    // Before anything is paid for.
    key();
    return new Sarvam({ key: process.env.SARVAM_API_KEY ?? '', limit: MOST_FOR_ONE_PHOTO });
  }
  const { fetch } = mockSarvam(side === 'front' ? { [`${MOCK_JOB}/results`]: FRONT } : {});
  return new Sarvam({ key: 'practice', limit: MOST_FOR_ONE_PHOTO, fetch, wait: () => Promise.resolve() });
}
