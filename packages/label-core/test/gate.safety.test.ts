import { describe, expect, it } from 'vitest';
import { BlindRow, type Typing } from '../src/blind.ts';
import { checkTyped, Label, recheckStrength, Speakable, type Answer, type CheckedReading, type Confirmation, type RowConfirmation } from '../src/gate.ts';
import { parseReading, type Reading } from '../src/label.ts';
import { checkTable } from '../src/rows.ts';
import { Speech } from '../src/speech.ts';
import { FIXED_TEXT, ReviewedLanguage } from '../src/text.ts';

// "Testkill 5%" is made up.
const HEADINGS = { ai: 'g', formulation: 'ml', water: 'L', waiting: 'days', reentry: 'hours' };
const WORDS = { crop: () => null, pest: () => null };
const use = { crop: 'Brinjal', pest: 'Borer', ai_dose_text: '10', formulation_dose_text: '200', water_text: '500', area_basis: 'per ha', waiting_period_text: '14', reentry_period_text: '24' };
const PACK = {
  brand_name: 'Testkill',
  active_ingredients: [{ name: 'Testin', strength_text: '5% w/w' }],
  formulation: 'EC',
  signal_word: 'DANGER',
  triangle_colour: 'blue',
  protective_gear: ['Gloves'],
  first_aid: 'Printed first aid',
  antidote: 'Printed antidote',
  poisoning_symptoms: 'Printed symptoms',
  storage_disposal: 'Keep locked',
  batch_number: 'BATCH-77',
  manufacture_date: '01/2026',
  expiry_date: '12/2027',
  uses: [use, { ...use, crop: 'Okra', pest: 'Jassid', waiting_period_text: '5' }],
};

function read(change: object = {}): CheckedReading {
  const reading = parseReading({ ...PACK, ...change }) as Reading;
  const { rows } = checkTable({ rows: reading.uses, headings: HEADINGS, ingredients: reading.active_ingredients }, [], WORDS);
  return { reading, headings: HEADINGS, checks: rows };
}

const TYPED: Typing = { dose: '200 ml', basis: 'per hectare', water: '500 L', waiting: '14 days' };
function typed(from: CheckedReading, index: number, change: Partial<Typing> = {}): BlindRow {
  const typing = { ...TYPED, waiting: index === 1 ? '5 days' : '14 days', ...change };
  const row = from.reading.uses[index];
  const result = row && BlindRow.compare([typing, typing], { row, headings: HEADINGS, rejected: from.checks[index]?.rejected ?? true });
  if (!result?.row) throw new Error('blind entry did not finish');
  return result.row;
}

const matches = { choice: 'matches' } as const;
const cannotRead = { choice: 'cannot read' } as const;
const fixed = (text: string) => ({ choice: 'fixed', text }) as const;
const confirmRow = (from: CheckedReading, index: number, change: Partial<RowConfirmation> = {}): RowConfirmation => ({
  index,
  crop: matches,
  pest: matches,
  reentry: matches,
  blind: typed(from, index),
  ...change,
});
const confirm = (from: CheckedReading, indexes: number[], change: Partial<Confirmation> = {}): Confirmation => ({
  strengths: [matches],
  formulation: matches,
  signalWord: matches,
  colour: matches,
  isGearListComplete: true,
  brand: matches,
  storage: matches,
  isCropListComplete: true,
  notConfirmed: [],
  rows: indexes.map((index) => confirmRow(from, index)),
  ...change,
});

const REVIEWER = { id: 'reviewer-1' };
const TODAY = '2026-12-26';
const inReview = (from = read()): Label => Label.draft(from, ['photo-1']).submit();
const publish = (from = read(), change: Partial<Confirmation> = {}, reviewer: { id: string } | null = REVIEWER) =>
  inReview(from).publish(confirm(from, [0, 1], change), reviewer, TODAY);

const CAUTION = FIXED_TEXT.caution.en;
function about(label: Speakable | null): string {
  const language = ReviewedLanguage.from({ language: 'en', reviewer: 'native-speaker-1', date: TODAY, emergency: true, distress: true, templates: true });
  return language ? Speech.answer({ label, row: 0, topic: 'product', language }).text : '';
}

describe('before anyone confirms', () => {
  it('speaks the fixed caution and no label fact', () => {
    expect(about(null)).toBe(CAUTION);
    for (const label of [Label.draft(read(), []), inReview()]) {
      expect(label.speakable).toBeNull();
      expect(about(label.speakable)).toBe(CAUTION);
    }
  });

  it('speaks the caution for a forged, copied or cast label', () => {
    const real = publish().label.speakable;
    expect(about(real)).toContain('Testkill');
    const forged = [{ brand: 'Testkill' }, Object.assign({}, real), Object.create(Speakable.prototype), PACK, 'Testkill'];
    for (const fake of forged) expect(about(fake as Speakable)).toBe(CAUTION);
  });
});

