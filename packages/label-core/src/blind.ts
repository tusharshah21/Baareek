import { printed, type Row } from './label.ts';
import { basisText, NOTHING_PRINTED, readAmounts, type Table } from './rows.ts';
import { parseBasis, parseDose, parseTime, parseWater, type Basis, type Dose, type DoseUnit, type Time, type Water } from './values.ts';

const FIELDS = ['dose', 'basis', 'water', 'waiting'] as const;
export type BlindField = (typeof FIELDS)[number];
/**
 * One full set of answers typed from the photo, with units: "200-300 ml", "per hectare", "500 L", "14 days".
 * Words without a number, such as "nothing printed", say that no number is printed. Blank is not an answer.
 */
export type Typing = Record<BlindField, string>;
/** The AI reading of the same row. `rejected` comes from checkTable. */
export type BlindReading = { row: Row; headings: Table['headings']; rejected: boolean };

/** All a person may see before typing: enough to find the row in the photo. */
export const forBlindEntry = ({ crop, pest }: Row): Pick<Row, 'crop' | 'pest'> => ({ crop, pest });

const NO_NUMBER = 'no number';
const NO_HEADINGS: Table['headings'] = { ai: null, formulation: null, water: null, waiting: null, reentry: null };
const NOT_READ: Row = {
  crop: null,
  pest: null,
  ai_dose_text: null,
  formulation_dose_text: null,
  water_text: null,
  area_basis: null,
  waiting_period_text: null,
  reentry_period_text: null,
};

/** One comparable text for each field. Null means there is nothing usable to compare. */
function answers(row: Row, headings: Table['headings']): Record<BlindField, string | null> {
  const { dose, water, waiting } = readAmounts(row, headings);
  const isNone = ({ why }: typeof water): boolean => why !== null && why !== 'blank' && NOTHING_PRINTED.has(why);
  return {
    dose: dose.value?.unit ? `${dose.value.min} ${dose.value.max} ${dose.value.unit}` : null,
    basis: dose.value ? dose.value.basis : basisText(parseBasis(row.area_basis)),
    water: isNone(water) ? NO_NUMBER : water.value?.unit ? `${water.value.min} ${water.value.max} ${water.value.basis}` : null,
    waiting: isNone(waiting) ? NO_NUMBER : waiting.value?.unit === 'day' ? `${waiting.value.min} ${waiting.value.max}` : null,
  };
}

/** Words printed where a number should be, such as "wet treatment". Null for a number, a dash, a blank or "nothing printed". */
export const wordsIn = (text: string | null): string | null => (parseTime(text, null).why === 'no number' ? printed(text) : null);

const asRow = ({ dose, basis, water, waiting }: Typing): Row => ({
  ...NOT_READ,
  formulation_dose_text: dose,
  area_basis: basis,
  water_text: water,
  waiting_period_text: waiting,
});

/** "500 L" takes the area of the dose. Not when the label prints another area for the water: then the person has to say which. */
function hasOtherArea({ basis, water }: Typing, { row, headings }: BlindReading): boolean {
  const isBare = parseWater(water, { unit: null, basis: null }).value?.basis === null;
  const filledIn = parseWater(water, { unit: null, basis }).value?.basis;
  const printedArea = readAmounts({ ...row, area_basis: null }, headings).water.value?.basis;
  return isBare && filledIn != null && printedArea != null && printedArea !== basisText(filledIn);
}

/** A row whose dose values a person typed from the photo. Only `compare` can make one. */
export class BlindRow {
  /** The reading this was compared with, so it cannot be used for another row. */
  readonly #source: string;
  /** True when the reading could not be trusted, so the person had to type the same values twice. */
  readonly wasRejected: boolean;
  readonly crop: string | null;
  readonly pest: string | null;
  readonly dose: Dose & { unit: DoseUnit; basis: Basis };
  /** Null when no number is printed. */
  readonly water: Water | null;
  readonly waiting: Time | null;
  /** Words the person typed instead of a number, or the words the AI read when the person typed that nothing is printed. */
  readonly words: { readonly water: string | null; readonly waiting: string | null };

  private constructor({ row, rejected }: BlindReading, dose: BlindRow['dose'], typed: Typing) {
    this.#source = JSON.stringify(row);
    this.wasRejected = rejected;
    this.crop = row.crop;
    this.pest = row.pest;
    this.dose = dose;
    this.water = parseWater(typed.water, { unit: null, basis: typed.basis }).value;
    this.waiting = parseTime(typed.waiting, null).value;
    this.words = {
      water: this.water ? null : (wordsIn(typed.water) ?? wordsIn(row.water_text)),
      waiting: this.waiting ? null : (wordsIn(typed.waiting) ?? wordsIn(row.waiting_period_text)),
    };
    Object.freeze(this);
  }

  /**
   * SPEC 10.2. A value stands when the last typing agrees with the reading, or is the same twice in a row.
   * Otherwise `again` names the fields to type again from the photo. It never says what the reading was.
   */
  static compare(typings: Typing[], reading: BlindReading): { row: BlindRow; again: [] } | { row: null; again: BlindField[] } {
    const [previous, last] = [typings.at(-2), typings.at(-1)];
    if (!last) return { row: null, again: [...FIELDS] };
    const typed = answers(asRow(last), NO_HEADINGS);
    const before = previous && answers(asRow(previous), NO_HEADINGS);
    const read = reading.rejected ? null : answers(reading.row, reading.headings);
    const isOtherArea = hasOtherArea(last, reading);
    const again = FIELDS.filter((field) => typed[field] === null || (field === 'water' && isOtherArea) || (typed[field] !== read?.[field] && typed[field] !== before?.[field]));

    const { value } = parseDose(last.dose, { unit: null, basis: last.basis });
    if (again.length > 0 || !value?.unit || !value.basis) return { row: null, again };
    return { row: new BlindRow(reading, { ...value, unit: value.unit, basis: value.basis }, last), again: [] };
  }

  /** False for a copy, a cast, or a row whose reading has changed since. */
  static isFor(typed: object, row: Row): boolean {
    return #source in typed && typed.#source === JSON.stringify(row);
  }
}
