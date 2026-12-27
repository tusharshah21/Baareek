import { asciiDigits } from './digits.ts';

/** Why a printed value was not read. Never a guess: anything unknown is null with one of these. */
export type Why =
  | 'blank'
  | 'dash only'
  | 'cut range'
  | 'lost dash'
  | 'backwards range'
  | 'no number'
  | 'unit missing'
  | 'cannot read';
export type Read<T> = { value: T; why: null } | { value: null; why: Why };

export type Range = { min: number; max: number };
export type DoseUnit = 'g' | 'ml';
export type AreaBasis = { per: 'hectare' | 'acre' };
export type Basis = AreaBasis | { per: 'water'; litres: number } | { per: 'seed'; kg: number };
/** Amounts are in g or ml. A null unit or basis means it was not printed, or not understood. */
export type Dose = Range & { unit: DoseUnit | null; basis: Basis | null };
/** Litres. */
export type Water = Range & { basis: AreaBasis | null };
export type Time = Range & { unit: 'day' | 'hour' };
/** What the column heading says, as printed. */
export type Heading = { unit: string | null; basis: string | null };

type Unit = { unit: DoseUnit; times: number };

const table = <T>(entries: [value: T, words: string][]): Map<string, T> =>
  new Map(entries.flatMap(([value, words]) => words.normalize('NFC').split(' ').map((word) => [word, value] as const)));

export const UNITS = table<Unit>([
  [{ unit: 'ml', times: 1 }, 'ml mls मिली मिलि मिलीलीटर మిలీ మిలి'],
  [{ unit: 'ml', times: 1000 }, 'l lit lits litre litres liter liters ltr ltrs lt ली लीटर लि लिटर లీ లీటర్ లీటరు లీటర్లు లీటర్ల'],
  [{ unit: 'g', times: 1 }, 'g gm gms gram grams ग्रा ग्राम గ్రా గ్రాము గ్రాములు'],
  [{ unit: 'g', times: 1000 }, 'kg kgs किग्रा किलो किलोग्राम కిలో కిలోలు కేజీ కిగ్రా'],
]);

type BasisWord = 'hectare' | 'acre' | 'water' | 'seed' | 'filler';
const BASIS_WORDS = table<BasisWord>([
  ['hectare', 'ha hect hectare hectares हे हेक्टेयर हैक्टेयर हेक्टर హెక్టారు హెక్టార్ హెక్టారుకు హెక్టారుకి హైక్టారుకి'],
  ['acre', 'acre acres एकड़ एकड ఎకరా ఎకరం ఎకరాకు ఎకరానికి'],
  ['water', 'water पानी నీరు నీటికి నీటిలో'],
  ['seed', 'seed seeds बीज విత్తనాలు'],
  ['filler', 'per of in dose dosage formulation प्रति मात्रा में ప్రతి మోతాదు'],
]);

/** Things other than a field that a printed dose or volume can be for. "According to the size of the tree" has no number, so it is not one. */
const OTHER_BASIS = new RegExp('tree|vine|plant|seed|पेड|पौध|लतिका|बेल|बीज|చెట్టు|చెట్లు|మొక్క|తీగ|విత్తన'.normalize('NFC'));
export function namesOtherBasis(text: string | null): boolean {
  const cell = clean(text ?? '') ?? '';
  return /\d/.test(cell) && OTHER_BASIS.test(cell);
}

export const TIME_WORDS = table<Time['unit'] | 'filler'>([
  ['day', 'day days दिन दिनों दिवस रोज రోజు రోజులు రోజుల రోజుల్లో దినములు'],
  ['hour', 'hour hours hr hrs घंटा घंटे घण्टा घण्टे గంట గంటలు గంటల గంటలలో'],
  ['filler', 'in waiting period before harvest phi में'],
]);

const NUMBER = '\\d+(?:[.,]\\d+)*';
const TO = '-|to|से|నుండి|నుంచి';
const AMOUNT = new RegExp(`^(${NUMBER})(?:\\s*(?:${TO})\\s*(${NUMBER}))?\\s*(.*)$`, 's');
const STARTS_WITH_TO = /^(?:-|to(?![a-z])|से|నుండి|నుంచి)/;
const PERCENT_OR = new RegExp(`^(${NUMBER})\\s*(?:%|प्रतिशत|శాతం)\\s*(?:or|या|లేదా)\\s*(.*)$`, 's');
const PER = /^(.*?)\s*(?:\/|\bper\s|\bin\s(?=\d)|प्रति\s|ప్రతి\s|\s(?=ఎకరాకు|హెక్టారుకు))\s*(.*)$/s;
/** "500 ml-750 ml": the same unit after both numbers. */
const UNIT_TWICE = new RegExp(`^(${NUMBER}) ?([^\\d/ -][^\\d/-]*?) ?(${TO}) ?(${NUMBER}) ?\\2(?![a-z])`);

