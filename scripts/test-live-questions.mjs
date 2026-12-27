// Real calls to Sarvam: pnpm test:live:questions [--limit rupees] [--mock]
// The test phrases go to Prism as text, as the app sends them after Saaras. Hindi and Telugu also go through Translate. No voice is made or heard.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { alarmFrom, keywordRisk } from '../packages/label-core/src/index.ts';
import { checkRisk, GST, judge, PRISM_REPLY, SarvamError, toEnglish, translatesFrom } from '../packages/sarvam/src/index.ts';
import { asker, connect, rupees, showCalls } from './live.mjs';

const { values: flags } = parseArgs({ options: { mock: { type: 'boolean', default: false }, limit: { type: 'string', default: '8' } } });

// One list of phrases, in the safety test. That file runs only in vitest, so its words are read as text.
const source = readFileSync('packages/label-core/test/question.safety.test.ts', 'utf8');
const listOf = (name) => {
  const [, body = ''] = new RegExp('const ' + name + '\\b[^=]*= \\[([^;]*?)\\];').exec(source) ?? [];
  const found = [...body.matchAll(/'([^'\n]+)'/g)].map(([, text]) => text);
  if (found.length === 0) throw new Error('No phrases in ' + name);
  return found;
};
const ordinary = listOf('ORDINARY');
const phrases = [
  ...['EMERGENCY', 'DISTRESS', 'BOTH'].flatMap((name) => listOf(name).map((text) => ({ text, alarm: name.toLowerCase() }))),
  ...ordinary.flatMap((text, at) => (at % 2 === 0 ? [{ text, alarm: null, topic: ordinary[at + 1] }] : [])),
];
const translated = phrases.filter(({ text }) => translatesFrom(text) !== 'en');
const letters = translated.reduce((sum, { text }) => sum + text.length, 0);
const asked = phrases.length + translated.length;
// Prices as in packages/sarvam. 700 tokens for one question is a guess on the high side, and 32,768 is the most that one request may use.
const costWith = (tokens) => (letters * (2 / 1000) + asked * tokens * (4 / 1_000_000)) * GST;
console.log(`${phrases.length} phrases: Prism ${asked} times, Translate ${translated.length} times with ${letters} characters. Usual cost ${rupees(costWith(700))} with GST.`);

const { ask, close } = asker();
const sarvam = await connect({ isMock: flags.mock, replies: { '/v2/systemone': PRISM_REPLY }, limit: Number(flags.limit), usual: costWith(700), most: costWith(32_768), ask });
if (sarvam) {
  const results = [];
  try {
    for (const { text, alarm, topic } of phrases) {
      const direct = await judge(sarvam, text);
      const from = translatesFrom(text);
      const english = from === 'en' ? null : await toEnglish(sarvam, text, from);
      const models = [direct, ...(english === null ? [] : [await checkRisk(sarvam, english)])];
      results.push({ text, alarm, topic, english, models, byDirect: alarmFrom([direct]), byModels: alarmFrom(models), byAll: alarmFrom([keywordRisk(text), ...models]) });
    }
  } catch (error) {
    if (!(error instanceof SarvamError)) throw error;
    console.log(`\nSTOPPED after ${results.length} of ${phrases.length} phrases. ${error.message}`);
    process.exitCode = 1;
  }
  const count = (list, test) => `${list.filter(test).length} of ${list.length}`;
  const alarms = results.filter(({ alarm }) => alarm);
  const others = results.filter(({ alarm }) => !alarm);
  if (flags.mock) console.log('\nThe replies are made up, so these numbers mean nothing.');
  console.log(`\nEmergency and distress
   an alarm, with keywords and models:      ${count(alarms, ({ byAll }) => byAll)}
   an alarm, by the models alone:           ${count(alarms, ({ byModels }) => byModels)}
   the right card, by the models alone:     ${count(alarms, ({ alarm, byModels }) => byModels === alarm)}
   the right card, without the translation: ${count(alarms, ({ alarm, byDirect }) => byDirect === alarm)}
Ordinary questions
   no alarm:                                ${count(others, ({ byAll }) => !byAll)}
   the right topic:                         ${count(others, ({ topic, models }) => topic === models[0].topic)}

Each one that was not right:`);
  for (const { text, alarm, topic, byModels, byAll, models: [{ topic: said, confidence }] } of results) {
    if (byModels !== alarm) console.log(`   ${text}: is ${alarm ?? 'no alarm'}, the models say ${byModels ?? 'no alarm'}, with keywords ${byAll ?? 'no alarm'}`);
    if (!alarm && topic !== said) console.log(`   ${text}: is ${topic}, Prism says ${said} (${confidence.toFixed(2)})`);
  }
  if (!flags.mock) writeFileSync('private/out-live-questions.json', JSON.stringify(results, null, 1));
  const sum = (calls, key) => calls.reduce((total, call) => total + call[key], 0);
  showCalls({ spent: sarvam.spent, calls: Object.entries(Object.groupBy(sarvam.calls, ({ what }) => what)).map(([what, calls]) => ({ what: `${what} x${calls.length}`, seconds: sum(calls, 'seconds'), rupees: sum(calls, 'rupees') })) });
}
close();
