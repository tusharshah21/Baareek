import { describe, expect, it } from 'vitest';
import { BlindRow, forBlindEntry, type BlindReading, type Typing } from '../src/blind.ts';
import type { Row } from '../src/label.ts';

const HEADINGS = { ai: 'g', formulation: 'ml', water: 'L', waiting: 'days', reentry: 'hours' };
const ROW: Row = { crop: 'Brinjal', pest: 'Borer', ai_dose_text: '10-15', formulation_dose_text: '200-300', water_text: '500', area_basis: 'per ha', waiting_period_text: '14', reentry_period_text: '24' };
const reading = (change: Partial<Row> = {}, rejected = false): BlindReading => ({ row: { ...ROW, ...change }, headings: HEADINGS, rejected });
const typing = (change: Partial<Typing> = {}): Typing => ({ dose: '200-300 ml', basis: 'per hectare', water: '500 L', waiting: '14 days', ...change });
const again = (typings: Typing[], from = reading()) => BlindRow.compare(typings, from).again;

describe('what the person sees before typing', () => {
  it('is the crop and pest, to find the row, and nothing else', () => {
    expect(forBlindEntry(ROW)).toEqual({ crop: 'Brinjal', pest: 'Borer' });
  });
});

describe('a match', () => {
  it('stands after one typing and keeps what the person typed', () => {
    const { row, again: fields } = BlindRow.compare([typing()], reading());
    expect(fields).toEqual([]);
    expect(row).toMatchObject({
      crop: 'Brinjal',
      pest: 'Borer',
      dose: { min: 200, max: 300, unit: 'ml', basis: { per: 'hectare' } },
      water: { min: 500, max: 500, basis: { per: 'hectare' } },
      waiting: { min: 14, max: 14, unit: 'day' },
    });
  });

  it.each([
    [{ dose: '200 to 300 ml' }, {}],
    [{ dose: '२००-३०० मि.ली.' }, {}],
    [{ dose: '1000 ml' }, { formulation_dose_text: '1 L' }],
    [{ basis: 'HA' }, {}],
    [{ basis: 'per 100 litres of water' }, { area_basis: '100 lit water' }],
    [{ water: '1000 litres' }, { water_text: '1 000' }],
    [{ waiting: '14 दिन' }, {}],
  ])('the same value written differently: %j', (typed, printed) => {
    expect(again([typing(typed)], reading(printed))).toEqual([]);
  });

  it('saying that no number is printed is an answer', () => {
    const { row } = BlindRow.compare([typing({ water: 'nothing printed', waiting: '-' })], reading({ water_text: 'As required', waiting_period_text: '-' }));
    expect(row).toMatchObject({ water: null, waiting: null });
  });
});

describe('a difference goes back to the photo', () => {
  it.each([
    ['dose', { dose: '200-310 ml' }],
    ['dose', { dose: '210-300 ml' }],
    ['dose', { dose: '200 ml' }],
    ['dose', { dose: '200-300 g' }],
    ['dose', { dose: '200-300 L' }],
    ['waiting', { waiting: '4 days' }],
    ['waiting', { waiting: 'nothing printed' }],
    ['water', { water: '50 L' }],
    ['water', { water: '500-600 L' }],
    ['water', { water: '500 L/acre' }],
    ['water', { water: 'nothing printed' }],
  ])('names the field %j for %j', (field, change) => {
    expect(BlindRow.compare([typing(change)], reading())).toEqual({ row: null, again: [field] });
  });

  it('names the basis, and the water that depends on it', () => {
    expect(again([typing({ basis: 'per acre' })])).toEqual(['basis', 'water']);
  });

  it('names only fields, never a value', () => {
    const wrong = typing({ dose: '1 ml', basis: 'per acre', water: '1 L', waiting: '1 day' });
    expect(BlindRow.compare([wrong], reading())).toEqual({ row: null, again: ['dose', 'basis', 'water', 'waiting'] });
  });

  it('happens for a blank or unreadable typing, however often it is repeated', () => {
    const bad = typing({ dose: '200-', basis: '', water: '', waiting: '14 weeks' });
    expect(again([bad, bad, bad])).toEqual(['dose', 'basis', 'water', 'waiting']);
    expect(again([typing({ dose: '200-300' }), typing({ dose: '200-300' })])).toEqual(['dose']);
    expect(again([typing({ water: '500' }), typing({ water: '500' })])).toEqual(['water']);
    expect(again([typing({ waiting: '24 hours' }), typing({ waiting: '24 hours' })])).toEqual(['waiting']);
  });

  it('happens before anything is typed', () => {
    expect(again([])).toEqual(['dose', 'basis', 'water', 'waiting']);
  });
});

