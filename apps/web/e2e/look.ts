import { AxeBuilder } from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** CONSTRAINTS.md: zero axe violations, 7:1 contrast at any size, and colour only on the toxicity diamond. */
export async function expectGoodScreen(page: Page): Promise<void> {
  const { violations } = await new AxeBuilder({ page })
    .options({
      runOnly: { type: 'tag', values: TAGS },
      rules: { 'color-contrast-enhanced': { enabled: true } },
    })
    .analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map(({ html }) => html).join(' ')}`)).toEqual([]);

  // Emergency is one tap away, also at the end of a long screen, and everything is large enough for a thumb.
  const emergency = page.getByRole('button', { name: 'Emergency' }).last();
  if ((await page.getByRole('dialog', { name: 'Emergency' }).count()) === 0) {
    await page.evaluate(() => { window.scrollTo(0, document.body.scrollHeight); });
    await expect(emergency).toBeInViewport({ ratio: 1 });
    await page.evaluate(() => { window.scrollTo(0, 0); });
  }
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('button, a, input:not([type=radio]), label:has(input)')].flatMap((element) => {
      const { width, height } = element.getBoundingClientRect();
      return element.checkVisibility() && Math.min(width, height) < 56 ? [`${element.textContent} ${String(width)}x${String(height)}`] : [];
    }),
  );
  expect(small).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);

  // axe asks only 4.5:1 of large text.
  const weak = await page.evaluate(() => {
    const parts = (colour: string) => (colour.match(/[\d.]+/g) ?? []).map(Number);
    const light = (colour: string) => {
      const [r = 0, g = 0, b = 0] = parts(colour).map((part) => (part / 255 <= 0.04045 ? part / 255 / 12.92 : ((part / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const behind = (element: Element | null): string => {
      if (!element) return 'rgb(255, 255, 255)';
      const colour = getComputedStyle(element).backgroundColor;
      return (parts(colour)[3] ?? 1) > 0 ? colour : behind(element.parentElement);
    };
    return [...document.querySelectorAll('body *')].flatMap((element) => {
      const hasText = [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim());
      if (!hasText || !element.checkVisibility()) return [];
      const [a, b] = [light(getComputedStyle(element).color), light(behind(element))];
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      return ratio < 7 ? [`${element.textContent.trim().slice(0, 40)} ${ratio.toFixed(1)}`] : [];
    });
  });
  expect(weak).toEqual([]);

  const coloured = await page.evaluate(() =>
    [...document.querySelectorAll('body, body *')].flatMap((element) => {
      if (element.closest('[data-diamond], img, head')) return [];
      const style = getComputedStyle(element);
      return [style.color, style.backgroundColor, style.borderTopColor, style.fill, style.outlineColor].flatMap((colour) => {
        const [r = 0, g = 0, b = 0, alpha = 1] = (colour.match(/[\d.]+/g) ?? []).map(Number);
        return alpha > 0 && Math.max(r, g, b) - Math.min(r, g, b) > 24 ? [`${element.tagName} ${colour}`] : [];
      });
    }),
  );
  expect(coloured).toEqual([]);
}
