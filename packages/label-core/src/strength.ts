import type { Ingredient, Row } from './label.ts';
import { clean, parseDose, toNumber, type Basis, type Dose, type Read } from './values.ts';

/** A reason never contains a value: the person must not see one before blind entry. */
export type Check = { status: 'passed' | 'failed' | 'not checked'; reason: string };

export const ACRES_PER_HECTARE = 2.471;
/** Starting value from SPEC 10.2. Revisit after Study A. */
const TOLERANCE = 0.15;

const PERCENT =
  /^(\d+(?:\.\d+)*) ?(?:%|प्रतिशत|శాతం) ?(?:w\/w|w\/v|m\/m|भार ?\/ ?भार|భా ?\/ ?భా|డబ్ల్యూ ?\/ ?డబ్ల్యూ)? ?(?:ec|sc|sl|wg|wdg|wp|sg|sp|gr|fs|ew|me|se|od|cs|zc|ds|dp)?$/;
const TECHNICAL = /\btech|\bt\.?c\b|ट[ेै]क्न|तकनीकी|టెక్న/;
const SALT_OR_ACID = /\bsalts?\b|\ba\.? ?e\b|\bacids?\b|लवण|स[ॉा]ल्ट|अम्ल|एसिड|లవణ|సాల్ట|ఆమ్ల|యాసిడ/;
const LIQUID = /w\/v|(?:\/|per) ?l|\b(?:ec|sc|sl|ew|me|se|od|cs|zc|fs)$/;
const POWDER = /\b(?:wg|wdg|wp|sg|sp|gr|ds|dp)$/;
const TOTAL = /\(? ?(?:\btotal\b|कुल|మొత్తం) ?\)?/;

/** Grams of ingredient in one gram or millilitre of product, from "14.5% w/w" or "200 g/l". */
export function parseStrength(text: string | null): number | null {
  const percent = toNumber(PERCENT.exec(clean(text ?? '') ?? '')?.[1] ?? '');
  const { value: perLitre } = parseDose(text, { unit: null, basis: null });
  let strength = percent === null ? 0 : percent / 100;
  if (perLitre?.unit === 'g' && perLitre.basis?.per === 'water' && perLitre.min === perLitre.max) {
    strength = perLitre.min / (perLitre.basis.litres * 1000);
  }
  return strength > 0 && strength <= 1 ? strength : null;
}

/** "90 + 5 g a.i." is two doses that share the unit printed last. */
export function parseParts(
  text: string | null,
  heading: { unit: string | null; basis: string | null },
): { parts: Read<Dose>[]; isTotal: boolean } {
  const cell = clean(text ?? '');
  if (cell === null) return { parts: [{ value: null, why: 'cannot read' }], isTotal: false };
  const printed = cell.replace(TOTAL, '').replace(/ ?\ba\.? ?i\b\.?/, '');
  const pieces = printed.split('+').map((piece) => piece.trim());
  const shared = printed.replace(/^.*\+/, '').replace(/^[\d., -]+/, '');
  const parts = pieces.map((piece) => parseDose(/[^\d., -]/.test(piece) || piece === '' ? piece : `${piece} ${shared}`, heading));
  return { parts, isTotal: TOTAL.test(cell) };
}

/** Size of one unit of the basis, so that per hectare and per acre, or per 100 and per 10 litres, compare. */
function basisSize(basis: Basis | null): { kind: string; size: number } | null {
  switch (basis?.per) {
    case 'hectare':
      return { kind: 'area', size: ACRES_PER_HECTARE };
    case 'acre':
      return { kind: 'area', size: 1 };
    case 'water':
      return { kind: 'water', size: basis.litres };
    case 'seed':
      return { kind: 'seed', size: basis.kg };
    case undefined:
      return null;
  }
}

/** The composition list prints a "technical" amount. It is never the strength of the product. */
export const isTechnical = ({ name, strength_text }: Ingredient): boolean => TECHNICAL.test(clean([name, strength_text].join(' ')) ?? 'technical');
/** The same name without the word "technical", for a strength that a person typed. */
export const withoutTechnical = (name: string | null): string | null => clean(name ?? '')?.split(TECHNICAL).join(' ') ?? name;

