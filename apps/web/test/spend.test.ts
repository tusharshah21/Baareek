import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { checkSettings } from '../instrumentation.ts';
import { reserve } from '../server/spend.ts';

/** Does what add_spend does in daily_spend.sql. It is not a real database. */
function database(start = 0) {
  const spent: Record<string, number> = { '2026-12-27': start };
  let isDown = false;
  const calls: { url: string; headers: Record<string, string> }[] = [];
  vi.stubGlobal('fetch', (url: string, init: { headers: Record<string, string>; body: string }) => {
    calls.push({ url, headers: init.headers });
    if (isDown) return Promise.reject(new Error('down'));
    const { amount, most, on_day: day = '2026-12-27' } = JSON.parse(init.body) as { amount: number; most: number; on_day?: string };
    const now = spent[day] ?? 0;
    const isAllowed = amount <= 0 || now + amount <= most;
    if (isAllowed) spent[day] = Math.max(0, now + amount);
    return Promise.resolve(Response.json(isAllowed ? day : null));
  });
  return { spent, calls, stop: () => { isDown = true; } };
}
const asking = (phone: string, host = 'baareek.example') => new Request('http://x/', { headers: { host, 'x-forwarded-for': phone } });
const LIVE = { SARVAM_LIVE: 'yes', SARVAM_API_KEY: 'none', READING_SIGNING_KEY: 'a'.repeat(64) };
const DATABASE = { SUPABASE_URL: 'https://test.supabase.co', SUPABASE_SECRET_KEY: 'sb_secret_test' };
const set = (values: Record<string, string>) => { for (const [name, value] of Object.entries(values)) vi.stubEnv(name, value); };

beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => undefined); });
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the daily limit in the database', () => {
  beforeEach(() => { set({ ...LIVE, ...DATABASE }); });

  it('holds when the server has just started and remembers nothing', async () => {
    const { spent } = database(48);
    expect(await reserve(asking('a'), 3, 'photo')).toEqual({ refused: 'daily limit' });
    expect(spent['2026-12-27']).toBe(48);
  });

  it('cannot be passed by two calls at the same moment', async () => {
    const { spent } = database(45);
    const both = await Promise.all([reserve(asking('b'), 3, 'photo'), reserve(asking('c'), 3, 'photo')]);
    expect(both.filter((one) => 'refused' in one)).toHaveLength(1);
    expect(spent['2026-12-27']).toBe(48);
  });

  it('gives back what was not used, on the day it was taken from', async () => {
    const { spent } = database(10);
    const spend = await reserve(asking('d'), 3, 'photo');
    if ('refused' in spend) throw new Error('refused');
    await spend.finish(1.25);
    expect(spent).toEqual({ '2026-12-27': 11.25 });
  });

  it('sends the key only in the apikey header, to the address in the settings', async () => {
    const { calls } = database();
    await reserve(asking('e'), 1, 'sound');
    expect(calls[0]?.url).toBe('https://test.supabase.co/rest/v1/rpc/add_spend');
    expect(calls[0]?.headers).toEqual({ apikey: 'sb_secret_test', 'Content-Type': 'application/json' });
  });

  it('pays for nothing when the database does not answer, and keeps the highest price when it stops answering', async () => {
    const one = database();
    const spend = await reserve(asking('f'), 3, 'photo');
    one.stop();
    if ('refused' in spend) throw new Error('refused');
    await expect(spend.finish(1)).resolves.toBeUndefined();
    expect(one.spent['2026-12-27']).toBe(3);
    expect(await reserve(asking('g'), 3, 'photo')).toEqual({ refused: 'no answer' });
  });

  it('is not asked in practice mode', async () => {
    vi.stubEnv('SARVAM_LIVE', '');
    const { calls } = database();
    expect(await reserve(asking('h'), 3, 'photo')).toHaveProperty('finish');
    expect(calls).toEqual([]);
  });
});

describe('live mode without a database', () => {
  it('does not start on Vercel, or with only half of the settings', () => {
    set(LIVE);
    expect(() => { checkSettings(); }).not.toThrow();
    vi.stubEnv('VERCEL', '1');
    expect(() => { checkSettings(); }).toThrow('SUPABASE_URL');
    set(DATABASE);
    expect(() => { checkSettings(); }).not.toThrow();
    vi.stubEnv('SUPABASE_SECRET_KEY', '');
    expect(() => { checkSettings(); }).toThrow('SUPABASE_SECRET_KEY');
  });

  it.each(['READING_SIGNING_KEY', 'SARVAM_API_KEY'])('does not start without %s', (name) => {
    set({ ...LIVE, [name]: '' });
    expect(() => { checkSettings(); }).toThrow(name);
  });

  it('practice mode needs no settings here, and only the signing key on Vercel, where each copy would make its own', () => {
    set({ SARVAM_LIVE: '', READING_SIGNING_KEY: '' });
    expect(() => { checkSettings(); }).not.toThrow();
    vi.stubEnv('VERCEL', '1');
    expect(() => { checkSettings(); }).toThrow('READING_SIGNING_KEY');
    vi.stubEnv('READING_SIGNING_KEY', 'a'.repeat(64));
    expect(() => { checkSettings(); }).not.toThrow();
  });

  it.each(['localhost:3000', '127.0.0.1:3000', '192.168.1.5:3000', '10.0.0.2', '172.20.1.1:3000', '[::1]:3000'])('pays on this computer or the same Wi-Fi: %s', async (host) => {
    set(LIVE);
    expect(await reserve(asking(host, host), 1, 'photo')).toHaveProperty('finish');
  });

  it.each(['baareek.example', '8.8.8.8', '172.40.1.1', 'localhost.example.com', '192.168.1.5.example.com', '10.example.com', ''])('pays for nothing on any other address: %s', async (host) => {
    set(LIVE);
    expect(await reserve(asking(`x${host}`, host), 1, 'photo')).toEqual({ refused: 'no answer' });
  });
});

it('the SQL gives nothing to a stranger', () => {
  const sql = readFileSync(new URL('../server/daily_spend.sql', import.meta.url), 'utf8').replaceAll(/^--.*$/gm, '');
  expect(sql).toContain('enable row level security');
  expect(sql).toMatch(/revoke all on table public\.daily_spend from public, anon, authenticated/);
  expect(sql).toMatch(/revoke all on function public\.add_spend\(numeric, numeric, date\) from public, anon, authenticated/);
  expect([...sql.matchAll(/\bgrant\b[^;]*\bto (\w+);/g)].map(([, role]) => role)).toEqual(['service_role', 'service_role']);
  expect(sql).not.toMatch(/create policy|security definer/);
});

describe('settings', () => {
  it('0 stops the spending, and an empty or wrong setting gives the usual limit', async () => {
    const limitWith = async (value: string) => {
      vi.stubEnv('RUPEES_PER_DAY', value);
      vi.resetModules();
      return (await import('../server/sarvam.ts')).RUPEES_PER_DAY;
    };
    expect(await limitWith('0')).toBe(0);
    expect(await limitWith('20')).toBe(20);
    for (const wrong of ['', ' ', 'many', '-1']) expect(await limitWith(wrong)).toBe(50);
  });
  it('never writes the key in the log', async () => {
    set({ ...LIVE, ...DATABASE, SUPABASE_SECRET_KEY: 'sb_secret_one\nsecond_line' });
    expect(await reserve(asking('log'), 3, 'photo')).toEqual({ refused: 'no answer' });
    const written = vi.mocked(console.error).mock.calls.flat().join(' ');
    expect(written).toContain('Daily limit:');
    expect(written).not.toMatch(/sb_secret|second_line/);
  });
});
