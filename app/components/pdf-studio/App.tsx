'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import {
  AlertCircle,
  CheckSquare,
  FileText,
  Loader2,
  Lock,
  Plus,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CropModal } from './components/CropModal';
import { Dropzone } from './components/Dropzone';
import { PageCard } from './components/PageCard';
import { Toolbar } from './components/Toolbar';
import type { PageItem, PdfSettings, RotationAngle } from './types';
import {
  ACCEPTED_FILE_EXTENSIONS,
  buildItemEditedPreviewUrl,
  buildPdf,
  downloadPdfBytes,
  estimatePdfSizeBytes,
  formatEstimatedSize,
  parsePageRangeInput,
  processIncomingFiles,
  revokePreviewUrls,
} from './utils/pdfEngine';

const DEFAULT_SETTINGS: PdfSettings = {
  pageSize: 'a4',
  margin: 'thin',
  orientation: 'auto',
  compression: 'balanced',
  pageNumbering: {
    enabled: false,
    position: 'bottom-right',
    format: 'current-total',
  },
};

export function App() {
  const [pages, setPages] = useState<PageItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [rangeInput, setRangeInput] = useState<string>('');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('belge');
  const [settings, setSettings] = useState<PdfSettings>(DEFAULT_SETTINGS);
  const [estimatedSizeLabel, setEstimatedSizeLabel] = useState<string | null>(
    null
  );
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [isWindowDragging, setIsWindowDragging] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const addInputRef = useRef<HTMLInputElement>(null);
  const pagesRef = useRef<PageItem[]>(pages);
  pagesRef.current = pages;

  // Release all blob URLs on unmount
  useEffect(() => {
    return () => {
      revokePreviewUrls(pagesRef.current);
    };
  }, []);

  // Pages that will actually be exported (selected pages if any, otherwise all)
  const targetExportPages = useMemo(() => {
    if (selectedIds.size === 0) return pages;
    return pages.filter((p) => selectedIds.has(p.id));
  }, [pages, selectedIds]);

  // Debounced background estimated size calculation
  useEffect(() => {
    if (targetExportPages.length === 0) {
      setEstimatedSizeLabel(null);
      return;
    }

    const timer = window.setTimeout(() => {
      const bytes = estimatePdfSizeBytes(targetExportPages, settings.compression);
      setEstimatedSizeLabel(formatEstimatedSize(bytes));
    }, 220);

    return () => window.clearTimeout(timer);
  }, [targetExportPages, settings.compression]);

  // Desktop + iOS/mobile touch sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 160, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleFilesSelected = useCallback(async (fileList: FileList | File[]) => {
    if (!fileList || fileList.length === 0) return;
    setIsProcessing(true);
    setErrorMessage(null);

    try {
      const { items, errors } = await processIncomingFiles(fileList);
      if (items.length > 0) {
        setPages((prev) => [...prev, ...items]);
      }
      if (errors.length > 0) {
        setErrorMessage(errors.join(' · '));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Dosyalar yüklenemedi.';
      setErrorMessage(msg);
    } finally {
      setIsProcessing(false);
    }
  }, []);

  // Global window drag-and-drop when workspace already has pages
  useEffect(() => {
    let dragCounter = 0;

    const hasFiles = (e: DragEvent) =>
      Array.from(e.dataTransfer?.types ?? []).includes('Files');

    const onDragEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragCounter += 1;
      if (pagesRef.current.length > 0) {
        setIsWindowDragging(true);
      }
    };

    const onDragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
    };

    const onDragLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      dragCounter -= 1;
      if (dragCounter <= 0) {
        dragCounter = 0;
        setIsWindowDragging(false);
      }
    };

    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragCounter = 0;
      setIsWindowDragging(false);
      if (
        pagesRef.current.length > 0 &&
        e.dataTransfer?.files &&
        e.dataTransfer.files.length > 0
      ) {
        void handleFilesSelected(e.dataTransfer.files);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);

    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [handleFilesSelected]);

  const handleToggleSelect = useCallback((id: string) => {
    setRangeInput('');
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const applyRangeSelection = useCallback(
    (value: string) => {
      setRangeInput(value);
      if (!value.trim()) {
        setSelectedIds(new Set());
        return;
      }
      const indices = parsePageRangeInput(value, pages.length);
      const next = new Set<string>();
      for (const idx of indices) {
        const item = pages[idx];
        if (item) next.add(item.id);
      }
      setSelectedIds(next);
    },
    [pages]
  );

  const handleToggleSelectAll = useCallback(() => {
    setRangeInput('');
    setSelectedIds((prev) => {
      if (prev.size > 0) {
        return new Set();
      }
      return new Set(pages.map((p) => p.id));
    });
  }, [pages]);

  const handleToggleDocumentMode = useCallback(async (id: string) => {
    const target = pagesRef.current.find((p) => p.id === id);
    if (!target) return;

    const nextDocMode = !target.isDocumentMode;
    try {
      const nextPreviewUrl = await buildItemEditedPreviewUrl(
        target,
        target.editedImageBlob,
        nextDocMode
      );

      setPages((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          if (item.editedPreviewUrl?.startsWith('blob:')) {
            URL.revokeObjectURL(item.editedPreviewUrl);
          }
          return {
            ...item,
            isDocumentMode: nextDocMode,
            editedPreviewUrl: nextPreviewUrl,
          };
        })
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Belge modu uygulanamadı.';
      setErrorMessage(msg);
    }
  }, []);

  const handleApplyCrop = useCallback(
    async (
      id: string,
      result: { blob: Blob; width: number; height: number }
    ) => {
      const target = pagesRef.current.find((p) => p.id === id);
      if (!target) return;

      const nextPreviewUrl = await buildItemEditedPreviewUrl(
        target,
        result.blob,
        target.isDocumentMode
      );

      setPages((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          if (item.editedPreviewUrl?.startsWith('blob:')) {
            URL.revokeObjectURL(item.editedPreviewUrl);
          }
          return {
            ...item,
            editedImageBlob: result.blob,
            editedPreviewUrl: nextPreviewUrl,
            width: result.width,
            height: result.height,
          };
        })
      );
    },
    []
  );

  const handleResetCrop = useCallback(async (id: string) => {
    const target = pagesRef.current.find((p) => p.id === id);
    if (!target) return;

    const nextPreviewUrl = await buildItemEditedPreviewUrl(
      target,
      undefined,
      target.isDocumentMode
    );

    setPages((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        if (item.editedPreviewUrl?.startsWith('blob:')) {
          URL.revokeObjectURL(item.editedPreviewUrl);
        }
        return {
          ...item,
          editedImageBlob: undefined,
          editedPreviewUrl: nextPreviewUrl,
          width: item.originalWidth,
          height: item.originalHeight,
        };
      })
    );
  }, []);

  const handleRotate = useCallback((id: string) => {
    setPages((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              rotation: (((item.rotation + 90) % 360) as RotationAngle),
            }
          : item
      )
    );
  }, []);

  const handleDelete = useCallback((id: string) => {
    setPages((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        revokePreviewUrls([target]);
      }
      return prev.filter((item) => item.id !== id);
    });
    setSelectedIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const handleClearAll = useCallback(() => {
    setPages((prev) => {
      revokePreviewUrls(prev);
      return [];
    });
    setSelectedIds(new Set());
    setRangeInput('');
    setEditingItemId(null);
    setErrorMessage(null);
  }, []);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragId(null);

    if (over && active.id !== over.id) {
      setPages((prev) => {
        const oldIndex = prev.findIndex((item) => item.id === active.id);
        const newIndex = prev.findIndex((item) => item.id === over.id);
        if (oldIndex === -1 || newIndex === -1) return prev;
        return arrayMove(prev, oldIndex, newIndex);
      });
    }
  };

  const handleExport = useCallback(async () => {
    if (targetExportPages.length === 0 || isExporting) return;
    setIsExporting(true);
    setErrorMessage(null);
    setExportProgress({ current: 0, total: targetExportPages.length });

    try {
      const pdfBytes = await buildPdf(
        targetExportPages,
        settings,
        (current, total) => {
          setExportProgress({ current, total });
        }
      );
      const suffix = selectedIds.size > 0 ? '_secili' : '';
      downloadPdfBytes(pdfBytes, fileName, suffix);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'PDF oluşturulurken hata oluştu.';
      setErrorMessage(msg);
    } finally {
      setIsExporting(false);
      setExportProgress(null);
    }
  }, [targetExportPages, selectedIds.size, settings, fileName, isExporting]);

  const activeItemIndex = activeDragId
    ? pages.findIndex((item) => item.id === activeDragId)
    : -1;
  const activeItem = activeItemIndex >= 0 ? pages[activeItemIndex] : null;
  const editingItem = editingItemId
    ? pages.find((item) => item.id === editingItemId) ?? null
    : null;
  const selectedCount = selectedIds.size;

  return (
    <div className="flex min-h-dvh flex-col bg-[#0D0D0F] text-[#F4F4F5]">
      {/* Hidden file input for "Sayfa Ekle (+)" buttons */}
      <input
        ref={addInputRef}
        type="file"
        multiple
        accept={ACCEPTED_FILE_EXTENSIONS}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleFilesSelected(e.target.files);
            e.target.value = '';
          }
        }}
        className="hidden"
      />

      {/* Top Utility Header */}
      <header className="sticky top-0 z-30 border-b border-[#27272A] bg-[#111113]">
        <div className="mx-auto flex h-13 max-w-[1440px] items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-[#F4F4F5]" />
              <h1 className="text-sm font-semibold tracking-tight text-[#F4F4F5]">
                PDF Aracı
              </h1>
            </div>

            <span className="hidden items-center gap-1 rounded border border-[#27272A] bg-[#18181B] px-2 py-0.5 text-[11px] text-[#A1A1AA] sm:inline-flex">
              <Lock className="h-3 w-3 text-[#71717A]" />
              Tamamen yerel
            </span>

            {pages.length > 0 && (
              <span className="font-mono-num text-xs text-[#A1A1AA]">
                {pages.length} sayfa
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isProcessing && (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#A1A1AA]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span className="hidden sm:inline">İşleniyor...</span>
              </span>
            )}

            <button
              type="button"
              disabled={isProcessing}
              onClick={() => addInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#27272A] bg-[#18181B] px-2.5 py-1.5 text-xs font-medium text-[#F4F4F5] transition-colors hover:border-[#3F3F46] hover:bg-[#202024] disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Sayfa Ekle</span>
            </button>

            {pages.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#27272A] bg-transparent px-2.5 py-1.5 text-xs font-medium text-[#A1A1AA] transition-colors hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Tümünü Temizle</span>
              </button>
            )}
          </div>
        </div>

        {/* Compact Range Selection Sub-bar */}
        {pages.length > 0 && (
          <div className="border-t border-[#27272A]/80 bg-[#0D0D0F]">
            <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-2">
              <div className="flex flex-wrap items-center gap-2">
                <label
                  htmlFor="page-range-input"
                  className="text-[11px] font-medium text-[#A1A1AA]"
                >
                  Sayfa Seç / Böl:
                </label>

                <div className="flex items-center rounded-md border border-[#27272A] bg-[#18181B] px-2 focus-within:border-[#3B82F6]">
                  <input
                    id="page-range-input"
                    type="text"
                    value={rangeInput}
                    onChange={(e) => applyRangeSelection(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        applyRangeSelection(rangeInput);
                      } else if (e.key === 'Escape') {
                        applyRangeSelection('');
                      }
                    }}
                    placeholder="Örn: 1-3, 5"
                    className="w-32 bg-transparent py-1 font-mono-num text-xs text-[#F4F4F5] placeholder-[#52525B] outline-none sm:w-40"
                  />
                  {rangeInput && (
                    <button
                      type="button"
                      onClick={() => applyRangeSelection('')}
                      aria-label="Aralığı temizle"
                      className="ml-1 rounded p-0.5 text-[#71717A] hover:text-[#F4F4F5]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#27272A] bg-[#18181B] px-2.5 py-1 text-[11px] font-medium text-[#A1A1AA] transition-colors hover:border-[#3F3F46] hover:text-[#F4F4F5]"
                >
                  {selectedCount > 0 ? (
                    <>
                      <CheckSquare className="h-3 w-3 text-[#3B82F6]" />
                      <span>Seçimi Temizle</span>
                    </>
                  ) : (
                    <>
                      <Square className="h-3 w-3" />
                      <span>Tümünü Seç</span>
                    </>
                  )}
                </button>
              </div>

              {selectedCount > 0 && (
                <span className="font-mono-num text-[11px] text-[#A1A1AA]">
                  <span className="text-[#F4F4F5] font-medium">
                    {selectedCount}
                  </span>{' '}
                  / {pages.length} sayfa seçili
                </span>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Inline Error Banner */}
      {errorMessage && (
        <div className="border-b border-red-500/20 bg-red-950/30 px-4 py-2">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 text-xs text-red-300">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-400" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              aria-label="Hatayı kapat"
              className="rounded p-0.5 text-red-400 hover:bg-red-500/20 hover:text-red-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <main className="relative flex flex-1 flex-col">
        {pages.length === 0 ? (
          <Dropzone
            onFilesSelected={handleFilesSelected}
            isProcessing={isProcessing}
          />
        ) : (
          <div className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
              onDragCancel={() => setActiveDragId(null)}
            >
              <SortableContext
                items={pages.map((p) => p.id)}
                strategy={rectSortingStrategy}
              >
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                  {pages.map((item, idx) => (
                    <PageCard
                      key={item.id}
                      item={item}
                      index={idx}
                      isSelected={selectedIds.has(item.id)}
                      onToggleSelect={handleToggleSelect}
                      onToggleDocumentMode={handleToggleDocumentMode}
                      onOpenCrop={setEditingItemId}
                      onRotate={handleRotate}
                      onDelete={handleDelete}
                    />
                  ))}

                  {/* Quick inline Add Card at end of grid */}
                  <button
                    type="button"
                    disabled={isProcessing}
                    onClick={() => addInputRef.current?.click()}
                    className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-[#27272A] bg-[#141417]/60 p-4 text-xs text-[#A1A1AA] transition-colors hover:border-[#3F3F46] hover:bg-[#18181B] hover:text-[#F4F4F5] disabled:opacity-50"
                  >
                    <Plus className="h-5 w-5" />
                    <span>Sayfa Ekle</span>
                  </button>
                </div>
              </SortableContext>

              <DragOverlay adjustScale={false}>
                {activeItem ? (
                  <PageCard
                    item={activeItem}
                    index={activeItemIndex}
                    isSelected={selectedIds.has(activeItem.id)}
                    onToggleSelect={handleToggleSelect}
                    onToggleDocumentMode={handleToggleDocumentMode}
                    onOpenCrop={setEditingItemId}
                    onRotate={handleRotate}
                    onDelete={handleDelete}
                    isOverlay
                  />
                ) : null}
              </DragOverlay>
            </DndContext>
          </div>
        )}

        {/* Global Drag Overlay when dragging files onto populated workspace */}
        {isWindowDragging && pages.length > 0 && (
          <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#0D0D0F]/85 p-6">
            <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#3B82F6] bg-[#18181B] px-12 py-10 text-center">
              <Upload className="mb-3 h-7 w-7 text-[#3B82F6]" />
              <p className="text-sm font-medium text-[#F4F4F5]">
                Yeni sayfa eklemek için bırakın
              </p>
              <p className="mt-1 text-xs text-[#A1A1AA]">
                Fotoğraflar ve PDF sayfaları listenin sonuna eklenir
              </p>
            </div>
          </div>
        )}
      </main>

      {/* Crop & Perspective Modal */}
      {editingItem && (
        <CropModal
          item={editingItem}
          onClose={() => setEditingItemId(null)}
          onApply={handleApplyCrop}
          onResetToOriginal={handleResetCrop}
        />
      )}

      {/* Fixed Bottom Action & Settings Bar */}
      <Toolbar
        fileName={fileName}
        onFileNameChange={setFileName}
        settings={settings}
        onSettingsChange={setSettings}
        pageCount={pages.length}
        selectedCount={selectedCount}
        estimatedSizeLabel={estimatedSizeLabel}
        isExporting={isExporting}
        exportProgress={exportProgress}
        onExport={handleExport}
      />
    </div>
  );
}

export default App;
