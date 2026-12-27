import type { Ingredient, Row } from './label.ts';
import { ACRES_PER_HECTARE, checkStrength, parseParts, type Check, type StrengthResult } from './strength.ts';
import { clean, namesOtherBasis, parseBasis, parseDose, parseTime, parseWater, type Basis, type Dose, type Read, type Water, type Why } from './values.ts';

type Box = { top: number; bottom: number };
type Boxes = Partial<Record<keyof Row, Box>>;

/** One language block of the printed table. Units are often printed only in the heading. */
export type Table = {
  rows: Row[];
  headings: Record<'ai' | 'formulation' | 'water' | 'waiting' | 'reentry', string | null>;
  ingredients: Ingredient[];
  /** Where each cell was found in the photo, in the same order as the rows. */
  boxes?: Boxes[];
};

/** Looks a printed name up in the reviewed word list only. Null if it is not there. */
export type Words = Record<'crop' | 'pest', (name: string) => string | null>;

export type CheckName =
  | 'crop'
  | 'pest'
  | 'A.I. dose'
  | 'dose'
  | 'water'
  | 'waiting period'
  | 're-entry period'
  | 'cut row'
  | 'duplicate'
  | 'same line'
  | 'strength'
  | 'languages';

/** Water and waiting period can be blank without rejecting the row: a person types only that field twice (SPEC 10.2). */
export type NotRead = 'water' | 'waiting';
export const notRead = (row: Row): NotRead[] => [
  ...(row.water_text?.trim() ? [] : ['water' as const]),
  ...(row.waiting_period_text?.trim() ? [] : ['waiting' as const]),
];

/**
 * Rejected means a check failed, apart from a blank water or waiting period (see notRead). Not rejected never means proven right.
 * Blocked is the reason why nobody may confirm the row, even by typing it: the print itself cannot be right.
 */
export type RowResult = { rejected: boolean; blocked: string | null; checks: Record<CheckName, Check> };

const passed = (reason: string): Check => ({ status: 'passed', reason });
const failed = (reason: string): Check => ({ status: 'failed', reason });
const notChecked = (reason: string): Check => ({ status: 'not checked', reason });

type Amount = { min: number; max: number; unit: string | null; basis: string | null };
type Amounts = Record<'dose' | 'water' | 'waiting' | 'reentry', Read<Amount>> & { ai: Read<Amount>[] };

const WHY: Record<Why, string> = {
  blank: 'It is blank.',
  'dash only': 'Only a dash is printed. It may mean none.',
  'cut range': 'The range is cut off.',
  'lost dash': 'There are two numbers with nothing between them. A dash may be lost.',
  'backwards range': 'The range runs backwards.',
  'no number': 'No number is printed.',
  'unit missing': 'The unit is missing.',
  'cannot read': 'It could not be read.',
};
export const NOTHING_PRINTED = new Set<Why>(['blank', 'dash only', 'no number']);

/** Two bases are the same when this text is the same. */
export const basisText = (basis: Basis | null): string | null => basis && JSON.stringify(basis);

function doseAmount({ value, why }: Read<Dose>): Read<Amount> {
  return value ? { value: { ...value, basis: basisText(value.basis) }, why: null } : { value: null, why };
}

function waterAmount(row: Row, heading: string | null): Read<Amount> {
  const read = (unit: string | null) => parseWater(row.water_text, { unit, basis: row.area_basis });
  const first = read(heading);
  const { value, why } = first.why === 'unit missing' ? read('L') : first;
  if (!value) return { value: null, why };
  return { value: { min: value.min, max: value.max, unit: first.value && 'L', basis: basisText(value.basis) }, why: null };
}

function timeAmount(text: string | null, heading: string | null): Read<Amount> {
  const first = parseTime(text, heading);
  const { value, why } = first.why === 'unit missing' ? parseTime(text, 'days') : first;
  return value ? { value: { min: value.min, max: value.max, unit: first.value && value.unit, basis: 'none' }, why: null } : { value: null, why };
}

export function readAmounts(row: Row, headings: Table['headings']): Amounts {
  return {
    ai: parseParts(row.ai_dose_text, { unit: headings.ai, basis: row.area_basis }).parts.map(doseAmount),
    dose: doseAmount(parseDose(row.formulation_dose_text, { unit: headings.formulation, basis: row.area_basis })),
    water: waterAmount(row, headings.water),
    waiting: timeAmount(row.waiting_period_text, headings.waiting),
    reentry: timeAmount(row.reentry_period_text, headings.reentry),
  };
}

