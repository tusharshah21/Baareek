import { describe, expect, it } from 'vitest';
import { parseBasis, parseDose, parseTime, parseUnit, parseWater } from '../src/values.ts';

const HA = { per: 'hectare' } as const;
const dose = (text: string | null, unit: string | null = 'ml', basis: string | null = 'per ha') =>
  parseDose(text, { unit, basis });
const amounts = (text: string) => {
  const { value } = dose(text);
  return value && [value.min, value.max];
};

describe('parseDose: numbers and ranges', () => {
  it.each([
    ['200', 200, 200],
    ['7.5', 7.5, 7.5],
    ['0.5', 0.5, 0.5],
    ['200-266', 200, 266],
    ['200 - 266', 200, 266],
    ['200\u{2013} 266', 200, 266],
    ['200\u{2014}266', 200, 266],
    ['200\u{2212}266', 200, 266],
    ['200\u{2010}266', 200, 266],
    ['200\u{2011}266', 200, 266],
    ['200-\n266', 200, 266],
    ['200\n-\n266', 200, 266],
    ['10 to 15', 10, 15],
    ['10 TO 15', 10, 15],
    ['10 से 15', 10, 15],
    ['10 నుండి 15', 10, 15],
    ['५००-१०००', 500, 1000],
    ['౫౦౦', 500, 500],
    ['1,000', 1000, 1000],
    ['12,500', 12500, 12500],
    ['1,00,000', 100000, 100000],
    ['1,500', 1500, 1500],
    ['1,25,250', 125250, 125250],
    ['1,25,250.55', 125250.55, 125250.55],
    ['10 నుంచి 15', 10, 15],
    ['500 ml-750 ml', 500, 750],
    ['500 ml to 750 ml/ha', 500, 750],
    ['500 मि.ली. से 750 मि.ली.', 500, 750],
    ['1 000', 1000, 1000],
    ['12 000', 12000, 12000],
    ['1  000', 1000, 1000],
    ['1 000 000', 1000000, 1000000],
    ['1 000 ml', 1000, 1000],
    ['  200  ', 200, 200],
  ])('reads %j', (text, min, max) => {
    expect(amounts(text)).toEqual([min, max]);
  });

  it.each([
    [null, 'blank'],
    ['', 'blank'],
    ['  \n ', 'blank'],
    ['-', 'dash only'],
    ['\u{2013}', 'dash only'],
    ['--', 'dash only'],
    ['150-', 'cut range'],
    ['150\u{2013}', 'cut range'],
    ['150\u{2014}', 'cut range'],
    ['150\u{2212}', 'cut range'],
    ['150- g', 'cut range'],
    ['150 to', 'cut range'],
    ['150 to g', 'cut range'],
    ['150 से', 'cut range'],
    ['150 నుండి', 'cut range'],
    ['-200', 'cut range'],
    ['- 200 ml', 'cut range'],
    ['10-15-20', 'cut range'],
    ['500 1000', 'lost dash'],
    ['500 1000 ml', 'lost dash'],
    ['500\n1000', 'lost dash'],
    ['५०० १०००', 'lost dash'],
    ['1 500', 'lost dash'],
    ['150 000', 'lost dash'],
    ['266-200', 'backwards range'],
    ['200-200', 'backwards range'],
    ['As required', 'no number'],
    ['NA', 'no number'],
    ['500/1000', 'cannot read'],
    ['500,1000', 'cannot read'],
    ['150,200', 'cannot read'],
    ['0,5', 'cannot read'],
    ['0200', 'cannot read'],
    ['00.5', 'cannot read'],
    ['0', 'cannot read'],
    ['0-200', 'cannot read'],
    ['500.', 'cannot read'],
    ['.5', 'cannot read'],
    ['1.2.3', 'cannot read'],
    ['1,000,5', 'cannot read'],
    ['9'.repeat(12), 'cannot read'],
    ['9'.repeat(400), 'cannot read'],
    ['200 ml' + ' '.repeat(300), 'cannot read'],
    ['1% or '.repeat(4000), 'cannot read'],
    ['200 ml a.i.', 'cannot read'],
    ['1,250', 'cannot read'],
    ['10,100', 'cannot read'],
    ['15,200 ml', 'cannot read'],
    ['1/2 L', 'cannot read'],
    ['3/4 litre', 'cannot read'],
    ['200/100 lit', 'cannot read'],
    ['1 000 L', 'cannot read'],
    ['1 000 kg', 'cannot read'],
    ['1l', 'cannot read'],
    ['1l/ha', 'cannot read'],
    ['200 g', 'cannot read'],
    ['500 ml - 1 L', 'cannot read'],
    ['500 ml-750 mlx', 'cannot read'],
    ['१ 000', 'cannot read'],
    ['2 ml/litre 15', 'cannot read'],
    ['2 ml/l water 10', 'cannot read'],
    ['5 ml/kg seed 10', 'cannot read'],
    ['200 ml/acre 1', 'cannot read'],
    ['500-1 000', 'lost dash'],
    ['10-15 000 ml', 'lost dash'],
    ['5 to 10 000', 'lost dash'],
    ['0200-300', 'cannot read'],
    ['200-0300', 'cannot read'],
    ['1 0005', 'lost dash'],
    ['1 000.5', 'lost dash'],
    ['5०0', 'cannot read'],
    ['150~', 'cannot read'],
    ['200*', 'cannot read'],
    ['200 g (nursery only)', 'cannot read'],
    ['200-266 (80-106/acre)', 'cannot read'],
    ['about 200', 'cannot read'],
    ['200 bottles', 'cannot read'],
    ['200 ml/bigha', 'cannot read'],
    ['200 ml/', 'cannot read'],
  ])('gives null for %j, because: %s', (text, why) => {
    expect(dose(text)).toEqual({ value: null, why });
  });
});

