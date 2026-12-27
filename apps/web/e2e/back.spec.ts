import { expect, test, type Page } from '@playwright/test';
import { expectGoodScreen } from './look.ts';
import { press, title } from './steps.ts';

test.use({ permissions: ['microphone'], launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });

const GEAR = 'What will you wear when you spray?';
const WAITING = 'How many days will you wait between the last spray and the harvest?';

async function open(page: Page): Promise<void> {
  await page.goto('/');
  await press(page, 'No pack? Try a made-up label');
  await press(page, 'Check that I understood');
  await expect(title(page)).toHaveText(GEAR);
}
async function speak(page: Page): Promise<void> {
  await press(page, 'Speak');
  await expect(page.getByText('I am listening.')).toBeVisible();
  await page.waitForTimeout(300);
  await press(page, 'Stop, I am done');
}
const asksFor = (say: string) => (request: { url: () => string; postDataJSON: () => unknown }) => request.url().endsWith('/api/speak') && (request.postDataJSON() as { say: string }).say === say;
const replyWith = (page: Page, next: object) => page.route('**/api/ask', (route) => route.fulfill({ json: next }));

test('after the tank there are three questions, and the answer is not on the screen while one is asked', async ({ page }) => {
  await page.goto('/');
  await press(page, 'No pack? Try a made-up label');
  await press(page, 'How much for my tank?');
  await page.getByLabel('15 litres').check();
  await press(page, 'Next');
  await press(page, 'Yes, about that many');
  await press(page, 'Check that I understood');
  await expect(title(page)).toHaveText('How much goes in one tank of 15 litres?');
  await expect(page.locator('main')).not.toContainText('6');
  await expect(page.locator('.photo')).toHaveCount(0);
  await expectGoodScreen(page);
  await speak(page);
  await expect(title(page)).toHaveText('Yes, that is right');
  await expect(page.locator('main')).toContainText('Put 6 g of the product in one tank of 15 litres.');
  await expectGoodScreen(page);
  await press(page, 'Next');
  await expect(title(page)).toHaveText(GEAR);
  await speak(page);
  await press(page, 'Next');
  await expect(title(page)).toHaveText(WAITING);
});

test('a wrong answer is explained slowly, and after the second one the shopkeeper helps', async ({ page }) => {
  await open(page);
  await replyWith(page, { next: 'once more' });
  const spoken = page.waitForRequest(asksFor('gear'));
  await speak(page);
  await expect(title(page)).toHaveText('Let us go through it once more');
  expect((await spoken).postDataJSON()).toMatchObject({ say: 'gear', isSlow: true });
  await expect(page.locator('main')).toContainText('Cover your skin, eyes, nose and mouth.');
  await expectGoodScreen(page);
  await press(page, 'Say it again');
  await expect(title(page)).toHaveText(GEAR);
  await speak(page);
  await expect(title(page)).toHaveText('Please ask the shopkeeper to go through this with you.');
  await expect(page.locator('main')).not.toContainText(/fail|wrong/i);
  await expectGoodScreen(page);
  await press(page, 'Next');
  await expect(title(page)).toHaveText(WAITING);
});

test('an answer that was not heard or not checked does not count', async ({ page }) => {
  await open(page);
  await replyWith(page, { next: 'not heard' });
  await speak(page);
  await expect(page.getByText('I did not hear any words. Speak again.')).toBeVisible();
  await page.unroute('**/api/ask');
  await replyWith(page, { problem: 'busy' });
  await speak(page);
  await expect(page.getByRole('alert').filter({ hasText: 'press Emergency' })).toBeVisible();
  await page.unroute('**/api/ask');
  await replyWith(page, { next: 'once more' });
  await speak(page);
  await expect(title(page)).toHaveText('Let us go through it once more');
});

test('it never blocks emergency or the label, and every question can be skipped', async ({ page }) => {
  await open(page);
  await replyWith(page, { next: 'alarm', alarm: 'emergency' });
  await speak(page);
  await expect(title(page)).toHaveText('Emergency');
  await expect(page.locator('main a[href="tel:112"]')).toBeVisible();
  await press(page, 'Back');
  await expect(title(page)).toHaveText(GEAR);
  await press(page, 'Skip this question');
  await expect(title(page)).toHaveText(WAITING);
  await press(page, 'Skip this question');
  await expect(title(page)).toHaveText('Four things to remember');
});

