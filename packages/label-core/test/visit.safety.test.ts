import { describe, expect, it } from 'vitest';
import type { CheckedReading } from '../src/gate.ts';
import { parseLabel } from '../src/label.ts';
import { checkTable } from '../src/rows.ts';
import { Speech } from '../src/speech.ts';
import { FIXED_TEXT, offeredLanguages } from '../src/text.ts';
import { checkRow, finishVisit, parseVisit, sentencesFor, spokenFor, tankFor, type Visit } from '../src/visit.ts';
import { wordsFrom } from '../src/words.ts';

// "Testkill 5%" is made up.
const USE = { crop: 'Brinjal', pest: 'Borer', ai_dose_text: '10-15', formulation_dose_text: '200-300', water_text: '500', area_basis: 'HA', waiting_period_text: '14', reentry_period_text: '24' };
const LABEL = { brand_name: 'Testkill', active_ingredients: [{ name: 'Testin', strength_text: '5%' }], formulation: 'SG', signal_word: 'DANGER', triangle_colour: 'blue', protective_gear: ['Rubber gloves'], storage_disposal: 'Keep locked.', heading_ai_dose: 'g', heading_formulation_dose: 'g', heading_water: 'Litre', heading_waiting_period: 'days', heading_reentry_period: 'hours' };
function read(use: object = {}, pack: object = {}): CheckedReading {
  const label = parseLabel({ ...LABEL, uses: [{ ...USE, ...use }, { ...USE, crop: 'Okra' }], ...pack });
  if (!label) throw new Error('not read');
  const { rows: checks } = checkTable({ rows: label.reading.uses, headings: label.headings, ingredients: label.reading.active_ingredients }, [], wordsFrom());
  return { ...label, checks };
}
const matches = { choice: 'matches' } as const;
const cannotRead = { choice: 'cannot read' } as const;
const fixed = (text: string) => ({ choice: 'fixed', text }) as const;
const RIGHT = { dose: '200-300 g', basis: 'per hectare', water: '500 L', waiting: '14 days' };
const visit = (change: Partial<Visit> = {}): Visit => ({ row: 0, strengths: [matches], typings: [RIGHT], isSecondTry: false, ...change });
const ANSWERS = { formulation: matches, signalWord: matches, colour: matches, brand: matches, storage: matches, crop: matches, pest: matches, reentry: matches, isGearListComplete: true } as const;

describe('typing the row', () => {
  it('goes on when the typing agrees with the reading, and only then shows the re-entry period with its unit', () => {
    expect(checkRow(read(), visit())).toEqual({ next: 'confirm', mustType: [], reentry: '24 hours' });
    expect(checkRow(read({ reentry_period_text: '1 day' }), visit())).toMatchObject({ reentry: '1 day' });
    expect(checkRow(read({ reentry_period_text: null }), visit())).toMatchObject({ reentry: null });
    expect(checkRow(read({}, { heading_reentry_period: null }), visit())).toMatchObject({ reentry: '24' });
  });

  it('asks again only for what differs, and never says what was read', () => {
    const step = checkRow(read(), visit({ typings: [{ ...RIGHT, water: '400 L', waiting: '7 days' }] }));
    expect(step).toEqual({ next: 'type again', fields: ['water', 'waiting'] });
    expect(checkRow(read(), visit({ typings: [] }))).toEqual({ next: 'type again', fields: ['dose', 'basis', 'water', 'waiting'] });
  });

  it('says which cells the AI could not read, when it asks for them again (SPEC 10.2)', () => {
    expect(checkRow(read({ water_text: null }), visit())).toEqual({ next: 'type again', fields: ['water'], notRead: ['water'] });
    expect(checkRow(read({ waiting_period_text: ' ' }), visit({ typings: [{ ...RIGHT, water: '400 L' }] }))).toEqual({ next: 'type again', fields: ['water', 'waiting'], notRead: ['waiting'] });
  });

  it('stops asking after four tries that never agree', () => {
    const tries = ['400 L', '410 L', '420 L', '430 L'].map((water) => ({ ...RIGHT, water }));
    expect(checkRow(read(), visit({ typings: tries.slice(0, 3) }))).toMatchObject({ next: 'type again' });
    expect(checkRow(read(), visit({ typings: tries }))).toEqual({ next: 'blocked' });
  });

  it('has everything typed twice when a check rejected the row, and the names typed too', () => {
    const from = read({ formulation_dose_text: '200 300' });
    expect(checkRow(from, visit())).toEqual({ next: 'type again', fields: ['dose', 'basis', 'water', 'waiting'] });
    expect(checkRow(from, visit({ typings: [RIGHT, RIGHT] }))).toEqual({ next: 'confirm', mustType: ['crop', 'pest', 'reentry'], reentry: null });
  });

  it('has the names typed when a cell was blank', () => {
    expect(checkRow(read({ water_text: null }), visit({ typings: [RIGHT, RIGHT] }))).toEqual({ next: 'confirm', mustType: ['crop', 'pest'], reentry: '24 hours' });
  });

  it.each([
    ['the print itself cannot be right', read({ water_text: '2' }), {}],
    ['the row does not exist', read(), { row: 9 }],
    ['the water is for a tree', read(), { typings: [{ ...RIGHT, water: '10 L per tree' }] }],
    ['the dose is for a tree', read(), { typings: [{ ...RIGHT, basis: 'per tree' }] }],
    ['a changed dose has nothing to check it against', read({ ai_dose_text: null }), { typings: [{ ...RIGHT, dose: '400 g' }, { ...RIGHT, dose: '400 g' }] }],
  ])('stops when %s', (_, from, change) => {
    expect(checkRow(from, visit(change))).toEqual({ next: 'blocked' });
  });
});

