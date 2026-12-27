// One label from photo to voice, in the terminal: pnpm demo:label <image> [--lang en|hi|te] [--limit rupees] [--mock]
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parseArgs } from 'node:util';
import { BLOCKED, BlindRow, Speakable, Speech, checkTable, checkTyped, forBlindEntry, isTechnical, isTechnicalAmount, namesOtherBasis, notRead, offeredLanguages, parseTime, recheckStrength, shownName, wordsFrom } from '../packages/label-core/src/index.ts';
import { SarvamError, checkPhoto, photoFrom, readLabel, speak } from '../packages/sarvam/src/index.ts';
import { asker, connect, rupees, showCalls } from './live.mjs';

const { values: flags, positionals } = parseArgs({
  allowPositionals: true,
  options: { mock: { type: 'boolean', default: false }, lang: { type: 'string', default: 'en' }, limit: { type: 'string', default: '20' } },
});

/** Ends the journey early. Nothing is spoken. */
class Stop extends Error {}
/** Nobody can confirm this row. The person hears the caution. */
class Blocked extends Error {}

const QUESTIONS = {
  dose: 'Dose of the product, with its unit, such as "200-300 ml":',
  basis: 'What that dose is for, such as "per hectare" or "per 10 litres":',
  water: 'Water and its area, such as "500 L per hectare", or "nothing printed":',
  waiting: 'Days from the last spray to harvest, such as "14 days", or "nothing printed":',
};
/** For a field the AI could not read. They do not suggest that nothing is printed. */
const NOT_READ = { water: 'Water, as the photo shows it:', waiting: 'Days from the last spray to harvest, as the photo shows it:' };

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

/** Asks for the fields, then again for any that are not settled. Every typing is kept in `typings`. */
async function typeRow(ask, typings, reading, fields = Object.keys(QUESTIONS)) {
  const unread = notRead(reading.row);
  let questions = QUESTIONS;
  for (;;) {
    if (fields.length > 0) {
      const typing = { ...typings.at(-1) };
      for (const field of fields) typing[field] = await answer(ask, questions[field]);
      typings.push(typing);
    }
    if (namesOtherBasis(typings.at(-1).water)) throw new Blocked('The water is not for an area, so the dose may not be either.');
    const { row, again } = BlindRow.compare(typings, reading);
    if (row) return row;
    const differs = again.filter((field) => !unread.includes(field));
    if (differs.length > 0) console.log(`   Not settled. Look at the photo again for: ${differs.join(', ')}.`);
    for (const field of again.filter((one) => unread.includes(one))) console.log(`   The AI could not read this field: ${field}. Look at the photo and type it again.`);
    questions = { ...QUESTIONS, ...Object.fromEntries(unread.map((field) => [field, NOT_READ[field]])) };
    fields = again;
  }
}

/** The approved questions. A technical amount is never shown. */
async function askStrengths(ask, ingredients) {
  const answers = [];
  for (const item of ingredients) {
    const name = shownName(item.name) ?? 'the ingredient';
    const isFromList = isTechnical(item);
    const question = isFromList
      ? `Strength printed beside the product name, for ${name}. The AI read the amount from the composition list, so y does not work here. Type the strength from the photo, such as "20% EC", or x if you cannot read it, or n if this is not an active ingredient.`
      : `Strength printed beside the product name, for ${name}: ${item.strength_text ?? '(nothing read)'}\n   Type y if it matches, x if you cannot read it, n if this is not an active ingredient, or type what is printed.`;
    for (;;) {
      const text = await answer(ask, question);
      const choice = { y: 'matches', x: 'cannot read', n: 'not active' }[text.toLowerCase()];
      if (choice === 'matches' && isFromList) continue;
      if (!choice && (text === '' || isTechnical({ name: null, strength_text: text }) || isTechnicalAmount(text, ingredients))) continue;
      answers.push(choice ? { choice } : { choice: 'fixed', text });
      break;
    }
  }
  return answers;
}

/** The strengths, and the typed dose checked with them. One more try for both when they do not fit. */
async function settleStrength(ask, from, index, typings, firstBlind) {
  const reading = (strengths) => ({ row: from.reading.uses[index], headings: from.headings, rejected: recheckStrength(from, strengths).checks[index].rejected });
  console.log('\n6. Check each of these against the photo.');
  let strengths = await askStrengths(ask, from.reading.active_ingredients);
  let again = [];
  if (checkTyped(from, index, firstBlind, strengths).status === 'failed') {
    console.log('   The strength and the doses on this row do not fit each other. One of them may be wrong. Look at the photo and type both again.');
    strengths = await askStrengths(ask, from.reading.active_ingredients);
    again = ['dose', 'basis'];
  }
  const blind = await typeRow(ask, typings, reading(strengths), again);
  const { status, needsPerson } = checkTyped(from, index, blind, strengths);
  if (status === 'failed') throw new Blocked('The strength and the doses on this row still do not fit each other.');
  if (needsPerson || (again.length > 0 && status !== 'passed')) throw new Blocked('No check could settle the typed dose. It needs a second person.');
  return { strengths, blind };
}