describe('this visit only', () => {
  it('unlocks the one row that was typed and confirmed', () => {
    const from = read();
    const { speakable, missing } = Speakable.forVisit(from, confirm(from, [1]));
    expect(missing).toEqual([]);
    expect(speakable).toMatchObject({ level: 'this visit only', checkedOn: null, brand: 'Testkill' });
    expect(speakable?.rows).toEqual([
      { crop: 'Okra', pest: 'Jassid', dose: { min: 200, max: 200, unit: 'ml', basis: { per: 'hectare' } }, water: { min: 500, max: 500, basis: { per: 'hectare' } }, waiting: { min: 5, max: 5, unit: 'day' }, reentry: { min: 24, max: 24, unit: 'hour' } },
    ]);
    expect(about(speakable)).toContain('Testkill');
  });

  it('needs exactly one row', () => {
    const from = read();
    expect(Speakable.forVisit(from, confirm(from, []))).toEqual({ speakable: null, missing: ['one crop row'] });
    expect(Speakable.forVisit(from, confirm(from, [0, 1])).missing).toEqual(['one crop row']);
  });
});

describe('publishing', () => {
  it('needs every row, a signed-in reviewer and a complete gear list', () => {
    const { label, missing } = publish();
    expect(missing).toEqual([]);
    expect(label).toMatchObject({ state: 'verified', version: 1, checkedBy: 'reviewer-1', checkedOn: TODAY, photos: ['photo-1'] });
    expect(label.speakable).toMatchObject({ level: 'published', checkedOn: TODAY });
    expect(label.speakable?.rows).toHaveLength(2);
  });

  it.each([null, { id: '' }, { id: '  ' }])('is refused without a signed-in reviewer: %j', (reviewer) => {
    const { label, missing } = publish(read(), {}, reviewer);
    expect(missing).toEqual(['a signed-in reviewer']);
    expect(label.state).toBe('needs_review');
    expect(label.speakable).toBeNull();
  });

  it('is refused unless every row was typed blind, once each', () => {
    const from = read();
    const rows = (indexes: number[]) => inReview(from).publish(confirm(from, indexes), REVIEWER, TODAY).missing;
    expect(rows([0])).toEqual(['every crop row']);
    expect(rows([])).toEqual(['every crop row']);
    expect(rows([0, 0])).toEqual(['every crop row']);
  });

  it('is refused when the blind entry belongs to another row, or is not a real one', () => {
    const from = read();
    const swapped = [confirmRow(from, 0, { blind: typed(from, 1) }), confirmRow(from, 1)];
    expect(publish(from, { rows: swapped }).missing).toEqual(['blind entry']);
    const copied = [confirmRow(from, 0, { blind: Object.assign({}, typed(from, 0)) }), confirmRow(from, 1)];
    expect(publish(from, { rows: copied }).missing).toEqual(['blind entry']);
  });

  it('is refused from any state but needs_review', () => {
    const from = read();
    const all = confirm(from, [0, 1]);
    expect(Label.draft(from, []).publish(all, REVIEWER, TODAY).missing).toEqual(['a label in review']);
    expect(publish(from).label.publish(all, REVIEWER, TODAY).missing).toEqual(['a label in review']);
    expect(publish(from).label.retire().publish(all, REVIEWER, TODAY).label.state).toBe('retired');
  });

  it('works for a label with one row, one with several ingredients, and one with no brand name', () => {
    const one = read({ uses: [use], brand_name: null });
    const { label } = inReview(one).publish(confirm(one, [0]), REVIEWER, TODAY);
    expect(label.state).toBe('verified');
    expect(about(label.speakable)).toBe('This is a pesticide.');
    const two = read({ active_ingredients: [{ name: 'Testin', strength_text: '5%' }, { name: 'Provin', strength_text: '2%' }] });
    expect(publish(two, { strengths: [matches, fixed('3%')] }).label.speakable?.ingredients).toEqual([{ name: 'Testin', strength: '5%' }, { name: 'Provin', strength: '3%' }]);
    expect(publish(two, { strengths: [matches] }).missing).toEqual(['ingredient strength']);
  });

  it('works for a new label that prints no crop table', () => {
    const from = read({ uses: [] });
    expect(inReview(from).publish(confirm(from, []), REVIEWER, TODAY).label.state).toBe('verified');
  });
});

