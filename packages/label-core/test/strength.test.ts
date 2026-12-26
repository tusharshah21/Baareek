import { describe, expect, it } from 'vitest';
import { checkStrength, isTechnicalAmount, parseStrength, shownName } from '../src/strength.ts';

const one = (strength_text: string | null, name = 'Testin') => [{ name, strength_text }];
const check = (ai: string | null, formulation: string | null, ingredients = one('5% w/w'), headings = { ai: 'g', formulation: 'ml' }, area = 'per ha') =>
  checkStrength({ ai_dose_text: ai, formulation_dose_text: formulation, area_basis: area }, headings, ingredients);
const status = (...args: Parameters<typeof check>) => check(...args).status;

describe('strength check: one ingredient', () => {
  it('passes 10 g with 200 ml at 5%, and fails when 200 is read as 2000', () => {
    expect(status('10', '200')).toBe('passed');
    expect(status('10', '2000')).toBe('failed');
  });

  it('fails when the doses are swapped, or the water volume is in the dose column', () => {
    expect(status('200', '10')).toBe('failed');
    expect(status('10', '500')).toBe('failed');
  });

  it('fails when only one side is a range', () => {
    expect(check('25-50', '500')).toMatchObject({ status: 'failed', reason: 'Only one of the two doses is a range.' });
    expect(status('25', '500-1000')).toBe('failed');
    expect(status('25-50', '500-1000')).toBe('passed');
  });

  it('fails when one end of a range is outside 15%, whichever end it is', () => {
    expect(status('25-50', '500-1200')).toBe('failed');
    expect(status('25-50', '300-1000')).toBe('failed');
  });

  it('fails a backwards range', () => {
    expect(status('50-25', '1000-500')).toBe('failed');
    expect(status('25-50', '1000-500')).toBe('failed');
  });

  it('counts exactly 15% as passed and just over as failed, measured from the expected value', () => {
    expect(status('10', '230')).toBe('passed');
    expect(status('10', '170')).toBe('passed');
    expect(status('10', '230.1')).toBe('failed');
    expect(status('10', '169.9')).toBe('failed');
  });

  it('compares both doses on the same volume of water', () => {
    expect(status('10 g/100 lit', '200 ml/100 lit')).toBe('passed');
    expect(status('10 g/100 lit', '20 ml/10 lit')).toBe('passed');
    expect(status('10 g/100 lit', '200 ml/10 lit')).toBe('failed');
  });

  it('compares both doses on the same area or weight of seed', () => {
    expect(status('24.71 g/ha', '200 ml/acre')).toBe('passed');
    expect(status('10 g/ha', '200 ml/acre')).toBe('failed');
    expect(status('1 g/kg seed', '200 ml/10 kg seed')).toBe('passed');
    expect(status('1 g/kg seed', '20 ml/10 kg seed')).toBe('failed');
  });

  it('is not checked when the two doses are on different kinds of basis', () => {
    expect(status('10 g/ha', '200 ml/100 lit')).toBe('not checked');
    expect(status('10-20 g/ha', '200 ml/100 lit')).toBe('not checked');
    expect(status('10', '200', one('5%'), undefined, 'per bigha')).toBe('not checked');
  });

  it.each([
    [null, '200'], ['', '200'], ['10', null], ['-', '200'], ['10', '200-266 (80-106/acre)'], ['10-', '200-'], ['10', '200 *'], ['10', '500 1000'],
  ])('is not checked when a dose is missing or only partly read: %j and %j', (ai, formulation) => {
    expect(status(ai, formulation)).toBe('not checked');
  });

  it('is not checked when a unit is missing, and never guesses one', () => {
    expect(status('10', '200', one('5%'), { ai: 'g', formulation: '' })).toBe('not checked');
    expect(status('10', '200', one('5%'), { ai: '', formulation: 'ml' })).toBe('not checked');
  });

  it('gives the reason in words', () => {
    expect(check('10', '200', one('5% salt')).reason).toBe('It is unclear if the dose is for the salt or the acid.');
    expect(check('10 ml', '200 ml', one('5%'), { ai: '', formulation: '' }).reason).toBe('A unit is missing or does not fit.');
    expect(check('10-', '200').reason).toBe('A dose is missing or only partly read.');
  });

  it('is not checked when the A.I. dose is a volume', () => {
    expect(status('10 ml', '200 ml', one('5%'), { ai: '', formulation: '' })).toBe('not checked');
  });

  it('uses the units: 0.2 litres is 200 ml', () => {
    expect(status('0.01 kg', '0.2 L')).toBe('passed');
  });

  it('is not checked when the dose unit does not fit a liquid or a powder', () => {
    const grams = { ai: 'g', formulation: 'g' };
    for (const strength of ['200 g/l', '20% w/v', '20% EC', '20% w/w SC']) {
      expect(check('100', '500', one(strength), grams)).toMatchObject({ status: 'not checked', reason: 'The dose unit does not fit this kind of product.' });
      expect(status('100', '500', one(strength))).toBe('passed');
    }
    for (const strength of ['20% WP', '20% w/w WG', '20% SP']) {
      expect(status('100', '500', one(strength))).toBe('not checked');
      expect(status('100', '500', one(strength), grams)).toBe('passed');
    }
    expect(status('100', '500', one('20% w/w'), grams)).toBe('passed');
  });

  it('reads "a.i." beside the A.I. dose, but not beside the product dose', () => {
    expect(status('10 g a.i.', '200')).toBe('passed');
    expect(status('10 g a.i./ha', '200')).toBe('passed');
    expect(status('10', '200 ml a.i.')).toBe('not checked');
  });

  it('never prints a value in its reason, because blind entry must not see one', () => {
    for (const [ai, formulation] of [['10', '200'], ['10', '2000'], ['25-50', '500'], [null, '200'], ['10-', '200']] as const) {
      expect(check(ai, formulation).reason).not.toMatch(/\d/);
    }
  });
});

