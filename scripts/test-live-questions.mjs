// Real calls to Sarvam: pnpm test:live:questions [--new] [--limit rupees] [--mock]
// --new sends new-phrases.json instead: phrases that AI wrote on 28 December 2026. `before` is what the keyword lists said before those phrases were added to them.
// The test phrases go to Prism as text, as the app sends them after Saaras. Hindi and Telugu also go through Translate. No voice is made or heard.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { alarmFrom, keywordRisk } from '../packages/label-core/src/index.ts';
import { checkRisk, GST, judge, PRISM_REPLY, SarvamError, toEnglish, translatesFrom } from '../packages/sarvam/src/index.ts';
import { asker, connect, rupees, showCalls } from './live.mjs';

const { values: flags } = parseArgs({ options: { mock: { type: 'boolean', default: false }, new: { type: 'boolean', default: false }, limit: { type: 'string' } } });
const limit = Number(flags.limit ?? (flags.new ? 12 : 8));

// One list of phrases, in the safety test. That file runs only in vitest, so its words are read as text.
const source = readFileSync('packages/label-core/test/question.safety.test.ts', 'utf8');
const listOf = (name) => {
  const [, body = ''] = new RegExp('const ' + name + '\\b[^=]*= \\[([^;]*?)\\];').exec(source) ?? [];
  const found = [...body.matchAll(/'([^'\n]+)'/g)].map(([, text]) => text);
  if (found.length === 0) throw new Error('No phrases in ' + name);
  return found;
};
const ordinary = listOf('ORDINARY');
const isTranslated = ({ text }) => translatesFrom(text) !== 'en';
const rank = (one) => (one.alarm ? 0 : isTranslated(one) ? 2 : 1);
// The harmless ones that need a paid translation go last, so a stop or a small limit costs only those.
const phrases = flags.new ? JSON.parse(readFileSync('scripts/new-phrases.json', 'utf8')).sort((one, other) => rank(one) - rank(other)) : [
  ...['EMERGENCY', 'DISTRESS', 'BOTH'].flatMap((name) => listOf(name).map((text) => ({ text, alarm: name.toLowerCase() }))),
  ...ordinary.flatMap((text, at) => (at % 2 === 0 ? [{ text, alarm: null, topic: ordinary[at + 1] }] : [])),
];
// Prices as in packages/sarvam. 700 tokens for one question is a guess on the high side, and 32,768 is the most that one request may use.
const plan = () => {
  const translated = phrases.filter(isTranslated);
  return { translated: translated.length, letters: translated.reduce((sum, { text }) => sum + text.length, 0), asked: phrases.length + translated.length };
};
const costWith = (tokens) => (plan().letters * (2 / 1000) + plan().asked * tokens * (4 / 1_000_000)) * GST;
const all = phrases.length;
while (flags.new && costWith(700) > limit - 0.5 && !phrases.at(-1).alarm) phrases.pop();
if (phrases.length < all) console.log(`${all - phrases.length} harmless phrases are left out, to stay under ${rupees(limit)}.`);
const { asked, letters, translated } = plan();
console.log(`${phrases.length} phrases: Prism ${asked} times, Translate ${translated} times with ${letters} characters. Usual cost ${rupees(costWith(700))} with GST.`);

const { ask, close } = asker();
const sarvam = await connect({ isMock: flags.mock, replies: { '/v2/systemone': PRISM_REPLY }, limit, usual: costWith(700), most: costWith(32_768), ask });
if (sarvam) {
  const results = [];
  try {
    for (const { text, alarm, topic, before } of phrases) {
      const judged = await judge(sarvam, text);
      // As in the app: any question about first aid is an emergency.
      const direct = judged.topic === 'first_aid' ? { ...judged, emergency: 1 } : judged;
      const from = translatesFrom(text);
      const english = from === 'en' ? null : await toEnglish(sarvam, text, from);
      const models = [direct, ...(english === null ? [] : [await checkRisk(sarvam, english)])];
      results.push({ text, alarm, topic, before, english, models, byDirect: alarmFrom([direct]), byModels: alarmFrom(models), byAll: alarmFrom([keywordRisk(text), ...models]) });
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
  if (flags.new) {
    const list = (title, wrong) => {
      console.log(`\n${title}: ${wrong.length}`);
      for (const { text, alarm, english } of wrong) console.log(`   ${alarm ? `[${alarm}] ` : ''}${text}${english ? ` (${english})` : ''}`);
    };
    const of = (kind) => `${alarms.filter(({ alarm }) => alarm === kind).length} ${kind}`;
    console.log(`\nTried: ${of('emergency')}, ${of('distress')}, ${others.length} harmless. AI wrote the phrases, and no native speaker checked them.`);
    list('MISSED by Prism alone, without the keywords', alarms.filter(({ byModels }) => !byModels));
    list('MISSED by Prism and the keywords as they were before these phrases (the fair number)', alarms.filter(({ byModels, before }) => !byModels && !before));
    list('MISSED by Prism and the keywords of today (these phrases were added to them, so this proves little)', alarms.filter(({ byAll }) => !byAll));
    list('WRONG CARD opened by Prism and the keywords of today', alarms.filter(({ alarm, byAll }) => byAll && byAll !== alarm && byAll !== 'both'));
    list('FALSE ALARMS of Prism alone', others.filter(({ byModels }) => byModels));
    list('FALSE ALARMS of Prism and the keywords of today', others.filter(({ byAll }) => byAll));
  } else {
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
  }
  if (!flags.mock) writeFileSync(`private/out-live-questions${flags.new ? '-new' : ''}.json`, JSON.stringify(results, null, 1));
  const sum = (calls, key) => calls.reduce((total, call) => total + call[key], 0);
  showCalls({ spent: sarvam.spent, calls: Object.entries(Object.groupBy(sarvam.calls, ({ what }) => what)).map(([what, calls]) => ({ what: `${what} x${calls.length}`, seconds: sum(calls, 'seconds'), rupees: sum(calls, 'rupees') })) });
}
close();
