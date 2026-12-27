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

export async function typeAmount(page: Page, heading: string, first: string, second = '', unit?: string, /** Of the water. Null to stop at that question. */ area: string | null = 'One hectare (HA)'): Promise<void> {
  await expect(title(page)).toHaveText(heading);
  await page.getByLabel('Number', { exact: true }).fill(first);
  await page.getByLabel('Second number, if there is one').fill(second);
  if (unit) await page.getByLabel(unit, { exact: true }).check();
  await press(page, 'Next');
  if (heading !== 'How much water?' || !area) return;
  await page.getByLabel(area, { exact: true }).check();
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

/** From the typed row to the result, with the front of the pack read. */
export async function confirmAll(page: Page, hasFront = true): Promise<void> {
  await expect(title(page)).toHaveText('Is this the crop?');
  await press(page, 'It matches');
  await expect(title(page)).toHaveText('Is this the pest?');
  await press(page, 'It matches');
  await expect(title(page)).toHaveText('When can people go back into the field?');
  await press(page, 'It is not there, or I can\'t read it');
  await expect(title(page)).toHaveText('What kind of product is it?');
  await press(page, 'It matches');
  await expect(title(page)).toHaveText('Is this the product name?');
  await press(page, 'It matches');
  await expect(title(page)).toHaveText('Which warning word is printed?');
  await press(page, hasFront ? 'It matches' : 'It is not there, or I can\'t read it');
  await expect(title(page)).toHaveText('What colour is the lower half of the diamond?');
  await press(page, hasFront ? 'It matches' : 'It is not there, or I can\'t read it');
  await expect(title(page)).toHaveText('Is this all the protective gear?');
  await press(page, 'Yes, this is all of it');
  await expect(title(page)).toHaveText('How should it be stored?');
  await press(page, 'It matches');
}
