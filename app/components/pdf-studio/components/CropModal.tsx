import React, { useEffect, useRef, useState } from 'react';
import { Crop, Loader2, RotateCcw, Scan, X } from 'lucide-react';
import type {
  NormalizedRect,
  PageItem,
  PerspectiveCorners,
} from '../types';
import { cropImageRect, warpPerspectiveImage } from '../utils/imageFilters';
import { getEditableSourceBlob } from '../utils/pdfEngine';

type EditMode = 'crop' | 'perspective';

type CropHandle =
  | 'move'
  | 'nw'
  | 'ne'
  | 'se'
  | 'sw'
  | 'n'
  | 'e'
  | 's'
  | 'w';

interface CropModalProps {
  item: PageItem;
  onClose: () => void;
  onApply: (
    itemId: string,
    result: { blob: Blob; width: number; height: number }
  ) => Promise<void> | void;
  onResetToOriginal: (itemId: string) => Promise<void> | void;
}

const DEFAULT_CROP_RECT: NormalizedRect = {
  x: 0.05,
  y: 0.05,
  width: 0.9,
  height: 0.9,
};

const DEFAULT_CORNERS: PerspectiveCorners = [
  { x: 0.08, y: 0.08 },
  { x: 0.92, y: 0.08 },
  { x: 0.92, y: 0.92 },
  { x: 0.08, y: 0.92 },
];