/** The name for the strength question. It never carries an amount, so the technical number cannot be seen there. */
export function shownName(name: string | null): string | null {
  const shown = (name ?? '').split(new RegExp(TECHNICAL, 'i')).slice(0, 1).join('').trim();
  return shown === '' || /%|\d ?g ?\//i.test(shown) ? null : shown;
}

const numbersIn = (text: string): number[] => ((clean(text) ?? '').match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
/** True when a typed strength is an amount that the reading marked as technical. A person may have copied it from the composition list. */
export function isTechnicalAmount(typed: string, ingredients: Ingredient[]): boolean {
  const technical = ingredients.filter(isTechnical).flatMap(({ name, strength_text }) => numbersIn([strength_text ?? name].join('')));
  const percent = (parseStrength(typed) ?? 0) * 100;
  return technical.some((amount) => numbersIn(typed).includes(amount) || Math.abs(amount - percent) < 1e-9);
}

export type StrengthResult = Check & { ratio: number | null };
const result = (status: Check['status'], reason: string, ratio: number | null = null): StrengthResult => ({ status, reason, ratio });
const isRange = (dose: Dose): boolean => dose.min !== dose.max;

/** SPEC 10.2: formulation dose should equal A.I. dose divided by strength. Passing is not proof. `typed` replaces the formulation dose as read. */
export function checkStrength(
  row: Pick<Row, 'ai_dose_text' | 'formulation_dose_text' | 'area_basis'>,
  headings: { ai: string | null; formulation: string | null },
  ingredients: Ingredient[],
  typed: Dose | null = null,
): StrengthResult {
  const formulation = typed ? { value: typed, why: null } : parseDose(row.formulation_dose_text, { unit: headings.formulation, basis: row.area_basis });
  const { parts, isTotal } = parseParts(row.ai_dose_text, { unit: headings.ai, basis: row.area_basis });
  if ([formulation, ...parts].some((dose) => dose.why === 'backwards range')) return result('failed', 'A range runs backwards.');

  const doses = parts.flatMap((part) => part.value ?? []);
  const product = formulation.value;
  if (!product || doses.length < parts.length) return result('not checked', 'A dose is missing or only partly read.');

  const productBasis = basisSize(product.basis);
  const scaled = doses.flatMap((dose) => {
    const basis = basisSize(dose.basis);
    return basis && basis.kind === productBasis?.kind ? { dose, scale: productBasis.size / basis.size } : [];
  });
  if (scaled.length < doses.length) return result('not checked', 'The two doses are not on the same basis, or it is missing.');
  if (doses.some((dose) => isRange(dose) !== isRange(product))) return result('failed', 'Only one of the two doses is a range.');
  if (!product.unit || doses.some((dose) => dose.unit !== 'g')) return result('not checked', 'A unit is missing or does not fit.');

  const words = ingredients.map((item) => clean([item.name, item.strength_text].join(' ')) ?? 'technical');
  const misfit = product.unit === 'g' ? LIQUID : POWDER;
  if (words.some((word) => misfit.test(word))) return result('not checked', 'The dose unit does not fit this kind of product.');
  if (words.some((word) => SALT_OR_ACID.test(word))) return result('not checked', 'It is unclear if the dose is for the salt or the acid.');
  const strengths = ingredients.flatMap((item) => parseStrength(item.strength_text) ?? []);
  if (ingredients.some(isTechnical) || strengths.length === 0 || strengths.length < ingredients.length) {
    return result('not checked', 'The strength is missing, not understood, or the amount of technical ingredient.');
  }
  const matching = isTotal ? [strengths.reduce((sum, strength) => sum + strength, 0)] : strengths;
  if (matching.length !== doses.length) return result('not checked', 'It is unclear which ingredient the A.I. dose is for.');

  const ratios = matching.flatMap((strength, index) =>
    scaled.slice(index, index + 1).flatMap(({ dose, scale }) => {
      const expected = scale / strength;
      return [product.min / (dose.min * expected), product.max / (dose.max * expected)];
    }),
  );
  // The tiny allowance keeps "exactly 15%" on the passing side of floating point.
  const worst = ratios.reduce((a, b) => (Math.abs(b - 1) > Math.abs(a - 1) ? b : a));
  return Math.abs(worst - 1) <= TOLERANCE + 1e-9
    ? result('passed', 'The two doses fit the printed strength.', worst)
    : result('failed', 'The two doses do not fit the printed strength.', worst);
}
