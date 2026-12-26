import { describe, expect, it } from 'vitest';
import { asciiDigits } from '../src/digits.ts';

describe('asciiDigits', () => {
  it.each([
    ['Devanagari', '०१२३४५६७८९'],
    ['Bengali', '০১২৩৪৫৬৭৮৯'],
    ['Gurmukhi', '੦੧੨੩੪੫੬੭੮੯'],
    ['Gujarati', '૦૧૨૩૪૫૬૭૮૯'],
    ['Odia', '୦୧୨୩୪୫୬୭୮୯'],
    ['Tamil', '௦௧௨௩௪௫௬௭௮௯'],
    ['Telugu', '౦౧౨౩౪౫౬౭౮౯'],
    ['Kannada', '೦೧೨೩೪೫೬೭೮೯'],
    ['Malayalam', '൦൧൨൩൪൫൬൭൮൯'],
    ['Latin', '0123456789'],
  ])('reads %s digits', (_script, digits) => {
    expect(asciiDigits(digits)).toBe('0123456789');
  });

  it('leaves everything else alone', () => {
    expect(asciiDigits('५०० मि.ली./हे')).toBe('500 मि.ली./हे');
  });

  it('refuses a number that mixes digit scripts, because one of them is probably a misread', () => {
    expect(asciiDigits('5०0')).toBeNull();
    expect(asciiDigits('५.5')).toBeNull();
    expect(asciiDigits('१,000')).toBeNull();
    expect(asciiDigits('१ 000')).toBeNull();
  });

  it('allows different scripts in separate numbers', () => {
    expect(asciiDigits('५०० / 100')).toBe('500 / 100');
  });
});
