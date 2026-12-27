import { describe, expect, it } from 'vitest';
import type { Row } from '../src/label.ts';
import { checkTable, notRead, readAmounts, type CheckName, type Table, whyBlocked } from '../src/rows.ts';

// "Testkill 5%" is made up. So are its crops, pests and doses.
const HEADINGS = { ai: 'g', formulation: 'ml', water: 'L', waiting: 'days', reentry: 'hours' };
const row = (change: Partial<Row> = {}): Row => ({
  crop: 'Brinjal',
  pest: 'Borer',
  ai_dose_text: '10-15',
  formulation_dose_text: '200-300',
  water_text: '500',
  area_basis: 'per ha',
  waiting_period_text: '14',
  reentry_period_text: '24',
  ...change,
});
const OKRA = { crop: 'Okra', pest: 'Jassid', ai_dose_text: '20', formulation_dose_text: '400', waiting_period_text: '5' };
const GRAPE = { crop: 'Grape', pest: 'Mildew', ai_dose_text: '30', formulation_dose_text: '600', waiting_period_text: '21' };
const table = (rows: Row[], change: Partial<Table> = {}): Table => ({
  rows,
  headings: HEADINGS,
  ingredients: [{ name: 'Testin', strength_text: '5% w/w' }],
  ...change,
});
const WORDS = {
  crop: (name: string) => ({ Brinjal: 'brinjal', बैंगन: 'brinjal', Okra: 'okra', भिंडी: 'okra', Grape: 'grape', अंगूर: 'grape', Cotton: 'cotton', Chilli: 'chilli' })[name] ?? null,
  pest: (name: string) => ({ Borer: 'borer', छेदक: 'borer', Jassid: 'jassid', Mildew: 'mildew', Thrips: 'thrips', Bollworm: 'bollworm' })[name] ?? null,
};

const check = (rows: Row[], others: Table[] = [], change: Partial<Table> = {}) => checkTable(table(rows, change), others, WORDS);
/** The checks that failed on one row. */
const failed = (rows: Row[], index = 0, others: Table[] = [], change: Partial<Table> = {}): string[] =>
  Object.entries(check(rows, others, change).rows[index]?.checks ?? { missing: { status: 'failed' } })
    .filter(([, { status }]) => status === 'failed')
    .map(([name]) => name);
const get = (rows: Row[], name: CheckName, index = 0, others: Table[] = [], change: Partial<Table> = {}) =>
  check(rows, others, change).rows[index]?.checks[name];

describe('a right row', () => {
  it('is not rejected, and says that nothing was compared with another language', () => {
    const { rows, rowCount } = check([row(), row(OKRA)]);
    expect(rows.map(({ rejected }) => rejected)).toEqual([false, false]);
    expect(rows[0]?.checks).toMatchObject({
      crop: { status: 'passed' }, pest: { status: 'passed' }, 'A.I. dose': { status: 'passed' }, dose: { status: 'passed' }, water: { status: 'passed' },
      'waiting period': { status: 'passed' }, 're-entry period': { status: 'passed' }, 'cut row': { status: 'passed' }, duplicate: { status: 'passed' },
      'same line': { status: 'not checked' }, strength: { status: 'passed' }, languages: { status: 'not checked', reason: 'Not cross-checked: only one language was read.' },
    });
    expect(rowCount.status).toBe('not checked');
  });

  it('is rejected exactly when a check fails', () => {
    expect(check([row({ crop: null })]).rows[0]?.rejected).toBe(true);
    expect(check([]).rows).toEqual([]);
  });
});

