import { BlindRow } from './blind.ts';
import type { Reading } from './label.ts';
import type { RowResult, Table } from './rows.ts';
import { parseTime, type Time } from './values.ts';

/** What a person decided about one critical field, looking at its photo. */
export type Answer = { choice: 'matches' } | { choice: 'fixed'; text: string } | { choice: 'cannot read' };
export type RowConfirmation = { index: number; crop: Answer; pest: Answer; reentry: Answer; blind: BlindRow };
/** SPEC R3: every critical field has its own answer. */
export type Confirmation = {
  /** One for each active ingredient, in the order read. */
  strengths: Answer[];
  formulation: Answer;
  signalWord: Answer;
  colour: Answer;
  isGearListComplete: boolean;
  rows: RowConfirmation[];
};
/** A reading with the result of checkTable for it. */
export type CheckedReading = { reading: Reading; headings: Table['headings']; checks: RowResult[] };

export type ConfirmedRow = Readonly<
  Pick<BlindRow, 'dose' | 'water' | 'waiting'> & { crop: string; pest: string; reentry: Time | null }
>;
/** Batch, dates, first aid, antidote and symptoms are left out on purpose (R5, R6). Null is never spoken as a value. */
type Facts = {
  brand: string | null;
  ingredients: { name: string | null; strength: string | null }[];
  formulation: string | null;
  signalWord: string | null;
  colour: string | null;
  gear: string[];
  storage: string | null;
  rows: ConfirmedRow[];
};

const COLOURS = ['red', 'yellow', 'blue', 'green'];

function freeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) Object.values(value).forEach(freeze);
  return Object.freeze(value);
}

/** Collects the facts a person confirmed, and the name of everything still missing. Names only, never a value. */
function collect({ reading, headings, checks }: CheckedReading, confirmation: Confirmation): { facts: Facts; missing: string[] } {
  const missing: string[] = [];
  const settle = (name: string, answer: Answer, read: string | null, isRejected = false): string | null => {
    if (answer.choice === 'cannot read') return null;
    if (answer.choice === 'matches' && !isRejected) return read;
    const text = answer.choice === 'fixed' ? answer.text.trim() : '';
    if (text === '') missing.push(name);
    return text;
  };

  const { strengths } = confirmation;
  if (strengths.length === 0 || strengths.length !== reading.active_ingredients.length) missing.push('ingredient strength');
  const ingredients = reading.active_ingredients.flatMap(({ name, strength_text }, index) =>
    strengths.slice(index, index + 1).map((answer) => ({ name, strength: settle('ingredient strength', answer, strength_text) })),
  );
  const formulation = settle('formulation', confirmation.formulation, reading.formulation);
  const signalWord = settle('signal word', confirmation.signalWord, reading.signal_word);
  const colour = settle('diamond colour', confirmation.colour, reading.triangle_colour);
  if (colour && !COLOURS.includes(colour)) missing.push('diamond colour');
  if (!confirmation.isGearListComplete) missing.push('the protective gear list');

  const rows = confirmation.rows.flatMap(({ index, blind, ...answers }) => {
    const row = reading.uses[index];
    if (!row || !BlindRow.isFor(blind, row)) {
      missing.push('blind entry');
      return [];
    }
    const isRejected = checks[index]?.rejected ?? true;
    const name = (field: 'crop' | 'pest'): string => {
      const text = settle(field, answers[field], row[field], isRejected);
      if (text === null) missing.push(field);
      return text ?? '';
    };
    const [crop, pest] = [name('crop'), name('pest')];
    const reentryText = settle('re-entry period', answers.reentry, row.reentry_period_text, isRejected);
    const reentry = parseTime(reentryText, headings.reentry);
    if (reentryText && reentry.why && reentry.why !== 'no number' && reentry.why !== 'dash only') missing.push('re-entry period');
    return { crop, pest, dose: blind.dose, water: blind.water, waiting: blind.waiting, reentry: reentry.value };
  });

  return {
    missing,
    facts: { brand: reading.brand_name, ingredients, formulation, signalWord, colour, gear: reading.protective_gear, storage: reading.storage_disposal, rows },
  };
}

/**
 * The only thing speech accepts about a label (SPEC R1 to R3). It exists only after a person confirmed the label:
 * for this visit, or by publishing it. The constructor is private, so a reading or a plain object does not compile.
 */
