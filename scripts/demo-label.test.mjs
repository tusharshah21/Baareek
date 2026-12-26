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

test('says that the danger level was not photographed, not that the label has none', () => {
  const { out } = demo(['1', ...RIGHT, ...ALL_MATCH]);
  assert.match(out, /Danger level: not in this photo/);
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
