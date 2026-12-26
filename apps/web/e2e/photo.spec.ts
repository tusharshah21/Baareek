import { expect, test } from '@playwright/test';
import { expectGoodScreen } from './look.ts';
import { keepSentPhotos, phonePhoto, sizeOf, takePhoto } from './photo.ts';

const reply = (page: import('@playwright/test').Page, body: object) => page.route('**/api/read', (route) => route.fulfill({ json: body }));

test('opens the back camera, or the gallery', async ({ page }) => {
  await page.goto('/');
  const camera = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Take a photo of the table' }).click();
  expect(await (await camera).element().getAttribute('capture')).toBe('environment');
  const gallery = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose a photo' }).click();
  expect(await (await gallery).element().getAttribute('capture')).toBeNull();
});

test('shows the photo before anything is sent', async ({ page }) => {
  const sent = await keepSentPhotos(page);
  await page.goto('/');
  await takePhoto(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Can you read the small print?');
  await expect(page.getByRole('img', { name: 'Your photo' })).toBeVisible();
  expect(await sent()).toEqual([]);
  await expectGoodScreen(page);
});

test('sends it upright, small enough and without a location', async ({ page }) => {
  const sent = await keepSentPhotos(page);
  await reply(page, { problem: 'no rows' });
  await page.goto('/');
  const original = await phonePhoto(page);
  expect(original.buffer.includes('Exif')).toBe(true);
  expect(sizeOf(original.buffer)).toEqual({ width: 4000, height: 3000 });
  await takePhoto(page);
  await page.getByRole('button', { name: 'Yes, use this photo' }).click();
  await expect(page.getByRole('button', { name: 'Take the photo again' })).toBeVisible();
  const [photo] = await sent();
  if (!photo) throw new Error('Nothing was sent.');
  expect(sizeOf(photo)).toEqual({ width: 2250, height: 3000 });
  expect(photo.length).toBeLessThan(4_000_000);
  expect(photo.includes('Exif')).toBe(false);
});

const PROBLEMS = {
  blurry: 'The photo is blurred.',
  dark: 'The photo is too dark.',
  unclear: 'The small print is not clear.',
  'wrong side': 'This photo does not show the table of crops and doses.',
  'partly read': 'Only a part of the photo could be read.',
  'no rows': 'I could not find a crop in this photo.',
  'no answer': 'The reading did not finish.',
};
for (const [problem, sentence] of Object.entries(PROBLEMS)) {
  test(`says what to do next when the problem is: ${problem}`, async ({ page }) => {
    await reply(page, { problem });
    await page.goto('/');
    await takePhoto(page);
    await page.getByRole('button', { name: 'Yes, use this photo' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(sentence);
    await expect(page.locator('.main-button:visible')).toHaveText('Take the photo again');
    await expect(page.getByRole('link', { name: 'Call Kisan Call Centre 1800-180-1551' })).toHaveCount(problem === 'no rows' ? 1 : 0);
    await expectGoodScreen(page);
  });
}

for (const problem of ['no credits', 'daily limit', 'busy']) {
  test(`does not blame the photo when the problem is: ${problem}`, async ({ page }) => {
    await reply(page, { problem });
    await page.goto('/');
    await takePhoto(page);
    await page.getByRole('button', { name: 'Yes, use this photo' }).click();
    await expect(page.getByText('Your photo is fine.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Take the photo again' })).toHaveCount(0);
    await expectGoodScreen(page);
  });
}

test('a lost connection is a problem with a next step, not a dead end', async ({ page }) => {
  await page.route('**/api/read', (route) => route.abort());
  await page.goto('/');
  await takePhoto(page);
  await page.getByRole('button', { name: 'Yes, use this photo' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The reading did not finish.');
});

test('a file that is not a photo says so', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[capture]').setInputFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a photo') });
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('I cannot open this file.');
});

test('a page from before the mode changed loads again, with the right notice', async ({ page }) => {
  await page.route('**/api/read', (route) => route.fulfill({ status: 409, json: { problem: 'reload' } }));
  await page.goto('/');
  await takePhoto(page);
  const loaded = page.waitForEvent('load');
  await page.getByRole('button', { name: 'Yes, use this photo' }).click();
  await loaded;
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Read a pesticide label');
});

const FRONT_PROBLEMS = {
  'wrong side': 'Turn the pack. Look for the product name and the coloured diamond.',
  unclear: 'Go closer, until the front of the pack fills the photo.',
  'partly read': 'Go closer. Take only the side with the product name and the coloured diamond.',
  'daily limit': 'Your photo is fine.',
};
for (const [problem, next] of Object.entries(FRONT_PROBLEMS)) {
  test(`the front of the pack has its own words, and can be left out, when the problem is: ${problem}`, async ({ page }) => {
    await page.goto('/');
    await takePhoto(page);
    await page.getByRole('button', { name: 'Yes, use this photo' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Now the front of the pack');
    await reply(page, { problem });
    await takePhoto(page);
    await page.getByRole('button', { name: 'Yes, use this photo' }).click();
    await expect(page.getByText(next)).toBeVisible();
    await expect(page.locator('main')).not.toContainText('table');
    await expectGoodScreen(page);
    await page.getByRole('button', { name: 'Go on without the front' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Which crop will you spray?');
  });
}
