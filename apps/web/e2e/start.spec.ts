import { expect, test } from '@playwright/test';
import { expectGoodScreen } from './look.ts';
import { toRow } from './steps.ts';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('starts with one question and one main button', async ({ page }) => {
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Read a pesticide label');
  await expect(page.locator('.main-button:visible')).toHaveCount(1);
  await expect(page.locator('.main-button:visible')).toContainText('Take a photo');
});

test('says that this is practice with a made-up label', async ({ page }) => {
  await expect(page.getByText('Practice. Your photo is not read.')).toBeVisible();
});

test('emergency is one tap away, with the approved words and two call buttons', async ({ page }) => {
  await page.getByRole('button', { name: 'Emergency' }).click();
  const card = page.getByRole('dialog');
  await expect(card).toContainText('This is an emergency. Call 112 now. Call the National Poisons Information Centre on 1800 116 117. Go to a hospital now. Take the bottle, packet or label with you.');
  await expect(card.getByRole('link', { name: /112/ }).first()).toHaveAttribute('href', 'tel:112');
  await expect(card.getByRole('link', { name: /1800 116 117/ })).toHaveAttribute('href', 'tel:1800116117');
  await card.getByRole('button', { name: 'Close' }).click();
  await expect(card).toBeHidden();
});

for (const width of [320, 412, 768]) {
  test(`fits a screen ${width} px wide, and every button is large enough for a thumb`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for (const target of await page.locator('button:visible, a:visible, label:visible').all()) {
      const box = await target.boundingBox();
      expect(Math.min(box?.width ?? 0, box?.height ?? 0)).toBeGreaterThanOrEqual(56);
    }
  });
}

test('the privacy screen says where the photo and the voice go, and comes back to the start', async ({ page }) => {
  await page.getByRole('button', { name: 'Privacy' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What happens to your photo and voice');
  await expect(page.locator('main')).toContainText('We do not save your voice or your words.');
  await expect(page.locator('main')).toContainText('Sarvam is another company.');
  await expectGoodScreen(page);
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Read a pesticide label');
});

test('with text at twice the size, nothing is cut and Emergency is whole', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const large = () => page.addStyleTag({ content: 'html { font-size: 200% }' });
  const expectWhole = async () => {
    const [scroll, box] = [await page.evaluate(() => document.documentElement.scrollWidth), await page.locator('.top .emergency').boundingBox()];
    expect(scroll).toBeLessThanOrEqual(360);
    expect((box?.x ?? 0) + (box?.width ?? 999)).toBeLessThanOrEqual(360);
    const cut = await page.locator('.top .emergency').evaluate((button) => button.scrollWidth > button.clientWidth);
    expect(cut).toBe(false);
  };
  await large();
  await expectWhole();
  await page.getByRole('button', { name: 'Try a made-up label' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('What the label says');
  await expectWhole();
  const [swap, zoom] = [await page.locator('.swap span').boundingBox(), await page.locator('.enlarge').boundingBox()];
  expect((swap?.x ?? 999) + (swap?.width ?? 999)).toBeLessThanOrEqual(zoom?.x ?? 0);
});

test('with text at twice the size, a typed number is never cut', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await toRow(page);
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  const field = page.getByLabel('Number', { exact: true });
  await field.fill('12500');
  expect(await field.evaluate((input) => input.scrollWidth - input.clientWidth)).toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

test('says what the app does, with every button on a small phone without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await expect(page.getByText('The small print, out loud.')).toBeInViewport({ ratio: 1 });
  await expect(page.getByText('Take a photo of a pesticide label. Check the numbers. Hear what it says.')).toBeInViewport({ ratio: 1 });
  for (const name of ['Take a photo of the table', 'Choose a photo', 'No pack? Try a made-up label', 'Privacy']) await expect(page.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
  await expectGoodScreen(page);
});

test('the language button is at the top of a small phone, and offers only what a native speaker has checked', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const button = page.locator('summary');
  await expect(button).toHaveText('Language: English');
  await expect(button).toBeInViewport({ ratio: 1 });
  await expect(page.getByText('Hindi is being checked by a native speaker.')).toBeInViewport({ ratio: 1 });
  expect((await button.boundingBox())?.height).toBeGreaterThanOrEqual(56);
  expect((await button.boundingBox())?.y).toBeLessThan((await page.locator('.main-button:visible').boundingBox())?.y ?? 0);
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('For now the app shows and speaks only English.')).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/[\p{Script=Devanagari}\p{Script=Telugu}]/u);
  await expectGoodScreen(page);
});

test('has its own icon, and a title, a text and an image for a shared link', async ({ page, request }) => {
  const content = (name: string) => page.locator(`meta[property="${name}"], meta[name="${name}"]`).getAttribute('content');
  expect(await content('og:title')).toBe('Baareek: the small print, out loud');
  expect(await content('og:description')).toBe('Take a photo of a pesticide label. Check the numbers. Hear what it says.');
  expect(await content('twitter:card')).toBe('summary_large_image');
  const image = new URL((await content('og:image')) ?? '');
  expect(image.origin).toBe('https://baareek.vercel.app');
  const icon = (await page.locator('link[rel=icon]').first().getAttribute('href')) ?? '';
  for (const [path, type] of [[image.pathname, 'image/png'], [icon, 'image/svg+xml']] as const) {
    const reply = await request.get(path);
    expect(reply.status()).toBe(200);
    expect(reply.headers()['content-type']).toContain(type);
  }
});
