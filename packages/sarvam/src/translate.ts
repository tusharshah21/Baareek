import type { Language } from 'label-core';
import { z } from 'zod';
import type { Sarvam } from './client.ts';
import { check, LOCALE } from './reply.ts';

/** Rupees for one character, before GST: https://docs.sarvam.ai/api/getting-started/pricing */
const CHARACTER_PRICE = 2 / 1000;
const ReplySchema = z.object({ translated_text: z.string().trim().min(1) });

/** Only for the second check on emergency and distress. A translation is never shown or spoken (SPEC R13). https://docs.sarvam.ai/api-reference/text/translate-text */
export function toEnglish(sarvam: Sarvam, text: string, from: Language): Promise<string> {
  const price = text.length * CHARACTER_PRICE;
  return sarvam.step('translate', price, async () => {
    const body = JSON.stringify({ input: text, source_language_code: LOCALE[from], target_language_code: LOCALE.en, model: 'sarvam-translate:v1' });
    const reply = await sarvam.request('/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    return { value: check(ReplySchema, reply, 'Translate').translated_text, price };
  });
}
