import type { FinishedVisit } from 'label-core';
import type { Sarvam } from 'sarvam';
import { readPhoto, type Read } from './read.ts';
import { pretend } from './sarvam.ts';
import { answerVisit, type VisitReply } from './visit.ts';

/*
 * THE REAL CHECKED LABEL GOES HERE (task 7.4).
 * A person makes it: they read a real pack in the app, check every value and press "Save this checked label as a file".
 * No program may type its values. Then openSample opens that file with openFile from save.ts, with isMadeUp: false.
 * First: it must refuse a file with isMadeUp, and when hasOtherRows is true it must not answer about a crop or pest that the file does not name.
 * The file cannot hold their names, because only the AI read them.
 */

const matches = { choice: 'matches' } as const;
/** What a person would answer about the made-up label in public/made-up-table.svg and made-up-front.svg. */
const VISIT: FinishedVisit = {
  row: 0,
  strengths: [matches],
  typings: [{ dose: '200-300 g', basis: 'per hectare', water: '500 L', waiting: '14 days' }],
  isSecondTry: false,
  answers: { formulation: matches, signalWord: matches, colour: matches, brand: matches, storage: matches, crop: matches, pest: matches, reentry: { choice: 'cannot read' }, isGearListComplete: true },
};
/** The mocks do not look at the photo. */
const NO_PHOTO = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0]);

export type Sample = { isMadeUp: boolean; label: Read; visit: FinishedVisit; result: Extract<VisitReply, { next: 'result' }> };

/** A label that is already filled in, for someone who has no pack. It goes through the same gate as every other label. */
export async function openSample(body: unknown): Promise<{ sample: Sample | null; sarvam: Sarvam }> {
  const sarvam = pretend('table');
  const table = await readPhoto({ sarvam, bytes: NO_PHOTO, side: 'table', isMadeUp: true });
  if ('problem' in table) return { sample: null, sarvam };
  const second = pretend('front');
  const label = await readPhoto({ sarvam: second, bytes: NO_PHOTO, side: 'front', before: table.sealed, isMadeUp: true });
  sarvam.calls.push(...second.calls);
  if ('problem' in label) return { sample: null, sarvam };
  const { language } = (body ?? {}) as { language?: unknown };
  const result = answerVisit({ sealed: label.sealed, visit: VISIT, language });
  return { sample: result?.next === 'result' ? { isMadeUp: true, label, visit: VISIT, result } : null, sarvam };
}