const no = (why: Why): { value: null; why: Why } => ({ value: null, why });
const yes = <T>(value: T): Read<T> => ({ value, why: null });
/** Removes floating point dust, such as 0.55 * 1000. */
const tidy = (n: number): number => Math.round(n * 1e6) / 1e6;

/** No printed cell is longer. Without a limit, repeated text can take minutes to read. */
const LONGEST_CELL = 200;

/** One form for digits, dashes, spaces and case. Null if a number mixes digit scripts or the text is too long. */
export function clean(text: string): string | null {
  return text.length > LONGEST_CELL ? null : normalise(text);
}

export function normalise(text: string): string | null {
  const ascii = asciiDigits(text.normalize('NFC'));
  return (
    ascii
      ?.toLowerCase()
      .replace(/[\u{200B}-\u{200D}\u{FEFF}]/gu, '')
      .replace(/[\u{2010}-\u{2015}\u{2212}]/gu, '-')
      .replace(/\s+/g, ' ')
      .trim() ?? null
  );
}

/** Plain numbers, 1,000 or 1,500, and Indian grouping such as 1,25,250. "15,200" is refused: it may be two numbers. */
export function toNumber(text: string): number | null {
  if (text.length > 11) return null;
  if (/^(?:0|[1-9]\d*)(?:\.\d+)?$/.test(text)) return Number(text);
  if (/^[1-9]\d?(?:,[05]00|(?:,\d\d)+,\d{3}(?:\.\d+)?)$/.test(text)) return Number(text.replaceAll(',', ''));
  return null;
}

/** Reads the number or range at the start of a cell and hands back whatever follows it. */
function parseAmount(text: string | null): Read<Range & { rest: string; spaced: boolean; gluedL: boolean }> {
  if (text === null || text.trim() === '') return no('blank');
  const cell = clean(text);
  if (cell === null) return no('cannot read');
  if (/^[- ]+$/.test(cell)) return no('dash only');
  if (!/\d/.test(cell)) return no('no number');
  if (/^- ?\d/.test(cell)) return no('cut range');
  // "1 000" is one number. "1 500" could be a lost dash, and so could anything after a dash, so those are left alone.
  const joined = cell.replace(/^\d{1,2}(?: 000)+(?![\d.,])/, (number) => number.replaceAll(' ', ''));
  const match = AMOUNT.exec(joined.replace(UNIT_TWICE, '$1$3$4 $2'));
  if (!match) return no('cannot read');
  const [, first = '', second, rest = ''] = match;
  if (STARTS_WITH_TO.test(rest)) return no('cut range');
  if (/^\d/.test(rest)) return no('lost dash');
  const min = toNumber(first);
  const max = second === undefined ? min : toNumber(second);
  if (min === null || max === null) return no('cannot read');
  if (second !== undefined && max <= min) return no('backwards range');
  return yes({ min, max, rest, spaced: joined !== cell, gluedL: /\dl(?![a-z])/.test(cell) });
}

/** Reads "ml", "मि. ली." or a heading such as "Dose (ml/ha)". Null if there is no unit, or more than one. */
export function parseUnit(text: string | null): Unit | null {
  const plain = (clean(text ?? '') ?? '').replaceAll('.', '');
  const whole = UNITS.get(plain.replace(/[ ()]/g, ''));
  if (whole) return whole;
  const words = plain.split(/[\s()/]+/).filter((word) => word !== '' && !BASIS_WORDS.has(word));
  return words.length === 1 ? (UNITS.get(words.join('')) ?? null) : null;
}

/** A bare "litre" in a heading is a unit. It is a basis only after a number, a slash or the word per. */
export function parseBasis(text: string | null): Basis | null {
  const words = clean(text ?? '')
    ?.replace(/\.(?!\d)/g, '')
    .replace(/(\d)(?=[^\d.,])/g, '$1 ')
    .split(/[\s()/]+/)
    .filter((word) => word !== '');
  if (!words) return null;
  let count: number | null = null;
  const isPer = /\/|\bper\b|प्रति|ప్రతి/i.test(text ?? '');
  const kinds = new Set<string>();
  for (const word of words) {
    const unit = UNITS.get(word);
    if (/^\d/.test(word) && count === null && kinds.size === 0) {
      count = toNumber(word);
      if (count === null || count === 0) return null;
    } else if (unit?.times === 1000) {
      kinds.add(unit.unit === 'ml' ? 'litre' : 'kg');
    } else {
      const kind = BASIS_WORDS.get(word);
      if (kind !== 'filler') kinds.add(kind ?? 'unknown');
    }
  }
  const size = count ?? 1;
  if (!isPer && count === null && (kinds.has('litre') || kinds.has('kg'))) return null;
  switch ([...kinds].join('+')) {
    case 'hectare':
      return size === 1 ? { per: 'hectare' } : null;
    case 'acre':
      return size === 1 ? { per: 'acre' } : null;
    case 'litre':
    case 'litre+water':
      return { per: 'water', litres: size };
    case 'kg+seed':
      return { per: 'seed', kg: size };
    default:
      return null;
  }
}