describe('the strength', () => {
  it('is asked again when it is a technical amount, or was not answered', () => {
    const technical = read({}, { active_ingredients: [{ name: 'Testin technical', strength_text: '5.43%' }] });
    for (const strengths of [[matches], [fixed('5.43%')], [fixed('5% technical')], [fixed(' ')], []]) expect(checkRow(technical, visit({ strengths }))).toEqual({ next: 'strength again', why: 'wrong place' });
    expect(checkRow(technical, visit({ strengths: [fixed('5% SG')] }))).toMatchObject({ next: 'confirm' });
    expect(checkRow(read(), visit({ strengths: [{ choice: 'not active' }] }))).toEqual({ next: 'strength again', why: 'wrong place' });
  });

  it('is asked again once when it does not fit the dose, and then the row is stopped', () => {
    const wrong = { strengths: [fixed('50%')], typings: [RIGHT, RIGHT] };
    expect(checkRow(read(), visit(wrong))).toEqual({ next: 'strength again', why: 'does not fit' });
    expect(checkRow(read(), visit({ ...wrong, isSecondTry: true }))).toEqual({ next: 'blocked' });
  });

  it('is not settled on the second try by saying that it cannot be read', () => {
    expect(checkRow(read(), visit({ strengths: [cannotRead], typings: [RIGHT, RIGHT], isSecondTry: true }))).toEqual({ next: 'blocked' });
  });

  it('a corrected strength that rejects the row late has the whole row typed again', () => {
    const from = read();
    expect(checkRow(from, visit({ strengths: [fixed('50%')] }))).toEqual({ next: 'type again', fields: ['dose', 'basis', 'water', 'waiting'] });
  });
});

