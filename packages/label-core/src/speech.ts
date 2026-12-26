import { calculateTank, isBackpack, type NoAmount, type Tank } from './calculator.ts';
import { Speakable, type ConfirmedRow } from './gate.ts';
import { numbersMatch } from './numbers.ts';
import { FIXED_TEXT, ReviewedLanguage, WORDING, type FixedText, type Language } from './text.ts';
import { spokenName } from './words.ts';

export const TOPICS = ['product', 'danger', 'gear', 'dose', 'water', 'waiting', 'reentry', 'storage'] as const;
export type Topic = (typeof TOPICS)[number];
/** Words from a model, with the lowest support score of any sentence (SPEC section 12). */
export type Draft = { text: string; support: number };

/** Starting value from SPEC section 12. Tune it on the test set. */
const LOWEST_SUPPORT = 0.9;
/** A model may word these topics. Every other topic is critical and always uses the template. */
const MODEL_TOPICS = new Set<Topic>(['storage']);

/** Why there is no amount, when the person can do something about it. */
const REASONS: Partial<Record<NoAmount, FixedText>> = { 'different water': 'differentWater', 'count tanks': 'countTanks' };

const COLOURS = ['red', 'yellow', 'blue', 'green'] as const;

function checkedLanguage(language: ReviewedLanguage): Language {
  if (!ReviewedLanguage.isReal(language)) throw new Error('This language has not been reviewed.');
  return language.language;
}

const endSentence = (text: string): string => (/[.!?।]$/.test(text) ? text : `${text}.`);

/** The fixed template for a topic. Null when the label does not say. */
function template(label: Speakable, row: ConfirmedRow | undefined, topic: Topic, language: Language): string | null {
  const wording = WORDING[language];
  switch (topic) {
    case 'product':
      return wording.product(label.brand);
    case 'danger': {
      const colour = COLOURS.find((one) => one === label.colour);
      const parts = [colour && wording.diamond(wording.colours[colour]), label.signalWord && wording.labelSays(endSentence(label.signalWord))];
      return parts.filter(Boolean).join(' ') || null;
    }
    case 'gear': {
      const minimum = FIXED_TEXT.gearMinimum[language];
      return label.gear.length === 0 ? minimum : `${minimum} ${wording.labelAlsoSays(endSentence(label.gear.join(', ')))}`;
    }
    case 'storage':
      return label.storage && wording.labelSays(endSentence(label.storage));
    default:
      return row ? rowTemplate(row, topic, language) : null;
  }
}

function rowTemplate(row: ConfirmedRow, topic: 'dose' | 'water' | 'waiting' | 'reentry', language: Language): string | null {
  const wording = WORDING[language];
  const { dose, water, waiting, reentry } = row;
  const sentences = {
    dose: () => wording.dose(`${wording.range(dose)} ${wording.unit[dose.unit]}`, wording.per(dose.basis)),
    water: () => water && wording.water(wording.range(water), water.basis ? wording.per(water.basis) : ''),
    waiting: () => waiting && wording.waiting(wording.time(waiting)),
    reentry: () => reentry && wording.reentry(wording.time(reentry)),
  };
  const sentence = sentences[topic]();
  return sentence && wording.forUse(spokenName('crop', row.crop, language), spokenName('pest', row.pest, language)) + sentence;
}

/**
 * The only thing that may be turned into sound. It is made from fixed text or from a label a person confirmed.
 * The constructor is private, so a plain string or an unconfirmed reading does not compile.
 */
export class Speech {
  readonly #isReal = true;
  readonly text: string;
  readonly language: Language;

  private constructor(text: string, language: Language) {
    this.text = text;
    this.language = language;
    Object.freeze(this);
  }

  static fixed(name: FixedText, reviewed: ReviewedLanguage): Speech {
    const language = checkedLanguage(reviewed);
    return new Speech(FIXED_TEXT[name][language], language);
  }

  /** The caution unless a person confirmed the label (R3). A model's words are used only if they pass every check (R4). */
  static answer(ask: { label: Speakable | null; row: number; topic: Topic; language: ReviewedLanguage; draft?: Draft }): Speech {
    const { label, topic, draft } = ask;
    if (!label || !Speakable.isReal(label)) return Speech.fixed('caution', ask.language);
    const language = checkedLanguage(ask.language);
    const row = label.rows[ask.row];
    // "Not on this label" would be wrong: something is printed there, and it is not a number of days.
    if (topic === 'waiting' && label.record.waitingWords[ask.row]) return Speech.fixed('waitingWords', ask.language);
    const text = template(label, row, topic, language);
    if (!text) return Speech.fixed('notOnLabel', ask.language);
    const isDraftSafe = draft && MODEL_TOPICS.has(topic) && draft.text.trim() !== '' && draft.support >= LOWEST_SUPPORT && numbersMatch(draft.text, [text], language);
    return new Speech(isDraftSafe ? draft.text : text, language);
  }

  /** The calculator result for a confirmed row, or the question that must be answered first. */
  static tank(ask: { label: Speakable | null; row: number; tank: Tank; language: ReviewedLanguage }): Speech {
    const { label, tank } = ask;
    if (!label || !Speakable.isReal(label)) return Speech.fixed('caution', ask.language);
    const language = checkedLanguage(ask.language);
    if (!isBackpack(tank.litres)) return Speech.fixed('backpackOnly', ask.language);
    const row = label.rows[ask.row];
    const result = calculateTank(row?.dose ?? null, row?.water ?? null, tank);
    const wording = WORDING[language];
    if ('ask' in result) return new Speech(wording.askTanks(tank.litres, result.ask), language);
    if (result.amount === null) return Speech.fixed(REASONS[result.why] ?? 'noAmount', ask.language);
    const sentence = wording.tank(`${result.amount} ${wording.unit[result.unit]}`, tank.litres);
    return new Speech(result.isLowerOfRange ? `${sentence} ${wording.lowerNumber}` : sentence, language);
  }

  /** False for a copy or a cast. Check it again before making audio. */
  static isReal(speech: unknown): boolean {
    return typeof speech === 'object' && speech !== null && #isReal in speech;
  }
}
