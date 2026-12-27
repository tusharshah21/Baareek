import { expect, test } from '@playwright/test';
import { expectGoodScreen } from './look.ts';
import { confirmAll, press, title, toRow, typeRow } from './steps.ts';

const NOTICE = 'This reads the label. It does not replace the label or an expert.';

test('the whole visit: photo, typing, checking, and only sentences made by label-core', async ({ page }) => {
  await toRow(page, 'Brinjal', true);
  await typeRow(page);
  await confirmAll(page);
  await expect(title(page)).toHaveText('What the label says');
  for (const sentence of [
    'This is Testkill.',
    'The diamond on the label is blue: moderately toxic. The label says: DANGER.',
    'Cover your skin, eyes, nose and mouth. The label also says: Rubber gloves, Face mask.',
    'For Brinjal, against Borer: 200 to 300 g of the product per hectare.',
    'For Brinjal, against Borer: mix it in 500 litres of water per hectare.',
    'For Brinjal, against Borer: wait 14 days between the last spray and the harvest.',
    'The label says: Keep away from food.',
    NOTICE,
    'Check the expiry date on your pack.',
  ])
    await expect(page.getByText(sentence, { exact: true })).toBeVisible();
  await expect(page.locator('[data-diamond=blue]')).toBeVisible();
  const [photo, heading] = [await page.locator('.pictures').boundingBox(), await title(page).boundingBox()];
  expect(heading?.y).toBeGreaterThanOrEqual((photo?.y ?? 0) + (photo?.height ?? 0));
  await expectGoodScreen(page);
});

test('every sentence about something not found has its own call button', async ({ page }) => {
  await toRow(page);
  await typeRow(page);
  await confirmAll(page, false);
  for (const words of ['I could not find the danger level.', 'I could not find how long to stay out of the field']) {
    const block = page.locator('section', { hasText: words });
    await expect(block.getByRole('link', { name: 'Call Kisan Call Centre 1800-180-1551' })).toBeVisible();
  }
  await expect(page.getByRole('link', { name: /1800-180-1551/ })).toHaveCount(2);
  await expect(page.locator('[data-diamond]')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('not on this label');
});

test('fix it: what the person types is what is said', async ({ page }) => {
  await toRow(page, 'Brinjal', true);
  await typeRow(page);
  await press(page, 'It matches');
  await press(page, 'Fix it');
  await page.getByLabel('Type what is printed').fill('Fruit borer');
  await press(page, 'Next');
  await press(page, 'I can see it. Type it');
  await expectGoodScreen(page);
  await page.getByLabel('Number', { exact: true }).fill('24');
  await press(page, 'Next');
  await expect(page.getByText('Choose what is printed after the number.')).toBeVisible();
  await page.getByLabel('hours').check();
  await press(page, 'Next');
  for (const name of ['It matches', 'It matches', 'It matches', 'Fix it']) await press(page, name);
  await expectGoodScreen(page);
  await page.getByLabel('Green').check();
  await press(page, 'Next');
  await press(page, 'No, something is missing');
  await press(page, 'I can\'t read it');
  await expect(page.getByText('For Brinjal, against Fruit borer: wait 24 hours before going back into the field.')).toBeVisible();
  await expect(page.getByText('The diamond on the label is green: slightly toxic.')).toBeVisible();
  await expect(page.getByText('I could not find the full list of protective gear.')).toBeVisible();
  await expect(page.getByText('I could not find how to store this product.')).toBeVisible();
});

test('every check screen is easy to read, and shows the photo', async ({ page }) => {
  await toRow(page, 'Brinjal', true);
  await typeRow(page);
  for (const next of ['It matches', 'It matches', 'It is not there, or I can\'t read it', 'It matches', 'It matches', 'It matches', 'It matches', 'Yes, this is all of it']) {
    await expect(page.getByRole('img', { name: /Photo of the/ }).first()).toBeInViewport();
    await expectGoodScreen(page);
    await press(page, next);
  }
  await expect(title(page)).toHaveText('How should it be stored?');
});

test('closing or reloading loses the visit, and nothing is kept on the phone', async ({ page, context }) => {
  await toRow(page, 'Brinjal', true);
  await typeRow(page);
  await confirmAll(page);
  await expect(title(page)).toHaveText('What the label says');
  await page.reload();
  await expect(title(page)).toHaveText('Read a pesticide label');
  expect(await page.evaluate(() => [localStorage.length, sessionStorage.length])).toEqual([0, 0]);
  expect(await context.cookies()).toEqual([]);
});

test('another crop on the same label starts with a clean row', async ({ page }) => {
  await toRow(page, 'Brinjal', true);
  await typeRow(page);
  await confirmAll(page);
  await press(page, 'Another crop on this label');
  await expect(title(page)).toHaveText('Which crop will you spray?');
  await page.getByRole('button', { name: 'Chilli' }).click();
  await press(page, 'It matches');
  await expect(title(page)).toHaveText('How much of the product?');
  await expect(page.getByLabel('Number', { exact: true })).toHaveValue('');
});

test('a double tap does not confirm the next field unseen', async ({ page }) => {
  await toRow(page, 'Brinjal', true);
  await typeRow(page);
  await expect(title(page)).toHaveText('Is this the crop?');
  const button = page.getByRole('button', { name: 'It matches', exact: true });
  await button.click({ trial: true });
  const box = await button.boundingBox();
  if (!box) throw new Error('no button');
  // Low on the button, where the button of the next screen also is.
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height - 4);
  await page.waitForTimeout(600);
  await expect(title(page)).toHaveText('Is this the pest?');
});

