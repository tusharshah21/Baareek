// Real calls to Sarvam: pnpm test:live [images] [--limit rupees] [--mock]. Without images it takes every label photo in private/.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parseArgs } from 'node:util';
import { Speech, checkTable, offeredLanguages, wordsFrom } from '../packages/label-core/src/index.ts';
import { SarvamError, checkPhoto, photoFrom, readLabel, speak } from '../packages/sarvam/src/index.ts';
import { asker, connect, showCalls } from './live.mjs';

const { values: flags, positionals } = parseArgs({
  allowPositionals: true,
  options: { mock: { type: 'boolean', default: false }, limit: { type: 'string', default: '20' } },
});
const photos = positionals.length > 0 ? positionals : readdirSync('private').filter((name) => /^label-.*\.(png|jpe?g)$/i.test(name)).map((name) => `private/${name}`);
const isClean = (path) => basename(path).startsWith('label-pdf-');

async function tryPhoto(sarvam, path) {
  const name = basename(path).replace(/\.\w+$/, '');
  const lang = /-(en|hi|te)$/.exec(name)?.[1] ?? null;
  const photo = photoFrom(new Uint8Array(readFileSync(path)));
  const clear = await checkPhoto(sarvam, photo);
  const { reading, headings, boxes } = await readLabel(sarvam, photo, lang);
  const { rows } = checkTable({ rows: reading.uses, headings, boxes, ingredients: reading.active_ingredients }, [], wordsFrom());
  const [check, read] = sarvam.calls.slice(-2);
  console.log(`   ${name}: ${clear.isReadable ? 'clear' : 'not clear'} (${clear.problem}, ${clear.side}), ${rows.length} rows, ${rows.filter(({ rejected }) => rejected).length} rejected`);
  console.log(`      headings: ${JSON.stringify(headings)}`);
  console.log(`      check ${check.seconds.toFixed(1)} s, read ${read.seconds.toFixed(1)} s`);
  if (!flags.mock) writeFileSync(`private/out-live-${name}.json`, JSON.stringify({ clear, reading, headings, boxes, rows, calls: [check, read] }, null, 1));
}

const { ask, close } = asker();
const sarvam = await connect({ isMock: flags.mock, limit: Number(flags.limit), usual: photos.length * 1.25 + 0.1, most: photos.length * 2.73 + 0.2, ask });
if (sarvam) {
  try {
    for (const [title, group] of [['Clean crops from PDF', photos.filter(isClean)], ['Real photos', photos.filter((path) => !isClean(path))]]) {
      console.log(`\n${title}: ${group.length} photo${group.length === 1 ? '' : 's'}`);
      for (const path of group) {
        try {
          await tryPhoto(sarvam, path);
        } catch (error) {
          if (!(error instanceof SarvamError) || ['no credits', 'over budget'].includes(error.code)) throw error;
          console.log(`   ${basename(path)}: FAILED. ${error.message}`);
          process.exitCode = 1;
        }
      }
    }
    for (const language of offeredLanguages()) {
      const sound = await speak(sarvam, [Speech.fixed('gearMinimum', language), Speech.fixed('aiVoice', language)]);
      if (!flags.mock) writeFileSync(`private/out-live-speech-${language.language}.mp3`, sound);
      console.log(`\nSpoken in ${language.language}: ${sound.length} bytes`);
    }
    if (offeredLanguages().length === 0) console.log('\nNothing was spoken: no language has a recorded review (SPEC R12).');
  } catch (error) {
    if (!(error instanceof SarvamError)) throw error;
    console.log(`\nSTOPPED. ${error.message}`);
    process.exitCode = 1;
  }
  showCalls(sarvam);
}
close();
