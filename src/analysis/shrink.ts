import { fitSize } from './flow';

/** Photo → JPEG base64 (no data: prefix), longest side ≤ 1024 px. Redrawing on a canvas drops EXIF/GPS metadata. */
export async function shrinkToBase64(blob: Blob, max = 1024, quality = 0.85): Promise<string> {
  const bmp = await createImageBitmap(blob);
  const { w, h } = fitSize(bmp.width, bmp.height, max);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d')!.drawImage(bmp, 0, 0, w, h); bmp.close();
  const out: Blob = await new Promise((ok, fail) => c.toBlob((b) => (b ? ok(b) : fail(new Error('No se pudo reducir la foto'))), 'image/jpeg', quality));
  const bytes = new Uint8Array(await out.arrayBuffer()); let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