test('Fix it puts the cursor in the box', async ({ page }) => {
  await toRow(page, 'Brinjal', true);
  await typeRow(page);
  await press(page, 'Fix it');
  await expect(page.getByLabel('Type what is printed')).toBeFocused();
});

test('what a person can do next is directly under the main Listen button, before the sections', async ({ page }) => {
  await toRow(page, 'Brinjal', true);
  await typeRow(page);
  await confirmAll(page);
  await expect(title(page)).toHaveText('What the label says');
  const names = (await page.locator('main button').allInnerTexts()).slice(0, 5);
  expect(names).toEqual(['Listen', 'Ask a question', 'How much for my tank?', 'Check that I understood', 'Picture card']);
  const [last, first] = [await page.getByRole('button', { name: 'Picture card' }).boundingBox(), await page.locator('.fact').first().boundingBox()];
  expect(first?.y).toBeGreaterThan(last?.y ?? Infinity);
});

test('a label that a person checked can be saved as a file on this computer, and the made-up one of judge mode cannot', async ({ page }) => {
  await toRow(page, 'Brinjal', true);
  await typeRow(page);
  await confirmAll(page);
  const saved = page.waitForEvent('download');
  await press(page, 'Save this checked label as a file');
  const file = await saved;
  expect(file.suggestedFilename()).toBe('checked-label.json');
  const chunks: Uint8Array[] = [];
  for await (const chunk of await file.createReadStream()) chunks.push(chunk as Uint8Array);
  expect(JSON.parse(chunks.map((chunk) => new TextDecoder().decode(chunk)).join(''))).toMatchObject({ isMadeUp: true, reading: { uses: [{ crop: 'Brinjal', formulation_dose_text: '200-300 g' }] } });
  await page.goto('/');
  await press(page, 'No pack? Try a made-up label');
  await expect(page.getByRole('button', { name: 'Picture card' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save this checked label as a file' })).toHaveCount(0);
});

test('the Listen button comes first, then the four actions two by two, then another crop, above the sections', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/');
  await press(page, 'No pack? Try a made-up label');
  await expect(title(page)).toHaveText('What the label says');
  const box = async (name: string) => {
    const found = await page.getByRole('button', { name, exact: true }).boundingBox();
    if (!found) throw new Error(name);
    return found;
  };
  const [listen, ask, tank, back, card, another] = await Promise.all(['Listen', 'Ask a question', 'How much for my tank?', 'Check that I understood', 'Picture card', 'Another crop on this label'].map(box));
  if (!listen || !ask || !tank || !back || !card || !another) throw new Error('a button is missing');
  expect(ask.y).toBeGreaterThan(listen.y);
  expect(tank.y).toBeCloseTo(ask.y, 0);
  expect(tank.x).toBeGreaterThan(ask.x + ask.width - 1);
  expect(card.y).toBeCloseTo(back.y, 0);
  expect(back.y).toBeGreaterThan(ask.y);
  expect(another.y).toBeGreaterThan(card.y);
  expect((await page.locator('.fact').first().boundingBox())?.y).toBeGreaterThan(another.y);
  await expectGoodScreen(page);
});
