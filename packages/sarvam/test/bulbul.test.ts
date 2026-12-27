import { ReviewedLanguage, Speech, type Language } from 'label-core';
import { describe, expect, it } from 'vitest';
import { soundPrice, speak } from '../src/bulbul.ts';
import { Sarvam } from '../src/client.ts';
import { BULBUL_REPLY, mockSarvam } from '../src/mock.ts';

const PATH = '/text-to-speech';
function setup(reply: object = BULBUL_REPLY) {
  const mock = mockSarvam({ [PATH]: reply });
  return { ...mock, sarvam: new Sarvam({ key: 'test-key-not-real', limit: 20, fetch: mock.fetch }) };
}
function reviewed(language: Language): ReviewedLanguage {
  const done = ReviewedLanguage.from({ language, reviewer: 'Test', date: '2026-12-26', emergency: true, distress: true, templates: true });
  if (!done) throw new Error('The review is not complete.');
  return done;
}
const en = (name: Parameters<typeof Speech.fixed>[0]) => Speech.fixed(name, reviewed('en'));

describe('speak', () => {
  it('sends the exact words, the model and the language', async () => {
    const { sarvam, sent } = setup();
    await speak(sarvam, [en('gearMinimum'), en('notice')]);
    expect([sent[0]?.path, sent[0]?.init.method]).toEqual([PATH, 'POST']);
    expect(JSON.parse(sent[0]?.init.body as string)).toMatchObject({
      model: 'bulbul:v4-flash',
      language_code: 'en-IN',
      text: 'Cover your skin, eyes, nose and mouth. This reads the label. It does not replace the label or an expert.',
      output_audio_codec: 'mp3',
    });
  });

  it('gives back the sound', async () => {
    const sound = await speak(setup().sarvam, [en('notice')]);
    expect([...sound.slice(0, 2)]).toEqual([0xff, 0xf3]);
    expect(sound).toHaveLength(44);
  });

  it('speaks more slowly only when asked, for the same price', async () => {
    const { sarvam, sent } = setup();
    await speak(sarvam, [en('notice')]);
    await speak(sarvam, [en('notice')], true);
    const paces = sent.map(({ init }) => (JSON.parse(init.body as string) as { pace?: number }).pace);
    expect(paces[0]).toBeUndefined();
    expect(paces[1]).toBeLessThan(1);
    expect(sarvam.spent).toBeCloseTo(soundPrice([en('notice')]) * 2);
  });

  it.each(['hi', 'te'] as const)('uses a voice made for %s', async (language) => {
    const { sarvam, sent } = setup();
    await speak(sarvam, [Speech.fixed('notice', reviewed(language))]);
    const body = JSON.parse(sent[0]?.init.body as string) as { language_code: string; speaker: string };
    expect(body.language_code).toBe(`${language}-IN`);
    expect(body.speaker).toContain(`_${language}_`);
  });

  it('refuses anything that did not come from the gate, before sending it', async () => {
    const { sarvam, sent } = setup();
    const copy = { text: 'Use 500 ml.', language: 'en' } as unknown as Speech;
    await expect(speak(sarvam, [en('notice'), copy])).rejects.toThrow('Speech');
    await expect(speak(sarvam, ['Use 500 ml.' as unknown as Speech])).rejects.toThrow('Speech');
    await expect(speak(sarvam, [])).rejects.toThrow('Speech');
    expect(sent).toHaveLength(0);
  });

  it('refuses two languages in one clip, and more than 2,500 characters', async () => {
    const { sarvam, sent } = setup();
    await expect(speak(sarvam, [en('notice'), Speech.fixed('notice', reviewed('hi'))])).rejects.toThrow('language');
    await expect(speak(sarvam, Array.from({ length: 60 }, () => en('notice')))).rejects.toThrow('2500');
    expect(sent).toHaveLength(0);
  });

  it.each([{ audios: [] }, { audios: ['not base64!'] }, { audios: ['aGVsbG8='] }, {}])('refuses a reply without one sound file %j', async (reply) => {
    await expect(speak(setup(reply).sarvam, [en('notice')])).rejects.toMatchObject({ code: 'bad reply' });
  });

  it.each([['a tag', 'ID3'], ['MPEG 1', '\xff\xfb'], ['MPEG 2', '\xff\xf3'], ['MPEG 2.5', '\xff\xe3']])('takes an MP3 that starts with %s', async (_, start) => {
    expect(await speak(setup({ audios: [btoa(`${start}more`)] }).sarvam, [en('notice')])).toHaveLength(start.length + 4);
  });

  it.each([['WAV', 'RIFF$\0\0\0WAVE'], ['AAC', '\xff\xf1more'], ['Ogg', 'OggSmore'], ['an MP3 that starts late', 'x\xff\xfbmore']])('refuses %s, because the page says that it is MP3', async (_, bytes) => {
    await expect(speak(setup({ audios: [btoa(bytes)] }).sarvam, [en('notice')])).rejects.toMatchObject({ code: 'bad reply' });
  });

  it('costs 2 rupees for a thousand characters, with GST', async () => {
    const { sarvam } = setup();
    await speak(sarvam, [en('aiVoice')]);
    expect(sarvam.calls).toMatchObject([{ what: 'speak' }]);
    expect(sarvam.spent).toBeCloseTo((25 * 2 * 1.18) / 1000, 8);
  });
});
