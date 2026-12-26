import type { Tank } from './calculator.ts';
import type { Speakable } from './gate.ts';
import { mayHideNumber, plainWord } from './numbers.ts';
import { keywordRisk, type Risk } from './question.ts';
import { tankOf } from './speech.ts';
import { normalise, TIME_WORDS, toNumber, UNITS } from './values.ts';

/** Say it back (SPEC section 13): code decides about numbers, and anything unsure counts as not understood. */
export const RECALL_TOPICS = ['tank', 'gear', 'waiting'] as const;
export type RecallTopic = (typeof RECALL_TOPICS)[number];

/** In g, ml or days. A null unit means that none was said. */
export type Amount = { value: number; unit: 'g' | 'ml' | 'day' | null };
/** `points`: what the answer must show, in English for Prism. Never shown or spoken. */
export type Recall = { points: string[]; amount: Amount | null; /** Other amounts that a right answer may name. */ alsoFine: Amount[] };

const row = (values: string, from = 0, step = 1): [string, number][] => values.split(' ').flatMap((names, at) => names.split('/').map((name): [string, number] => [plainWord(name), from + at * step]));
const NUMBERS = new Map([
  ...row('zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'),
  ...row('twenty thirty forty/fourty fifty sixty seventy eighty ninety', 20, 10),
  ...row(
    'शून्य एक दो तीन चार पांच छह/छः/छ/छे सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह/पन्द्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस/अठाईस उनतीस तीस इकतीस/इकत्तीस बत्तीस तैंतीस/तेंतीस चौंतीस पैंतीस छत्तीस सैंतीस अडतीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस/तेतालीस चौवालीस/चवालीस पैंतालीस छियालीस सैंतालीस अडतालीस उनचास पचास इक्यावन बावन तिरपन/तिरेपन चौवन पचपन छप्पन सत्तावन अट्ठावन/अठावन उनसठ साठ इकसठ बासठ तिरसठ/तिरेसठ चौंसठ पैंसठ छियासठ सडसठ अडसठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी/उन्यासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी/सतासी अट्ठासी/अठासी नवासी नब्बे इक्यानवे/इक्यानबे बानवे/बानबे तिरानवे/तिरानबे चौरानवे/चौरानबे पचानवे/पंचानवे/पचानबे छियानवे/छियानबे सत्तानवे/सत्तानबे अट्ठानवे/अट्ठानबे/अठानवे निन्यानवे/निन्यानबे',
  ),
  ...row('డ సున్నా ఒకటి/ఒక రెండు మూడు నాలుగు ఐదు/అయిదు ఆరు ఏడు ఎనిమిది తొమ్మిది పది పదకొండు పన్నెండు పదమూడు పద్నాలుగు/పధ్నాలుగు పదిహేను పదహారు పదిహేడు పద్దెనిమిది పంతొమ్మిది/పందొమ్మిది', -1).slice(1),
  ...row('ఇరవై ముప్పై నలభై యాభై అరవై డెబ్బై ఎనభై తొంభై', 20, 10),
  ...row('डेढ ढाई/अढाई', 1.5),
]);
const SCALES = new Map([...row('hundred/सौ/వంద/వందల/వందలు/నూట', 100), ...row('thousand/हजार/వెయ్యి/వేల/వేలు', 1000)]);
const HALF = new Set(['half', 'आधा', 'आधी', 'आधे', 'అర'].map(plainWord));
/** "साढ़े सात" is seven and a half. */
const AND_A_HALF = plainWord('साढ़े');

const SPOKEN_UNITS = new Map<string, { unit: 'g' | 'ml' | 'day'; times: number }>([
  ...[...UNITS].map(([word, unit]) => [plainWord(word), unit] as const),
  ...[...TIME_WORDS].flatMap(([word, unit]) => (unit === 'filler' ? [] : [[plainWord(word), { unit: 'day', times: unit === 'day' ? 1 : 1 / 24 }] as const])),
  ...'gramme grammes ग्रामों గ్రాముల'.split(' ').map((word) => [plainWord(word), { unit: 'g', times: 1 }] as const),
  ...'kilo kilos kilogram kilograms'.split(' ').map((word) => [word, { unit: 'g', times: 1000 }] as const),
  ...'millilitre millilitres milliliter milliliters మిల్లీలీటర్లు మిల్లీలీటర్ల మిల్లీలీటర్'.split(' ').map((word) => [plainWord(word), { unit: 'ml', times: 1 }] as const),
  ...'week weeks हफ्ता हफ्ते हफ्तों सप्ताह వారం వారాలు వారాల'.split(' ').map((word) => [plainWord(word), { unit: 'day', times: 7 }] as const),
]);

/** Longer than anybody speaks in 30 seconds. */
const LONGEST_ANSWER = 1000;

