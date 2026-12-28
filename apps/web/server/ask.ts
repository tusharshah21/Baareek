import { alarmFrom, answerTo, asksSomeone, canSay, FIXED_TEXT, isAboutOwnRow, keywordRisk, namesUnknown, Speech, storageToSay, type Alarm, type FixedText, type ReviewedLanguage, type Risk, type Say, type Speakable, type Topic } from 'label-core';
import { checkRisk, hear, judge, reword, SarvamError, support, toEnglish, translatesFrom, type Clip, type Judgement, type Sarvam } from 'sarvam';
import { openReading } from './read.ts';
import { seal } from './seal.ts';
import { languageOf, settle } from './visit.ts';

export type AskReply =
  /** Nothing else is in this reply: no words of the person, and nothing about the product (SPEC R7). */
  | { next: 'alarm'; alarm: NonNullable<Alarm> }
  | { next: 'answer'; heard: string; say: Say | 'back.pest'; text: string; needsHelp: boolean; /** Simpler words, sealed, so that they can be heard too. */ draft?: string; /** With `back.pest`: a saved label, and a question that names no pest. The person taps the confirmed row, and the phone shows its answer to this. */ topic?: Topic }
  | { next: 'no answer'; heard: string }
  | { next: 'not heard' | 'not checked' | 'start again' };

/** How long a person in danger waits for the other checks, when the words alone were enough. */
const SOON = 2500;
/** How long the checks may take in all. The phone gives up after 60 seconds, and then nothing would point to Emergency. */
const LONGEST_CHECK = 25_000;

const isFixed = (say: Say): say is Say & FixedText => say in FIXED_TEXT;
/** The second check, in English: a person in danger may not speak the language of the screen. English letters need no translation, and letters that nothing can translate were not checked. */
async function checkInEnglish(sarvam: Sarvam, heard: string): Promise<Risk | null> {
  const from = translatesFrom(heard);
  if (from === 'en') return null;
  if (!from) throw new SarvamError('refused', null, 'Translate does not know these letters.');
  return checkRisk(sarvam, await toEnglish(sarvam, heard, from));
}

/** Storage in simpler words, if they pass every check in label-core (SPEC section 12). */
async function simpler(sarvam: Sarvam, label: Speakable, language: ReviewedLanguage): Promise<{ text: string; draft?: string }> {
  const ask = { label, row: 0, topic: 'storage', language } as const;
  const { text: from } = Speech.answer(ask);
  if (!storageToSay(label)) return { text: from };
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

type Alarmed = { next: 'alarm'; alarm: NonNullable<Alarm> };
type Listen = { sarvam: Sarvam; clip: Clip; how?: Parameters<typeof hear>[3]; /** The check that needs no model. */ risk?: (heard: string) => Risk; wait?: ((ms: number) => Promise<void>) | undefined };
/** What was said, after the checks for emergency and distress. Every clip goes through this first. The clip and the words are not kept or logged. */
export async function listenTo({ sarvam, clip, how, risk = keywordRisk, wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) }: Listen): Promise<Alarmed | { next: 'not heard' | 'not checked' } | { next: 'heard'; heard: string; judged: Judgement }> {
  // A busy Saaras can ask for a long pause. The phone gives up after 60 seconds, so an emergency must not wait that long.
  const heard = await Promise.race([hear(sarvam, clip, null, how), wait(LONGEST_CHECK)]);
  if (heard === undefined) return { next: 'not checked' };
  if (heard === '') return { next: 'not heard' };

  const risks: Risk[] = [];
  let onAlarm: () => void;
  const alarmed = new Promise<void>((resolve) => { onAlarm = resolve; });
  const add = (one: Risk): void => {
    risks.push(one);
    if (alarmFrom(risks)) onAlarm();
  };
  add(risk(heard));
  const checks = Promise.allSettled([judge(sarvam, heard).then((judged) => { add(judged.topic === 'first_aid' ? { ...judged, emergency: 1 } : judged); return judged; }), checkInEnglish(sarvam, heard).then((second) => { if (second) add(second); })]);
  // Any question about first aid is an emergency (SPEC R6). The first check that finds something is enough. The others get a moment more, for distress in the same sentence.
  const done = await Promise.race([checks, alarmed, wait(LONGEST_CHECK)]);
  if (alarmFrom(risks)) await Promise.race([checks, wait(SOON)]);
  const alarm = alarmFrom(risks);
  if (alarm) return { next: 'alarm', alarm };
  // A check that did not run or did not end might have found an emergency.
  const [judged, second] = done ?? [];
  if (judged?.status !== 'fulfilled' || second?.status !== 'fulfilled') return { next: 'not checked' };
  return { next: 'heard', heard, judged: judged.value };
}

const OF_A_ROW = ['dose', 'water', 'waiting', 'reentry'] as const;
export type Question = { sarvam: Sarvam; clip: Clip; body: unknown; wait?: (ms: number) => Promise<void> };
/** SPEC section 12. Emergency and distress first, then the topic, then words from label-core. */
export async function answerQuestion({ sarvam, clip, body, wait }: Question): Promise<AskReply | null> {
  const language = languageOf(body);
  const step = settle(body);
  if (!language || (step?.next !== 'done' && step?.next !== 'start again')) return null;
  const label = step.next === 'done' ? step.label : null;

  const said = await listenTo({ sarvam, clip, wait, how: { keyterms: label ? [...new Set(label.crops.map(({ crop }) => crop).filter(Boolean))] : [] } });
  if (said.next !== 'heard') return said;
  if (!label) return { next: 'start again' };
  const { heard, judged } = said;
  const found = answerTo({ ...judged, heard, label });
  // A saved label holds one row. The pack prints more, so "not on this label" could be wrong, and so could a value when it is not clear which row is meant.
  const topic = isAboutOwnRow(heard, label) ? undefined : OF_A_ROW.find((one) => one === found);
  const isUnsure = (found === 'cropNotFound' || topic !== undefined) && openReading((body as { sealed: string }).sealed)?.hasOtherRows === true;
  if (isUnsure && topic && !namesUnknown(heard, label) && label.rows.every(canSay)) return { next: 'answer', heard, say: 'back.pest', text: Speech.back('back.pest', language).text, needsHelp: true, topic };
  const say = isUnsure ? 'cropNotConfirmed' : found;
  if (say === 'emergency') return { next: 'alarm', alarm: say };
  if (!say) return { next: 'no answer', heard };
  const words = say === 'storage' ? await simpler(sarvam, label, language) : { text: (isFixed(say) ? Speech.fixed(say, language) : Speech.answer({ label, row: 0, topic: say, language })).text };
  return { next: 'answer', heard, say, needsHelp: asksSomeone(words.text, language), ...words };
}