describe('wrong rows that the checks reject', () => {
  it('wrong digit or decimal in the dose: 200 read as 2000', () => {
    expect(failed([row({ ai_dose_text: '10', formulation_dose_text: '2000' })])).toEqual(['strength']);
    expect(failed([row({ ai_dose_text: '0.5', formulation_dose_text: '100' })])).toEqual(['strength']);
  });

  it('wrong unit from the heading: ml read as L', () => {
    expect(failed([row()], 0, [], { headings: { ...HEADINGS, formulation: 'L' } })).toEqual(['strength']);
  });

  it('area basis missing, never assumed', () => {
    expect(failed([row({ area_basis: null })])).toEqual(['dose']);
    expect(get([row({ area_basis: null })], 'dose')?.reason).toBe('The area or volume basis is missing.');
  });

  it("the cell's own basis beats the heading", () => {
    const rows = [row({ ai_dose_text: '10 g/100 lit. water', formulation_dose_text: '200 ml/100 lit. water' })];
    expect(failed(rows)).toEqual([]);
    const perHectare = table([row({ ai_dose_text: '10', formulation_dose_text: '200' })]);
    expect(failed(rows, 0, [perHectare])).toEqual(['languages']);
  });

  it('column shift: water in the dose field, waiting period in the water field', () => {
    expect(failed([row({ formulation_dose_text: '500', water_text: '14', waiting_period_text: null })])).toEqual(['waiting period', 'strength']);
  });

  it('A.I. and formulation doses swapped', () => {
    expect(failed([row({ ai_dose_text: '200-300', formulation_dose_text: '10-15' })])).toEqual(['strength']);
  });

  it.each(['7-', '7 10', '10-7', '7 weeks'])('waiting period damaged: %j', (text) => {
    expect(failed([row({ waiting_period_text: text })])).toEqual(['waiting period']);
  });

  it('re-entry hours read as the waiting period', () => {
    expect(failed([row({ waiting_period_text: '24 hours' })])).toEqual(['waiting period']);
    expect(failed([row()], 0, [], { headings: { ...HEADINGS, waiting: 'hours' } })).toEqual(['waiting period']);
  });

  it('dose from the row above or below: the boxes are not on one line', () => {
    const boxes = [{ ai_dose_text: { top: 10, bottom: 20 }, formulation_dose_text: { top: 30, bottom: 40 }, water_text: { top: 10, bottom: 20 } }];
    expect(failed([row()], 0, [], { boxes })).toEqual(['same line']);
    expect(failed([row()], 0, [], { boxes: [{ water_text: { top: 20, bottom: 30 }, waiting_period_text: { top: 10, bottom: 20 } }] })).toEqual(['same line']);
    expect(failed([row()], 0, [], { boxes: [{ water_text: { top: 10, bottom: 21 }, waiting_period_text: { top: 20, bottom: 31 } }] })).toEqual(['same line']);
    expect(failed([row()], 0, [], { boxes: [{ water_text: { top: 10, bottom: 20 }, reentry_period_text: { top: 30, bottom: 40 } }] })).toEqual(['same line']);
    expect(failed([row()], 0, [], { boxes: [{ water_text: { top: 10, bottom: 10 }, dose: 1, ai_dose_text: { top: 10, bottom: 10 } } as object] })).toEqual(['same line']);
    expect(failed([row()], 0, [], { boxes: [{ water_text: { top: 0, bottom: 100 }, ai_dose_text: { top: 0, bottom: 20 }, formulation_dose_text: { top: 80, bottom: 100 } }] })).toEqual(['same line']);
    expect(get([row()], 'same line', 0, [], { boxes })?.reason).toBe('The values are not on one line.');
  });

  it.each(['200', '300'])('range shortened on one side only, with no dash left: %j', (text) => {
    expect(failed([row({ formulation_dose_text: text })])).toEqual(['strength']);
  });

  it.each(['200- g', '200 to', '200\u{2212}', '200\u{2014}', '200\u{2013}', '-300'])('cut range: %j', (text) => {
    expect(failed([row({ formulation_dose_text: text })])).toEqual(['dose']);
    expect(failed([row({ ai_dose_text: text })])).toEqual(['A.I. dose']);
    expect(failed([row({ water_text: text })])).toEqual(['water']);
  });

  it.each(['500 1000 L', '500/1000', '500\n1000', '५०० १०००'])('lost dash: %j', (text) => {
    expect(failed([row({ water_text: text })])).toEqual(['water']);
    expect(failed([row({ formulation_dose_text: text })])).toEqual(['dose']);
  });

  it('numbers joined: 200-300 read as 200300', () => {
    expect(failed([row({ formulation_dose_text: '200300' })])).toEqual(['strength']);
    expect(failed([row({ ai_dose_text: '1015', formulation_dose_text: '200-300' })])).toEqual(['strength']);
  });

  it.each([null, '', ' '])('blank dose, water, waiting period, crop or pest: %j', (blank) => {
    expect(failed([row({ formulation_dose_text: blank })])).toEqual(['dose']);
    expect(failed([row({ water_text: blank })])).toEqual(['water']);
    expect(failed([row({ waiting_period_text: blank })])).toEqual(['waiting period']);
    expect(failed([row({ crop: blank })])).toEqual(['crop']);
    expect(failed([row({ pest: blank })])).toEqual(['pest']);
  });

  it('blank dose unit', () => {
    expect(failed([row()], 0, [], { headings: { ...HEADINGS, formulation: null } })).toEqual(['dose']);
    expect(get([row()], 'dose', 0, [], { headings: { ...HEADINGS, formulation: null } })?.reason).toBe('The unit is missing.');
  });

  it('a dose that is only a dash or only words', () => {
    expect(failed([row({ formulation_dose_text: '-' })])).toEqual(['dose']);
    expect(failed([row({ formulation_dose_text: 'As required' })])).toEqual(['dose']);
  });

  it('printed row missing from the result', () => {
    const other = table([row(), row(OKRA), row(GRAPE)]);
    const result = check([row(), row(GRAPE)], [other]);
    expect(result.rowCount).toEqual({ status: 'failed', reason: 'The languages have different numbers of rows. One may be missing, split or merged.' });
    expect(result.rows.map(({ rejected }) => rejected)).toEqual([false, false]);
  });

  it('two printed rows merged into one', () => {
    const other = table([row({ pest: 'Borer' }), row({ pest: 'Thrips' }), row(OKRA)]);
    expect(check([row({ pest: 'Borer, Thrips' }), row(OKRA)], [other]).rowCount.status).toBe('failed');
  });

  it('row split in two: the second half has no crop, or repeats the crop', () => {
    const first = row({ ai_dose_text: '10-', formulation_dose_text: '200-' });
    const rest = { ai_dose_text: '15', formulation_dose_text: '300', pest: 'Thrips' };
    expect(failed([first, row(rest)], 1)).toEqual(['cut row']);
    expect(failed([first, row({ ...rest, crop: null })], 1)).toEqual(['crop', 'cut row']);
    expect(failed([first, row({ ...rest, crop: ' brinjal ' })], 1)).toEqual(['cut row']);
  });

  it.each(['ai_dose_text', 'formulation_dose_text', 'water_text', 'waiting_period_text'] as const)('notices a cut in %s when it looks at the next row', (field) => {
    expect(failed([row({ [field]: '7-' }), row({ pest: 'Thrips' })], 1)).toEqual(['cut row']);
  });

  it('a third piece of a cut row', () => {
    const rows = [row({ formulation_dose_text: '200-' }), row({ pest: 'Thrips' }), row({ pest: 'Bollworm' })];
    expect(failed(rows, 2)).toEqual(['cut row']);
  });

  it('row duplicated', () => {
    expect(failed([row(), row({ formulation_dose_text: '210-310' })], 1)).toEqual(['duplicate']);
    expect(failed([row(), row({ crop: 'BRINJAL ' })], 0)).toEqual(['duplicate']);
  });

  it('row invented', () => {
    const other = table([row(), row(OKRA)]);
    expect(failed([row(), row(OKRA), row(GRAPE)], 2, [other])).toEqual(['languages']);
  });

  it('wrong crop or pest that is not blank, when another language was read', () => {
    const other = table([row({ crop: 'बैंगन', pest: 'छेदक' })]);
    expect(failed([row({ crop: 'Chilli' })], 0, [other])).toEqual(['languages']);
    expect(failed([row({ pest: 'Mildew' })], 0, [other])).toEqual(['languages']);
  });

  it('native digit misread: ४ read as 5', () => {
    const other = table([row({ water_text: '४००' })]);
    expect(failed([row({ water_text: '५००' })], 0, [other])).toEqual(['languages']);
    expect(failed([row({ ai_dose_text: '२०', formulation_dose_text: '५००' })])).toEqual(['strength']);
  });

  it.each(['200-300*', '200-300 (nursery only)', '200-300 \u{2020}'])('condition or footnote beside the dose: %j', (text) => {
    expect(failed([row({ formulation_dose_text: text })])).toEqual(['dose']);
  });

  it('wrong water volume or water basis, when another language was read', () => {
    const other = table([row()]);
    expect(failed([row({ water_text: '50' })], 0, [other])).toEqual(['languages']);
    expect(failed([row({ water_text: '500 L/acre' })], 0, [other])).toEqual(['languages']);
    expect(failed([row({ water_text: '500 ml' })])).toEqual(['water']);
  });

  it('row from another product in the photo', () => {
    expect(failed([row({ ai_dose_text: '50', formulation_dose_text: '250' })])).toEqual(['strength']);
  });

  it('all languages lose the same dash, so the cross-check has nothing to say', () => {
    const lost = row({ formulation_dose_text: '200 300' });
    expect(failed([lost], 0, [table([lost])])).toEqual(['dose']);
    expect(get([lost], 'languages', 0, [table([lost])])?.status).toBe('not checked');
  });

  it('tells the reviewer to check the strength when most rows miss by the same factor', () => {
    const rows = [row({ ai_dose_text: '20-30' }), row({ ...OKRA, ai_dose_text: '40' }), row(GRAPE)];
    expect(get(rows, 'strength', 0)).toEqual({ status: 'failed', reason: 'Most rows miss by the same factor. Check the strength.' });
    expect(get(rows, 'strength', 2)?.status).toBe('passed');
    expect(get([...rows, row({ ai_dose_text: '10-', pest: 'Thrips' })], 'strength', 0)?.reason).toBe('Most rows miss by the same factor. Check the strength.');
  });

  it('does not blame the strength when rows miss by different factors, or only one row fails', () => {
    const plain = 'The two doses do not fit the printed strength.';
    expect(get([row({ ai_dose_text: '20-30' }), row({ ...OKRA, ai_dose_text: '80' })], 'strength')?.reason).toBe(plain);
    expect(get([row({ ai_dose_text: '20-30' })], 'strength')?.reason).toBe(plain);
    expect(get([row({ ai_dose_text: '20-30' }), row({ ...OKRA, ai_dose_text: '40' }), row(GRAPE), row({ ...GRAPE, pest: 'Thrips' })], 'strength')?.reason).toBe(plain);
  });
});