/** Damaged text always fails. What else fails depends on how much the field matters. */
function checkAmount({ value, why }: Read<Amount>, need: 'everything' | 'something printed' | 'nothing'): Check {
  const missing = need === 'everything' ? failed : notChecked;
  if (why === 'blank' && need === 'something printed') return failed(WHY.blank);
  if (why) return NOTHING_PRINTED.has(why) ? missing(WHY[why]) : failed(WHY[why]);
  if (value.unit === null) return missing(WHY['unit missing']);
  if (value.basis === null) return missing('The area or volume basis is missing.');
  return passed('It is complete.');
}

function checkAiDose(part: Read<Amount>): Check {
  return part.value?.unit === 'ml' ? notChecked('It is a volume. It may be the product dose.') : checkAmount(part, 'nothing');
}

function checkReentry(reentry: Read<Amount>): Check {
  return reentry.value?.unit === 'day' ? notChecked('It is in days. It may be the waiting period.') : checkAmount(reentry, 'nothing');
}

function checkWaiting(waiting: Read<Amount>): Check {
  return waiting.value?.unit === 'hour' ? failed('It is in hours. It may be the re-entry period.') : checkAmount(waiting, 'something printed');
}

/** Two boxes share a line when they overlap by at least half of the smaller one. Neighbouring rows often touch. */
function shareLine(a: Box, b: Box): boolean {
  const shorter = Math.min(a.bottom - a.top, b.bottom - b.top);
  return shorter > 0 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) >= shorter / 2;
}

const VALUE_FIELDS = ['ai_dose_text', 'formulation_dose_text', 'water_text', 'waiting_period_text', 'reentry_period_text'] as const;
const valueBoxes = (boxes: Boxes = {}): Box[] => VALUE_FIELDS.flatMap((field) => boxes[field] ?? []);

function checkName(kind: 'crop' | 'pest', row: Row, boxes: Boxes | undefined, words: Words): Check {
  const name = row[kind]?.trim();
  if (!name) return failed(`No ${kind} was read on this row.`);
  const box = boxes?.[kind];
  if (box && valueBoxes(boxes).some((other) => !shareLine(box, other))) return notChecked(`The ${kind} was read from another line.`);
  return words[kind](name) === null ? notChecked('It is not on the reviewed word list.') : passed('It is on the reviewed word list.');
}

function checkSameLine(boxes: Boxes | undefined): Check {
  const found = valueBoxes(boxes);
  if (found.length < 2) return notChecked('The place of the values in the photo is not known.');
  return found.every((box) => found.every((other) => shareLine(box, other)))
    ? passed('The values are on one line.')
    : failed('The values are not on one line.');
}

/** Null if the names cannot be compared, such as two scripts and no reviewed word. */
function sameName(kind: 'crop' | 'pest', a: Row, b: Row, words: Words): boolean | null {
  const [first, second] = [a[kind]?.trim(), b[kind]?.trim()];
  if (!first || !second) return null;
  if ((clean(first) ?? first) === (clean(second) ?? second)) return true;
  const [firstId, secondId] = [words[kind](first), words[kind](second)];
  return firstId === null || secondId === null ? null : firstId === secondId;
}

function checkDuplicate(row: Row, others: Row[], words: Words): Check {
  const matches = others.map((other) => [sameName('crop', row, other, words), sameName('pest', row, other, words)]);
  if (matches.some(([crop, pest]) => crop && pest)) return failed('Another row has the same crop and pest.');
  return matches.some((names) => !names.includes(false))
    ? notChecked('Some crop or pest names could not be compared.')
    : passed('No other row has this crop and pest.');
}

/** For each row that may be the rest of a cut row above it, by position. */
function checkCutRows(entries: Entry[], words: Words): Map<number, Check> {
  const found = new Map<number, Check>();
  let cut: Row | null = null;
  for (const [index, { row, amounts }] of entries.entries()) {
    const isSameCrop: boolean | null = cut && (row.crop?.trim() && cut.crop?.trim() ? sameName('crop', cut, row, words) : true);
    if (cut && isSameCrop === null) {
      found.set(index, notChecked('The row above was cut off, and the crops could not be compared.'));
    } else if (cut && isSameCrop) {
      found.set(index, failed('The row above was cut off. This may be the rest of it.'));
      if (row.crop?.trim()) cut = row;
    } else {
      const { ai, dose, water, waiting } = amounts;
      cut = [...ai, dose, water, waiting].some(({ why }) => why === 'cut range') ? row : null;
    }
  }
  return found;
}

