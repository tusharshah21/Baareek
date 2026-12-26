const text = (description: string) => ({ type: 'string', description }) as const;

/** SPEC section 10.1. A test compares the two, so change both together. */
export const SCHEMA = {
  type: 'object',
  properties: {
    brand_name: text('Brand or trade name printed largest on the pack'),
    active_ingredients: {
      type: 'array',
      description: 'Only the active ingredients. Never list fillers, solvents or other inert materials from the composition list',
      items: {
        type: 'object',
        properties: {
          name: text('Common name of the ingredient'),
          strength_text: text('Strength printed beside the product name, exactly as printed, such as 5% SC. Never the technical amount from the composition list'),
        },
      },
    },
    formulation: text('Formulation code or words, such as SL, EC, WG, WP'),
    registration_number: text('Registration number exactly as printed'),
    manufacturer: text('Name of the manufacturer'),
    signal_word: text('Signal word near the coloured diamond, exactly as printed'),
    triangle_colour: { type: 'string', enum: ['red', 'yellow', 'blue', 'green', 'not_visible'], description: 'Colour of the lower half of the diamond' },
    uses: {
      type: 'array',
      description: 'Every printed row of approved crop use. Never merge rows',
      items: {
        type: 'object',
        properties: {
          crop: text('Crop as printed'),
          pest: text('Pest, disease or weed as printed'),
          ai_dose_text: text('Active ingredient (A.I.) dose from the A.I. column only, exactly as printed. Never the formulation dose'),
          formulation_dose_text: text('Formulation (product) dose from the Formulation column only, exactly as printed. This is what the farmer measures. Never the A.I. dose'),
          water_text: text('Water or dilution with unit, exactly as printed'),
          area_basis: text('Area the dose is for, exactly as printed, such as per hectare'),
          waiting_period_text: text('Days between last spray and harvest, exactly as printed'),
          reentry_period_text: text('Time to wait before entering the field again after spraying, with unit, exactly as printed. Never the waiting period before harvest'),
        },
      },
    },
    heading_ai_dose: text('Only the unit printed in the heading of the A.I. dose column, exactly as printed, such as g or gm. Leave empty if that heading prints no unit'),
    heading_formulation_dose: text('Only the unit printed in the heading of the Formulation dose column, exactly as printed, such as g or ml. Leave empty if that heading prints no unit'),
    heading_water: text('Only the unit printed in the heading of the water or dilution column, exactly as printed, such as litre. Leave empty if that heading prints no unit'),
    heading_waiting_period: text('Only the unit printed in the heading of the waiting period column, exactly as printed, such as days. Leave empty if that heading prints no unit'),
    heading_reentry_period: text('Only the unit printed in the heading of the re-entry period column, exactly as printed, such as hours. Leave empty if there is no such column or unit'),
    heading_area: text('Only the area printed in the heading above the dose columns, exactly as printed, such as HA or acre. Leave empty if no area is printed there'),
    protective_gear: { type: 'array', items: { type: 'string' }, description: 'Each protective item or precaution about clothing, as printed' },
    poisoning_symptoms: text('Symptoms of poisoning, exactly as printed'),
    first_aid: text('First aid instructions, exactly as printed'),
    antidote: text('Antidote statement, exactly as printed'),
    storage_disposal: text('Storage and container disposal instructions, as printed'),
    batch_number: text('Batch number'),
    manufacture_date: text('Manufacture date exactly as printed'),
    expiry_date: text('Expiry date exactly as printed'),
  },
};

export const INSTRUCTIONS =
  'Copy text exactly as printed. Never infer, convert units, correct, or fill a value from general knowledge. Leave a field empty if it is not visible. Keep every crop and pest row separate.';