describe('false agreement from wrong pairing', () => {
  it('fails when rows paired by position are for different crops', () => {
    const other = table([row({ crop: 'भिंडी', pest: 'Jassid' }), row({ ...OKRA, crop: 'बैंगन', pest: 'छेदक' })]);
    expect(failed([row(), row(OKRA)], 0, [other])).toEqual(['languages']);
    expect(failed([row(), row(OKRA)], 1, [other])).toEqual(['languages']);
  });

  it('finds the same row in another place when the crop, pest and every value agree', () => {
    const other = table([row(OKRA), row(GRAPE), row({ crop: 'Cotton' })]);
    const { rows, rowCount } = check([row(), row(OKRA), row(GRAPE)], [other]);
    expect(rows.map(({ checks }) => checks.languages.status)).toEqual(['failed', 'passed', 'passed']);
    expect(rowCount.status).toBe('passed');
  });

  it('does not accept another place when the names or values are not certain', () => {
    expect(failed([row(), row(OKRA)], 0, [table([row(OKRA), row({ pest: 'नाम' })])])).toEqual(['languages']);
    expect(failed([row(), row(OKRA)], 0, [table([row(OKRA), row({ water_text: '500-' })])])).toEqual(['languages']);
  });

  it('is not checked when two rows could both be the partner', () => {
    const same = { ai_dose_text: '10-15', formulation_dose_text: '200-300', waiting_period_text: '14' };
    const mine = [row({ crop: 'Unlisted one' }), row({ ...same, crop: 'Unlisted two', pest: 'Thrips' }), row(OKRA)];
    const other = table([row({ crop: 'दूसरा', pest: 'नाम' }), row(OKRA)]);
    expect(get(mine, 'languages', 0, [other])).toEqual({ status: 'not checked', reason: 'More than one row in the other language could match.' });
    expect(get(mine, 'languages', 1, [other])?.status).toBe('not checked');
    expect(get(mine, 'languages', 2, [other])?.status).toBe('passed');
    const reverse = checkTable(other, [table(mine)], WORDS);
    expect(reverse.rows[0]?.checks.languages.status).toBe('not checked');
  });
});