/** Litres per hectare. The lowest printed for a field in the leaflets seen so far is 250, and the misprints are 0 to 10. */
const LEAST_FIELD_WATER = 50;

function isTooLittle({ min, basis }: Water, dose: Basis): boolean {
  return min * ((basis ?? dose).per === 'acre' ? ACRES_PER_HECTARE : 1) < LEAST_FIELD_WATER;
}

/** SPEC 10.2: some leaflets print "per hectare" over rows that are for one tree or a kilo of seed. `typed` is what a person typed. */
export function whyBlocked(row: Row, headings: Table['headings'], typed: { basis: Basis; water: Water | null } | null): string | null {
  const read = parseDose(row.formulation_dose_text, { unit: headings.formulation, basis: row.area_basis }).value;
  const basis = typed?.basis ?? (read ? read.basis : parseBasis(row.area_basis));
  // Also beside a dose per litre: "10 litres per hectare" would be the size of the mix, typed as the water for a field.
  if (typed?.water?.basis && isTooLittle(typed.water, typed.water.basis)) return 'The water is too little for spraying a field. The printed area may be wrong.';
  if (basis?.per !== 'hectare' && basis?.per !== 'acre') return null;
  if ([row.water_text, row.ai_dose_text, row.formulation_dose_text].some(namesOtherBasis)) {
    return 'The dose is per area, but another value on this row is not. The printed area may be wrong.';
  }
  const water = parseWater(row.water_text, { unit: 'L', basis: row.area_basis }).value;
  const isZero = /^0+(?:\.0+)?(?![\d.])/.test(clean(row.water_text ?? '') ?? '');
  return isZero || [water, typed?.water].some((one) => one && isTooLittle(one, basis))
    ? 'The water is too little for spraying a field. The printed area may be wrong.'
    : null;
}

type Verdict = 'agree' | 'differ' | 'unknown';

function compareAmounts(a: Read<Amount>, b: Read<Amount>): Verdict {
  const isNothing = ({ why }: Read<Amount>): boolean => why !== null && NOTHING_PRINTED.has(why);
  if (isNothing(a) && isNothing(b)) return a.why === b.why ? 'agree' : 'unknown';
  if ((!a.value && !isNothing(a)) || (!b.value && !isNothing(b))) return 'unknown';
  if (!a.value || !b.value) return 'differ';
  const pairs = [
    [a.value.min, b.value.min],
    [a.value.max, b.value.max],
    [a.value.unit, b.value.unit],
    [a.value.basis, b.value.basis],
  ];
  if (pairs.some(([one, two]) => one !== null && two !== null && one !== two)) return 'differ';
  return pairs.flat().includes(null) ? 'unknown' : 'agree';
}

const worst = (verdicts: Verdict[]): Verdict =>
  verdicts.includes('differ') ? 'differ' : verdicts.includes('unknown') ? 'unknown' : 'agree';

type Entry = { row: Row; amounts: Amounts; strength: StrengthResult };

function compareRows(a: Entry, b: Entry, words: Words): { verdict: Verdict; namesKnown: boolean } {
  const names = [sameName('crop', a.row, b.row, words), sameName('pest', a.row, b.row, words)];
  const parts = a.amounts.ai.map((part, index) => compareAmounts(part, b.amounts.ai[index] ?? { value: null, why: 'blank' }));
  const verdict = worst([
    ...parts,
    a.amounts.ai.length === b.amounts.ai.length && !names.includes(false) ? 'agree' : 'differ',
    ...(['dose', 'water', 'waiting', 'reentry'] as const).map((field) => compareAmounts(a.amounts[field], b.amounts[field])),
  ]);
  return { verdict, namesKnown: !names.includes(null) };
}

