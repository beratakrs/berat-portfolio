import type { NormalizedRect, PerspectiveCorners } from '../types';

const THUMBNAIL_MAX_PX = 420;
const MAX_WARP_DIMENSION = 2400;

/**
 * Decodes an image Blob respecting EXIF orientation.
 */
export async function decodeImageBlob(
  blob: Blob
): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(blob, {
        imageOrientation: 'from-image',
      });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close(),
      };
    } catch {
      // Fallback to HTMLImageElement
    }
  }

  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Görsel okunamadı'));
      el.src = objectUrl;
    });
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      close: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export function canvasToImageBlob(
  canvas: HTMLCanvasElement,
  mimeType = 'image/jpeg',
  quality = 0.92
): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Görsel oluşturulamadı'));
      },
      mimeType,
      quality
    );
  });
}

/**
 * Applies a fast, adaptive Black & White "Scanned Document" filter in-place on a canvas.
 * Uses an O(W*H) integral image (summed-area table) to normalize uneven paper lighting,
 * turning dim/yellow/gray paper backgrounds clean white while keeping text crisp black.
 */
export function applyDocumentFilterToCanvas(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  const width = canvas.width;
  const height = canvas.height;
  if (width <= 0 || height <= 0) return;

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const totalPixels = width * height;

  // 1. Grayscale luminance buffer
  const gray = new Uint8Array(totalPixels);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    // Rec. 601 luminance
    gray[p] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
  }

  // 2. Integral image for O(1) local window mean
  const stride = width + 1;
  const integral = new Float64Array((height + 1) * stride);
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    const rowOffset = (y + 1) * stride;
    const prevRowOffset = y * stride;
    const grayRowOffset = y * width;
    for (let x = 0; x < width; x++) {
      rowSum += gray[grayRowOffset + x];
      integral[rowOffset + x + 1] = integral[prevRowOffset + x + 1] + rowSum;
    }
  }

  // Adaptive radius proportional to image size (works cleanly on both thumbnails and full-res)
  const radius = Math.max(10, Math.min(48, Math.round(Math.min(width, height) * 0.035)));

  // 3. Adaptive normalization + crisp contrast curve
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height - 1, y + radius);
    const r0 = y0 * stride;
    const r1 = (y1 + 1) * stride;
    const grayRowOffset = y * width;

    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width - 1, x + radius);

      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        integral[r1 + x1 + 1] -
        integral[r0 + x1 + 1] -
        integral[r1 + x0] +
        integral[r0 + x0];
      const localMean = sum / area;

      const lum = gray[grayRowOffset + x];
      let outVal: number;

      // Preserve genuinely dark solid ink / dark stamps
      if (localMean < 42 && lum < 52) {
        outVal = Math.max(10, Math.round(lum * 0.45));
      } else {
        // Normalize pixel relative to local paper brightness
        const ratio = lum / Math.max(localMean, 24);
        // Clean paper (>= 0.91) -> pure white; ink (<= 0.62) -> crisp dark charcoal/black
        if (ratio >= 0.91) {
          outVal = 255;
        } else if (ratio <= 0.60) {
          outVal = 12;
        } else {
          const t = (ratio - 0.60) / (0.91 - 0.60);
          // Smooth contrast boost while keeping anti-aliased text edges readable
          const curved = Math.pow(t, 1.35);
          outVal = Math.round(12 + curved * 243);
        }
      }

      const idx = (grayRowOffset + x) * 4;
      data[idx] = outVal;
      data[idx + 1] = outVal;
      data[idx + 2] = outVal;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

/**
 * Generates a lightweight thumbnail Object URL from a source image Blob,
 * optionally applying the Black & White Document Mode filter.
 */
