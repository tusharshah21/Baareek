// What the two scripts that can call Sarvam share: the limit, the question before spending, and the key.
import { createInterface } from 'node:readline/promises';
import { EXTRACT_REPLY, MOCK_JOB, Sarvam, mockSarvam } from '../packages/sarvam/src/index.ts';

const LIMIT = 20;
export const rupees = (amount) => `₹${amount.toFixed(2)}`;

/** Asks one line at a time, also when the answers are piped in. Null when there are no more. */
export function asker() {
  const reader = createInterface({ input: process.stdin });
  const lines = reader[Symbol.asyncIterator]();
  const ask = async (question) => {
    process.stdout.write(`${question} `);
    const { value, done } = await lines.next();
    if (!process.stdin.isTTY) console.log(done ? '' : value);
    return done ? null : value.trim();
  };
  return { ask, close: () => reader.close() };
}

/** Null unless the person typed yes. A mock run costs nothing, so it does not ask. */
export async function connect({ isMock, replies = {}, limit = LIMIT, usual, most, ask }) {
  if (isMock) {
    console.log('MOCK RUN: no network, no cost. The product and its values are made up.');
    // The tests change the made-up label through this. A live run never reads it.
    const label = JSON.parse(process.env.MOCK_LABEL ?? '{}');
    const change = { [`${MOCK_JOB}/results`]: { ...EXTRACT_REPLY, result: { ...EXTRACT_REPLY.result, ...label } }, ...replies };
    return new Sarvam({ key: 'mock', limit: LIMIT, fetch: mockSarvam(change).fetch, wait: () => Promise.resolve() });
  }
  // Only a person may spend money or confirm a label. Piped answers could come from a program or an AI.
  if (!process.stdin.isTTY) {
    console.log('A person has to type at the keyboard. Nothing was sent.');
    process.exitCode = 1;
    return null;
  }
  console.log(`This calls Sarvam. Usual cost ${rupees(usual)}, at most ${rupees(Math.min(most, limit))}, with GST. It stops before passing ${rupees(limit)}.`);
  if ((await ask('Type yes to spend it:'))?.toLowerCase() !== 'yes') {
    console.log('Nothing was sent.');
    return null;
  }
  return new Sarvam({ key: process.env.SARVAM_API_KEY ?? '', limit });
}

export function showCalls({ calls, spent }) {
  console.log('\nTime and cost (worked out from published prices, with GST)');
  for (const { what, seconds, rupees: cost } of calls) console.log(`   ${what.padEnd(16)} ${seconds.toFixed(1).padStart(5)} s  ${rupees(cost)}`);
  console.log(`   ${'total'.padEnd(16)} ${calls.reduce((sum, { seconds }) => sum + seconds, 0).toFixed(1).padStart(5)} s  ${rupees(spent)}`);
}
