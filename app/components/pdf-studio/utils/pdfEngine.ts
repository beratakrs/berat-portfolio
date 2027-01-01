import {
  PDFDocument,
  StandardFonts,
  degrees,
  rgb,
  type PDFImage,
  type PDFPage,
} from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import type {
  CompressionLevel,
  PageItem,
  PageNumberSettings,
  PdfSettings,
  ProcessFilesResult,
  RotationAngle,
} from '../types';
import {
  applyDocumentFilterToCanvas,
  canvasToImageBlob,
  decodeImageBlob,
  generatePreviewFromBlob,
} from './imageFilters';

// Configure pdf.js worker locally from public asset (zero external CDN requests)
if (typeof window !== 'undefined') {
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
}

const THUMBNAIL_MAX_PX = 420;
const A4_WIDTH_PT = 595.28;
const A4_HEIGHT_PT = 841.89;
const THIN_MARGIN_PT = 24;

interface CompressionProfile {
  maxImageWidth: number;
  jpegQuality: number;
  pdfRenderScale: number;
}

const COMPRESSION_PROFILES: Record<
  Exclude<CompressionLevel, 'original'>,
  CompressionProfile
> = {
  balanced: {
    maxImageWidth: 1600,
    jpegQuality: 0.75,
    pdfRenderScale: 1.5,
  },
  small: {
    maxImageWidth: 1200,
    jpegQuality: 0.5,
    pdfRenderScale: 1.1,
  },
};

export const ACCEPTED_FILE_EXTENSIONS =
  '.pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif';

function createUniqueId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function yieldToMain(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, 0);
  });
}

function isPdfFile(file: File): boolean {
  return (
    file.type === 'application/pdf' ||
    file.name.toLowerCase().endsWith('.pdf')
  );
}

function isHeicFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return (
    file.type === 'image/heic' ||
    file.type === 'image/heif' ||
    lower.endsWith('.heic') ||
    lower.endsWith('.heif')
  );
}

function isSupportedImageFile(file: File): boolean {
  if (isHeicFile(file)) return true;
  if (file.type.startsWith('image/')) return true;
  const lower = file.name.toLowerCase();
  return (
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.png') ||
    lower.endsWith('.webp')
  );
}

/**
 * Parses EXIF Orientation tag (0x0112) from a JPEG buffer.
 * Returns 1 if no EXIF orientation is present or orientation is already upright.
 */
function getJpegExifOrientation(buffer: ArrayBuffer): number {
  const view = new DataView(buffer);
  if (view.byteLength < 4 || view.getUint16(0, false) !== 0xffd8) {
    return 1;
  }

  let offset = 2;
  const length = view.byteLength;

  while (offset + 4 <= length) {
    const marker = view.getUint16(offset, false);
    offset += 2;

    if (marker === 0xffe1) {
      if (offset + 10 > length) return 1;
      const exifHeader = view.getUint32(offset + 2, false);
      if (exifHeader !== 0x45786966) {
        return 1;
      }

      const tiffStart = offset + 8;
      if (tiffStart + 8 > length) return 1;

      const byteOrder = view.getUint16(tiffStart, false);
      const littleEndian = byteOrder === 0x4949;
      if (!littleEndian && byteOrder !== 0x4d4d) return 1;

      const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
      const ifdStart = tiffStart + firstIfdOffset;
      if (ifdStart + 2 > length) return 1;

      const entries = view.getUint16(ifdStart, littleEndian);
      for (let i = 0; i < entries; i++) {
        const entryOffset = ifdStart + 2 + i * 12;
        if (entryOffset + 12 > length) break;
        const tag = view.getUint16(entryOffset, littleEndian);
        if (tag === 0x0112) {
          return view.getUint16(entryOffset + 8, littleEndian);
        }
      }
      return 1;
    }

    if ((marker & 0xff00) !== 0xff00) {
      break;
    }

    const segmentLength = view.getUint16(offset, false);
    if (segmentLength < 2) break;
    offset += segmentLength;
  }

  return 1;
}

