import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Cpu,
  FileText,
  FolderOpen,
  Gamepad2,
  HardDrive,
  Play,
  Power,
  RotateCcw,
  Save,
  Send,
  Shield,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import { EmulatorSnapshot } from '../emulator';
import { getVramColor, VRAM_PALETTE } from '../visualization/phase2Helpers';

export type DesktopWindowId =
  | 'TERMINAL'
  | 'FILES'
  | 'SNAKE'
  | 'SYSTEM'
  | 'NOTEPAD';

interface MicroOSDesktopProps {
  snapshot: EmulatorSnapshot;
  expanded: boolean;
  onSendUART: (text: string) => void;
  onClearUART: () => void;
  onPushKey: (code: number, label: string) => void;
  onReadDiskFile: (name: string) => string | null;
  onSaveDiskFile: (name: string, content: string) => { ok: boolean; message: string };
  onDeleteDiskFile: (name: string) => void;
  onRunDiskFile: (name: string) => void;
  onLaunchSnake: () => void;
  onBootFromBios: () => void;
  onToggleMultitask: () => void;
  onReturnToCLI: () => void;
}

const WINDOW_META: Record<DesktopWindowId, { title: string; accent: string }> = {
  TERMINAL: { title: 'UART Terminal', accent: '#34d399' },
  FILES: { title: 'Dosyalar (32 KB Mini-FS)', accent: '#eab308' },
  SNAKE: { title: 'Snake • 16×16 VRAM', accent: '#22d3ee' },
  SYSTEM: { title: 'Sistem İzleyici', accent: '#c084fc' },
  NOTEPAD: { title: 'Not Defteri', accent: '#60a5fa' },
};

const DEFAULT_POSITIONS: Record<DesktopWindowId, { x: number; y: number }> = {
  TERMINAL: { x: 84, y: 12 },
  FILES: { x: 102, y: 24 },
  SNAKE: { x: 120, y: 10 },
  SYSTEM: { x: 96, y: 18 },
  NOTEPAD: { x: 114, y: 22 },
};

const hex2 = (n: number) => `0x${(n & 0xff).toString(16).padStart(2, '0').toUpperCase()}`;
const hex4 = (n: number) => `0x${(n & 0xffff).toString(16).padStart(4, '0').toUpperCase()}`;

