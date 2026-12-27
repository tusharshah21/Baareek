import { cardFor, checkRow, finishVisit, offeredLanguages, parseVisit, picksFor, recallTopics, sentencesFor, tankFor, type RecallTopic, type CardPoint, type ReviewedLanguage, type RowStep, type Sentence, type Speakable, type TankStep, type Visit } from 'label-core';
import { openReading } from './read.ts';

type Unfinished = RowStep | { next: 'missing'; fields: string[] } | { next: 'start again' };
export type VisitReply = Unfinished | ({ /** What the person can say back (SPEC section 13). */ back: RecallTopic[]; /** Answers to tap for each question. Which one is right stays on the server. */ picks: Partial<Record<RecallTopic, string[]>>; card: CardPoint[] } & ({ next: 'result'; sentences: Sentence[]; colour: string | null; crop: string; pest: string } | ({ next: 'tank' } & TankStep)));

/** The language that the phone asks for, or English when it names none. Null for a language that nobody has reviewed (SPEC R12). */
export function languageOf(body: unknown): ReviewedLanguage | null {
  const { language = 'en' } = (body ?? {}) as { language?: unknown };
  return offeredLanguages().find((reviewed) => reviewed.language === language) ?? null;
}

/** The visit so far, worked out again from the sealed reading and what the person typed. Null for anything else. */
export function settle(body: unknown): Unfinished | { next: 'done'; label: Speakable; visit: Visit } | null {
  const { sealed, visit: sent } = (body ?? {}) as { sealed?: unknown; visit?: unknown };
  const visit = parseVisit(sent);
  if (typeof sealed !== 'string' || !visit) return null;
  const from = openReading(sealed);
  if (!from) return { next: 'start again' };
  const { answers } = visit;
  if (!answers) return checkRow(from, visit);
  const step = finishVisit(from, { ...visit, answers });
  return step.next === 'done' ? { ...step, visit } : step;
}

/** The next step of a visit. */
export function answerVisit(body: unknown): VisitReply | null {
  const language = languageOf(body);
  if (!language) return null;
  const step = settle(body);
  if (step?.next !== 'done') return step;
  const { label, visit } = step;
  const [row] = label.rows;
  if (!row) throw new Error('A finished visit has one row.');
  const back = recallTopics(label, visit.tank);
  const more = { back, picks: Object.fromEntries(back.map((topic) => [topic, picksFor(label, topic, visit.tank, language.language)?.all])), card: cardFor(label, visit.tank, language) };
  if (visit.tank) return { next: 'tank', ...more, ...tankFor(label, visit.tank, language) };
  return { next: 'result', sentences: sentencesFor(label, language), colour: label.colour, crop: row.crop, pest: row.pest, ...more };
}