describe('strength text', () => {
  it.each([
    ['5%', 0.05], ['14.50% w/w', 0.145], ['17.8 % W/W', 0.178], ['5% w/v', 0.05], ['5% m/m', 0.05], ['17.8% w/w SL', 0.178], ['5% SG', 0.05], ['5% भार/भार', 0.05], ['5% భా/భా', 0.05],
    ['14.50 శాతం', 0.145], ['14.50 శాతం భా/భా', 0.145], ['5.00 శాతం డబ్ల్యూ/డబ్ల్యూ', 0.05], ['5 प्रतिशत', 0.05], ['14.50% भार / भार', 0.145], ['५%', 0.05],
    ['200 g/l', 0.2], ['200 g/litre', 0.2], ['200 gm/L', 0.2], ['100%', 1],
  ])('reads %j', (text, strength) => {
    expect(parseStrength(text)).toBeCloseTo(strength, 10);
  });

  it.each([null, '', '5', '0%', '101%', '1 x 10^8 CFU/ml', '2 x 10^6 cfu/g', '5% of something', '200 g/kg', '200 ml/l', '200-300 g/l', '5.4.3%', '05%', '1200 g/l', '200 g/ha', '5०%', 'about 5%', '5%' + ' '.repeat(300)])('is null for %j', (text) => {
    expect(parseStrength(text)).toBeNull();
  });

  it('expects 500 ml from 100 g of A.I. at 200 g/l', () => {
    expect(status('100', '500', one('200 g/l'))).toBe('passed');
    expect(status('100', '50', one('200 g/l'))).toBe('failed');
  });

  it.each(['Testin technical', 'टैक्नीकल टेस्टिन', 'टेक्निकल टेस्टिन', 'तकनीकी टेस्टिन', 'టెస్టిన్ టెక్నికల్', 'Testin tech.', 'Testin (Tech)', 'Testin T.C.', 'Testin TC', 'टेक्नीकल टेस्टिन', 'टैक्निकल टेस्टिन', 'టెస్టిన్ టెక్నీకల్', 'टेक्\u{200D}निकल टेस्टिन', 'టెక్\u{200C}నికల్'])('never uses the technical amount in the composition table: %j', (name) => {
    expect(check('10', '200', one('5% w/w', name))).toMatchObject({ status: 'not checked', reason: 'The strength is missing, not understood, or the amount of technical ingredient.' });
  });

  it.each(['Testin sodium salt', 'Testin a.e.', 'Testin acid equivalent', 'Testin (as acid)', 'टेस्टिन लवण', 'టెస్టిన్ లవణం', 'Testin salts', 'Testin a. e.', 'Testin ae', 'टेस्टिन सॉल्ट', 'टेस्टिन साल्ट', 'टेस्टिन अम्ल', 'टेस्टिन एसिड', 'టెస్టిన్ సాల్ట్', 'టెస్టిన్ ఆమ్లం', 'టెస్టిన్ యాసిడ్'])('is not checked when the dose could mean a salt or an acid: %j', (name) => {
    expect(status('10', '200', one('5% w/w', name))).toBe('not checked');
  });

  it('looks for those words in the strength too', () => {
    expect(status('10', '200', one('5% a.e.'))).toBe('not checked');
    expect(status('10', '200', one('5% technical'))).toBe('not checked');
  });

  it('still fails a one-sided range when there is no strength', () => {
    expect(status('10-20', '200', [])).toBe('failed');
  });

  it('is not checked with no strength at all', () => {
    expect(status('10', '200', [])).toBe('not checked');
    expect(status('10', '200', one(null))).toBe('not checked');
  });
});

