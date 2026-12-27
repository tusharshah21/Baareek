import { z } from 'zod';
import type { Sarvam } from './client.ts';
import { check, LOCALE } from './reply.ts';

/** Rupees for one character, before GST: https://docs.sarvam.ai/api/getting-started/pricing */
const CHARACTER_PRICE = 2 / 1000;
const ReplySchema = z.object({ translated_text: z.string().trim().min(1) });

/** The languages of sarvam-translate:v1 by their letters. One language stands for all that share the letters, such as Hindi for Marathi. */
const LETTERS = [
  ['hi', /\p{Script=Devanagari}/u], ['te', /\p{Script=Telugu}/u], ['ta', /\p{Script=Tamil}/u], ['kn', /\p{Script=Kannada}/u], ['ml', /\p{Script=Malayalam}/u], ['bn', /\p{Script=Bengali}/u],
  ['gu', /\p{Script=Gujarati}/u], ['pa', /\p{Script=Gurmukhi}/u], ['od', /\p{Script=Oriya}/u], ['ur', /\p{Script=Arabic}/u], ['sat', /\p{Script=Ol_Chiki}/u], ['mni', /\p{Script=Meetei_Mayek}/u],
] as const;
export type Translated = (typeof LETTERS)[number][0];
/** The language with the most letters. 'en' when every letter is Latin, and null for letters that Translate does not know. */
export function translatesFrom(text: string): Translated | 'en' | null {
  const counted = LETTERS.map(([language, letters]) => ({ language, count: Array.from(text).filter((letter) => letters.test(letter)).length }));
  const [most] = counted.filter(({ count }) => count > 0).sort((one, other) => other.count - one.count);
  return most?.language ?? (/(?!\p{Script=Latin})\p{L}/u.test(text) ? null : 'en');
}

/** Only for the second check on emergency and distress. A translation is never shown or spoken (SPEC R13). https://docs.sarvam.ai/api-reference/text/translate-text */
export function toEnglish(sarvam: Sarvam, text: string, from: Translated): Promise<string> {
  const price = text.length * CHARACTER_PRICE;
  return sarvam.step('translate', price, async () => {
    const body = JSON.stringify({ input: text, source_language_code: `${from}-IN`, target_language_code: LOCALE.en, model: 'sarvam-translate:v1' });
    const reply = await sarvam.request('/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    return { value: check(ReplySchema, reply, 'Translate').translated_text, price };
  });
}