describe('parseDose: units', () => {
  it.each([
    ['ml', 1, 'ml'], ['mls', 1, 'ml'], ['m.l.', 1, 'ml'], ['ML', 1, 'ml'], ['(ml)', 1, 'ml'],
    ['मिली', 1, 'ml'], ['मि.ली.', 1, 'ml'], ['मि ली', 1, 'ml'], ['मिलि', 1, 'ml'], ['मिलीलीटर', 1, 'ml'],
    ['మిలీ', 1, 'ml'], ['మి.లీ.', 1, 'ml'], ['మిలి', 1, 'ml'],
    ['l', 1000, 'ml'], ['lit', 1000, 'ml'], ['lit.', 1000, 'ml'], ['lits', 1000, 'ml'], ['litre', 1000, 'ml'], ['litres', 1000, 'ml'],
    ['liter', 1000, 'ml'], ['liters', 1000, 'ml'], ['ltr', 1000, 'ml'], ['ltrs', 1000, 'ml'], ['lt', 1000, 'ml'],
    ['ली', 1000, 'ml'], ['ली.', 1000, 'ml'], ['लीटर', 1000, 'ml'], ['लि', 1000, 'ml'], ['लिटर', 1000, 'ml'],
    ['లీ', 1000, 'ml'], ['లీటర్', 1000, 'ml'], ['లీటరు', 1000, 'ml'], ['లీటర్లు', 1000, 'ml'], ['లీటర్ల', 1000, 'ml'],
    ['g', 1, 'g'], ['gm', 1, 'g'], ['gms', 1, 'g'], ['gram', 1, 'g'], ['grams', 1, 'g'],
    ['ग्रा', 1, 'g'], ['ग्राम', 1, 'g'], ['గ్రా', 1, 'g'], ['గ్రాము', 1, 'g'], ['గ్రాములు', 1, 'g'],
    ['kg', 1000, 'g'], ['kgs', 1000, 'g'], ['किग्रा', 1000, 'g'], ['कि.ग्रा.', 1000, 'g'], ['किलो', 1000, 'g'], ['किलोग्राम', 1000, 'g'],
    ['కిలో', 1000, 'g'], ['కిలోలు', 1000, 'g'], ['కేజీ', 1000, 'g'], ['కిగ్రా', 1000, 'g'],
  ])('reads the unit %j, in the cell and in the heading', (unit, times, base) => {
    const expected = { min: 1.25 * times, max: 1.5 * times, unit: base, basis: HA };
    expect(dose('1.25-1.5 ' + unit, null).value).toEqual(expected);
    expect(dose('1.25-1.5', unit).value).toEqual(expected);
  });

  it('prefers the unit in the cell to the one in the heading', () => {
    expect(dose('2 litres', 'ml').value).toEqual({ min: 2000, max: 2000, unit: 'ml', basis: HA });
    expect(dose('200 ml', 'litre').value?.min).toBe(200);
    expect(dose('1l', null).value?.min).toBe(1000);
    expect(dose('1l', 'L').value?.min).toBe(1000);
  });

  it('refuses a weight under a volume heading, and a volume under a weight heading', () => {
    expect(dose('200 ml', 'g').why).toBe('cannot read');
    expect(dose('2 kg', 'L').why).toBe('cannot read');
  });

  it.each(['Dose (ml)', '(in ml)', 'ml/ha', 'Dosage in ml per hectare', 'Formulation (m.l.)', 'मात्रा (मि.ली.)'])('finds the unit in the heading %j', (heading) => {
    expect(dose('500', heading).value?.unit).toBe('ml');
  });

  it.each([null, '', 'gm/%', 'tablets', 'Dose', 'g or ml', 'Dose (tablets) ml'])('never assumes a unit when the heading says %j', (heading) => {
    expect(dose('200', heading).value).toEqual({ min: 200, max: 200, unit: null, basis: HA });
  });

  it('keeps large and small conversions exact', () => {
    expect(dose('0.55 L').value?.min).toBe(550);
    expect(dose('1.1 kg', null).value?.min).toBe(1100);
  });
});

