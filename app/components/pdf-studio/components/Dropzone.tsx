import React, { useRef, useState } from 'react';
import { FilePlus2, Loader2, Upload } from 'lucide-react';
import { ACCEPTED_FILE_EXTENSIONS } from '../utils/pdfEngine';

interface DropzoneProps {
  onFilesSelected: (files: FileList | File[]) => void;
  isProcessing: boolean;
}

export const Dropzone: React.FC<DropzoneProps> = ({
  onFilesSelected,
  isProcessing,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(e.target.files);
      e.target.value = '';
    }
  };

  return (
    <div className="flex flex-1 items-center justify-center p-4 sm:p-8">
      <div
        role="button"
        tabIndex={0}
        onClick={() => !isProcessing && inputRef.current?.click()}
        onKeyDown={(e) => {
          if ((e.key === 'Enter' || e.key === ' ') && !isProcessing) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={[
          'group flex w-full max-w-2xl flex-col items-center justify-center rounded-xl border border-dashed px-6 py-16 text-center transition-colors cursor-pointer outline-none',
          isDragOver
            ? 'border-[#3B82F6] bg-[#3B82F6]/5'
            : 'border-[#27272A] bg-[#18181B] hover:border-[#3F3F46] hover:bg-[#1C1C20] focus-visible:border-[#3B82F6]',
          isProcessing ? 'pointer-events-none opacity-75' : '',
        ].join(' ')}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_FILE_EXTENSIONS}
          onChange={handleInputChange}
          className="hidden"
        />

        <div
          className={[
            'mb-4 flex h-12 w-12 items-center justify-center rounded-lg border transition-colors',
            isDragOver
              ? 'border-[#3B82F6]/50 bg-[#3B82F6]/10 text-[#3B82F6]'
              : 'border-[#27272A] bg-[#111113] text-[#A1A1AA] group-hover:text-[#F4F4F5]',
          ].join(' ')}
        >
          {isProcessing ? (
            <Loader2 className="h-5 w-5 animate-spin text-[#F4F4F5]" />
          ) : isDragOver ? (
            <Upload className="h-5 w-5" />
          ) : (
            <FilePlus2 className="h-5 w-5" />
          )}
        </div>

        <p className="text-sm font-medium text-[#F4F4F5]">
          {isProcessing
            ? 'Dosyalar işleniyor...'
            : isDragOver
              ? 'Dosyaları bırakın'
              : 'Fotoğraf veya PDF dosyalarını buraya sürükleyin'}
        </p>

        <p className="mt-1.5 text-xs text-[#A1A1AA]">
          veya cihazınızdan birden fazla dosya seçin
        </p>

        <button
          type="button"
          disabled={isProcessing}
          onClick={(e) => {
            e.stopPropagation();
            inputRef.current?.click();
          }}
          className="mt-5 inline-flex items-center gap-2 rounded-md border border-[#27272A] bg-[#242428] px-4 py-2 text-xs font-medium text-[#F4F4F5] transition-colors hover:border-[#3F3F46] hover:bg-[#2C2C31] active:bg-[#202024]"
        >
          <FilePlus2 className="h-3.5 w-3.5" />
          Dosya Seç
        </button>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-[#71717A] font-mono-num">
          <span>JPG</span>
          <span>·</span>
          <span>PNG</span>
          <span>·</span>
          <span>WEBP</span>
          <span>·</span>
          <span>HEIC</span>
          <span>·</span>
          <span>PDF</span>
        </div>
      </div>
    </div>
  );
};
