import { expect, test, type Page } from '@playwright/test';
import { phonePhoto } from './photo.ts';
import { expectGoodScreen } from './look.ts';
import { press, title } from './steps.ts';

test.use({ permissions: ['microphone'], launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });

async function toAsk(page: Page): Promise<void> {
  await page.goto('/');
  await press(page, 'No pack? Try a made-up label');
  await press(page, 'Ask a question');
  await expect(title(page)).toHaveText('Ask about this label');
}
/** The server's reply to the clip. The checks themselves are tested in question.safety.test.ts and ask.test.ts. */
const replyWith = (page: Page, reply: object) => page.route('**/api/ask', (route) => route.fulfill({ json: reply }));
async function speak(page: Page): Promise<void> {
  await press(page, 'Speak');
  await expect(page.getByText('I am listening.')).toBeVisible();
  await page.waitForTimeout(300);
  await press(page, 'Stop, I am done');
}

test('one large button: tap to start, tap to stop, and the answer comes from the label and is played', async ({ page }) => {
  await toAsk(page);
  await expectGoodScreen(page);
  const box = await page.locator('.mic').boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(100);
  const spoken = page.waitForRequest('**/api/speak');
  await speak(page);
  await expect(title(page)).toHaveText('Answer');
  await expect(page.getByText('I heard: How much should I use?')).toBeVisible();
  await expect(page.locator('main').getByText('For Brinjal, against Borer: 200 to 300 g of the product per hectare.')).toBeVisible();
  expect((await spoken).postDataJSON()).toMatchObject({ say: 'dose' });
  await expect(page.locator('main .main-button').first()).toHaveText('Pause');
  await expect(page.locator('.judge')).toContainText('Saaras');
  await expect(page.locator('.judge')).toContainText('Prism');
  await expectGoodScreen(page);
});

test('an emergency in a question opens the card, and nothing about the product is on it', async ({ page }) => {
  await toAsk(page);
  await replyWith(page, { next: 'alarm', alarm: 'emergency' });
  await speak(page);
  await expect(title(page)).toHaveText('Emergency');
  await expect(page.locator('main a[href="tel:112"]')).toBeVisible();
  await expect(page.locator('main a[href="tel:1800116117"]')).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/Testkill|Brinjal|300 g/);
  await expectGoodScreen(page);
});

test('distress opens the help lines only', async ({ page }) => {
  await toAsk(page);
  await replyWith(page, { next: 'alarm', alarm: 'distress' });
  await speak(page);
  await expect(title(page)).toHaveText('You are not alone');
  await expect(page.locator('main a[href="tel:14416"]')).toBeVisible();
  await expect(page.locator('main')).not.toContainText(/Testkill|Brinjal|300 g|label|pesticide/i);
  await expect(page.locator('main img')).toHaveCount(0);
  await expectGoodScreen(page);
});

test('both show the emergency first, and are played one after the other', async ({ page }) => {
  await toAsk(page);
  await replyWith(page, { next: 'alarm', alarm: 'both' });
  const asked: string[] = [];
  page.on('request', (request) => { if (request.url().endsWith('/api/speak')) asked.push((request.postDataJSON() as { say: string }).say); });
  await speak(page);
  await expect(page.locator('main a[href="tel:112"]').first()).toBeVisible();
  await expect(page.locator('main a[href="tel:14416"]')).toBeVisible();
  await expect.poll(() => asked).toEqual(['emergency']);
  await expect(page.locator('main').getByRole('button', { name: 'Pause' })).toHaveCount(1);
  expect(asked).toEqual(['emergency']);
  // SPEC R7: the kind words are heard too, without a tap.
  await expect.poll(() => asked, { timeout: 15_000 }).toEqual(['emergency', 'distress']);
  await expect(page.locator('main').getByRole('button', { name: 'Pause' })).toHaveCount(1);
});

test('a question that could not be checked points to Emergency, and to the common questions', async ({ page }) => {
  await toAsk(page);
  await replyWith(page, { next: 'not checked' });
  await speak(page);
  await expect(page.getByRole('alert').filter({ hasText: 'press Emergency' })).toBeVisible();
  await page.unroute('**/api/ask');
  await page.route('**/api/ask', (route) => route.abort());
  await speak(page);
  await expect(page.getByText('There is no connection.')).toBeVisible();
});

