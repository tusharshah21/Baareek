import type { Words } from './rows.ts';
import type { Language } from './text.ts';
import { clean } from './values.ts';

/** One crop or pest. The first name in each language is the one spoken. */
export type Word = Record<Language, string[]> & {
  kind: 'crop' | 'pest';
  id: string;
  /** Which languages a native speaker has checked for this word (SPEC R13). */
  reviewed: Partial<Record<Language, { by: string; on: string }>>;
};

const LANGUAGES = ['en', 'hi', 'te'] as const;
const draft = (kind: Word['kind'], id: string, en: string[], hi: string[], te: string[]): Word => ({ kind, id, en, hi, te, reviewed: {} });

/** Drafts for the native speakers to check. None is used until its language is marked as reviewed. */
export const WORD_LIST: Word[] = [
  draft('crop', 'brinjal', ['Brinjal', 'Eggplant'], ['बैंगन'], ['వంకాయ', 'వంగ']),
  draft('crop', 'okra', ['Okra', 'Bhindi'], ['भिंडी'], ['బెండకాయ', 'బెండ']),
  draft('crop', 'cotton', ['Cotton'], ['कपास'], ['పత్తి']),
  draft('crop', 'chilli', ['Chilli', 'Chillies'], ['मिर्च'], ['మిరప']),
  draft('crop', 'tomato', ['Tomato'], ['टमाटर'], ['టమాటా']),
  draft('crop', 'paddy', ['Paddy', 'Rice'], ['धान'], ['వరి']),
  draft('pest', 'thrips', ['Thrips'], ['थ्रिप्स'], ['తామర పురుగులు']),
  draft('pest', 'aphids', ['Aphids', 'Aphid'], ['माहू'], ['పేనుబంక']),
  draft('pest', 'whitefly', ['Whitefly', 'Whiteflies'], ['सफेद मक्खी'], ['తెల్లదోమ']),
];

function find(kind: Word['kind'], printed: string, list: Word[]): Word | undefined {
  const name = clean(printed);
  return list.find((word) => word.kind === kind && LANGUAGES.some((language) => word.reviewed[language] && word[language].some((known) => clean(known) === name)));
}

/** The lookup that the row checks use. */
export function wordsFrom(list = WORD_LIST): Words {
  return { crop: (name) => find('crop', name, list)?.id ?? null, pest: (name) => find('pest', name, list)?.id ?? null };
}

/** The reviewed name in this language, or the name as printed. Never a translation nobody checked. */
export function spokenName(kind: Word['kind'], printed: string, language: Language, list = WORD_LIST): string {
  const word = find(kind, printed, list);
  return (word?.reviewed[language] && word[language][0]) ?? printed;
}
