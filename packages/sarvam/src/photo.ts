import { SarvamError } from './client.ts';

export type Photo = { bytes: Uint8Array<ArrayBuffer>; type: 'image/jpeg' | 'image/png' };

const SIGNATURES = [
  { type: 'image/jpeg', start: [0xff, 0xd8, 0xff] },
  { type: 'image/png', start: [0x89, 0x50, 0x4e, 0x47] },
] as const;

/** Goes by the bytes, because a name can say anything. */
export function photoFrom(bytes: Uint8Array<ArrayBuffer>): Photo {
  const found = SIGNATURES.find(({ start }) => start.every((byte, index) => bytes[index] === byte));
  if (!found) throw new SarvamError('refused', null, 'The photo must be a JPEG or PNG.');
  return { bytes, type: found.type };
}