test('the common questions work without a connection', async ({ page, context }) => {
  await toAsk(page);
  await context.setOffline(true);
  await press(page, 'Can I mix it with another product?');
  await expect(page.getByText("I can't tell you to mix products.")).toBeVisible();
  await press(page, 'Ask something else');
  await press(page, 'What do I wear?');
  await expect(page.locator('main').getByText('Cover your skin, eyes, nose and mouth.')).toBeVisible();
});

test('without a microphone it says so, and offers the common questions', async ({ page }) => {
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); });
  await toAsk(page);
  await press(page, 'Speak');
  await expect(page.getByRole('alert').filter({ hasText: 'I cannot use the microphone.' })).toBeVisible();
  await press(page, 'How much do I use?');
  await expect(title(page)).toHaveText('Answer');
  await expectGoodScreen(page);
});

test('leaving the screen lets go of the microphone and sends nothing', async ({ page }) => {
  await toAsk(page);
  let isSent = false;
  page.on('request', (request) => { isSent ||= request.url().endsWith('/api/ask'); });
  await press(page, 'Speak');
  await expect(page.getByText('I am listening.')).toBeVisible();
  await page.goBack();
  await expect(title(page)).toHaveText('What the label says');
  await page.waitForTimeout(500);
  expect(isSent).toBe(false);
});

/** Every sound that starts and every clip that is sent, in order. */
function follow(page: Page): string[] {
  const seen: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/api/speak')) seen.push((request.postDataJSON() as { say: string }).say);
    if (request.url().endsWith('/api/ask')) seen.push('clip');
  });
  return seen;
}

test('an answer that comes late never plays over the emergency card', async ({ page }) => {
  await toAsk(page);
  await page.route('**/api/ask', async (route) => {
    await new Promise((resolve) => { setTimeout(resolve, 1500); });
    await route.fulfill({ json: { next: 'answer', heard: 'How much?', say: 'dose', text: 'For Brinjal: 200 to 300 g.', needsHelp: false } }).catch(() => null);
  });
  const seen = follow(page);
  await speak(page);
  await press(page, 'Emergency');
  const card = page.getByRole('dialog', { name: 'Emergency' });
  await page.waitForTimeout(2500);
  expect(seen).toEqual(['clip', 'emergency']);
  await card.getByRole('button', { name: 'Close' }).click();
  await expect(title(page)).toHaveText('Ask about this label');
});

test('opening Emergency lets go of the microphone, and the clip is thrown away', async ({ page }) => {
  await toAsk(page);
  const seen = follow(page);
  await press(page, 'Speak');
  await expect(page.getByText('I am listening.')).toBeVisible();
  await press(page, 'Emergency');
  await expect(page.getByText('I am listening.')).toHaveCount(0);
  await page.waitForTimeout(500);
  // Its own sound, and no clip.
  expect(seen).toEqual(['emergency']);
  await page.getByRole('dialog', { name: 'Emergency' }).getByRole('button', { name: 'Close' }).click();
  await speak(page);
  await expect(title(page)).toHaveText('Answer');
});

test('lets go of the microphone when it cannot record', async ({ page }) => {
  await page.addInitScript(() => {
    const tracks: MediaStreamTrack[] = [];
    Object.assign(window, { tracks });
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (want) => {
      const stream = await real(want);
      tracks.push(...stream.getTracks());
      return stream;
    };
    MediaRecorder.prototype.start = () => { throw new DOMException('no', 'NotSupportedError'); };
  });
  await toAsk(page);
  await press(page, 'Speak');
  await expect(page.getByRole('alert').filter({ hasText: 'I cannot use the microphone.' })).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { tracks: MediaStreamTrack[] }).tracks.map(({ readyState }) => readyState))).toEqual(['ended']);
});

