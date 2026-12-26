import { describe, expect, it } from 'vitest';
import { calculateTank, TANK_CHOICES, type Tank } from '../src/calculator.ts';
import { ACRES_PER_HECTARE } from '../src/strength.ts';
import { parseDose, parseWater, type Dose } from '../src/values.ts';

const dose = (text: string, unit = 'ml', basis = 'per hectare') => parseDose(text, { unit, basis }).value;
const water = (text: string, basis = 'per hectare') => parseWater(text, { unit: 'L', basis }).value;
const tank = (doseText: string, waterText: string, litres: number, perAcre: number | null) => calculateTank(dose(doseText), water(waterText), { litres, perAcre });

describe('worked examples in SPEC section 11', () => {
  it('500 ml in 500 litres per hectare, 15 litre tank, 13.5 tanks per acre: 14.5 ml', () => {
    expect(tank('500', '500', 15, 13.5)).toEqual({ amount: 14.5, unit: 'ml', isLowerOfRange: false, byArea: 14.99, byWater: 15 });
  });

  it('with 13 tanks per acre, the water cap gives 15 ml, not 15.5', () => {
    expect(tank('500', '500', 15, 13)).toEqual({ amount: 15, unit: 'ml', isLowerOfRange: false, byArea: 15.57, byWater: 15 });
  });

  it('5 g per 10 litres, 15 litre tank: 7.5 g', () => {
    expect(calculateTank(dose('5 g/10 lit', 'g'), null, { litres: 15, perAcre: null })).toEqual({ amount: 7.5, unit: 'g', isLowerOfRange: false, byArea: null, byWater: 7.5 });
  });

  it('says when an amount was not checked by area', () => {
    expect(tank('500', '500', 15, 13.5)).toMatchObject({ byArea: 14.99 });
    expect(calculateTank(dose('5 g/10 lit', 'g'), water('500'), { litres: 15, perAcre: 13.5 })).toMatchObject({ amount: 7.5, byArea: null });
  });
});

describe('dose per area', () => {
  it('does not convert a dose or water that is already per acre', () => {
    expect(calculateTank(dose('200', 'ml', 'per acre'), water('200', 'per acre'), { litres: 10, perAcre: 20 })).toMatchObject({ amount: 10, byArea: 10, byWater: 10 });
  });

  it('compares a dose per hectare with water per acre on the same area', () => {
    expect(calculateTank(dose('2471'), water('200', 'per acre'), { litres: 10, perAcre: 20 })).toMatchObject({ amount: 50, byArea: 50, byWater: 50 });
    expect(calculateTank(dose('1000', 'ml', 'per acre'), water('494.2'), { litres: 10, perAcre: 20 })).toMatchObject({ amount: 50, byArea: 50, byWater: 50 });
  });

  it('uses the lowest printed water for the strength of the mix', () => {
    expect(tank('500', '500-1000', 15, 20)).toMatchObject({ byArea: 10.12, byWater: 15, amount: 10 });
  });

  it('allows water up to 10% outside the printed amount, and no more', () => {
    const perAcre = (litres: number) => calculateTank(dose('500', 'ml', 'per acre'), water('100-200', 'per acre'), { litres: 10, perAcre: litres / 10 });
    expect(perAcre(90).amount).not.toBeNull();
    expect(perAcre(220).amount).not.toBeNull();
    expect(perAcre(89.9)).toEqual({ amount: null, why: 'different water' });
    expect(perAcre(220.1)).toEqual({ amount: null, why: 'different water' });
  });

  it('gives no amount without tanks per acre, and works out the number to ask about from one water value', () => {
    expect(tank('500', '500', 15, null)).toEqual({ amount: null, why: 'count tanks', ask: 13.5 });
    expect(tank('500', '500', 10, null)).toEqual({ amount: null, why: 'count tanks', ask: 20 });
    expect(calculateTank(dose('200', 'ml', 'per acre'), water('200', 'per acre'), { litres: 16, perAcre: null })).toEqual({ amount: null, why: 'count tanks', ask: 12.5 });
    expect(tank('500', '500-750', 15, null)).toEqual({ amount: null, why: 'count tanks' });
  });

  it('asks about no number when half tanks are too coarse for the printed water', () => {
    const ask = (perAcre: string, litres: number) => calculateTank(dose('200', 'ml', 'per acre'), water(perAcre, 'per acre'), { litres, perAcre: null });
    expect(ask('32', 25)).toEqual({ amount: null, why: 'count tanks' });
    expect(ask('5', 25)).toEqual({ amount: null, why: 'count tanks' });
    expect(ask('55', 20)).toMatchObject({ ask: 3 });
    expect(ask('45', 20)).toEqual({ amount: null, why: 'count tanks' });
    expect(ask('50', 20)).toMatchObject({ ask: 2.5 });
  });

  it('gives an amount when the person says yes to that number', () => {
    for (const litres of TANK_CHOICES) {
      for (const printed of ['200', '375', '500', '1000']) {
        const asked = tank('500', printed, litres, null);
        if (!('ask' in asked)) throw new Error('nothing to ask');
        expect(tank('500', printed, litres, asked.ask).amount).not.toBeNull();
      }
    }
  });

  it('may end up to 10% below the printed dose per area, and gives no amount past that', () => {
    const at = (perAcre: number, printed = '200') => calculateTank(dose(printed, 'ml', 'per acre'), water('200', 'per acre'), { litres: 10, perAcre });
    expect(at(18)).toMatchObject({ amount: 10, byArea: 11.11, byWater: 10 });
    expect(at(18, '205')).toEqual({ amount: null, why: 'below the label' });
    expect(at(18.5, '205')).toMatchObject({ amount: 10 });
  });
});