describe('every critical field needs its own answer', () => {
  it.each([
    ['the protective gear list', { isGearListComplete: false }],
    ['ingredient strength', { strengths: [] }],
    ['ingredient strength', { strengths: [matches, matches] }],
    ['ingredient strength', { strengths: [fixed('')] }],
    ['formulation', { formulation: fixed(' ') }],
    ['signal word', { signalWord: fixed('') }],
    ['diamond colour', { colour: fixed('purple') }],
    ['diamond colour', { colour: fixed('') }],
  ])('refuses without %s', (name, change) => {
    const { label, missing } = publish(read(), change);
    expect(missing).toEqual([name]);
    expect(label.speakable).toBeNull();
    const from = read();
    expect(Speakable.forVisit(from, confirm(from, [0], change)).missing).toEqual([name]);
  });

  it('refuses a label with no ingredient at all', () => {
    expect(publish(read({ active_ingredients: [] }), { strengths: [] }).missing).toEqual(['ingredient strength']);
  });

  it('names everything that is missing', () => {
    expect(publish(read(), { isGearListComplete: false, formulation: fixed('') }, null).missing).toEqual(['a signed-in reviewer', 'formulation', 'the protective gear list']);
  });

  it.each([
    ['crop', { crop: cannotRead }],
    ['crop', { crop: fixed('') }],
    ['pest', { pest: cannotRead }],
    ['re-entry period', { reentry: fixed('24 weeks') }],
    ['re-entry period', { reentry: fixed('24-') }],
  ])('refuses a row without its %s', (name, change) => {
    const from = read();
    expect(Speakable.forVisit(from, confirm(from, [], { rows: [confirmRow(from, 0, change)] }))).toEqual({ speakable: null, missing: [name] });
  });

  it('a field that cannot be read, or is not printed, is never a value', () => {
    const from = read({ signal_word: null });
    const change = { formulation: cannotRead, colour: cannotRead, strengths: [cannotRead], rows: [confirmRow(from, 0, { reentry: cannotRead })] };
    const { speakable } = Speakable.forVisit(from, confirm(from, [], change));
    expect(speakable).toMatchObject({ formulation: null, colour: null, signalWord: null, ingredients: [{ name: 'Testin', strength: null }] });
    expect(speakable?.rows[0]?.reentry).toBeNull();
  });

  it.each(['red', 'yellow', 'blue', 'green'])('accepts the diamond colour %s', (colour) => {
    expect(publish(read(), { colour: fixed(colour) }).label.speakable?.colour).toBe(colour);
  });

  it('uses the corrected text, not the reading', () => {
    const from = read({ uses: [{ ...use, ai_dose_text: '100' }] }); // 50% is right here, and 5% was misread
    const change = { formulation: fixed('SC'), colour: fixed('red'), signalWord: fixed('POISON'), strengths: [fixed('50% w/w')], rows: [confirmRow(from, 0, { crop: fixed('Chilli'), pest: fixed('Thrips'), reentry: fixed('2 days') })] };
    const { speakable } = Speakable.forVisit(from, confirm(from, [], change));
    expect(speakable).toMatchObject({ formulation: 'SC', colour: 'red', signalWord: 'POISON', ingredients: [{ strength: '50% w/w' }], rows: [{ crop: 'Chilli', pest: 'Thrips', reentry: { min: 2, unit: 'day' } }] });
  });

  it('a re-entry period in words is not a number', () => {
    const from = read();
    const rows = [confirmRow(from, 0, { reentry: fixed('When dry') })];
    expect(Speakable.forVisit(from, confirm(from, [], { rows })).speakable?.rows[0]?.reentry).toBeNull();
  });
});

describe('a rejected row', () => {
  const from = read({ uses: [{ ...use, formulation_dose_text: '2000' }] });

  it('cannot be confirmed as matching', () => {
    expect(from.checks[0]?.rejected).toBe(true);
    expect(Speakable.forVisit(from, confirm(from, [0])).missing).toEqual(['crop', 'pest', 're-entry period']);
  });

  it('can be typed from the photo', () => {
    const rows = [confirmRow(from, 0, { crop: fixed('Brinjal'), pest: fixed('Borer'), reentry: fixed('24 hours') })];
    expect(Speakable.forVisit(from, confirm(from, [], { rows })).speakable?.rows[0]?.dose.min).toBe(200);
  });

  it('counts as rejected when its checks are missing', () => {
    const unchecked = { ...read(), checks: [] };
    expect(Speakable.forVisit(unchecked, confirm(unchecked, [0])).missing).toEqual(['crop', 'pest', 're-entry period']);
  });
});

describe('after publishing', () => {
  it('an edit makes a new version, returns it to review and stops speech', () => {
    const published = publish().label;
    const edited = published.edit(read({ formulation: 'SC' }));
    expect(edited).toMatchObject({ state: 'needs_review', version: 2, checkedBy: null, checkedOn: null });
    expect(edited.speakable).toBeNull();
    expect(about(edited.speakable)).toBe(CAUTION);
    expect(published.state).toBe('verified');
  });

  it('a retired label is not spoken and cannot come back without a new version', () => {
    const retired = publish().label.retire();
    expect(retired).toMatchObject({ state: 'retired', speakable: null, checkedBy: 'reviewer-1' });
    expect(retired.submit().state).toBe('retired');
  });

  it('only a verified label can be retired, and only a draft submitted', () => {
    expect(inReview().retire().state).toBe('needs_review');
    expect(publish().label.submit().state).toBe('verified');
  });

  it('nothing can change a label or its facts in place', () => {
    const { label } = publish();
    expect(() => Object.assign(label, { state: 'draft' })).toThrow(TypeError);
    expect(() => Object.assign(label.speakable ?? {}, { brand: 'Other' })).toThrow(TypeError);
    expect(() => Object.assign(label.speakable?.rows[0]?.dose ?? {}, { min: 9 })).toThrow(TypeError);
  });
});

describe('what a label never carries', () => {
  it('batch and dates are not stored with a label or spoken', () => {
    const { label } = publish();
    const from = read();
    const visit = Speakable.forVisit(from, confirm(from, [0])).speakable;
    for (const kept of [JSON.stringify(label), JSON.stringify(label.speakable), JSON.stringify(visit), JSON.stringify(Label.draft(from, []))]) {
      expect(kept).not.toMatch(/BATCH-77|01\/2026|12\/2027/);
    }
    expect(JSON.stringify(label)).toContain('Testkill');
  });

  it('first aid, antidote and symptoms are for the photo only, never for speech', () => {
    expect(JSON.stringify(publish().label.speakable)).not.toMatch(/Printed (?:first aid|antidote|symptoms)/);
  });
});

