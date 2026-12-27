import { checkTable, isTechnical, shownName, withFront, wordsFrom, type CheckedReading } from 'label-core';
import { checkPhoto, photoFrom, readLabel, SarvamError, type LabelReading, type Sarvam, type SarvamFailure } from 'sarvam';
import { isLive, type Side } from './sarvam.ts';
import { open, seal } from './seal.ts';

export type { Side };
/** What the phone may see before anyone has typed the row: no dose, water, waiting or re-entry value. */
export type Read = {
  sealed: string;
  /** Only for a saved label: the pack prints more crops or pests than this. */
  hasOtherRows?: boolean;
  rows: { crop: string | null; pest: string | null; isBlocked: boolean }[];
  pack: {
    brand: string | null;
    /** `mustType`: the AI read a technical amount, so it is not shown (SPEC 10.2). */
    strengths: { name: string | null; text: string | null; mustType: boolean }[];
    formulation: string | null;
    signalWord: string | null;
    colour: string | null;
    gear: string[];
    storage: string | null;
  };
};
type Stored = CheckedReading & Pick<LabelReading, 'boxes'> & { /** Read by the mocks, and not from a photo. */ isMadeUp: boolean; hasOtherRows?: boolean };

const PROBLEMS: Record<SarvamFailure, string> = {
  'no credits': 'no credits',
  'over budget': 'daily limit',
  busy: 'busy',
  refused: 'no answer',
  'no answer': 'no answer',
  'bad reply': 'no answer',
  'job failed': 'partly read',
};

/** Null for anything else that was sealed here, such as a storage draft. */
export function openReading(sealed: string): Stored | null {
  const value = open(sealed) as Partial<Stored> | null;
  return value?.reading && value.checks ? (value as Stored) : null;
}

type Ask = { sarvam: Sarvam; bytes: Uint8Array<ArrayBuffer>; side: Side; before?: string; isMadeUp?: boolean };
/** Checks that the photo is clear, reads it, and seals the reading. Nobody has confirmed any of it yet. */
export async function readPhoto({ sarvam, bytes, side, before, isMadeUp = !isLive() }: Ask): Promise<Read | { problem: string }> {
  const table = side === 'front' ? openReading(before ?? '') : null;
  if (side === 'front' && !table) return { problem: 'start again' };
  try {
    const photo = photoFrom(bytes);
    const seen = await checkPhoto(sarvam, photo);
    if (seen.problem !== 'none') return { problem: seen.problem };
    if (!seen.isReadable) return { problem: 'unclear' };
    if (seen.side === 'other') return { problem: 'wrong side' };
    const read = await readLabel(sarvam, photo, 'en');
    if (side === 'table' && read.reading.uses.length === 0) return { problem: seen.side === 'front_label' ? 'wrong side' : 'no rows' };
    return answer({ ...(table ? withFront(table, read) : read), boxes: (table ?? read).boxes }, isMadeUp || table?.isMadeUp === true);
  } catch (error) {
    if (!(error instanceof SarvamError)) throw error;
    // Never the photo, the reading or the key.
    console.error(`Sarvam: ${error.code}, ${String(error.status)}`);
    return { problem: sarvam.calls.length === 0 && error.code === 'refused' ? 'not a photo' : PROBLEMS[error.code] };
  }
}

export function answer({ reading, headings, boxes }: LabelReading, isMadeUp: boolean, hasOtherRows = false): Read {
  const { rows: checks } = checkTable({ rows: reading.uses, headings, boxes, ingredients: reading.active_ingredients }, [], wordsFrom());
  const stored: Stored = { reading, headings, boxes, checks, isMadeUp, hasOtherRows };
  return {
    sealed: seal(stored),
    hasOtherRows,
    rows: reading.uses.map(({ crop, pest }, index) => ({ crop, pest, isBlocked: checks[index]?.blocked !== null })),
    pack: {
      brand: reading.brand_name,
      strengths: reading.active_ingredients.map((item) => ({ name: shownName(item.name), text: isTechnical(item) ? null : item.strength_text, mustType: isTechnical(item) })),
      formulation: reading.formulation,
      signalWord: reading.signal_word,
      colour: reading.triangle_colour,
      gear: reading.protective_gear,
      storage: reading.storage_disposal,
    },
  };
}
