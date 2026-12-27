import type { Tank } from './calculator.ts';
import type { Speakable } from './gate.ts';
import { mayHideNumber, plainWord } from './numbers.ts';
import { keywordRisk, simple, type Risk } from './question.ts';
import { screenText } from './screens.ts';
import { canSay, tankOf } from './speech.ts';
import type { Language } from './text.ts';
import { normalise, TIME_WORDS, toNumber, UNITS } from './values.ts';
import { gearToSay } from './voice.ts';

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
  ...'లీటర్లకు లీటర్లలో లీటరుకు లీటరులో'.split(' ').map((word) => [plainWord(word), { unit: 'ml', times: 1000 }] as const),
  ...'week weeks हफ्ता हफ्ते हफ्तों सप्ताह వారం వారాలు వారాల'.split(' ').map((word) => [plainWord(word), { unit: 'day', times: 7 }] as const),
]);

/** "Fourteen point five". */
const POINT = new Set(['point', 'पॉइंट', 'पाइंट', 'दशमलव', 'పాయింట్', 'దశాంశం'].map(plainWord));

/** Longer than anybody speaks in 30 seconds. */
const LONGEST_ANSWER = 1000;

/** Every amount in the words, as digits or as number words. Null when any of it is unclear, such as "a few" or "a quarter". `isStrict`: also for "in every litre", and for two numbers side by side, such as "one fifty". */
export function amountsIn(text: string, isStrict = false): Amount[] | null {
  const plain = normalise(text);
  if (plain === null || text.length > LONGEST_ANSWER || /[\p{Nl}\p{No}]/u.test(plain)) return null;
  const amounts: Amount[] = [];
  let thousands = 0;
  let rest: number | null = null;
  let isFigure = false;
  let isAnd = false;
  let isHalfNext = false;
  let decimals: string | null = null;
  const close = (unit?: { unit: 'g' | 'ml' | 'day'; times: number }) => {
    if (rest !== null || thousands > 0) amounts.push({ value: (thousands + (rest ?? 0) + Number(`0.${decimals ?? ''}`)) * (unit?.times ?? 1), unit: unit?.unit ?? null });
    [thousands, rest, isFigure, isAnd, decimals] = [0, null, false, false, null];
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
    if (decimals !== null && (scale !== undefined || HALF.has(word) || POINT.has(word))) return null;
    if (decimals !== null && (number !== undefined || /^\d+$/.test(word))) {
      // "Point two five" is clear. "Point twenty five" is not.
      const digit = String(number ?? word);
      if (digit.length > 1) return null;
      decimals += digit;
    } else if (/^\d/.test(word)) {
      const value = toNumber(word);
      if (value === null || (isStrict && rest !== null)) return null;
      close();
      [rest, isFigure] = [value, true];
    } else if (number !== undefined) {
      if (!canAdd(number)) {
        if (isStrict && rest !== null) return null;
        close();
      }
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
    } else if (POINT.has(word)) [rest, decimals] = [rest ?? 0, ''];
    else if (unit) {
      if (isStrict && rest === null && thousands === 0) return null;
      close(unit);
    }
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
  if (topic === 'gear') return { points: ['Cover the skin.', 'Cover the eyes.', 'Cover the nose and mouth.', ...gearToSay(label).map((item) => `Wear or use: ${item}`)], amount: null, alsoFine: [] };
  if (topic === 'tank') {
    const result = tank ? tankOf(label, 0, tank) : null;
    if (!tank || !result || result.amount === null) return null;
    return { points: [`Put ${String(result.amount)} ${result.unit} of the product in one tank of ${String(tank.litres)} litres.`], amount: { value: result.amount, unit: result.unit }, alsoFine: [{ value: tank.litres * 1000, unit: 'ml' }] };
  }
  const [row] = label.rows;
  const waiting = row?.waiting;
  if (!row || waiting?.unit !== 'day' || !canSay(row)) return null;
  // Of a printed range, the longer wait is the safe one.
  const shorter: Amount[] = waiting.min === waiting.max ? [] : [{ value: waiting.min, unit: null }, { value: waiting.min, unit: 'day' }];
  return { points: [`Wait ${String(waiting.max)} days between the last spray and the harvest.`], amount: { value: waiting.max, unit: 'day' }, alsoFine: shorter };
}

/** The right number and two wrong ones, from small to large. Its place depends on the number, so it says nothing. `least` and `most`: the printed range. A number from the range is never offered as wrong. */
export function numbersToPick(right: number, least: number, isWhole: boolean, most = right): number[] {
  const place = right % 3;
  const times = place < 1 ? [0.25, 0.5] : place < 2 ? [0.5, 2] : [2, 3];
  const wrong = new Set(times.map((time) => (isWhole ? Math.floor(right * time) : Number((right * time).toFixed(1)))).filter((one) => one > 0 && (one < least || one > most)));
  for (let more = Math.floor(most) + 1; wrong.size < 2; more += 1) wrong.add(more);
  return [right, ...wrong].sort((a, b) => a - b);
}

export type Picks = { all: string[]; right: string };
/** Answers to tap, for a person who does not want to speak. Code makes the wrong ones and knows the right one. The phone gets only `all`. */
export function picksFor(label: Speakable, topic: RecallTopic, tank: Tank | undefined, language: Language): Picks | null {
  const recall = recallOf(label, topic, tank);
  if (!recall) return null;
  const { amount, alsoFine } = recall;
  if (!amount) {
    const right = screenText('back.gear.right', language);
    const wrong = [screenText('back.gear.clothes', language), screenText('back.gear.gloves', language)];
    // Not at the same place on every label.
    return { all: wrong.toSpliced(gearToSay(label).length % 3, 0, right), right };
  }
  const isDays = amount.unit === 'day';
  const write = (value: number): string => (isDays ? screenText(value === 1 ? 'back.day' : 'back.days', language, { days: String(value) }) : `${String(value)} ${String(amount.unit)}`);
  const least = isDays ? Math.min(amount.value, ...alsoFine.map(({ value }) => value)) : amount.value;
  // The app says the lowest printed dose, rounded. Up to the highest one, an amount for the tank is not wrong.
  const dose = label.rows[0]?.dose;
  const most = isDays || !dose ? amount.value : ((amount.value + 0.05) * dose.max) / dose.min;
  return { all: numbersToPick(amount.value, least, isDays, most).map(write), right: write(amount.value) };
}

export const recallTopics = (label: Speakable, tank: Tank | undefined): RecallTopic[] => RECALL_TOPICS.filter((topic) => recallOf(label, topic, tank) !== null);

/** What a model pulled out of the words. The unit is a word, such as "kg". */
export type Claim = { number: number | null; unit: string | null };
/** Starting values. Tune them on real answers. A number with the wrong meaning is worse than gear in loose words. */
const LOWEST_SHOWN = 0.7;
const LOWEST_SHOWN_NUMBER = 0.9;

const wordy = (...patterns: string[]): RegExp => new RegExp(plainWord(patterns.join('|')), 'u');
/** The right number and the opposite meaning: "within 14 days". Prism judges it too. Drafts in Hindi and Telugu, not checked by a native speaker. */
const NO_WAIT = wordy(
  '\\b(?:within|inside|under|less than|no need|too long|or just|skip|anyway|up to|upto|at most|maximum|sooner|earlier|(?:not|no) more than|unless|except|tomorrow|next (?:day|morning)|home|house)\\b|\\b(?:not|dont|wont) (?:need|have to|wait)\\b|\\bbut\\b.*\\b(?:harvest|pick|cut|sell|today|tomorrow|now)\\b',
  'के अंदर|के भीतर|जरूरत नहीं|नहीं रुक|तक (?:.* )?(?:काट|तोड़) सक|లోపు|లోపల|లోగా|ముందే|రోజుల(?:కు)? ముందు|క్కర|అవసరం లేదు|ఆగను',
);
/** "14 days before harvest" is right. "Harvest before 14 days" is not, unless the person says not to. */
const BEFORE = wordy('\\bbefore\\b(?! (?:the |my |i |we |you |any )?(?:harvest|pick|pluck|cut|sell|eat|reap|collect))|दिन(?:ों)? (?:से |के )?पहले');
const NOT = wordy('\\b(?:not|dont|never|cannot|cant|wont)\\b|नहीं|मत');
const TOO_MUCH = wordy('\\b(?:every|each) (?!tank|pump|sprayer|time)|\\btoo (?:little|less|few)\\b|\\b(?:extra|mugs?|cups?|at least|over|above|minimum|urea|fertili[sz]er|bottles?|packets?|sachets?|other|another|second|whole|packs?|kerosene|diesel|petrol|taste|drink|unless)\\b|से (?:ज्यादा|अधिक|ऊपर)|कम से कम|यूरिया|खाद|दूसर|బాటిల్|యూరియా|ఎరువు|వేరే|ఇంకో|కనీసం|కంటే ఎక్కువ');
const isOpposite = (words: string, isDays: boolean): boolean => (isDays ? NO_WAIT.test(words) || (BEFORE.test(words) && !NOT.test(words)) : TOO_MUCH.test(words));
/** Words around a number that do not change a right answer. */
const AT_LEAST = /\b(?:(?:not|no) less(?: than)?|at least|or (?:more|longer)|not (?:earlier|sooner)|for the first|once(?=.* (?:over|passed|finished)\b)|(?:not|never|cannot|can['\u{2019}]?t|don['\u{2019}]?t|won['\u{2019}]?t) (?:harvest|pick|pluck|cut|sell|eat) (?:it |them |the crop |anything )?(?:within|inside))\b/giu;
const AT_MOST = /\b(?:(?:not|no) (?:more than|over|above)|at most|(?:not|no) more|each time|(?:per|each|every|one|1|the first) (?:tank|pump|sprayer))\b|(?:प्रति|हर|एक) (?:टंकी|टैंक|पंप)|(?:ప్రతి|ఒక) ట్యాం\S*/giu;

/** The model's number must be in the words, and must be the right one. Every other amount in the words must be harmless. */
function saysAmount(heard: string, { number, unit }: Claim, { amount, alsoFine }: { amount: Amount; alsoFine: Amount[] }): boolean {
  const isDays = amount.unit === 'day';
  const plain = heard.replaceAll(isDays ? AT_LEAST : AT_MOST, ' ');
  const said = amountsIn(plain, !isDays);
  const known = unit === null ? null : SPOKEN_UNITS.get(plainWord(unit.toLowerCase()));
  if (!said || number === null || known === undefined || isOpposite(simple(plain), isDays)) return false;
  // The question asks for days, so a bare number is in days. An amount in a tank needs its unit: "six" can be six spoons.
  const isRight = (one: Amount) => isSame(one, amount) || (isDays && one.unit === null && isSame({ ...one, unit: 'day' }, amount));
  return isRight({ value: number * (known?.times ?? 1), unit: known?.unit ?? null }) && (isDays ? said.some(isRight) : said.filter(isRight).length === 1) && said.every((one) => isRight(one) || alsoFine.some((fine) => isSame(one, fine)));
}

/** `shown`: how surely the answer shows each point, from 0 to 1. Numbers need code and the model to agree. */
export function hasUnderstood({ heard, claim, shown, recall }: { heard: string; claim: Claim | null; shown: number[]; recall: Recall }): boolean {
  const { points, amount, alsoFine } = recall;
  const lowest = amount ? LOWEST_SHOWN_NUMBER : LOWEST_SHOWN;
  if (shown.length !== points.length || !shown.every((score) => score >= lowest)) return false;
  return amount === null || (claim !== null && saysAmount(heard, claim, { amount, alsoFine }));
}

const WORN = /\b(?:cloth|mask|scarf|towel|handkerchief|goggles|glasses|gloves|shield|respirator|cover)\s+(?:(?:tied|wrapped)\s+)?(?:on|over|around)\s+(?:my|his|her|their|the)\s+(?:eyes?|nose|mouth|face|skin|hands?)\b/giu;
/** "So it does not get in my eyes". */
const KEPT_OUT = /(?<!\bi )\b(?:(?:does|do|did|will|can|could|should|may) ?no?['\u{2019}]?t|cannot|can['\u{2019}]?t|won['\u{2019}]?t)\s+(?:get|go|fall|come|enter|reach|touch)\s+(?:in|into|on|onto)?\s*(?:my|the|his|her|their)\s+(?:eyes?|nose|mouth|face|skin|hands?|body)\b/giu;
/** Something reached the gear, or came through it. */
const REACHED = /\b(?:soak|leak|wet|wip|drip|through|spill|spilt|splash|fell|got|went|came|poison|liquid|stain|hurt|pain|burn|itch|sting|red\b|inside|powder|smell|torn|medicine)/iu;
/** "A cloth on my face" is a good answer about gear, and no emergency. Everything else in the words still counts. */
/** "So nothing goes into my mouth", "so I do not breathe it in", "to protect my skin from burning". */
const PREVENTED = /\bso (?:that )?(?:nothing (?:goes|gets|comes|falls) (?:in|into|on|onto) (?:my|the) \w+|i (?:do not|don['\u{2019}]?t|will not|won['\u{2019}]?t) (?:(?:breathe|inhale|swallow) it|get a rash|get burn\w*|get sick))\b|\bto protect (?:my|the) \w+ from \w+/giu;
export const recallRisk = (heard: string): Risk => {
  const plain = heard.replaceAll(KEPT_OUT, ' ').replaceAll(PREVENTED, ' ');
  return keywordRisk(REACHED.test(plain) ? plain : plain.replaceAll(WORN, ' '));
};
