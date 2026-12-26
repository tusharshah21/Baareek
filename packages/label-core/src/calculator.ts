import { ACRES_PER_HECTARE } from './strength.ts';
import type { AreaBasis, Dose, DoseUnit, Range, Water } from './values.ts';

/** Backpack sprayers only. */
export const TANK_LITRES = { least: 5, most: 25 } as const;
export const TANK_CHOICES = [10, 15, 16, 20] as const;

/** `perAcre` is the person's own answer: a number they gave, or `ask` after a clear yes. Otherwise it is null. */
export type Tank = { litres: number; perAcre: number | null };
export type NoAmount = 'missing value' | 'seed dose' | 'bad tank' | 'different water' | 'count tanks' | 'below the label' | 'too small to measure';
export type TankResult =
  /** `byArea` is null when the amount was not checked by area. Show that. */
  | { amount: number; unit: DoseUnit; isLowerOfRange: boolean; byArea: number | null; byWater: number }
  | { amount: null; why: NoAmount }
  /** `ask` is about how many tanks the printed water makes for one acre. It is missing when the label gives no single answer. */
  | { amount: null; why: 'count tanks'; ask: number };

export const isBackpack = (litres: number): boolean => litres >= TANK_LITRES.least && litres <= TANK_LITRES.most;
const no = (why: NoAmount): TankResult => ({ amount: null, why });
const perAcre = ({ min, max }: Range, { per }: AreaBasis): Range =>
  per === 'acre' ? { min, max } : { min: min / ACRES_PER_HECTARE, max: max / ACRES_PER_HECTARE };

/** Absorbs floating point dust only. Far smaller than any rounding step. */
const DUST = 1e-9;

const isPositive = (value: number): boolean => value > 0 && Number.isFinite(value);
const stepFor = (raw: number): number => (raw < 10 ? 0.1 : raw < 100 ? 0.5 : 5);
const roundHalf = (raw: number): number => Math.round(raw * 2) / 2;
/** Within 10% of the printed water for one acre. */
const isPrintedWater = (used: number, { min, max }: Range): boolean => used >= min * 0.9 - DUST && used <= max * 1.1 + DUST;
const roundDown = (raw: number): number => Math.floor(raw / stepFor(raw) + DUST) * stepFor(raw);

/** Two decimals for the working, but never "15" for 14.9997 when the answer is 14.5. */
function show(raw: number): number {
  const nearest = Number(raw.toFixed(2));
  return roundDown(nearest) > roundDown(raw) ? Math.floor(raw * 100) / 100 : nearest;
}

/** A single dose goes down. The lower number of a range goes up, unless that would pass the printed maximum. */
function round(raw: number, most: number, isRange: boolean): number {
  const up = Math.ceil(raw / stepFor(raw) - DUST) * stepFor(raw);
  const amount = isRange && up <= most + DUST ? up : roundDown(raw);
  return Number(amount.toFixed(1));
}

/** SPEC section 11. Always give it the formulation dose, never the A.I. dose. */
export function calculateTank(dose: Dose | null, water: Water | null, tank: Tank): TankResult {
  if (!isBackpack(tank.litres)) return no('bad tank');
  if (!dose?.unit || !dose.basis) return no('missing value');
  if (dose.basis.per === 'seed') return no('seed dose');

  // Amount in one tank, for the lower and the highest printed dose.
  let byWater: Range;
  let byArea: Range | null = null;
  if (dose.basis.per === 'water') {
    const share = tank.litres / dose.basis.litres;
    byWater = { min: dose.min * share, max: dose.max * share };
  } else {
    if (!water?.basis) return no('missing value');
    const doseHere = perAcre(dose, dose.basis);
    const waterHere = perAcre(water, water.basis);
    if (tank.perAcre === null) {
      const ask = roundHalf(waterHere.min / tank.litres);
      if (water.min !== water.max || !isPrintedWater(ask * tank.litres, waterHere)) return no('count tanks');
      return { amount: null, why: 'count tanks', ask };
    }
    if (!isPositive(tank.perAcre)) return no('bad tank');
    if (!isPrintedWater(tank.perAcre * tank.litres, waterHere)) return no('different water');
    byArea = { min: doseHere.min / tank.perAcre, max: doseHere.max / tank.perAcre };
    // The dose we use, in the lowest printed water, is the strongest mix. Only rounding up may pass it, up to the highest printed dose.
    const share = tank.litres / waterHere.min;
    byWater = { min: doseHere.min * share, max: doseHere.max * share };
  }

  const raw = Number(Math.min(byWater.min, byArea?.min ?? Infinity).toFixed(9));
  if (raw < 1) return no('too small to measure');
  const isLowerOfRange = dose.min !== dose.max;
  const amount = round(raw, Math.min(byWater.max, byArea?.max ?? Infinity), isLowerOfRange);
  if (byArea && amount < byArea.min * 0.9 - DUST) return no('below the label');
  return {
    amount,
    unit: dose.unit,
    isLowerOfRange,
    byArea: byArea && show(byArea.min),
    byWater: show(byWater.min),
  };
}