export class Speakable implements Readonly<Facts> {
  readonly #isConfirmed = true;
  readonly level: 'this visit only' | 'published';
  readonly checkedOn: string | null;
  readonly brand: string | null;
  readonly ingredients: Facts['ingredients'];
  readonly formulation: string | null;
  readonly signalWord: string | null;
  readonly colour: string | null;
  readonly gear: string[];
  readonly storage: string | null;
  readonly rows: ConfirmedRow[];

  private constructor(facts: Facts, checkedOn: string | null) {
    const own = structuredCopy(facts);
    this.level = checkedOn === null ? 'this visit only' : 'published';
    this.checkedOn = checkedOn;
    this.brand = own.brand;
    this.ingredients = own.ingredients;
    this.formulation = own.formulation;
    this.signalWord = own.signalWord;
    this.colour = own.colour;
    this.gear = own.gear;
    this.storage = own.storage;
    this.rows = own.rows;
    freeze(this);
  }

  /** One crop row, for this session on this phone. Nothing here saves it. */
  static forVisit(from: CheckedReading, confirmation: Confirmation): { speakable: Speakable | null; missing: string[] } {
    const { facts, missing } = collect(from, confirmation);
    if (confirmation.rows.length !== 1) missing.unshift('one crop row');
    return { speakable: missing.length === 0 ? new Speakable(facts, null) : null, missing };
  }

  /** Every crop row, for other people. Use Label.publish, which also checks the state. */
  static forLibrary(
    from: CheckedReading,
    confirmation: Confirmation,
    reviewer: { id: string } | null,
    today: string,
  ): { speakable: Speakable | null; missing: string[] } {
    const { facts, missing } = collect(from, confirmation);
    const isEveryRow = from.reading.uses.every((_, index) => confirmation.rows.filter((row) => row.index === index).length === 1);
    if (!isEveryRow) missing.unshift('every crop row');
    if (!reviewer?.id.trim()) missing.unshift('a signed-in reviewer');
    return { speakable: missing.length === 0 ? new Speakable(facts, today) : null, missing };
  }

  /** False for a copy or a cast. */
  static isReal(label: unknown): label is Speakable {
    return typeof label === 'object' && label !== null && #isConfirmed in label;
  }
}

const structuredCopy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

export type LabelState = 'draft' | 'needs_review' | 'verified' | 'retired';
type Details = {
  state: LabelState;
  version: number;
  from: CheckedReading;
  photos: string[];
  checkedBy: string | null;
  checkedOn: string | null;
  speakable: Speakable | null;
};

/** One version of a label (SPEC 10.3). It never changes: each step returns another one. */
export class Label {
  readonly state: LabelState;
  readonly version: number;
  /** Without batch and dates, which differ on every bottle (R5). */
  readonly from: CheckedReading;
  readonly photos: string[];
  readonly checkedBy: string | null;
  readonly checkedOn: string | null;
  /** Null unless verified. */
  readonly speakable: Speakable | null;

  private constructor({ from, ...details }: Details) {
    this.state = details.state;
    this.version = details.version;
    this.from = { ...from, reading: { ...from.reading, batch_number: null, manufacture_date: null, expiry_date: null } };
    this.photos = details.photos;
    this.checkedBy = details.checkedBy;
    this.checkedOn = details.checkedOn;
    this.speakable = details.speakable;
    Object.freeze(this);
  }

  static draft(from: CheckedReading, photos: string[]): Label {
    return new Label({ state: 'draft', version: 1, from, photos, checkedBy: null, checkedOn: null, speakable: null });
  }

  submit(): Label {
    return this.state === 'draft' ? this.#with({ state: 'needs_review' }) : this;
  }

  publish(confirmation: Confirmation, reviewer: { id: string } | null, today: string): { label: Label; missing: string[] } {
    if (this.state !== 'needs_review') return { label: this, missing: ['a label in review'] };
    const { speakable, missing } = Speakable.forLibrary(this.from, confirmation, reviewer, today);
    if (!speakable || !reviewer) return { label: this, missing };
    return { label: this.#with({ state: 'verified', checkedBy: reviewer.id, checkedOn: today, speakable }), missing };
  }

  /** Any edit, critical or not, is a new version that a person has to check again. */
  edit(from: CheckedReading): Label {
    return this.#with({ state: 'needs_review', version: this.version + 1, from, checkedBy: null, checkedOn: null, speakable: null });
  }

  retire(): Label {
    return this.state === 'verified' ? this.#with({ state: 'retired', speakable: null }) : this;
  }

  #with(change: Partial<Details>): Label {
    return new Label(Object.assign({}, this, change));
  }
}
