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

export type Row = z.infer<typeof RowSchema>;
export type Ingredient = z.infer<typeof IngredientSchema>;
/** What the AI read. Nobody has checked any of it. */
export type Reading = z.infer<typeof ReadingSchema>;

/** Null if the shape is wrong. Never repaired. */
export function parseReading(input: unknown): Reading | null {
  const result = ReadingSchema.safeParse(input);
  return result.success ? result.data : null;
}