describe('the strength is the one printed beside the product name', () => {
  const pack = (name: string | null, strength_text: string | null) => read({ active_ingredients: [{ name, strength_text }] });
  const forRow = (from: CheckedReading, strengths: Confirmation['strengths'], rows = [confirmRow(from, 0)]) => Speakable.forVisit(from, confirm(from, [], { strengths, rows }));
  const notActive = { choice: 'not active' } as const;

  it.each([
    ['Testin technical', '5.43% w/w'],
    ['टेस्टिन टैक्नीकल', '5.43% भार/भार'],
    ['టెస్టిన్ టెక్నికల్', '5.43% w/w'],
    ['Testin', '5.43% technical'],
    ['टेस्टिन टैक्नि.', '4.1% भार/भार'],
    ['Testin Tech.', '51.00% w/w'],
    [null, '5.43% तकनीकी'],
  ])('does not accept y for a technical amount: %s, %s', (name, strength) => {
    const from = pack(name, strength);
    expect(forRow(from, [matches])).toEqual({ speakable: null, missing: ['ingredient strength'] });
    expect(publish(from, { strengths: [matches] }).missing).toEqual(['ingredient strength']);
    expect(forRow(from, [fixed('5% SC')]).speakable?.ingredients).toEqual([{ name, strength: '5% SC' }]);
    expect(forRow(from, [cannotRead]).speakable?.ingredients).toEqual([{ name, strength: null }]);
  });

  it('does not accept a typed technical amount either', () => {
    expect(forRow(read(), [fixed('5.43% technical')]).missing).toEqual(['ingredient strength']);
  });

  it('checks a typed strength like a read one', () => {
    const from = pack('Testin technical', '5.43% w/w');
    const strength = (typedText: string) => recheckStrength(from, [fixed(typedText)]).checks[0]?.checks.strength.status;
    expect(from.checks[0]?.checks.strength.status).toBe('not checked');
    expect(strength('5% SC')).toBe('passed');
    expect(strength('50% SC')).toBe('failed');
    expect(strength('5')).toBe('not checked');
  });

  it('still says not checked when the name leaves the salt or acid unclear', () => {
    const from = pack('Testin sodium salt technical', '5.43% w/w');
    expect(recheckStrength(from, [fixed('5% SC')]).checks[0]?.checks.strength.status).toBe('not checked');
  });

  it('rejects the row when a typed strength does not fit, and typing everything again does not clear it', () => {
    const from = read();
    const after = recheckStrength(from, [fixed('50% SC')]);
    expect(from.checks[0]?.rejected).toBe(false);
    expect(after.checks[0]).toMatchObject({ rejected: true, checks: { strength: { status: 'failed' }, dose: { status: 'passed' } } });
    const names = { crop: fixed('Brinjal'), pest: fixed('Borer'), reentry: fixed('24 hours') };
    expect(forRow(from, [fixed('50% SC')]).missing).toContain('blind entry');
    expect(forRow(from, [fixed('50% SC')], [confirmRow(from, 0, { ...names, blind: typed(after, 0) })]).missing).toEqual(['a dose that fits the strength']);
  });

  it('never clears a rejected row', () => {
    const from = read({ uses: [{ ...use, formulation_dose_text: '500 1000' }] });
    expect(from.checks[0]?.rejected).toBe(true);
    expect(recheckStrength(from, [fixed('5% SC')]).checks[0]?.rejected).toBe(true);
    const wrongStrength = pack('Testin', '50%');
    expect(wrongStrength.checks[0]?.rejected).toBe(true);
    expect(recheckStrength(wrongStrength, [fixed('5% SC')]).checks[0]).toMatchObject({ rejected: true, checks: { strength: { status: 'passed' } } });
  });

  it('keeps a name that is too long to read as unclear', () => {
    const from = pack('Testin '.repeat(50), '5%');
    expect(forRow(from, [matches]).missing).toEqual(['ingredient strength']);
    expect(recheckStrength(from, [fixed('5% SC')]).checks[0]?.checks.strength.status).toBe('not checked');
  });

  it('keeps the checks as they were for a row that is not in the reading', () => {
    const from = read();
    const extra = { ...from, reading: { ...from.reading, uses: [] } };
    expect(recheckStrength(extra, [fixed('50% SC')]).checks).toEqual(from.checks);
  });

  it('drops an ingredient only when the person says it is not active', () => {
    const from = read({ active_ingredients: [{ name: 'Testin', strength_text: '5%' }, { name: 'Lactose', strength_text: 'q.s.' }] });
    expect(from.reading.active_ingredients).toHaveLength(2);
    expect(forRow(from, [matches, matches]).speakable?.ingredients).toHaveLength(2);
    expect(forRow(from, [matches]).missing).toEqual(['ingredient strength']);
    expect(forRow(from, [matches, notActive]).speakable?.ingredients).toEqual([{ name: 'Testin', strength: '5%' }]);
    expect(recheckStrength(from, [matches, notActive]).checks[0]?.checks.strength.status).toBe('passed');
    expect(forRow(from, [notActive, notActive]).missing).toEqual(['ingredient strength']);
  });
});

