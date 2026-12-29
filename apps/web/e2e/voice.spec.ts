import { expect, test, type Page } from '@playwright/test';
import { expectGoodScreen } from './look.ts';
import { press, title } from './steps.ts';

const HINDI = 'Brinjal में Borer के लिए: 14 दिन';
/** A quarter of a second of silence, 8000 samples a second. */
const SOUND = Buffer.concat([Buffer.from('RIFF$\x08\0\0WAVEfmt \x10\0\0\0\x01\0\x01\0@\x1f\0\0@\x1f\0\0\x01\0\x08\0data\0\x08\0\0', 'latin1'), Buffer.alloc(2048, 128)]);

/** The app as it will be when a native speaker has checked what is spoken in Hindi: the phone and the server know one more review. */
async function withHindiVoice(page: Page): Promise<object[]> {
  const asked: object[] = [];
  await page.route('**/_next/static/**/*.js', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, body: (await response.text()).replace(/\[(\{language:"en",reviewer:)/, '[{language:"hi",reviewer:"Test",date:"2026-12-27",emergency:!0,distress:!0,templates:!0},$1') });
  });
  await page.route('**/api/speak', async (route) => {
    const body = route.request().postDataJSON() as { language: string; asWords?: boolean };
    asked.push(body);
    if (body.language !== 'hi') return route.continue();
    return body.asWords ? route.fulfill({ json: { words: HINDI } }) : route.fulfill({ contentType: 'audio/wav', body: SOUND });
  });
  return asked;
}

test('only English is checked today, so nobody is asked about the voice', async ({ page }) => {
  await page.goto('/');
  await expect(title(page)).toHaveText('Read a pesticide label');
  await expect(page.getByText('Language of the voice')).toHaveCount(0);
});

test('with a checked Hindi voice the screens stay English, and the Hindi sentence is shown while it plays', async ({ page }) => {
  const asked = await withHindiVoice(page);
  await page.goto('/');
  await page.setViewportSize({ width: 360, height: 640 });
  await expect(page.locator('summary')).toHaveText('Language: हिन्दी / English');
  await expect(page.locator('summary')).toBeInViewport({ ratio: 1 });
  await expect(page.getByText('This changes only the voice. The screens stay in English.')).toBeInViewport({ ratio: 1 });
  await expect(page.getByText('Hindi is being checked by a native speaker.')).toHaveCount(0);
  await expect(page.getByLabel('हिन्दी')).toBeHidden();
  await page.locator('summary').click();
  await expect(page.getByLabel('English')).toBeChecked();
  await page.getByLabel('हिन्दी').check();
  await expectGoodScreen(page);
  await press(page, 'No pack? Try a made-up label');
  await expect(title(page)).toHaveText('What the label says');
  await expect(page.getByLabel('हिन्दी')).toBeChecked();
  const block = page.locator('section', { hasText: 'Before harvest' }).first();
  await block.getByRole('button', { name: 'Listen: Before harvest' }).click();
  await expect(block.locator('[lang=hi]')).toHaveText(HINDI);
  await expect(block.getByText('wait 14 days between the last spray and the harvest.')).toBeVisible();
  expect(asked).toContainEqual(expect.objectContaining({ say: 'waiting', language: 'hi' }));
  await expectGoodScreen(page);

  await page.getByLabel('English').check();
  await expect(page.locator('main p[lang=hi]')).toHaveCount(0);
  await block.getByRole('button', { name: 'Listen: Before harvest' }).click();
  await expect(block.getByRole('button', { name: 'Pause: Before harvest' })).toBeVisible();
  expect(asked.at(-1)).toMatchObject({ say: 'waiting', language: 'en' });
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test('the emergency card speaks Hindi too', async ({ page }) => {
  const asked = await withHindiVoice(page);
  await page.goto('/');
  await page.locator('summary').click();
  await page.getByLabel('हिन्दी').check();
  await press(page, 'Emergency');
  await expect(page.getByRole('dialog', { name: 'Emergency' }).locator('p[lang=hi]')).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Emergency' }).getByText('This is an emergency.')).toBeVisible();
  expect(asked).toContainEqual(expect.objectContaining({ say: 'emergency', language: 'hi' }));
});