test('the picture card has four points with the confirmed values, and each can be heard', async ({ page }) => {
  await page.goto('/');
  await press(page, 'No pack? Try a made-up label');
  await press(page, 'Picture card');
  await expect(title(page)).toHaveText('Four things to remember');
  await expect(page.locator('.point')).toHaveCount(4);
  await expect(page.locator('.point > svg')).toHaveCount(4);
  await expect(page.locator('.big')).toHaveText([/^200\sto\s300\sg\sper hectare$/, /^14\sdays$/]);
  await expect(page.locator('.point').nth(1)).toContainText('Cover your skin, eyes, nose and mouth.');
  await expectGoodScreen(page);
  const spoken = page.waitForRequest(asksFor('gear'));
  await press(page, 'Listen: What to wear');
  expect((await spoken).postDataJSON()).toMatchObject({ say: 'gear' });
  await press(page, 'Back to the label');
  await expect(title(page)).toHaveText('What the label says');
});

test('the question is heard, and after two unclear answers so is the sentence about the shopkeeper', async ({ page }) => {
  await page.goto('/');
  await press(page, 'No pack? Try a made-up label');
  const question = page.waitForRequest(asksFor('back.gear'));
  await press(page, 'Check that I understood');
  await question;
  await replyWith(page, { next: 'once more' });
  await speak(page);
  await press(page, 'Say it again');
  const shop = page.waitForRequest(asksFor('back.shop'));
  await speak(page);
  await shop;
  await expect(page.getByRole('button', { name: /: Please ask the shopkeeper/ })).toBeVisible();
});

test('playing the question again stops the recording, so it is never recorded', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('button', { name: /^Pause/ })).toBeVisible();
  await press(page, 'Speak');
  await expect(page.getByText('I am listening.')).toBeVisible();
  await page.getByRole('button', { name: /What will you wear/ }).click();
  await expect(page.getByRole('button', { name: /^Pause/ })).toBeVisible();
  await expect(page.getByText('I am listening.')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Speak', exact: true })).toBeVisible();
});

test('an answer can be tapped, wrong ones are there too, and none is marked', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('button', { name: 'Only gloves and a cap' })).toHaveCount(0);
  await press(page, 'Choose an answer');
  await expectGoodScreen(page);
  await press(page, 'Only gloves and a cap');
  await expect(title(page)).toHaveText('Let us go through it once more');
  await press(page, 'Say it again');
  await press(page, 'Choose an answer');
  await press(page, 'Cover my skin, eyes, nose and mouth, and wear what the label says');
  await expect(title(page)).toHaveText('Yes, that is right');
  await press(page, 'Next');
  await expect(title(page)).toHaveText(WAITING);
  await press(page, 'Choose an answer');
  const answers = page.getByRole('button', { name: /^[0-9]+.days$/ });
  await expect(answers).toHaveCount(3);
  const looks = await answers.evaluateAll((all) => all.map((one) => one.outerHTML.replaceAll(/[0-9]+/g, '')));
  expect(new Set(looks).size).toBe(1);
  await press(page, 'Emergency');
  await expect(page.getByRole('dialog', { name: 'Emergency' })).toBeVisible();
});

test('two quick taps show the answers and choose none', async ({ page }) => {
  await open(page);
  await press(page, 'Skip this question');
  await expect(title(page)).toHaveText(WAITING);
  await page.waitForTimeout(500);
  let asked = 0;
  await page.route('**/api/visit', (route) => { asked += 1; return route.continue(); });
  await page.getByRole('button', { name: 'Choose an answer' }).dblclick();
  await expect(page.getByRole('group', { name: 'Choose an answer' })).toBeVisible();
  await page.waitForTimeout(600);
  await expect(title(page)).toHaveText(WAITING);
  expect(asked).toBe(0);
});

test('the focus goes to the answers, and not to the first one', async ({ page }) => {
  await open(page);
  await press(page, 'Choose an answer');
  await expect(page.getByRole('group', { name: 'Choose an answer' })).toBeFocused();
});
