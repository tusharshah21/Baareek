import { z } from 'zod';
import type { Sarvam } from './client.ts';
import type { Photo } from './photo.ts';
import { check } from './reply.ts';

/** Rupees for one token, before GST, and the most tokens in one request: https://docs.sarvam.ai/api/token-factory/models/clef */
const TOKEN_PRICE = 20 / 1_000_000;
const MOST_TOKENS = 65_536;
/** Starting value from 41 Phase 1 photos. Check it again on real photos. */
const LOWEST_READABLE = 0.5;

const PROBLEMS = {
  none: 'Sharp and well lit, text is easy to read',
  blurry: 'Out of focus or motion blur, text edges are smeared',
  dark: 'Too dark to read the text',
};
const SIDES = {
  front_label: 'The coloured label on the pack with the brand name, diamond warning symbol or pictograms',
  leaflet: 'A paper leaflet of dense black text, usually with a table of crops and doses',
  other: 'Neither',
};
/** The same questions as in Phase 1, so its results still apply. */
const QUESTIONS = {
  readable: { type: 'noul', instructions: 'Can every line of the small print in this photo be read clearly, including the numbers?' },
  problem: { type: 'choice', instructions: 'What is the main problem with this photo?', criteria: PROBLEMS },
  side: { type: 'choice', instructions: 'Which part of a pesticide pack does this photo show?', criteria: SIDES },
};

const ReplySchema = z.object({
  answers: z.object({
    readable: z.object({ noul: z.number().min(0).max(1) }),
    problem: z.object({ choice: z.enum(['none', 'blurry', 'dark']) }),
    side: z.object({ choice: z.enum(['front_label', 'leaflet', 'other']) }),
  }),
  usage: z.object({ input_tokens: z.number().nonnegative() }),
});

export type PhotoCheck = { isReadable: boolean; problem: keyof typeof PROBLEMS; side: keyof typeof SIDES };

const base64 = (bytes: Uint8Array): string => btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''));

/** Is the photo clear enough to read, and which side of the pack is it? */
export function checkPhoto(sarvam: Sarvam, photo: Photo): Promise<PhotoCheck> {
  return sarvam.step('check the photo', MOST_TOKENS * TOKEN_PRICE, async () => {
    const body = JSON.stringify({
      model: 'clef',
      state: 'A photo taken by a farmer of a pesticide pack.',
      images: [`data:${photo.type};base64,${base64(photo.bytes)}`],
      questions: QUESTIONS,
    });
    const reply = await sarvam.request('/v2/systemone', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    const { answers, usage } = check(ReplySchema, reply, 'Clef');
    const problem = answers.problem.choice;
    return {
      value: { isReadable: problem === 'none' && answers.readable.noul >= LOWEST_READABLE, problem, side: answers.side.choice },
      price: usage.input_tokens * TOKEN_PRICE,
    };
  });
}
