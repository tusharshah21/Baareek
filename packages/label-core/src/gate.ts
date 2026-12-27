import { BlindRow, wordsIn } from './blind.ts';
import { statement, type Ingredient, type Reading } from './label.ts';
import { basisText, notRead, whyBlocked, type NotRead, type RowResult, type Table } from './rows.ts';
import { checkStrength, isTechnical, isTechnicalAmount, withoutTechnical, type Check } from './strength.ts';
import { parseDose, parseTime, type Dose, type Time } from './values.ts';

/** What a person decided about one critical field, looking at its photo. */
export type Answer = { choice: 'matches' } | { choice: 'fixed'; text: string } | { choice: 'cannot read' };
/** Only a person can say that something listed is not an active ingredient. Code never drops one. */
export type StrengthAnswer = Answer | { choice: 'not active' };
export type RowConfirmation = { index: number; crop: Answer; pest: Answer; reentry: Answer; blind: BlindRow };
/** SPEC R3: every critical field has its own answer. */
export type Confirmation = {
  /** One for each active ingredient, in the order read. */
  strengths: StrengthAnswer[];
  formulation: Answer;
  signalWord: Answer;
  colour: Answer;
  /** "left out": a person says the list is not full, so for this visit only the fixed minimum is spoken (SPEC R9). Publishing always needs the full list. */
  isGearListComplete: boolean | 'left out';
  /** Not asked means not confirmed, so it is never spoken. */
  brand?: Answer;
  storage?: Answer;
  rows: RowConfirmation[];
  /** For publishing: every other printed crop. `index` is its row in the reading, or it is left out for a crop that was not read. */
  notConfirmed?: { index?: number; crop?: string }[];
  /** For publishing: a person says that every printed crop is on the list. */
  isCropListComplete?: boolean;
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
  /** Every crop on the label that is known. `row` is its place in `rows`, or null when nobody confirmed it. */
  crops: { crop: string; pest: string | null; row: number | null }[];
  /**
   * What the person decided against the AI reading, or typed where it was blank. Never spoken.
   * `words` has one entry for each confirmed row, in the same order: words printed instead of a number.
   */
  record: {
    correctedDose: number[];
    notActive: (string | null)[];
    filledIn: { row: number; field: NotRead }[];
    words: Record<'water' | 'waiting' | 'reentry', string | null>[];
  };
};

const plain = (name: string): string => name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

const COLOURS = ['red', 'yellow', 'blue', 'green'];
/** What nobody can settle by typing it again. A row with one of these gets the caution. */
export const BLOCKED = { area: 'a printed area that fits the row', strength: 'a dose that fits the strength', person: 'a second person' } as const;

function freeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) Object.values(value).forEach(freeze);
  return Object.freeze(value);
}

function settleStrengths(reading: Reading, strengths: StrengthAnswer[]): Ingredient[] {
  return reading.active_ingredients.flatMap((item, index) => {
    const answer = strengths[index];
    if (answer?.choice === 'not active') return [];
    if (answer?.choice === 'cannot read') return { name: item.name, strength_text: null };
    return answer?.choice === 'fixed' ? { name: withoutTechnical(item.name), strength_text: answer.text } : item;
  });
}

const isSameDose = (a: Dose, b: Dose | null): boolean =>
  a.min === b?.min && a.max === b.max && a.unit === b.unit && basisText(a.basis) === basisText(b.basis);

/**
 * SPEC 10.2: the strength check on the dose a person typed. `isCorrected` when it is not what the AI read, or the AI read nothing usable.
 * `needsPerson` when no check could settle a corrected dose, or one that failed the check as the AI read it.
 */
export function checkTyped(from: CheckedReading, index: number, { dose }: BlindRow, strengths: StrengthAnswer[]): Check & { isCorrected: boolean; needsPerson: boolean } {
  const row = from.reading.uses[index];
  if (!row) return { status: 'not checked', reason: 'This row is not in the reading.', isCorrected: true, needsPerson: true };
  const { status, reason } = checkStrength(row, from.headings, settleStrengths(from.reading, strengths), dose);
  const read = parseDose(row.formulation_dose_text, { unit: from.headings.formulation, basis: row.area_basis }).value;
  const isCorrected = !isSameDose(dose, read);
  const hasFailed = checkStrength(row, from.headings, from.reading.active_ingredients).status === 'failed';
  return { status, reason, isCorrected, needsPerson: status === 'not checked' && (isCorrected || hasFailed) };
}

