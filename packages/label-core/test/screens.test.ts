import { describe, expect, it } from 'vitest';
import { SCREEN_TEXT, screenText } from '../src/screens.ts';
import { FIXED_TEXT, UNREVIEWED } from '../src/text.ts';

const places = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
/** English words are kept only when they are printed on the pack or the sprayer. */
const LATIN = /"A\.I\."|["(]?(?:Formulation|Product|Water|Dilution|Waiting period|Re-entry period|Clef|Document AI Extract|Saaras|Prism|Translate|Sarvam 105B|Sarvam|Bulbul|AI|SG|SC|EC|POISON|DANGER|CAUTION|HA|ml|kg|g)\b[").]?|\{\w+\}/g;

describe('the texts on the screens', () => {
  it.each(Object.entries(SCREEN_TEXT))('%s is written in each language, in its own script', (_, { en, hi, te }) => {
    expect(en).toMatch(/\p{Script=Latin}/u);
    expect(hi).toMatch(/\p{Script=Devanagari}/u);
    expect(te).toMatch(/\p{Script=Telugu}/u);
    expect(hi.replaceAll(LATIN, '')).not.toMatch(/[\p{Script=Latin}\p{Script=Telugu}]/u);
    expect(te.replaceAll(LATIN, '')).not.toMatch(/[\p{Script=Latin}\p{Script=Devanagari}]/u);
  });

  it.each(Object.entries(SCREEN_TEXT))('%s has the same places and the same numbers in each language', (_, { en, hi, te }) => {
    expect([places(hi), places(te)]).toEqual([places(en), places(en)]);
    const numbers = (text: string) => (text.match(/\p{Nd}+(?:\.\p{Nd}+)?/gu) ?? []).sort();
    expect([numbers(hi), numbers(te)]).toEqual([numbers(en), numbers(en)]);
  });

  it('fills in the places, and treats the value only as text', () => {
    expect(screenText('strength.title', 'en', { name: 'Testin' })).toBe('How strong is Testin?');
    expect(screenText('strength.title', 'hi', { name: '$& {name}' })).toBe('$& {name} की ताकत कितनी है?');
    expect(screenText('tank.byBoth', 'en', { area: '5.99 g', water: '6 g' })).toContain('By area: 5.99 g. By water: 6 g.');
    expect(screenText('common.next', 'te')).toBe('తర్వాత');
  });
});

describe('the drafts that wait for a native speaker', () => {
  const missing = Object.entries(FIXED_TEXT).filter(([name, { hi }]) => name !== 'caution' && hi === FIXED_TEXT.caution.hi).map(([name]) => name);

  it('are there for every text that still says the caution, and the app says none of them', () => {
    expect(Object.keys(UNREVIEWED).sort()).toEqual(missing.sort());
    const used = JSON.stringify(FIXED_TEXT);
    for (const { hi, te } of Object.values(UNREVIEWED)) {
      expect(hi).toMatch(/^[^\p{Script=Latin}\p{Script=Telugu}]+$/u);
      expect(te).toMatch(/^[^\p{Script=Latin}\p{Script=Devanagari}]+$/u);
      expect(used).not.toContain(hi);
      expect(used).not.toContain(te);
    }
  });
});
