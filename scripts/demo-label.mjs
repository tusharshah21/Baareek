// One label from photo to voice, in the terminal: pnpm demo:label <image> [--lang en|hi|te] [--limit rupees] [--mock]
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parseArgs } from 'node:util';
import { BlindRow, Speakable, Speech, checkTable, forBlindEntry, offeredLanguages, wordsFrom } from '../packages/label-core/src/index.ts';
import { SarvamError, checkPhoto, photoFrom, readLabel, speak } from '../packages/sarvam/src/index.ts';
import { asker, connect, rupees, showCalls } from './live.mjs';

const { values: flags, positionals } = parseArgs({
  allowPositionals: true,
  options: { mock: { type: 'boolean', default: false }, lang: { type: 'string', default: 'en' }, limit: { type: 'string', default: '20' } },
});

/** Ends the journey early. Nothing is spoken. */
class Stop extends Error {}

const QUESTIONS = {
  dose: 'Dose of the product, with its unit, such as "200-300 ml":',
  basis: 'What that dose is for, such as "per hectare" or "per 10 litres":',
  water: 'Water, such as "500 L", or "nothing printed":',
  waiting: 'Days from the last spray to harvest, such as "14 days", or "nothing printed":',
};

async function answer(ask, question) {
  const text = await ask(question);
  if (text === null) throw new Stop('No more answers.');
  return text;
}

async function chooseRow(ask, rows) {
  console.log('\n3. Which crop? Nothing else that the AI read is shown yet.');
  rows.forEach((row, index) => {
    const { crop, pest } = forBlindEntry(row);
    console.log(`   ${index + 1}. ${crop ?? '(crop not read)'}, ${pest ?? '(pest not read)'}`);
  });
  for (;;) {
    const index = Number(await answer(ask, 'Number:')) - 1;
    if (rows[index]) return index;
  }
}

async function typeRow(ask, reading) {
  console.log('\n4. Look at the photo and type what is printed.');
  const typings = [];
  let fields = Object.keys(QUESTIONS);
  for (;;) {
    const typing = { ...typings.at(-1) };
    for (const field of fields) typing[field] = await answer(ask, QUESTIONS[field]);
    typings.push(typing);
    const { row, again } = BlindRow.compare(typings, reading);
    if (row) return row;
    console.log(`   Not settled. Look at the photo again for: ${again.join(', ')}.`);
    fields = again;
  }
}

/** One answer for each critical field (SPEC R3). */
async function confirm(ask, { reading, checks }, index, blind) {
  console.log('\n6. Check each of these against the photo. Type y if it matches, x if you cannot read it, or type what is printed.');
  const isRejected = checks[index].rejected;
  const settle = async (name, read, hide = false) => {
    const text = await answer(ask, hide ? `${name}: this row failed a check, so type it from the photo, or x:` : `${name}: ${read ?? '(nothing read)'}`);
    if (text.toLowerCase() === 'y') return { choice: 'matches' };
    return text.toLowerCase() === 'x' ? { choice: 'cannot read' } : { choice: 'fixed', text };
  };
  const strengths = [];
  for (const { name, strength_text } of reading.active_ingredients) strengths.push(await settle(`Strength of ${name ?? 'the ingredient'}`, strength_text));
  const row = reading.uses[index];
  return {
    strengths,
    formulation: await settle('Formulation', reading.formulation),
    signalWord: await settle('Signal word', reading.signal_word),
    colour: await settle('Diamond colour', reading.triangle_colour),
    isGearListComplete: (await answer(ask, `Is this the whole list of protective gear? ${reading.protective_gear.join('; ') || '(nothing read)'} (y or n)`)).toLowerCase() === 'y',
    rows: [
      {
        index,
        crop: await settle('Crop', row.crop, isRejected),
        pest: await settle('Pest', row.pest, isRejected),
        reentry: await settle('Re-entry period', row.reentry_period_text, isRejected),
        blind,
      },
    ],
  };
}

