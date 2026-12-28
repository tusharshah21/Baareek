import { Speech, spokenFor, TOPICS, type Draft, type Speakable, type ReviewedLanguage, type Topic } from 'label-core';
import { asked } from './back.ts';
import { open } from './seal.ts';
import { languageOf, settle } from './visit.ts';

/** Safety texts that need no label. */
const FIXED = ['emergency', 'distress', 'caution', 'cropNotFound', 'cropNotConfirmed', 'mixing', 'ranking', 'expiry'] as const;
const LABEL = [...TOPICS, 'summary', 'tank'] as const;
/** The questions of "say it back". */
const BACK = ['back.tank', 'back.gear', 'back.waiting', 'back.shop', 'back.pest'] as const;
/** The phone picks a name from this list. It can never send words (SPEC R1). */
export type Say = Topic | (typeof FIXED)[number] | (typeof LABEL)[number] | (typeof BACK)[number];

/** The simpler words from `answerQuestion`, if they were made here from the same sentence. label-core checks them again. */
function storage(sealed: unknown, label: Speakable, language: ReviewedLanguage): Speech {
  const ask = { label, row: 0, topic: 'storage', language } as const;
  const plain = Speech.answer(ask);
  const made = (typeof sealed === 'string' ? open(sealed) : null) as { from?: string; draft?: Draft } | null;
  return made?.draft && made.from === plain.text ? Speech.answer({ ...ask, draft: made.draft }) : plain;
}

/** Made again through the gate each time, so sound and text cannot differ. Null when there is nothing that may be said. */
export function speechFor(body: unknown): Speech[] | 'start again' | null {
  const { say, draft } = (body ?? {}) as { say?: unknown; draft?: unknown };
  const language = languageOf(body);
  if (!language) return null;
  const fixed = FIXED.find((name) => name === say);
  if (fixed) return [Speech.fixed(fixed, language)];
  const back = BACK.find((name) => name === say);
  if (back === 'back.shop' || back === 'back.pest') return [Speech.back(back, language)];
  if (back) {
    const question = asked({ ...(body as object), back: back.slice('back.'.length) });
    return question && question !== 'start again' ? [Speech.back(back, language, question.tank?.litres)] : question;
  }
  const what = LABEL.find((name) => name === say);
  if (!what) return null;
  const step = settle(body);
  if (step?.next === 'start again') return 'start again';
  if (step?.next !== 'done') return null;
  if (what === 'storage') return [storage(draft, step.label, language)];
  if (what !== 'tank') return spokenFor(step.label, what, language);
  return step.visit.tank ? [Speech.tank({ label: step.label, row: 0, tank: step.visit.tank, language })] : null;
}
