import { expect, test } from '@playwright/test';
import { takePhoto as toPhoto } from './photo.ts';
import { expectGoodScreen } from './look.ts';
import { press, title, toCrops, toRow, typeAmount, typeRow } from './steps.ts';

const AFTER_TYPING = /^(?:Is this|Type) the crop\??$/;

test('a match goes on, with no dose from the AI on any screen', async ({ page }) => {
  await toRow(page);
  for (const heading of ['How much of the product?', 'What is that amount for?', 'How much water?', 'How many days before harvest?']) {
    await expect(title(page)).toHaveText(heading);
    expect(await page.locator('body').innerText()).not.toMatch(/200|300|500|\b14\b/);
    await expect(page.getByRole('img', { name: 'Photo of the table' }).first()).toBeInViewport();
    await expectGoodScreen(page);
    if (heading.includes('amount for')) {
      await page.getByLabel('One hectare (HA)').check();
      await press(page, 'Next');
    } else await typeAmount(page, heading, { p: '200', w: '500', d: '14' }[heading.includes('product') ? 'p' : heading.includes('water') ? 'w' : 'd'], heading.includes('product') ? '300' : '', heading.includes('product') ? 'g (gram)' : undefined);
  }
  await expect(title(page)).toHaveText(AFTER_TYPING);
});

test('asks again only for what differs, without saying what was read', async ({ page }) => {
  await toRow(page);
  await typeRow(page, { dose: ['200', '300'], water: '400', waiting: '14' });
  await expect(page.getByText('Please check this once more.')).toBeVisible();
  expect(await page.locator('body').innerText()).not.toMatch(/500|400/);
  await typeAmount(page, 'How much water?', '500');
  await expect(title(page)).toHaveText(AFTER_TYPING);
});

test('a row that failed a check is typed twice', async ({ page }) => {
  await toRow(page, 'Chilli');
  const chilli = { dose: ['500', '1000'], water: '500', waiting: '7' };
  await typeRow(page, chilli);
  await expect(page.getByText('Please check this once more.')).toBeVisible();
  await typeRow(page, chilli);
  await expect(title(page)).toHaveText(AFTER_TYPING);
});

test('a strength that does not fit is asked again with the row, once, and then gives the caution', async ({ page }) => {
  await toCrops(page);
  await page.getByRole('button', { name: 'Brinjal' }).click();
  const wrongStrength = async () => {
    await press(page, 'Fix it');
    await page.getByLabel('Type what is printed, such as 5% SC').fill('50%');
    await press(page, 'Next');
  };
  await wrongStrength();
  await typeRow(page);
  await typeRow(page);
  await expect(page.getByText('do not fit each other')).toBeVisible();
  await wrongStrength();
  await typeRow(page);
  await expect(page.getByText('I am not sure about this label yet.')).toBeVisible();
});

test('nothing printed, and words, can be typed in place of a number', async ({ page }) => {
  await toRow(page);
  await typeAmount(page, 'How much of the product?', '200', '300', 'g (gram)');
  await page.getByLabel('One hectare (HA)').check();
  await press(page, 'Next');
  await page.getByLabel('Words, not a number').check();
  await press(page, 'Next');
  await expect(page.getByText('Type the words that you see in the photo.')).toBeVisible();
  await page.getByLabel('Type the words').fill('wet treatment');
  await press(page, 'Next');
  await page.getByLabel('Nothing, or only a dash').check();
  await press(page, 'Next');
  await expect(page.getByText('Please check this once more.')).toBeVisible();
});

