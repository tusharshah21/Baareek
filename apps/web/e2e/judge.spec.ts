import { expect, test } from '@playwright/test';
import { expectGoodScreen } from './look.ts';
import { press, title } from './steps.ts';

test('one tap from the start opens the made-up label, at the result', async ({ page }) => {
  await page.goto('/');
  await press(page, 'No pack? Try a made-up label');
  await expect(title(page)).toHaveText('What the label says');
  await expect(page.getByText('Practice. This is a made-up label, not your photo.')).toBeVisible();
  await expect(page.getByText('For Brinjal, against Borer: 200 to 300 g of the product per hectare.')).toBeVisible();
  await expect(page.getByText('The label says: DANGER.')).toBeVisible();
  await expectGoodScreen(page);
});

test('a panel shows which Sarvam product did each step, and says that the times are not real', async ({ page }) => {
  await page.goto('/');
  await press(page, 'No pack? Try a made-up label');
  const panel = page.locator('.judge');
  await expect(panel).toContainText('What just happened');
  await expect(panel.locator('li')).toHaveCount(2);
  await expect(panel.locator('li').nth(0)).toContainText('Clef');
  await expect(panel.locator('li').nth(1)).toContainText('Document AI Extract');
  await expect(panel).toContainText('This is practice. No Sarvam product was called, and the times are not real.');
  await page.locator('main .main-button').first().click();
  await expect(panel.locator('li').nth(2)).toContainText('Bulbul');
  await expect(panel).toContainText('Numbers come from code');
  await expectGoodScreen(page);
});

test('the rest of the journey goes on from the made-up label', async ({ page }) => {
  await page.goto('/');
  await press(page, 'No pack? Try a made-up label');
  await press(page, 'How much for my tank?');
  await page.getByLabel('15 litres').check();
  await press(page, 'Next');
  await expect(title(page)).toHaveText('How many tanks for one acre?');
  await page.goBack();
  await page.goBack();
  await expect(title(page)).toHaveText('What the label says');
  await press(page, 'Emergency');
  await expect(page.getByRole('dialog', { name: 'Emergency' }).locator('.for-doctor')).toHaveCount(0);
});

test('without a connection the start stays, and says so', async ({ page }) => {
  await page.goto('/');
  await page.route('**/api/sample', (route) => route.abort());
  await press(page, 'No pack? Try a made-up label');
  await expect(page.getByText('There is no connection.')).toBeVisible();
  await expect(title(page)).toHaveText('Read a pesticide label');
});
