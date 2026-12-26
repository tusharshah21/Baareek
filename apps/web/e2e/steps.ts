import { expect, type Page } from '@playwright/test';
import { takePhoto } from './photo.ts';

export const title = (page: Page) => page.getByRole('heading', { level: 1 });
export const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

/** From the start to the list of crops. */
export async function toCrops(page: Page, withFront = false): Promise<void> {
  await page.goto('/');
  await takePhoto(page);
  await press(page, 'Yes, use this photo');
  await expect(title(page)).toHaveText('Now the front of the pack');
  if (withFront) {
    await takePhoto(page);
    await press(page, 'Yes, use this photo');
  } else await press(page, 'I do not have the front');
  await expect(title(page)).toHaveText('Which crop will you spray?');
}

export async function toRow(page: Page, crop = 'Brinjal', withFront = false): Promise<void> {
  await toCrops(page, withFront);
  await page.getByRole('button', { name: crop }).click();
  await expect(title(page)).toHaveText('How strong is Testin?');
  await press(page, 'It matches');
}

export async function typeAmount(page: Page, heading: string, first: string, second = '', unit?: string): Promise<void> {
  await expect(title(page)).toHaveText(heading);
  await page.getByLabel('Number', { exact: true }).fill(first);
  await page.getByLabel('Second number, if there is one').fill(second);
  if (unit) await page.getByLabel(unit, { exact: true }).check();
  await press(page, 'Next');
}
export async function typeRow(page: Page, row = { dose: ['200', '300'], water: '500', waiting: '14' }): Promise<void> {
  await typeAmount(page, 'How much of the product?', row.dose[0] ?? '', row.dose[1], 'g (gram)');
  await expect(title(page)).toHaveText('What is that amount for?');
  await page.getByLabel('One hectare (HA)').check();
  await press(page, 'Next');
  await typeAmount(page, 'How much water?', row.water);
  await typeAmount(page, 'How many days before harvest?', row.waiting);
}
