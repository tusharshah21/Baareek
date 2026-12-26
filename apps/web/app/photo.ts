/** Long enough to keep small print readable. The size limit is what the server and its host accept. */
const LONGEST_SIDE = 3000;
const MOST_BYTES = 4_000_000;

export type Picture = { blob: Blob; url: string };

/** Upright, small enough to send, and drawn again, so nothing stays of the original file: no location, no phone model. Null if it is not a photo. */
export async function prepare(file: Blob): Promise<Picture | null> {
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return null;
  const scale = Math.min(1, LONGEST_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  for (const quality of [0.9, 0.75, 0.6]) {
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/jpeg', quality);
    });
    if (blob && blob.size <= MOST_BYTES) return { blob, url: URL.createObjectURL(blob) };
  }
  return null;
}
