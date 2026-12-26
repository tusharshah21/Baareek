import { test } from '@playwright/test';
import { expectGoodScreen } from './look.ts';

test('the start screen', async ({ page }) => {
  await page.goto('/');
  await expectGoodScreen(page);
});

test('the emergency card', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Emergency' }).click();
  await expectGoodScreen(page);
});