describe('the end of a visit', () => {
  const say = (from = read(), change: Partial<Visit> = {}, answers: object = {}) => {
    const step = finishVisit(from, { ...visit(change), answers: { ...ANSWERS, ...answers } });
    const [english] = offeredLanguages();
    if (step.next !== 'done' || !english) throw new Error(JSON.stringify(step));
    return sentencesFor(step.label, english);
  };
  const text = (...ask: Parameters<typeof say>) => Object.fromEntries(say(...ask).map((one) => [one.topic, one]));

  it('says every topic with the values a person typed, and the notice', () => {
    expect(say().map(({ topic, text: words }) => [topic, words])).toEqual([
      ['product', 'This is Testkill.'],
      ['danger', 'The diamond on the label is blue: moderately toxic. The label says: DANGER.'],
      ['gear', 'Cover your skin, eyes, nose and mouth. The label also says: Rubber gloves.'],
      ['dose', 'For Brinjal, against Borer: 200 to 300 g of the product per hectare.'],
      ['water', 'For Brinjal, against Borer: mix it in 500 litres of water per hectare.'],
      ['waiting', 'For Brinjal, against Borer: wait 14 days between the last spray and the harvest.'],
      ['reentry', 'For Brinjal, against Borer: wait 24 hours before going back into the field.'],
      ['storage', 'The label says: Keep locked.'],
    ]);
    expect(say().filter(({ needsHelp }) => needsHelp)).toEqual([]);
  });

  it('marks every sentence about something that was not found, so the screen can offer a call', () => {
    const empty = text(read({ reentry_period_text: null }), {}, { signalWord: cannotRead, colour: cannotRead, storage: cannotRead, isGearListComplete: 'left out' });
    for (const [topic, name] of [['danger', 'noDanger'], ['storage', 'noStorage'], ['reentry', 'noReentry']] as const) expect(empty[topic]).toEqual({ topic, text: FIXED_TEXT[name].en, needsHelp: true });
    expect(empty.gear).toEqual({ topic: 'gear', text: `${FIXED_TEXT.gearMinimum.en} ${FIXED_TEXT.gearNotFound.en}`, needsHelp: true });
    expect(empty.dose?.needsHelp).toBe(false);
    const words = text(read({ water_text: 'wet treatment', waiting_period_text: 'see leaflet', reentry_period_text: 'dry' }), { typings: [{ ...RIGHT, water: 'wet treatment', waiting: 'see leaflet' }] });
    for (const topic of ['water', 'waiting', 'reentry']) expect(words[topic]?.needsHelp).toBe(true);
  });

  it('uses what the person typed in place of the reading', () => {
    expect(text(read(), {}, { signalWord: fixed('CAUTION'), colour: fixed('green'), reentry: fixed('2 days') })).toMatchObject({ danger: { text: 'The diamond on the label is green: slightly toxic. The label says: CAUTION.' }, reentry: { text: expect.stringContaining('wait 2 days') as string } });
  });

  it('names what is still missing, and speaks nothing', () => {
    expect(finishVisit(read(), { ...visit(), answers: { ...ANSWERS, isGearListComplete: false, crop: cannotRead } })).toEqual({ next: 'missing', fields: ['the protective gear list', 'crop'] });
  });

  it('checks the row again, and does not trust that the phone did', () => {
    expect(finishVisit(read(), { ...visit({ typings: [{ ...RIGHT, dose: '900 g' }] }), answers: ANSWERS })).toEqual({ next: 'type again', fields: ['dose'] });
    expect(finishVisit(read({ water_text: '2' }), { ...visit(), answers: ANSWERS })).toEqual({ next: 'blocked' });
  });
});

describe('what the phone sends', () => {
  it('is used only in the exact shape', () => {
    const sent = { ...visit(), answers: ANSWERS };
    expect(parseVisit(JSON.parse(JSON.stringify(sent)))).toEqual(sent);
    expect(parseVisit(visit())).toEqual(visit());
  });

  it.each([
    null,
    {},
    { ...visit(), row: -1 },
    { ...visit(), row: 0.5 },
    { ...visit(), typings: [{ ...RIGHT, dose: 200 }] },
    { ...visit(), typings: [{ ...RIGHT, dose: '1'.repeat(201) }] },
    { ...visit(), typings: Array(21).fill(RIGHT) },
    { ...visit(), strengths: [{ choice: 'yes' }] },
    { ...visit(), strengths: Array(21).fill(matches) },
    { ...visit(), answers: { ...ANSWERS, colour: undefined } },
    { ...visit(), answers: { ...ANSWERS, colour: { choice: 'not active' } } },
    { ...visit(), answers: { ...ANSWERS, isGearListComplete: 'yes' } },
  ])('is refused otherwise: %j', (input) => {
    expect(parseVisit(input)).toBeNull();
  });
});

