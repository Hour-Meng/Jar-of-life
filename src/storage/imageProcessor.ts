import type { JarPhoto } from '../types/jar';

const MAX_FULL_EDGE = 1200;
const THUMB_SIZE = 256;

function encodeCanvas(canvas: HTMLCanvasElement, quality: number): string {
  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp')) {
    return webp;
  }
  return canvas.toDataURL('image/jpeg', quality);
}

function loadImageFromFile(file: File): Promise<{ width: number; height: number; draw: (ctx: CanvasRenderingContext2D, dx: number, dy: number, dw: number, dh: number) => void; cleanup: () => void }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        draw: (ctx, dx, dy, dw, dh) => ctx.drawImage(img, dx, dy, dw, dh),
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode the selected image file. Please choose a valid PNG, JPEG, or WebP photograph.'));
    };
    img.src = objectUrl;
  });
}

/**
 * Downscales and compresses user-selected photographs directly in the browser
 * so a full 365-day visual jar fits comfortably inside IndexedDB without cloud storage.
 */
export async function processUploadedPhoto(file: File, altText?: string): Promise<JarPhoto> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files (JPEG, PNG, WebP, AVIF, GIF) can be placed in the jar.');
  }

  const loaded = await loadImageFromFile(file);
  try {
    const srcW = Math.max(1, loaded.width);
    const srcH = Math.max(1, loaded.height);
    const scale = Math.min(1, MAX_FULL_EDGE / Math.max(srcW, srcH));
    const outW = Math.max(1, Math.round(srcW * scale));
    const outH = Math.max(1, Math.round(srcH * scale));

    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = outW;
    fullCanvas.height = outH;
    const fullCtx = fullCanvas.getContext('2d');
    if (!fullCtx) throw new Error('Canvas 2D context is unavailable in this browser.');
    fullCtx.drawImage(
      (() => {
        const tmp = document.createElement('canvas');
        tmp.width = srcW;
        tmp.height = srcH;
        const tctx = tmp.getContext('2d');
        if (tctx) loaded.draw(tctx, 0, 0, srcW, srcH);
        return tmp;
      })(),
      0,
      0,
      outW,
      outH,
    );
    const dataUrl = encodeCanvas(fullCanvas, 0.84);

    // Square center-cropped thumbnail for crisp 3D Polaroid textures
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = THUMB_SIZE;
    thumbCanvas.height = THUMB_SIZE;
    const thumbCtx = thumbCanvas.getContext('2d');
    if (!thumbCtx) throw new Error('Canvas 2D context is unavailable.');

    const side = Math.min(outW, outH);
    const sx = (outW - side) / 2;
    const sy = (outH - side) / 2;
    thumbCtx.drawImage(fullCanvas, sx, sy, side, side, 0, 0, THUMB_SIZE, THUMB_SIZE);
    const thumbUrl = encodeCanvas(thumbCanvas, 0.78);

    const cleanedName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim();
    return {
      id: `photo-${crypto.randomUUID()}`,
      dataUrl,
      thumbUrl,
      alt: (altText && altText.trim()) || (cleanedName ? `Captured memory: ${cleanedName}` : 'Daily jar photograph'),
      width: outW,
      height: outH,
    };
  } finally {
    loaded.cleanup();
  }
}