export const MicroOSDesktop: React.FC<MicroOSDesktopProps> = ({
  snapshot,
  expanded,
  onSendUART,
  onClearUART,
  onPushKey,
  onReadDiskFile,
  onSaveDiskFile,
  onDeleteDiskFile,
  onRunDiskFile,
  onLaunchSnake,
  onBootFromBios,
  onToggleMultitask,
  onReturnToCLI,
}) => {
  // Açık pencereler (dizinin son elemanı en üstte / aktif odak)
  const [openWindows, setOpenWindows] = useState<DesktopWindowId[]>(['FILES']);
  const [winPos, setWinPos] = useState<Record<DesktopWindowId, { x: number; y: number }>>(
    DEFAULT_POSITIONS
  );

  // Terminal içi komut satırı
  const [termCmd, setTermCmd] = useState('');
  const termPreRef = useRef<HTMLPreElement | null>(null);

  // Not Defteri durumu
  const [noteFileName, setNoteFileName] = useState('README.TXT');
  const [noteContent, setNoteContent] = useState(
    () => onReadDiskFile('README.TXT') ?? ''
  );
  const [noteStatus, setNoteStatus] = useState<string>('');

  // Pencere sürükleme durumu
  const dragRef = useRef<{
    id: DesktopWindowId | null;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ id: null, startX: 0, startY: 0, origX: 0, origY: 0 });

  useEffect(() => {
    if (termPreRef.current) {
      termPreRef.current.scrollTop = termPreRef.current.scrollHeight;
    }
  }, [snapshot.uart.output, openWindows]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      const d = dragRef.current;
      if (!d.id) return;
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      const id = d.id;
      setWinPos((prev) => ({
        ...prev,
        [id]: {
          x: Math.max(4, Math.min(expanded ? 340 : 80, d.origX + dx)),
          y: Math.max(4, Math.min(220, d.origY + dy)),
        },
      }));
    };
    const onUp = () => {
      dragRef.current.id = null;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [expanded]);

  const openOrFocus = (id: DesktopWindowId) => {
    setOpenWindows((prev) => {
      const filtered = prev.filter((w) => w !== id);
      // En fazla 3 pencere açık kalsın (okunaklılık ve ferahlık için)
      const trimmed = filtered.length >= 3 ? filtered.slice(filtered.length - 2) : filtered;
      return [...trimmed, id];
    });
  };

  const closeWindow = (id: DesktopWindowId) => {
    setOpenWindows((prev) => prev.filter((w) => w !== id));
  };

  const handleOpenInNotepad = (fileName: string) => {
    const content = onReadDiskFile(fileName);
    setNoteFileName(fileName);
    setNoteContent(content ?? '');
    setNoteStatus(`Açıldı: ${fileName}`);
    openOrFocus('NOTEPAD');
  };

  const handleSaveNote = () => {
    const res = onSaveDiskFile(noteFileName, noteContent);
    setNoteStatus(res.message);
  };

  const handleOpenSnakeApp = () => {
    openOrFocus('SNAKE');
    // Eğer Snake henüz LCD'de başlamadıysa otomatik başlat
    if (!snapshot.display.lcdLine1.startsWith('SNAKE!') && !snapshot.display.lcdLine1.includes('GAME OVER')) {
      onLaunchSnake();
    }
  };

  const handleRunFromFiles = (name: string) => {
    if (name.toUpperCase() === 'SNAKE.ASM') {
      openOrFocus('SNAKE');
      onLaunchSnake();
    } else {
      onRunDiskFile(name);
      openOrFocus('TERMINAL');
    }
  };

  const activeWindowId =
    openWindows.length > 0 ? openWindows[openWindows.length - 1] : null;

  const { cpu, cache, mmu, disk, io, vram, display, uart, scheduler } = snapshot;
  const hiScore = disk.data[0x7ff0] ?? 0;

  return (
    <div
      className={`relative flex flex-col overflow-hidden rounded-lg border border-[#1f2c3f] bg-gradient-to-br from-[#080d15] via-[#0c1422] to-[#070b12] font-mono ${
        expanded ? 'h-[470px]' : 'h-[352px]'
      }`}
    >
      {/* ===================================================================
       * 1. ÜST DURUM ÇUBUĞU (TOP BAR)
       * ================================================================= */}
      <div className="z-20 flex h-7 shrink-0 items-center justify-between border-b border-[#1d2a3d] bg-[#0a1019]/90 px-2.5 text-[9.5px] backdrop-blur-md">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="inline-block h-2 w-2 rounded-full bg-[#22d3ee] shadow-[0_0_6px_#22d3ee]" />
          <span className="font-bold text-[#e6edf3]">Micro-OS v1.0</span>
          <span className="text-[#475569]">•</span>
          <span className="truncate text-[#67e8f9]">
            {activeWindowId ? WINDOW_META[activeWindowId].title : 'Masaüstü'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0 text-[9px]">
          <span
            className={`font-bold ${
              mmu.faultCode !== 0
                ? 'text-[#f87171]'
                : mmu.enabled
                ? 'text-[#34d399]'
                : 'text-[#64748b]'
            }`}
            title="MMU & CPU Yetki Modu"
          >
            MMU:{mmu.enabled ? (cpu.privilegeMode === 'USER' ? 'USR' : 'KRN') : 'OFF'}
          </span>
          <span className="text-[#22d3ee]" title="L1 Cache Hit Rate">
            L1:{cache.enabled ? `${cache.hitRate.toFixed(0)}%` : 'OFF'}
          </span>
          <span className="text-[#fde047]" title="32 KB Mini-FS Disk Doluluğu">
            DSK:{disk.usagePercent}%
          </span>
          <span className="text-[#94a3b8]" title="Hardware Timer (0x0503)">
            T:{hex2(io.timerCounter).slice(2)}
          </span>
        </div>
      </div>

      {/* ===================================================================
       * 2. MASAÜSTÜ ALANI (İKONLAR + YÜZEN PENCERELER)
       * ================================================================= */}
      <div
        className="relative flex-1 overflow-hidden"
        style={{
          backgroundImage:
            'radial-gradient(rgba(34,211,238,0.09) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      >
        {/* Sol Sütun: Masaüstü İkonları */}
        <div className="absolute left-2 top-2 z-10 flex flex-col gap-1.5">
          {[
            {
              id: 'TERMINAL' as const,
              label: 'Terminal',
              icon: <Terminal className="h-4 w-4 text-[#34d399]" />,
              onClick: () => openOrFocus('TERMINAL'),
            },
            {
              id: 'FILES' as const,
              label: 'Dosyalar',
              icon: <FolderOpen className="h-4 w-4 text-[#fde047]" />,
              onClick: () => openOrFocus('FILES'),
            },
            {
              id: 'SNAKE' as const,
              label: 'Snake',
              icon: <Gamepad2 className="h-4 w-4 text-[#22d3ee]" />,
              onClick: handleOpenSnakeApp,
            },
            {
              id: 'SYSTEM' as const,
              label: 'Sistem',
              icon: <Activity className="h-4 w-4 text-[#c084fc]" />,
              onClick: () => openOrFocus('SYSTEM'),
            },
            {
              id: 'NOTEPAD' as const,
              label: 'Notlar',
              icon: <FileText className="h-4 w-4 text-[#60a5fa]" />,
              onClick: () => openOrFocus('NOTEPAD'),
            },
          ].map((app) => {
            const isOpen = openWindows.includes(app.id);
            return (
              <button
                key={app.id}
                onClick={app.onClick}
                className={`group flex w-[62px] flex-col items-center gap-0.5 rounded-lg border p-1.5 transition ${
                  isOpen
                    ? 'border-[#22d3ee]/45 bg-[#132236]/80'
                    : 'border-transparent bg-[#0d1522]/60 hover:border-[#2a3b52] hover:bg-[#131e30]/85'
                }`}
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0b111c] shadow-inner group-hover:scale-105 transition-transform">
                  {app.icon}
                </div>
                <span className="text-[8.5px] font-semibold text-[#cbd5e1]">
                  {app.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Açık Pencereler (Z-Index sıralı, sürüklenebilir, kapatılabilir) */}
        {openWindows.map((winId, idx) => {
          const isFocused = idx === openWindows.length - 1;
          const pos = winPos[winId];
          const meta = WINDOW_META[winId];
          const winWidth = expanded
            ? winId === 'SNAKE'
              ? 300
              : 430
            : winId === 'SNAKE'
            ? 248
            : 256;

          return (
            <div
              key={winId}
              onMouseDown={() => {
                if (!isFocused) openOrFocus(winId);
              }}
              style={{
                left: expanded ? pos.x : Math.min(pos.x, 76),
                top: pos.y,
                width: winWidth,
                zIndex: 20 + idx,
              }}
              className={`absolute flex flex-col overflow-hidden rounded-lg border bg-[#0e1521]/95 shadow-[0_14px_34px_rgba(0,0,0,0.75)] backdrop-blur-md transition-shadow ${
                isFocused
                  ? 'border-[#22d3ee]/70 ring-1 ring-[#22d3ee]/25'
                  : 'border-[#263449] opacity-92'
              }`}
            >
              {/* Pencere Başlık Çubuğu */}
              <div
                onMouseDown={(e) => {
                  e.stopPropagation();
                  openOrFocus(winId);
                  dragRef.current = {
                    id: winId,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: expanded ? pos.x : Math.min(pos.x, 76),
                    origY: pos.y,
                  };
                }}
                className="flex cursor-grab items-center justify-between border-b border-[#1e2a3c] bg-[#141e2e] px-2.5 py-1.5 active:cursor-grabbing"
              >
                <div className="flex items-center gap-1.5">
                  <span
                    style={{ backgroundColor: meta.accent }}
                    className="inline-block h-2 w-2 rounded-full"
                  />
                  <span className="text-[10px] font-bold text-[#e6edf3]">
                    {meta.title}
                  </span>
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    closeWindow(winId);
                  }}
                  className="flex h-4 w-4 items-center justify-center rounded text-[#8b949e] hover:bg-[#ef4444]/25 hover:text-[#fca5a5]"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>

              {/* Pencere İçeriği */}
              <div className="p-2 text-[10px] text-[#e6edf3]">
                {winId === 'TERMINAL' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[9px] text-[#6ee7b7]">
                      <span>UART 0x0510–0x0513</span>
                      <button
                        onClick={onClearUART}
                        className="rounded border border-[#1f4d3a] bg-[#0b1f17] px-1.5 py-0.5 hover:border-[#34d399]"
                      >
                        CLS
                      </button>
                    </div>
                    <pre
                      ref={termPreRef}
                      className={`${
                        expanded ? 'h-56' : 'h-40'
                      } overflow-y-auto whitespace-pre-wrap break-words rounded border border-[#143326] bg-[#060c0a] p-2 text-[10px] leading-relaxed text-[#6ee7b7]`}
                    >
                      {uart.output || '; UART hazır — HELP veya DIR yazın.\n'}
                    </pre>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!termCmd.trim()) return;
                        onSendUART(termCmd.trim());
                        setTermCmd('');
                      }}
                      className="flex items-center gap-1 rounded border border-[#1a3d2e] bg-[#08120e] px-1.5 py-1"
                    >
                      <span className="font-bold text-[#34d399]">&gt;</span>
                      <input
                        type="text"
                        value={termCmd}
                        onChange={(e) => setTermCmd(e.target.value)}
                        placeholder="HELP, DIR, RUN SNAKE..."
                        className="flex-1 bg-transparent text-[10px] text-[#a7f3d0] outline-none"
                      />
                      <button
                        type="submit"
                        className="rounded bg-[#10b981]/20 p-1 text-[#6ee7b7] hover:bg-[#10b981]/35"
                      >
                        <Send className="h-2.5 w-2.5" />
                      </button>
                    </form>
                  </div>
                )}

                {winId === 'FILES' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[9px] text-[#8b949e]">
                      <span className="flex items-center gap-1 text-[#fde047]">
                        <HardDrive className="h-3 w-3" />
                        {disk.usedBytes} / {disk.totalBytes} B ({disk.usagePercent}%)
                      </span>
                      <span>{disk.files.length} dosya</span>
                    </div>
                    <div
                      className={`${
                        expanded ? 'max-h-64' : 'max-h-48'
                      } overflow-y-auto space-y-1`}
                    >
                      {disk.files.map((f) => (
                        <div
                          key={f.index}
                          className="flex items-center justify-between gap-1 rounded border border-[#1e2a3b] bg-[#0a1019] px-2 py-1"
                        >
                          <button
                            onClick={() => {
                              if (!f.protected) handleOpenInNotepad(f.name);
                            }}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div
                              className={`truncate text-[10px] font-bold ${
                                f.type === 'SYS'
                                  ? 'text-[#67e8f9]'
                                  : f.type === 'ASM'
                                  ? 'text-[#d8b4fe]'
                                  : 'text-[#fde047]'
                              }`}
                            >
                              {f.name}
                            </div>
                            <div className="text-[8.5px] text-[#64748b]">
                              {f.size} B • {f.type}
                              {f.protected ? ' [RO]' : ''}
                            </div>
                          </button>

                          <div className="flex shrink-0 items-center gap-1">
                            {f.type === 'ASM' && (
                              <button
                                onClick={() => handleRunFromFiles(f.name)}
                                title="Çalıştır"
                                className="rounded bg-[#10b981]/20 px-1.5 py-0.5 text-[9px] font-bold text-[#34d399] hover:bg-[#10b981]/35"
                              >
                                <Play className="h-2.5 w-2.5" />
                              </button>
                            )}
                            {!f.protected && (
                              <button
                                onClick={() => onDeleteDiskFile(f.name)}
                                title="Sil"
                                className="rounded bg-[#ef4444]/15 p-1 text-[#fca5a5] hover:bg-[#ef4444]/30"
                              >
                                <Trash2 className="h-2.5 w-2.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {winId === 'SNAKE' && (
                  <div className="space-y-2">
                    {/* Canlı 16x16 VRAM (0x0400 - 0x04FF) Ekranı */}
                    <div className="relative mx-auto w-full max-w-[240px] overflow-hidden rounded border border-[#1e3148] bg-[#05080d] p-1.5">
                      <div
                        className="grid gap-[1.5px]"
                        style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}
                      >
                        {Array.from(vram).map((val, i) => {
                          const col = getVramColor(val);
                          const lit = (val & 0x07) !== 0;
                          return (
                            <div
                              key={i}
                              title={`${hex4(0x0400 + i)} (${
                                VRAM_PALETTE[val & 0x07]?.name ?? ''
                              })`}
                              style={{
                                backgroundColor: col,
                                boxShadow: lit ? `0 0 5px ${col}88` : undefined,
                              }}
                              className="aspect-square w-full rounded-[1.5px]"
                            />
                          );
                        })}
                      </div>
                    </div>

                    {/* Skor + Rekor + Kontroller */}
                    <div className="flex items-center justify-between gap-1.5 rounded border border-[#1d2a3d] bg-[#090f17] px-2 py-1.5">
                      <div className="flex items-center gap-2">
                        <div className="rounded bg-[#190f09] px-1.5 py-0.5 text-center border border-[#f97316]/40">
                          <div className="text-[7px] text-[#fb923c]">SKOR</div>
                          <div className="text-xs font-bold leading-none text-[#fb923c]">
                            {display.sevenSegText}
                          </div>
                        </div>
                        <div className="text-[9px] text-[#8b949e]">
                          <div>
                            HI:{' '}
                            <span className="font-bold text-[#fde047]">
                              {hiScore.toString().padStart(2, '0')}
                            </span>
                          </div>
                          <div className="text-[8px] text-[#64748b]">WASD / Oklar</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        {[
                          { k: 0x41, l: 'A', t: '←' },
                          { k: 0x57, l: 'W', t: '↑' },
                          { k: 0x53, l: 'S', t: '↓' },
                          { k: 0x44, l: 'D', t: '→' },
                        ].map((b) => (
                          <button
                            key={b.l}
                            onClick={() => onPushKey(b.k, b.l)}
                            className="flex h-5 w-5 items-center justify-center rounded border border-[#2a384c] bg-[#141c28] text-[10px] hover:border-[#22d3ee] hover:text-[#22d3ee]"
                          >
                            {b.t}
                          </button>
                        ))}
                        <button
                          onClick={() => {
                            if (
                              display.lcdLine1.startsWith('SNAKE!') ||
                              display.lcdLine1.includes('GAME OVER')
                            ) {
                              onPushKey(0x52, 'R');
                            } else {
                              onLaunchSnake();
                            }
                          }}
                          title="Yeniden Başlat (R)"
                          className="flex h-5 items-center gap-0.5 rounded border border-[#10b981]/50 bg-[#10b981]/15 px-1.5 text-[8.5px] font-bold text-[#34d399] hover:bg-[#10b981]/25"
                        >
                          <RotateCcw className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {winId === 'SYSTEM' && (
                  <div className="space-y-2 text-[9.5px]">
                    {/* Pipeline + IPC */}
                    <div className="rounded border border-[#1e2a3b] bg-[#0a1019] p-1.5">
                      <div className="mb-1 flex justify-between text-[8.5px] text-[#8b949e]">
                        <span className="flex items-center gap-1 text-[#22d3ee] font-bold">
                          <Cpu className="h-3 w-3" />
                          PIPELINE ({cpu.pipeline.enabled ? 'ON' : 'CLASSIC'})
                        </span>
                        <span>IPC: {cpu.pipeline.ipc.toFixed(2)}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-1 text-center text-[9px]">
                        <div className="rounded bg-[#131c2a] py-0.5 text-[#fde047]">
                          F: {cpu.pipeline.fetchSlot.valid ? hex4(cpu.pipeline.fetchSlot.address) : '----'}
                        </div>
                        <div className="rounded bg-[#131c2a] py-0.5 text-[#67e8f9]">
                          D: {cpu.pipeline.decodeSlot.valid ? hex4(cpu.pipeline.decodeSlot.address) : '----'}
                        </div>
                        <div className="rounded bg-[#131c2a] py-0.5 text-[#6ee7b7]">
                          E: {cpu.pipeline.executeSlot.valid ? hex4(cpu.pipeline.executeSlot.address) : '----'}
                        </div>
                      </div>
                    </div>

                    {/* Registers R0-R7 + Flags Z/C/N/V */}
                    <div className="grid grid-cols-4 gap-1 text-center text-[9px]">
                      {cpu.registers.map((r, i) => (
                        <div
                          key={i}
                          className={`rounded border px-1 py-0.5 ${
                            cpu.lastModifiedRegister === i
                              ? 'border-[#22d3ee] bg-[#22d3ee]/15 text-[#67e8f9]'
                              : 'border-[#1d2736] bg-[#0a1019] text-[#cbd5e1]'
                          }`}
                        >
                          R{i}:{hex2(r).slice(2)}
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between rounded border border-[#1e2a3b] bg-[#0a1019] px-2 py-1 text-[9px]">
                      <div className="flex gap-1.5">
                        {(['Z', 'C', 'N', 'V'] as const).map((k) => (
                          <span
                            key={k}
                            className={`font-bold ${
                              cpu.flags[k] ? 'text-[#34d399]' : 'text-[#475569]'
                            }`}
                          >
                            {k}:{cpu.flags[k] ? 1 : 0}
                          </span>
                        ))}
                      </div>
                      <span className="flex items-center gap-1 text-[#22d3ee]">
                        <Shield className="h-2.5 w-2.5" />
                        L1 {cache.hits}H/{cache.misses}M
                      </span>
                    </div>

                    {/* Multitasking PID 1 / PID 2 */}
                    <div className="flex items-center justify-between rounded border border-[#1e2a3b] bg-[#0a1019] px-2 py-1">
                      <span className="text-[9px] text-[#c084fc]">
                        TASKS:{' '}
                        {scheduler.enabled
                          ? `PID ${scheduler.activePid} RUN (CTX:${scheduler.switchCount})`
                          : 'SINGLE TASK'}
                      </span>
                      <button
                        onClick={onToggleMultitask}
                        className="rounded border border-[#c084fc]/50 bg-[#a855f7]/15 px-1.5 py-0.5 text-[8.5px] font-bold text-[#e9d5ff] hover:bg-[#a855f7]/30"
                      >
                        {scheduler.enabled ? 'Durdur' : 'MT Başlat'}
                      </button>
                    </div>
                  </div>
                )}

                {winId === 'NOTEPAD' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        value={noteFileName}
                        onChange={(e) => setNoteFileName(e.target.value.toUpperCase())}
                        placeholder="DOSYA.TXT"
                        className="w-28 rounded border border-[#263449] bg-[#080e16] px-1.5 py-0.5 text-[10px] font-bold text-[#fde047] outline-none focus:border-[#22d3ee]"
                      />
                      <button
                        onClick={handleSaveNote}
                        className="flex items-center gap-1 rounded border border-[#10b981]/50 bg-[#10b981]/15 px-2 py-0.5 text-[9.5px] font-bold text-[#34d399] hover:bg-[#10b981]/25"
                      >
                        <Save className="h-2.5 w-2.5" />
                        Kaydet
                      </button>
                      {noteStatus && (
                        <span className="truncate text-[8.5px] text-[#67e8f9]">
                          {noteStatus}
                        </span>
                      )}
                    </div>
                    <textarea
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                      spellCheck={false}
                      className={`${
                        expanded ? 'h-56' : 'h-40'
                      } w-full resize-none rounded border border-[#1e2c40] bg-[#070c13] p-2 text-[10px] leading-relaxed text-[#e6edf3] outline-none focus:border-[#60a5fa]`}
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ===================================================================
       * 3. ALT GÖREV ÇUBUĞU (TASKBAR / DOCK)
       * ================================================================= */}
      <div className="z-30 flex h-8 shrink-0 items-center justify-between gap-1.5 border-t border-[#1d2a3d] bg-[#0a1019]/95 px-2 text-[9px] backdrop-blur-md">
        <div className="flex items-center gap-1 overflow-x-auto">
          {openWindows.length === 0 ? (
            <span className="text-[#475569]">Açık pencere yok</span>
          ) : (
            openWindows.map((w) => {
              const active = w === activeWindowId;
              return (
                <button
                  key={w}
                  onClick={() => openOrFocus(w)}
                  className={`flex items-center gap-1 rounded border px-2 py-0.5 font-semibold transition ${
                    active
                      ? 'border-[#22d3ee]/60 bg-[#22d3ee]/15 text-[#67e8f9]'
                      : 'border-[#1f2c3f] bg-[#111926] text-[#8b949e] hover:text-[#e6edf3]'
                  }`}
                >
                  <span
                    style={{ backgroundColor: WINDOW_META[w].accent }}
                    className="h-1.5 w-1.5 rounded-full"
                  />
                  {w === 'TERMINAL'
                    ? 'Terminal'
                    : w === 'FILES'
                    ? 'Dosyalar'
                    : w === 'SNAKE'
                    ? 'Snake'
                    : w === 'SYSTEM'
                    ? 'Sistem'
                    : 'Notlar'}
                </button>
              );
            })
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            onClick={onBootFromBios}
            title="BIOS Boot ile yeniden başlat"
            className="flex items-center gap-1 rounded border border-[#a855f7]/45 bg-[#a855f7]/15 px-1.5 py-0.5 font-bold text-[#e9d5ff] hover:bg-[#a855f7]/25"
          >
            <Power className="h-2.5 w-2.5" />
            BIOS
          </button>
          <button
            onClick={onReturnToCLI}
            title="Komut satırına (CLI) dön"
            className="flex items-center gap-1 rounded border border-[#10b981]/50 bg-[#10b981]/15 px-1.5 py-0.5 font-bold text-[#6ee7b7] hover:bg-[#10b981]/25"
          >
            <Terminal className="h-2.5 w-2.5" />
            CLI'a Dön
          </button>
        </div>
      </div>
    </div>
  );
};