describe('parseDose: basis', () => {
  it.each([
    ['500 ml/ha', { per: 'hectare' }],
    ['500 ml per hectare', { per: 'hectare' }],
    ['500 ml / acre', { per: 'acre' }],
    ['500 मिली प्रति एकड़', { per: 'acre' }],
    ['500 మిలీ ప్రతి ఎకరాకు', { per: 'acre' }],
    ['500 ml/100 lit. water.', { per: 'water', litres: 100 }],
    ['500 ml/ 100 L of water', { per: 'water', litres: 100 }],
    ['500 ml per 10 litres', { per: 'water', litres: 10 }],
    ['500 ml/L', { per: 'water', litres: 1 }],
    ['500 मि ली /100 ली. पानी', { per: 'water', litres: 100 }],
    ['500 మిలీ/100 లీ. నీరు.', { per: 'water', litres: 100 }],
    ['500 ml/100 kg seed', { per: 'seed', kg: 100 }],
    ['500 ml/kg seeds', { per: 'seed', kg: 1 }],
    ['500 ml/10 किलो बीज', { per: 'seed', kg: 10 }],
    ['500 मि.ली./हे.', { per: 'hectare' }],
    ['500 मि.ली. प्रति हैक्टेयर', { per: 'hectare' }],
    ['500 मि.ली./10 ली. पानी में', { per: 'water', litres: 10 }],
    ['500 మి.లీ./లీటరు నీటికి', { per: 'water', litres: 1 }],
    ['500 మి.లీ./10 లీ. నీటిలో', { per: 'water', litres: 10 }],
    ['500 మి.లీ. ఎకరాకు', { per: 'acre' }],
    ['500 మి.లీ. హెక్టారుకు', { per: 'hectare' }],
    ['500 ml (per acre)', { per: 'acre' }],
    ['500 ml in 100 lit water', { per: 'water', litres: 100 }],
    ['500 ml / hect.', { per: 'hectare' }],
    ['500 ml/10 కిలో విత్తనాలు', { per: 'seed', kg: 10 }],
  ])('uses the basis in the cell %j and ignores the heading', (text, basis) => {
    expect(dose(text, 'litre', 'Dosage/HA').value).toEqual({ min: 500, max: 500, unit: 'ml', basis });
  });

  it('keeps a cell basis when the unit comes from the heading', () => {
    expect(dose('500/acre').value).toEqual({ min: 500, max: 500, unit: 'ml', basis: { per: 'acre' } });
  });

  it.each([null, '', 'Dosage (litre)', 'Dose (L)', 'L', 'litre', 'Water (L)', 'L of water', 'per bigha', 'per guntha', 'per ha or acre', 'per plant', 'half ha'])('never assumes a basis when the heading says %j', (heading) => {
    expect(dose('200', 'ml', heading).value).toEqual({ min: 200, max: 200, unit: 'ml', basis: null });
  });

  it.each([
    ['0.2% or 200 ml/ 100 lit. water.', 200],
    ['0.2 % or 200 ml/ 100 lit. water.', 200],
    ['0.2 प्रतिशत या 200 मि ली /100 ली. पानी', 200],
    ['0.2% లేదా 200 మిలీ/100 లీ. నీరు.', 200],
    ['0.2 శాతం లేదా 200 మిలీ/100 లీ. నీరు.', 200],
  ])('reads %j as an amount in water, because the percentage agrees', (text, amount) => {
    expect(dose(text).value).toEqual({ min: amount, max: amount, unit: 'ml', basis: { per: 'water', litres: 100 } });
  });

  it.each(['0.2%', '0.3% or 200 ml/100 lit water', '0.1% or 200 ml/100 lit water', '0.2% or 200 ml/ha', '0.2% or 200 ml/100 kg seed', '0.2% or 200-300 ml/100 lit water', '0.2% or 100-200 ml/100 lit water', '0.2% 200 ml/100 lit water', '02% or 200 ml/100 lit water', '0.2% or', '0.2% or 200- ml/100 lit water'])(
    'does not trust %j',
    (text) => {
      expect(dose(text)).toEqual({ value: null, why: 'cannot read' });
    },
  );

  it('needs the unit printed beside the amount, or it could be a fraction', () => {
    expect(dose('0.2% or 200/100 lit water', null).why).toBe('cannot read');
    expect(dose('0.2% or 200/100 lit water', 'ml').why).toBe('cannot read');
  });
});

