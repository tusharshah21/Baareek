import { describe, expect, it } from 'vitest';
import { cardFor } from '../src/card.ts';
import type { Speakable } from '../src/gate.ts';
import { FIXED_TEXT } from '../src/text.ts';
import { confirmedVisit, english } from './confirmed.ts';

const label = confirmedVisit();
const TANK = { litres: 15, perAcre: 13.5 };

describe('the picture card', () => {
  it('has four points from the confirmed row, with the amount for the tank', () => {
    const card = cardFor(label, TANK, english);
    expect(card.map(({ topic, big }) => [topic, big])).toEqual([['danger', null], ['gear', null], ['tank', '6 g'], ['waiting', '14 days']]);
    expect(card[2]?.text).toContain('Put 6 g of the product in one tank of 15 litres.');
    expect(card.map(({ text }) => text).join()).not.toContain('Chilli');
  });

  it('always has the gear minimum, also when no gear was confirmed', () => {
    for (const from of [label, confirmedVisit({ isGearListComplete: 'left out' })]) expect(cardFor(from, TANK, english)[1]?.text).toContain(FIXED_TEXT.gearMinimum.en);
  });

  it('shows the printed dose when there is no amount for a tank', () => {
    for (const tank of [undefined, { litres: 100, perAcre: null }, { litres: 15, perAcre: null }]) {
      expect(cardFor(label, tank, english)[2]).toMatchObject({ topic: 'dose', big: '200 to 300 g per hectare' });
    }
  });

  it('shows no number and asks for help when the waiting period was not found', () => {
    const card = cardFor(confirmedVisit({ waiting: '-' }), undefined, english);
    expect(card[3]).toEqual({ topic: 'waiting', big: null, text: FIXED_TEXT.noWaiting.en, needsHelp: true });
  });

  it('is empty for a copy of a label, which nobody confirmed', () => {
    expect(cardFor(Object.assign<object, Speakable>({}, label), TANK, english)).toEqual([]);
  });
});

it('shows no large number beside a crop or a pest that is not for the voice', () => {
  const [row] = label.rows;
  for (const tank of [undefined, TANK]) {
    const card = cardFor(confirmedVisit({ pest: 'Borer 500 ml' }), tank, english);
    expect(card.slice(2).map(({ big, text }) => [big, text])).toEqual([[null, FIXED_TEXT.cropNotConfirmed.en], [null, FIXED_TEXT.cropNotConfirmed.en]]);
  }
  expect(row?.pest).toBe('Borer');
});