describe('several languages', () => {
  const hindi = table([row({ crop: 'बैंगन', pest: 'छेदक', ai_dose_text: '१०-१५', formulation_dose_text: '२००-३०० मि.ली.' })], { headings: { ...HEADINGS, water: 'लीटर', waiting: 'दिन' } });

  it('passes when they agree', () => {
    expect(get([row()], 'languages', 0, [hindi])).toEqual({ status: 'passed', reason: 'The languages agree. This is not proof.' });
    expect(check([row()], [hindi]).rowCount.status).toBe('passed');
    expect(check([row()], [hindi, table([])]).rowCount.status).toBe('failed');
  });

  it('is not checked when the numbers agree but the names cannot be compared', () => {
    const names = table([row({ crop: 'दूसरा', pest: 'छेदक' })]);
    expect(get([row()], 'languages', 0, [names])).toEqual({ status: 'not checked', reason: 'The numbers agree, but the crop or pest names could not be compared.' });
    expect(get([row()], 'languages', 0, [table([row({ pest: 'नाम' })])])?.status).toBe('not checked');
  });

  it('fails when any one of them disagrees', () => {
    const wrong = table([row({ water_text: '900' })]);
    expect(get([row()], 'languages', 0, [hindi, wrong])?.status).toBe('failed');
    expect(get([row()], 'languages', 0, [wrong, hindi])?.status).toBe('failed');
  });

  it('is not checked when one agrees and another could not be read', () => {
    const cut = table([row({ water_text: '500-' })]);
    expect(get([row()], 'languages', 0, [hindi, cut])).toEqual({ status: 'not checked', reason: 'A value could not be read in one of the languages.' });
    expect(get([row()], 'languages', 0, [cut, hindi])?.status).toBe('not checked');
  });

  it.each(['ai_dose_text', 'formulation_dose_text', 'water_text', 'waiting_period_text', 'reentry_period_text'] as const)('compares %s', (field) => {
    expect(get([row({ [field]: '7' })], 'languages', 0, [hindi])?.status).toBe('failed');
  });

  it('fails when one language prints a value and the other is blank or only words', () => {
    expect(get([row({ water_text: 'As required' })], 'languages', 0, [hindi])?.status).toBe('failed');
    expect(get([row({ waiting_period_text: null })], 'languages', 0, [hindi])?.status).toBe('failed');
  });

  it('is not checked when one is blank and the other has a dash or words', () => {
    expect(get([row({ waiting_period_text: 'Nil' })], 'languages', 0, [table([row({ waiting_period_text: null })])])?.status).toBe('not checked');
    expect(get([row({ ai_dose_text: '-' })], 'languages', 0, [table([row({ ai_dose_text: null })])])?.status).toBe('not checked');
    expect(get([row({ reentry_period_text: null })], 'languages', 0, [table([row({ reentry_period_text: null })])])?.status).toBe('passed');
  });

  it('is not checked when the numbers agree but a unit or basis is missing', () => {
    const noUnit = { headings: { ...HEADINGS, formulation: null } };
    expect(get([row()], 'languages', 0, [hindi], noUnit)?.status).toBe('not checked');
    expect(get([row({ area_basis: null })], 'languages', 0, [hindi])?.status).toBe('not checked');
    expect(get([row()], 'languages', 0, [table([row()], { headings: { ...HEADINGS, waiting: null } })])?.status).toBe('not checked');
    expect(get([row()], 'languages', 0, [table([row()], { headings: { ...HEADINGS, water: null } })])?.status).toBe('not checked');
  });

  it('still fails when the numbers differ and a unit is missing', () => {
    const noUnit = { headings: { ...HEADINGS, formulation: null, water: null, waiting: null } };
    expect(get([row({ formulation_dose_text: '200-310' })], 'languages', 0, [hindi], noUnit)?.status).toBe('failed');
    expect(get([row({ water_text: '900' })], 'languages', 0, [hindi], noUnit)?.status).toBe('failed');
    expect(get([row({ waiting_period_text: '41' })], 'languages', 0, [hindi], noUnit)?.status).toBe('failed');
  });

  it('compares both ends of a range', () => {
    expect(get([row({ water_text: '400-500' })], 'languages', 0, [hindi])?.status).toBe('failed');
    expect(get([row({ water_text: '500-600' })], 'languages', 0, [hindi])?.status).toBe('failed');
  });

  it('compares both doses in several parts', () => {
    const mix = { ingredients: [{ name: 'Testin', strength_text: '45%' }, { name: 'Provin', strength_text: '2.5%' }] };
    const parts = row({ ai_dose_text: '90 + 5', formulation_dose_text: '200' });
    expect(failed([parts], 0, [table([parts], mix)], mix)).toEqual([]);
    expect(failed([parts], 0, [table([row({ ai_dose_text: '90 + 6', formulation_dose_text: '200' })], mix)], mix)).toEqual(['languages']);
    expect(failed([row({ ai_dose_text: '90', formulation_dose_text: '200' })], 0, [table([parts], mix)], mix)).toEqual(['languages']);
    expect(failed([parts], 0, [table([row({ ai_dose_text: '90', formulation_dose_text: '200' })], mix)], mix)).toEqual(['languages']);
  });
});

