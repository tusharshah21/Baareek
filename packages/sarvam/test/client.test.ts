import { describe, expect, it } from 'vitest';
import { Sarvam, SarvamError } from '../src/client.ts';

const KEY = 'test-key-not-real';

/** Answers each request in turn, and keeps what was sent. The last answer repeats. */
function setup(answers: (() => Response)[], limit = 20) {
  const sent: { url: string; init: RequestInit }[] = [];
  const waits: number[] = [];
  const sarvam = new Sarvam({
    key: KEY,
    limit,
    fetch: (url, init = {}) => {
      sent.push({ url: url as string, init });
      const answer = answers[Math.min(sent.length, answers.length) - 1];
      return answer ? Promise.resolve(answer()) : Promise.reject(new TypeError('offline'));
    },
    wait: (ms) => {
      waits.push(ms);
      return Promise.resolve();
    },
  });
  return { sarvam, sent, waits };
}
const status = (code: number, body: unknown = {}, headers: Record<string, string> = {}) => () => Response.json(body, { status: code, headers });
const fine = status(200, { ok: true });
const failure = async (promise: Promise<unknown>): Promise<SarvamError> => {
  const error = await promise.then(() => null, (reason: unknown) => reason);
  if (!(error instanceof SarvamError)) throw new Error('It did not fail with a SarvamError.');
  return error;
};

describe('the key', () => {
  it('goes only into the header, and only to Sarvam', async () => {
    const { sarvam, sent } = setup([fine]);
    await sarvam.request('/x', { method: 'POST', body: 'hello' });
    expect(sent[0]?.url).toBe('https://api.sarvam.ai/x');
    expect(new Headers(sent[0]?.init.headers).get('api-subscription-key')).toBe(KEY);
    expect(sent[0]?.init.redirect).toBe('error');
  });

  it('cannot be printed by accident', async () => {
    const { sarvam } = setup([status(403, { error: { code: 'invalid_api_key_error', message: `bad key ${KEY}` } })]);
    const error = await failure(sarvam.request('/x'));
    expect(JSON.stringify(sarvam) + JSON.stringify(error) + String(error) + String(error.stack)).not.toContain(KEY);
    expect(Object.values(sarvam)).not.toContain(KEY);
  });

  it('is refused in a browser', () => {
    Object.assign(globalThis, { document: {} });
    try {
      expect(() => setup([fine])).toThrow('server');
    } finally {
      Reflect.deleteProperty(globalThis, 'document');
    }
  });

  it('must be there', () => {
    expect(() => new Sarvam({ key: ' ', limit: 20 })).toThrow('SARVAM_API_KEY');
  });
});

describe('errors', () => {
  it('stops at once when the credits have run out', async () => {
    const { sarvam, sent, waits } = setup([status(402, { error: { code: 'insufficient_quota_error' } }), fine]);
    expect(await failure(sarvam.request('/x'))).toMatchObject({ code: 'no credits', status: 402 });
    expect([sent.length, waits.length]).toEqual([1, 0]);
  });

  it.each([429, 503])('tries again after %i, waiting longer each time', async (code) => {
    const { sarvam, sent, waits } = setup([status(code), status(code), status(code), fine]);
    expect(await sarvam.request('/x')).toEqual({ ok: true });
    expect(sent).toHaveLength(4);
    expect(waits).toEqual([1000, 2000, 4000]);
  });

  it.each([429, 503])('gives up after 4 tries of %i', async (code) => {
    const { sarvam, sent } = setup([status(code)]);
    expect(await failure(sarvam.request('/x'))).toMatchObject({ code: 'busy', status: code });
    expect(sent).toHaveLength(4);
  });

  it('waits as long as Sarvam asks, but never more than a minute', async () => {
    const { sarvam, waits } = setup([status(429, {}, { 'retry-after': '7' }), status(429, {}, { 'retry-after': '900' }), status(429, {}, { 'retry-after': 'soon' }), fine]);
    await sarvam.request('/x');
    expect(waits).toEqual([7000, 60_000, 4000]);
  });

  it.each([400, 401, 403, 404, 413, 422, 500])('does not repeat a %i', async (code) => {
    const { sarvam, sent } = setup([status(code, { error: { code: 'some_code' } }), fine]);
    const error = await failure(sarvam.request('/x'));
    expect(error).toMatchObject({ code: 'refused', status: code });
    expect(error.message).toContain('some_code');
    expect(sent).toHaveLength(1);
  });

  it('reads the error code of a Document AI reply', async () => {
    const { sarvam } = setup([status(400, { code: 'MODEL_INVALID', error: true })]);
    expect((await failure(sarvam.request('/x'))).message).toContain('MODEL_INVALID');
  });

  it('reports a lost connection, without repeating a request that may have been charged', async () => {
    const { sarvam, sent } = setup([]);
    expect(await failure(sarvam.request('/x'))).toMatchObject({ code: 'no answer', status: null });
    expect(sent).toHaveLength(1);
  });

  it('reports a reply that is not JSON', async () => {
    const { sarvam } = setup([() => new Response('<html>')]);
    expect(await failure(sarvam.request('/x'))).toMatchObject({ code: 'bad reply' });
  });
});

describe('time and cost', () => {
  it('records each step with GST', async () => {
    const { sarvam } = setup([fine]);
    expect(await sarvam.step('read', 5, () => Promise.resolve({ value: 'done', price: 1 }))).toBe('done');
    expect(sarvam.calls).toEqual([{ what: 'read', seconds: expect.any(Number) as number, rupees: 1.18 }]);
    expect(sarvam.spent).toBe(1.18);
  });

  it('counts a failed step at its highest price, because it may have been charged', async () => {
    const { sarvam } = setup([fine]);
    await failure(sarvam.step('read', 2, () => Promise.reject(new SarvamError('busy', null, 'x'))));
    expect(sarvam.spent).toBe(2.36);
  });

  it('refuses a step that could pass the limit, before sending it', async () => {
    const { sarvam } = setup([fine], 2);
    let isSent = false;
    const send = () => {
      isSent = true;
      return Promise.resolve({ value: null, price: 1 });
    };
    expect(await failure(sarvam.step('read', 1.7, send))).toMatchObject({ code: 'over budget' });
    expect([isSent, sarvam.spent]).toEqual([false, 0]);
    await sarvam.step('read', 1, send);
    expect(await failure(sarvam.step('read', 1, send))).toMatchObject({ code: 'over budget' });
  });

  it('counts steps that are still running', async () => {
    const { sarvam } = setup([fine], 2);
    const one = sarvam.step('one', 1, () => Promise.resolve({ value: 1, price: 1 }));
    expect(await failure(sarvam.step('two', 1, () => Promise.resolve({ value: 2, price: 1 })))).toMatchObject({ code: 'over budget' });
    await one;
  });

  it.each([0, -1, 20.01, Number.NaN, Infinity])('refuses a limit of %d', (limit) => {
    expect(() => setup([fine], limit)).toThrow('20');
  });
});

it('starts nothing more after it was stopped, so that no call comes after the count', async () => {
  const { sarvam } = setup([fine]);
  let isRun = false;
  sarvam.stop();
  expect((await failure(sarvam.step('late', 1, () => { isRun = true; return Promise.resolve({ value: 1, price: 1 }); }))).code).toBe('over budget');
  expect([isRun, sarvam.mostSpent]).toEqual([false, 0]);
});
