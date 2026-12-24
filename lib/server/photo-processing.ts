import sharp from 'sharp';
import { validatedImageType } from './images';

export const MAX_PHOTO_INPUT = 5 * 1024 * 1024;
export const MAX_PHOTO_STORED = 400 * 1024;
export async function processPhoto(bytes: Uint8Array): Promise<{ bytes: Buffer; contentType: string }> {
  if (bytes.length < 1 || bytes.length > MAX_PHOTO_INPUT) {
    throw new Error('La fotografía debe pesar entre 1 byte y 5 MB.');
  }
  const contentType = await validatedImageType(bytes);
  if (!contentType) throw new Error('Fotografía inválida. Usa JPG, PNG o WebP estáticos, de máximo 4096 píxeles por lado y 16 megapíxeles.');
  try {
    const source = sharp(Buffer.from(bytes), { limitInputPixels: 16_777_216, failOn: 'warning', animated: false });
    const info = await source.metadata();
    if (!info.width || !info.height || info.width > 4096 || info.height > 4096 || (info.pages ?? 1) !== 1) {
      throw new Error('Dimensiones o animación no admitidas.');
    }
    // A fresh encoding strips EXIF/XMP/ICC and embedded thumbnails. Apply EXIF rotation first.
    for (const side of [1600, 1280, 960, 720, 480, 320]) {
      for (const quality of [82, 65, 48]) {
        let pipeline = source.clone().rotate().resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true });
        if (contentType === 'image/jpeg') pipeline = pipeline.jpeg({ quality, mozjpeg: true });
        else if (contentType === 'image/png') pipeline = pipeline.png({ compressionLevel: 9, palette: true, quality, effort: 7 });
        else pipeline = pipeline.webp({ quality, effort: 5 });
        const encoded = await pipeline.toBuffer();
        if (encoded.length > 0 && encoded.length <= MAX_PHOTO_STORED) return { bytes: encoded, contentType };
      }
    }
  } catch {
    throw new Error('No se pudo decodificar o comprimir la fotografía. Usa una imagen JPG, PNG o WebP válida.');
  }
  throw new Error('La fotografía no se pudo reducir a 400 KB. Reduce su resolución e intenta otra vez.');
}
