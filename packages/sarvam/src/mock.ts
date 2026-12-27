/**
 * A stand-in for Sarvam, for tests and for `--mock`. No network and no cost.
 * The shapes come from replies saved in Phase 1. The product, the values and the ids are made up.
 */
const JOB = '00000000-0000-7000-8000-000000000001';
const WHOLE_TABLE = [0.017, 0.094, 0.984, 0.24];

const source = (box?: number[]) => ({ page_num: 1, document_id: JOB, filename: 'label.png', ...(box && { bbox_norm: box }), region_norm: WHOLE_TABLE });
const found = (box?: number[]) => ({ confidence: 1, sources: [source(box)] });
/** Phase 1: a field that was not read came back with confidence 1, not 0 as the docs say. */
const NOT_FOUND = { confidence: 1, sources: [] };

const ROWS = [
  { crop: 'Brinjal', pest: 'Borer', ai_dose_text: '10-15', formulation_dose_text: '200-300', water_text: '500', area_basis: 'HA', waiting_period_text: '14', reentry_period_text: null },
  { crop: 'Chilli', pest: 'Thrips', ai_dose_text: '25-50', formulation_dose_text: '500 1000', water_text: '500', area_basis: 'HA', waiting_period_text: '7', reentry_period_text: null },
];
const COLUMNS = ['crop', 'pest', 'ai_dose_text', 'formulation_dose_text', 'water_text', 'waiting_period_text'];

const rowAnnotation = (row: (typeof ROWS)[number], index: number) =>
  Object.fromEntries(
    Object.entries(row).map(([field, value]) => {
      const column = COLUMNS.indexOf(field);
      const top = 0.15 + index * 0.02;
      return [field, value === null ? NOT_FOUND : found(column < 0 ? undefined : [column * 0.15 + 0.04, top, column * 0.15 + 0.12, top + 0.006])];
    }),
  );

export const EXTRACT_REPLY = {
  job_id: JOB,
  type: 'extract',
  status: 'completed',
  usage: { pages_total: 1, pages_processed: 1, pages_succeeded: 1, pages_failed: 0, pages_discarded: 0 },
  result: {
    brand_name: 'Testkill',
    active_ingredients: [{ name: 'Testin', strength_text: '5% w/w' }],
    formulation: 'SG',
    registration_number: null,
    manufacturer: null,
    signal_word: null,
    triangle_colour: 'not_visible',
    uses: ROWS,
    heading_ai_dose: 'g',
    heading_formulation_dose: 'g',
    heading_water: 'Litre',
    heading_waiting_period: 'days',
    heading_reentry_period: null,
    heading_area: 'HA',
    protective_gear: ['Rubber gloves', 'Face mask'],
    poisoning_symptoms: null,
    first_aid: null,
    antidote: null,
    storage_disposal: 'Keep away from food.',
    batch_number: null,
    manufacture_date: null,
    expiry_date: null,
  },
  annotations: { brand_name: NOT_FOUND, uses: ROWS.map(rowAnnotation) },
};

export const CLEF_REPLY = {
  model: 'clef',
  answers: {
    readable: { type: 'noul', noul: 0.8988 },
    problem: { type: 'choice', choice: 'none', confidence: 0.9202, probabilities: { none: 0.9468, blurry: 0.0315, dark: 0.0217 } },
    side: { type: 'choice', choice: 'leaflet', confidence: 0.9233, probabilities: { front_label: 0.0365, leaflet: 0.9489, other: 0.0146 } },
  },
  usage: { input_tokens: 1520, output_tokens: 0 },
};

/** The start of an MP3 file, with no sound in it. */
export const BULBUL_REPLY = { request_id: JOB, audios: ['//OEwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='] };

/** A question about the dose, with no risk. Give it for `/v2/systemone` when Prism is asked, because Clef has the same path. */
export const PRISM_REPLY = {
  model: 'sarvam-prism',
  answers: {
    emergency: { type: 'noul', noul: 0.02 },
    distress: { type: 'noul', noul: 0.01 },
    harmful: { type: 'noul', noul: 0.05 },
    topic: { type: 'choice', choice: 'dose', confidence: 0.95, probabilities: { dose: 0.96, water: 0.04 } },
  },
  usage: { input_tokens: 900, output_tokens: 0 },
};

const REPLIES: Record<string, unknown> = {
  '/speech-to-text': { request_id: JOB, transcript: 'How much should I use?', language_code: 'en-IN' },
  '/translate': { request_id: JOB, translated_text: 'How much should I use?', source_language_code: 'hi-IN' },
  '/v2/chat/completions': { choices: [{ index: 0, message: { role: 'assistant', content: 'Keep it away from food.' }, finish_reason: 'stop' }], usage: { prompt_tokens: 120, completion_tokens: 12 } },
  '/v2/systemone': CLEF_REPLY,
  '/text-to-speech': BULBUL_REPLY,
  '/doc-ai/v1/job/extract': { job_id: JOB, status: 'pending', run_id: JOB },
  [`/doc-ai/v1/job/${JOB}/status`]: { job_id: JOB, status: 'completed', usage: EXTRACT_REPLY.usage },
  [`/doc-ai/v1/job/${JOB}/results`]: EXTRACT_REPLY,
};

export type MockRequest = { path: string; init: RequestInit };

/** Give it to `new Sarvam({ fetch })`. `change` replaces the reply to a path; a list is given out in order. */
export function mockSarvam(change: Record<string, unknown> = {}): { fetch: typeof fetch; sent: MockRequest[] } {
  const sent: MockRequest[] = [];
  const replies = { ...REPLIES, ...change };
  return {
    sent,
    fetch: (url, init = {}) => {
      const path = new URL(url as string).pathname;
      sent.push({ path, init });
      const reply = replies[path];
      const next: unknown = Array.isArray(reply) && reply.length > 1 ? reply.shift() : Array.isArray(reply) ? reply[0] : reply;
      return Promise.resolve(next === undefined ? Response.json({ code: 'NOT_FOUND' }, { status: 404 }) : Response.json(next));
    },
  };
}

export const MOCK_JOB = `/doc-ai/v1/job/${JOB}`;
