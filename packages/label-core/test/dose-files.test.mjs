import { existsSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// Stryker can pass with a score of NaN when a pattern matches no file, so a rename would switch the check off.
it('every file held to the dose mutation score exists, and is left out of the other run', () => {
  const read = (name) => JSON.parse(readFileSync(new URL('../' + name, import.meta.url), 'utf8')).mutate;
  const dose = read('stryker.dose.config.json');
  expect(dose.length).toBeGreaterThan(0);
  expect(dose.filter((path) => !existsSync(new URL('../' + path, import.meta.url)))).toEqual([]);
  expect(read('stryker.config.json')).toEqual(['src/**/*.ts', ...dose.map((path) => '!' + path)]);
});
