import { z } from 'zod';

/** Whatever Extract returns is untrusted. Unknown keys, such as confidence, are dropped here. */
const text = z.string().nullish().transform((value) => value ?? null);

const RowSchema = z.object({
  crop: text,
  pest: text,
  ai_dose_text: text,
  formulation_dose_text: text,
  water_text: text,
  area_basis: text,
  waiting_period_text: text,
  reentry_period_text: text,
});

const IngredientSchema = z.object({ name: text, strength_text: text });

const list = <T extends z.ZodType>(item: T) => z.array(item).nullish().transform((value) => value ?? []);

const ReadingSchema = z.object({
  brand_name: text,
  active_ingredients: list(IngredientSchema),
  formulation: text,
  registration_number: text,
  manufacturer: text,
  signal_word: text,
  triangle_colour: z
    .enum(['red', 'yellow', 'blue', 'green', 'not_visible'])
    .nullish()
    .transform((colour) => (colour === 'not_visible' ? null : (colour ?? null))),
  uses: list(RowSchema),
  protective_gear: list(z.string()),
  poisoning_symptoms: text,
  first_aid: text,
  antidote: text,
  storage_disposal: text,
  batch_number: text,
  manufacture_date: text,
  expiry_date: text,
});

/** Units are often printed only once, above the column. */
const HeadingsSchema = z.object({
  heading_ai_dose: text,
  heading_formulation_dose: text,
  heading_water: text,
  heading_waiting_period: text,
  heading_reentry_period: text,
  heading_area: text,
});

export type Row = z.infer<typeof RowSchema>;
export type Ingredient = z.infer<typeof IngredientSchema>;
/** What the AI read. Nobody has checked any of it. */
export type Reading = z.infer<typeof ReadingSchema>;

/** Null if the shape is wrong. Never repaired. */
export function parseReading(input: unknown): Reading | null {
  const result = ReadingSchema.safeParse(input);
  return result.success ? result.data : null;
}

type Headings = Record<'ai' | 'formulation' | 'water' | 'waiting' | 'reentry', string | null>;

type Label = { reading: Reading; headings: Headings };
/** The reading with its column headings. A row without its own area gets the one printed above the column. */
export function parseLabel(input: unknown): Label | null {
  const reading = parseReading(input);
  const { data } = HeadingsSchema.safeParse(input);
  if (!reading || !data) return null;
  return {
    reading: { ...reading, uses: reading.uses.map((row) => ({ ...row, area_basis: row.area_basis?.trim() ? row.area_basis : data.heading_area })) },
    headings: {
      ai: data.heading_ai_dose,
      formulation: data.heading_formulation_dose,
      water: data.heading_water,
      waiting: data.heading_waiting_period,
      reentry: data.heading_reentry_period,
    },
  };
}

const NOTHING = /^nothing printed$|^not (?:mentioned|visible|printed)\.?$/i;
/** Null for a blank, and for words that only say that nothing is printed. */
export const printed = (text: string | null): string | null => (text?.trim() && !NOTHING.test(text.trim()) ? text.trim() : null);

/** Also null for a dash, "none" or "nil". Those are answers for a pack, but in a table cell they are printed words. */
export const statement = (text: string | null): string | null => (/^(?:none|nil|n\/?a|not (?:applicable|available|given)|\p{P}+)\.?$/iu.test(text?.trim() ?? '') ? null : printed(text));

/** The photo of the table and the photo of the front, as one reading. A person still confirms every field against the photos. */
export function withFront(table: Label, front: Label): Label {
  const [a, b] = [front.reading, table.reading];
  const isNew = (item: string, index: number, all: string[]): boolean => all.findIndex((other) => other.trim().toLowerCase() === item.trim().toLowerCase()) === index;
  return {
    headings: table.headings,
    reading: {
      ...b,
      brand_name: a.brand_name ?? b.brand_name,
      active_ingredients: a.active_ingredients.length > 0 ? a.active_ingredients : b.active_ingredients,
      formulation: a.formulation ?? b.formulation,
      signal_word: a.signal_word ?? b.signal_word,
      triangle_colour: a.triangle_colour ?? b.triangle_colour,
      protective_gear: [...b.protective_gear, ...a.protective_gear].filter(isNew),
      storage_disposal: b.storage_disposal ?? a.storage_disposal,
    },
  };
}