describe('right rows that must not be rejected without a clear reason', () => {
  it('"-" printed to mean none', () => {
    const rows = [row({ water_text: '-', waiting_period_text: '-', ai_dose_text: '-', reentry_period_text: '-' })];
    expect(failed(rows)).toEqual([]);
    expect(get(rows, 'water')).toEqual({ status: 'not checked', reason: 'Only a dash is printed. It may mean none.' });
  });

  it('words instead of a number, such as "As required"', () => {
    expect(get([row({ water_text: 'As required' })], 'water')).toEqual({ status: 'not checked', reason: 'No number is printed.' });
    expect(failed([row({ water_text: 'As required', waiting_period_text: 'Nil' })])).toEqual([]);
  });

  it('blank A.I. dose or re-entry period', () => {
    expect(failed([row({ ai_dose_text: null, reentry_period_text: null })])).toEqual([]);
    expect(get([row({ ai_dose_text: null })], 'A.I. dose')).toEqual({ status: 'not checked', reason: 'It is blank.' });
  });

  it('water or waiting period with no unit in the cell or the heading', () => {
    const headings = { ...HEADINGS, water: null, waiting: null, reentry: null };
    expect(failed([row()], 0, [], { headings })).toEqual([]);
    expect(get([row()], 'water', 0, [], { headings })).toEqual({ status: 'not checked', reason: 'The unit is missing.' });
  });

  it('"1 000" printed with a space', () => {
    expect(failed([row({ water_text: '1 000' })])).toEqual([]);
  });

  it('crop printed once for several pests: rejected, and the reason says why', () => {
    expect(get([row(), row({ crop: null, pest: 'Thrips' })], 'crop', 1)).toEqual({ status: 'failed', reason: 'No crop was read on this row.' });
  });

  it('crop carried down from another line: shown as not checked', () => {
    const boxes = [{ crop: { top: 10, bottom: 20 }, formulation_dose_text: { top: 30, bottom: 40 } }];
    expect(get([row()], 'crop', 0, [], { boxes })).toEqual({ status: 'not checked', reason: 'The crop was read from another line.' });
    expect(get([row()], 'crop', 0, [], { boxes: [{ crop: { top: 30, bottom: 50 }, formulation_dose_text: { top: 30, bottom: 40 } }] })?.status).toBe('passed');
    expect(get([row()], 'crop', 0, [], { boxes: [{ crop: { top: 30, bottom: 50 } }] })?.status).toBe('passed');
  });

  it('pest read from another line: shown as not checked', () => {
    expect(get([row()], 'pest', 0, [], { boxes: [{ pest: { top: 100, bottom: 110 }, ai_dose_text: { top: 10, bottom: 20 } }] })).toEqual({ status: 'not checked', reason: 'The pest was read from another line.' });
  });

  it('A.I. dose in millilitres, or re-entry in days: shown as not checked', () => {
    expect(get([row({ ai_dose_text: '10-15 ml' })], 'A.I. dose', 0, [], { headings: { ...HEADINGS, ai: null } })).toEqual({ status: 'not checked', reason: 'It is a volume. It may be the product dose.' });
    expect(get([row({ reentry_period_text: '14 days' })], 're-entry period')).toEqual({ status: 'not checked', reason: 'It is in days. It may be the waiting period.' });
  });

  it('says when names could not be compared, instead of passing', () => {
    const rows = [row({ crop: 'Xa' }), row({ crop: 'Xb' })];
    expect(get(rows, 'duplicate')).toEqual({ status: 'not checked', reason: 'Some crop or pest names could not be compared.' });
    expect(get([...rows, row(OKRA)], 'duplicate')?.status).toBe('not checked');
    const cut = [row({ formulation_dose_text: '200-' }), row({ crop: 'Brinjl', pest: 'Thrips' }), row({ pest: 'Mildew' })];
    expect(get(cut, 'cut row', 1)).toEqual({ status: 'not checked', reason: 'The row above was cut off, and the crops could not be compared.' });
    expect(get(cut, 'cut row', 2)?.status).toBe('failed');
  });

  it('another language that could not be read at all does not reject the row', () => {
    const result = check([row()], [table([])]);
    expect(result.rows[0]).toMatchObject({ rejected: false, checks: { languages: { status: 'not checked', reason: 'No row was read in the other language.' } } });
    expect(result.rowCount.status).toBe('failed');
  });

  it('usual label wording beside a value', () => {
    expect(failed([row({ ai_dose_text: '10-15 g a.i.', waiting_period_text: '14 days before harvest' })])).toEqual([]);
  });

  it('crop or pest not on the reviewed word list: shown as not checked', () => {
    expect(get([row({ crop: 'Unlisted' })], 'crop')).toEqual({ status: 'not checked', reason: 'It is not on the reviewed word list.' });
    expect(get([row({ pest: 'Unlisted' })], 'pest')?.status).toBe('not checked');
  });

  it('a complete second row for the same crop after a cut row: rejected, and the reason says why', () => {
    const rows = [row({ formulation_dose_text: '200-' }), row({ pest: 'Thrips' })];
    expect(get(rows, 'cut row', 1)).toEqual({ status: 'failed', reason: 'The row above was cut off. This may be the rest of it.' });
  });

  it('follows a cut row until the crop changes', () => {
    const cut = { formulation_dose_text: '200-' };
    const statuses = (rows: Row[]) => rows.map((_, index) => get(rows, 'cut row', index)?.status);
    expect(statuses([row({ ...cut, crop: null }), row(), row(OKRA)])).toEqual(['passed', 'failed', 'passed']);
    expect(statuses([row(cut), row({ crop: ' ' }), row(OKRA)])).toEqual(['passed', 'failed', 'passed']);
    expect(statuses([row(cut), row({ crop: ' ' }), row({ pest: 'Thrips' })])).toEqual(['passed', 'failed', 'failed']);
  });

  it('another crop after a cut row, and the same crop after a whole row', () => {
    expect(failed([row({ formulation_dose_text: '200-' }), row(OKRA)], 1)).toEqual([]);
    expect(failed([row(), row({ pest: 'Thrips' })], 1)).toEqual([]);
    expect(failed([row({ formulation_dose_text: '200-' }), row(OKRA), row({ pest: 'Thrips' })], 2)).toEqual([]);
  });

  it('the same value written differently', () => {
    const plain = [row({ ai_dose_text: '50', formulation_dose_text: '1 L', water_text: '500' })];
    const other = table([row({ ai_dose_text: '५० ग्राम', formulation_dose_text: '1000 ml', water_text: '५००' })]);
    expect(failed(plain, 0, [other])).toEqual([]);
    expect(get(plain, 'languages', 0, [other])?.status).toBe('passed');
    expect(get([row()], 'languages', 0, [table([row({ ai_dose_text: '10 to 15', waiting_period_text: '14 days' })])])?.status).toBe('passed');
    expect(get([row({ water_text: 'As required' })], 'languages', 0, [table([row({ water_text: 'आवश्यकतानुसार' })])])?.status).toBe('passed');
  });

  it('languages that print different values: rejected, and the reason says why', () => {
    const other = table([row({ waiting_period_text: '3' })]);
    expect(get([row({ waiting_period_text: '5' })], 'languages', 0, [other])).toEqual({ status: 'failed', reason: 'The languages do not agree. The print itself may differ.' });
  });

  it('one missing row in one language does not reject every row after it', () => {
    const other = table([row(OKRA), row(GRAPE)]);
    const result = check([row(), row(OKRA), row(GRAPE)], [other]);
    expect(result.rows.map(({ checks }) => checks.languages.status)).toEqual(['failed', 'passed', 'passed']);
    expect(result.rows[0]?.checks.languages.reason).toBe('No row in the other language matches.');
  });

  it('a single box, or boxes that overlap on one line', () => {
    expect(get([row()], 'same line', 0, [], { boxes: [{ water_text: { top: 10, bottom: 20 } }] })?.status).toBe('not checked');
    expect(get([row()], 'same line', 0, [], { boxes: [{ water_text: { top: 10, bottom: 20 }, ai_dose_text: { top: 15, bottom: 40 } }] })?.status).toBe('passed');
    expect(get([row()], 'same line', 0, [], { boxes: [{ water_text: { top: 10, bottom: 20 }, pest: { top: 50, bottom: 60 } }] })?.status).toBe('not checked');
  });
});

