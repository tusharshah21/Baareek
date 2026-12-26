import type { Language } from 'label-core';
import type { z } from 'zod';
import { SarvamError } from './client.ts';

export const LOCALE: Record<Language, string> = { en: 'en-IN', hi: 'hi-IN', te: 'te-IN' };

/** Every reply is untrusted. A wrong shape is refused, never repaired. */
export function check<T>(schema: z.ZodType<T>, reply: unknown, from: string): T {
  const { data, success } = schema.safeParse(reply);
  if (!success) throw new SarvamError('bad reply', null, `The reply from ${from} has the wrong shape.`);
  return data;
}
