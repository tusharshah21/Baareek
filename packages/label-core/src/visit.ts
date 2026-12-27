import { z } from 'zod';
import { BlindRow, type BlindField } from './blind.ts';
import type { Tank } from './calculator.ts';
import { checkTyped, recheckStrength, Speakable, type CheckedReading, type Confirmation, type StrengthAnswer } from './gate.ts';
import { notRead, type NotRead } from './rows.ts';
import { Speech, tankOf, TOPICS, type Topic } from './speech.ts';
import { isTechnical, isTechnicalAmount } from './strength.ts';
import { FIXED_TEXT, type FixedText, type ReviewedLanguage } from './text.ts';
import { namesOtherBasis, parseBasis, parseTime, type DoseUnit } from './values.ts';

/** Everything a phone sends is untrusted. Longer texts and lists than any label has are refused. */
const text = z.string().max(200);
const AnswerSchema = z.discriminatedUnion('choice', [
  z.object({ choice: z.literal('matches') }),
  z.object({ choice: z.literal('fixed'), text }),
  z.object({ choice: z.literal('cannot read') }),
]);
const VisitSchema = z.object({
  row: z.int().nonnegative(),
  /** One for each active ingredient, in the order read. */
  strengths: z.array(z.union([AnswerSchema, z.object({ choice: z.literal('not active') })])).max(20),
  /** Every time the person typed the row, oldest first. */
  typings: z.array(z.object({ dose: text, basis: text, water: text, waiting: text })).max(20),
  /** True after the strength and the dose did not fit each other once. */
  isSecondTry: z.boolean(),
  /** `perAcre` is the person's own number of tanks, or the one they said yes to. Null when they have not been asked. */
  tank: z.object({ litres: z.number(), perAcre: z.number().nullable() }).exactOptional(),
  answers: z
    .object({
      formulation: AnswerSchema,
      signalWord: AnswerSchema,
      colour: AnswerSchema,
      brand: AnswerSchema,
      storage: AnswerSchema,
      crop: AnswerSchema,
      pest: AnswerSchema,
      reentry: AnswerSchema,
      isGearListComplete: z.union([z.boolean(), z.literal('left out')]),
    })
    .exactOptional(),
});
/** One crop row, as far as the person has come. */
export type Visit = z.infer<typeof VisitSchema>;
export type FinishedVisit = Visit & { answers: NonNullable<Visit['answers']> };

/** Null if the shape is wrong. Never repaired. */
export const parseVisit = (input: unknown): Visit | null => VisitSchema.safeParse(input).data ?? null;

export type RowStep =
  /** `notRead`: the cells the AI could not read. The person is told, so it does not look like their mistake (SPEC 10.2). */
  | { next: 'type again'; fields: BlindField[]; notRead?: NotRead[] }
  | { next: 'strength again'; why: 'wrong place' | 'does not fit' }
  /** Nobody can confirm this row. The person gets the caution. */
  | { next: 'blocked' }
  /** `mustType` has the names that the person types without seeing the reading. */
  | { next: 'confirm'; mustType: ('crop' | 'pest' | 'reentry')[]; reentry: string | null };

function areStrengthsUsable({ reading }: CheckedReading, strengths: StrengthAnswer[]): boolean {
  const ingredients = reading.active_ingredients;
  const isUsable = (answer: StrengthAnswer, index: number): boolean => {
    if (answer.choice === 'matches') return !ingredients.slice(index, index + 1).some(isTechnical);
    if (answer.choice !== 'fixed') return true;
    return answer.text.trim() !== '' && !isTechnical({ name: null, strength_text: answer.text }) && !isTechnicalAmount(answer.text, ingredients);
  };
  return strengths.length === ingredients.length && strengths.some(({ choice }) => choice !== 'not active') && strengths.every(isUsable);
}

/** After this many typings that never agree, the person gets the caution and a call, not the same question for ever. */
const MOST_TRIES = 4;

