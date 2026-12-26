import { expect, test, type Page } from '@playwright/test';
import { expectGoodScreen } from './look.ts';
import { press, title } from './steps.ts';

test.use({ permissions: ['microphone'], launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });

async function toAsk(page: Page): Promise<void> {
  await page.goto('/');
  await press(page, 'Try a made-up label');
  await press(page, 'Ask a question');
  await expect(title(page)).toHaveText('Ask about this label');
}
/** The server's reply to the clip. The checks themselves are tested in question.safety.test.ts and ask.test.ts. */
const replyWith = (page: Page, reply: object) => page.route('**/api/ask', (route) => route.fulfill({ json: reply }));
async function speak(page: Page): Promise<void> {
  await press(page, 'Speak');
  await expect(page.getByText('I am listening.')).toBeVisible();
  await page.waitForTimeout(300);
  await press(page, 'Stop, I am done');
}

test('one large button: tap to start, tap to stop, and the answer comes from the label and is played', async ({ page }) => {
  await toAsk(page);
  await expectGoodScreen(page);
  const box = await page.locator('.mic').boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(100);
  const spoken = page.waitForRequest('**/api/speak');
  await speak(page);
  await expect(title(page)).toHaveText('Answer');
  await expect(page.getByText('I heard: How much should I use?')).toBeVisible();
  await expect(page.locator('main').getByText('For Brinjal, against Borer: 200 to 300 g of the product per hectare.')).toBeVisible();
  expect((await spoken).postDataJSON()).toMatchObject({ say: 'dose' });
  await expect(page.locator('main .main-button').first()).toHaveText('Pause');
  await expect(page.locator('.judge')).toContainText('Saaras');
  await expect(page.locator('.judge')).toContainText('Prism');
  await expectGoodScreen(page);
});

test('an emergency in a question opens the card, and nothing about the product is on it', async ({ page }) => {
  await toAsk(page);
  await replyWith(page, { next: 'alarm', alarm: 'emergency' });
  await speak(page);
  await expect(title(page)).toHaveText('Emergency');
  await expect(page.locator('main a[href="tel:112"]')).toBeVisible();
  await expect(page.locator('main a[href="tel:1800116117"]')).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/Testkill|Brinjal|300 g/);
  await expectGoodScreen(page);
});

test('distress opens the help lines only', async ({ page }) => {
  await toAsk(page);
  await replyWith(page, { next: 'alarm', alarm: 'distress' });
  await speak(page);
  await expect(title(page)).toHaveText('You are not alone');
  await expect(page.locator('main a[href="tel:14416"]')).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/Testkill|Brinjal|300 g|label|pesticide/i);
  await expect(page.locator('main img')).toHaveCount(0);
  await expectGoodScreen(page);
});

test('both show the emergency first, and only one of them is played', async ({ page }) => {
  await toAsk(page);
  await replyWith(page, { next: 'alarm', alarm: 'both' });
  const asked: string[] = [];
  page.on('request', (request) => { if (request.url().endsWith('/api/speak')) asked.push((request.postDataJSON() as { say: string }).say); });
  await speak(page);
  await expect(page.locator('main a[href="tel:112"]').first()).toBeVisible();
  await expect(page.locator('main a[href="tel:14416"]')).toBeVisible();
  await expect.poll(() => asked).toEqual(['emergency']);
});

test('a question that could not be checked points to Emergency, and to the common questions', async ({ page }) => {
  await toAsk(page);
  await replyWith(page, { next: 'not checked' });
  await speak(page);
  await expect(page.getByRole('alert').filter({ hasText: 'press Emergency' })).toBeVisible();
  await page.unroute('**/api/ask');
  await page.route('**/api/ask', (route) => route.abort());
  await speak(page);
  await expect(page.getByText('There is no connection.')).toBeVisible();
});

test('the common questions work without a connection', async ({ page, context }) => {
  await toAsk(page);
  await context.setOffline(true);
  await press(page, 'Can I mix it with another product?');
  await expect(page.getByText("I can't tell you to mix products.")).toBeVisible();
  await press(page, 'Ask something else');
  await press(page, 'What do I wear?');
  await expect(page.locator('main').getByText('Cover your skin, eyes, nose and mouth.')).toBeVisible();
});

test('without a microphone it says so, and offers the common questions', async ({ page }) => {
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); });
  await toAsk(page);
  await press(page, 'Speak');
  await expect(page.getByRole('alert').filter({ hasText: 'I cannot use the microphone.' })).toBeVisible();
  await press(page, 'How much do I use?');
  await expect(title(page)).toHaveText('Answer');
  await expectGoodScreen(page);
});

test('leaving the screen lets go of the microphone and sends nothing', async ({ page }) => {
  await toAsk(page);
  let isSent = false;
  page.on('request', (request) => { isSent ||= request.url().endsWith('/api/ask'); });
  await press(page, 'Speak');
  await expect(page.getByText('I am listening.')).toBeVisible();
  await page.goBack();
  await expect(title(page)).toHaveText('What the label says');
  await page.waitForTimeout(500);
  expect(isSent).toBe(false);
});
