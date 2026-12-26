import { checkRow, finishVisit, offeredLanguages, parseVisit, sentencesFor, tankFor, type RowStep, type Sentence, type TankStep } from 'label-core';
import { openReading } from './read.ts';

export type VisitReply = RowStep | { next: 'missing'; fields: string[] } | { next: 'start again' } | { next: 'result'; sentences: Sentence[]; colour: string | null; crop: string; pest: string } | ({ next: 'tank' } & TankStep);

/** The next step of a visit. Everything is worked out again from the sealed reading and what the person typed. */
export function answerVisit(body: unknown): VisitReply | null {
  const { sealed, visit: sent } = (body ?? {}) as { sealed?: unknown; visit?: unknown };
  const visit = parseVisit(sent);
  if (typeof sealed !== 'string' || !visit) return null;
  const from = openReading(sealed);
  if (!from) return { next: 'start again' };
  const { answers } = visit;
  if (!answers) return checkRow(from, visit);
  const step = finishVisit(from, { ...visit, answers });
  if (step.next !== 'done') return step;
  const english = offeredLanguages().find(({ language }) => language === 'en');
  const [row] = step.label.rows;
  if (!english || !row) throw new Error('The English text has no recorded review (SPEC R12).');
  if (visit.tank) return { next: 'tank', ...tankFor(step.label, visit.tank, english) };
  return { next: 'result', sentences: sentencesFor(step.label, english), colour: step.label.colour, crop: row.crop, pest: row.pest };
}
