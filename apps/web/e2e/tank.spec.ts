import { expect, test, type Page } from '@playwright/test';
import { expectGoodScreen } from './look.ts';
import { confirmAll, press, title, toRow, typeAmount, typeRow } from './steps.ts';

async function toTank(page: Page, water?: () => Promise<void>): Promise<void> {
  await toRow(page, 'Brinjal', true);
  if (water) {
    await typeAmount(page, 'How much of the product?', '200', '300', 'g (gram)');
    await page.getByLabel('One hectare (HA)').check();
    await press(page, 'Next');
    await water();
    await typeAmount(page, 'How many days before harvest?', '14');
    await water();
  } else await typeRow(page);
  await confirmAll(page);
  await press(page, 'How much for my tank?');
  await expect(title(page)).toHaveText('How big is your tank?');
}

test('one tank: the size, a yes about the number of tanks, then the amount with its working and the printed line', async ({ page }) => {
  await toTank(page);
  await expectGoodScreen(page);
  await press(page, 'Next');
  await expect(page.getByText('Choose the size of your tank.')).toBeVisible();
  await page.getByLabel('15 litres').check();
  await press(page, 'Next');
  await expect(page.getByText("With a 15 litre tank, the label's water comes to about 13.5 tanks for one acre. Will you use about that many?")).toBeVisible();
  await expectGoodScreen(page);
  await press(page, 'Yes, about that many');
  await expect(title(page)).toHaveText('For one tank');
  await expect(page.getByText('Put 6 g of the product in one tank of 15 litres. The label prints a range, and this uses the lower number.')).toBeVisible();
  await expect(page.getByText('By area: 5.99 g. By water: 6 g. The smaller amount is used, then rounded so that you can measure it.')).toBeVisible();
  await expect(page.getByText('For Brinjal, against Borer: 200 to 300 g of the product per hectare.')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Photo of the table' }).first()).toBeVisible();
  await expect(page.getByText('It does not replace the label or an expert.')).toBeVisible();
  await expectGoodScreen(page);
});

test('another number of tanks that is far from the label gives no amount, and says why', async ({ page }) => {
  await toTank(page);
  await page.getByLabel('15 litres').check();
  await press(page, 'Next');
  await press(page, 'No, a different number');
  await expect(title(page)).toHaveText('How many tanks do you spray on one acre?');
  await expectGoodScreen(page);
  await page.getByLabel('Number of tanks').fill('5');
  await press(page, 'Next');
  await expect(page.getByText("The label asks for a different amount of water than you use, so I can't give an amount. Please ask the shopkeeper.")).toBeVisible();
  await expect(page.getByRole('link', { name: /1800-180-1551/ })).toBeVisible();
  await expectGoodScreen(page);
});

test('a tank that is not for the back gets no amount', async ({ page }) => {
  await toTank(page);
  await page.getByLabel('Another size').check();
  await page.getByLabel('Litres in your tank').fill('200');
  await press(page, 'Next');
  await expect(page.getByText('This works for backpack sprayers only')).toBeVisible();
  await press(page, 'Change the tank');
  await expect(title(page)).toHaveText('How big is your tank?');
});

test('without printed water there is no amount', async ({ page }) => {
  await toTank(page, async () => {
    await expect(title(page)).toHaveText('How much water?');
    await page.getByLabel('Nothing, or only a dash').check();
    await press(page, 'Next');
  });
  await page.getByLabel('15 litres').check();
  await press(page, 'Next');
  await expect(page.getByText("I can't work out an amount for your tank.")).toBeVisible();
});

test('there is a way back to the label from the amount for one tank', async ({ page }) => {
  await page.goto('/');
  await press(page, 'No pack? Try a made-up label');
  await press(page, 'How much for my tank?');
  await page.getByLabel('15 litres').check();
  await press(page, 'Next');
  await press(page, 'Yes, about that many');
  await expect(title(page)).toHaveText('For one tank');
  await press(page, 'Back to the label');
  await expect(title(page)).toHaveText('What the label says');
});
