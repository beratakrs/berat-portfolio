import React, { useMemo, useRef } from 'react';
import { Download, Hammer, HardDrive, Upload } from 'lucide-react';
import { AssemblyError } from '../emulator';

interface CodeEditorProps {
  sourceCode: string;
  onChangeSource: (next: string) => void;
  onAssembleAndLoad: () => void;
  onSaveToDisk?: () => void;
  lineToAddress: Record<number, number>;
  activeLine: number | null;
  breakpoints: number[];
  lastTriggeredBreakpoint: number | null;
  onToggleBreakpoint: (address: number) => void;
  status: {
    type: 'idle' | 'success' | 'error';
    message: string;
    errors?: AssemblyError[];
  };
}

const MNEMONICS = new Set([
  'NOP', 'LDI', 'LOAD', 'STORE', 'MOV', 'LOAD16', 'STORE16', 'STOREX', 'LOADX',
  'LOADI', 'STOREI', 'ADD', 'SUB', 'AND', 'OR', 'XOR', 'CMP', 'ADDI', 'SUBI',
  'CMPI', 'SHL', 'SHR', 'NOT', 'INC', 'DEC', 'JMP', 'JZ', 'JNZ', 'JC', 'JN',
  'JMP16', 'JZ16', 'JNZ16', 'JC16', 'JN16', 'PUSH', 'POP', 'CALL', 'RET',
  'CLI', 'STI', 'IRET', 'UMODE', 'SYSCALL', 'HALT',
]);