describe('a dose range', () => {
  it('uses the lower number, says so, and rounds up', () => {
    expect(tank('500-600', '500', 15, 13.5)).toMatchObject({ amount: 15, isLowerOfRange: true, byArea: 14.99 });
    expect(calculateTank(dose('5.1-6 g/10 lit', 'g'), null, { litres: 15, perAcre: null })).toMatchObject({ amount: 7.7, byWater: 7.65, isLowerOfRange: true });
  });

  it('rounds down when rounding up would pass the printed maximum per area', () => {
    expect(tank('500-501', '500', 16, 12.9)).toMatchObject({ byArea: 15.69, byWater: 16, amount: 15.5 });
  });

  it('rounds down when rounding up would pass the printed maximum strength', () => {
    expect(calculateTank(dose('101-102 ml/100 lit'), null, { litres: 15, perAcre: null })).toMatchObject({ byWater: 15.15, amount: 15 });
    expect(tank('101-102', '100', 15, 2.7)).toMatchObject({ byWater: 15.15, amount: 15 });
  });

  it('mixes the lower dose in the lowest printed water, never the higher dose', () => {
    expect(tank('500-1000', '500-750', 15, 13.5)).toMatchObject({ amount: 15, byArea: 14.99, byWater: 15 });
    expect(tank('500-1000', '500-750', 15, 13)).toMatchObject({ amount: 15, byArea: 15.57, byWater: 15 });
  });

  it('may round up to exactly the printed maximum', () => {
    expect(calculateTank(dose('100-103.3 ml/100 lit'), null, { litres: 15, perAcre: null })).toMatchObject({ amount: 15 });
    expect(calculateTank(dose('101-110 ml/100 lit'), null, { litres: 15, perAcre: null })).toMatchObject({ amount: 15.5 });
    expect(calculateTank(dose('99-100 ml/100 lit'), null, { litres: 15, perAcre: null })).toMatchObject({ byWater: 14.85, amount: 15 });
  });
});

it('never shows working that contradicts the answer', () => {
  expect(tank('500', '500', 15, 13.49)).toMatchObject({ byArea: 14.99, byWater: 15, amount: 14.5 });
  expect(tank('75', '291-687', 16, 16)).toMatchObject({ byArea: 1.89, amount: 1.8 });
  const almostOne = (perTen: number) => calculateTank({ min: perTen, max: perTen, unit: 'ml', basis: { per: 'water', litres: 10 } }, null, { litres: 10, perAcre: null });
  expect(almostOne(0.9999999995)).toEqual({ amount: null, why: 'too small to measure' });
  expect(almostOne(0.99999999999)).toMatchObject({ amount: 1 });
});

describe('rounding', () => {
  const single = (perTen: string) => calculateTank(dose(`${perTen} ml/10 litre`), null, { litres: 10, perAcre: null });

  it.each([
    ['1', 1], ['1.09', 1], ['9.99', 9.9], ['10', 10], ['10.49', 10], ['99.9', 99.5], ['100', 100], ['104.9', 100], ['1234', 1230],
    ['1.1', 1.1], ['2.3', 2.3], ['4.6', 4.6], ['8.2', 8.2],
  ])('a single dose of %j goes down to %j', (printed, amount) => {
    expect(single(printed)).toMatchObject({ amount });
  });

  it('rounds the lower end of a range up in the same steps', () => {
    const range = (text: string) => calculateTank(dose(`${text} ml/10 litre`), null, { litres: 10, perAcre: null });
    expect(range('1.01-9')).toMatchObject({ amount: 1.1 });
    expect(range('2.3-9')).toMatchObject({ amount: 2.3 });
    expect(range('10.1-90')).toMatchObject({ amount: 10.5 });
    expect(range('101-900')).toMatchObject({ amount: 105 });
  });

  it.each(['0.99', '0.5', '0.99-5'])('gives no number below 1: %j', (printed) => {
    expect(single(printed)).toEqual({ amount: null, why: 'too small to measure' });
  });
});