test('points to Emergency when the check takes too long, and does not call it a lost connection', async ({ page }) => {
  await page.clock.install();
  await page.route('**/api/ask', () => undefined);
  await toAsk(page);
  const asked = page.waitForRequest('**/api/ask');
  await speak(page);
  await asked;
  await page.clock.fastForward(61_000);
  await expect(page.getByText('If someone is ill or hurt, press Emergency.')).toBeVisible();
  await expect(page.getByText('There is no connection.')).toBeHidden();
});

test('the emergency screen also offers someone to talk to', async ({ page }) => {
  await toAsk(page);
  await replyWith(page, { next: 'alarm', alarm: 'emergency' });
  await speak(page);
  await press(page, 'I need to talk to someone');
  await expect(page.getByRole('dialog', { name: 'You are not alone' }).locator('a[href="tel:14416"]')).toBeVisible();
});

test('going back while the question is checked does not lose an emergency, and does lose an answer', async ({ page }) => {
  await toAsk(page);
  let release: (next: object) => void = () => undefined;
  await page.route('**/api/ask', async (route) => {
    const next = await new Promise<object>((resolve) => { release = resolve; });
    await route.fulfill({ json: next }).catch(() => undefined);
  });
  const askAndLeave = async () => {
    const asked = page.waitForRequest('**/api/ask');
    await speak(page);
    await asked;
    await page.evaluate(() => { window.history.back(); });
    await expect(title(page)).toHaveText('What the label says');
  };
  await askAndLeave();
  release({ next: 'answer', heard: 'x', say: 'dose', text: 'late answer', needsHelp: false });
  await page.waitForTimeout(500);
  await expect(title(page)).toHaveText('What the label says');
  await press(page, 'Ask a question');
  await askAndLeave();
  release({ next: 'alarm', alarm: 'emergency' });
  await expect(page.locator('main a[href="tel:112"]').first()).toBeVisible();
});

test('an emergency that comes after going back ends whatever runs then, and stays', async ({ page }) => {
  await toAsk(page);
  const releases: ((next: object) => void)[] = [];
  await page.route('**/api/ask', async (route) => {
    const next = await new Promise<object>((resolve) => { releases.push(resolve); });
    await route.fulfill({ json: next }).catch(() => undefined);
  });
  const askAloud = async () => {
    const asked = page.waitForRequest('**/api/ask');
    await speak(page);
    await asked;
  };
  await askAloud();
  await page.evaluate(() => { window.history.back(); });
  await press(page, 'Ask a question');
  await askAloud();
  await expect.poll(() => releases.length).toBe(2);
  releases[0]?.({ next: 'alarm', alarm: 'emergency' });
  await expect(page.locator('main a[href="tel:112"]').first()).toBeVisible();
  releases[1]?.({ next: 'answer', heard: 'x', say: 'dose', text: 'late answer', needsHelp: false });
  await page.waitForTimeout(500);
  await expect(page.locator('main a[href="tel:112"]').first()).toBeVisible();
});

test('distress that comes after going back and opening Emergency is there when the card is closed', async ({ page }) => {
  await toAsk(page);
  let release: (next: object) => void = () => undefined;
  await page.route('**/api/ask', async (route) => {
    const next = await new Promise<object>((resolve) => { release = resolve; });
    await route.fulfill({ json: next }).catch(() => undefined);
  });
  const asked = page.waitForRequest('**/api/ask');
  await speak(page);
  await asked;
  await page.locator('.top .emergency').click();
  release({ next: 'alarm', alarm: 'distress' });
  await page.waitForTimeout(300);
  await page.getByRole('dialog', { name: 'Emergency' }).getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('main a[href="tel:14416"]').first()).toBeVisible();
});

/** Holds each reply until the test lets it go. */
async function holdReplies(page: Page): Promise<((next: object) => void)[]> {
  const releases: ((next: object) => void)[] = [];
  await page.route('**/api/ask', async (route) => {
    const next = await new Promise<object>((resolve) => { releases.push(resolve); });
    await route.fulfill({ json: next }).catch(() => undefined);
  });
  return releases;
}
const goBack = (page: Page) => page.evaluate(() => { window.history.back(); });

