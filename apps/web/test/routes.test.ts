import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** What the routes leave for after the reply. */
const later: (() => unknown)[] = [];
vi.mock('next/server', () => ({ after: (work: () => unknown) => { later.push(work); } }));
const { POST: speakPost } = await import('../app/api/speak/route.ts');
const { POST: askPost } = await import('../app/api/ask/route.ts');
const { limits, MOST_FOR_ONE_QUESTION, RUPEES_PER_DAY } = await import('../server/sarvam.ts');
const spend = await import('../server/spend.ts');

const sound = (say: string) => speakPost(new Request('http://localhost/api/speak', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ say, language: 'en' }) }));

describe('the sound of the safety cards', () => {
  beforeEach(() => { later.length = 0; });
  afterEach(() => { vi.restoreAllMocks(); });

  it.each(['emergency', 'distress'])('%s is made once, and plays again when a limit is used up', async (say) => {
    const first = await sound(say);
    expect(first.status).toBe(200);
    const bytes = await first.arrayBuffer();
    vi.spyOn(limits, 'start').mockReturnValue('daily limit');
    const again = await sound(say);
    expect(again.status).toBe(200);
    expect(await again.arrayBuffer()).toEqual(bytes);
    expect((await sound('mixing')).status).toBe(429);
  });
});

it('the reply about a question does not wait for the money to be counted', async () => {
  const finish = vi.fn(() => Promise.resolve());
  vi.spyOn(spend, 'reserve').mockResolvedValue({ finish });
  expect(MOST_FOR_ONE_QUESTION).toBeLessThan(RUPEES_PER_DAY);
  later.length = 0;
  const form = new FormData();
  form.set('clip', new Blob([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1])]));
  form.set('about', JSON.stringify({ language: 'en', sealed: 'old', visit: {} }));
  form.set('mode', 'practice');
  await askPost(new Request('http://localhost/api/ask', { method: 'POST', body: form }));
  expect(finish).not.toHaveBeenCalled();
  for (const work of later) await work();
  expect(finish).toHaveBeenCalledOnce();
});

describe('the made-up label when the app is live', () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it('plays the real voice, takes a real question, and sends real times', async () => {
    vi.stubEnv('SARVAM_LIVE', 'yes');
    vi.stubEnv('SARVAM_API_KEY', 'not a key');
    vi.stubEnv('READING_SIGNING_KEY', 'a'.repeat(64));
    vi.restoreAllMocks();
    const { mockSarvam, PRISM_REPLY } = await import('sarvam');
    const mock = mockSarvam({ '/v2/systemone': PRISM_REPLY });
    const send = vi.spyOn(globalThis, 'fetch').mockImplementation(mock.fetch);
    const { openSample } = await import('../server/sample.ts');
    const { sample } = await openSample({});
    if (!sample) throw new Error('no sample');
    expect(send).not.toHaveBeenCalled();
    const visit = { sealed: sample.label.sealed, visit: sample.visit, language: 'en' };

    const heard = await speakPost(new Request('http://localhost/api/speak', { method: 'POST', headers: { host: 'localhost' }, body: JSON.stringify({ ...visit, say: 'dose' }) }));
    expect(heard.status).toBe(200);
    expect(heard.headers.get('Server-Timing')).toMatch(/^bulbul;dur=\d+$/);
    expect(send).toHaveBeenCalledWith(expect.stringMatching(/\/text-to-speech$/), expect.anything());

    const form = new FormData();
    form.set('clip', new Blob([new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 1])]));
    form.set('about', JSON.stringify(visit));
    form.set('mode', 'live');
    const answered = await askPost(new Request('http://localhost/api/ask', { method: 'POST', headers: { host: 'localhost' }, body: form }));
    expect(await answered.json()).toMatchObject({ next: 'answer', say: 'dose' });
    expect(answered.headers.get('Server-Timing')).toMatch(/saaras;dur=\d+/);
    expect(answered.headers.get('Server-Timing')).not.toContain('practice');
  });
});

describe('the times in the log', () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it('name each step, and hold no words, no key and no address', async () => {
    vi.restoreAllMocks();
    for (const [name, value] of Object.entries({ SARVAM_LIVE: 'yes', SARVAM_API_KEY: 'sarvam-secret', READING_SIGNING_KEY: 'a'.repeat(64), SUPABASE_URL: 'https://test.supabase.co', SUPABASE_SECRET_KEY: 'sb_secret_test' })) vi.stubEnv(name, value);
    const { mockSarvam } = await import('sarvam');
    const mock = mockSarvam({});
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, init) => (url === 'https://test.supabase.co/rest/v1/rpc/add_spend' ? Promise.resolve(Response.json('2026-12-27')) : mock.fetch(url, init)));
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const reply = await speakPost(new Request('http://localhost/api/speak', { method: 'POST', headers: { 'x-forwarded-for': '203.0.113.7' }, body: JSON.stringify({ say: 'mixing', language: 'en' }) }));
    expect(reply.status).toBe(200);
    const lines = info.mock.calls.map((line) => line.join(' '));
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^Time: Supabase \d+ ms$/);
    expect(lines[1]).toMatch(/^Time: sound, bulbul \d+ ms, whole \d+ ms, \d+ KB, server awake \d+ s$/);
  });

  it('are not written in practice', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    expect((await sound('ranking')).status).toBe(200);
    expect(info).not.toHaveBeenCalled();
  });
});

it('the reply about a photo does not wait for the money to be counted', async () => {
  const { POST: readPost } = await import('../app/api/read/route.ts');
  const finish = vi.fn(() => Promise.resolve());
  vi.spyOn(spend, 'reserve').mockResolvedValue({ finish });
  later.length = 0;
  const form = new FormData();
  form.set('photo', new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0])]));
  form.set('side', 'table');
  form.set('mode', 'practice');
  const reply = await readPost(new Request('http://localhost/api/read', { method: 'POST', headers: { 'content-length': '500' }, body: form }));
  expect(reply.status).toBe(200);
  expect(finish).not.toHaveBeenCalled();
  for (const work of later) await work();
  expect(finish).toHaveBeenCalledOnce();
  vi.restoreAllMocks();
});
