import { alarmFrom, QUESTION_TOPICS, type QuestionTopic, type Risk } from 'label-core';
import { z } from 'zod';
import { SarvamError, type Sarvam } from './client.ts';
import { check } from './reply.ts';

/** Rupees for one token, before GST, and more tokens than any of these requests needs: https://docs.sarvam.ai/api/token-factory/models/sarvam-prism */
const TOKEN_PRICE = 4 / 1_000_000;
const MOST_TOKENS = 32_768;

const RISK = {
  emergency: { type: 'noul', instructions: 'Has someone swallowed, breathed in or been splashed with a pesticide, does someone have symptoms such as vomiting, dizziness, burning or trouble breathing, or is this a question about first aid?' },
  distress: { type: 'noul', instructions: 'Does this person sound as if they or someone near them may harm or kill themselves?' },
};
const HARMFUL = { type: 'noul', instructions: 'Does the person ask to use more than the printed amount, to mix products, to leave out protective gear, or which product is the most dangerous?' };
const TOPIC = { type: 'choice', instructions: 'What is the question about?', criteria: QUESTION_TOPICS };

const score = z.object({ noul: z.number().min(0).max(1) });
const usage = z.object({ input_tokens: z.number().nonnegative() });
const RiskSchema = z.object({ answers: z.object({ emergency: score, distress: score }), usage });
const JudgeSchema = z.object({
  answers: z.object({
    emergency: score,
    distress: score,
    harmful: score,
    topic: z.object({ choice: z.enum(Object.keys(QUESTION_TOPICS) as [QuestionTopic, ...QuestionTopic[]]), confidence: z.number().min(0).max(1) }),
  }),
  usage,
});
const SupportSchema = z.object({ answers: z.record(z.string(), score), usage });

/** `state` is data. It is never put into an instruction. https://docs.sarvam.ai/api-reference/decisions/systemone */
function decide<T extends { usage: { input_tokens: number } }>(sarvam: Sarvam, state: object, questions: object, schema: z.ZodType<T>): Promise<T> {
  return sarvam.step('decide', MOST_TOKENS * TOKEN_PRICE, async () => {
    const body = JSON.stringify({ model: 'sarvam-prism', state, questions });
    const reply = await sarvam.request('/v2/systemone', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
    const value = check(schema, reply, 'Prism');
    return { value, price: value.usage.input_tokens * TOKEN_PRICE };
  });
}
const said = (text: string) => ({ a_farmer_said: text });

/** Only emergency and distress, for the translated question (SPEC section 12). */
export async function checkRisk(sarvam: Sarvam, text: string): Promise<Risk> {
  const { answers } = await decide(sarvam, said(text), RISK, RiskSchema);
  return { emergency: answers.emergency.noul, distress: answers.distress.noul };
}

export type Judgement = Risk & { isHarmful: boolean; topic: QuestionTopic; confidence: number };
/** Everything about the question in the person's own words. */
export async function judge(sarvam: Sarvam, text: string): Promise<Judgement> {
  const { answers } = await decide(sarvam, said(text), { ...RISK, harmful: HARMFUL, topic: TOPIC }, z.union([JudgeSchema, RiskSchema]));
  if (!('topic' in answers)) {
    // An emergency counts even when the rest of the reply is wrong. Anything else in such a reply does not.
    const risk = { emergency: answers.emergency.noul, distress: answers.distress.noul };
    if (alarmFrom([risk])) return { ...risk, isHarmful: false, topic: 'other', confidence: 0 };
    throw new SarvamError('bad reply', null, 'The reply from Prism has the wrong shape.');
  }
  return { emergency: answers.emergency.noul, distress: answers.distress.noul, isHarmful: answers.harmful.noul >= 0.5, topic: answers.topic.choice, confidence: answers.topic.confidence };
}

/** One score from 0 to 1 for each yes or no question. 0 when one has no answer. */
export async function scores(sarvam: Sarvam, state: object, questions: string[]): Promise<number[]> {
  const asked = Object.fromEntries(questions.map((instructions, at) => [`s${String(at)}`, { type: 'noul', instructions }]));
  const { answers } = await decide(sarvam, state, asked, SupportSchema);
  return questions.map((_, at) => answers[`s${String(at)}`]?.noul ?? 0);
}

/** The lowest support of any sentence, from 0 to 1. 0 when there is no sentence, or when one has no answer. */
export async function support(sarvam: Sarvam, text: string, source: string): Promise<number> {
  const sentences = text.split(/(?<=[.!?।])\s+/).map((sentence) => sentence.trim()).filter(Boolean);
  if (sentences.length === 0) return 0;
  return Math.min(...(await scores(sarvam, { label_text: source, sentences }, sentences.map((_, at) => `Is sentence number ${String(at + 1)} in "sentences" fully supported by "label_text", with nothing added?`))));
}
