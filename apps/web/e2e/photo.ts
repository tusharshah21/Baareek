import type { Page } from '@playwright/test';

/** Orientation 6 (turn right) and a GPS block, as a phone writes them. */
function exif(): Buffer {
  const tiff = Buffer.alloc(56);
  tiff.write('II*\0', 0, 'latin1');
  tiff.writeUInt32LE(8, 4);
  tiff.writeUInt16LE(2, 8);
  const entry = (at: number, tag: number, type: number, count: number, value: number) => {
    tiff.writeUInt16LE(tag, at);
    tiff.writeUInt16LE(type, at + 2);
    tiff.writeUInt32LE(count, at + 4);
    tiff.writeUInt32LE(value, at + 8);
  };
  entry(10, 0x0112, 3, 1, 6);
  entry(22, 0x8825, 4, 1, 38);
  tiff.writeUInt16LE(1, 38);
  entry(40, 1, 2, 2, 'N'.charCodeAt(0));
  const body = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]);
  const head = Buffer.from([0xff, 0xe1, 0, 0]);
  head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([head, body]);
}

/** A photo as a phone camera saves it: lying on its side, with a location. */
export async function phonePhoto(page: Page, width = 4000, height = 3000): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
  const data = await page.evaluate(
    ([w, h]) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
      const pen = canvas.getContext('2d');
      if (pen) {
        pen.fillStyle = '#eee';
        pen.fillRect(0, 0, w, h);
        pen.fillStyle = '#111';
        for (let line = 0; line < 40; line += 1) pen.fillRect(w * 0.1, (h * (line + 1)) / 42, w * 0.6, h / 120);
      }
      return canvas.toDataURL('image/jpeg', 0.8).split(',')[1] ?? '';
    },
    [width, height] as const,
  );
  const jpeg = Buffer.from(data, 'base64');
  return { name: 'IMG_0001.jpg', mimeType: 'image/jpeg', buffer: Buffer.concat([jpeg.subarray(0, 2), exif(), jpeg.subarray(2)]) };
}

/** Width and height from the bytes of a JPEG. */
export function sizeOf(jpeg: Buffer): { width: number; height: number } {
  for (let at = 2; at < jpeg.length; at += 2 + jpeg.readUInt16BE(at + 2)) {
    const marker = jpeg[at + 1] ?? 0;
    if (marker >= 0xc0 && marker <= 0xc2) return { height: jpeg.readUInt16BE(at + 5), width: jpeg.readUInt16BE(at + 7) };
  }
  throw new Error('No size in this JPEG.');
}

/** Keeps the bytes of every photo that the page sends. Playwright cannot see files inside a form. */
export async function keepSentPhotos(page: Page): Promise<() => Promise<Buffer[]>> {
  await page.addInitScript(() => {
    const kept: Promise<string>[] = [];
    const send = window.fetch.bind(window);
    Object.assign(window, { kept });
    window.fetch = (url, init) => {
      const photo = init?.body instanceof FormData ? init.body.get('photo') : null;
      if (photo instanceof Blob) {
        kept.push(photo.arrayBuffer().then((bytes) => btoa(Array.from(new Uint8Array(bytes), (byte) => String.fromCharCode(byte)).join(''))));
      }
      return send(url, init);
    };
  });
  return async () => (await page.evaluate(() => Promise.all((window as unknown as { kept: Promise<string>[] }).kept))).map((one) => Buffer.from(one, 'base64'));
}

export async function takePhoto(page: Page): Promise<void> {
  await page.locator('input[capture]').setInputFiles(await phonePhoto(page));
}