const MIN_CROP_SIZE = 0.08;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export const CropModal: React.FC<CropModalProps> = ({
  item,
  onClose,
  onApply,
  onResetToOriginal,
}) => {
  const [mode, setMode] = useState<EditMode>('crop');
  const [sourceBlob, setSourceBlob] = useState<Blob | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isLoadingSource, setIsLoadingSource] = useState<boolean>(true);
  const [isApplying, setIsApplying] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Standard Crop normalized state
  const [cropRect, setCropRect] = useState<NormalizedRect>(DEFAULT_CROP_RECT);
  // Perspective 4-corner normalized state
  const [corners, setCorners] = useState<PerspectiveCorners>(DEFAULT_CORNERS);

  const imageBoxRef = useRef<HTMLDivElement>(null);

  // Dragging refs for smooth pointer capture
  const cropDragRef = useRef<{
    handle: CropHandle;
    startX: number;
    startY: number;
    startRect: NormalizedRect;
  } | null>(null);

  const cornerDragIndexRef = useRef<number | null>(null);

  // Load full-resolution editable source blob
  useEffect(() => {
    let cancelled = false;
    let createdUrl: string | null = null;

    async function load() {
      setIsLoadingSource(true);
      setError(null);
      try {
        // Always load original source in modal so user can re-crop or adjust cleanly without compounding losses
        const blob = await getEditableSourceBlob(item, false);
        if (cancelled) return;
        createdUrl = URL.createObjectURL(blob);
        setSourceBlob(blob);
        setImageUrl(createdUrl);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Görsel yüklenemedi.'
          );
        }
      } finally {
        if (!cancelled) setIsLoadingSource(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [item]);

  // Escape key closes modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isApplying) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isApplying, onClose]);

  const getRelativePointer = (e: React.PointerEvent): { nx: number; ny: number } => {
    const box = imageBoxRef.current;
    if (!box) return { nx: 0, ny: 0 };
    const rect = box.getBoundingClientRect();
    const nx = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    const ny = clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0, 1);
    return { nx, ny };
  };

  // --- Standard Crop Pointer Handlers ---
  const handleCropPointerDown = (
    e: React.PointerEvent<HTMLElement>,
    handle: CropHandle
  ) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    const { nx, ny } = getRelativePointer(e);
    cropDragRef.current = {
      handle,
      startX: nx,
      startY: ny,
      startRect: { ...cropRect },
    };
  };

  const handleCropPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const drag = cropDragRef.current;
    if (!drag) return;
    e.preventDefault();
    const { nx, ny } = getRelativePointer(e);
    const dx = nx - drag.startX;
    const dy = ny - drag.startY;
    const s = drag.startRect;

    let x = s.x;
    let y = s.y;
    let w = s.width;
    let h = s.height;

    if (drag.handle === 'move') {
      x = clamp(s.x + dx, 0, 1 - s.width);
      y = clamp(s.y + dy, 0, 1 - s.height);
    } else {
      const right = s.x + s.width;
      const bottom = s.y + s.height;

      if (drag.handle.includes('w')) {
        const nextX = clamp(s.x + dx, 0, right - MIN_CROP_SIZE);
        w = right - nextX;
        x = nextX;
      }
      if (drag.handle.includes('e')) {
        w = clamp(s.width + dx, MIN_CROP_SIZE, 1 - s.x);
      }
      if (drag.handle.includes('n')) {
        const nextY = clamp(s.y + dy, 0, bottom - MIN_CROP_SIZE);
        h = bottom - nextY;
        y = nextY;
      }
      if (drag.handle.includes('s')) {
        h = clamp(s.height + dy, MIN_CROP_SIZE, 1 - s.y);
      }
    }

    setCropRect({ x, y, width: w, height: h });
  };

  const handleCropPointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (cropDragRef.current) {
      cropDragRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  // --- Perspective 4-Corner Pointer Handlers ---
  const handleCornerPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    index: number
  ) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    cornerDragIndexRef.current = index;
  };

  const handleCornerPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const idx = cornerDragIndexRef.current;
    if (idx === null) return;
    e.preventDefault();
    const { nx, ny } = getRelativePointer(e);
    setCorners((prev) => {
      const next = [...prev] as PerspectiveCorners;
      next[idx] = { x: nx, y: ny };
      return next;
    });
  };

  const handleCornerPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (cornerDragIndexRef.current !== null) {
      cornerDragIndexRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleApplyClick = async () => {
    if (!sourceBlob || isApplying) return;
    setIsApplying(true);
    setError(null);

    try {
      const result =
        mode === 'crop'
          ? await cropImageRect(sourceBlob, cropRect)
          : await warpPerspectiveImage(sourceBlob, corners);
      await onApply(item.id, result);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'İşlem uygulanırken hata oluştu.'
      );
      setIsApplying(false);
    }
  };

  const handleResetClick = async () => {
    if (isApplying) return;
    setCropRect(DEFAULT_CROP_RECT);
    setCorners(DEFAULT_CORNERS);

    if (item.editedImageBlob) {
      setIsApplying(true);
      try {
        await onResetToOriginal(item.id);
        onClose();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Orijinale dönülemedi.'
        );
        setIsApplying(false);
      }
    }
  };

  const polygonPoints = corners
    .map((c) => `${(c.x * 100).toFixed(2)},${(c.y * 100).toFixed(2)}`)
    .join(' ');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kırp ve Perspektif Düzelt"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-6"
      onClick={() => !isApplying && onClose()}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-[#27272A] bg-[#18181B]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#27272A] bg-[#141417] px-4 py-3">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold text-[#F4F4F5]">
              Kırp ve Düzenle
            </h2>

            {/* Two-tab mode switcher */}
            <div
              role="tablist"
              className="inline-flex rounded-md border border-[#27272A] bg-[#0D0D0F] p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'crop'}
                onClick={() => setMode('crop')}
                className={[
                  'inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors',
                  mode === 'crop'
                    ? 'bg-[#27272A] text-[#F4F4F5]'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5]',
                ].join(' ')}
              >
                <Crop className="h-3.5 w-3.5" />
                <span>Standart Kırpma</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'perspective'}
                onClick={() => setMode('perspective')}
                className={[
                  'inline-flex items-center gap-1.5 rounded-[4px] px-2.5 py-1 text-xs font-medium transition-colors',
                  mode === 'perspective'
                    ? 'bg-[#27272A] text-[#F4F4F5]'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5]',
                ].join(' ')}
              >
                <Scan className="h-3.5 w-3.5" />
                <span>Perspektif (4 Köşe)</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            disabled={isApplying}
            onClick={onClose}
            aria-label="Kapat"
            className="flex h-7 w-7 items-center justify-center rounded text-[#A1A1AA] transition-colors hover:bg-[#27272A] hover:text-[#F4F4F5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Interactive Stage */}
        <div className="relative flex flex-1 items-center justify-center overflow-hidden bg-[#0D0D0F] p-4 sm:p-6 min-h-[340px]">
          {isLoadingSource ? (
            <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Görsel hazırlanıyor...</span>
            </div>
          ) : imageUrl ? (
            <div
              ref={imageBoxRef}
              className="relative inline-flex max-h-[62dvh] max-w-full select-none touch-none items-center justify-center"
            >
              <img
                src={imageUrl}
                alt={item.fileName}
                draggable={false}
                className="block max-h-[62dvh] max-w-full object-contain"
              />

              {/* Mode 1: Standard Rectangular Crop Overlay */}
              {mode === 'crop' && (
                <div className="absolute inset-0">
                  {/* Dimmed exterior masks */}
                  <div
                    className="pointer-events-none absolute left-0 right-0 top-0 bg-black/60"
                    style={{ height: `${cropRect.y * 100}%` }}
                  />
                  <div
                    className="pointer-events-none absolute left-0 right-0 bottom-0 bg-black/60"
                    style={{
                      height: `${(1 - cropRect.y - cropRect.height) * 100}%`,
                    }}
                  />
                  <div
                    className="pointer-events-none absolute left-0 bg-black/60"
                    style={{
                      top: `${cropRect.y * 100}%`,
                      height: `${cropRect.height * 100}%`,
                      width: `${cropRect.x * 100}%`,
                    }}
                  />
                  <div
                    className="pointer-events-none absolute right-0 bg-black/60"
                    style={{
                      top: `${cropRect.y * 100}%`,
                      height: `${cropRect.height * 100}%`,
                      width: `${(1 - cropRect.x - cropRect.width) * 100}%`,
                    }}
                  />

                  {/* Active Crop Box */}
                  <div
                    onPointerDown={(e) => handleCropPointerDown(e, 'move')}
                    onPointerMove={handleCropPointerMove}
                    onPointerUp={handleCropPointerUp}
                    className="absolute border border-[#3B82F6] cursor-move"
                    style={{
                      left: `${cropRect.x * 100}%`,
                      top: `${cropRect.y * 100}%`,
                      width: `${cropRect.width * 100}%`,
                      height: `${cropRect.height * 100}%`,
                    }}
                  >
                    {/* Subtle rule-of-thirds guides */}
                    <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                      <div className="border-r border-b border-white/15" />
                      <div className="border-r border-b border-white/15" />
                      <div className="border-b border-white/15" />
                      <div className="border-r border-b border-white/15" />
                      <div className="border-r border-b border-white/15" />
                      <div className="border-b border-white/15" />
                      <div className="border-r border-white/15" />
                      <div className="border-r border-white/15" />
                      <div />
                    </div>

                    {/* 4 Corner Handles */}
                    {(
                      [
                        ['nw', '-left-2 -top-2 cursor-nwse-resize'],
                        ['ne', '-right-2 -top-2 cursor-nesw-resize'],
                        ['se', '-right-2 -bottom-2 cursor-nwse-resize'],
                        ['sw', '-left-2 -bottom-2 cursor-nesw-resize'],
                      ] as const
                    ).map(([handle, posClass]) => (
                      <div
                        key={handle}
                        onPointerDown={(e) => handleCropPointerDown(e, handle)}
                        onPointerMove={handleCropPointerMove}
                        onPointerUp={handleCropPointerUp}
                        className={`absolute h-4 w-4 rounded-sm border border-[#3B82F6] bg-[#FFFFFF] ${posClass}`}
                      />
                    ))}

                    {/* 4 Edge Handles */}
                    {(
                      [
                        ['n', 'left-1/2 -top-1.5 -translate-x-1/2 h-3 w-8 cursor-ns-resize'],
                        ['s', 'left-1/2 -bottom-1.5 -translate-x-1/2 h-3 w-8 cursor-ns-resize'],
                        ['w', '-left-1.5 top-1/2 -translate-y-1/2 h-8 w-3 cursor-ew-resize'],
                        ['e', '-right-1.5 top-1/2 -translate-y-1/2 h-8 w-3 cursor-ew-resize'],
                      ] as const
                    ).map(([handle, posClass]) => (
                      <div
                        key={handle}
                        onPointerDown={(e) => handleCropPointerDown(e, handle)}
                        onPointerMove={handleCropPointerMove}
                        onPointerUp={handleCropPointerUp}
                        className={`absolute rounded-sm border border-[#3B82F6] bg-[#18181B] ${posClass}`}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Mode 2: 4-Corner Perspective Overlay */}
              {mode === 'perspective' && (
                <div className="absolute inset-0">
                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                  >
                    <polygon
                      points={polygonPoints}
                      fill="rgba(59, 130, 246, 0.12)"
                      stroke="#3B82F6"
                      strokeWidth="0.6"
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>

                  {corners.map((pt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      aria-label={`Köşe ${idx + 1}`}
                      onPointerDown={(e) => handleCornerPointerDown(e, idx)}
                      onPointerMove={handleCornerPointerMove}
                      onPointerUp={handleCornerPointerUp}
                      style={{
                        left: `${pt.x * 100}%`,
                        top: `${pt.y * 100}%`,
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#3B82F6] bg-[#18181B]/90 text-[10px] font-mono-num font-semibold text-[#F4F4F5] cursor-grab active:cursor-grabbing"
                    >
                      {idx + 1}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Inline Error */}
        {error && (
          <div className="border-t border-red-500/20 bg-red-950/30 px-4 py-2 text-xs text-red-300">
            {error}
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 border-t border-[#27272A] bg-[#141417] px-4 py-3">
          <button
            type="button"
            disabled={isApplying || isLoadingSource}
            onClick={handleResetClick}
            className="inline-flex items-center gap-1.5 text-xs text-[#A1A1AA] transition-colors hover:text-[#F4F4F5] disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Orijinale Dön</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isApplying}
              onClick={onClose}
              className="rounded-md border border-[#27272A] bg-[#18181B] px-3.5 py-1.5 text-xs font-medium text-[#A1A1AA] transition-colors hover:border-[#3F3F46] hover:text-[#F4F4F5] disabled:opacity-40"
            >
              İptal
            </button>
            <button
              type="button"
              disabled={isApplying || isLoadingSource || !sourceBlob}
              onClick={handleApplyClick}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#FFFFFF] px-4 py-1.5 text-xs font-semibold text-[#09090B] transition-colors hover:bg-[#E4E4E7] disabled:opacity-40"
            >
              {isApplying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{isApplying ? 'Uygulanıyor...' : 'Uygula'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