describe('wrong rows that no check can see', () => {
  it.each([
    ['200-300 read as 210-310', { formulation_dose_text: '210-310' }],
    ['both ranges cut to the same end', { ai_dose_text: '10', formulation_dose_text: '200' }],
    ['waiting period 14 read as 4', { waiting_period_text: '4' }],
    ['water 500 read as 50', { water_text: '50' }],
    ['per acre read as per hectare', { area_basis: 'per acre' }],
    ['a valid but wrong crop', { crop: 'Cotton' }],
    ['part of the pests missing', { pest: 'Thrips' }],
  ])('%s: not rejected, and never called proven', (_name, change) => {
    const [result] = check([row(change)]).rows;
    expect(result?.rejected).toBe(false);
    expect(result?.checks.languages.status).toBe('not checked');
  });
});

it('survives very long text and too few boxes', () => {
  const long = '1+'.repeat(20000) + '1 g';
  const bad = row({ crop: long, pest: long, ai_dose_text: long, formulation_dose_text: long, water_text: long, waiting_period_text: long, reentry_period_text: long, area_basis: long });
  const { rows } = check([bad, bad, row()], [table([bad])], { boxes: [{}] });
  expect(rows.map(({ rejected }) => rejected)).toEqual([true, true, false]);
});

it('no reason ever contains a number, because blind entry must not see one', () => {
  const texts = ['7', '7-', '7 10', '10-7', '-', '', null, 'As required', '7*', '24 hours'];
  const reasons = texts.flatMap((text) => {
    const bad = row({ ai_dose_text: text, formulation_dose_text: text, water_text: text, waiting_period_text: text, reentry_period_text: text });
    const { rows, rowCount } = check([bad, row()], [table([row()])]);
    return [rowCount.reason, ...rows.flatMap(({ checks }) => Object.values(checks).map(({ reason }) => reason))];
  });
  expect(reasons.length).toBeGreaterThan(100);
  expect(reasons.filter((reason) => /\d/.test(reason) || reason === '')).toEqual([]);
});

