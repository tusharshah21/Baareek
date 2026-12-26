import { expect, test } from '@playwright/test';
import { expectGoodScreen } from './look.ts';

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