test('a new photo that is still being prepared does not cover an emergency', async ({ page }) => {
  await page.addInitScript(() => {
    const real = window.createImageBitmap.bind(window);
    window.createImageBitmap = (async (...args: Parameters<typeof real>) => {
      await new Promise((resolve) => { setTimeout(resolve, 1500); });
      return real(...args);
    }) as typeof window.createImageBitmap;
  });
  await toAsk(page);
  const releases = await holdReplies(page);
  await speak(page);
  await expect.poll(() => releases.length).toBe(1);
  await goBack(page);
  await expect(title(page)).toHaveText('What the label says');
  await goBack(page);
  await expect(page.getByRole('button', { name: 'Try a made-up label' })).toBeVisible();
  await page.locator('input[capture]').setInputFiles(await phonePhoto(page));
  releases[0]?.({ next: 'alarm', alarm: 'emergency' });
  await expect(page.locator('main a[href="tel:112"]').first()).toBeVisible();
  await page.waitForTimeout(2500);
  await expect(page.locator('main a[href="tel:112"]').first()).toBeVisible();
});

test('two alarms from two questions are both on the screen', async ({ page }) => {
  await toAsk(page);
  const releases = await holdReplies(page);
  await speak(page);
  await expect.poll(() => releases.length).toBe(1);
  await goBack(page);
  await press(page, 'Ask a question');
  await speak(page);
  await expect.poll(() => releases.length).toBe(2);
  releases[0]?.({ next: 'alarm', alarm: 'emergency' });
  await expect(page.locator('main a[href="tel:112"]').first()).toBeVisible();
  releases[1]?.({ next: 'alarm', alarm: 'distress' });
  await expect(page.locator('main a[href="tel:14416"]').first()).toBeVisible();
  await expect(page.locator('main a[href="tel:1800116117"]').first()).toBeVisible();
});

test('distress that waited under the card is played when the card is closed', async ({ page }) => {
  await toAsk(page);
  const releases = await holdReplies(page);
  const asked: string[] = [];
  page.on('request', (request) => { if (request.url().endsWith('/api/speak')) asked.push((request.postDataJSON() as { say: string }).say); });
  await speak(page);
  await expect.poll(() => releases.length).toBe(1);
  await page.locator('.top .emergency').click();
  releases[0]?.({ next: 'alarm', alarm: 'distress' });
  await page.waitForTimeout(500);
  // Only the card itself.
  expect(asked).toEqual(['emergency']);
  await page.getByRole('dialog', { name: 'Emergency' }).getByRole('button', { name: 'Close' }).click();
  await expect.poll(() => asked).toEqual(['emergency', 'distress']);
});

test('two alarms in the same moment are both on the screen, and a tap in that moment does not cover them', async ({ page }) => {
  for (const [first, second] of [['emergency', 'distress'], ['distress', 'emergency']]) {
    await page.unrouteAll();
    await page.addInitScript(() => {
      const real = window.fetch.bind(window);
      const waiting: ((reply: Response) => void)[] = [];
      Object.assign(window, { waiting });
      window.fetch = (url, init) => (url === '/api/ask' ? new Promise((resolve) => { waiting.push(resolve); }) : real(url, init));
    });
    await toAsk(page);
    const count = () => page.evaluate(() => (window as unknown as { waiting: unknown[] }).waiting.length);
    await speak(page);
    await expect.poll(count).toBe(1);
    await goBack(page);
    await press(page, 'Ask a question');
    await speak(page);
    await expect.poll(count).toBe(2);
    await goBack(page);
    await expect(title(page)).toHaveText('What the label says');
    await page.evaluate((alarms) => {
      const { waiting } = window as unknown as { waiting: ((reply: Response) => void)[] };
      const push = window.history.pushState.bind(window.history);
      // A tap right after the alarm, before the screen is drawn.
      window.history.pushState = (...args) => {
        push(...args);
        window.history.pushState = push;
        const button = [...document.querySelectorAll('button')].find(({ textContent }) => textContent === 'Ask a question');
        queueMicrotask(() => { button?.click(); });
      };
      alarms.forEach((alarm, at) => { waiting[at]?.(Response.json({ next: 'alarm', alarm })); });
    }, [first, second]);
    await expect(page.locator('main a[href="tel:14416"]').first()).toBeVisible();
    await expect(page.locator('main a[href="tel:1800116117"]').first()).toBeVisible();
  }
});