/** Every amount in the words, as digits or as number words. Null when any of it is unclear, such as "a few" or "a quarter". */
export function amountsIn(text: string): Amount[] | null {
  const plain = normalise(text);
  if (plain === null || text.length > LONGEST_ANSWER || /[\p{Nl}\p{No}]/u.test(plain)) return null;
  const amounts: Amount[] = [];
  let thousands = 0;
  let rest: number | null = null;
  let isFigure = false;
  let isAnd = false;
  let isHalfNext = false;
  const close = (unit?: { unit: 'g' | 'ml' | 'day'; times: number }) => {
    if (rest !== null || thousands > 0) amounts.push({ value: (thousands + (rest ?? 0)) * (unit?.times ?? 1), unit: unit?.unit ?? null });
    [thousands, rest, isFigure, isAnd] = [0, null, false, false];
  };
  const canAdd = (value: number): boolean => {
    if (isFigure || value <= 0) return false;
    if (rest === null) return thousands > 0;
    return (rest >= 100 && rest % 100 === 0 && value < 100) || (!isAnd && rest % 100 >= 20 && rest % 10 === 0 && value < 10);
  };
  for (const [found] of plain.matchAll(/\d+(?:[.,]\d+)*|[\p{L}\p{M}]+/gu)) {
    const word = plainWord(found);
    const number = NUMBERS.get(word);
    const scale = SCALES.get(word);
    const unit = SPOKEN_UNITS.get(word);
    if (isHalfNext && number === undefined) return null;
    if (/^\d/.test(word)) {
      const value = toNumber(word);
      if (value === null) return null;
      close();
      [rest, isFigure] = [value, true];
    } else if (number !== undefined) {
      if (!canAdd(number)) close();
      rest = (rest ?? 0) + number + (isHalfNext ? 0.5 : 0);
      [isHalfNext, isAnd] = [false, false];
    } else if (scale !== undefined) {
      if (rest !== null && rest >= 100) return null;
      if (scale === 100) rest = (rest ?? 1) * 100;
      else [thousands, rest] = [(rest ?? 1) * 1000, null];
      isFigure = false;
    } else if (HALF.has(word)) {
      if (rest === null || !isAnd) close();
      [rest, isFigure] = [(rest ?? 0) + 0.5, true];
    } else if (word === AND_A_HALF) {
      close();
      isHalfNext = true;
    } else if (unit) close(unit);
    else if (word === 'and') isAnd = true;
    else if (mayHideNumber(word)) return null;
    // "Half a litre" is one amount.
    else if (word !== 'a' && word !== 'of') close();
  }
  if (isHalfNext) return null;
  close();
  return amounts;
}

const isSame = (one: Amount, other: Amount): boolean => one.unit === other.unit && Math.abs(one.value - other.value) < 1e-6;

/** What a right answer is, from confirmed fields only. Null when the label does not support the question. */
export function recallOf(label: Speakable, topic: RecallTopic, tank: Tank | undefined): Recall | null {
  if (topic === 'gear') return { points: ['Cover the skin.', 'Cover the eyes.', 'Cover the nose and mouth.', ...label.gear.map((item) => `Wear or use: ${item}`)], amount: null, alsoFine: [] };
  if (topic === 'tank') {
    const result = tank ? tankOf(label, 0, tank) : null;
    if (!tank || !result || result.amount === null) return null;
    return { points: [`Put ${String(result.amount)} ${result.unit} of the product in one tank of ${String(tank.litres)} litres.`], amount: { value: result.amount, unit: result.unit }, alsoFine: [{ value: 1, unit: null }, { value: tank.litres * 1000, unit: 'ml' }] };
  }
  const waiting = label.rows[0]?.waiting;
  if (waiting?.unit !== 'day') return null;
  // Of a printed range, the longer wait is the safe one.
  const shorter: Amount[] = waiting.min === waiting.max ? [] : [{ value: waiting.min, unit: null }, { value: waiting.min, unit: 'day' }];
  return { points: [`Wait ${String(waiting.max)} days between the last spray and the harvest.`], amount: { value: waiting.max, unit: 'day' }, alsoFine: shorter };
}

export const recallTopics = (label: Speakable, tank: Tank | undefined): RecallTopic[] => RECALL_TOPICS.filter((topic) => recallOf(label, topic, tank) !== null);

/** What a model pulled out of the words. The unit is a word, such as "kg". */
export type Claim = { number: number | null; unit: string | null };
/** Starting value. Tune it on real answers. */
const LOWEST_SHOWN = 0.7;

/** The model's number must be in the words, and must be the right one. Every other amount in the words must be harmless. */
function saysAmount(heard: string, { number, unit }: Claim, { amount, alsoFine }: { amount: Amount; alsoFine: Amount[] }): boolean {
  const said = amountsIn(heard);
  const known = unit === null ? null : SPOKEN_UNITS.get(plainWord(unit.toLowerCase()));
  if (!said || number === null || known === undefined) return false;
  // The question asks for days, so a bare number is in days. An amount in a tank needs its unit: "six" can be six spoons.
  const isRight = (one: Amount) => isSame(one, amount) || (amount.unit === 'day' && one.unit === null && isSame({ ...one, unit: 'day' }, amount));
  return isRight({ value: number * (known?.times ?? 1), unit: known?.unit ?? null }) && said.some(isRight) && said.every((one) => isRight(one) || alsoFine.some((fine) => isSame(one, fine)));
}

/** `shown`: how surely the answer shows each point, from 0 to 1. Numbers need code and the model to agree. */
export function hasUnderstood({ heard, claim, shown, recall }: { heard: string; claim: Claim | null; shown: number[]; recall: Recall }): boolean {
  const { points, amount, alsoFine } = recall;
  if (shown.length !== points.length || !shown.every((score) => score >= LOWEST_SHOWN)) return false;
  return amount === null || (claim !== null && saysAmount(heard, claim, { amount, alsoFine }));
}

const WORN = /\b(?:cloth|mask|scarf|towel|handkerchief|goggles|glasses|gloves|shield|respirator|cover)\s+(?:(?:tied|wrapped)\s+)?(?:on|over|around)\s+(?:my|his|her|their|the)\s+(?:eyes?|nose|mouth|face|skin|hands?)\b/giu;
/** "A cloth on my face" is a good answer about gear, and no emergency. Everything else in the words still counts. */
export const recallRisk = (heard: string): Risk => keywordRisk(heard.replaceAll(WORN, ' '));
