import type { FinishedVisit } from 'label-core';
import type { Sarvam } from 'sarvam';
import { answer, readPhoto, type Read } from './read.ts';
import { pretend } from './sarvam.ts';
import { openFile, type LabelFile } from './save.ts';
import { answerVisit, type VisitReply } from './visit.ts';

/*
 * THE REAL CHECKED LABEL GOES HERE (task 7.4).
 * A person makes it: they read a real pack in the app, check every value and press "Save this checked label as a file".
 * No program may type its values. Put that file here as SAVED. Set HAS_SAVED in app/state.ts to true, and the button on the start screen says "See a checked label".
 */
const SAVED: unknown = null;

/** Null for a made-up label, and for a file whose parts do not agree. */
function openSaved(file: unknown, body: unknown): Sample | null {
  if (!openFile(file)) return null;
  const { isMadeUp, hasOtherRows, reading, visit } = file as Omit<LabelFile, 'isMadeUp' | 'hasOtherRows'> & { isMadeUp?: unknown; hasOtherRows?: unknown };
  if (isMadeUp !== false) return null;
  const label = answer({ reading, headings: { ai: null, formulation: null, water: null, waiting: null, reentry: null }, boxes: [] }, false, hasOtherRows !== false);
  const { language } = (body ?? {}) as { language?: unknown };
  const result = answerVisit({ sealed: label.sealed, visit, language });
  return result?.next === 'result' ? { isMadeUp: false, label, visit, result } : null;
}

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

/** The start button names what will open, so a file that would be refused does not count. */
export const hasSaved = (saved: unknown = SAVED): boolean => openSaved(saved, { language: 'en' }) !== null;

/** A label that is already filled in, for someone who has no pack. It goes through the same gate as every other label. */
export async function openSample(body: unknown, saved: unknown = SAVED): Promise<{ sample: Sample | null; sarvam: Sarvam }> {
  const sarvam = pretend('table');
  const real = openSaved(saved, body);
  if (real) return { sample: real, sarvam };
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