async function canvasToThumbnailUrl(canvas: HTMLCanvasElement): Promise<string> {
  const blob = await canvasToImageBlob(canvas, 'image/jpeg', 0.78);
  return URL.createObjectURL(blob);
}

/**
 * Converts HEIC/HEIF file to a high-quality JPEG File in the browser.
 */
async function convertHeicToJpegFile(file: File): Promise<File> {
  const heic2anyModule = await import('heic2any');
  const heic2any = heic2anyModule.default;
  const converted = await heic2any({
    blob: file,
    toType: 'image/jpeg',
    quality: 0.92,
  });
  const resultBlob = Array.isArray(converted) ? converted[0] : converted;
  const newName = file.name.replace(/\.(heic|heif)$/i, '.jpg');
  return new File([resultBlob], newName, { type: 'image/jpeg' });
}

async function processImageFile(rawFile: File): Promise<PageItem> {
  const file = isHeicFile(rawFile) ? await convertHeicToJpegFile(rawFile) : rawFile;
  const decoded = await decodeImageBlob(file);

  try {
    const { width, height, source } = decoded;
    const scale = Math.min(1, THUMBNAIL_MAX_PX / Math.max(width, height, 1));
    const thumbW = Math.max(1, Math.round(width * scale));
    const thumbH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = thumbW;
    canvas.height = thumbH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas bağlamı oluşturulamadı');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, thumbW, thumbH);
    ctx.drawImage(source, 0, 0, thumbW, thumbH);

    const previewUrl = await canvasToThumbnailUrl(canvas);
    canvas.width = 0;
    canvas.height = 0;

    return {
      id: createUniqueId(),
      type: 'image',
      file,
      originalFile: file,
      fileName: rawFile.name,
      previewUrl,
      isDocumentMode: false,
      rotation: 0,
      width,
      height,
      originalWidth: width,
      originalHeight: height,
      fileSize: file.size,
    };
  } finally {
    decoded.close();
  }
}

async function processPdfFile(file: File): Promise<PageItem[]> {
  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    useSystemFonts: true,
  });

  const pdfDoc = await loadingTask.promise;
  const numPages = pdfDoc.numPages;
  const items: PageItem[] = [];

  try {
    for (let pageNumber = 1; pageNumber <= numPages; pageNumber++) {
      const page = await pdfDoc.getPage(pageNumber);
      const baseViewport = page.getViewport({ scale: 1 });
      const scale = Math.min(
        1.5,
        THUMBNAIL_MAX_PX / Math.max(baseViewport.width, baseViewport.height, 1)
      );
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('PDF önizleme canvas oluşturulamadı');

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvasContext: ctx,
        viewport,
      }).promise;

      const previewUrl = await canvasToThumbnailUrl(canvas);
      canvas.width = 0;
      canvas.height = 0;
      page.cleanup();

      items.push({
        id: createUniqueId(),
        type: 'pdf-page',
        file,
        originalFile: file,
        fileName: file.name,
        previewUrl,
        isDocumentMode: false,
        pageIndex: pageNumber - 1,
        totalSourcePages: numPages,
        rotation: 0,
        width: baseViewport.width,
        height: baseViewport.height,
        originalWidth: baseViewport.width,
        originalHeight: baseViewport.height,
        fileSize: file.size,
      });
    }
  } finally {
    await pdfDoc.destroy();
  }

  return items;
}

