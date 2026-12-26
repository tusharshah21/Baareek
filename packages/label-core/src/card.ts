import type { Tank } from './calculator.ts';
import { Speakable } from './gate.ts';
import { Speech, tankOf } from './speech.ts';
import { FIXED_TEXT, WORDING, type ReviewedLanguage } from './text.ts';
import { asksSomeone } from './visit.ts';
import { isName } from './voice.ts';

export type CardPoint = {
  topic: 'danger' | 'gear' | 'tank' | 'dose' | 'waiting';
  /** A confirmed value to show large. Null when there is none. */
  big: string | null;
  text: string;
  needsHelp: boolean;
};

/** The four key points of the one confirmed row, for the picture card (SPEC 7.1). Empty for anything that did not come from the gate. */
export function cardFor(label: Speakable, tank: Tank | undefined, language: ReviewedLanguage): CardPoint[] {
  const [row] = label.rows;
  if (!Speakable.isReal(label) || !row) return [];
  const wording = WORDING[language.language];
  const point = (topic: Exclude<CardPoint['topic'], 'tank'>, big: string | null = null): CardPoint => {
    const { text } = Speech.answer({ label, row: 0, topic, language });
    // Without a name that can be said there is no answer, so no number either.
    return { topic, big: text === FIXED_TEXT.cropNotConfirmed[language.language] ? null : big, text, needsHelp: asksSomeone(text, language) };
  };
  const result = tank && tankOf(label, 0, tank);
  const { dose, waiting } = row;
  const amount: CardPoint =
    result && result.amount !== null && isName(row.crop) && isName(row.pest)
      ? { topic: 'tank', big: `${String(result.amount)} ${wording.unit[result.unit]}`, text: Speech.tank({ label, row: 0, tank, language }).text, needsHelp: false }
      : point('dose', `${wording.range(dose)} ${wording.unit[dose.unit]} ${wording.per(dose.basis)}`);
  return [point('danger'), point('gear'), amount, point('waiting', waiting && wording.time(waiting))];
}
