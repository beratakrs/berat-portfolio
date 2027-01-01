export type PageItemType = 'image' | 'pdf-page';

export type RotationAngle = 0 | 90 | 180 | 270;

export interface PageItem {
  id: string;
  type: PageItemType;
  /** Active source file reference */
  file: File;
  /** Original raw file preserved for non-destructive reset ("Orijinale Dön") */
  originalFile: File;
  /** Original display file name */
  fileName: string;
  /** Original low-resolution Object URL thumbnail */
  previewUrl: string;
  /** Derived preview URL when crop/perspective or Document Mode is active */
  editedPreviewUrl?: string;
  /** Full-resolution edited image blob (after crop or 4-corner perspective warp) */
  editedImageBlob?: Blob;
  /** Whether Black & White Document Scanner Mode is enabled */
  isDocumentMode: boolean;
  /** Zero-based page index inside source PDF (only for 'pdf-page') */
  pageIndex?: number;
  /** Total page count of source PDF (only for 'pdf-page') */
  totalSourcePages?: number;
  /** Clockwise rotation applied by user (degrees) */
  rotation: RotationAngle;
  /** Current natural width (updated after crop/perspective) */
  width: number;
  /** Current natural height (updated after crop/perspective) */
  height: number;
  /** Original natural width before any crop/perspective */
  originalWidth: number;
  /** Original natural height before any crop/perspective */
  originalHeight: number;
  /** File size in bytes */
  fileSize: number;
}

export type PageSizeOption = 'a4' | 'auto';
export type MarginOption = 'none' | 'thin';
export type OrientationOption = 'auto' | 'portrait' | 'landscape';
export type CompressionLevel = 'original' | 'balanced' | 'small';

export type PageNumberPosition = 'bottom-right' | 'bottom-center';
export type PageNumberFormat = 'current-total' | 'current';

export interface PageNumberSettings {
  enabled: boolean;
  position: PageNumberPosition;
  format: PageNumberFormat;
}

export interface PdfSettings {
  pageSize: PageSizeOption;
  margin: MarginOption;
  orientation: OrientationOption;
  compression: CompressionLevel;
  pageNumbering: PageNumberSettings;
}

export interface ProcessFilesResult {
  items: PageItem[];
  errors: string[];
}

export interface NormalizedRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface NormalizedPoint {
  x: number;
  y: number;
}

/** Four corners in order: Top-Left, Top-Right, Bottom-Right, Bottom-Left (0..1) */
export type PerspectiveCorners = [
  NormalizedPoint,
  NormalizedPoint,
  NormalizedPoint,
  NormalizedPoint,
];