test('distress that was still loading when Emergency was opened is played after the card is closed', async ({ page }) => {
  await page.addInitScript(() => {
    const real = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'play')?.value as () => Promise<void>;
    Object.assign(window, { plays: 0 });
    HTMLMediaElement.prototype.play = function play(this: HTMLMediaElement) {
      (window as unknown as { plays: number }).plays += 1;
      return real.call(this);
    };
  });
  const plays = () => page.evaluate(() => (window as unknown as { plays: number }).plays);
  await toAsk(page);
  await replyWith(page, { next: 'alarm', alarm: 'distress' });
  let release: () => void = () => undefined;
  await page.route('**/api/speak', async (route) => {
    if ((route.request().postDataJSON() as { say: string }).say === 'distress') await new Promise<void>((resolve) => { release = resolve; });
    await route.continue();
  });
  const before = await plays();
  const asked = page.waitForRequest('**/api/speak');
  await speak(page);
  await asked;
  await page.locator('.top .emergency').click();
  // The card plays its own message.
  await expect.poll(plays).toBe(before + 1);
  const arrived = page.waitForResponse('**/api/speak');
  release();
  await arrived;
  await page.waitForTimeout(500);
  expect(await plays()).toBe(before + 1);
  await page.getByRole('dialog', { name: 'Emergency' }).getByRole('button', { name: 'Close' }).click();
  await expect.poll(plays).toBe(before + 2);
});

test('an error page from the server points to Emergency, and is not called a lost connection', async ({ page }) => {
  await toAsk(page);
  await page.route('**/api/ask', (route) => route.fulfill({ status: 500, contentType: 'text/html', body: '<h1>Error</h1>' }));
  await speak(page);
  await expect(page.getByRole('alert').filter({ hasText: 'press Emergency' })).toBeVisible();
  await expect(page.getByText('There is no connection.')).toBeHidden();
});

test('distress that was playing when Emergency was opened goes on after the card is closed', async ({ page }) => {
  await page.addInitScript(() => {
    const sounds: HTMLMediaElement[] = [];
    Object.assign(window, { sounds });
    const real = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'play')?.value as () => Promise<void>;
    HTMLMediaElement.prototype.play = function play(this: HTMLMediaElement) {
      this.loop = true;
      if (!sounds.includes(this)) sounds.push(this);
      return real.call(this);
    };
  });
  // The sound of the alarm is the first one. The card has its own.
  const isPlaying = () => page.evaluate(() => (window as unknown as { sounds: HTMLMediaElement[] }).sounds[0]?.paused === false);
  await toAsk(page);
  await replyWith(page, { next: 'alarm', alarm: 'distress' });
  await speak(page);
  await expect(title(page)).toHaveText('You are not alone');
  await expect.poll(isPlaying).toBe(true);
  await page.locator('.top .emergency').click();
  await expect.poll(isPlaying).toBe(false);
  await page.getByRole('dialog', { name: 'Emergency' }).getByRole('button', { name: 'Close' }).click();
  await expect.poll(isPlaying).toBe(true);
});

test('a page that must load again waits until the emergency card is closed', async ({ page }) => {
  await page.goto('/');
  let release: () => void = () => undefined;
  await page.route('**/api/read', async (route) => {
    await new Promise<void>((resolve) => { release = resolve; });
    await route.fulfill({ status: 409, json: { problem: 'reload' } });
  });
  await page.evaluate(() => { Object.assign(window, { isSame: true }); });
  const isSame = () => page.evaluate(() => 'isSame' in window);
  await page.locator('input[capture]').setInputFiles(await phonePhoto(page));
  const asked = page.waitForRequest('**/api/read');
  await press(page, 'Yes, use this photo');
  await asked;
  await page.locator('.top .emergency').click();
  release();
  await page.waitForTimeout(500);
  const card = page.getByRole('dialog', { name: 'Emergency' });
  await expect(card).toBeVisible();
  expect(await isSame()).toBe(true);
  await card.getByRole('button', { name: 'I need to talk to someone' }).click();
  await page.getByRole('dialog', { name: 'You are not alone' }).getByRole('button', { name: 'Close' }).click();
  await page.waitForTimeout(500);
  await expect(card).toBeVisible();
  expect(await isSame()).toBe(true);
  const loaded = page.waitForEvent('load');
  await card.getByRole('button', { name: 'Close' }).click();
  await loaded;
  expect(await isSame()).toBe(false);
});