describe('a row whose printed area cannot be right', () => {
  const AREA = 'a printed area that fits the row';
  const twice = (from: CheckedReading, typing: Partial<Typing>) => {
    const full = { ...TYPED, ...typing };
    const row = from.reading.uses[0];
    const { row: blind } = row ? BlindRow.compare([full, full], { row, headings: HEADINGS, rejected: true }) : { row: null };
    if (!blind) throw new Error('blind entry did not finish');
    return [confirmRow(from, 0, { crop: fixed('Rose'), pest: fixed('Mildew'), reentry: cannotRead, blind })];
  };
  const missing = (from: CheckedReading, typing: Partial<Typing>) => Speakable.forVisit(from, confirm(from, [], { rows: twice(from, typing) }));

  it.each(['2', '0', '10ltr/tree'])('cannot be confirmed, whatever is typed: water %s', (water_text) => {
    const from = read({ uses: [{ ...use, water_text }] });
    for (const typing of [{}, { water: 'nothing printed' }]) expect(missing(from, typing)).toEqual({ speakable: null, missing: [AREA] });
  });

  it('is found from the typed values when the reading looked right, or gave no area', () => {
    expect(missing(read({ uses: [use] }), { water: '2 L' }).missing).toEqual([AREA]);
    expect(missing(read({ uses: [{ ...use, area_basis: null, water_text: '10ltr/tree' }] }), { water: 'nothing printed' }).missing).toEqual([AREA]);
  });

  it('cannot be published, and speaks only the caution', () => {
    const from = read({ uses: [{ ...use, water_text: '2' }] });
    const { label } = inReview(from).publish(confirm(from, [], { rows: twice(from, {}) }), REVIEWER, TODAY);
    expect(label.speakable).toBeNull();
    expect(about(label.speakable)).toBe(CAUTION);
  });
});

describe('the typed dose is checked too', () => {
  const FITS = 'a dose that fits the strength';
  const SECOND = 'a second person';
  const NAMES = { crop: fixed('Brinjal'), pest: fixed('Borer'), reentry: fixed('24 hours') };
  const visit = (from: CheckedReading, typing: Partial<Typing> = {}, change: Partial<Confirmation> = {}) =>
    Speakable.forVisit(from, confirm(from, [], { rows: [confirmRow(from, 0, { ...NAMES, blind: typed(from, 0, typing) })], ...change }));
  const label = (change: object, pack: object = {}) => read({ uses: [{ ...use, ...change }], ...pack });

  it('typing a wrong dose twice does not clear a failed strength check', () => {
    const misprint = label({ formulation_dose_text: '2000' });
    expect(misprint.checks[0]?.checks.strength.status).toBe('failed');
    expect(visit(misprint, { dose: '2000 ml' })).toEqual({ speakable: null, missing: [FITS] });
    expect(visit(label({}), { dose: '2000 ml' })).toEqual({ speakable: null, missing: [FITS] });
  });

  it('uses the strength the person confirmed', () => {
    const from = label({ formulation_dose_text: '2000' });
    expect(visit(from, { dose: '2000 ml' }, { strengths: [fixed('0.5%')] }).missing).toEqual([]);
    expect(visit(from, { dose: '200 ml' }, { strengths: [fixed('0.5%')] }).missing).toEqual([FITS]);
  });

  it('a typed dose that differs from the reading needs a check that can run', () => {
    expect(visit(label({ ai_dose_text: null }), { dose: '300 ml' })).toEqual({ speakable: null, missing: [SECOND] });
    expect(visit(label({}), { dose: '300 ml' }, { strengths: [cannotRead] }).missing).toEqual([SECOND]);
    expect(visit(label({}), { basis: 'per acre' }).missing).toEqual([FITS]);
    expect(visit(label({}), { basis: 'per 10 litres' }).missing).toEqual([SECOND]);
  });

  it('a reading that could not be used does not agree with anything', () => {
    for (const damaged of ['200-', '200 300', '200 or 0.5%', null]) {
      expect(visit(label({ formulation_dose_text: damaged, ai_dose_text: null })).missing).toEqual([SECOND]);
    }
    const noUnit = { ...label({}), headings: { ...HEADINGS, formulation: 'ml/%' } };
    expect(visit({ ...noUnit, reading: { ...noUnit.reading, uses: [{ ...use, ai_dose_text: null }] } }).missing).toEqual([SECOND]);
  });

  it('a dose that agrees with the reading stands when the check cannot run', () => {
    expect(visit(label({ ai_dose_text: null }))).toMatchObject({ missing: [], speakable: { record: { correctedDose: [], notActive: [] } } });
  });

  it('a corrected dose that passes stands, and the record says that the person corrected the AI', () => {
    const { speakable, missing } = visit(label({ formulation_dose_text: '2000' }), { dose: '200 ml' });
    expect(missing).toEqual([]);
    expect(speakable?.rows[0]?.dose).toMatchObject({ min: 200, max: 200, unit: 'ml' });
    expect(speakable?.record).toEqual({ correctedDose: [0], notActive: [], filledIn: [], words: [{ water: null, waiting: null, reentry: null }] });
    expect(visit(label({ formulation_dose_text: '200-300', ai_dose_text: '10-16' }), { dose: '200-320 ml' }).speakable?.record.correctedDose).toEqual([0]);
  });

  it('says why without any value', () => {
    for (const reason of [checkTyped(label({}), 0, typed(label({}), 0, { dose: '2000 ml' }), [matches]).reason, FITS, SECOND]) expect(reason).not.toMatch(/\d/);
  });

  it('counts a row that is not in the reading as not checked', () => {
    expect(checkTyped(label({}), 5, typed(label({}), 0), [matches]).status).toBe('not checked');
  });

  it('records which ingredient the person called not active', () => {
    const from = label({}, { active_ingredients: [{ name: 'Testin', strength_text: '5%' }, { name: 'Lactose', strength_text: 'q.s.' }] });
    expect(visit(from, {}, { strengths: [matches, { choice: 'not active' }] }).speakable?.record).toEqual({ correctedDose: [], notActive: ['Lactose'], filledIn: [], words: [{ water: null, waiting: null, reentry: null }] });
  });
});