describe('parseBasis', () => {
  it.each([
    ['HA', 'hectare'], ['ha', 'hectare'], ['per hectare', 'hectare'], ['hectares', 'hectare'], ['Dosage/HA', 'hectare'], ['Dosage / HA', 'hectare'], ['(per ha)', 'hectare'], ['Dose per ha.', 'hectare'], ['1 ha', 'hectare'],
    ['प्रति हेक्टेयर मात्रा', 'hectare'], ['हेक्टर', 'hectare'], 
    ['మోతాదు/ హెక్టారుకు', 'hectare'], ['హెక్టారుకి', 'hectare'], ['హైక్టారుకి', 'hectare'], ['హెక్టారు', 'hectare'], ['హెక్టార్', 'hectare'],
    ['acre', 'acre'], ['per acre', 'acre'], ['acres', 'acre'], ['एकड़', 'acre'], ['एकड', 'acre'], ['ఎకరా', 'acre'], ['ఎకరం', 'acre'], ['ఎకరాకు', 'acre'], ['ఎకరానికి', 'acre'],
    ['2 ha', null], ['2 acre', null], ['10 10 litres', null], ['01 litres', null], ['per  ha', 'hectare'], ['ha acre', null], ['dosage', null], ['', null], [null, null], ['100', null], ['kg', null], ['100 kg', null], ['0 litres', null], ['5०0 litres', null], ['ha*', null], ['100 litres petrol', null],
  ])('reads %j as %s', (text, per) => {
    expect(parseBasis(text)).toEqual(per && { per });
  });

  it('reads litres as a basis only after a number, a slash or the word per', () => {
    expect(parseBasis('per litre')).toEqual({ per: 'water', litres: 1 });
    expect(parseBasis('Dose/L')).toEqual({ per: 'water', litres: 1 });
    expect(parseBasis('प्रति लीटर')).toEqual({ per: 'water', litres: 1 });
    expect(parseBasis('ప్రతి లీటరు')).toEqual({ per: 'water', litres: 1 });
    expect(parseBasis('10 litres')).toEqual({ per: 'water', litres: 10 });
    expect(parseBasis('litre')).toBeNull();
    expect(parseBasis('litre 15')).toBeNull();
    expect(parseBasis('kg seed')).toBeNull();
  });

  it('reads both spellings of the letter in the Hindi word for acre', () => {
    expect(parseBasis('एक\u{095c}')).toEqual({ per: 'acre' });
    expect(parseBasis('एक\u{0921}\u{093c}')).toEqual({ per: 'acre' });
  });
});