type Confirm = Extract<RowStep, { next: 'confirm' }>;
function settleRow(from: CheckedReading, { row: index, strengths, typings, isSecondTry }: Visit): { step: Exclude<RowStep, Confirm>; blind: null } | { step: Confirm; blind: BlindRow } {
  const stop = (step: Exclude<RowStep, Confirm>) => ({ step, blind: null });
  const row = from.reading.uses[index];
  if (!row || from.checks[index]?.blocked !== null) return stop({ next: 'blocked' });
  if (!areStrengthsUsable(from, strengths)) return stop({ next: 'strength again', why: 'wrong place' });
  const isForOther = typings.slice(-1).some(({ water, basis }) => namesOtherBasis(water) || (parseBasis(basis) === null && namesOtherBasis(`1 ${basis}`)));
  if (isForOther) return stop({ next: 'blocked' });

  const rejected = recheckStrength(from, strengths).checks[index]?.rejected !== false;
  const { row: blind, again } = BlindRow.compare(typings, { row, headings: from.headings, rejected });
  if (!blind && typings.length >= MOST_TRIES) return stop({ next: 'blocked' });
  if (!blind) {
    const blank = notRead(row).filter((field) => again.includes(field));
    return stop({ next: 'type again', fields: again, ...(blank.length > 0 && { notRead: blank }) });
  }
  const { status, needsPerson } = checkTyped(from, index, blind, strengths);
  if (status === 'failed' && !isSecondTry) return stop({ next: 'strength again', why: 'does not fit' });
  if (needsPerson || (isSecondTry && status !== 'passed')) return stop({ next: 'blocked' });

  const names = rejected || notRead(row).length > 0 ? (['crop', 'pest'] as const) : [];
  const printed = row.reentry_period_text;
  const unit = parseTime(printed, null).why === 'unit missing' && from.headings.reentry ? ` ${from.headings.reentry}` : '';
  return { step: { next: 'confirm', mustType: [...names, ...(rejected ? (['reentry'] as const) : [])], reentry: rejected || printed === null ? null : printed + unit }, blind };
}

/** What happens after the person typed the row, or a part of it again (SPEC 10.2). It never says what the AI read. */
export const checkRow = (from: CheckedReading, visit: Visit): RowStep => settleRow(from, visit).step;

/** The whole visit again from what the person typed, through the real gate. Nothing the phone decided is trusted. */
export function finishVisit(from: CheckedReading, visit: FinishedVisit): Exclude<RowStep, Confirm> | { next: 'missing'; fields: string[] } | { next: 'done'; label: Speakable } {
  const { step, blind } = settleRow(from, visit);
  if (!blind) return step;
  const { crop, pest, reentry, ...pack } = visit.answers;
  const confirmation: Confirmation = { ...pack, strengths: visit.strengths, rows: [{ index: visit.row, crop, pest, reentry, blind }] };
  const { speakable, missing } = Speakable.forVisit(from, confirmation);
  return speakable ? { next: 'done', label: speakable } : { next: 'missing', fields: missing };
}

/** Sentences that tell the person to ask someone. The screen shows a call button beside them. */
const ASKS_SOMEONE: FixedText[] = ['noDanger', 'gearNotFound', 'noStorage', 'storageNotRead', 'noWater', 'waterWords', 'noWaiting', 'waitingWords', 'noReentry', 'reentryWords', 'cropNotFound', 'cropNotConfirmed'];

export const asksSomeone = (words: string, { language }: ReviewedLanguage): boolean => ASKS_SOMEONE.some((name) => words.includes(FIXED_TEXT[name][language]));

export type Sentence = { topic: Topic; text: string; needsHelp: boolean };
/** Every topic for the one confirmed row, in the order it is shown. */
export function sentencesFor(label: Speakable, language: ReviewedLanguage): Sentence[] {
  return TOPICS.map((topic) => {
    const { text: words } = Speech.answer({ label, row: 0, topic, language });
    return { topic, text: words, needsHelp: asksSomeone(words, language) };
  });
}

/** The parts of the summary that is played first: 20 seconds or less when the label has all of them (SPEC 7.1). It may be longer when something was not found. Safety text is never cut. */
const SUMMARY: Topic[] = ['danger', 'gear', 'waiting'];
/** What may be turned into sound for the one confirmed row: the summary, or one topic. */
export function spokenFor(label: Speakable, what: Topic | 'summary', language: ReviewedLanguage): Speech[] {
  const say = (topic: Topic) => Speech.answer({ label, row: 0, topic, language });
  return what === 'summary' ? [...SUMMARY.map(say), Speech.fixed('aiVoice', language)] : [say(what)];
}

export type TankStep = {
  /** `ask`: a yes or no question about `tanks`. `count`: the person gives the number of tanks. */
  kind: 'ask' | 'count' | 'amount' | 'no amount';
  text: string;
  tanks: number | null;
  /** How the amount was worked out. `byArea` is null when it was not checked by area (SPEC section 11). */
  working: { byArea: number | null; byWater: number; unit: DoseUnit } | null;
};
/** The amount for one tank of the confirmed row, the question to answer first, or why there is no amount. */
export function tankFor(label: Speakable, tank: Tank, language: ReviewedLanguage): TankStep {
  const { text: words } = Speech.tank({ label, row: 0, tank, language });
  const result = tankOf(label, 0, tank);
  if ('ask' in result) return { kind: 'ask', text: words, tanks: result.ask, working: null };
  const step = { text: words, tanks: tank.perAcre };
  if (result.amount === null) return { ...step, kind: result.why === 'count tanks' ? 'count' : 'no amount', working: null };
  return { ...step, kind: 'amount', working: { byArea: result.byArea, byWater: result.byWater, unit: result.unit } };
}
