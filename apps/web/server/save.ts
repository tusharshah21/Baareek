import { checkTable, finishVisit, parseReading, parseVisit, shownName, wordsFrom, type FinishedVisit, type Reading, type Speakable } from 'label-core';
import { isOtherSite } from './request.ts';
import { openReading } from './read.ts';
import { settle } from './visit.ts';

export type LabelFile = { savedOn: string; isMadeUp: boolean; /** The label prints more crops or pests. Nobody confirmed them, so they are not in the file. */ hasOtherRows: boolean; reading: Reading; visit: FinishedVisit };

const isLocal = (host: string): boolean => /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host);
/** Never on a public host. The page hides the button there too. */
export function isThisComputer(request: Request): boolean {
  const origin = request.headers.get('origin');
  return !process.env.VERCEL && !isOtherSite(request) && isLocal(request.headers.get('host') ?? '') && (origin === null || isLocal(origin.replace(/^https?:\/\//, '')));
}

const fixed = (text: string | null) => (text === null ? ({ choice: 'cannot read' } as const) : ({ choice: 'fixed', text } as const));

/** What a person typed and confirmed, and nothing else: no photo, no other crop, and no value that only the AI read. Null before the visit is finished. */
export function labelFile(body: unknown): LabelFile | null {
  const step = settle(body);
  if (step?.next !== 'done') return null;
  const { label, visit } = step;
  const [row, typed] = [label.rows[0], visit.typings.at(-1)];
  if (!row || !typed || !visit.answers) return null;
  const { reentry: answer } = visit.answers;
  const words = answer.choice === 'cannot read' ? null : answer.choice === 'fixed' ? answer.text : (label.record.words[0]?.reentry ?? null);
  const reentry = row.reentry ? `${[...new Set([row.reentry.min, row.reentry.max])].join('-')} ${row.reentry.unit}` : words;
  const reading = parseReading({
    brand_name: label.brand,
    active_ingredients: label.ingredients.map(({ name, strength }) => ({ name: shownName(name), strength_text: strength })),
    formulation: label.formulation,
    signal_word: label.signalWord,
    triangle_colour: label.colour,
    protective_gear: label.gear,
    storage_disposal: label.storage,
    uses: [{ crop: row.crop, pest: row.pest, formulation_dose_text: typed.dose, area_basis: typed.basis, water_text: typed.water, waiting_period_text: typed.waiting, reentry_period_text: reentry }],
  });
  if (!reading) return null;
  const { formulation, signal_word: signalWord, triangle_colour: colour, brand_name: brand, storage_disposal: storage } = reading;
  const answers = { formulation: fixed(formulation), signalWord: fixed(signalWord), colour: fixed(colour), brand: fixed(brand), storage: fixed(storage), crop: fixed(row.crop), pest: fixed(row.pest), reentry: fixed(reentry), isGearListComplete: visit.answers.isGearListComplete };
  const from = openReading((body as { sealed: string }).sealed);
  const file = { savedOn: new Date().toISOString().slice(0, 10), isMadeUp: from?.isMadeUp !== false, hasOtherRows: label.crops.length > 1 || from?.hasOtherRows === true, reading, visit: { row: 0, strengths: label.ingredients.map(({ strength }) => fixed(strength)), typings: [typed, typed], isSecondTry: false, answers } };
  return openFile(file) ? file : null;
}

/** A saved label goes through the same gate as every other one. Null when its parts do not agree. */
export function openFile(input: unknown): Speakable | null {
  const file = (input ?? {}) as { reading?: unknown; visit?: unknown };
  const [reading, visit] = [parseReading(file.reading), parseVisit(file.visit)];
  if (!reading || !visit?.answers) return null;
  const headings = { ai: null, formulation: null, water: null, waiting: null, reentry: null };
  const { rows: checks } = checkTable({ rows: reading.uses, headings, ingredients: reading.active_ingredients }, [], wordsFrom());
  const [row, typed] = [reading.uses[visit.row], visit.typings.at(-1)];
  // Someone changed one of the two by hand.
  if (!row || !typed || row.formulation_dose_text !== typed.dose || row.area_basis !== typed.basis || row.water_text !== typed.water || row.waiting_period_text !== typed.waiting) return null;
  const step = finishVisit({ reading, headings, checks }, { ...visit, answers: visit.answers });
  return step.next === 'done' ? step.label : null;
}