describe('parseUnit', () => {
  it('reads a heading, and gives null for anything it does not know', () => {
    expect(parseUnit('(Ltr)')).toEqual({ unit: 'ml', times: 1000 });
    expect(parseUnit(null)).toBeNull();
    expect(parseUnit('constructor')).toBeNull();
    expect(parseUnit('5०')).toBeNull();
  });
});

describe('parseWater', () => {
  const water = (text: string | null, unit: string | null = '(Litre)', basis: string | null = 'HA') => parseWater(text, { unit, basis });

  it.each([
    ['500', 500, 500, HA],
    ['400-750', 400, 750, HA],
    ['500 L', 500, 500, HA],
    ['500 litres water', 500, 500, HA],
    ['200 L/acre', 200, 200, { per: 'acre' }],
    ['५०० लीटर', 500, 500, HA],
    ['500 lit. of water/ha', 500, 500, HA],
    ['1 000 L', 1000, 1000, HA],
  ])('reads %j in litres', (text, min, max, basis) => {
    expect(water(text).value).toEqual({ min, max, basis });
  });

  it.each([
    ['As required', 'no number'], ['', 'blank'], [null, 'blank'], ['-', 'dash only'], ['500-', 'cut range'], ['500 1000', 'lost dash'],
    ['1000-500', 'backwards range'], ['500 ml', 'cannot read'], ['500 kg', 'cannot read'], ['500 L/10 L', 'cannot read'], ['0', 'cannot read'], ['500 petrol', 'cannot read'], ['500 L acre', 'cannot read'], ['500 L/10 L water', 'cannot read'],
  ])('gives null for %j, because: %s', (text, why) => {
    expect(water(text)).toEqual({ value: null, why });
  });

  it.each(['Water (L)', 'L/ha', 'पानी (लीटर)'])('finds litres in the heading %j', (heading) => {
    expect(water('500', heading).value?.min).toBe(500);
  });

  it('needs no heading when the cell says litres', () => {
    expect(water('500 L', null).value).toEqual({ min: 500, max: 500, basis: HA });
  });

  it('never assumes litres or an area', () => {
    expect(water('500', null)).toEqual({ value: null, why: 'unit missing' });
    expect(water('500', 'ml')).toEqual({ value: null, why: 'unit missing' });
    expect(water('500', 'kg')).toEqual({ value: null, why: 'unit missing' });
    expect(water('500', 'L', null).value).toEqual({ min: 500, max: 500, basis: null });
    expect(water('500', 'L', 'per 10 litres').value?.basis).toBeNull();
  });
});