/** Every sound that a page makes, without an end, so that two at once are seen. */
async function keepSounds(page: Page): Promise<() => Promise<number>> {
  await page.addInitScript(() => {
    const sounds: HTMLMediaElement[] = [];
    Object.assign(window, { sounds });
    const real = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'play')?.value as () => Promise<void>;
    HTMLMediaElement.prototype.play = function play(this: HTMLMediaElement) {
      this.loop = true;
      if (!sounds.includes(this)) sounds.push(this);
      return real.call(this);
    };
  });
  return () => page.evaluate(() => (window as unknown as { sounds: HTMLMediaElement[] }).sounds.filter((sound) => !sound.paused).length);
}
const listens = (page: Page) => page.locator('main').getByRole('button', { name: /^(?:Listen|Pause|Go on|Listen again)$/ });

test('the emergency and the distress sound never play together', async ({ page }) => {
  const playing = await keepSounds(page);
  await toAsk(page);
  await replyWith(page, { next: 'alarm', alarm: 'both' });
  await page.route('**/api/speak', async (route) => {
    await new Promise((resolve) => { setTimeout(resolve, 1000); });
    await route.continue();
  });
  await speak(page);
  await expect(title(page)).toHaveText('Emergency');
  await listens(page).last().click();
  await expect.poll(playing).toBeGreaterThan(0);
  for (let at = 0; at < 10; at += 1) {
    expect(await playing()).toBeLessThan(2);
    await page.waitForTimeout(200);
  }
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect.poll(playing).toBe(0);
});

test('two alarms under the emergency card give one sound when it is closed', async ({ page }) => {
  const playing = await keepSounds(page);
  await toAsk(page);
  const releases = await holdReplies(page);
  await speak(page);
  await expect.poll(() => releases.length).toBe(1);
  await goBack(page);
  await press(page, 'Ask a question');
  await speak(page);
  await expect.poll(() => releases.length).toBe(2);
  await page.locator('.top .emergency').click();
  releases[0]?.({ next: 'alarm', alarm: 'distress' });
  await expect(page.locator('main a[href="tel:14416"]').first()).toBeAttached();
  releases[1]?.({ next: 'alarm', alarm: 'emergency' });
  await expect(page.locator('main a[href="tel:1800116117"]').first()).toBeAttached();
  await page.getByRole('dialog', { name: 'Emergency' }).getByRole('button', { name: 'Close' }).click();
  await expect.poll(playing).toBe(1);
  await page.waitForTimeout(1000);
  expect(await playing()).toBe(1);
});

test('a second alarm that closes the card for distress is heard', async ({ page }) => {
  const playing = await keepSounds(page);
  await toAsk(page);
  const releases = await holdReplies(page);
  await speak(page);
  await expect.poll(() => releases.length).toBe(1);
  await goBack(page);
  await press(page, 'Ask a question');
  await speak(page);
  await expect.poll(() => releases.length).toBe(2);
  releases[0]?.({ next: 'alarm', alarm: 'emergency' });
  await page.locator('main').getByRole('button', { name: 'I need to talk to someone' }).click();
  releases[1]?.({ next: 'alarm', alarm: 'distress' });
  await expect(page.locator('main a[href="tel:14416"]').first()).toBeVisible();
  await expect.poll(playing).toBe(1);
});

