import { BlindRow } from '../src/blind.ts';
import { Speakable, type Confirmation } from '../src/gate.ts';
import { parseReading } from '../src/label.ts';
import { offeredLanguages, type ReviewedLanguage } from '../src/text.ts';

const [first] = offeredLanguages();
if (!first) throw new Error('No reviewed language.');
export const english: ReviewedLanguage = first;

/** "Testkill" is made up. Brinjal is confirmed, and Chilli is printed but not confirmed. */
export function confirmedVisit({ waiting = '14', pest = 'Borer', isGearListComplete = true }: { waiting?: string; pest?: string; isGearListComplete?: boolean | 'left out' } = {}): Speakable {
  const use = { crop: 'Brinjal', pest, formulation_dose_text: '200-300 g', water_text: '500', area_basis: 'per hectare', waiting_period_text: waiting };
  const headings = { ai: 'g', formulation: 'g', water: 'L', waiting: 'days', reentry: 'hours' };
  const reading = parseReading({ brand_name: 'Testkill', active_ingredients: [{ name: 'Testin', strength_text: '5%' }], formulation: 'SG', signal_word: 'DANGER', triangle_colour: 'blue', protective_gear: ['Rubber gloves'], storage_disposal: 'Keep locked up.', uses: [use, { ...use, crop: 'Chilli', pest: 'Thrips' }] });
  const typing = { dose: '200-300 g', basis: 'per hectare', water: '500 L', waiting: waiting === '-' ? '-' : `${waiting} days` };
  const row = reading?.uses[0];
  const blind = row && BlindRow.compare([typing], { row, headings, rejected: false }).row;
  if (!blind) throw new Error('The row was not confirmed.');
  const matches = { choice: 'matches' } as const;
  const confirmation: Confirmation = { strengths: [matches], formulation: matches, signalWord: matches, colour: matches, brand: matches, storage: matches, isGearListComplete, rows: [{ index: 0, crop: matches, pest: matches, reentry: matches, blind }] };
  const { speakable, missing } = Speakable.forVisit({ reading, headings, checks: [{ rejected: false } as never, { rejected: false } as never] }, confirmation);
  if (!speakable) throw new Error(missing.join());
  return speakable;
}
