import { expect, test, type Page } from '@playwright/test';
import { expectGoodScreen } from './look.ts';
import { confirmAll, press, title, toRow, typeRow } from './steps.ts';

async function toResult(page: Page): Promise<void> {
  await toRow(page, 'Brinjal', true);
  await typeRow(page);
  await confirmAll(page);
  await expect(title(page)).toHaveText('What the label says');
}
const summary = (page: Page) => page.locator('main .main-button').first();

test('the result starts with one large Listen button, which plays, pauses and goes on', async ({ page }) => {
  await toResult(page);
  await expect(summary(page)).toHaveText('Listen');
  await expect(page.getByText('This voice is made by AI.')).toBeVisible();
  await summary(page).click();
  await expect(summary(page)).toHaveText('Pause');
  await expectGoodScreen(page);
  await summary(page).click();
  await expect(summary(page)).toHaveText('Go on');
  await summary(page).click();
  await expect(summary(page)).toHaveText('Pause');
  await expect(page.locator('audio, a[download]')).toHaveCount(0);
});

test('each section has its own Listen button, and only one sound plays', async ({ page }) => {
  await toResult(page);
  const sections = page.locator('.fact');
  await expect(sections).toHaveCount(8);
  for (let at = 0; at < 8; at += 1) await expect(sections.nth(at).getByRole('button', { name: /^Listen/ })).toHaveCount(1);
  const asked: unknown[] = [];
  page.on('request', (request) => { if (request.url().endsWith('/api/speak')) asked.push((request.postDataJSON() as { say: string }).say); });
  await summary(page).click();
  await expect(summary(page)).toHaveText('Pause');
  await page.getByRole('button', { name: 'Listen: How much' }).click();
  await expect(page.getByRole('button', { name: 'Pause: How much' })).toBeVisible();
  await expect(summary(page)).toHaveText('Go on');
  expect(asked).toEqual(['summary', 'dose']);
});

test('sound that was already made is not made again', async ({ page }) => {
  await toResult(page);
  let asked = 0;
  page.on('request', (request) => { if (request.url().endsWith('/api/speak')) asked += 1; });
  const button = page.locator('.fact').first().getByRole('button');
  await button.click();
  await expect(button).toHaveText('Pause');
  await expect(button).toHaveText('Listen again', { timeout: 15_000 });
  await button.click();
  await expect(button).toHaveText('Pause');
  expect(asked).toBe(1);
});

test('if sound fails, the app says so and the text stays', async ({ page }) => {
  await toResult(page);
  await page.route('**/api/speak', (route) => route.fulfill({ status: 429, json: { problem: 'daily limit' } }));
  await summary(page).click();
  await expect(page.getByText('I cannot play the sound now. Please read the text, or ask someone to read it to you.')).toBeVisible();
  await expect(page.getByText('The label says: DANGER.')).toBeVisible();
  await expect(summary(page)).toHaveText('Listen');
  await expectGoodScreen(page);
});

test('opening Emergency stops the sound of the label, and the card can be heard', async ({ page }) => {
  await toResult(page);
  await summary(page).click();
  await expect(summary(page)).toHaveText('Pause');
  await press(page, 'Emergency');
  const card = page.getByRole('dialog', { name: 'Emergency' });
  await expect(summary(page)).toHaveText('Go on');
  await expect(card.getByRole('button', { name: 'Pause' })).toBeVisible();
});

test('leaving the screen stops the sound', async ({ page }) => {
  await page.addInitScript(() => {
    window.Audio = class extends Audio {
      constructor(src?: string) {
        super(src);
        Object.assign(window, { last: this });
      }
    };
  });
  await toResult(page);
  await summary(page).click();
  await expect(summary(page)).toHaveText('Pause');
  await press(page, 'Another crop on this label');
  expect(await page.evaluate(() => (window as unknown as { last: HTMLMediaElement }).last.paused)).toBe(true);
});

test('practice sound says that it is not a voice', async ({ page }) => {
  await toResult(page);
  await expect(page.getByText('In practice you hear a tone, not a voice.')).toBeVisible();
});

test('a number stays on the same line as its unit', async ({ page }) => {
  await toResult(page);
  const text = await page.getByText('200 to 300 g of the product').textContent();
  expect(text).toContain(['300', 'g'].join(String.fromCharCode(160)));
});

test('a sound that arrives after Emergency was opened does not play', async ({ page }) => {
  await toResult(page);
  let answer = () => {};
  const late = new Promise<void>((resolve) => { answer = resolve; });
  await page.route('**/api/speak', async (route) => { await late; await route.continue(); }, { times: 1 });
  await summary(page).click();
  await expect(summary(page)).toHaveText('One moment');
  await press(page, 'Emergency');
  answer();
  await expect(summary(page)).toHaveText('Go on');
  await page.waitForTimeout(300);
  await expect(summary(page)).toHaveText('Go on');
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) {
  test(`while the sound is on its way, the button moves (${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await toResult(page);
    let answer = () => {};
    const late = new Promise<void>((resolve) => { answer = resolve; });
    await page.route('**/api/speak', async (route) => { await late; await route.continue(); }, { times: 1 });
    const moving = () => summary(page).evaluate((button) => button.getAnimations({ subtree: true }).filter(({ playState }) => playState === 'running').length);
    expect(await moving()).toBe(0);
    await summary(page).click();
    await expect(summary(page)).toHaveText('One moment');
    await expect(summary(page)).toHaveAttribute('aria-busy', 'true');
    expect(await moving()).toBeGreaterThan(0);
    await expectGoodScreen(page);
    answer();
    await expect(summary(page)).toHaveText('Pause');
    expect(await moving()).toBe(0);
  });
}
