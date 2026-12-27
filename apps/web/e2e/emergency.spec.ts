import { expect, test } from '@playwright/test';
import { expectGoodScreen } from './look.ts';
import { takePhoto } from './photo.ts';
import { press, title, toRow } from './steps.ts';

const card = (page: import('@playwright/test').Page) => page.getByRole('dialog', { name: 'Emergency' });
const TALK = 'I am sorry you are going through this. You are not alone. Please talk to someone now. Call Tele MANAS on 14416, at any time. If you are in danger right now, call 112. Stay with someone you trust.';

test('someone to talk to: the approved words, two calls, and nothing about any product', async ({ page }) => {
  await toRow(page);
  await press(page, 'Emergency');
  await press(page, 'I need to talk to someone');
  const talk = page.getByRole('dialog', { name: 'You are not alone' });
  await expect(talk).toContainText(TALK);
  await expect(talk.getByRole('link')).toHaveCount(2);
  await expect(talk.getByRole('link', { name: 'Call Tele MANAS 14416' })).toHaveAttribute('href', 'tel:14416');
  await expect(talk.getByRole('link', { name: 'Call 112' })).toHaveAttribute('href', 'tel:112');
  await expect(talk.getByRole('img')).toHaveCount(0);
  await expect(talk).not.toContainText(/Testkill|dose|label|poison|pesticide/i);
  await expectGoodScreen(page);
});

test('shows the photo that the person took, for the doctor, and does not reword it', async ({ page }) => {
  await toRow(page);
  await press(page, 'Emergency');
  const photo = card(page).getByRole('img', { name: 'Your photo of the label' });
  await expect(photo).toBeVisible();
  expect(await photo.getAttribute('src')).toMatch(/^blob:/);
  await expect(card(page)).toContainText('Show this photo to the doctor.');
  await expectGoodScreen(page);
});

test('shows no photo when none was taken', async ({ page }) => {
  await page.goto('/');
  await press(page, 'Emergency');
  await expect(card(page).getByRole('img')).toHaveCount(0);
});

test('opens and works in flight mode after the first visit', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(title(page)).toHaveText('Read a pesticide label');
  await press(page, 'Emergency');
  await expect(card(page)).toContainText('Call 112 now.');
  await expect(card(page).getByRole('link', { name: 'Call poisons centre 1800 116 117' })).toHaveAttribute('href', 'tel:1800116117');
  await press(page, 'I need to talk to someone');
  await expect(page.getByText(TALK)).toBeVisible();
  await expectGoodScreen(page);
});

test('keeps only the page itself for flight mode, never a photo or a reading', async ({ page }) => {
  await toRow(page);
  const kept = await page.evaluate(async () => {
    const names = await caches.keys();
    const lists = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()));
    return lists.flat().map(({ url }) => new URL(url).pathname);
  });
  expect(kept).toContain('/');
  expect(kept.filter((path) => path !== '/' && !path.startsWith('/_next/static/'))).toEqual([]);
});

test('shows the photo to the doctor as soon as it is taken, also when it cannot be read', async ({ page }) => {
  await page.route('**/api/read', (route) => route.fulfill({ status: 422, json: { problem: 'unclear' } }));
  await page.goto('/');
  await takePhoto(page);
  const photo = card(page).getByRole('img', { name: 'Your photo of the label' });
  await press(page, 'Emergency');
  await expect(photo).toBeVisible();
  await card(page).getByRole('button', { name: 'Close' }).click();
  await press(page, 'Yes, use this photo');
  await expect(title(page)).toHaveText('The small print is not clear.');
  await press(page, 'Emergency');
  await expect(photo).toBeVisible();
});

test('the card stays open when the phone goes back, also when it was opened over the large photo', async ({ page }) => {
  await toRow(page);
  await page.getByRole('button', { name: 'Make it bigger' }).click();
  await page.locator('.viewer .emergency').click();
  await expect(card(page)).toBeVisible();
  await page.evaluate(() => { window.history.back(); });
  await page.waitForTimeout(500);
  await expect(card(page)).toBeVisible();
  await expect(card(page).getByRole('link', { name: 'Call 112' })).toBeVisible();
});

test('closing the card stops its sound', async ({ page }) => {
  await page.addInitScript(() => {
    const real = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'pause')?.value as () => void;
    Object.assign(window, { pauses: 0 });
    HTMLMediaElement.prototype.pause = function pause(this: HTMLMediaElement) {
      (window as unknown as { pauses: number }).pauses += 1;
      real.call(this);
    };
  });
  const pauses = () => page.evaluate(() => (window as unknown as { pauses: number }).pauses);
  await page.goto('/');
  const played = page.waitForResponse('**/api/speak');
  await page.locator('.emergency').click();
  await played;
  await page.waitForTimeout(200);
  const before = await pauses();
  await card(page).getByRole('button', { name: 'Close' }).click();
  await expect.poll(pauses).toBeGreaterThan(before);
});

test('both buttons play their message without another tap (SPEC R6, R7)', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => { if (request.url().endsWith('/api/speak')) asked.push((request.postDataJSON() as { say: string }).say); });
  await page.goto('/');
  await press(page, 'Emergency');
  await expect(card(page).getByRole('button', { name: 'Pause' })).toBeVisible();
  await press(page, 'I need to talk to someone');
  await expect(page.getByRole('dialog', { name: 'You are not alone' }).getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(card(page).locator('> button').getByText('Pause')).toHaveCount(0);
  expect(asked).toEqual(['emergency', 'distress']);
  await page.getByRole('dialog', { name: 'You are not alone' }).getByRole('button', { name: 'Close' }).click();
  await card(page).getByRole('button', { name: 'Close' }).click();
  await press(page, 'Emergency');
  await expect(card(page).getByRole('button', { name: 'Pause' })).toBeVisible();
});

test('the emergency card says so when it cannot play', async ({ page }) => {
  await page.route('**/api/speak', (route) => route.abort());
  // A phone without its own voice. See phone-voice.spec.ts for the others.
  await page.addInitScript(() => { window.speechSynthesis.getVoices = () => []; });
  await page.goto('/');
  await press(page, 'Emergency');
  await expect(card(page).getByRole('alert')).toContainText('I cannot play the sound now.');
  await expect(card(page).getByRole('link', { name: 'Call 112' })).toBeVisible();
});

test('Emergency plays its message from the large photo too', async ({ page }) => {
  await toRow(page);
  await page.getByRole('button', { name: 'Make it bigger' }).click();
  await page.locator('.viewer .emergency').click();
  await expect(card(page).getByRole('button', { name: 'Pause' })).toBeVisible();
  await press(page, 'I need to talk to someone');
  await expect(page.getByRole('dialog', { name: 'You are not alone' }).getByRole('button', { name: 'Pause' })).toBeVisible();
});

test('the caution is played when nobody can read the label (SPEC R3)', async ({ page }) => {
  await toRow(page);
  const spoken = page.waitForRequest('**/api/speak');
  await press(page, "I can't read it");
  expect((await spoken).postDataJSON()).toMatchObject({ say: 'caution' });
});