describe('no usable reading to compare with', () => {
  it.each([
    [['dose'], { formulation_dose_text: '200-' }],
    [['dose'], { formulation_dose_text: null }],
    [['basis', 'water'], { area_basis: null }],
    [['water'], { water_text: null }],
    [['water'], { water_text: '500-' }],
    [['waiting'], { waiting_period_text: '' }],
    [['waiting'], { waiting_period_text: '24 hours' }],
  ])('goes back for %j', (fields, printed) => {
    expect(again([typing()], reading(printed))).toEqual(fields);
    expect(again([typing(), typing()], reading(printed))).toEqual([]);
  });

  it('includes every value of a rejected row, even when it matches', () => {
    expect(again([typing()], reading({}, true))).toEqual(['dose', 'basis', 'water', 'waiting']);
    expect(again([typing(), typing()], reading({}, true))).toEqual([]);
  });
});

describe('typing again', () => {
  const person = typing({ dose: '250-300 ml' });

  it('stands when the second typing is the same as the first, and keeps the typed value', () => {
    expect(BlindRow.compare([person, person], reading()).row?.dose.min).toBe(250);
  });

  it('stands when the second typing agrees with the reading', () => {
    expect(BlindRow.compare([person, typing()], reading()).row?.dose.min).toBe(200);
  });

  it('goes back again when the second typing agrees with neither', () => {
    expect(again([person, typing({ dose: '260-300 ml' })])).toEqual(['dose']);
  });

  it('counts only the same answer twice in a row', () => {
    expect(again([person, typing({ dose: '260-300 ml' }), person])).toEqual(['dose']);
    expect(again([typing({ dose: '260-300 ml' }), person, person])).toEqual([]);
  });

  it('checks the last typing, not an earlier match', () => {
    expect(again([typing(), person])).toEqual(['dose']);
  });
});

it('nothing but a comparison can make a checked row', () => {
  const { row } = BlindRow.compare([typing()], reading());
  expect(row && BlindRow.isFor(row, ROW)).toBe(true);
  expect(row && BlindRow.isFor(row, { ...ROW, crop: 'Okra' })).toBe(false);
  expect(BlindRow.isFor(Object.assign({}, row), ROW)).toBe(false);
  expect(BlindRow.isFor(Object.create(BlindRow.prototype) as object, ROW)).toBe(false);
  expect(Object.isFrozen(row)).toBe(true);
});

describe('a field that the AI could not read', () => {
  it.each([['water', 'water_text', '500 L'], ['waiting', 'waiting_period_text', '14 days']] as const)('is typed twice, and only that field: %s', (field, cell, value) => {
    const blank = reading({ [cell]: null });
    for (const text of [value, 'nothing printed']) {
      expect(again([typing({ [field]: text })], blank)).toEqual([field]);
      expect(again([typing({ [field]: text }), typing({ [field]: text })], blank)).toEqual([]);
    }
    expect(again([typing({ [field]: value }), typing({ [field]: 'nothing printed' })], blank)).toEqual([field]);
  });

  it('does not help the other fields', () => {
    const blank = reading({ water_text: null });
    expect(again([typing({ dose: '250 ml' })], blank)).toEqual(['dose', 'water']);
  });
});

describe('water that is printed for another area than the dose', () => {
  const plain = typing({ water: '500 L' });
  it.each([
    ['in the heading', { ...reading(), headings: { ...reading().headings, water: 'Water (L/acre)' } }],
    ['in the cell', reading({ water_text: '500 L/acre' })],
  ])('litres without an area never take the area of the dose: %s', (_, from) => {
    expect(again([plain], from)).toEqual(['water']);
    expect(again([plain, plain], from)).toEqual(['water']);
    expect(BlindRow.compare([typing({ water: '500 L per acre' })], from).row?.water).toEqual({ min: 500, max: 500, basis: { per: 'acre' } });
  });
  it('a person who twice says the same area is believed', () => {
    const typed = typing({ water: '500 L per hectare' });
    expect(BlindRow.compare([typed, typed], reading({ water_text: '500 L/acre' })).row?.water?.basis).toEqual({ per: 'hectare' });
  });
  it('beside a dose per litre, water without an area stays without one', () => {
    const typed = typing({ dose: '5 ml', basis: 'per 10 litres of water', water: '500 L' });
    expect(BlindRow.compare([typed, typed], reading({ water_text: '500 L/acre' })).row?.water).toEqual({ min: 500, max: 500, basis: null });
  });
});