test('going back past an alarm does not speak about the product by itself', async ({ page }) => {
  const playing = await keepSounds(page);
  await toAsk(page);
  await press(page, 'How much do I use?');
  await expect.poll(playing).toBe(1);
  await press(page, 'Ask something else');
  await replyWith(page, { next: 'alarm', alarm: 'distress' });
  await speak(page);
  await expect(title(page)).toHaveText('You are not alone');
  await goBack(page);
  await goBack(page);
  await expect(page.getByText('200 to 300').first()).toBeVisible();
  await page.waitForTimeout(1500);
  expect(await playing()).toBe(0);
});

test('without a connection the app still points to Emergency, because nobody checked the words', async ({ page }) => {
  await toAsk(page);
  await page.route('**/api/ask', (route) => route.abort());
  await speak(page);
  const note = page.getByRole('alert').filter({ hasText: 'There is no connection.' });
  await expect(note).toBeVisible();
  await expect(note).toContainText('press Emergency');
});

test('the microphone stops when the person leaves the app, and nothing is sent', async ({ page }) => {
  const sent: string[] = [];
  page.on('request', (request) => { if (request.url().endsWith('/api/ask')) sent.push(request.url()); });
  await toAsk(page);
  await press(page, 'Speak');
  await expect(page.getByText('I am listening.')).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByText('I am listening.')).toBeHidden();
  await page.waitForTimeout(500);
  expect(sent).toEqual([]);
});

test('going forward to an answer does not play it again by itself', async ({ page }) => {
  await page.addInitScript(() => {
    const real = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'play')?.value as () => Promise<void>;
    Object.assign(window, { plays: 0 });
    HTMLMediaElement.prototype.play = function play(this: HTMLMediaElement) {
      (window as unknown as { plays: number }).plays += 1;
      return real.call(this);
    };
  });
  const plays = () => page.evaluate(() => (window as unknown as { plays: number }).plays);
  await toAsk(page);
  const before = await plays();
  await press(page, 'How much do I use?');
  await expect.poll(plays).toBe(before + 1);
  await goBack(page);
  await expect(title(page)).toHaveText('Ask about this label');
  await page.evaluate(() => { window.history.forward(); });
  await expect(title(page)).toHaveText('Answer');
  await page.waitForTimeout(1500);
  expect(await plays()).toBe(before + 1);
});

test('with both alarms, the kind words follow also when the emergency words are played again', async ({ page }) => {
  await toAsk(page);
  await replyWith(page, { next: 'alarm', alarm: 'both' });
  let release: () => void = () => undefined;
  let distress = 0;
  await page.route('**/api/speak', async (route) => {
    if ((route.request().postDataJSON() as { say: string }).say === 'distress' && (distress += 1) === 1) await new Promise<void>((resolve) => { release = resolve; });
    await route.continue().catch(() => null);
  });
  await speak(page);
  const main = page.locator('main');
  await expect.poll(() => distress, { timeout: 15_000 }).toBe(1);
  await main.getByRole('button', { name: 'Listen again' }).click();
  await expect(main.getByRole('button', { name: 'Pause' })).toHaveCount(1);
  release();
  await expect.poll(() => distress, { timeout: 15_000 }).toBe(2);
  await expect(main.getByRole('button', { name: 'Pause' })).toHaveCount(1);
});

test('an answer that needs the pest offers the confirmed crop and pest, and a tap gives and plays that answer', async ({ page }) => {
  await toAsk(page);
  await replyWith(page, { next: 'answer', heard: 'How much should I use?', say: 'back.pest', topic: 'dose', needsHelp: true, text: 'This answer needs the pest. If a button below shows your crop and pest, tap it. If not, ask the shopkeeper or agriculture officer.' });
  await speak(page);
  await expect(page.getByText('This answer needs the pest.')).toBeVisible();
  await expect(page.locator('main')).not.toContainText('200 to 300 g');
  await expectGoodScreen(page);
  const spoken = page.waitForRequest((request) => request.url().endsWith('/api/speak') && (request.postDataJSON() as { say: string }).say === 'dose');
  await press(page, 'Brinjal, Borer');
  await expect(page.getByText('For Brinjal, against Borer: 200 to 300 g of the product per hectare.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Brinjal, Borer' })).toHaveCount(0);
  await spoken;
});
