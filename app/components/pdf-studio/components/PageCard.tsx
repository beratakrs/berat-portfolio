import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Check,
  Contrast,
  Crop,
  GripVertical,
  RotateCw,
  Trash2,
} from 'lucide-react';
import type { PageItem } from '../types';

interface PageCardProps {
  item: PageItem;
  index: number;
  isSelected: boolean;
  onToggleSelect: (id: string) => void;
  onToggleDocumentMode: (id: string) => void;
  onOpenCrop: (id: string) => void;
  onRotate: (id: string) => void;
  onDelete: (id: string) => void;
  isOverlay?: boolean;
}

/**
 * Computes a clean scale factor when a thumbnail is rotated 90° or 270°
 * inside a 3:4 preview box so it fits crisply without clipping.
 */
function getRotatedPreviewScale(item: PageItem): number {
  if (item.rotation !== 90 && item.rotation !== 270) return 1;
  const w = Math.max(1, item.width);
  const h = Math.max(1, item.height);
  const boxW = 3;
  const boxH = 4;

  const baseRatio = Math.min(boxW / w, boxH / h);
  const renderedW = w * baseRatio;
  const renderedH = h * baseRatio;

  const fitScale = Math.min(boxW / renderedH, boxH / renderedW);
  return Math.min(fitScale, 1.35);
}

export const PageCard: React.FC<PageCardProps> = ({
  item,
  index,
  isSelected,
  onToggleSelect,
  onToggleDocumentMode,
  onOpenCrop,
  onRotate,
  onDelete,
  isOverlay = false,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
    disabled: isOverlay,
  });

  const style: React.CSSProperties = isOverlay
    ? {}
    : {
        transform: CSS.Transform.toString(transform),
        transition,
      };

  const previewScale = getRotatedPreviewScale(item);
  const pageNumberLabel = String(index + 1).padStart(2, '0');
  const displayPreviewUrl = item.editedPreviewUrl ?? item.previewUrl;

  return (
    <div
      ref={isOverlay ? undefined : setNodeRef}
      style={style}
      {...(isOverlay ? {} : attributes)}
      {...(isOverlay ? {} : listeners)}
      className={[
        'group relative flex flex-col overflow-hidden rounded-lg border bg-[#18181B] select-none touch-none transition-colors',
        isOverlay
          ? 'border-[#3B82F6] shadow-2xl shadow-black/70 cursor-grabbing'
          : isDragging
            ? 'border-[#3B82F6]/60 opacity-35 cursor-grabbing'
            : isSelected
              ? 'border-[#3B82F6] cursor-grab'
              : 'border-[#27272A] hover:border-[#3F3F46] cursor-grab',
      ].join(' ')}
    >
      {/* Top Action Strip */}
      <div className="flex items-center justify-between gap-1 border-b border-[#27272A]/80 bg-[#141417] px-2 py-1.5">
        <div className="flex items-center gap-1.5 text-[#A1A1AA] min-w-0">
          {/* Minimal Selection Checkbox */}
          <button
            type="button"
            role="checkbox"
            aria-checked={isSelected}
            aria-label={`Sayfa ${index + 1} seç`}
            title={isSelected ? 'Seçimi kaldır' : 'Sayfayı seç'}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect(item.id);
            }}
            className={[
              'flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border transition-colors',
              isSelected
                ? 'border-[#3B82F6] bg-[#3B82F6] text-[#FFFFFF]'
                : 'border-[#3F3F46] bg-[#0D0D0F] text-transparent hover:border-[#71717A]',
            ].join(' ')}
          >
            <Check className="h-3 w-3 stroke-[2.5]" />
          </button>

          <GripVertical className="h-3.5 w-3.5 shrink-0 text-[#52525B] group-hover:text-[#A1A1AA] transition-colors" />
          <span className="font-mono-num text-[11px] font-medium text-[#F4F4F5]">
            {pageNumberLabel}
          </span>
          {item.rotation !== 0 && (
            <span className="rounded bg-[#27272A] px-1 py-0.5 font-mono-num text-[10px] text-[#A1A1AA]">
              {item.rotation}°
            </span>
          )}
        </div>

        <div
          className="flex items-center gap-0.5 shrink-0"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            title={
              item.isDocumentMode
                ? 'Belge Modunu Kapat (Orijinal Renk)'
                : 'Belge Modu (Siyah-Beyaz Tarayıcı)'
            }
            aria-label={`Sayfa ${index + 1} belge modu`}
            aria-pressed={item.isDocumentMode}
            onClick={() => onToggleDocumentMode(item.id)}
            className={[
              'flex h-6 w-6 items-center justify-center rounded transition-colors',
              item.isDocumentMode
                ? 'bg-[#27272A] text-[#F4F4F5]'
                : 'text-[#A1A1AA] hover:bg-[#27272A] hover:text-[#F4F4F5] active:bg-[#323236]',
            ].join(' ')}
          >
            <Contrast className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            title="Kırp / Perspektif Düzelt"
            aria-label={`Sayfa ${index + 1} kırp veya düzenle`}
            onClick={() => onOpenCrop(item.id)}
            className={[
              'flex h-6 w-6 items-center justify-center rounded transition-colors',
              item.editedImageBlob
                ? 'bg-[#27272A] text-[#F4F4F5]'
                : 'text-[#A1A1AA] hover:bg-[#27272A] hover:text-[#F4F4F5] active:bg-[#323236]',
            ].join(' ')}
          >
            <Crop className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            title="90° Döndür"
            aria-label={`Sayfa ${index + 1} döndür`}
            onClick={() => onRotate(item.id)}
            className="flex h-6 w-6 items-center justify-center rounded text-[#A1A1AA] transition-colors hover:bg-[#27272A] hover:text-[#F4F4F5] active:bg-[#323236]"
          >
            <RotateCw className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            title="Sayfayı Sil"
            aria-label={`Sayfa ${index + 1} sil`}
            onClick={() => onDelete(item.id)}
            className="flex h-6 w-6 items-center justify-center rounded text-[#A1A1AA] transition-colors hover:bg-red-500/15 hover:text-red-400 active:bg-red-500/25"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Preview Canvas Container */}
      <div className="relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden bg-[#111113] p-2.5">
        <img
          src={displayPreviewUrl}
          alt={item.fileName}
          draggable={false}
          className="max-h-full max-w-full rounded-[2px] object-contain shadow-sm shadow-black/50 transition-transform duration-150"
          style={{
            transform: `rotate(${item.rotation}deg) scale(${previewScale})`,
          }}
        />

        {/* Minimal corner badge for Document Mode */}
        {item.isDocumentMode && (
          <span className="pointer-events-none absolute left-2 bottom-2 rounded border border-[#27272A] bg-[#18181B]/95 px-1.5 py-0.5 font-mono-num text-[10px] font-medium text-[#F4F4F5]">
            S/B
          </span>
        )}
      </div>

      {/* Footer Metadata */}
      <div className="flex items-center justify-between gap-2 border-t border-[#27272A]/80 px-2.5 py-1.5">
        <span
          className="truncate text-[11px] text-[#A1A1AA]"
          title={item.fileName}
        >
          {item.fileName}
        </span>
        <span className="shrink-0 rounded bg-[#27272A]/80 px-1.5 py-0.5 font-mono-num text-[10px] text-[#A1A1AA]">
          {item.type === 'pdf-page'
            ? `PDF ${(item.pageIndex ?? 0) + 1}/${item.totalSourcePages ?? 1}`
            : 'IMG'}
        </span>
      </div>
    </div>
  );
};