describe('a typed strength that is really the technical amount', () => {
  const from = (name: string, strength_text: string | null) => read({ uses: [use], active_ingredients: [{ name, strength_text }] });
  const answer = (label: CheckedReading, text: string) => Speakable.forVisit(label, confirm(label, [0], { strengths: [fixed(text)] })).missing;

  it.each(['5.43% w/w', '5.43%', '5.430 % SC', '५.४३%', '5.43', '54.3 g/l'])('is refused without the word technical: %s', (text) => {
    expect(answer(from('Testin technical', '5.43% w/w'), text)).toEqual(['ingredient strength']);
    expect(answer(from('Testin technical (min. purity 92%) 5.43% w/w', null), text)).toEqual(['ingredient strength']);
  });

  it('does not refuse the declared strength, or an amount that was never called technical', () => {
    expect(answer(from('Testin technical', '5.43% w/w'), '5% SC')).toEqual([]);
    expect(answer(from('Testin a.i.', '5.43% w/w'), '5.43%')).toEqual([]);
  });
});

describe('a water or waiting period that the AI could not read', () => {
  const NAMES = { crop: fixed('Brinjal'), pest: fixed('Borer') };
  const visit = (from: CheckedReading, typing: Partial<Typing> = {}, names: Partial<RowConfirmation> = NAMES) =>
    Speakable.forVisit(from, confirm(from, [], { rows: [confirmRow(from, 0, { blind: typed(from, 0, typing), ...names })] }));

  it('is recorded when the person types a number there', () => {
    const { speakable, missing } = visit(read({ uses: [{ ...use, water_text: null, waiting_period_text: ' ' }] }));
    expect(missing).toEqual([]);
    expect(speakable?.record.filledIn).toEqual([{ row: 0, field: 'water' }, { row: 0, field: 'waiting' }]);
    expect(speakable?.rows[0]).toMatchObject({ water: { min: 500 }, waiting: { min: 14 } });
  });

  it('is not recorded for "nothing printed", or when the AI read something', () => {
    expect(visit(read({ uses: [{ ...use, water_text: null }] }), { water: 'nothing printed' }).speakable).toMatchObject({ record: { filledIn: [] }, rows: [{ water: null }] });
    expect(visit(read()).speakable?.record.filledIn).toEqual([]);
    expect(visit(read({ uses: [{ ...use, water_text: '-' }] })).speakable?.record.filledIn).toEqual([]);
  });

  it('is still blocked when the typed water is too little', () => {
    expect(visit(read({ uses: [{ ...use, water_text: null }] }), { water: '2 L' })).toEqual({ speakable: null, missing: ['a printed area that fits the row'] });
  });
});

describe('names on a row with a field that the AI could not read', () => {
  const visit = (change: object, names: Partial<RowConfirmation>) => {
    const from = read({ uses: [{ ...use, ...change }] });
    return Speakable.forVisit(from, confirm(from, [], { rows: [confirmRow(from, 0, names)] }));
  };

  it.each([{ water_text: null }, { waiting_period_text: '' }])('have to be typed, and the re-entry period does not: %j', (blank) => {
    expect(visit(blank, {}).missing).toEqual(['crop', 'pest']);
    expect(visit(blank, { crop: fixed('Brinjal'), pest: fixed('Fly') })).toMatchObject({ missing: [], speakable: { rows: [{ pest: 'Fly', reentry: { min: 24 } }] } });
  });

  it('can match when nothing is blank', () => {
    expect(visit({}, {}).missing).toEqual([]);
  });
});

describe('words in place of a waiting period', () => {
  const words = (printed: string | null, waiting: string) => {
    const from = read({ uses: [{ ...use, waiting_period_text: printed }] });
    const rows = [confirmRow(from, 0, { crop: fixed('Brinjal'), pest: fixed('Borer'), blind: typed(from, 0, { waiting }) })];
    const { speakable } = Speakable.forVisit(from, confirm(from, [], { rows }));
    return { waiting: speakable?.rows[0]?.waiting, waitingWords: speakable?.record.words.map((row) => row.waiting) };
  };

  it.each([
    [null, 'Wet  seed treatment', 'Wet  seed treatment'],
    ['Wet slurry treatment', 'wet treatment', 'wet treatment'],
    ['Wet slurry treatment', 'nothing printed', 'Wet slurry treatment'],
    ['गीला उपचार', '-', 'गीला उपचार'],
    ['-', 'Nil', 'Nil'],
  ])('are kept as typed, or as read when the person typed that nothing is printed: %j, %j', (printed, typing, kept) => {
    expect(words(printed, typing)).toEqual({ waiting: null, waitingWords: [kept] });
  });

  it.each([[null, 'nothing printed'], ['-', '-'], ['-', ' Nothing Printed '], ['14', '14 days']])('are not found in %j and %j', (printed, typing) => {
    expect(words(printed, typing)).toMatchObject({ waitingWords: [null] });
  });
});

