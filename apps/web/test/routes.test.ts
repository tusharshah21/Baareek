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
