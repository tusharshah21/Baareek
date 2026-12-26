import { describe, expect, it } from 'vitest';
import { checkPhoto } from '../src/clef.ts';
import { Sarvam } from '../src/client.ts';
import { CLEF_REPLY, mockSarvam } from '../src/mock.ts';
import { photoFrom } from '../src/photo.ts';

const PNG = photoFrom(new Uint8Array([0x89, 0x50, 0x4e, 0x47]));
const PATH = '/v2/systemone';

function setup(answers: object = {}) {
  const mock = mockSarvam({ [PATH]: { ...CLEF_REPLY, answers: { ...CLEF_REPLY.answers, ...answers } } });
  return { ...mock, sarvam: new Sarvam({ key: 'test-key-not-real', limit: 20, fetch: mock.fetch }) };
}
const readable = (noul: number) => ({ readable: { type: 'noul', noul } });
const problem = (choice: string) => ({ problem: { type: 'choice', choice } });

describe('checkPhoto', () => {
  it('sends the photo itself, never a link, to clef', async () => {
    const { sarvam, sent } = setup();
    await checkPhoto(sarvam, PNG);
    const body = JSON.parse(sent[0]?.init.body as string) as { model: string; images: string[]; questions: Record<string, { type: string; instructions: string }> };
    expect([sent[0]?.path, sent[0]?.init.method, body.model]).toEqual([PATH, 'POST', 'clef']);
    expect(new Headers(sent[0]?.init.headers).get('content-type')).toBe('application/json');
    expect(body.images).toEqual(['data:image/png;base64,iVBORw==']);
    expect(Object.values(body.questions).every(({ instructions }) => instructions !== '')).toBe(true);
  });

  it('says that a sharp photo is readable, and which side it shows', async () => {
    expect(await checkPhoto(setup().sarvam, PNG)).toEqual({ isReadable: true, problem: 'none', side: 'leaflet' });
  });

  it.each(['blurry', 'dark'])('sends back a %s photo, even if the small print seems readable', async (choice) => {
    expect(await checkPhoto(setup(problem(choice)).sarvam, PNG)).toMatchObject({ isReadable: false, problem: choice });
  });

  // Phase 1: every sharp photo scored 0.54 or more. The dark front label was called fine, with 0.47.
  it.each([
    [0.5, true],
    [0.49, false],
  ])('reads a score of %d as readable: %s', async (score, isReadable) => {
    expect(await checkPhoto(setup(readable(score)).sarvam, PNG)).toMatchObject({ isReadable, problem: 'none' });
  });

  it.each([problem('fine'), readable(2), { side: { type: 'choice', choice: 'back' } }, { readable: null }])('refuses the wrong shape %j', async (answers) => {
    await expect(checkPhoto(setup(answers).sarvam, PNG)).rejects.toMatchObject({ code: 'bad reply' });
  });

  it('costs what it used, at 20 rupees for a million tokens, with GST', async () => {
    const { sarvam } = setup();
    await checkPhoto(sarvam, PNG);
    expect(sarvam.calls).toMatchObject([{ what: 'check the photo' }]);
    expect(sarvam.spent).toBeCloseTo((1520 * 20 * 1.18) / 1_000_000, 8);
  });
});
