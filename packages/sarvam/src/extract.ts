import { parseLabel, type Language, type Table } from 'label-core';
import { z } from 'zod';
import { SarvamError, type Sarvam } from './client.ts';
import type { Photo } from './photo.ts';
import { check, LOCALE } from './reply.ts';
import { INSTRUCTIONS, SCHEMA } from './schema.ts';

/** Rupees for one page in basic mode, before GST: https://docs.sarvam.ai/doc-ai/resources/pricing */
export const EXTRACT_PRICE = 1;
const POLL_EVERY = 5000;
const LONGEST_JOB = 180_000;

const JobSchema = z.object({ job_id: z.string().regex(/^[\w-]+$/) });
const StatusSchema = z.object({ status: z.string() });
const ResultSchema = z.object({ result: z.unknown() });

const Cell = z.object({ sources: z.array(z.object({ bbox_norm: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional() })) });
const PlacesSchema = z.object({ annotations: z.object({ uses: z.array(z.record(z.string(), Cell)) }) });

export type LabelReading = NonNullable<ReturnType<typeof parseLabel>> & {
  /** Exact places only, for the same-line check. A place is a hint: some sat on the wrong word in Phase 1. */
  boxes: NonNullable<Table['boxes']>;
};

function placesOf(reply: unknown): LabelReading['boxes'] {
  const { data } = PlacesSchema.safeParse(reply);
  return (data?.annotations.uses ?? []).map((row) =>
    Object.fromEntries(
      Object.entries(row).flatMap(([field, { sources }]) => {
        const found = sources.flatMap(({ bbox_norm }) => (bbox_norm ? [bbox_norm] : []));
        return found.length === 0 ? [] : [[field, { top: Math.min(...found.map((box) => box[1])), bottom: Math.max(...found.map((box) => box[3])) }]];
      }),
    ),
  );
}

/**
 * Reads one photo of one column of a label. Nobody has checked the result.
 * https://docs.sarvam.ai/api-reference/doc-ai/job/extract
 */
export function readLabel(sarvam: Sarvam, photo: Photo, language: Language | null): Promise<LabelReading> {
  return sarvam.step('read the label', EXTRACT_PRICE, async () => {
    const form = new FormData();
    form.set('file', new Blob([photo.bytes], { type: photo.type }), photo.type === 'image/png' ? 'label.png' : 'label.jpg');
    form.set('schema', JSON.stringify(SCHEMA));
    form.set('instructions', INSTRUCTIONS);
    form.set('mode', 'basic');
    if (language) form.set('language', LOCALE[language]);
    const headers = { 'Idempotency-Key': crypto.randomUUID() };
    const { job_id } = check(JobSchema, await sarvam.request('/doc-ai/v1/job/extract', { method: 'POST', headers, body: form }), 'Extract');

    const job = `/doc-ai/v1/job/${job_id}`;
    for (let waited = 0; ; waited += POLL_EVERY) {
      const { status } = check(StatusSchema, await sarvam.request(`${job}/status`), 'Extract');
      if (status === 'completed') break;
      // One photo is one page, so a part of it means that something is missing.
      if (['failed', 'rejected', 'partially_completed'].includes(status)) {
        throw new SarvamError('job failed', null, 'Extract could not read the whole photo. Take it again, closer, one column at a time.');
      }
      if (waited >= LONGEST_JOB) throw new SarvamError('no answer', null, 'Extract took more than 3 minutes.');
      await sarvam.wait(POLL_EVERY);
    }

    const reply = await sarvam.request(`${job}/results`);
    const label = parseLabel(check(ResultSchema, reply, 'Extract').result);
    if (!label) throw new SarvamError('bad reply', null, 'The reading from Extract has the wrong shape.');
    return { value: { ...label, boxes: placesOf(reply) }, price: EXTRACT_PRICE };
  });
}
