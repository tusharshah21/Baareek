import { expect, test, type Page } from '@playwright/test';
import { press } from './steps.ts';

test.use({ permissions: ['microphone'], launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });

type Spoken = { text: string; lang: string };
/** A phone with these voices. The real one makes sound outside of the page, so a test cannot hear it. */
async function withVoices(page: Page, voices: { lang: string; localService: boolean }[]): Promise<void> {
  await page.addInitScript((list) => {
    const spoken: Spoken[] = [];
    let now: SpeechSynthesisUtterance | null = null;
    const tell = (one: SpeechSynthesisUtterance, name: 'start' | 'end') => { one.dispatchEvent(new Event(name)); };
    const phone = Object.assign(new EventTarget(), {
      getVoices: () => list,
      speak: (one: SpeechSynthesisUtterance) => {
        now = one;
        spoken.push({ text: one.text, lang: one.lang });
        setTimeout(() => { if (now === one) tell(one, 'start'); }, 10);
      },
      cancel: () => {
        const last = now;
        now = null;
        if (last) last.dispatchEvent(Object.assign(new Event('error'), { error: 'interrupted' }));
      },
      end: () => { if (now) tell(now, 'end'); now = null; },
      isSpeaking: () => now !== null,
    });
    class Utterance extends EventTarget {
      text: string;
      lang = '';
      voice = null;
      constructor(text: string) { super(); this.text = text; }
    }
    Object.defineProperty(window, 'speechSynthesis', { value: phone });
    Object.assign(window, { SpeechSynthesisUtterance: Utterance, spoken });
  }, voices);
  await page.route('**/api/speak', (route) => route.abort('internetdisconnected'));
  await page.goto('/');
}
const spokenOn = (page: Page) => page.evaluate(() => (window as unknown as { spoken: Spoken[] }).spoken);
const phone = (page: Page, what: 'end' | 'isSpeaking') => page.evaluate((name) => (window.speechSynthesis as unknown as Record<string, () => unknown>)[name]?.(), what);
const ENGLISH = [{ lang: 'en-IN', localService: true }];
const FAILED = 'I cannot play the sound now. Please read the text, or ask someone to read it to you.';
const OWN = "This is the phone's own voice.";

test('without internet the phone itself reads the emergency card, and the screen says so', async ({ page }) => {
  await withVoices(page, ENGLISH);
  await press(page, 'Emergency');
  const card = page.getByRole('dialog', { name: 'Emergency' });
  await expect(card.getByText(OWN)).toBeVisible();
  await expect(card.getByRole('button', { name: 'Pause' })).toBeVisible();
  const [first, ...more] = await spokenOn(page);
  expect(more).toEqual([]);
  expect(first?.lang).toBe('en-IN');
  expect((await card.locator('.large').first().innerText()).replaceAll(String.fromCharCode(160), ' ')).toBe(first?.text);
  await phone(page, 'end');
  await expect(card.getByRole('button', { name: 'Listen again' })).toBeVisible();
  await press(page, 'Listen again');
  await expect(card.getByRole('button', { name: 'Pause' })).toBeVisible();
  await press(page, 'Close');
  // The browser says that the card is closed a moment later. After that nothing may start again.
  await expect.poll(() => phone(page, 'isSpeaking')).toBe(false);
  await page.waitForTimeout(500);
  expect(await phone(page, 'isSpeaking')).toBe(false);
});

test('and the card for someone in distress, which takes over from the first', async ({ page }) => {
  await withVoices(page, ENGLISH);
  await press(page, 'Emergency');
  await expect(page.getByText(OWN)).toBeVisible();
  await press(page, 'I need to talk to someone');
  await expect.poll(async () => (await spokenOn(page)).at(-1)?.text).toContain('You are not alone.');
  await expect(page.getByRole('dialog', { name: 'You are not alone' }).getByRole('button', { name: 'Pause' })).toBeVisible();
});

test('nothing about a label is ever read by the phone', async ({ page }) => {
  await withVoices(page, ENGLISH);
  await press(page, 'No pack? Try a made-up label');
  await press(page, 'Listen');
  await expect(page.getByText(FAILED)).toBeVisible();
  expect(await spokenOn(page)).toEqual([]);
});

test('a phone with no voice of its own in this language keeps the text and says that there is no sound', async ({ page }) => {
  await withVoices(page, [{ lang: 'de-DE', localService: true }, { lang: 'en-US', localService: false }]);
  await press(page, 'Emergency');
  await expect(page.getByText(FAILED)).toBeVisible();
  expect(await spokenOn(page)).toEqual([]);
});

for (const alarm of ['distress', 'both']) {
  test(`an alarm in the phone's voice goes on after the emergency card is closed: ${alarm}`, async ({ page }) => {
    await withVoices(page, ENGLISH);
    await press(page, 'No pack? Try a made-up label');
    await press(page, 'Ask a question');
    await page.route('**/api/ask', (route) => route.fulfill({ json: { next: 'alarm', alarm } }));
    await press(page, 'Speak');
    await expect(page.getByText('I am listening.')).toBeVisible();
    await page.waitForTimeout(300);
    await press(page, 'Stop, I am done');
    await expect.poll(() => phone(page, 'isSpeaking')).toBe(true);
    await page.waitForTimeout(100);
    await page.locator('.top .emergency').click();
    const card = page.getByRole('dialog', { name: 'Emergency' });
    await expect(card.getByRole('button', { name: 'Pause' })).toBeVisible();
    await card.getByRole('button', { name: 'Close' }).click();
    await expect.poll(() => phone(page, 'isSpeaking')).toBe(true);
  });
}

test('the emergency sound is asked for at once, while the phone still looks for its own voice', async ({ page }) => {
  await page.addInitScript(() => {
    window.speechSynthesis.getVoices = () => [];
    const wait = window.setTimeout.bind(window);
    // The list of voices never comes, and the wait for it never ends.
    window.setTimeout = ((work: () => void, ms?: number) => (ms === 500 ? 0 : wait(work, ms))) as typeof window.setTimeout;
  });
  await page.goto('/');
  const asked = page.waitForRequest((request) => request.url().endsWith('/api/speak'), { timeout: 5000 });
  await page.getByRole('button', { name: 'Emergency', exact: true }).click();
  expect((await asked).postDataJSON()).toMatchObject({ say: 'emergency' });
});
