import * as core from 'label-core';
import { expect, it, vi } from 'vitest';

/** Hindi as it will be when a native speaker has checked what is spoken, and nobody has checked the screens. */
vi.mock('label-core', async (load) => {
  const real = await load<typeof core>();
  const hindi = real.ReviewedLanguage.from({ language: 'hi', reviewer: 'Test', date: '2026-12-27', emergency: true, distress: true, templates: true });
  return { ...real, offeredLanguages: () => [...real.offeredLanguages(), ...(hindi ? [hindi] : [])] };
});
vi.mock('next/server', () => ({ after: () => undefined }));
const { POST } = await import('../app/api/speak/route.ts');
const { openSample } = await import('../server/sample.ts');

const ask = (body: object) => POST(new Request('http://localhost/api/speak', { method: 'POST', body: JSON.stringify(body) }));

it('a Hindi voice says the label that was checked on English screens, and the words can be shown', async () => {
  const { sample } = await openSample({ language: 'en' });
  if (!sample) throw new Error('no sample');
  const about = { sealed: sample.label.sealed, visit: sample.visit, language: 'hi', say: 'waiting' };
  expect((await ask(about)).headers.get('Content-Type')).toBe('audio/mpeg');
  const { words } = (await (await ask({ ...about, asWords: true })).json()) as { words: string };
  expect(words).toMatch(/^Brinjal में Borer के लिए: .*14 दिन/);
  const all = (await (await ask({ ...about, say: 'summary', asWords: true })).json()) as { words: string };
  expect(all.words).toContain(core.FIXED_TEXT.gearMinimum.hi);
  expect(all.words).toContain(words);
});

it('words are never given for a language that nobody checked, or for a label that nobody checked', async () => {
  expect((await ask({ say: 'emergency', language: 'te', asWords: true })).status).toBe(400);
  expect((await ask({ say: 'dose', language: 'hi', asWords: true })).status).toBe(400);
});
