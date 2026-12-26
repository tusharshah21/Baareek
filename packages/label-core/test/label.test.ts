import { describe, expect, it } from 'vitest';
import { parseLabel, parseReading, withFront } from '../src/label.ts';

const row = { crop: 'Brinjal', pest: 'Borer', ai_dose_text: '10', formulation_dose_text: '200', water_text: '500', area_basis: 'HA', waiting_period_text: '3', reentry_period_text: null };

describe('parseReading', () => {
  it('keeps the printed text exactly', () => {
    const reading = parseReading({ brand_name: 'Testkill', uses: [row], protective_gear: ['Gloves'], triangle_colour: 'blue', active_ingredients: [{ name: 'Testin', strength_text: '5% w/w' }] });
    expect(reading).toMatchObject({ brand_name: 'Testkill', uses: [row], protective_gear: ['Gloves'], triangle_colour: 'blue', active_ingredients: [{ name: 'Testin', strength_text: '5% w/w' }] });
  });

  it('turns anything missing into null or an empty list', () => {
    const reading = parseReading({ uses: [{}] });
    expect(reading?.uses[0]).toEqual({ crop: null, pest: null, ai_dose_text: null, formulation_dose_text: null, water_text: null, area_basis: null, waiting_period_text: null, reentry_period_text: null });
    expect(reading).toMatchObject({ brand_name: null, active_ingredients: [], protective_gear: [], triangle_colour: null, expiry_date: null });
    expect(parseReading({})?.uses).toEqual([]);
  });

  it('drops confidence, so no later code can use it', () => {
    const reading = parseReading({ uses: [{ ...row, confidence: 0.99 }], confidence: 1 });
    expect(JSON.stringify(reading)).not.toContain('confidence');
  });

  it('treats a colour that is not visible as missing', () => {
    expect(parseReading({ triangle_colour: 'not_visible' })?.triangle_colour).toBeNull();
  });

  it.each([null, 'text', { uses: 'none' }, { uses: [{ crop: 5 }] }, { triangle_colour: 'purple' }])('refuses the wrong shape %j', (input) => {
    expect(parseReading(input)).toBeNull();
  });
});

describe('parseLabel', () => {
  const headings = { heading_ai_dose: 'g', heading_formulation_dose: '(ml)', heading_water: 'Litre', heading_waiting_period: 'days', heading_reentry_period: 'hrs', heading_area: 'HA' };

  it('keeps the units printed in the column headings exactly', () => {
    expect(parseLabel({ uses: [row], ...headings })).toEqual({
      reading: parseReading({ uses: [row] }),
      headings: { ai: 'g', formulation: '(ml)', water: 'Litre', waiting: 'days', reentry: 'hrs' },
    });
  });

  it.each([null, undefined, '', '  '])('uses the area in the heading when the row has %j', (area_basis) => {
    expect(parseLabel({ uses: [{ ...row, area_basis }], ...headings })?.reading.uses[0]?.area_basis).toBe('HA');
  });

  it('keeps the area printed in the row itself', () => {
    expect(parseLabel({ uses: [{ ...row, area_basis: 'per acre' }], ...headings })?.reading.uses[0]?.area_basis).toBe('per acre');
  });

  it('never makes up a unit that was not read', () => {
    const label = parseLabel({ uses: [{ ...row, area_basis: null }] });
    expect(label?.headings).toEqual({ ai: null, formulation: null, water: null, waiting: null, reentry: null });
    expect(label?.reading.uses[0]?.area_basis).toBeNull();
  });

  it.each([null, { uses: 'none' }, { uses: [], heading_water: 5 }])('refuses the wrong shape %j', (input) => {
    expect(parseLabel(input)).toBeNull();
  });
});

describe('withFront', () => {
  const read = (change: object) => parseLabel(change) ?? expect.fail('not read');
  const table = read({ uses: [row], heading_water: 'Litre', brand_name: 'TESTKILL', active_ingredients: [{ name: 'Testin technical', strength_text: '5.43%' }], formulation: 'SG granules', protective_gear: ['Gloves', 'Mask'], storage_disposal: 'Keep locked.' });
  const front = read({ uses: [{ ...row, crop: 'Wrong' }], heading_water: 'ml', brand_name: 'Testkill', active_ingredients: [{ name: 'Testin', strength_text: '5%' }], formulation: 'SG', signal_word: 'DANGER', triangle_colour: 'blue', protective_gear: ['gloves ', 'Boots'], storage_disposal: 'Cool place.' });

  it('takes the crop rows and their headings only from the photo of the table', () => {
    const both = withFront(table, front);
    expect(both.reading.uses).toEqual([row]);
    expect(both.headings).toEqual(table.headings);
  });

  it('takes the name, strength and danger level from the front when it has them', () => {
    expect(withFront(table, front).reading).toMatchObject({ brand_name: 'Testkill', active_ingredients: [{ name: 'Testin', strength_text: '5%' }], formulation: 'SG', signal_word: 'DANGER', triangle_colour: 'blue' });
  });

  it('keeps what the table photo had when the front has nothing', () => {
    expect(withFront(table, read({}))).toEqual(table);
  });

  it('lists each piece of protective gear once, from both photos', () => {
    expect(withFront(table, front).reading.protective_gear).toEqual(['Gloves', 'Mask', 'Boots']);
  });

  it('takes storage from the paper first, and from the front when the paper has none', () => {
    expect(withFront(table, front).reading.storage_disposal).toBe('Keep locked.');
    expect(withFront(read({}), front).reading.storage_disposal).toBe('Cool place.');
  });
});