export async function processIncomingFiles(
  fileList: FileList | File[]
): Promise<ProcessFilesResult> {
  const files = Array.from(fileList);
  const items: PageItem[] = [];
  const errors: string[] = [];

  for (const file of files) {
    try {
      if (isPdfFile(file)) {
        const pdfPages = await processPdfFile(file);
        items.push(...pdfPages);
      } else if (isSupportedImageFile(file)) {
        const imageItem = await processImageFile(file);
        items.push(imageItem);
      } else {
        errors.push(`Desteklenmeyen dosya türü: ${file.name}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Bilinmeyen hata';
      errors.push(`${file.name} işlenemedi (${msg})`);
    }
  }

  return { items, errors };
}

/**
 * Renders a single PDF page to a high-resolution JPEG Blob for Crop/Perspective editing.
 */
export async function renderPdfPageToBlob(
  file: File,
  pageIndex: number,
  scale = 2.0
): Promise<Blob> {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await pdfjsLib.getDocument({
    data: new Uint8Array(arrayBuffer),
    useSystemFonts: true,
  }).promise;

  try {
    const page = await pdfDoc.getPage(pageIndex + 1);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('PDF sayfası hazırlanamadı');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await page.render({ canvasContext: ctx, viewport }).promise;
    const blob = await canvasToImageBlob(canvas, 'image/jpeg', 0.94);

    canvas.width = 0;
    canvas.height = 0;
    page.cleanup();
    return blob;
  } finally {
    await pdfDoc.destroy();
  }
}

/**
 * Returns the editable source image Blob for a PageItem (used by CropModal).
 * Always uses `originalFile` when `useOriginal` is true, or current `editedImageBlob` otherwise.
 */
export async function getEditableSourceBlob(
  item: PageItem,
  useOriginal = false
): Promise<Blob> {
  if (!useOriginal && item.editedImageBlob) {
    return item.editedImageBlob;
  }
  if (item.type === 'pdf-page') {
    return renderPdfPageToBlob(item.originalFile, item.pageIndex ?? 0, 2.0);
  }
  return item.originalFile;
}

/**
 * Computes an updated low-res preview Object URL for a PageItem reflecting
 * its current crop/perspective (`editedImageBlob`) and Document Mode (`isDocumentMode`).
 * Returns `undefined` when neither edit nor filter is active (fallback to `item.previewUrl`).
 */
export async function buildItemEditedPreviewUrl(
  item: PageItem,
  editedBlob: Blob | undefined,
  isDocumentMode: boolean
): Promise<string | undefined> {
  if (!editedBlob && !isDocumentMode) {
    return undefined;
  }

  let baseBlob: Blob;
  if (editedBlob) {
    baseBlob = editedBlob;
  } else if (item.type === 'pdf-page') {
    // Fast low-res preview fetch from existing thumbnail blob URL
    const resp = await fetch(item.previewUrl);
    baseBlob = await resp.blob();
  } else {
    // Fast low-res preview fetch from existing thumbnail blob URL
    const resp = await fetch(item.previewUrl);
    baseBlob = await resp.blob();
  }

  const { previewUrl } = await generatePreviewFromBlob(baseBlob, isDocumentMode);
  return previewUrl;
}

/**
 * Draws an embedded image centered inside a PDF page with exact clockwise rotation.
 */
function drawRotatedCenteredImage(
  page: PDFPage,
  embeddedImage: PDFImage,
  pageW: number,
  pageH: number,
  margin: number,
  rotation: RotationAngle
): void {
  const imgW = embeddedImage.width;
  const imgH = embeddedImage.height;
  const isQuarterTurn = rotation === 90 || rotation === 270;
  const visualW = isQuarterTurn ? imgH : imgW;
  const visualH = isQuarterTurn ? imgW : imgH;

  const availW = Math.max(1, pageW - margin * 2);
  const availH = Math.max(1, pageH - margin * 2);

  const scale = Math.min(availW / visualW, availH / visualH);
  const drawW = imgW * scale;
  const drawH = imgH * scale;

  const cx = pageW / 2;
  const cy = pageH / 2;

  let x = cx - drawW / 2;
  let y = cy - drawH / 2;
  let pdfAngle = 0;

  if (rotation === 90) {
    pdfAngle = -90;
    x = cx - drawH / 2;
    y = cy + drawW / 2;
  } else if (rotation === 180) {
    pdfAngle = 180;
    x = cx + drawW / 2;
    y = cy + drawH / 2;
  } else if (rotation === 270) {
    pdfAngle = 90;
    x = cx + drawH / 2;
    y = cy - drawW / 2;
  }

  page.drawImage(embeddedImage, {
    x,
    y,
    width: drawW,
    height: drawH,
    rotate: degrees(pdfAngle),
  });
}

/**
 * Embeds an image Blob/File into pdf-lib applying:
 * 1) EXIF orientation normalization
 * 2) Optional Document Mode (Black & White scanner filter)
 * 3) Compression profile ('original' | 'balanced' | 'small')
 */
async function embedImageForPdf(
  outPdf: PDFDocument,
  source: Blob,
  compression: CompressionLevel,
  isDocumentMode: boolean
): Promise<PDFImage> {
  // Fast lossless passthrough only when: original quality, no document filter, and source is an unedited File
  if (compression === 'original' && !isDocumentMode && source instanceof File) {
    const lowerName = source.name.toLowerCase();
    const isJpeg =
      source.type === 'image/jpeg' ||
      lowerName.endsWith('.jpg') ||
      lowerName.endsWith('.jpeg');
    const isPng = source.type === 'image/png' || lowerName.endsWith('.png');

    if (isPng) {
      const bytes = await source.arrayBuffer();
      return outPdf.embedPng(bytes);
    }

    if (isJpeg) {
      const bytes = await source.arrayBuffer();
      const exifOrientation = getJpegExifOrientation(bytes);
      if (exifOrientation === 1) {
        return outPdf.embedJpg(bytes);
      }
    }
  }

  // Canvas pipeline for: Document Mode, Compression, Edited Blobs, EXIF-rotated JPEGs, or WebP
  const decoded = await decodeImageBlob(source);
  try {
    let targetW = decoded.width;
    let targetH = decoded.height;
    let quality = 0.94;
    let preserveAlpha = false;

    if (compression !== 'original') {
      const profile = COMPRESSION_PROFILES[compression];
      const scale =
        decoded.width > profile.maxImageWidth
          ? profile.maxImageWidth / decoded.width
          : 1;
      targetW = Math.max(1, Math.round(decoded.width * scale));
      targetH = Math.max(1, Math.round(decoded.height * scale));
      quality = profile.jpegQuality;
    } else if (!isDocumentMode && source instanceof File) {
      const lowerName = source.name.toLowerCase();
      preserveAlpha = source.type === 'image/webp' || lowerName.endsWith('.webp');
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Görsel işlenemedi');

    if (!preserveAlpha) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(decoded.source, 0, 0, targetW, targetH);

    if (isDocumentMode) {
      applyDocumentFilterToCanvas(canvas);
    }

    const blob = await canvasToImageBlob(
      canvas,
      preserveAlpha ? 'image/png' : 'image/jpeg',
      quality
    );
    canvas.width = 0;
    canvas.height = 0;

    const encodedBytes = await blob.arrayBuffer();
    return preserveAlpha
      ? outPdf.embedPng(encodedBytes)
      : outPdf.embedJpg(encodedBytes);
  } finally {
    decoded.close();
  }
}

/**
 * Renders a source PDF page via pdfjs-dist, optionally applies Document Mode filter
 * and compression, and embeds it into the output PDF.
 */
async function addRasterizedPdfPage(
  outPdf: PDFDocument,
  pdfjsDoc: pdfjsLib.PDFDocumentProxy,
  pageIndex: number,
  rotation: RotationAngle,
  compression: CompressionLevel,
  isDocumentMode: boolean
): Promise<void> {
  const renderScale =
    compression === 'original'
      ? 2.0
      : COMPRESSION_PROFILES[compression].pdfRenderScale;
  const quality =
    compression === 'original'
      ? 0.92
      : COMPRESSION_PROFILES[compression].jpegQuality;

  const srcPage = await pdfjsDoc.getPage(pageIndex + 1);

  try {
    const baseViewport = srcPage.getViewport({ scale: 1 });
    const renderViewport = srcPage.getViewport({ scale: renderScale });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(renderViewport.width));
    canvas.height = Math.max(1, Math.round(renderViewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('PDF sayfası işlenemedi');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await srcPage.render({
      canvasContext: ctx,
      viewport: renderViewport,
    }).promise;

    if (isDocumentMode) {
      applyDocumentFilterToCanvas(canvas);
    }

    const blob = await canvasToImageBlob(canvas, 'image/jpeg', quality);
    canvas.width = 0;
    canvas.height = 0;

    const jpegBytes = await blob.arrayBuffer();
    const embeddedImage = await outPdf.embedJpg(jpegBytes);

    const isQuarterTurn = rotation === 90 || rotation === 270;
    const pageW = isQuarterTurn ? baseViewport.height : baseViewport.width;
    const pageH = isQuarterTurn ? baseViewport.width : baseViewport.height;

    const page = outPdf.addPage([pageW, pageH]);
    drawRotatedCenteredImage(page, embeddedImage, pageW, pageH, 0, rotation);
  } finally {
    srcPage.cleanup();
  }
}

/**
 * Stamps page numbers cleanly onto all pages of the compiled PDF document,
 * handling rotated PDF pages so numbers always sit upright at the visual bottom.
 */
async function applyPageNumbers(
  outPdf: PDFDocument,
  numbering: PageNumberSettings
): Promise<void> {
  if (!numbering.enabled) return;

  const font = await outPdf.embedFont(StandardFonts.Helvetica);
  const pages = outPdf.getPages();
  const total = pages.length;
  const fontSize = 10;
  const textColor = rgb(0.32, 0.32, 0.36); // #52525B
  const marginBottom = 20;
  const marginRight = 24;

  for (let i = 0; i < total; i++) {
    const page = pages[i];
    const label =
      numbering.format === 'current-total' ? `${i + 1} / ${total}` : `${i + 1}`;
    const textWidth = font.widthOfTextAtSize(label, fontSize);

    const { width: rawW, height: rawH } = page.getSize();
    const rot = ((page.getRotation().angle % 360) + 360) % 360;

    if (rot === 0) {
      const x =
        numbering.position === 'bottom-center'
          ? (rawW - textWidth) / 2
          : rawW - marginRight - textWidth;
      page.drawText(label, {
        x: Math.max(12, x),
        y: marginBottom,
        size: fontSize,
        font,
        color: textColor,
      });
    } else if (rot === 90) {
      // Visual bottom-left is (rawW, 0), visual +X goes along +Y, visual +Y goes along -X
      const visualW = rawH;
      const vx =
        numbering.position === 'bottom-center'
          ? (visualW - textWidth) / 2
          : visualW - marginRight - textWidth;
      page.drawText(label, {
        x: rawW - marginBottom,
        y: Math.max(12, vx),
        size: fontSize,
        font,
        color: textColor,
        rotate: degrees(90),
      });
    } else if (rot === 180) {
      const vx =
        numbering.position === 'bottom-center'
          ? (rawW - textWidth) / 2
          : rawW - marginRight - textWidth;
      page.drawText(label, {
        x: rawW - Math.max(12, vx),
        y: rawH - marginBottom,
        size: fontSize,
        font,
        color: textColor,
        rotate: degrees(180),
      });
    } else if (rot === 270) {
      const visualW = rawH;
      const vx =
        numbering.position === 'bottom-center'
          ? (visualW - textWidth) / 2
          : visualW - marginRight - textWidth;
      page.drawText(label, {
        x: marginBottom,
        y: rawH - Math.max(12, vx),
        size: fontSize,
        font,
        color: textColor,
        rotate: degrees(270),
      });
    }
  }
}

/**
 * Compiles ordered PageItems into a single PDF byte array.
 * Pipeline order per page:
 * 1) Crop / Perspective (`editedImageBlob`)
 * 2) Document Mode filter (`isDocumentMode`)
 * 3) Compression (`original` | `balanced` | `small`)
 * 4) Rotation & Page Layout
 * 5) Optional Page Numbering
 */
export async function buildPdf(
  items: PageItem[],
  settings: PdfSettings,
  onProgress?: (current: number, total: number) => void
): Promise<Uint8Array> {
  const outPdf = await PDFDocument.create();
  const sourcePdfLibCache = new Map<File, PDFDocument>();
  const sourcePdfJsCache = new Map<File, pdfjsLib.PDFDocumentProxy>();

  const total = items.length;

  try {
    for (let idx = 0; idx < total; idx++) {
      const item = items[idx];
      onProgress?.(idx + 1, total);
      await yieldToMain();

      // If it's an unedited PDF page, handle either lossless copy or rasterized (compressed / document mode)
      if (item.type === 'pdf-page' && !item.editedImageBlob) {
        if (settings.compression === 'original' && !item.isDocumentMode) {
          let srcDoc = sourcePdfLibCache.get(item.originalFile);
          if (!srcDoc) {
            const bytes = await item.originalFile.arrayBuffer();
            srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
            sourcePdfLibCache.set(item.originalFile, srcDoc);
          }

          const [copiedPage] = await outPdf.copyPages(srcDoc, [
            item.pageIndex ?? 0,
          ]);
          if (item.rotation !== 0) {
            const currentAngle = copiedPage.getRotation().angle;
            copiedPage.setRotation(
              degrees((currentAngle + item.rotation) % 360)
            );
          }
          outPdf.addPage(copiedPage);
        } else {
          let pdfjsDoc = sourcePdfJsCache.get(item.originalFile);
          if (!pdfjsDoc) {
            const bytes = await item.originalFile.arrayBuffer();
            pdfjsDoc = await pdfjsLib.getDocument({
              data: new Uint8Array(bytes),
              useSystemFonts: true,
            }).promise;
            sourcePdfJsCache.set(item.originalFile, pdfjsDoc);
          }

          await addRasterizedPdfPage(
            outPdf,
            pdfjsDoc,
            item.pageIndex ?? 0,
            item.rotation,
            settings.compression,
            item.isDocumentMode
          );
        }
        continue;
      }

      // Image page OR cropped/warped PDF page
      const imageSource: Blob = item.editedImageBlob ?? item.originalFile;
      const embeddedImage = await embedImageForPdf(
        outPdf,
        imageSource,
        settings.compression,
        item.isDocumentMode
      );

      const imgW = embeddedImage.width;
      const imgH = embeddedImage.height;
      const isQuarterTurn = item.rotation === 90 || item.rotation === 270;
      const visualW = isQuarterTurn ? imgH : imgW;
      const visualH = isQuarterTurn ? imgW : imgH;

      const margin = settings.margin === 'thin' ? THIN_MARGIN_PT : 0;

      let pageW: number;
      let pageH: number;

      if (settings.pageSize === 'auto') {
        if (settings.orientation === 'portrait' && visualW > visualH) {
          pageW = visualH + margin * 2;
          pageH = visualW + margin * 2;
        } else if (settings.orientation === 'landscape' && visualH > visualW) {
          pageW = visualH + margin * 2;
          pageH = visualW + margin * 2;
        } else {
          pageW = visualW + margin * 2;
          pageH = visualH + margin * 2;
        }
      } else {
        const useLandscape =
          settings.orientation === 'landscape' ||
          (settings.orientation === 'auto' && visualW > visualH);
        pageW = useLandscape ? A4_HEIGHT_PT : A4_WIDTH_PT;
        pageH = useLandscape ? A4_WIDTH_PT : A4_HEIGHT_PT;
      }

      const page = outPdf.addPage([pageW, pageH]);
      drawRotatedCenteredImage(
        page,
        embeddedImage,
        pageW,
        pageH,
        margin,
        item.rotation
      );
    }

    // Apply page numbers in final exported sequence (handles Split/Selected automatically)
    await applyPageNumbers(outPdf, settings.pageNumbering);

    return await outPdf.save();
  } finally {
    for (const doc of Array.from(sourcePdfJsCache.values())) {
      await doc.destroy();
    }
    sourcePdfJsCache.clear();
  }
}

export function estimatePdfSizeBytes(
  items: PageItem[],
  compression: CompressionLevel
): number {
  if (items.length === 0) return 0;

  let estimated = 4096;

  for (const item of items) {
    const baseSize = item.editedImageBlob ? item.editedImageBlob.size : item.fileSize;
    const docMultiplier = item.isDocumentMode ? 0.65 : 1;

    if (compression === 'original') {
      if (item.type === 'image' || item.editedImageBlob) {
        estimated += baseSize * docMultiplier + 2048;
      } else {
        const perPageShare =
          item.fileSize / Math.max(1, item.totalSourcePages ?? 1);
        estimated += perPageShare * docMultiplier + 1536;
      }
      continue;
    }

    const profile = COMPRESSION_PROFILES[compression];

    if (item.type === 'image' || item.editedImageBlob) {
      const scale =
        item.width > profile.maxImageWidth
          ? profile.maxImageWidth / Math.max(1, item.width)
          : 1;
      const pixels =
        Math.max(1, item.width * scale) * Math.max(1, item.height * scale);
      const bpp = compression === 'balanced' ? 0.16 : 0.085;
      const capRatio = compression === 'balanced' ? 0.85 : 0.65;
      const compressedBytes =
        Math.min(pixels * bpp, baseSize * capRatio) * docMultiplier;
      estimated += Math.max(16_000, compressedBytes) + 1536;
    } else {
      const pixels =
        Math.max(1, item.width * profile.pdfRenderScale) *
        Math.max(1, item.height * profile.pdfRenderScale);
      const bpp = compression === 'balanced' ? 0.11 : 0.06;
      const compressedBytes = pixels * bpp * docMultiplier;
      estimated += Math.max(18_000, compressedBytes) + 1536;
    }
  }

  return Math.round(estimated);
}

export function formatEstimatedSize(bytes: number): string {
  if (bytes <= 0) return '0 KB';
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${Math.max(1, Math.round(kb))} KB`;
  }
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}

export function parsePageRangeInput(input: string, maxPages: number): number[] {
  if (!input.trim() || maxPages <= 0) return [];

  const selected = new Set<number>();
  const parts = input.split(/[,;]+/);

  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;

    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-').map((s) => s.trim());
      const start = Number.parseInt(startStr, 10);
      const end = Number.parseInt(endStr, 10);
      if (Number.isNaN(start) || Number.isNaN(end)) continue;

      const low = Math.max(1, Math.min(start, end));
      const high = Math.min(maxPages, Math.max(start, end));
      for (let p = low; p <= high; p++) {
        selected.add(p - 1);
      }
    } else {
      const num = Number.parseInt(part, 10);
      if (!Number.isNaN(num) && num >= 1 && num <= maxPages) {
        selected.add(num - 1);
      }
    }
  }

  return Array.from(selected).sort((a, b) => a - b);
}

export function sanitizeFileName(rawName: string, suffix = ''): string {
  const trimmed = rawName.trim().replace(/[\\/:*?"<>|]+/g, '-');
  const withoutExt = trimmed.replace(/\.pdf$/i, '');
  const base = withoutExt.length > 0 ? withoutExt : 'belge';
  return `${base}${suffix}.pdf`;
}

export function downloadPdfBytes(
  bytes: Uint8Array,
  rawFileName: string,
  suffix = ''
): void {
  const fileName = sanitizeFileName(rawFileName, suffix);
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10_000);
}

export function revokePreviewUrls(items: PageItem[]): void {
  for (const item of items) {
    if (item.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(item.previewUrl);
    }
    if (item.editedPreviewUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(item.editedPreviewUrl);
    }
  }
}
