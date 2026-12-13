import { parse } from 'exifr';

const mebibyte = 1_048_576;
const maxSourceMiB = 55;
const maxSourceBytes = maxSourceMiB * mebibyte;
const jpegQuality = 0.92;
const longEdge = 2560;
export async function prepare(file: File) {
  if (file.type === 'image/svg+xml' || file.size > maxSourceBytes) {
    throw new Error('Formato o dimensioni non supportati.');
  }
  const exif = await parse(file, ['DateTimeOriginal', 'CreateDate']).catch(() => null);
  const day = exif?.DateTimeOriginal ?? exif?.CreateDate;
  const captured =
    day instanceof Date && Number.isFinite(day.valueOf())
      ? day
      : new Date(file.lastModified || Date.now());
  const date = [captured.getFullYear(), captured.getMonth() + 1, captured.getDate()]
    .map((n) => String(n).padStart(2, '0'))
    .join('-');

  // Render one photo at a time. The browser applies orientation and discards GPS and other EXIF.
  const source = URL.createObjectURL(file);
  const canvas = document.createElement('canvas');
  try {
    const img = new Image();
    img.src = source;
    await img.decode().catch(() => {
      throw new Error('Formato non leggibile. Prova una foto JPEG o PNG.');
    });
    const factor = Math.min(1, longEdge / Math.max(img.naturalWidth, img.naturalHeight));
    canvas.width = Math.max(1, Math.round(img.naturalWidth * factor));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * factor));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', jpegQuality),
    );
    if (!blob) {
      throw new Error('Impossibile preparare la foto.');
    }
    return { date, blob };
  } finally {
    URL.revokeObjectURL(source);
    canvas.width = canvas.height = 0;
  }
}
