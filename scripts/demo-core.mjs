// Shows the core logic on made-up products. No network, no AI.
import { BlindRow, calculateTank, checkTable, forBlindEntry, parseDose, parseWater, wordsFrom } from '../packages/label-core/src/index.ts';

console.log('1. Amount for one tank (SPEC section 11)');
const perHectare = { unit: 'ml', basis: 'per hectare' };
const dose = parseDose('500', perHectare).value;
const water = parseWater('500', { unit: 'L', basis: 'per hectare' }).value;
const perWater = parseDose('5 g/10 lit', { unit: 'g', basis: null }).value;
for (const [label, result] of [
  ['500 ml in 500 litres per hectare, 15 litre tank, 13.5 tanks per acre', calculateTank(dose, water, { litres: 15, perAcre: 13.5 })],
  ['The same label, 13 tanks per acre', calculateTank(dose, water, { litres: 15, perAcre: 13 })],
  ['5 g per 10 litres, 15 litre tank', calculateTank(perWater, null, { litres: 15, perAcre: null })],
]) {
  console.log(`   ${label}: ${result.amount} ${result.unit} (by area: ${result.byArea ?? 'not used'}, by water: ${result.byWater ?? 'not used'})`);
}

const headings = { ai: 'g', formulation: 'ml', water: 'L', waiting: 'days', reentry: 'hours' };
const ingredients = [{ name: 'Testin', strength_text: '5% w/w' }];
const row = { crop: 'Brinjal', pest: 'Borer', ai_dose_text: '10-15', formulation_dose_text: '200-300', water_text: '500', area_basis: 'per ha', waiting_period_text: '14', reentry_period_text: '24' };

console.log('\n2. A row with one zero too many: "Testkill 5%", 10-15 g of ingredient, but 2000-3000 ml of product');
const wrong = checkTable({ rows: [{ ...row, formulation_dose_text: '2000-3000' }], headings, ingredients }, [], wordsFrom()).rows[0];
console.log(`   Rejected: ${wrong.rejected}`);
for (const [name, { status, reason }] of Object.entries(wrong.checks)) if (status === 'failed') console.log(`   ${name}: ${reason}`);

console.log('\n3. Blind entry: the reading says 200-300 ml, the person types 20-30 ml from the photo');
const typed = { dose: '20-30 ml', basis: 'per hectare', water: '500 L', waiting: '14 days' };
const { row: confirmed, again } = BlindRow.compare([typed], { row, headings, rejected: false });
console.log(`   Shown before typing: ${Object.values(forBlindEntry(row)).join(', ')}`);
console.log(`   Confirmed: ${confirmed !== null}. Look at the photo again for: ${again.join(', ')}`);