/** SPEC 10.2: the strength check again, with the strengths a person settled. It can reject a row but never clear one. */
export function recheckStrength(from: CheckedReading, strengths: StrengthAnswer[]): CheckedReading {
  const ingredients = settleStrengths(from.reading, strengths);
  const checks = from.checks.map((result, index) => {
    const row = from.reading.uses[index];
    if (!row) return result;
    const { status, reason } = checkStrength(row, from.headings, ingredients);
    return { ...result, rejected: result.rejected || status === 'failed', checks: { ...result.checks, strength: { status, reason } } };
  });
  return { ...from, checks };
}

/** Collects the facts a person confirmed, and the name of everything still missing. Names only, never a value. */
function collect(from: CheckedReading, confirmation: Confirmation): { facts: Facts; missing: string[] } {
  const { reading, headings, checks } = recheckStrength(from, confirmation.strengths);
  const missing: string[] = [];
  const record: Facts['record'] = { correctedDose: [], notActive: [], filledIn: [], words: [] };
  const settle = (name: string, answer: Answer, read: string | null, isRejected = false): string | null => {
    if (answer.choice === 'cannot read') return null;
    if (answer.choice === 'matches' && !isRejected) return read;
    const text = answer.choice === 'fixed' ? answer.text.trim() : '';
    if (text === '') missing.push(name);
    return text;
  };

  const { strengths } = confirmation;
  const ingredients = reading.active_ingredients.flatMap((item, index) =>
    strengths.slice(index, index + 1).flatMap((answer) => {
      if (answer.choice === 'not active') {
        record.notActive.push(item.name);
        return [];
      }
      const strength = settle('ingredient strength', answer, item.strength_text, isTechnical(item));
      const isCopied = isTechnical({ name: null, strength_text: strength }) || isTechnicalAmount(strength ?? '', reading.active_ingredients);
      if (answer.choice === 'fixed' && isCopied) missing.push('ingredient strength');
      return { name: item.name, strength };
    }),
  );
  if (ingredients.length === 0 || strengths.length !== reading.active_ingredients.length) missing.push('ingredient strength');
  const formulation = settle('formulation', confirmation.formulation, reading.formulation);
  const signalWord = statement(settle('signal word', confirmation.signalWord, reading.signal_word));
  const colour = settle('diamond colour', confirmation.colour, reading.triangle_colour);
  if (colour && !COLOURS.includes(colour)) missing.push('diamond colour');
  if (!confirmation.isGearListComplete) missing.push('the protective gear list');
  const brand = statement(settle('brand', confirmation.brand ?? { choice: 'cannot read' }, reading.brand_name));
  const storage = statement(settle('storage', confirmation.storage ?? { choice: 'cannot read' }, reading.storage_disposal));

  const rows = confirmation.rows.flatMap(({ index, blind, ...answers }) => {
    const row = reading.uses[index];
    const isRejected = checks[index]?.rejected ?? true;
    if (!row || !BlindRow.isFor(blind, row) || (isRejected && !blind.wasRejected)) {
      missing.push('blind entry');
      return [];
    }
    // Both the reading and the typing are checked: typing cannot clear a print that is wrong.
    if (whyBlocked(row, headings, null) ?? whyBlocked(row, headings, { basis: blind.dose.basis, water: blind.water })) {
      missing.push(BLOCKED.area);
      return [];
    }
    const { status, isCorrected, needsPerson } = checkTyped(from, index, blind, strengths);
    if (status === 'failed' || needsPerson) {
      missing.push(status === 'failed' ? BLOCKED.strength : BLOCKED.person);
      return [];
    }
    if (isCorrected) record.correctedDose.push(index);
    const blank = notRead(row);
    record.filledIn.push(...blank.filter((field) => blind[field] !== null).map((field) => ({ row: index, field })));
    const name = (field: 'crop' | 'pest'): string => {
      const text = settle(field, answers[field], row[field], isRejected || blank.length > 0);
      if (text === null) missing.push(field);
      return text ?? '';
    };
    const [crop, pest] = [name('crop'), name('pest')];
    const reentryText = settle('re-entry period', answers.reentry, row.reentry_period_text, isRejected);
    // A person who types it gives the unit too, because the heading is only what the AI read.
    const reentry = parseTime(reentryText, answers.reentry.choice === 'fixed' ? null : headings.reentry);
    if (reentryText && reentry.why && reentry.why !== 'no number' && reentry.why !== 'dash only') missing.push('re-entry period');
    record.words.push({ ...blind.words, reentry: reentry.value ? null : (wordsIn(reentryText) ?? wordsIn(row.reentry_period_text)) });
    return { crop, pest, dose: blind.dose, water: blind.water, waiting: blind.waiting, reentry: reentry.value };
  });

  // A row that nobody confirmed is always on the list, so an answer never says that its crop is not there.
  const marked = confirmation.notConfirmed ?? [];
  const unconfirmed = reading.uses.flatMap((row, index) => (confirmation.rows.some((one) => one.index === index) ? [] : { crop: marked.find((one) => one.index === index)?.crop ?? row.crop, pest: row.pest }));
  const added = marked.flatMap(({ index, crop }) => (index === undefined ? { crop: crop ?? null, pest: null } : []));
  const others = [...unconfirmed, ...added].map(({ crop, pest }) => ({ crop: crop?.trim() ?? '', pest, row: null }));
  if (marked.length > 0 && others.some(({ crop }) => crop === '')) missing.push('the name of a missing crop');
  // Below a merged cell the crop can be blank. Its pest is still another one, and the dose of a confirmed row is not for it.
  const crops = [...rows.map(({ crop, pest }, row) => ({ crop, pest, row })), ...others.filter(({ crop, pest }) => crop !== '' || (pest !== null && !rows.some((row) => row.pest === pest)))];

  return {
    missing,
    facts: {
      brand,
      ingredients,
      formulation,
      signalWord,
      colour,
      gear: confirmation.isGearListComplete !== true ? [] : reading.protective_gear.flatMap((item) => statement(item) ?? []),
      storage,
      rows,
      crops,
      record,
    },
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
  readonly crops: Facts['crops'];
  readonly record: Facts['record'];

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
    this.crops = own.crops;
    this.record = own.record;
    freeze(this);
  }

  /** The place of a crop in `rows`. "not confirmed" when it is on the label but nobody confirmed it, or the pest does not settle one row. Null when it is not on the list. */
  find(crop: string, pest?: string): number | 'not confirmed' | null {
    const sameCrop = this.crops.filter((one) => plain(one.crop) === plain(crop));
    const [found, ...more] = pest === undefined ? sameCrop : sameCrop.filter((one) => plain(one.pest ?? '') === plain(pest));
    if (sameCrop.length === 0) return null;
    return more.length === 0 ? (found?.row ?? 'not confirmed') : 'not confirmed';
  }

  /** One crop row, for this session on this phone. Nothing here saves it. */
  static forVisit(from: CheckedReading, confirmation: Confirmation): { speakable: Speakable | null; missing: string[] } {
    const { facts, missing } = collect(from, confirmation);
    if (confirmation.rows.length !== 1) missing.unshift('one crop row');
    return { speakable: missing.length === 0 ? new Speakable(facts, null) : null, missing };
  }

  /** For other people: every crop row is confirmed, or marked as not confirmed. Use Label.publish, which also checks the state. */
  static forLibrary(
    from: CheckedReading,
    confirmation: Confirmation,
    reviewer: { id: string } | null,
    today: string,
  ): { speakable: Speakable | null; missing: string[] } {
    const { facts, missing } = collect(from, confirmation);
    const named = [...confirmation.rows, ...(confirmation.notConfirmed ?? [])].flatMap(({ index }) => index ?? []);
    const isEveryRow = named.length === from.reading.uses.length && from.reading.uses.every((_, index) => named.includes(index));
    if (confirmation.isGearListComplete === 'left out') missing.push('the protective gear list');
    if (!confirmation.isCropListComplete) missing.unshift('the crop list');
    if (confirmation.rows.length === 0 && from.reading.uses.length > 0 && isEveryRow) missing.unshift('a confirmed crop row');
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