// "Testazim 50%" is made up. The kinds of row come from a printed leaflet that says "per hectare" over all of them.
describe('a printed area that cannot be right', () => {
  const HALF = { ingredients: [{ name: 'Testazim', strength_text: '50% WP' }], headings: { ...HEADINGS, formulation: 'gm', ai: 'gm' } };
  const NORMAL = { ai_dose_text: '150', formulation_dose_text: '300', water_text: '600' };
  const result = (change: Partial<Row>) => check([row({ ...NORMAL, ...change })], [], HALF).rows[0];
  const blocked = (change: Partial<Row> = {}) => result(change)?.blocked;

  it.each([
    ['rose', { ai_dose_text: '0.5', formulation_dose_text: '1', water_text: '2' }],
    ['tapioca', { ai_dose_text: '0.5', formulation_dose_text: '1', water_text: '1' }],
    ['a seed treatment with no water', { ai_dose_text: '1.25', formulation_dose_text: '2.5', water_text: '0' }],
  ])('blocks too little water for a field, though the strength fits: %s', (_, change) => {
    expect(result(change)).toMatchObject({ rejected: true, blocked: 'The water is too little for spraying a field. The printed area may be wrong.', checks: { strength: { status: 'passed' } } });
  });

  it.each([
    '10ltr/tree', '10 ली./पेड़', '10 ली/ पेड', '2 lit/vine (spraying)', '2 ली/ लतिका', '2 L per plant', '2 ली प्रति पौधा', '1 lit./10kg seed', '1 ली./ 10 किलो बीज',
    'చెట్టుకు 10 లీటర్లు', '2 లీ/మొక్క', '2 లీ/తీగ', '1 లీ/10 కిలో విత్తనాలు',
  ])('blocks water that is for a tree, vine, plant or seed: %s', (water_text) => {
    expect(blocked({ water_text })).toBe('The dose is per area, but another value on this row is not. The printed area may be wrong.');
  });

  it('blocks a dose cell that names a tree, vine, plant or seed under a heading per area', () => {
    expect(blocked({ formulation_dose_text: '2.5 g/ vine or 0.125%' })).toMatch(/^The dose is per area/);
    expect(blocked({ ai_dose_text: '1.8 g a.i./vine' })).toMatch(/^The dose is per area/);
  });

  it('uses the area a person typed when the reading has none', () => {
    const typed = { basis: { per: 'hectare' }, water: null } as const;
    const noArea = (water_text: string) => row({ ...NORMAL, area_basis: null, water_text });
    expect(whyBlocked(noArea('2'), HEADINGS, null)).toBeNull();
    expect(whyBlocked(noArea('2'), HEADINGS, typed)).toMatch(/^The water is too little/);
    expect(whyBlocked(noArea('600'), HEADINGS, typed)).toBeNull();
  });

  it('does not judge a cell that is too long to read', () => {
    expect(blocked({ water_text: `2 L/tree ${'x'.repeat(5000)}` })).toBeNull();
  });

  it('leaves a normal row alone', () => {
    expect(result({})).toMatchObject({ rejected: false, blocked: null });
    expect(blocked({ water_text: '250-500' })).toBeNull();
    expect(blocked({ water_text: '-' })).toBeNull();
    expect(blocked({ water_text: 'As per the size of the tree' })).toBeNull();
    expect(blocked({ water_text: null })).toBeNull();
  });

  it('draws the line at 50 litres per hectare, and counts acres', () => {
    expect(blocked({ water_text: '49' })).not.toBeNull();
    expect(blocked({ water_text: '49-500' })).not.toBeNull();
    expect(blocked({ water_text: '50' })).toBeNull();
    expect(blocked({ water_text: '20', area_basis: 'per acre' })).not.toBeNull();
    expect(blocked({ water_text: '21', area_basis: 'per acre' })).toBeNull();
    expect(blocked({ water_text: '20 L/acre' })).not.toBeNull();
    expect(blocked({ water_text: '21 L/acre' })).toBeNull();
  });

  it('says nothing about a dose that names its own basis', () => {
    expect(blocked({ ai_dose_text: '1gm/kg seed', formulation_dose_text: '2gm/kg seed', water_text: '1 lit./10kg seed' })).toBeNull();
    expect(blocked({ ai_dose_text: '10 g/100 lit water', formulation_dose_text: '20 g/100 lit water', water_text: '10 ltr/tree' })).toBeNull();
    expect(blocked({ area_basis: null, water_text: '10ltr/tree' })).toBeNull();
  });

  it('never puts a value in the reason', () => {
    for (const water_text of ['2', '10ltr/tree', '0', '1 lit./10kg seed']) expect(blocked({ water_text })).not.toMatch(/\d|tree|seed|litre/i);
  });
});