it('keeps the words of each published row beside that row, whatever order they were confirmed in', () => {
  const from = read({ uses: [use, { ...use, crop: 'Okra', pest: 'Jassid', waiting_period_text: 'Wet treatment' }] });
  const rows = [confirmRow(from, 1, { blind: typed(from, 1, { waiting: 'wet treatment' }) }), confirmRow(from, 0)];
  const { speakable } = inReview(from).publish(confirm(from, [], { rows }), REVIEWER, TODAY).label;
  expect(speakable?.rows.map(({ crop }) => crop)).toEqual(['Okra', 'Brinjal']);
  expect(speakable?.record.words.map(({ waiting }) => waiting)).toEqual(['wet treatment', null]);
});

it('keeps words printed for the re-entry period, even when the person cannot read them', () => {
  const from = read({ uses: [{ ...use, reentry_period_text: 'When dry' }] });
  const reentryWords = (reentry: Answer) => Speakable.forVisit(from, confirm(from, [], { rows: [confirmRow(from, 0, { reentry })] })).speakable?.record.words[0]?.reentry;
  expect(reentryWords({ choice: 'matches' })).toBe('When dry');
  expect(reentryWords(fixed('Until dry'))).toBe('Until dry');
  expect(reentryWords({ choice: 'cannot read' })).toBe('When dry');
  expect(reentryWords(fixed('24 hours'))).toBeNull();
});

describe('found in the review before the Phase 5 merge', () => {
  const one = (change: object, pack: object = {}) => read({ uses: [{ ...use, ...change }], ...pack });
  const visit = (from: CheckedReading, change: Partial<Confirmation> = {}, row: Partial<RowConfirmation> = {}) => Speakable.forVisit(from, confirm(from, [], { rows: [confirmRow(from, 0, row)], ...change }));

  it.each([cannotRead, fixed('5 percent'), fixed('5')])('a strength check that failed is not cleared by a strength that cannot be checked: %j', (strength) => {
    const from = one({ formulation_dose_text: '500' });
    expect(from.checks[0]?.checks.strength.status).toBe('failed');
    const names = { crop: fixed('Brinjal'), pest: fixed('Borer'), reentry: fixed('24 hours'), blind: typed(from, 0, { dose: '500 ml' }) };
    expect(visit(from, { strengths: [strength] }, names)).toEqual({ speakable: null, missing: ['a second person'] });
  });

  it('a re-entry period that a person types needs its unit, whatever the heading says', () => {
    expect(visit(one({ reentry_period_text: '2' }), {}, { reentry: fixed('2') }).missing).toEqual(['re-entry period']);
    expect(visit(one({ reentry_period_text: '2' }), {}, { reentry: fixed('2 days') }).speakable?.rows[0]?.reentry).toMatchObject({ min: 2, unit: 'day' });
  });

  it.each(['nothing printed', 'Not mentioned', 'not visible', 'Not printed.', 'None', 'nil', 'N/A', 'NA', '-', ' – '])('%j is never kept as printed words', (text) => {
    const from = one({}, { signal_word: null, storage_disposal: text, brand_name: text, protective_gear: [text] });
    expect(visit(from, { signalWord: fixed(text) }).speakable).toMatchObject({ signalWord: null, storage: null, brand: null, gear: [] });
  });

  it('keeps the gear that is listed beside a "none"', () => {
    expect(visit(one({}, { protective_gear: ['None', 'Gloves'] })).speakable?.gear).toEqual(['Gloves']);
  });

  it.each(['Not mentioned', 'not visible', 'not printed'])('%j from the AI is not called printed words', (text) => {
    const from = one({ water_text: text, waiting_period_text: text, reentry_period_text: text });
    const { speakable } = visit(from, {}, { blind: typed(from, 0, { water: 'nothing printed', waiting: 'nothing printed' }) });
    expect(speakable?.record.words).toEqual([{ water: null, waiting: null, reentry: null }]);
  });
});