describe('the amount for one tank', () => {
  const [english] = offeredLanguages();
  const tank = (litres: number, perAcre: number | null = null, use: object = {}, typed: Partial<typeof RIGHT> = {}) => {
    const step = finishVisit(read(use), { ...visit({ typings: [{ ...RIGHT, ...typed }] }), answers: ANSWERS });
    if (step.next !== 'done' || !english) throw new Error(JSON.stringify(step));
    return tankFor(step.label, { litres, perAcre }, english);
  };

  it('asks about the number of tanks first, when the label prints one amount of water', () => {
    expect(tank(15)).toEqual({ kind: 'ask', text: "With a 15 litre tank, the label's water comes to about 13.5 tanks for one acre. Will you use about that many?", tanks: 13.5, working: null });
  });

  it('gives the amount after a yes, with the working', () => {
    expect(tank(15, 13.5)).toEqual({ kind: 'amount', text: 'Put 6 g of the product in one tank of 15 litres. The label prints a range, and this uses the lower number.', tanks: 13.5, working: { byArea: 5.99, byWater: 6, unit: 'g' } });
  });

  it('asks how many tanks when the label prints a range of water', () => {
    expect(tank(15, null, { water_text: '500-1000' }, { water: '500-1000 L' })).toEqual({ kind: 'count', text: FIXED_TEXT.countTanks.en, tanks: null, working: null });
  });

  it('says that the area was not checked for a dose in water', () => {
    const inWater = { formulation_dose_text: '10', ai_dose_text: '0.5', area_basis: 'per 10 litre water', waiting_period_text: '14' };
    expect(tank(15, null, inWater, { dose: '10 g', basis: 'per 10 litres of water' })).toMatchObject({ kind: 'amount', working: { byArea: null, byWater: 15, unit: 'g' } });
  });

  it.each([
    ['a tank that is not for the back', 200, 1, 'backpackOnly'],
    ['much less water than the label', 15, 5, 'differentWater'],
  ] as const)('gives no number, and says why, for %s', (_, litres, perAcre, why) => {
    expect(tank(litres, perAcre)).toEqual({ kind: 'no amount', text: FIXED_TEXT[why].en, tanks: perAcre, working: null });
  });

  it('gives no number when water was not printed', () => {
    expect(tank(15, 13, { water_text: 'wet treatment' }, { water: 'wet treatment' })).toMatchObject({ kind: 'no amount', text: FIXED_TEXT.noAmount.en });
  });

  it('is accepted from the phone only as numbers', () => {
    expect(parseVisit({ ...visit(), tank: { litres: 15, perAcre: null } })?.tank).toEqual({ litres: 15, perAcre: null });
    for (const wrong of [{ litres: '15', perAcre: null }, { litres: 15 }, { litres: Infinity, perAcre: null }, { litres: 15, perAcre: 'two' }]) expect(parseVisit({ ...visit(), tank: wrong })).toBeNull();
  });
});

describe('what is spoken', () => {
  const [english] = offeredLanguages();
  const spoken = (what: Parameters<typeof spokenFor>[1], use: object = {}, pack: object = {}) => {
    const step = finishVisit(read(use, pack), { ...visit(), answers: ANSWERS });
    if (step.next !== 'done' || !english) throw new Error(JSON.stringify(step));
    return spokenFor(step.label, what, english);
  };
  const words = (parts: Speech[]) => parts.map(({ text }) => text).join(' ');

  it('sums up the danger, the gear and the waiting period, and says that the voice is AI', () => {
    expect(words(spoken('summary'))).toBe(
      'The diamond on the label is blue: moderately toxic. The label says: DANGER. Cover your skin, eyes, nose and mouth. The label also says: Rubber gloves. For Brinjal, against Borer: wait 14 days between the last spray and the harvest. This voice is made by AI.',
    );
  });

  it('keeps a complete summary short enough for 20 seconds', () => {
    expect(words(spoken('summary', {}, { protective_gear: ['Rubber gloves', 'Face mask'] })).length).toBeLessThanOrEqual(300);
  });

  it('says one section when asked for one, and only ever a real Speech', () => {
    expect(words(spoken('dose'))).toBe('For Brinjal, against Borer: 200 to 300 g of the product per hectare.');
    expect([...spoken('summary'), ...spoken('storage')].every((part) => Speech.isReal(part))).toBe(true);
  });
});