// Behaviour that must stay as it is.
describe('printed forms that are refused', () => {
  const WEEKS = { headings: { ...HEADINGS, waiting: 'Weeks' } };

  it.each(['Not less than 7 weeks', 'कम से कम 7 सप्ताह', '7 weeks', '7'])('a waiting period in weeks is never read as days: %s', (waiting_period_text) => {
    expect(get([row({ waiting_period_text })], 'waiting period', 0, [], WEEKS)?.status).not.toBe('passed');
    expect(readAmounts(row({ waiting_period_text }), WEEKS.headings).waiting.value?.unit ?? null).toBeNull();
  });

  it.each(['2500 or 0.5%', '2500 या 0.5%', '2500\nor\n0.5%'])('an amount or a percentage: %j', (formulation_dose_text) => {
    expect(get([row({ formulation_dose_text })], 'dose')?.status).toBe('failed');
    expect(check([row({ formulation_dose_text })]).rows[0]?.rejected).toBe(true);
  });

  it('two ingredients with one A.I. dose is not checked', () => {
    const ingredients = [{ name: 'Testanil', strength_text: '8%' }, { name: 'Testozeb', strength_text: '64% WP' }];
    const one = row({ ai_dose_text: '1080', formulation_dose_text: '1500' });
    expect(get([one], 'strength', 0, [], { ingredients, headings: { ...HEADINGS, formulation: 'g' } })).toEqual({ status: 'not checked', reason: 'It is unclear which ingredient the A.I. dose is for.' });
  });
});

describe('a blank water or waiting period costs one field, not the row', () => {
  const result = (change: Partial<Row>, others: Table[] = [], more: Partial<Table> = {}) => check([row(change)], others, more).rows[0];

  it.each([null, '', ' '])('is marked as not read, and the check still says that it is blank: %j', (blank) => {
    expect(result({ water_text: blank })).toMatchObject({ rejected: false, blocked: null, checks: { water: { status: 'failed', reason: 'It is blank.' } } });
    expect(result({ waiting_period_text: blank })).toMatchObject({ rejected: false, checks: { 'waiting period': { status: 'failed', reason: 'It is blank.' } } });
    expect(result({ water_text: blank, waiting_period_text: blank })?.rejected).toBe(false);
    expect(notRead(row({ water_text: blank }))).toEqual(['water']);
    expect(notRead(row({ water_text: blank, waiting_period_text: blank }))).toEqual(['water', 'waiting']);
  });

  it('is not the same as a dash or words', () => {
    expect(notRead(row())).toEqual([]);
    expect(notRead(row({ water_text: '-', waiting_period_text: 'Nil' }))).toEqual([]);
  });

  const BLANK = { water_text: null, waiting_period_text: null };
  it.each([
    ['blank dose', { formulation_dose_text: null }],
    ['dose cut off', { formulation_dose_text: '200-' }],
    ['strength', { formulation_dose_text: '2000' }],
    ['crop', { crop: null }],
    ['pest', { pest: null }],
    ['water that is damaged', { water_text: '500-' }],
    ['waiting period in hours', { waiting_period_text: '24 hours' }],
    ['blocked', { ai_dose_text: '10-15 g/tree' }],
  ])('the row is still rejected when something else is wrong: %s', (_, change) => {
    expect(result({ ...BLANK, ...change })?.rejected).toBe(true);
  });

  it('the row is still rejected for a missing dose unit, a cut row, a duplicate, another line or another language', () => {
    expect(result(BLANK, [], { headings: { ...HEADINGS, formulation: null } })?.rejected).toBe(true);
    expect(check([row({ formulation_dose_text: '200-' }), row({ ...OKRA, ...BLANK, crop: 'Brinjal' })]).rows[1]?.rejected).toBe(true);
    expect(check([row(BLANK), row(BLANK)]).rows.map(({ rejected }) => rejected)).toEqual([true, true]);
    const boxes = [{ ai_dose_text: { top: 0, bottom: 10 }, formulation_dose_text: { top: 20, bottom: 30 } }];
    expect(result(BLANK, [], { boxes })?.rejected).toBe(true);
    expect(result(BLANK, [table([row()])])?.rejected).toBe(true);
  });
});

it('water with its own area is too little by that area, also beside a dose per litre', () => {
  const row = { crop: 'Brinjal', pest: 'Borer', ai_dose_text: null, formulation_dose_text: '5 g', water_text: '10', area_basis: 'per 10 litres', waiting_period_text: '14', reentry_period_text: null };
  const typed = (min: number, per: 'hectare' | 'acre') => whyBlocked(row, HEADINGS, { basis: { per: 'water', litres: 10 }, water: { min, max: min, basis: { per } } });
  expect(typed(10, 'hectare')).toMatch(/^The water is too little/);
  expect(typed(500, 'hectare')).toBeNull();
  expect(typed(25, 'acre')).toBeNull();
});
