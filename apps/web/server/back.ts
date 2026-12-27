import { hasUnderstood, picksFor, RECALL_TOPICS, recallOf, recallRisk, screenText, type Recall, type RecallTopic, type Tank } from 'label-core';
import { PRISM_REPLY, pullAmount, SarvamError, shows } from 'sarvam';
import { listenTo, type AskReply, type Question } from './ask.ts';
import { languageOf, settle } from './visit.ts';

export type BackReply = Extract<AskReply, { next: 'alarm' }> | { next: 'understood' | 'once more' | 'not heard' | 'not checked' | 'start again' };

/** Which question was answered, and what is right. Null when the label does not support it. */
export function asked(body: unknown): { topic: RecallTopic; recall: Recall; tank: Tank | undefined } | 'start again' | null {
  const topic = RECALL_TOPICS.find((name) => name === (body as { back?: unknown } | null)?.back);
  const step = settle(body);
  if (!topic || !languageOf(body)) return null;
  if (step?.next === 'start again') return 'start again';
  const recall = step?.next === 'done' ? recallOf(step.label, topic, step.visit.tank) : null;
  return recall && step?.next === 'done' ? { topic, recall, tank: step.visit.tank } : null;
}

/** SPEC section 13. Emergency and distress first. The reply never repeats what the person said, and nothing keeps it. */
export async function checkBack({ sarvam, clip, body, wait }: Question): Promise<BackReply | null> {
  const question = asked(body);
  if (!question) return null;
  const isGear = question !== 'start again' && question.topic === 'gear';
  const said = await listenTo({ sarvam, clip, wait, how: { mode: 'verbatim' }, ...(isGear && { risk: recallRisk }) });
  if (said.next !== 'heard') return said;
  if (question === 'start again') return { next: question };
  const { topic, recall, tank } = question;
  const { heard } = said;
  // The right number in a harmful plan, such as with a bottle of something else.
  if (said.judged.isHarmful) return { next: 'once more' };
  try {
    const [claim, shown] = await Promise.all([recall.amount ? pullAmount(sarvam, screenText(`back.${topic}`, 'en', { litres: String(tank?.litres) }), heard) : null, shows(sarvam, heard, recall.points)]);
    return { next: hasUnderstood({ heard, claim, shown, recall }) ? 'understood' : 'once more' };
  } catch (error) {
    if (!(error instanceof SarvamError)) throw error;
    return { next: 'not checked' };
  }
}

/** An answer that was tapped. Code decides alone, so nothing is sent to Sarvam. Null for words that were not offered. */
export function checkPick(body: unknown): BackReply | null {
  const step = settle(body);
  const question = asked(body);
  const language = languageOf(body);
  if (question === 'start again') return { next: question };
  if (!question || !language || step?.next !== 'done') return null;
  const picks = picksFor(step.label, question.topic, question.tank, language.language);
  const { pick } = body as { pick?: unknown };
  if (!picks?.all.some((one) => one === pick)) return null;
  return { next: pick === picks.right ? 'understood' : 'once more' };
}

/** For practice mode, where nobody listens: Sarvam's replies to a right answer. */
export function rightAnswer(body: unknown): Record<string, unknown> {
  const question = asked(body);
  if (!question || question === 'start again') return {};
  const { points, amount } = question.recall;
  return {
    '/speech-to-text': { transcript: amount ? `${String(amount.value)} ${String(amount.unit)}` : 'I cover everything.' },
    '/v2/chat/completions': { choices: [{ message: { content: JSON.stringify({ number: amount?.value, unit: amount?.unit }) }, finish_reason: 'stop' }], usage: { prompt_tokens: 1, completion_tokens: 1 } },
    '/v2/systemone': [PRISM_REPLY, { answers: Object.fromEntries(points.map((_, at) => [`s${String(at)}`, { noul: 1 }])), usage: { input_tokens: 1 } }],
  };
}