describe('rows that nobody confirmed', () => {
  const three = () => read({ uses: [use, { ...use, crop: 'Okra', pest: 'Jassid', waiting_period_text: '5' }, { ...use, crop: 'Brinjal', pest: 'Fly' }] });
  const some = (change: Partial<Confirmation> = {}, indexes = [0]) => {
    const from = three();
    return inReview(from).publish(confirm(from, indexes, { notConfirmed: [{ index: 1 }, { index: 2 }], ...change }), REVIEWER, TODAY);
  };

  it('can be left out of a published label when they are marked', () => {
    const { label, missing } = some();
    expect(missing).toEqual([]);
    expect(label.speakable?.rows.map(({ crop }) => crop)).toEqual(['Brinjal']);
    expect(label.speakable?.crops).toEqual([{ crop: 'Brinjal', pest: 'Borer', row: 0 }, { crop: 'Okra', pest: 'Jassid', row: null }, { crop: 'Brinjal', pest: 'Fly', row: null }]);
  });

  it.each([
    ['one row is not marked', [{ index: 1 }]],
    ['a row is marked twice', [{ index: 1 }, { index: 1 }, { index: 2 }]],
    ['a confirmed row is marked too', [{ index: 0 }, { index: 1 }, { index: 2 }]],
    ['a row that does not exist is marked', [{ index: 1 }, { index: 2 }, { index: 3 }]],
  ])('stop publishing when %s', (_, notConfirmed) => {
    expect(some({ notConfirmed }).missing).toEqual(['every crop row']);
  });

  it('need at least one confirmed row beside them', () => {
    expect(some({ notConfirmed: [{ index: 0 }, { index: 1 }, { index: 2 }] }, []).missing).toEqual(['a confirmed crop row']);
  });

  it('nothing is published until a person says that every printed crop is on the list', () => {
    expect(some({ isCropListComplete: false }).missing).toEqual(['the crop list']);
  });

  it('a missing crop can be added by name, only as not confirmed', () => {
    const { label } = some({ notConfirmed: [{ index: 1 }, { index: 2 }, { crop: ' Grapes ' }] });
    expect(label.speakable?.crops.at(-1)).toEqual({ crop: 'Grapes', pest: null, row: null });
    expect(some({ notConfirmed: [{ index: 1 }, { index: 2 }, { crop: '  ' }] }).missing).toEqual(['the name of a missing crop']);
  });

  it('are found by name, so the answer is never that the crop is not there', () => {
    const { speakable } = some({ notConfirmed: [{ index: 1 }, { index: 2 }, { crop: 'Grapes' }] }).label;
    expect(speakable?.find('Brinjal', 'Borer')).toBe(0);
    expect(speakable?.find(' brinjal ', ' BORER')).toBe(0);
    expect(speakable?.find('Okra')).toBe('not confirmed');
    expect(speakable?.find('Grapes')).toBe('not confirmed');
    expect(speakable?.find('Brinjal', 'Aphid')).toBe('not confirmed');
    expect(speakable?.find('Tea')).toBeNull();
  });

  it('a crop with more than one row needs the pest too', () => {
    expect(some().label.speakable?.find('Brinjal')).toBe('not confirmed');
    expect(some().label.speakable?.find('Brinjal', 'Fly')).toBe('not confirmed');
  });

  it('for one visit, every other row that was read is marked without asking', () => {
    const from = three();
    const { speakable } = Speakable.forVisit(from, confirm(from, [1], { isCropListComplete: false }));
    expect(speakable?.crops).toEqual([{ crop: 'Okra', pest: 'Jassid', row: 0 }, { crop: 'Brinjal', pest: 'Borer', row: null }, { crop: 'Brinjal', pest: 'Fly', row: null }]);
  });

  it('a row whose crop could not be read needs its name before it is published', () => {
    const from = read({ uses: [use, { ...use, crop: null }] });
    const ask = (notConfirmed: Confirmation['notConfirmed'] = []) => inReview(from).publish(confirm(from, [0], { notConfirmed }), REVIEWER, TODAY);
    expect(ask([{ index: 1 }]).missing).toEqual(['the name of a missing crop']);
    expect(ask([{ index: 1, crop: 'Okra' }]).label.speakable?.find('Okra')).toBe('not confirmed');
    expect(Speakable.forVisit(from, confirm(from, [0])).speakable?.crops).toHaveLength(1);
  });

  it('are found by the name the person confirmed, not the one the AI read', () => {
    const from = three();
    const { speakable } = Speakable.forVisit(from, confirm(from, [], { rows: [confirmRow(from, 1, { crop: fixed('Bhindi') })] }));
    expect(speakable?.find('Bhindi')).toBe(0);
    expect(speakable?.find('Okra')).toBeNull();
  });
});

describe('brand and storage', () => {
  it('are used only as a person confirmed them', () => {
    const { speakable } = publish(read(), { brand: fixed('Realkill'), storage: fixed('Lock it up.') }).label;
    expect(speakable).toMatchObject({ brand: 'Realkill', storage: 'Lock it up.' });
    expect(publish(read(), { brand: cannotRead, storage: cannotRead }).label.speakable).toMatchObject({ brand: null, storage: null });
    expect(publish(read(), { brand: fixed(''), storage: fixed(' ') }).missing).toEqual(['brand', 'storage']);
  });
});

describe('what was not asked, or has no name', () => {
  const from = read({ uses: [use, { ...use, crop: 'Okra', pest: null }] });

  it('a brand and storage that nobody asked about are never used', () => {
    const { brand, storage, ...asked } = confirm(from, [0]);
    expect([brand, storage]).toEqual([matches, matches]);
    expect(Speakable.forVisit(from, asked).speakable).toMatchObject({ brand: null, storage: null });
  });

  it('a row without a pest is found by its crop, and never by a pest', () => {
    const { speakable } = Speakable.forVisit(from, confirm(from, [0]));
    expect(speakable?.find('Okra')).toBe('not confirmed');
    expect(speakable?.find('Okra', 'Borer')).toBe('not confirmed');
    expect(speakable?.find('  BRINJAL  ')).toBe(0);
  });

  it('a crop added without a name stops publishing', () => {
    expect(inReview(from).publish(confirm(from, [0], { notConfirmed: [{ index: 1 }, {}] }), REVIEWER, TODAY).missing).toEqual(['the name of a missing crop']);
  });

  it('rows that nobody marked stop publishing', () => {
    const { notConfirmed, ...unmarked } = confirm(from, [0]);
    expect(notConfirmed).toEqual([]);
    expect(inReview(from).publish(unmarked, REVIEWER, TODAY).missing).toEqual(['every crop row']);
  });
});

describe('a gear list that is not full', () => {
  it('is left out for one visit when the person says so, and only the minimum is spoken', () => {
    const from = read();
    expect(Speakable.forVisit(from, confirm(from, [0], { isGearListComplete: 'left out' })).speakable?.gear).toEqual([]);
  });

  it('still stops publishing', () => {
    expect(publish(read(), { isGearListComplete: 'left out' }).missing).toEqual(['the protective gear list']);
  });
});