export async function generatePreviewFromBlob(
  blob: Blob,
  isDocumentMode: boolean
): Promise<{ previewUrl: string; width: number; height: number }> {
  const decoded = await decodeImageBlob(blob);
  try {
    const scale = Math.min(
      1,
      THUMBNAIL_MAX_PX / Math.max(decoded.width, decoded.height, 1)
    );
    const thumbW = Math.max(1, Math.round(decoded.width * scale));
    const thumbH = Math.max(1, Math.round(decoded.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = thumbW;
    canvas.height = thumbH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Önizleme oluşturulamadı');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, thumbW, thumbH);
    ctx.drawImage(decoded.source, 0, 0, thumbW, thumbH);

    if (isDocumentMode) {
      applyDocumentFilterToCanvas(canvas);
    }

    const thumbBlob = await canvasToImageBlob(canvas, 'image/jpeg', 0.8);
    canvas.width = 0;
    canvas.height = 0;

    return {
      previewUrl: URL.createObjectURL(thumbBlob),
      width: decoded.width,
      height: decoded.height,
    };
  } finally {
    decoded.close();
  }
}

/**
 * Crops an image Blob to the given normalized rectangle [0..1] at full resolution.
 */
export async function cropImageRect(
  sourceBlob: Blob,
  rect: NormalizedRect
): Promise<{ blob: Blob; width: number; height: number }> {
  const decoded = await decodeImageBlob(sourceBlob);
  try {
    const sx = Math.max(0, Math.round(rect.x * decoded.width));
    const sy = Math.max(0, Math.round(rect.y * decoded.height));
    const sw = Math.max(
      1,
      Math.min(decoded.width - sx, Math.round(rect.width * decoded.width))
    );
    const sh = Math.max(
      1,
      Math.min(decoded.height - sy, Math.round(rect.height * decoded.height))
    );

    const canvas = document.createElement('canvas');
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Kırpma canvas oluşturulamadı');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, sw, sh);
    ctx.drawImage(decoded.source, sx, sy, sw, sh, 0, 0, sw, sh);

    const blob = await canvasToImageBlob(canvas, 'image/jpeg', 0.94);
    canvas.width = 0;
    canvas.height = 0;

    return { blob, width: sw, height: sh };
  } finally {
    decoded.close();
  }
}

/**
 * Solves an 8x8 linear system A*x = b using Gaussian elimination with partial pivoting.
 */
function solveLinearSystem8(A: number[][], b: number[]): number[] {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    // Partial pivot
    let maxRow = col;
    let maxAbs = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(M[r][col]);
      if (val > maxAbs) {
        maxAbs = val;
        maxRow = r;
      }
    }

    if (maxRow !== col) {
      const tmp = M[col];
      M[col] = M[maxRow];
      M[maxRow] = tmp;
    }

    const pivot = M[col][col];
    if (Math.abs(pivot) < 1e-12) {
      throw new Error('Geçersiz perspektif köşeleri');
    }

    for (let c = col; c <= n; c++) {
      M[col][c] /= pivot;
    }

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      if (factor === 0) continue;
      for (let c = col; c <= n; c++) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  return M.map((row) => row[n]);
}

/**
 * Computes the 3x3 projective homography matrix mapping 4 destination rectangle
 * points (u, v) to 4 source quadrilateral points (x, y).
 */
function computeHomography(
  dstPts: [number, number][],
  srcPts: [number, number][]
): number[] {
  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const [u, v] = dstPts[i];
    const [x, y] = srcPts[i];

    A.push([u, v, 1, 0, 0, 0, -u * x, -v * x]);
    b.push(x);

    A.push([0, 0, 0, u, v, 1, -u * y, -v * y]);
    b.push(y);
  }

  const h = solveLinearSystem8(A, b);
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
}

/**
 * Performs a mathematical 4-corner perspective warp (homography + bilinear sampling)
 * completely client-side with zero heavy dependencies.
 */