/** One answer for each critical field (SPEC R3). */
async function confirm(ask, from, index, { strengths, blind }) {
  console.log('   For the rest: type y if it matches, x if you cannot read it, or type what is printed.');
  const { reading } = from;
  const isRejected = recheckStrength(from, strengths).checks[index].rejected;
  const row = reading.uses[index];
  const reentryUnit = parseTime(row.reentry_period_text, null).why === 'unit missing' ? ` (unit from the column heading: ${from.headings.reentry ?? 'none'})` : '';
  const why = isRejected ? 'this row failed a check' : notRead(row).length > 0 ? 'a field on this row could not be read' : null;
  const settle = async (name, read, hide = false) => {
    let text;
    do text = await answer(ask, hide ? `${name}: ${why}, so type it from the photo, or x:` : `${name}: ${read ?? '(nothing read)'}`);
    while (/^no?$/i.test(text));
    if (text.toLowerCase() === 'y') return { choice: 'matches' };
    return text.toLowerCase() === 'x' ? { choice: 'cannot read' } : { choice: 'fixed', text };
  };
  return {
    strengths,
    formulation: await settle('Formulation', reading.formulation),
    signalWord: await settle('Signal word', reading.signal_word),
    colour: await settle('Diamond colour', reading.triangle_colour),
    isGearListComplete: (await answer(ask, `Is this the whole list of protective gear? ${reading.protective_gear.join('; ') || '(nothing read)'} (y or n)`)).toLowerCase() === 'y',
    rows: [
      {
        index,
        crop: await settle('Crop', row.crop, why !== null),
        pest: await settle('Pest', row.pest, why !== null),
        reentry: await settle('Re-entry period', row.reentry_period_text && row.reentry_period_text + reentryUnit, isRejected),
        blind,
      },
    ],
  };
}

/** Only English is spoken: it is the one reviewed language so far (SPEC R12). */
function reviewedEnglish() {
  const language = offeredLanguages().find((offered) => offered.language === 'en');
  if (!language) throw new Stop('No review of the English text is recorded yet (SPEC R12).');
  return language;
}

async function say(sarvam, name, parts) {
  for (const { text } of parts) console.log(`   ${text}`);
  const sound = await speak(sarvam, parts);
  if (flags.mock) return console.log('   Mock run: no sound was saved.');
  const path = `private/out-speech-${name}.mp3`;
  writeFileSync(path, sound);
  console.log(`   Saved. Listen to ${path}`);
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
  if (checks[index].blocked) throw new Blocked(checks[index].blocked);
  console.log('\n4. Look at the photo and type what is printed.');
  const typings = [];
  const firstBlind = await typeRow(ask, typings, { row: reading.uses[index], headings, rejected: checks[index].rejected });
  console.log('\n5. The typed values stand. The checks on this row:');
  const unread = notRead(reading.uses[index]).map((field) => (field === 'water' ? 'water' : 'waiting period'));
  for (const [check, { status, reason }] of Object.entries(checks[index].checks)) console.log(`   ${check.padEnd(16)} ${(unread.includes(check) ? 'not read' : status).padEnd(12)} ${reason}`);

  const from = { reading, headings, checks };
  const settled = await settleStrength(ask, from, index, typings, firstBlind);
  const { speakable, missing } = Speakable.forVisit(from, await confirm(ask, from, index, settled));
  if (Object.values(BLOCKED).some((reason) => missing.includes(reason))) throw new Blocked(`It needs ${missing.join(', ')}.`);
  if (!speakable) throw new Stop(`Not confirmed. Still missing: ${missing.join(', ')}.`);

  console.log('\n7. Confirmed for this visit only.');
  if (speakable.colour === null && speakable.signalWord === null) console.log('   Danger level: not in this photo. Look at the front of the pack.');
  const { correctedDose, notActive, filledIn } = speakable.record;
  if (correctedDose.length > 0) console.log('   Record: the person corrected the dose that the AI read.');
  for (const ingredient of notActive) console.log(`   Record: the person said this is not an active ingredient: ${ingredient ?? '(no name read)'}.`);
  for (const { field } of filledIn) console.log(`   Record: the AI could not read the ${field === 'water' ? 'water' : 'waiting period'}, and the person typed it.`);
  const [words] = speakable.record.words;
  if (words.water) console.log(`   Record: the water column has words, not an amount: ${words.water}.`);
  if (words.waiting) console.log(`   Record: the waiting column has words, not days: ${words.waiting}.`);
  if (words.reentry) console.log(`   Record: the re-entry period is printed in words: ${words.reentry}.`);
  const language = reviewedEnglish();
  const parts = [
    ...['product', 'danger', 'gear', 'waiting'].map((topic) => Speech.answer({ label: speakable, row: 0, topic, language })),
    Speech.fixed('aiVoice', language),
  ];
  console.log(`   On screen only: ${Speech.answer({ label: speakable, row: 0, topic: 'dose', language }).text}`);
  await say(sarvam, name, parts);
}

if (positionals.length !== 1 || !['en', 'hi', 'te'].includes(flags.lang)) {
  console.log('Use: pnpm demo:label <image> [--lang en|hi|te] [--limit rupees] [--mock]');
  process.exit(2);
}
const { ask, close } = asker();
let sarvam = null;
try {
  const photo = photoFrom(new Uint8Array(readFileSync(positionals[0])));
  sarvam = await connect({ isMock: flags.mock, limit: Number(flags.limit), usual: 2, most: 8.63, ask });
  const name = basename(positionals[0]).replace(/\.\w+$/, '');
  try {
    if (sarvam) await journey(sarvam, photo, name, ask);
  } catch (error) {
    if (!(error instanceof Blocked)) throw error;
    console.log(`\nBLOCKED. ${error.message} Nobody can confirm this row by typing it.`);
    const language = reviewedEnglish();
    await say(sarvam, name, [Speech.fixed('caution', language), Speech.fixed('aiVoice', language)]);
    process.exitCode = 1;
  }
} catch (error) {
  if (!(error instanceof Stop || error instanceof SarvamError || error.code === 'ENOENT')) throw error;
  console.log(`\nSTOPPED, and nothing was spoken. ${error.message}`);
  process.exitCode = 1;
} finally {
  close();
  if (sarvam) showCalls(sarvam);
}
