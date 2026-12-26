import { calculateTank, isBackpack, type NoAmount, type Tank, type TankResult } from './calculator.ts';
import { Speakable, type ConfirmedRow } from './gate.ts';
import { mayHideNumber, numbersMatch, plainWord } from './numbers.ts';
import { FIXED_TEXT, ReviewedLanguage, WORDING, type FixedText, type Language } from './text.ts';
import { UNITS } from './values.ts';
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

/** "5 ml", in any script. */
const hasAmount = (text: string): boolean => Array.from(text.toLowerCase().matchAll(/(?<=\p{N}\s*)[\p{L}\p{M}]+/gu)).some(([word]) => UNITS.has(word));
/** First aid, a dose or mixing. A person can confirm that these words are printed, and they are still not for this voice (SPEC R6, R9, R11). The photo shows them. */
const NOT_FOR_VOICE = /\b(?:swallow|ingest|inhal|vomit|poisoned|poisoning|symptom|first aid|antidote|atropine|inject|salt water|doctor|physician|medical|treatment|mix|dose|dosage|apply|ignore)/i;
/** Words that could take gear away: "mask not needed in winter". */
const LESS_GEAR = /\b(?:not|no|never|unless|optional|without|only|except)\b/i;
const SIGNAL_WORDS = /^(?:(?:danger|poison|warning|caution)[\s!.,/-]*)+$/i;
const isForVoice = (text: string): boolean => !NOT_FOR_VOICE.test(text) && !hasAmount(text);
export const gearToSay = ({ gear }: Pick<Speakable, 'gear'>): string[] => gear.filter((item) => isForVoice(item) && !LESS_GEAR.test(item));
export const storageToSay = ({ storage }: Pick<Speakable, 'storage'>): string | null => (storage && isForVoice(storage) ? storage : null);
/** A number in a brand name can be heard as a dose, so it is not spoken (SPEC R4). */
const isNameForVoice = (brand: string): boolean => !/\p{N}/u.test(brand) && !Array.from(brand.toLowerCase().matchAll(/[\p{L}\p{M}]+/gu)).some(([word]) => mayHideNumber(plainWord(word)));

/** What to say when a confirmed row has no number, and when words are printed there instead. */
const NO_NUMBER = {
  water: { nothing: 'noWater', words: 'waterWords' },
  waiting: { nothing: 'noWaiting', words: 'waitingWords' },
  reentry: { nothing: 'noReentry', words: 'reentryWords' },
} as const;

/** The fixed template for a topic, or the fixed text for what was not found. */
function template(label: Speakable, index: number | 'not confirmed' | null, topic: Topic, language: Language): string {
  const wording = WORDING[language];
  switch (topic) {
    case 'product':
      return wording.product(label.brand && isNameForVoice(label.brand) ? label.brand : null);
    case 'danger': {
      const colour = COLOURS.find((one) => one === label.colour);
      const parts = [colour && wording.diamond(wording.colours[colour]), label.signalWord && SIGNAL_WORDS.test(label.signalWord) && wording.labelSays(endSentence(label.signalWord))];
      return parts.filter(Boolean).join(' ') || FIXED_TEXT.noDanger[language];
    }
    case 'gear': {
      const said = gearToSay(label);
      const isAll = said.length > 0 && said.length === label.gear.length;
      return [FIXED_TEXT.gearMinimum[language], said.length > 0 && wording.labelAlsoSays(endSentence(said.join(', '))), !isAll && FIXED_TEXT.gearNotFound[language]].filter(Boolean).join(' ');
    }
    case 'storage': {
      const storage = storageToSay(label);
      return storage ? wording.labelSays(endSentence(storage)) : FIXED_TEXT.noStorage[language];
    }
    default: {
      if (index === null) return FIXED_TEXT.cropNotFound[language];
      const [row, words] = index === 'not confirmed' ? [] : [label.rows[index], label.record.words[index]];
      return row && words ? rowTemplate(row, words, topic, language) : FIXED_TEXT.cropNotConfirmed[language];
    }
  }
}

type Words = Speakable['record']['words'][number];
function rowTemplate(row: ConfirmedRow, words: Words, topic: 'dose' | keyof Words, language: Language): string {
  // An amount in the name of a crop or a pest would be heard as the dose.
  if (hasAmount(row.crop) || hasAmount(row.pest)) return FIXED_TEXT.cropNotConfirmed[language];
  const wording = WORDING[language];
  const { dose, water, waiting, reentry } = row;
  const forUse = wording.forUse(spokenName('crop', row.crop, language), spokenName('pest', row.pest, language));
  if (topic === 'dose') return forUse + wording.dose(`${wording.range(dose)} ${wording.unit[dose.unit]}`, wording.per(dose.basis));
  const sentence = {
    water: water && wording.water(wording.range(water), water.basis ? wording.per(water.basis) : ''),
    waiting: waiting && wording.waiting(wording.time(waiting)),
    reentry: reentry && wording.reentry(wording.time(reentry)),
  }[topic];
  return sentence ? forUse + sentence : FIXED_TEXT[NO_NUMBER[topic][words[topic] ? 'words' : 'nothing']][language];
}

/** The one calculation behind both the sentence and the working on the screen. */
export function tankOf(label: Speakable, index: number, tank: Tank): TankResult {
  const row = label.rows[index];
  return calculateTank(row?.dose ?? null, row?.water ?? null, tank);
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

  /** `row` comes from `Speakable.find`. The caution unless a person confirmed the label (R3). A model's words are used only if they pass every check (R4). */
  static answer(ask: { label: Speakable | null; row: number | 'not confirmed' | null; topic: Topic; language: ReviewedLanguage; draft?: Draft }): Speech {
    const { label, topic, draft } = ask;
    if (!label || !Speakable.isReal(label)) return Speech.fixed('caution', ask.language);
    const language = checkedLanguage(ask.language);
    const text = template(label, ask.row, topic, language);
    const isDraftSafe = draft && storageToSay(label) && MODEL_TOPICS.has(topic) && draft.text.trim() !== '' && draft.support >= LOWEST_SUPPORT && numbersMatch(draft.text, [text], language);
    return new Speech(isDraftSafe ? draft.text : text, language);
  }

  /** The calculator result for a confirmed row, or the question that must be answered first. */
  static tank(ask: { label: Speakable | null; row: number; tank: Tank; language: ReviewedLanguage }): Speech {
    const { label, tank } = ask;
    if (!label || !Speakable.isReal(label)) return Speech.fixed('caution', ask.language);
    const language = checkedLanguage(ask.language);
    if (!isBackpack(tank.litres)) return Speech.fixed('backpackOnly', ask.language);
    const result = tankOf(label, ask.row, tank);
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
