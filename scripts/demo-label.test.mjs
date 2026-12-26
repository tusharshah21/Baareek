// Runs the whole journey against the mock, as a person would: node --test scripts/
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';

const folder = mkdtempSync(join(tmpdir(), 'label-'));
after(() => rmSync(folder, { recursive: true }));
const photo = join(folder, 'photo.png');
writeFileSync(photo, Buffer.from('89504e470d0a1a0a', 'hex'));

function demo(answers, { script = 'demo-label', args = [photo, '--mock'], env = {} } = {}) {
  const { stdout, stderr, status } = spawnSync(process.execPath, [`scripts/${script}.mjs`, ...args], { input: answers.join('\n') + '\n', encoding: 'utf8', env: { ...process.env, SARVAM_API_KEY: '', ...env } });
  assert.equal(stderr, '');
  return { out: stdout, status };
}
/** Not a key. It only has to be recognised if it is printed. */
const PLACEHOLDER = 'placeholder';
const RIGHT = ['200-300 g', 'per hectare', '500 L', '14 days'];
const ALL_MATCH = ['y', 'y', 'y', 'y', 'y', 'y', 'y', 'y'];

test('shows nothing the AI read about the dose until the person has typed it', () => {
  const { out } = demo(['1', '20-30 g', 'per hectare', '400 L', '7 days']);
  assert.match(out, /1\. Brinjal, Borer/);
  assert.match(out, /Look at the photo again for: dose, water, waiting\./);
  assert.doesNotMatch(out.replaceAll(/such as "[^"]*"/g, ''), /200|300|500|\b14\b|passed|failed|rejected/);
  assert.match(out, /STOPPED, and nothing was spoken/);
});

test('goes through the real gate, field by field', () => {
  const { out } = demo(['1', ...RIGHT, ...ALL_MATCH]);
  assert.match(out, /strength +passed/);
  assert.match(out, /7\. Confirmed for this visit only/);
});

test('says aloud that the danger level could not be found, not that the label has none', () => {
  const { out } = demo(['1', ...RIGHT, ...ALL_MATCH]);
  assert.match(out, /Danger level: not in this photo/);
  assert.match(out, /I could not find the danger level\. That does not mean it is safe\./);
  assert.doesNotMatch(out, /That is not on this label/);
});

test('one field that is not settled stops it', () => {
  const { out, status } = demo(['1', ...RIGHT, 'y', 'y', 'y', 'y', 'n', 'y', 'y', 'y']);
  assert.match(out, /Not confirmed\. Still missing: the protective gear list/);
  assert.doesNotMatch(out, /7\. /);
  assert.equal(status, 1);
});

test('a row that failed a check has to be typed twice, and its names typed too', () => {
  const twice = ['500-1000 g', 'per hectare', '500 L', '7 days'];
  const { out } = demo(['2', ...twice, ...twice, 'y', 'y', 'y', 'y', 'y', 'y', 'Thrips', 'x']);
  assert.match(out, /Look at the photo again for: dose, basis, water, waiting/);
  assert.match(out, /Still missing: crop\./);
});

test('shows the time and cost of each step', () => {
  const { out } = demo(['1', ...RIGHT, ...ALL_MATCH]);
  assert.match(out, /check the photo +\d+\.\d s +₹0\.04/);
  assert.match(out, /read the label +\d+\.\d s +₹1\.18/);
});

test('a live journey refuses typed values that do not come from a keyboard', () => {
  const { out, status } = demo(['yes', '1', ...RIGHT, ...ALL_MATCH], { args: [photo], env: { SARVAM_API_KEY: PLACEHOLDER } });
  assert.match(out, /A person has to type at the keyboard/);
  assert.doesNotMatch(out, /Type yes|1\. Is the photo clear/);
  assert.equal(status, 1);
});

for (const script of ['test-live']) {
  test(`${script} sends nothing without a yes`, () => {
    for (const reply of ['', 'no', 'y', 'yes please']) {
      const { out } = demo([reply], { script, args: [photo], env: { SARVAM_API_KEY: PLACEHOLDER } });
      assert.match(out, /Nothing was sent/);
      assert.doesNotMatch(out, new RegExp(PLACEHOLDER));
    }
  });
}

test('the live test reports clean crops and real photos apart', () => {
  const clean = join(folder, 'label-pdf-test-en.png');
  writeFileSync(clean, Buffer.from('89504e470d0a1a0a', 'hex'));
  const { out } = demo([], { script: 'test-live', args: [clean, photo, '--mock'] });
  assert.match(out, /Clean crops from PDF: 1 photo[^]*label-pdf-test-en[^]*2 rows, 1 rejected[^]*Real photos: 1 photo[^]*2 rows, 1 rejected/);
});

/** The mock label with some fields changed. Only a mock run reads it. */
const withLabel = (change) => ({ env: { MOCK_LABEL: JSON.stringify(change) } });
const USE = { crop: 'Brinjal', pest: 'Borer', ai_dose_text: '10-15', formulation_dose_text: '200-300', water_text: '500', area_basis: 'HA', waiting_period_text: '14', reentry_period_text: null };
const TECHNICAL = withLabel({ active_ingredients: [{ name: 'Testin technical', strength_text: '5.43% w/w' }] });
const CAUTION = /I am not sure about this label yet\. Treat it as dangerous/;

test('asks for the strength in the approved words', () => {
  const { out } = demo(['1', ...RIGHT, ...ALL_MATCH]);
  assert.match(out, /Strength printed beside the product name, for Testin: 5% w\/w\n +Type y if it matches, x if you cannot read it, n if this is not an active ingredient, or type what is printed\./);
});

test('a technical amount is not shown, y does not work, and copying it does not either', () => {
  const { out } = demo(['1', ...RIGHT, 'y', '5.43%', '5% SG', ...ALL_MATCH.slice(1)], TECHNICAL);
  const question = 'Strength printed beside the product name, for Testin. The AI read the amount from the composition list, so y does not work here. Type the strength from the photo, such as "20% EC", or x if you cannot read it, or n if this is not an active ingredient.';
  assert.equal(out.split(question).length - 1, 3);
  assert.doesNotMatch(out.replaceAll('5.43%\n', ''), /5\.43/);
  assert.match(out, /7\. Confirmed for this visit only/);
});

test('a strength that does not fit is asked again with the dose, once, and then the row is blocked', () => {
  const again = /The strength and the doses on this row do not fit each other\. One of them may be wrong\. Look at the photo and type both again\./g;
  const wrong = demo(['1', ...RIGHT, '50%', '50%', '200-300 g', 'per hectare', '200-300 g', 'per hectare', '500 L', '14 days']);
  assert.equal(wrong.out.match(again).length, 1);
  assert.match(wrong.out, CAUTION);
  assert.doesNotMatch(wrong.out, /7\. /);
  assert.equal(wrong.status, 1);

  const fixed = demo(['1', ...RIGHT, '50%', 'y', '200-300 g', 'per hectare', ...ALL_MATCH.slice(1)]);
  assert.equal(fixed.out.match(again).length, 1);
  assert.match(fixed.out, /7\. Confirmed for this visit only/);
});

test('says that the person corrected the AI, and which ingredient they removed', () => {
  const label = withLabel({ active_ingredients: [{ name: 'Testin', strength_text: '5%' }, { name: 'Lactose', strength_text: 'q.s.' }], uses: [{ ...USE, formulation_dose_text: '2000-3000' }] });
  const { out } = demo(['1', ...RIGHT, '200-300 g', 'y', 'n', 'y', 'y', 'y', 'y', 'Brinjal', 'Borer', 'x'], label);
  assert.match(out, /Record: the person corrected the dose that the AI read\./);
  assert.match(out, /Record: the person said this is not an active ingredient: Lactose\./);
});

test('a dose that differs with nothing to check it against needs a second person', () => {
  const { out, status } = demo(['1', '400 g', 'per hectare', '500 L', '14 days', '400 g', 'y'], withLabel({ uses: [{ ...USE, ai_dose_text: null }] }));
  assert.match(out, CAUTION);
  assert.equal(status, 1);
});

test('a row whose printed area cannot be right is blocked at once, with the caution and no value', () => {
  for (const water_text of ['2', '10ltr/tree']) {
    const { out, status } = demo(['1'], withLabel({ uses: [{ ...USE, water_text }] }));
    assert.match(out, /The printed area may be wrong\./);
    assert.match(out, CAUTION);
    assert.doesNotMatch(out, /4\. Look at the photo|200|tree|ltr/);
    assert.equal(status, 1);
  }
});

test('water typed for a tree blocks the row too', () => {
  const { out } = demo(['1', '200-300 g', 'per hectare', '10 L per tree', '14 days']);
  assert.match(out, CAUTION);
});

test('a blank water costs one field: the rest is typed once', () => {
  const blank = withLabel({ uses: [{ ...USE, water_text: null }] });
  const { out } = demo(['1', ...RIGHT, '500 L', 'y', 'y', 'y', 'y', 'y', 'Brinjal', 'Borer', 'y'], blank);
  const again = out.slice(out.indexOf('The AI could not read this field: water.'), out.indexOf('5. The typed values stand'));
  assert.match(again, /^The AI could not read this field: water\. Look at the photo and type it again\.\n/);
  assert.doesNotMatch(again, /nothing/i);
  assert.doesNotMatch(out, /Not settled/);
  assert.match(out, /Crop: a field on this row could not be read, so type it from the photo/);
  assert.match(out, /water +not read/);
  assert.match(out, /Record: the AI could not read the water, and the person typed it\./);
  assert.match(out, /7\. Confirmed for this visit only/);
});

test('names the unread field apart from the ones that differ', () => {
  const { out } = demo(['1', '20 g', 'per hectare', '500 L', '14 days'], withLabel({ uses: [{ ...USE, waiting_period_text: null }] }));
  assert.match(out, /The AI could not read this field: waiting\./);
  assert.match(out, /Not settled\. Look at the photo again for: dose\./);
});

test('words in the waiting column are recorded, and never spoken as "not on this label"', () => {
  const { out } = demo(['1', ...RIGHT.slice(0, 3), 'wet treatment', ...ALL_MATCH], withLabel({ uses: [{ ...USE, waiting_period_text: 'Wet slurry treatment' }] }));
  assert.match(out, /Record: the waiting column has words, not days: wet treatment\./);
  assert.match(out, /The label prints words here, not a number of days to wait before harvest\./);
  assert.doesNotMatch(out, /That is not on this label/);
});

test('a strength that does not fit cannot be escaped by saying that it cannot be read', () => {
  const label = withLabel({ uses: [{ ...USE, formulation_dose_text: '500-750' }] });
  const typed = ['500-750 g', 'per hectare', '500 L', '14 days'];
  const { out, status } = demo(['1', ...typed, ...typed, 'y', 'x', '500-750 g', 'per hectare', '500-750 g', 'per hectare', ...ALL_MATCH], label);
  assert.match(out, CAUTION);
  assert.doesNotMatch(out, /7\. Confirmed/);
  assert.equal(status, 1);
  const own = demo(['1', ...RIGHT, '50%', 'x', '200-300 g', 'per hectare', ...ALL_MATCH], withLabel({ active_ingredients: [{ name: 'Testin', strength_text: null }] }));
  assert.match(own.out, CAUTION);
});

test('shows where the unit of the re-entry period comes from', () => {
  const { out } = demo(['1', ...RIGHT, ...ALL_MATCH], withLabel({ heading_reentry_period: 'hours', uses: [{ ...USE, reentry_period_text: '2' }] }));
  assert.match(out, /Re-entry period: 2 \(unit from the column heading: hours\)/);
});

test('asks again when "n" is typed for what is printed', () => {
  const { out } = demo(['1', ...RIGHT, 'y', 'y', 'n', 'DANGER', 'y', 'y', 'y', 'y', 'y']);
  assert.equal(out.split('Signal word:').length - 1, 2);
  assert.match(out, /The label says: DANGER\./);
});

test('the live test also needs a person at the keyboard', () => {
  const { out } = demo(['yes'], { script: 'test-live', args: [photo], env: { SARVAM_API_KEY: PLACEHOLDER } });
  assert.match(out, /A person has to type at the keyboard\. Nothing was sent\./);
});
