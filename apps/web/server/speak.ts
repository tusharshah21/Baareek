import { Speech, spokenFor, TOPICS, type Topic } from 'label-core';
import { languageOf, settle } from './visit.ts';

/** Safety texts that need no label. */
const FIXED = ['emergency', 'distress', 'caution', 'cropNotFound'] as const;
const LABEL = [...TOPICS, 'summary', 'tank'] as const;
/** The phone picks a name from this list. It can never send words (SPEC R1). */
export type Say = Topic | (typeof FIXED)[number] | (typeof LABEL)[number];

/** Made again through the gate each time, so sound and text cannot differ. Null when there is nothing that may be said. */
export function speechFor(body: unknown): Speech[] | 'start again' | null {
  const { say } = (body ?? {}) as { say?: unknown };
  const language = languageOf(body);
  if (!language) return null;
  const fixed = FIXED.find((name) => name === say);
  if (fixed) return [Speech.fixed(fixed, language)];
  const what = LABEL.find((name) => name === say);
  if (!what) return null;
  const step = settle(body);
  if (step?.next === 'start again') return 'start again';
  if (step?.next !== 'done') return null;
  if (what !== 'tank') return spokenFor(step.label, what, language);
  return step.visit.tank ? [Speech.tank({ label: step.label, row: 0, tank: step.visit.tank, language })] : null;
}
