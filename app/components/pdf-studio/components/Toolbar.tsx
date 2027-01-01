import React from 'react';
import { Download, Hash, Loader2 } from 'lucide-react';
import type {
  CompressionLevel,
  MarginOption,
  OrientationOption,
  PageNumberFormat,
  PageNumberPosition,
  PageSizeOption,
  PdfSettings,
} from '../types';

interface ToolbarProps {
  fileName: string;
  onFileNameChange: (value: string) => void;
  settings: PdfSettings;
  onSettingsChange: (next: PdfSettings) => void;
  pageCount: number;
  selectedCount: number;
  estimatedSizeLabel: string | null;
  isExporting: boolean;
  exportProgress: { current: number; total: number } | null;
  onExport: () => void;
}

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: SegmentedOption<T>[];
  onChange: (val: T) => void;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="hidden text-[11px] text-[#71717A] 2xl:inline">
        {label}
      </span>
      <div
        role="group"
        aria-label={label}
        className="inline-flex rounded-md border border-[#27272A] bg-[#0D0D0F] p-0.5"
      >
        {options.map((opt) => {
          const active = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className={[
                'whitespace-nowrap rounded-[4px] px-2 py-1 text-[11px] font-medium transition-colors',
                active
                  ? 'bg-[#27272A] text-[#F4F4F5]'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]',
              ].join(' ')}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const PAGE_SIZE_OPTIONS: SegmentedOption<PageSizeOption>[] = [
  { value: 'a4', label: 'A4' },
  { value: 'auto', label: 'Orijinal' },
];

const MARGIN_OPTIONS: SegmentedOption<MarginOption>[] = [
  { value: 'thin', label: 'İnce' },
  { value: 'none', label: 'Yok' },
];

const ORIENTATION_OPTIONS: SegmentedOption<OrientationOption>[] = [
  { value: 'auto', label: 'Oto' },
  { value: 'portrait', label: 'Dikey' },
  { value: 'landscape', label: 'Yatay' },
];

const COMPRESSION_OPTIONS: SegmentedOption<CompressionLevel>[] = [
  { value: 'original', label: 'Orijinal' },
  { value: 'balanced', label: 'Dengeli' },
  { value: 'small', label: 'Küçük Boyut' },
];

const NUMBER_POSITION_OPTIONS: SegmentedOption<PageNumberPosition>[] = [
  { value: 'bottom-right', label: 'Sağ Alt' },
  { value: 'bottom-center', label: 'Orta Alt' },
];

const NUMBER_FORMAT_OPTIONS: SegmentedOption<PageNumberFormat>[] = [
  { value: 'current-total', label: '1 / 12' },
  { value: 'current', label: '1' },
];

export const Toolbar: React.FC<ToolbarProps> = ({
  fileName,
  onFileNameChange,
  settings,
  onSettingsChange,
  pageCount,
  selectedCount,
  estimatedSizeLabel,
  isExporting,
  exportProgress,
  onExport,
}) => {
  const canExport = pageCount > 0 && !isExporting;
  const hasSelection = selectedCount > 0;
  const numbering = settings.pageNumbering;

  const buttonLabel = hasSelection
    ? `Seçili Sayfaları İndir (${selectedCount} Sayfa)`
    : pageCount > 0
      ? `PDF İndir (${pageCount} Sayfa)`
      : 'PDF İndir';

  return (
    <footer className="sticky bottom-0 z-30 border-t border-[#27272A] bg-[#141417]">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
        {/* Left: Filename input + Page, Compression & Page Numbering settings */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {/* Output Filename Input */}
          <div className="flex min-w-[160px] flex-1 items-center rounded-md border border-[#27272A] bg-[#0D0D0F] px-2.5 focus-within:border-[#3B82F6] sm:flex-none sm:w-44">
            <input
              type="text"
              value={fileName}
              onChange={(e) => onFileNameChange(e.target.value)}
              placeholder="belge"
              aria-label="Çıktı PDF dosya adı"
              className="w-full bg-transparent py-1.5 text-xs text-[#F4F4F5] placeholder-[#52525B] outline-none"
            />
            <span className="shrink-0 pl-1 font-mono-num text-[11px] text-[#71717A]">
              {hasSelection ? '_secili.pdf' : '.pdf'}
            </span>
          </div>

          <div className="hidden h-5 w-px bg-[#27272A] sm:block" />

          {/* Compression 3-step Segmented Control */}
          <SegmentedControl
            label="Kalite"
            value={settings.compression}
            options={COMPRESSION_OPTIONS}
            onChange={(compression) =>
              onSettingsChange({ ...settings, compression })
            }
          />

          <div className="hidden h-5 w-px bg-[#27272A] md:block" />

          {/* Page Layout Quick Settings */}
          <div className="flex flex-wrap items-center gap-2">
            <SegmentedControl
              label="Boyut"
              value={settings.pageSize}
              options={PAGE_SIZE_OPTIONS}
              onChange={(pageSize) =>
                onSettingsChange({ ...settings, pageSize })
              }
            />
            <SegmentedControl
              label="Boşluk"
              value={settings.margin}
              options={MARGIN_OPTIONS}
              onChange={(margin) => onSettingsChange({ ...settings, margin })}
            />
            <SegmentedControl
              label="Yön"
              value={settings.orientation}
              options={ORIENTATION_OPTIONS}
              onChange={(orientation) =>
                onSettingsChange({ ...settings, orientation })
              }
            />
          </div>

          <div className="hidden h-5 w-px bg-[#27272A] md:block" />

          {/* Page Numbering Toggle + Inline Options */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              role="switch"
              aria-checked={numbering.enabled}
              onClick={() =>
                onSettingsChange({
                  ...settings,
                  pageNumbering: {
                    ...numbering,
                    enabled: !numbering.enabled,
                  },
                })
              }
              className={[
                'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors',
                numbering.enabled
                  ? 'border-[#3F3F46] bg-[#27272A] text-[#F4F4F5]'
                  : 'border-[#27272A] bg-[#0D0D0F] text-[#A1A1AA] hover:text-[#F4F4F5]',
              ].join(' ')}
            >
              <Hash className="h-3 w-3" />
              <span>Sayfa Numarası</span>
            </button>

            {numbering.enabled && (
              <>
                <SegmentedControl
                  label="Konum"
                  value={numbering.position}
                  options={NUMBER_POSITION_OPTIONS}
                  onChange={(position) =>
                    onSettingsChange({
                      ...settings,
                      pageNumbering: { ...numbering, position },
                    })
                  }
                />
                <SegmentedControl
                  label="Format"
                  value={numbering.format}
                  options={NUMBER_FORMAT_OPTIONS}
                  onChange={(format) =>
                    onSettingsChange({
                      ...settings,
                      pageNumbering: { ...numbering, format },
                    })
                  }
                />
              </>
            )}
          </div>
        </div>

        {/* Right: Estimated size + Primary Download CTA */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
          {pageCount > 0 && estimatedSizeLabel && (
            <span className="text-right font-mono-num text-[11px] text-[#A1A1AA] sm:text-left whitespace-nowrap">
              Tahmini: ~{estimatedSizeLabel}
            </span>
          )}

          <button
            type="button"
            disabled={!canExport}
            onClick={onExport}
            className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-md bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#09090B] transition-colors hover:bg-[#E4E4E7] active:bg-[#D4D4D8] disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
          >
            {isExporting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>
                  {exportProgress && exportProgress.total > 0
                    ? `Hazırlanıyor... (${exportProgress.current}/${exportProgress.total})`
                    : 'Hazırlanıyor...'}
                </span>
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" />
                <span>{buttonLabel}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </footer>
  );
};
