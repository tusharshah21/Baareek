import { expect, test } from '@playwright/test';
import { phonePhoto } from './photo.ts';

const send = async (page: import('@playwright/test').Page, change: object = {}, headers = {}) => {
  await page.goto('/');
  return page.request.post('/api/read', { headers, multipart: { photo: await phonePhoto(page, 400, 300), side: 'table', ...change } });
};

test('reads a photo without showing a dose, and keeps nothing', async ({ page }) => {
  const reply = await send(page);
  expect(reply.status()).toBe(200);
  expect(reply.headers()['cache-control']).toBe('no-store');
  expect(await reply.text()).not.toMatch(/200-300|10-15|"500"|"14"/);
});

test('refuses a file that is not a photo, or is too large', async ({ page }) => {
  const pdf = { name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('%PDF-1.7') };
  expect(await (await send(page, { photo: pdf })).json()).toEqual({ problem: 'not a photo' });
  const large = await send(page, { photo: { ...pdf, buffer: Buffer.alloc(5_000_000) } });
  expect(large.status()).toBe(413);
});

test('refuses a reading that was changed', async ({ page }) => {
  const { sealed } = (await (await send(page)).json()) as { sealed: string };
  const changed = sealed.slice(0, 40) + (sealed[40] === 'A' ? 'B' : 'A') + sealed.slice(41);
  expect(await (await send(page, { side: 'front', sealed: changed })).json()).toEqual({ problem: 'start again' });
  expect((await send(page, { side: 'front', sealed })).status()).toBe(200);
});

test('refuses another site', async ({ page }) => {
  expect((await send(page, {}, { 'sec-fetch-site': 'cross-site' })).status()).toBe(403);
});

test('does not read a photo from a page that shows the other mode', async ({ page }) => {
  const reply = await send(page, { mode: 'live' });
  expect(reply.status()).toBe(409);
  expect(await reply.json()).toEqual({ problem: 'reload' });
  expect((await send(page, { mode: 'practice' })).status()).toBe(200);
});