function highlightAsmLine(line: string): React.ReactNode {
  // Yorum kısmını ayır
  let commentIdx = -1;
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === "'") inQuotes = !inQuotes;
    else if (line[i] === ';' && !inQuotes) {
      commentIdx = i;
      break;
    }
  }

  const codePart = commentIdx === -1 ? line : line.slice(0, commentIdx);
  const commentPart = commentIdx === -1 ? '' : line.slice(commentIdx);

  // Kod kısmını token'lara böl
  const tokens = codePart.split(/(\s+|,|\[|\]|:|\+)/);

  return (
    <>
      {tokens.map((tok, i) => {
        if (!tok) return null;
        const upper = tok.toUpperCase();
        // Etiket (sonraki token ':' ise)
        if (tokens[i + 1] === ':' && /^[A-Za-z_][A-Za-z0-9_]*$/.test(tok)) {
          return (
            <span key={i} className="font-bold text-[#34d399]">
              {tok}
            </span>
          );
        }
        if (tok === ':') {
          return (
            <span key={i} className="text-[#34d399]">
              :
            </span>
          );
        }
        // Direktif (.org, .byte, .data)
        if (/^\.(ORG|BYTE|DATA)$/i.test(tok)) {
          return (
            <span key={i} className="font-semibold text-[#c084fc]">
              {tok}
            </span>
          );
        }
        // Komutlar (Cyan)
        if (MNEMONICS.has(upper)) {
          return (
            <span key={i} className="font-semibold text-[#22d3ee]">
              {tok}
            </span>
          );
        }
        // Registerlar (Amber)
        if (/^R[0-7]$/i.test(tok)) {
          return (
            <span key={i} className="font-semibold text-[#f59e0b]">
              {tok}
            </span>
          );
        }
        // Sayılar ve karakter literalleri
        if (/^(#?0x[0-9a-f]+|#?0b[01_]+|#?-?\d+|'.')$/i.test(tok)) {
          return (
            <span key={i} className="text-[#fde047]">
              {tok}
            </span>
          );
        }
        return (
          <span key={i} className="text-[#e6edf3]">
            {tok}
          </span>
        );
      })}
      {commentPart && (
        <span className="italic text-[#64748b]">{commentPart}</span>
      )}
      {line.length === 0 && '\u00A0'}
    </>
  );
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  sourceCode,
  onChangeSource,
  onAssembleAndLoad,
  onSaveToDisk,
  lineToAddress,
  activeLine,
  breakpoints,
  lastTriggeredBreakpoint,
  onToggleBreakpoint,
  status,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const preRef = useRef<HTMLPreElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const lines = useMemo(() => sourceCode.split(/\r?\n/), [sourceCode]);
  const bpSet = useMemo(() => new Set(breakpoints), [breakpoints]);
  const errorLines = useMemo(
    () => new Set((status.errors ?? []).map((e) => e.line)),
    [status.errors]
  );

  const syncScroll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (preRef.current) {
      preRef.current.scrollTop = ta.scrollTop;
      preRef.current.scrollLeft = ta.scrollLeft;
    }
    if (gutterRef.current) {
      gutterRef.current.scrollTop = ta.scrollTop;
    }
  };

  const handleDownloadAsm = () => {
    const blob = new Blob([sourceCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'program.asm';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadAsm = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onChangeSource(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="flex flex-1 min-h-0 flex-col bg-[#0b1017]">
      {/* Kompakt Aksiyon Barı */}
      <div className="flex items-center justify-between gap-1.5 border-b border-[#1b2230] bg-[#10151e] px-2.5 py-1.5">
        <button
          onClick={onAssembleAndLoad}
          title="Derle ve RAM'e Yükle (Ctrl + Enter)"
          className="flex items-center gap-1.5 rounded border border-[#10b981]/60 bg-[#10b981]/15 px-2.5 py-1 font-mono text-[10.5px] font-bold text-[#34d399] transition hover:bg-[#10b981]/25"
        >
          <Hammer className="h-3 w-3" />
          Derle ve Yükle
          <span className="ml-0.5 rounded bg-[#0d1117]/70 px-1 text-[8.5px] text-[#8b949e]">
            Ctrl+↵
          </span>
        </button>

        <div className="flex items-center gap-1">
          {onSaveToDisk && (
            <button
              onClick={onSaveToDisk}
              title="Assembly kodunu 32 KB Mini-FS Disk'e kaydet (ör. TEST.ASM)"
              className="flex items-center gap-1 rounded border border-[#f59e0b]/55 bg-[#f59e0b]/15 px-2 py-1 font-mono text-[10px] font-bold text-[#fde047] transition hover:bg-[#f59e0b]/25"
            >
              <HardDrive className="h-3 w-3" />
              Diske Kaydet
            </button>
          )}
          <button
            onClick={handleDownloadAsm}
            title="Kaynak kodu .asm dosyası olarak indir"
            className="flex items-center gap-1 rounded border border-[#263244] bg-[#161b22] px-1.5 py-1 font-mono text-[10px] text-[#c9d1d9] transition hover:border-[#22d3ee]/60 hover:text-[#22d3ee]"
          >
            <Download className="h-3 w-3" />
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            title="Bilgisayardan .asm dosyası yükle"
            className="flex items-center gap-1 rounded border border-[#263244] bg-[#161b22] px-1.5 py-1 font-mono text-[10px] text-[#c9d1d9] transition hover:border-[#eab308]/60 hover:text-[#fde047]"
          >
            <Upload className="h-3 w-3" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".asm,.s,.txt"
            onChange={handleUploadAsm}
            className="hidden"
          />
        </div>
      </div>

      {/* Satır Numaralı + Breakpoint Gutter'lı + Syntax Renkli Editör Alanı */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden font-mono text-[11px] leading-[19px]">
        {/* Sol Gutter: Breakpoint Noktası + Satır Numarası */}
        <div
          ref={gutterRef}
          className="w-11 shrink-0 overflow-hidden border-r border-[#1c2533] bg-[#0e141d] py-2 select-none"
        >
          {lines.map((_, idx) => {
            const lineNum = idx + 1;
            const addr = lineToAddress[lineNum];
            const hasAddr = addr !== undefined;
            const hasBp = hasAddr && bpSet.has(addr);
            const isTriggered = hasAddr && lastTriggeredBreakpoint === addr;
            const isActive = activeLine === lineNum;
            const isError = errorLines.has(lineNum);

            return (
              <div
                key={lineNum}
                onClick={() => {
                  if (hasAddr) onToggleBreakpoint(addr);
                }}
                title={
                  hasAddr
                    ? `Satır ${lineNum} (0x${addr
                        .toString(16)
                        .padStart(4, '0')
                        .toUpperCase()}) — Breakpoint için tıkla`
                    : `Satır ${lineNum}`
                }
                className={`flex h-[19px] items-center justify-between px-1.5 ${
                  hasAddr ? 'cursor-pointer hover:bg-[#1a2230]' : ''
                } ${isActive ? 'bg-[#eab308]/20' : ''} ${
                  isError ? 'bg-[#ef4444]/20' : ''
                }`}
              >
                <span className="flex h-3 w-3 items-center justify-center">
                  {hasBp ? (
                    <span
                      className={`h-2.5 w-2.5 rounded-full bg-[#ef4444] ${
                        isTriggered
                          ? 'animate-ping ring-2 ring-[#fca5a5]'
                          : 'shadow-[0_0_6px_#ef4444]'
                      }`}
                    />
                  ) : hasAddr ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-transparent hover:bg-[#ef4444]/40" />
                  ) : null}
                </span>
                <span
                  className={`text-[9.5px] ${
                    isError
                      ? 'font-bold text-[#f87171]'
                      : isActive
                      ? 'font-bold text-[#fde047]'
                      : 'text-[#586577]'
                  }`}
                >
                  {lineNum}
                </span>
              </div>
            );
          })}
        </div>

        {/* Sağ Kod Katmanı: Altında Syntax Highlight <pre>, üstünde şeffaf <textarea> */}
        <div className="relative flex-1 min-w-0 overflow-hidden">
          <pre
            ref={preRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 m-0 overflow-hidden whitespace-pre p-2 font-mono text-[11px] leading-[19px]"
          >
            {lines.map((line, idx) => {
              const lineNum = idx + 1;
              const isActive = activeLine === lineNum;
              const isError = errorLines.has(lineNum);
              return (
                <div
                  key={idx}
                  className={`h-[19px] ${
                    isError
                      ? 'bg-[#ef4444]/15'
                      : isActive
                      ? 'bg-[#eab308]/16'
                      : ''
                  }`}
                >
                  {highlightAsmLine(line)}
                </div>
              );
            })}
          </pre>

          <textarea
            ref={textareaRef}
            value={sourceCode}
            onChange={(e) => onChangeSource(e.target.value)}
            onScroll={syncScroll}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                onAssembleAndLoad();
              } else if (e.key === 'Tab') {
                e.preventDefault();
                const ta = e.currentTarget;
                const start = ta.selectionStart;
                const end = ta.selectionEnd;
                const next =
                  sourceCode.slice(0, start) + '  ' + sourceCode.slice(end);
                onChangeSource(next);
                requestAnimationFrame(() => {
                  ta.selectionStart = ta.selectionEnd = start + 2;
                });
              }
            }}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            className="absolute inset-0 h-full w-full resize-none overflow-auto whitespace-pre bg-transparent p-2 font-mono text-[11px] leading-[19px] text-transparent caret-[#22d3ee] outline-none selection:bg-[#22d3ee]/25"
          />
        </div>
      </div>

      {/* Derleme Durum Çubuğu */}
      <div
        className={`flex items-center justify-between border-t px-2.5 py-1 font-mono text-[10px] ${
          status.type === 'error'
            ? 'border-[#ef4444]/50 bg-[#ef4444]/15 text-[#fca5a5]'
            : status.type === 'success'
            ? 'border-[#10b981]/40 bg-[#10b981]/12 text-[#34d399]'
            : 'border-[#1b2230] bg-[#10151e] text-[#8b949e]'
        }`}
      >
        <span className="truncate">{status.message}</span>
        <span className="ml-2 shrink-0 text-[9px] opacity-75">
          F5: Play • F10: Inst
        </span>
      </div>
    </div>
  );
};