function describePair({ verdict, namesKnown }: ReturnType<typeof compareRows>): Check {
  if (verdict === 'differ') return failed('The languages do not agree. The print itself may differ.');
  if (verdict === 'unknown') return notChecked('A value could not be read in one of the languages.');
  return namesKnown ? passed('The languages agree. This is not proof.') : notChecked('The numbers agree, but the crop or pest names could not be compared.');
}

/**
 * Same number of rows: pair by position, unless the same row is plainly somewhere else.
 * Otherwise pair by value, and only when there is one possible partner each way.
 */
function compareWithTable(entry: Entry, index: number, mine: Entry[], other: Entry[], words: Words): Check {
  if (other.length === 0) return notChecked('No row was read in the other language.');
  const pairs = other.map((another) => ({ another, ...compareRows(entry, another, words) }));
  const byPosition = pairs[index];
  if (mine.length === other.length && byPosition) {
    return describePair(pairs.find(({ verdict, namesKnown }) => verdict === 'agree' && namesKnown) ?? byPosition);
  }
  const [only, ...more] = pairs.filter(({ verdict }) => verdict !== 'differ');
  if (!only) return failed('No row in the other language matches.');
  const rivals = mine.filter((rival) => compareRows(rival, only.another, words).verdict !== 'differ');
  return more.length > 0 || rivals.length > 1 ? notChecked('More than one row in the other language could match.') : describePair(only);
}

/** The one that matters most: a failure, then anything not checked. */
const combine = (checks: Check[], ifNone: Check): Check =>
  checks.find(({ status }) => status === 'failed') ?? checks.find(({ status }) => status === 'not checked') ?? checks[0] ?? ifNone;

function explainStrength({ status, reason, ratio }: StrengthResult, entries: Entry[]): Check {
  if (status !== 'failed' || ratio === null) return { status, reason };
  const ratios = entries.flatMap(({ strength }) => strength.ratio ?? []);
  const alike = ratios.filter((other) => Math.abs(other / ratio - 1) < 0.05).length;
  return alike > 1 && alike > ratios.length / 2 ? failed('Most rows miss by the same factor. Check the strength.') : { status, reason };
}

function countRows(table: Table, others: Table[]): Check {
  if (others.length === 0) return notChecked('Only one language was read.');
  return others.every(({ rows }) => rows.length === table.rows.length)
    ? passed('The languages have the same number of rows.')
    : failed('The languages have different numbers of rows. One may be missing, split or merged.');
}

/** SPEC 10.2: every check on every row. Reasons never contain a value, because blind entry must not see one. */
export function checkTable(table: Table, others: Table[], words: Words): { rows: RowResult[]; rowCount: Check } {
  const enter = (each: Table): Entry[] =>
    each.rows.map((row) => ({ row, amounts: readAmounts(row, each.headings), strength: checkStrength(row, each.headings, each.ingredients) }));
  const mine = enter(table);
  const translated = others.map(enter);
  const cutRows = checkCutRows(mine, words);
  const oneLanguage = notChecked('Not cross-checked: only one language was read.');

  const rows = mine.map((entry, index): RowResult => {
    const { row, amounts, strength } = entry;
    const boxes = table.boxes?.[index];
    const checks: Record<CheckName, Check> = {
      crop: checkName('crop', row, boxes, words),
      pest: checkName('pest', row, boxes, words),
      'A.I. dose': combine(amounts.ai.map(checkAiDose), notChecked(WHY.blank)),
      dose: checkAmount(amounts.dose, 'everything'),
      water: checkAmount(amounts.water, 'something printed'),
      'waiting period': checkWaiting(amounts.waiting),
      're-entry period': checkReentry(amounts.reentry),
      'cut row': cutRows.get(index) ?? passed('The row above is whole.'),
      duplicate: checkDuplicate(row, table.rows.toSpliced(index, 1), words),
      'same line': checkSameLine(boxes),
      strength: explainStrength(strength, mine),
      languages: combine(
        translated.map((other) => compareWithTable(entry, index, mine, other, words)),
        oneLanguage,
      ),
    };
    const blocked = whyBlocked(row, table.headings, null);
    const blank = notRead(row).map((field) => (field === 'water' ? 'water' : 'waiting period'));
    const isRejected = Object.entries(checks).some(([name, { status }]) => status === 'failed' && !blank.some((field) => field === name));
    return { rejected: blocked !== null || isRejected, blocked, checks };
  });
  return { rows, rowCount: countRows(table, others) };
}