test('a dose for one tree gives the caution and a call button, and no value', async ({ page }) => {
  await toRow(page);
  await typeAmount(page, 'How much of the product?', '200', '', 'g (gram)');
  await page.getByLabel('Something else, such as one tree').check();
  await press(page, 'Next');
  await typeAmount(page, 'How much water?', '500');
  await typeAmount(page, 'How many days before harvest?', '14');
  await expect(page.getByText('I am not sure about this label yet. Treat it as dangerous')).toBeVisible();
  await expect(page.getByRole('link', { name: /1800-180-1551/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Take the photo again' })).toBeVisible();
  await expectGoodScreen(page);
});

test('a crop that is not on the list gets the approved sentence, a call and another photo', async ({ page }) => {
  await toCrops(page);
  await expectGoodScreen(page);
  await press(page, 'My crop is not here');
  await expect(page.getByText('I could not find that crop')).toBeVisible();
  await expect(page.getByRole('link', { name: /1800-180-1551/ })).toHaveAttribute('href', 'tel:18001801551');
  await expect(page.getByRole('button', { name: 'Take the photo again' })).toBeVisible();
  await expectGoodScreen(page);
});

test('the photo opens large, moves, and still has the emergency button', async ({ page }) => {
  await toRow(page);
  await page.getByRole('button', { name: /Make it bigger/ }).click();
  const viewer = page.getByRole('dialog', { name: 'Photo of the table' });
  await viewer.getByRole('button', { name: 'Bigger' }).click();
  const wide = await viewer.getByRole('img').boundingBox();
  expect(wide?.width).toBeGreaterThan(900);
  await expectGoodScreen(page);
  await viewer.getByRole('button', { name: 'Emergency' }).click();
  await expect(page.getByRole('dialog', { name: 'Emergency' })).toContainText('This is an emergency. Call 112 now.');
});

test('says it is a made-up label, and never that the photo is a crop', async ({ page }) => {
  await toRow(page);
  await expect(page.getByText('This is a made-up label, not your photo.')).toBeVisible();
  expect(await page.getByRole('img', { name: 'Photo of the table' }).first().getAttribute('src')).toBe('/made-up-table.svg');
});

test('the Back button of the phone goes to the last question', async ({ page }) => {
  await toRow(page);
  await typeAmount(page, 'How much of the product?', '200', '300', 'g (gram)');
  await expect(title(page)).toHaveText('What is that amount for?');
  await page.goBack();
  await expect(title(page)).toHaveText('How much of the product?');
  await page.goBack();
  await expect(title(page)).toHaveText('How strong is Testin?');
});

test('a lost connection keeps what was typed', async ({ page }) => {
  await toRow(page);
  await page.route('**/api/visit', (route) => route.abort(), { times: 1 });
  await typeRow(page);
  await expect(page.getByText('There is no connection.')).toBeVisible();
  await typeAmount(page, 'How many days before harvest?', '14');
  await expect(title(page)).toHaveText(AFTER_TYPING);
});

test('a new photo clears what was read and typed', async ({ page }) => {
  await toCrops(page);
  await press(page, 'My crop is not here');
  await page.route('**/api/read', (route) => route.fulfill({ json: { problem: 'blurry' } }));
  const { takePhoto } = await import('./photo.ts');
  await takePhoto(page);
  await press(page, 'Yes, use this photo');
  await expect(title(page)).toHaveText('The photo is blurred.');
  await expect(page.getByText('Brinjal')).toHaveCount(0);
  await expect(page.getByText('Your photo is not read.')).toBeVisible();
});

test('a reading that was changed or is too old starts again', async ({ page }) => {
  await page.route('**/api/visit', (route) => route.fulfill({ json: { next: 'start again' } }));
  await toRow(page);
  await typeRow(page);
  await expect(title(page)).toHaveText('Please start again');
});

test('says so when the AI could not read a cell, instead of blaming the person', async ({ page }) => {
  await toRow(page);
  await page.route('**/api/visit', (route) => route.fulfill({ json: { next: 'type again', fields: ['water', 'waiting'], notRead: ['water'] } }), { times: 1 });
  await typeRow(page);
  await expect(page.getByText('I could not read this in the photo.')).toBeVisible();
  await typeAmount(page, 'How much water?', '500');
  await expect(title(page)).toHaveText('How many days before harvest?');
  await expect(page.getByText('Please check this once more.')).toBeVisible();
});

test('says what is wrong with a number before it is sent', async ({ page }) => {
  await toRow(page);
  const next = async (first: string, second: string, message: string) => {
    await typeAmount(page, 'How much of the product?', first, second, 'g (gram)');
    await expect(page.getByText(message)).toBeVisible();
  };
  await next('2,5', '', 'Type 2.5 for two and a half, and 1000 for one thousand.');
  await next('300', '200', 'The second number must be larger than the first.');
  await next('0', '', 'I cannot use 0.');
});

test('a value that nobody can read gives the caution and a call', async ({ page }) => {
  await toRow(page);
  await press(page, 'I can\'t read it');
  await expect(title(page)).toHaveText('I cannot tell you this one');
  await expect(page.getByRole('link', { name: /1800-180-1551/ })).toBeVisible();
});

test('Back during a check goes to the last question, and a late answer changes nothing', async ({ page }) => {
  await toRow(page);
  let answer = () => {};
  const late = new Promise<void>((resolve) => { answer = resolve; });
  await page.route('**/api/visit', async (route) => { await late; await route.continue().catch(() => {}); }, { times: 1 });
  await typeRow(page);
  await expect(title(page)).toHaveText('Checking');
  await page.goBack();
  await expect(title(page)).toHaveText('How much water?');
  answer();
  await page.waitForTimeout(500);
  await expect(title(page)).toHaveText('How much water?');
});

test('the note about the connection goes away on another screen', async ({ page }) => {
  await toRow(page);
  await page.route('**/api/visit', (route) => route.abort(), { times: 1 });
  await typeRow(page);
  await expect(page.getByText('There is no connection.')).toBeVisible();
  await page.goBack();
  await expect(title(page)).toHaveText('How much water?');
  await expect(page.getByText('There is no connection.')).toHaveCount(0);
});

test('after a reload, Back never jumps forward', async ({ page }) => {
  await toCrops(page);
  await page.reload();
  await expect(title(page)).toHaveText('Read a pesticide label');
  await toPhoto(page);
  await expect(title(page)).toHaveText('Can you read the small print?');
  await page.goBack();
  await expect(title(page)).toHaveText('Read a pesticide label');
  await page.goBack();
  await expect(title(page)).toHaveText('Read a pesticide label');
});

test('beside a dose per litre, the water needs its own area', async ({ page }) => {
  const sent = async () => {
    await toRow(page);
    await typeAmount(page, 'How much of the product?', '5', '', 'g (gram)');
    await page.getByLabel('Some litres of water').check();
    await page.getByLabel('How many litres of water?').fill('10');
    await press(page, 'Next');
    await typeAmount(page, 'How much water?', '500', '', undefined, null);
  };
  await sent();
  await expect(page.getByText('That much water is for')).toBeVisible();
  await expectGoodScreen(page);
  await press(page, 'Next');
  await expect(page.getByText('Choose one of these.')).toBeVisible();
  await page.getByLabel('One acre').check();
  await press(page, 'Next');
  const asked = page.waitForRequest('**/api/visit');
  await typeAmount(page, 'How many days before harvest?', '14');
  expect((await asked).postDataJSON()).toMatchObject({ visit: { typings: [{ basis: 'per 10 litres of water', water: '500 L per acre' }] } });
});

test('beside a dose per hectare the area of the water is asked too, and never filled in', async ({ page }) => {
  await toRow(page);
  await typeAmount(page, 'How much of the product?', '200', '300', 'g (gram)');
  await page.getByLabel('One hectare (HA)').check();
  await press(page, 'Next');
  await typeAmount(page, 'How much water?', '500', '', undefined, 'One acre');
  const first = page.waitForRequest('**/api/visit');
  await typeAmount(page, 'How many days before harvest?', '14');
  expect((await first).postDataJSON()).toMatchObject({ visit: { typings: [{ water: '500 L per acre' }] } });
  await expect(page.getByText('Please check this once more.')).toBeVisible();
  const second = page.waitForRequest('**/api/visit');
  await typeAmount(page, 'How much water?', '500', '', undefined, 'No area is printed');
  expect((await second).postDataJSON()).toMatchObject({ visit: { typings: [{}, { water: 'nothing printed' }] } });
});

for (const [width, size] of [[360, '100%'], [360, '200%'], [768, '100%']] as const) {
  test(`the buttons of the photo are below it, never on the label (${String(width)} px, ${size})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 640 });
    await toRow(page, 'Brinjal', true);
    await page.addStyleTag({ content: `html { font-size: ${size} }` });
    const photo = await page.locator('.picture img').boundingBox();
    for (const name of ['.enlarge', '.swap']) {
      const box = await page.locator(name).boundingBox();
      expect(box?.y ?? 0).toBeGreaterThanOrEqual((photo?.y ?? 0) + (photo?.height ?? 9999));
    }
    const [swap, zoom] = [await page.locator('.swap').boundingBox(), await page.locator('.enlarge').boundingBox()];
    expect((swap?.x ?? 0) + (swap?.width ?? 9999)).toBeLessThanOrEqual(zoom?.x ?? 0);
  });
}

test('there is a way back to the list from "My crop is not here"', async ({ page }) => {
  await toCrops(page);
  await press(page, 'My crop is not here');
  await press(page, 'Back');
  await expect(title(page)).toHaveText('Which crop will you spray?');
});

test('the question about the area of the water gets the focus', async ({ page }) => {
  await toRow(page);
  await typeAmount(page, 'How much of the product?', '200', '300', 'g (gram)');
  await page.getByLabel('One hectare (HA)').check();
  await press(page, 'Next');
  await typeAmount(page, 'How much water?', '500', '', undefined, null);
  await expect(page.getByLabel('One hectare (HA)')).toBeFocused();
  await expect(page.getByLabel('One hectare (HA)')).not.toBeChecked();
});

test('on a phone on its side with large text, the photo does not stay over the question', async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await toRow(page);
  await page.addStyleTag({ content: 'html { font-size: 200% }' });
  const last = page.getByRole('button', { name: 'Next', exact: true });
  await last.scrollIntoViewIfNeeded();
  const photo = await page.locator('.pictures').boundingBox();
  expect((photo?.y ?? 0) + (photo?.height ?? 999)).toBeLessThanOrEqual(180);
});

test('a photo that is ready only after the person went on does not pull them back', async ({ page }) => {
  await page.addInitScript(() => {
    const real = window.createImageBitmap.bind(window);
    let count = 0;
    Object.assign(window, { createImageBitmap: async (file: Blob) => {
      count += 1;
      if (count > 1) await new Promise((resolve) => setTimeout(resolve, 1500));
      return real(file);
    } });
  });
  await page.goto('/');
  await toPhoto(page);
  await press(page, 'Yes, use this photo');
  await expect(title(page)).toHaveText('Now the front of the pack');
  await toPhoto(page);
  await press(page, 'I do not have the front');
  await expect(title(page)).toHaveText('Which crop will you spray?');
  await page.waitForTimeout(2000);
  await expect(title(page)).toHaveText('Which crop will you spray?');
});
