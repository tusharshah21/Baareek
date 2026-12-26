import { alarmFrom, answerTo, asksSomeone, FIXED_TEXT, keywordRisk, Speech, type Alarm, type FixedText, type Language, type ReviewedLanguage, type Risk, type Say, type Speakable } from 'label-core';
import { checkRisk, hear, judge, reword, SarvamError, support, toEnglish, type Clip, type Sarvam } from 'sarvam';
import { seal } from './seal.ts';
import { languageOf, settle } from './visit.ts';

export type AskReply =
  /** Nothing else is in this reply: no words of the person, and nothing about the product (SPEC R7). */
  | { next: 'alarm'; alarm: NonNullable<Alarm> }
  | { next: 'answer'; heard: string; say: Say; text: string; needsHelp: boolean; /** Simpler words, sealed, so that they can be heard too. */ draft?: string }
  | { next: 'no answer'; heard: string }
  | { next: 'not heard' | 'not checked' | 'start again' };

/** How long a person in danger waits for the other checks, when the words alone were enough. */
const SOON = 2500;

const isFixed = (say: Say): say is Say & FixedText => say in FIXED_TEXT;
/** Hindi or Telugu by its letters. Null for English, which needs no translation. */
const toTranslate = (text: string): Language | null => (/\p{Script=Devanagari}/u.test(text) ? 'hi' : /\p{Script=Telugu}/u.test(text) ? 'te' : null);

/** Storage in simpler words, if they pass every check in label-core (SPEC section 12). */
async function simpler(sarvam: Sarvam, label: Speakable, language: ReviewedLanguage): Promise<{ text: string; draft?: string }> {
  const ask = { label, row: 0, topic: 'storage', language } as const;
  const { text: from } = Speech.answer(ask);
  if (!label.storage) return { text: from };
  try {
    const words = await reword(sarvam, from, language.language);
    const draft = { text: words, support: await support(sarvam, words, from) };
    const { text } = Speech.answer({ ...ask, draft });
    return text === from ? { text } : { text, draft: seal({ from, draft }) };
  } catch (error) {
    if (!(error instanceof SarvamError)) throw error;
    return { text: from };
  }
}

type Question = { sarvam: Sarvam; clip: Clip; body: unknown; wait?: (ms: number) => Promise<void> };
/** SPEC section 12. Emergency and distress first, then the topic, then words from label-core. The clip and the words are not kept or logged. */
export async function answerQuestion({ sarvam, clip, body, wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) }: Question): Promise<AskReply | null> {
  const language = languageOf(body);
  const step = settle(body);
  if (!language || (step?.next !== 'done' && step?.next !== 'start again')) return null;
  const label = step.next === 'done' ? step.label : null;

  const heard = await hear(sarvam, clip, null, { keyterms: label ? [...new Set(label.crops.map(({ crop }) => crop))] : [] });
  if (heard === '') return { next: 'not heard' };

  const risks: Risk[] = [keywordRisk(heard)];
  const add = <T extends Risk>(risk: T): T => {
    risks.push(risk);
    return risk;
  };
  const from = toTranslate(heard);
  const checks = Promise.allSettled([judge(sarvam, heard).then(add), from ? toEnglish(sarvam, heard, from).then((english) => checkRisk(sarvam, english)).then(add) : null]);
  if (alarmFrom(risks)) await Promise.race([checks, wait(SOON)]);
  const early = alarmFrom(risks);
  if (early) return { next: 'alarm', alarm: early };
  const [judged, second] = await checks;
  const alarm = alarmFrom(risks);
  if (alarm) return { next: 'alarm', alarm };
  // A check that did not run might have found an emergency.
  if (judged.status === 'rejected' || second.status === 'rejected') return { next: 'not checked' };

  if (!label) return { next: 'start again' };
  const say = answerTo({ ...judged.value, heard, label });
  if (say === 'emergency') return { next: 'alarm', alarm: say };
  if (!say) return { next: 'no answer', heard };
  const words = say === 'storage' ? await simpler(sarvam, label, language) : { text: (isFixed(say) ? Speech.fixed(say, language) : Speech.answer({ label, row: 0, topic: say, language })).text };
  return { next: 'answer', heard, say, needsHelp: asksSomeone(words.text, language), ...words };
}
