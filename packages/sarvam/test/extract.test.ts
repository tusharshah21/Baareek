import { checkTable, wordsFrom } from 'label-core';
import { describe, expect, it } from 'vitest';
import { Sarvam } from '../src/client.ts';
import { readLabel } from '../src/extract.ts';
import { EXTRACT_REPLY, MOCK_JOB, mockSarvam } from '../src/mock.ts';
import { photoFrom } from '../src/photo.ts';

const PNG = photoFrom(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]));

function setup(change: Record<string, unknown> = {}) {
  const mock = mockSarvam(change);
  const waits: number[] = [];
  const wait = (ms: number) => {
    waits.push(ms);
    return Promise.resolve();
  };
  return { ...mock, waits, sarvam: new Sarvam({ key: 'test-key-not-real', limit: 20, fetch: mock.fetch, wait }) };
}
const withResult = (result: object) => ({ [`${MOCK_JOB}/results`]: { ...EXTRACT_REPLY, result: { ...EXTRACT_REPLY.result, ...result } } });
const withStatus = (...states: string[]) => ({ [`${MOCK_JOB}/status`]: states.map((status) => ({ status })) });

describe('photoFrom', () => {
  it('knows JPEG and PNG by their bytes, not their name', () => {
    expect(PNG.type).toBe('image/png');
    expect(photoFrom(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])).type).toBe('image/jpeg');
  });

  it.each([[[]], [[0x25, 0x50, 0x44, 0x46]], [[0x3c, 0x73, 0x76, 0x67]]])('refuses anything else %j', (bytes) => {
    expect(() => photoFrom(new Uint8Array(bytes))).toThrow('JPEG or PNG');
  });
});

describe('what is sent to Extract', () => {
  it('has the photo, the schema as text, the instructions, the language and basic mode', async () => {
    const { sarvam, sent } = setup();
    await readLabel(sarvam, PNG, 'hi');
    const form = sent[0]?.init.body as FormData;
    expect(sent[0]).toMatchObject({ path: '/doc-ai/v1/job/extract', init: { method: 'POST' } });
    expect(JSON.parse(form.get('schema') as string)).toMatchObject({ type: 'object', properties: { heading_area: { type: 'string' } } });
    expect(form.get('instructions')).toContain('Never infer');
    expect([form.get('language'), form.get('mode')]).toEqual(['hi-IN', 'basic']);
    expect((form.get('file') as File).name).toBe('label.png');
  });

  it('leaves the model out, because naming one is refused', async () => {
    const { sarvam, sent } = setup();
    await readLabel(sarvam, PNG, null);
    const form = sent[0]?.init.body as FormData;
    expect([form.has('model'), form.has('language')]).toEqual([false, false]);
  });

  it('has a key that makes a repeated try the same job, and a new one for a new photo', async () => {
    const { sarvam, sent } = setup();
    await readLabel(sarvam, PNG, 'en');
    await readLabel(sarvam, PNG, 'en');
    const keys = sent.flatMap(({ init }) => new Headers(init.headers).get('idempotency-key') ?? []);
    expect(new Set(keys).size).toBe(2);
  });
});

describe('waiting for the job', () => {
  it('asks every 2 seconds until it is done', async () => {
    const { sarvam, waits } = setup(withStatus('pending', 'running', 'completed'));
    await readLabel(sarvam, PNG, 'en');
    expect(waits).toEqual([2000, 2000]);
  });

  it.each(['failed', 'rejected', 'partially_completed'])('does not use a job that is %s', async (state) => {
    const { sarvam, sent } = setup(withStatus(state));
    await expect(readLabel(sarvam, PNG, 'en')).rejects.toMatchObject({ code: 'job failed' });
    expect(sent.some(({ path }) => path.endsWith('/results'))).toBe(false);
  });

  it('gives up after 3 minutes', async () => {
    const { sarvam, waits } = setup(withStatus('running'));
    await expect(readLabel(sarvam, PNG, 'en')).rejects.toMatchObject({ code: 'no answer' });
    expect(waits.reduce((sum, ms) => sum + ms, 0)).toBe(180_000);
  });
});

describe('what comes back', () => {
  it('is the reading, the column headings and the place of each cell', async () => {
    const { sarvam } = setup();
    const label = await readLabel(sarvam, PNG, 'en');
    expect(label.reading.uses[0]).toMatchObject({ crop: 'Brinjal', formulation_dose_text: '200-300' });
    expect(label.headings).toEqual({ ai: 'g', formulation: 'g', water: 'Litre', waiting: 'days', reentry: null });
    expect(label.boxes[0]?.formulation_dose_text).toEqual({ top: 0.15, bottom: 0.156 });
    expect(label.boxes[0]).not.toHaveProperty('area_basis');
    expect(label.boxes[0]).not.toHaveProperty('reentry_period_text');
  });

  it('goes straight into the row checks', async () => {
    const { sarvam } = setup();
    const { reading, headings, boxes } = await readLabel(sarvam, PNG, 'en');
    const { rows } = checkTable({ rows: reading.uses, headings, boxes, ingredients: reading.active_ingredients }, [], wordsFrom());
    expect(rows.map(({ rejected }) => rejected)).toEqual([false, true]);
    expect(rows[0]?.checks).toMatchObject({ dose: { status: 'passed' }, strength: { status: 'passed' }, 'same line': { status: 'passed' } });
  });

  it('is missing when it is null, whatever the confidence says', async () => {
    const { sarvam } = setup(withResult({ formulation: null }));
    const label = await readLabel(sarvam, PNG, 'en');
    expect(EXTRACT_REPLY.annotations.brand_name.confidence).toBe(1);
    expect(label.reading.formulation).toBeNull();
    expect(JSON.stringify(label)).not.toContain('confidence');
  });

  it.each([{ uses: 'none' }, { uses: [{ crop: 5 }] }, { heading_water: 5 }])('is refused in the wrong shape %j', async (result) => {
    const { sarvam } = setup(withResult(result));
    await expect(readLabel(sarvam, PNG, 'en')).rejects.toMatchObject({ code: 'bad reply' });
  });

  it('is refused when the job number could change the address', async () => {
    const { sarvam, sent } = setup({ '/doc-ai/v1/job/extract': { job_id: '../../x' } });
    await expect(readLabel(sarvam, PNG, 'en')).rejects.toMatchObject({ code: 'bad reply' });
    expect(sent).toHaveLength(1);
  });

  it('still works when the places are missing or odd', async () => {
    const { sarvam } = setup({ [`${MOCK_JOB}/results`]: { ...EXTRACT_REPLY, annotations: { uses: 'none' } } });
    expect((await readLabel(sarvam, PNG, 'en')).boxes).toEqual([]);
  });

  it('costs one page, 1.18 rupees with GST', async () => {
    const { sarvam } = setup();
    await readLabel(sarvam, PNG, 'en');
    expect(sarvam.calls).toMatchObject([{ what: 'read the label', rupees: 1.18 }]);
  });
});