describe('strength check: several ingredients', () => {
  const two = [{ name: 'Testin', strength_text: '45%' }, { name: 'Provin', strength_text: '2.5%' }];

  it('checks every part when a dose is printed for each', () => {
    expect(status('90 + 5', '200', two)).toBe('passed');
    expect(status('90 g + 5 g', '200', two)).toBe('passed');
    expect(status('90+5 g', '200 ml', two, { ai: '', formulation: '' })).toBe('passed');
  });

  it('fails when one part is wrong, even though the total still fits', () => {
    expect(status('90 + 8', '200', two)).toBe('failed');
    expect(status('90 + 5', '300', two)).toBe('failed');
  });

  it.each(['95 (total)', 'Total 95', 'कुल 95', 'మొత్తం 95'])('uses the total only when the print says so: %j', (ai) => {
    expect(status(ai, '200', two)).toBe('passed');
    expect(status(ai, '400', two)).toBe('failed');
  });

  it('is not checked when one number could mean a part or the total', () => {
    expect(check('95', '200', two)).toMatchObject({ status: 'not checked', reason: 'It is unclear which ingredient the A.I. dose is for.' });
    expect(status('90', '200', two)).toBe('not checked');
  });

  it('is not checked when the number of parts and ingredients differ', () => {
    expect(status('90 + 5 + 1', '200', two)).toBe('not checked');
    expect(status('5 + 5', '200')).toBe('not checked');
  });

  it('is not checked when any strength or part is unreadable', () => {
    expect(status('90 + 5', '200', [{ name: 'Testin', strength_text: '45%' }, { name: 'Provin', strength_text: null }])).toBe('not checked');
    expect(status('95 total', '200', [{ name: 'Testin', strength_text: '45%' }, { name: 'Provin', strength_text: null }])).toBe('not checked');
    expect(status('90 + 5-', '200', two)).toBe('not checked');
    expect(status('90 + ', '200', two)).toBe('not checked');
  });

  it('looks at every ingredient, not only the first', () => {
    const second = (name: string, strength_text: string) => [{ name: 'Testin', strength_text: '45%' }, { name, strength_text }];
    expect(status('90 + 5', '200', second('Provin technical', '2.5%'))).toBe('not checked');
    expect(status('90 + 5', '200', second('Provin salt', '2.5%'))).toBe('not checked');
    expect(status('90 + 5', '200', second('Provin', '2.5% WP'))).toBe('not checked');
    expect(status('90 + 5', '200', second('Provin '.repeat(50), '2.5%'))).toBe('not checked');
  });

  it('looks at the unit and basis of every part', () => {
    const none = { ai: '', formulation: 'ml' };
    expect(status('90 g + 5 ml', '200', two, none)).toBe('not checked');
    expect(check('90 g/ha + 5 g/kg seed', '200', two, none).reason).toBe('The two doses are not on the same basis, or it is missing.');
  });

  it('reads the unit of a shared part and the word a.i. in any form', () => {
    const none = { ai: '', formulation: 'ml' };
    for (const ai of ['90+5 g a.i.', '90 + 5 g ai', '90 +5 g a.i', '(total) 95 g']) expect(status(ai, '200', two, none)).toBe('passed');
  });

  it('checks ranges for each part', () => {
    expect(status('90-180 + 5-10', '200-400', two)).toBe('passed');
    expect(check('90-180 + 5', '200-400', two).reason).toBe('Only one of the two doses is a range.');
    expect(status('90 + 5-10', '200', two)).toBe('failed');
  });

  it('does not use one ingredient\'s total for a single product', () => {
    expect(status('10 total', '200')).toBe('passed');
  });
});

it('runs again with a corrected strength', () => {
  expect(status('10', '200', one('50%'))).toBe('failed');
  expect(status('10', '200', one('5%'))).toBe('passed');
});

describe('known blind spots: these pass, so the person must still catch them', () => {
  it.each([
    ['a misread inside 15%: 200 read as 230', '10', '230'],
    ['both ranges cut to the same end', '25', '500'],
    ['both doses taken from another row', '11', '220'],
    ['an extra zero on both doses', '100', '2000'],
  ])('%s', (_name, ai, formulation) => {
    expect(status(ai, formulation)).toBe('passed');
  });

  it('a wrong area read from the heading', () => {
    expect(status('10', '200', one('5%'), undefined, 'per acre')).toBe('passed');
  });
});

describe('the name shown in the strength question', () => {
  it.each([
    ['Testin technical (Min. purity 92%)', 'Testin'], ['Testin Tech.', 'Testin'], ['टेस्टिन टैक्नीकल', 'टेस्टिन'], ['టెస్టిన్ టెక్నికల్', 'టెస్టిన్'], ['2,4-D', '2,4-D'],
    ['Testin', 'Testin'], ['Technical Testin 5.43%', null], ['Testin 5.43% w/w', null], ['Testin 54.3 g/l', null], ['Testin 543g/l', null], [null, null], ['', null],
  ])('never carries an amount: %s', (name, shown) => {
    expect(shownName(name)).toBe(shown);
  });
});

it.each(['51', '51%', '510 g/l'])('knows a whole technical amount when it is typed: %s', (typed) => {
  expect(isTechnicalAmount(typed, one('51% w/w', 'Testin Tech.'))).toBe(true);
  expect(isTechnicalAmount(typed, one('51% w/w'))).toBe(false);
  expect(isTechnicalAmount('50% WP', one('51% w/w', 'Testin Tech.'))).toBe(false);
});

it('finds no technical amount in something empty or too long to read', () => {
  expect(isTechnicalAmount('5%', [{ name: null, strength_text: null }])).toBe(false);
  expect(isTechnicalAmount(`5% ${'x'.repeat(5000)}`, one('5%', 'Testin Tech.'))).toBe(false);
});