/** Splits "ml/100 lit. water" into its unit and its basis. A basis of undefined means none was printed. */
function splitRest(rest: string): { unit: string; basis: Basis | null | undefined } {
  const [, unit = rest, basis] = PER.exec(rest.replace(/\((per .*)\)$/, '$1')) ?? [];
  return { unit, basis: basis === undefined ? undefined : parseBasis(`per ${basis}`) };
}

export function parseDose(text: string | null, heading: Heading): Read<Dose> {
  const percentFirst = PERCENT_OR.exec(clean(text ?? '') ?? '');
  if (percentFirst) {
    // "0.2% or 200 ml/100 lit. water": use the amount, but only if both say the same thing.
    const [, percent = '', amount = ''] = percentFirst;
    const { value } = parseDose(amount, heading);
    if (value?.unit && value.basis?.per === 'water' && value.min === value.max) {
      if (tidy(value.min / (value.basis.litres * 10)) === toNumber(percent)) return yes(value);
    }
    return no('cannot read');
  }
  const amount = parseAmount(text);
  if (amount.value === null) return amount;
  const { min, max, rest, spaced, gluedL } = amount.value;
  const cell = splitRest(rest);
  const inHeading = parseUnit(heading.unit);
  const unit = cell.unit === '' ? inHeading : UNITS.get(cell.unit.replace(/[. ()]/g, ''));
  if (min === 0 || cell.basis === null || (cell.unit !== '' && !unit)) return no('cannot read');
  // "1/2 L" is a fraction, not 1 per 2 litres.
  if (cell.unit === '' && /^\/ ?\d/.test(rest)) return no('cannot read');
  // "1.000 kg" that lost its point looks like "1 000 kg".
  if (spaced && unit?.times === 1000) return no('cannot read');
  if (unit && inHeading && unit.unit !== inHeading.unit) return no('cannot read');
  // "11" under a heading of ml is easily read as "1l".
  if (inHeading?.times === 1 && gluedL) return no('cannot read');
  const times = unit?.times ?? 1;
  return yes({
    min: tidy(min * times),
    max: tidy(max * times),
    unit: unit?.unit ?? null,
    basis: cell.basis === undefined ? parseBasis(heading.basis) : cell.basis,
  });
}

const isLitres = (unit: Unit | null | undefined): boolean => unit?.unit === 'ml' && unit.times === 1000;
const areaOnly = (basis: Basis | null): AreaBasis | null =>
  basis?.per === 'hectare' || basis?.per === 'acre' ? { per: basis.per } : null;

export function parseWater(text: string | null, heading: Heading): Read<Water> {
  const amount = parseAmount(text);
  if (amount.value === null) return amount;
  const { min, max, rest } = amount.value;
  const cell = splitRest(rest);
  const unit = cell.unit
    .split(' ')
    .filter((word) => !['water', 'filler'].includes(BASIS_WORDS.get(word) ?? ''))
    .join('')
    .replaceAll('.', '');
  // "Water (L/acre)" can stand beside a dose per hectare. Two areas in one heading say nothing.
  const [area, ...others] = new Set((clean(heading.unit ?? '') ?? '').split(/[\s()/.]+/).map((word) => BASIS_WORDS.get(word)).filter((kind) => kind === 'hectare' || kind === 'acre'));
  const inHeading = area ? (others.length === 0 ? { per: area } : null) : parseBasis(heading.basis);
  const basis = areaOnly(cell.basis === undefined ? inHeading : cell.basis);
  if (min === 0 || (cell.basis !== undefined && !basis)) return no('cannot read');
  if (unit !== '' && !isLitres(UNITS.get(unit))) return no('cannot read');
  if (unit === '' && !isLitres(parseUnit(heading.unit))) return no('unit missing');
  return yes({ min, max, basis });
}

function parseTimeUnit(text: string): Time['unit'] | null {
  const words = (clean(text) ?? '').replaceAll('.', '').split(/[\s()]+/).filter((word) => word !== '');
  const kinds = new Set(words.map((word) => TIME_WORDS.get(word)).filter((kind) => kind !== 'filler'));
  return kinds.size === 1 ? ([...kinds][0] ?? null) : null;
}

/** Waiting and re-entry periods. Zero is a real answer here. */
export function parseTime(text: string | null, headingUnit: string | null): Read<Time> {
  const amount = parseAmount(text);
  if (amount.value === null) return amount;
  const { min, max, rest } = amount.value;
  const unit = parseTimeUnit(rest === '' ? (headingUnit ?? '') : rest);
  if (unit) return yes({ min, max, unit });
  return no(rest === '' ? 'unit missing' : 'cannot read');
}
