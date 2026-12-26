import { checkRow, finishVisit, offeredLanguages, parseVisit, sentencesFor, tankFor, type ReviewedLanguage, type RowStep, type Sentence, type Speakable, type TankStep, type Visit } from 'label-core';
import { openReading } from './read.ts';

type Unfinished = RowStep | { next: 'missing'; fields: string[] } | { next: 'start again' };
export type VisitReply = Unfinished | { next: 'result'; sentences: Sentence[]; colour: string | null; crop: string; pest: string } | ({ next: 'tank' } & TankStep);

export function reviewedEnglish(): ReviewedLanguage {
  const english = offeredLanguages().find(({ language }) => language === 'en');
  if (!english) throw new Error('The English text has no recorded review (SPEC R12).');
  return english;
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
  const step = settle(body);
  if (step?.next !== 'done') return step;
  const { label, visit } = step;
  const english = reviewedEnglish();
  const [row] = label.rows;
  if (!row) throw new Error('A finished visit has one row.');
  if (visit.tank) return { next: 'tank', ...tankFor(label, visit.tank, english) };
  return { next: 'result', sentences: sentencesFor(label, english), colour: label.colour, crop: row.crop, pest: row.pest };
}
