// Reads what the Hindi reader marked: pnpm review:hindi [file]
// It lists every line that is not marked OK or corrected, and stops if any are left. It changes no file and never records a reviewer: a person does that in text.ts.
import { existsSync, readFileSync } from 'node:fs';
import { FIXED_TEXT, SCREEN_TEXT, UNREVIEWED, VOICE_NAMES, WORD_LIST } from '../packages/label-core/src/index.ts';

const NOT_SPOKEN = ['notOnLabel', 'notice', 'notCheckedByArea'];
/** ponytail: the sentences with example numbers are only counted. Compare their words too if WORDING changes before the review is back. */
export const SENTENCES = 20;

/** The key and the Hindi of each spoken text, as the app has it now. */
export const textsNow = () => [
  ...Object.keys(FIXED_TEXT).filter((name) => !NOT_SPOKEN.includes(name)).map((name) => ['fixed.' + name, UNREVIEWED[name]?.hi ?? FIXED_TEXT[name].hi]),
  ...['back.tank', 'back.gear', 'back.waiting', 'back.shop', 'back.pest'].map((name) => ['screen.' + name, SCREEN_TEXT[name].hi.replace('{litres}', '15')]),
  ...[...WORD_LIST, ...VOICE_NAMES].map(({ kind, id, hi }) => ['word.' + kind + '.' + id, hi[0]]),
];

/** The cells of each line. A quoted cell may hold commas, quotes and new lines. */
function cellsOf(csv) {
  const rows = [[]];
  for (const [, quoted, plain, end] of csv.matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) {
    rows.at(-1).push((quoted?.replaceAll('""', '"') ?? plain).trim().normalize());
    if (end !== ',') rows.push([]);
  }
  return rows.filter((row) => row.some(Boolean));
}

function main(path) {
  const stop = (why) => { console.log(`${why}\nSTOPPED. Hindi stays off.`); process.exitCode = 1; };
  if (!existsSync(path)) return stop(`There is no file ${path}.`);
  const [header, ...lines] = cellsOf(readFileSync(path, 'utf8').replace(/^\p{Cf}/u, ''));
  const at = ['key', 'Hindi', 'OK', 'Correction'].map((name) => header?.indexOf(name) ?? -1);
  if (at.includes(-1)) return stop('The first line must have key, Hindi, OK and Correction, with commas between. In Excel, save it as "CSV UTF-8 (Comma delimited)".');

  const now = new Map(textsNow().map(([key, hindi]) => [key, hindi.trim().normalize()]));
  const numbers = (text) => (text.match(/\p{Nd}+/gu) ?? []).sort().join();
  const left = [], corrected = [];
  const seen = new Set();
  for (const line of lines) {
    const [key, hindi, ok, correction] = at.map((place) => line[place] ?? '');
    const isOk = /^ok$/i.test(ok);
    const why = seen.has(key) ? 'the line is there twice'
      : isOk && correction ? 'marked OK and corrected too, so it is not clear which one counts'
      : !isOk && ok ? `"${ok}" is not a clear mark. Write OK, or a correction`
      : !isOk && !correction ? 'no mark'
      : correction && numbers(correction) !== numbers(hindi) ? 'the correction has another number than the text'
      : now.has(key) && ![hindi, correction].includes(now.get(key)) ? 'the app has other words now, so this was not the text that was read'
      : !now.has(key) && !key.startsWith('sentence.') ? 'the app does not have this text'
      : null;
    seen.add(key);
    if (why) left.push([key, why, hindi]);
    else if (correction) corrected.push([key, hindi, correction]);
  }
  for (const [key, hindi] of now) if (!seen.has(key)) left.push([key, 'the line is missing in the file', hindi]);
  const sentences = [...seen].filter((key) => key.startsWith('sentence.')).length;
  if (sentences !== SENTENCES) left.push(['sentence', `${sentences} lines, and there must be ${SENTENCES}`, '']);

  console.log(`${lines.length} lines: ${corrected.length} corrected, ${left.length} left.`);
  for (const [key, why, hindi] of left) console.log(`\n${key}: ${why}\n   ${hindi}`);
  const toDo = corrected.filter(([key, , correction]) => now.get(key) !== correction);
  if (toDo.length > 0) console.log('\nCorrections:');
  for (const [key, hindi, correction] of toDo) console.log(`\n${key}\n   the file says: ${hindi}\n   now put in: ${correction}`);
  if (left.length > 0) return stop('');
  console.log('\nEvery line is OK or corrected. Nobody was recorded as a reviewer. The project owner does that in packages/label-core/src/text.ts, after the corrections are in and the tests pass.');
}

if (import.meta.main) main(process.argv[2] ?? 'private/review-hi-voice.csv');