describe('parseTime', () => {
  it.each([
    ['14 days', 14, 14, 'day'], ['1 day', 1, 1, 'day'], ['7-10 days', 7, 10, 'day'], ['0 days', 0, 0, 'day'], ['3 दिन', 3, 3, 'day'], ['3 दिनों', 3, 3, 'day'], ['3 రోజులు', 3, 3, 'day'], ['3 రోజు', 3, 3, 'day'], ['౧౪ రోజులు', 14, 14, 'day'],
    ['24 hours', 24, 24, 'hour'], ['1 hour', 1, 1, 'hour'], ['24 hrs', 24, 24, 'hour'], ['24 hr', 24, 24, 'hour'], ['24 घंटे', 24, 24, 'hour'], ['1 घंटा', 1, 1, 'hour'], ['24 గంటలు', 24, 24, 'hour'], ['1 గంట', 1, 1, 'hour'], ['24 hrs.', 24, 24, 'hour'], ['7 days.', 7, 7, 'day'], ['24 घण्टे', 24, 24, 'hour'], ['1 घण्टा', 1, 1, 'hour'], ['7 दिवस', 7, 7, 'day'], ['7 रोज', 7, 7, 'day'], ['14 రోజుల', 14, 14, 'day'], ['14 days before harvest', 14, 14, 'day'], ['14 Days PHI', 14, 14, 'day'], ['24 గంటల', 24, 24, 'hour'], ['7 దినములు', 7, 7, 'day'],
  ])('reads %j', (text, min, max, unit) => {
    expect(parseTime(text, null).value).toEqual({ min, max, unit });
  });

  it.each([['days', 'day'], ['(days)', 'day'], ['(In Hours)', 'hour'], ['(in days)', 'day'], ['(दिनों में)', 'day'], ['(రోజులు)', 'day'], ['(గంటలలో)', 'hour'], ['(రోజుల్లో)', 'day'], ['Waiting period (days)', 'day'], ['hrs.', 'hour']])('takes the unit from the heading %j', (heading, unit) => {
    expect(parseTime('14', heading).value?.unit).toBe(unit);
  });

  it('prefers the unit in the cell', () => {
    expect(parseTime('24 hours', 'days').value?.unit).toBe('hour');
  });

  it.each([
    ['14', null, 'unit missing'], ['14', 'weeks', 'unit missing'], ['14', 'days hours', 'unit missing'], ['14', 'in', 'unit missing'], ['14', '5०', 'unit missing'], ['14', null, 'unit missing'], ['14 in', 'days', 'cannot read'], ['14 days approx', 'days', 'cannot read'], ['14 weeks', 'days', 'cannot read'], ['7-', 'days', 'cut range'], ['7 10', 'days', 'lost dash'], ['Nil', 'days', 'no number'], [null, 'days', 'blank'], ['14 days/ha', 'days', 'cannot read'], ['014', 'days', 'cannot read'], ['constructor 5', 'days', 'cannot read'],
  ])('gives null for %j under %j, because: %s', (text, heading, why) => {
    expect(parseTime(text, heading)).toEqual({ value: null, why });
  });
});

describe('an area in the heading of the water', () => {
  it.each([
    ['Water (L/acre)', { per: 'acre' }],
    ['ltr./ha.', { per: 'hectare' }],
    ['Litre', { per: 'hectare' }],
    ['L (acre/ha)', null],
  ])('%s', (unit, basis) => {
    expect(parseWater('500', { unit, basis: 'HA' }).value?.basis).toEqual(basis);
  });
  it('a heading that cannot be read names no area', () => {
    expect(parseWater('500 L', { unit: '1२ acre', basis: 'HA' }).value?.basis).toEqual({ per: 'hectare' });
  });
  it('gives way to the area in the cell', () => {
    expect(parseWater('500 L/ha', { unit: 'L/acre', basis: null }).value?.basis).toEqual({ per: 'hectare' });
  });
});