async function journey(sarvam, photo, name, ask) {
  console.log('\n1. Is the photo clear?');
  const { isReadable, problem, side } = await checkPhoto(sarvam, photo);
  console.log(`   ${isReadable ? 'Clear' : 'Not clear'}. Problem: ${problem}. It shows: ${side.replace('_', ' ')}.`);
  if (!isReadable) throw new Stop('Take the photo again, closer and in good light.');

  console.log('\n2. Reading the label...');
  const { reading, headings, boxes } = await readLabel(sarvam, photo, flags.lang);
  const { rows: checks } = checkTable({ rows: reading.uses, headings, boxes, ingredients: reading.active_ingredients }, [], wordsFrom());
  console.log(`   ${reading.uses.length} crop rows were read and checked.`);
  if (reading.uses.length === 0) throw new Stop('No crop row was found in this photo.');

  const index = await chooseRow(ask, reading.uses);
  const blind = await typeRow(ask, { row: reading.uses[index], headings, rejected: checks[index].rejected });
  console.log('\n5. The typed values stand. The checks on this row:');
  for (const [check, { status, reason }] of Object.entries(checks[index].checks)) console.log(`   ${check.padEnd(16)} ${status.padEnd(12)} ${reason}`);

  const from = { reading, headings, checks };
  const { speakable, missing } = Speakable.forVisit(from, await confirm(ask, from, index, blind));
  if (!speakable) throw new Stop(`Not confirmed. Still missing: ${missing.join(', ')}.`);

  console.log('\n7. Confirmed for this visit only.');
  // A leaflet has no diamond. "That is not on this label" would be wrong, because the front of the pack has one.
  const hasDanger = speakable.colour !== null || speakable.signalWord !== null;
  if (!hasDanger) console.log('   Danger level: not in this photo. Look at the front of the pack.');
  const language = offeredLanguages().find((offered) => offered.language === 'en');
  if (!language) throw new Stop('No review of the English text is recorded yet (SPEC R12).');
  const parts = [
    ...['product', ...(hasDanger ? ['danger'] : []), 'gear', 'waiting'].map((topic) => Speech.answer({ label: speakable, row: 0, topic, language })),
    Speech.fixed('aiVoice', language),
  ];
  for (const { text } of parts) console.log(`   ${text}`);
  console.log(`   On screen only: ${Speech.answer({ label: speakable, row: 0, topic: 'dose', language }).text}`);
  const sound = await speak(sarvam, parts);
  if (flags.mock) return console.log('   Mock run: no sound was saved.');
  const path = `private/out-speech-${name}.wav`;
  writeFileSync(path, sound);
  console.log(`   Saved. Listen to ${path}`);
}

if (positionals.length !== 1 || !['en', 'hi', 'te'].includes(flags.lang)) {
  console.log('Use: pnpm demo:label <image> [--lang en|hi|te] [--limit rupees] [--mock]');
  process.exit(2);
}
// Only a person may confirm a label. Piped answers could come from a program or an AI.
if (!flags.mock && !process.stdin.isTTY) {
  console.log('A person has to type at the keyboard. Nothing was sent.');
  process.exit(1);
}
const { ask, close } = asker();
let sarvam = null;
try {
  const photo = photoFrom(new Uint8Array(readFileSync(positionals[0])));
  sarvam = await connect({ isMock: flags.mock, limit: Number(flags.limit), usual: 2, most: 8.63, ask });
  if (sarvam) await journey(sarvam, photo, basename(positionals[0]).replace(/\.\w+$/, ''), ask);
} catch (error) {
  if (!(error instanceof Stop || error instanceof SarvamError || error.code === 'ENOENT')) throw error;
  console.log(`\nSTOPPED, and nothing was spoken. ${error.message}`);
  process.exitCode = 1;
} finally {
  close();
  if (sarvam) showCalls(sarvam);
}