describe('no number when anything is missing', () => {
  const missing = { amount: null, why: 'missing value' };
  const full: Tank = { litres: 15, perAcre: 13.5 };

  it('a missing dose, water, unit or basis', () => {
    expect(calculateTank(null, water('500'), full)).toEqual(missing);
    expect(calculateTank(dose('500'), null, full)).toEqual(missing);
    expect(calculateTank(dose('500', ''), water('500'), full)).toEqual(missing);
    expect(calculateTank(dose('500', 'ml', ''), water('500'), full)).toEqual(missing);
    expect(calculateTank(dose('500'), water('500', ''), full)).toEqual(missing);
  });

  it('never returns NaN or Infinity, even for a tank no one owns', () => {
    const huge = { litres: 1e308, perAcre: null };
    expect(calculateTank(dose('5 g/l', 'g'), null, huge)).toEqual({ amount: null, why: 'bad tank' });
    expect(calculateTank(dose('5000'), water('500'), huge)).toEqual({ amount: null, why: 'bad tank' });
    expect(calculateTank(dose('0.0000001 g/0.01 l', 'g'), null, huge)).toEqual({ amount: null, why: 'bad tank' });
    expect(calculateTank(dose('500'), water('500'), { litres: 15 } as Tank)).toEqual({ amount: null, why: 'bad tank' });
  });

  it.each([5, 25, ...TANK_CHOICES])('works for a backpack sprayer of %j litres', (litres) => {
    expect(calculateTank(dose('5 ml/lit'), null, { litres, perAcre: null })).toMatchObject({ amount: litres * 5 });
  });

  it.each([4.99, 25.01, 1500, 1e308, 0, -15, NaN, Infinity])('refuses a tank of %j litres', (litres) => {
    expect(calculateTank(dose('5 ml/lit'), null, { litres, perAcre: null })).toEqual({ amount: null, why: 'bad tank' });
    expect(tank('500', '500', litres, 13.5)).toEqual({ amount: null, why: 'bad tank' });
  });

  it('offers the common sizes', () => {
    expect(TANK_CHOICES).toEqual([10, 15, 16, 20]);
  });

  it('does not need the tank count for a dose per volume', () => {
    expect(calculateTank(dose('5 ml/10 lit'), null, { litres: 15, perAcre: 0 })).toMatchObject({ amount: 7.5 });
  });

  it('a dose per weight of seed', () => {
    expect(calculateTank(dose('5 g/kg seed', 'g'), water('500'), full)).toEqual({ amount: null, why: 'seed dose' });
  });

  it.each([0, -1, NaN, Infinity])('a tank size or tank count of %j', (bad) => {
    expect(calculateTank(dose('500'), water('500'), { litres: bad, perAcre: 13.5 })).toEqual({ amount: null, why: 'bad tank' });
    expect(calculateTank(dose('500'), water('500'), { litres: 15, perAcre: bad })).toEqual({ amount: null, why: 'bad tank' });
  });
});

it('never passes the printed maximum per area or per litre of water, and never falls short of the lower number without need', () => {
  let answers = 0;
  for (const min of [120, 333, 500, 987.5, 2000]) {
    for (const extra of [0, 1, 40, 500]) {
      for (const lowWater of [200, 375, 500]) {
        for (const moreWater of [0, 250]) {
          for (const litres of [9, 10, 15, 16, 20]) {
            for (const perAcre of [8, 10.5, 13.5, 20, 27]) {
              const printed: Dose = { min, max: min + extra, unit: 'ml', basis: { per: 'hectare' } };
              const result = calculateTank(printed, { min: lowWater, max: lowWater + moreWater, basis: { per: 'hectare' } }, { litres, perAcre });
              if (result.amount === null) continue;
              answers++;
              const perHectare = result.amount * perAcre * ACRES_PER_HECTARE;
              expect(perHectare).toBeLessThanOrEqual(printed.max + 1e-6);
              expect(perHectare).toBeGreaterThanOrEqual(printed.min * 0.9 - 1e-6);
              expect(result.amount / litres).toBeLessThanOrEqual(printed.max / lowWater + 1e-9);
            }
          }
        }
      }
    }
  }
  expect(answers).toBeGreaterThan(100);
});

it('granules in kg with no water never give an amount for a tank', () => {
  const granules = parseDose('18.75-25.00', { unit: 'kg', basis: 'per hectare' }).value;
  expect(granules).toMatchObject({ min: 18750, max: 25000, unit: 'g' });
  for (const litres of TANK_CHOICES) {
    for (const perAcre of [null, 10, 13.5]) expect(calculateTank(granules, water('-'), { litres, perAcre })).toEqual({ amount: null, why: 'missing value' });
  }
});