export async function warpPerspectiveImage(
  sourceBlob: Blob,
  corners: PerspectiveCorners
): Promise<{ blob: Blob; width: number; height: number }> {
  const decoded = await decodeImageBlob(sourceBlob);
  try {
    const srcW = decoded.width;
    const srcH = decoded.height;

    // Draw source onto offscreen canvas to read pixels
    const srcCanvas = document.createElement('canvas');
    srcCanvas.width = srcW;
    srcCanvas.height = srcH;
    const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
    if (!srcCtx) throw new Error('Kaynak canvas oluşturulamadı');
    srcCtx.drawImage(decoded.source, 0, 0, srcW, srcH);
    const srcImageData = srcCtx.getImageData(0, 0, srcW, srcH);
    const srcData = srcImageData.data;

    // Source corners in pixel coordinates: TL, TR, BR, BL
    const srcPts: [number, number][] = corners.map((c) => [
      c.x * srcW,
      c.y * srcH,
    ]);

    const dist = (a: [number, number], b: [number, number]) =>
      Math.hypot(a[0] - b[0], a[1] - b[1]);

    const topW = dist(srcPts[0], srcPts[1]);
    const bottomW = dist(srcPts[3], srcPts[2]);
    const leftH = dist(srcPts[0], srcPts[3]);
    const rightH = dist(srcPts[1], srcPts[2]);

    let outW = Math.max(16, Math.round(Math.max(topW, bottomW)));
    let outH = Math.max(16, Math.round(Math.max(leftH, rightH)));

    // Cap output dimension gently for mobile Safari memory safety
    const maxDim = Math.max(outW, outH);
    if (maxDim > MAX_WARP_DIMENSION) {
      const ratio = MAX_WARP_DIMENSION / maxDim;
      outW = Math.max(16, Math.round(outW * ratio));
      outH = Math.max(16, Math.round(outH * ratio));
    }

    const dstPts: [number, number][] = [
      [0, 0],
      [outW - 1, 0],
      [outW - 1, outH - 1],
      [0, outH - 1],
    ];

    const H = computeHomography(dstPts, srcPts);
    const [h0, h1, h2, h3, h4, h5, h6, h7] = H;

    const dstCanvas = document.createElement('canvas');
    dstCanvas.width = outW;
    dstCanvas.height = outH;
    const dstCtx = dstCanvas.getContext('2d');
    if (!dstCtx) throw new Error('Hedef canvas oluşturulamadı');

    const dstImageData = dstCtx.createImageData(outW, outH);
    const dstData = dstImageData.data;

    const maxSrcX = srcW - 1;
    const maxSrcY = srcH - 1;

    // Inverse projective warp with bilinear interpolation
    for (let dy = 0; dy < outH; dy++) {
      const h1y_h2 = h1 * dy + h2;
      const h4y_h5 = h4 * dy + h5;
      const h7y_1 = h7 * dy + 1;
      const dstRowOffset = dy * outW;

      for (let dx = 0; dx < outW; dx++) {
        const denom = h6 * dx + h7y_1;
        const sx = (h0 * dx + h1y_h2) / denom;
        const sy = (h3 * dx + h4y_h5) / denom;

        const outIdx = (dstRowOffset + dx) * 4;

        if (sx < 0 || sy < 0 || sx > maxSrcX || sy > maxSrcY) {
          dstData[outIdx] = 255;
          dstData[outIdx + 1] = 255;
          dstData[outIdx + 2] = 255;
          dstData[outIdx + 3] = 255;
          continue;
        }

        const x0 = Math.floor(sx);
        const y0 = Math.floor(sy);
        const x1 = Math.min(x0 + 1, maxSrcX);
        const y1 = Math.min(y0 + 1, maxSrcY);

        const fx = sx - x0;
        const fy = sy - y0;
        const w00 = (1 - fx) * (1 - fy);
        const w10 = fx * (1 - fy);
        const w01 = (1 - fx) * fy;
        const w11 = fx * fy;

        const i00 = (y0 * srcW + x0) * 4;
        const i10 = (y0 * srcW + x1) * 4;
        const i01 = (y1 * srcW + x0) * 4;
        const i11 = (y1 * srcW + x1) * 4;

        dstData[outIdx] =
          srcData[i00] * w00 +
          srcData[i10] * w10 +
          srcData[i01] * w01 +
          srcData[i11] * w11;
        dstData[outIdx + 1] =
          srcData[i00 + 1] * w00 +
          srcData[i10 + 1] * w10 +
          srcData[i01 + 1] * w01 +
          srcData[i11 + 1] * w11;
        dstData[outIdx + 2] =
          srcData[i00 + 2] * w00 +
          srcData[i10 + 2] * w10 +
          srcData[i01 + 2] * w01 +
          srcData[i11 + 2] * w11;
        dstData[outIdx + 3] = 255;
      }
    }

    dstCtx.putImageData(dstImageData, 0, 0);
    const blob = await canvasToImageBlob(dstCanvas, 'image/jpeg', 0.94);

    srcCanvas.width = 0;
    srcCanvas.height = 0;
    dstCanvas.width = 0;
    dstCanvas.height = 0;

    return { blob, width: outW, height: outH };
  } finally {
    decoded.close();
  }
}
