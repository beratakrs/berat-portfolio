import React, { useEffect, useRef, useState } from 'react';
import {
  GripHorizontal,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Monitor,
  Pin,
  PinOff,
  Send,
  Terminal,
  X,
} from 'lucide-react';
import { EmulatorSnapshot } from '../emulator';
import { getVramColor, VRAM_PALETTE } from '../visualization/phase2Helpers';
import { MicroOSDesktop } from './MicroOSDesktop';

export type MonitorViewTab = 'GPU' | 'CONSOLE' | 'DESKTOP';

interface ExternalMonitorProps {
  snapshot: EmulatorSnapshot;
  isOpen: boolean;
  viewTab: MonitorViewTab;
  onChangeViewTab: (tab: MonitorViewTab) => void;
  expanded: boolean;
  onToggleExpanded: () => void;
  onClose: () => void;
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
}

const hex2 = (n: number) => `0x${(n & 0xff).toString(16).padStart(2, '0').toUpperCase()}`;
const hex4 = (n: number) => `0x${(n & 0xffff).toString(16).padStart(4, '0').toUpperCase()}`;

export const ExternalMonitor: React.FC<ExternalMonitorProps> = ({
  snapshot,
  isOpen,
  viewTab,
  onChangeViewTab,
  expanded,
  onToggleExpanded,
  onClose,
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
}) => {
  const [docked, setDocked] = useState<boolean>(true);
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 24, y: 68 });
  const [cmdInput, setCmdInput] = useState<string>('');
  const dragStateRef = useRef<{
    dragging: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ dragging: false, startX: 0, startY: 0, origX: 0, origY: 0 });
  const consoleRef = useRef<HTMLPreElement | null>(null);

  useEffect(() => {
    if (consoleRef.current && viewTab === 'CONSOLE') {
      consoleRef.current.scrollTop = consoleRef.current.scrollHeight;
    }
  }, [snapshot.uart.output, viewTab]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragStateRef.current.dragging) return;
      const dx = e.clientX - dragStateRef.current.startX;
      const dy = e.clientY - dragStateRef.current.startY;
      setPos({
        x: Math.max(8, dragStateRef.current.origX + dx),
        y: Math.max(8, dragStateRef.current.origY + dy),
      });
    };
    const onUp = () => {
      dragStateRef.current.dragging = false;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  if (!isOpen) return null;

  const handleStartDrag = (e: React.MouseEvent) => {
    if (docked) {
      setDocked(false);
    }
    dragStateRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
  };

  const handleSubmitCmd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cmdInput.trim()) return;
    onSendUART(cmdInput.trim());
    setCmdInput('');
  };

  const { vram, display, uart, io, clockRunning } = snapshot;

  const containerStyle: React.CSSProperties = docked
    ? { right: 16, bottom: 52 }
    : { left: pos.x, top: pos.y };

  const isWide = expanded && viewTab === 'DESKTOP';

  return (
    <div
      style={containerStyle}
      className={`fixed z-40 select-none rounded-xl border-2 border-[#2a3444] bg-[#121720] shadow-[0_20px_55px_rgba(0,0,0,0.75)] ring-1 ring-[#22d3ee]/20 transition-[width] duration-200 ${
        isWide ? 'w-[660px]' : 'w-[376px]'
      }`}
    >
      {/* Harici Monitör Üst Çerçeve / Sürükleme Çubuğu */}
      <div
        onMouseDown={handleStartDrag}
        className="flex cursor-grab items-center justify-between rounded-t-[10px] border-b border-[#232d3d] bg-[#181f2b] px-3 py-2 active:cursor-grabbing"
      >
        <div className="flex items-center gap-2">
          {/* Canlı Power LED (Yeşil) */}
          <span
            title={clockRunning ? 'Signal Active' : 'Standby'}
            className={`inline-block h-2.5 w-2.5 rounded-full ${
              clockRunning
                ? 'bg-[#10b981] shadow-[0_0_8px_#10b981]'
                : 'bg-[#34d399]/70 shadow-[0_0_5px_#10b981]'
            }`}
          />
          <Monitor className="h-3.5 w-3.5 text-[#22d3ee]" />
          <span className="font-mono text-[11px] font-bold tracking-widest text-[#e6edf3]">
            MC-816 DISPLAY
          </span>
          <GripHorizontal className="h-3.5 w-3.5 text-[#4b5563]" />
        </div>

        <div
          className="flex items-center gap-1"
          onMouseDown={(e) => e.stopPropagation()}
        >
          {viewTab === 'DESKTOP' && (
            <button
              onClick={onToggleExpanded}
              title={expanded ? 'Normal Boyut' : 'Masaüstünü Genişlet'}
              className="flex h-6 w-6 items-center justify-center rounded border border-[#2b3648] bg-[#0f141d] text-[#8b949e] transition hover:border-[#22d3ee] hover:text-[#22d3ee]"
            >
              {expanded ? (
                <Minimize2 className="h-3 w-3" />
              ) : (
                <Maximize2 className="h-3 w-3" />
              )}
            </button>
          )}
          <button
            onClick={() => setDocked((d) => !d)}
            title={
              docked
                ? 'Serbest (Floating) moda geç — sürükleyerek taşı'
                : 'Köşeye sabitle (Docked)'
            }
            className="flex h-6 w-6 items-center justify-center rounded border border-[#2b3648] bg-[#0f141d] text-[#8b949e] transition hover:border-[#22d3ee] hover:text-[#22d3ee]"
          >
            {docked ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
          </button>
          <button
            onClick={onClose}
            title="Harici Monitörü Kapat"
            className="flex h-6 w-6 items-center justify-center rounded border border-[#2b3648] bg-[#0f141d] text-[#8b949e] transition hover:border-[#ef4444] hover:text-[#f87171]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Mod Sekmeleri: GPU / Grafik | LCD / Konsol | Desktop (GUI) */}
      <div className="grid grid-cols-3 border-b border-[#1e2736] bg-[#0e131b] px-2 pt-1.5 font-mono text-[10px] font-bold">
        <button
          onClick={() => onChangeViewTab('GPU')}
          className={`flex items-center justify-center gap-1 rounded-t-md border-b-2 py-1.5 transition ${
            viewTab === 'GPU'
              ? 'border-[#22d3ee] bg-[#131b26] text-[#67e8f9]'
              : 'border-transparent text-[#6e7681] hover:text-[#c9d1d9]'
          }`}
        >
          <Monitor className="h-3 w-3" />
          GPU (16×16)
        </button>
        <button
          onClick={() => onChangeViewTab('CONSOLE')}
          className={`flex items-center justify-center gap-1 rounded-t-md border-b-2 py-1.5 transition ${
            viewTab === 'CONSOLE'
              ? 'border-[#10b981] bg-[#0c1a14] text-[#6ee7b7]'
              : 'border-transparent text-[#6e7681] hover:text-[#c9d1d9]'
          }`}
        >
          <Terminal className="h-3 w-3" />
          LCD / Konsol
        </button>
        <button
          onClick={() => onChangeViewTab('DESKTOP')}
          className={`flex items-center justify-center gap-1 rounded-t-md border-b-2 py-1.5 transition ${
            viewTab === 'DESKTOP'
              ? 'border-[#c084fc] bg-[#161224] text-[#e9d5ff]'
              : 'border-transparent text-[#6e7681] hover:text-[#c9d1d9]'
          }`}
        >
          <LayoutGrid className="h-3 w-3" />
          Desktop (GUI)
        </button>
      </div>

      {/* Monitör CRT Cam Çerçevesi */}
      <div className={viewTab === 'DESKTOP' ? 'p-2' : 'p-3'}>
        {viewTab === 'DESKTOP' ? (
          <MicroOSDesktop
            snapshot={snapshot}
            expanded={expanded}
            onSendUART={onSendUART}
            onClearUART={onClearUART}
            onPushKey={onPushKey}
            onReadDiskFile={onReadDiskFile}
            onSaveDiskFile={onSaveDiskFile}
            onDeleteDiskFile={onDeleteDiskFile}
            onRunDiskFile={onRunDiskFile}
            onLaunchSnake={onLaunchSnake}
            onBootFromBios={onBootFromBios}
            onToggleMultitask={onToggleMultitask}
            onReturnToCLI={() => onChangeViewTab('CONSOLE')}
          />
        ) : viewTab === 'GPU' ? (
          <div className="space-y-2.5">
            {/* Büyük 16x16 Piksel CRT Ekranı */}
            <div className="relative overflow-hidden rounded-lg border-2 border-[#1f2c3d] bg-[#05080d] p-2 shadow-inner">
              <div
                className="grid gap-[2px]"
                style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}
              >
                {Array.from(vram).map((val, idx) => {
                  const color = getVramColor(val);
                  const lit = (val & 0x07) !== 0;
                  return (
                    <div
                      key={idx}
                      title={`${hex4(0x0400 + idx)} = ${hex2(val)} (${
                        VRAM_PALETTE[val & 0x07]?.name ?? 'Renk'
                      })`}
                      style={{
                        backgroundColor: color,
                        boxShadow: lit ? `0 0 6px ${color}88` : undefined,
                      }}
                      className="aspect-square w-full rounded-[2px] transition-colors duration-75"
                    />
                  );
                })}
              </div>
              {/* Hafif Retro CRT Tarama Çizgileri */}
              <div
                className="pointer-events-none absolute inset-0 opacity-[0.12]"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(0deg, #000 0px, #000 1px, transparent 1px, transparent 3px)',
                }}
              />
            </div>

            {/* Alt Donanım Şeridi: 7-Seg Skor + W/A/S/D Oyun Kontrolleri */}
            <div className="flex items-center justify-between rounded-lg border border-[#222c3c] bg-[#0b0f16] px-2.5 py-2 font-mono">
              <div className="flex items-center gap-2.5">
                <div className="rounded border border-[#f97316]/45 bg-[#120b08] px-2 py-1 text-center">
                  <div className="text-[8px] text-[#fb923c]/80">SCORE</div>
                  <div className="text-sm font-bold leading-none text-[#fb923c]">
                    {display.sevenSegText}
                  </div>
                </div>
                <div className="text-[9.5px] leading-tight text-[#8b949e]">
                  <div>
                    KEY:{' '}
                    <span className="font-bold text-[#22d3ee]">
                      {io.lastKeyLabel || '—'}
                    </span>
                  </div>
                  <div className="text-[8.5px] text-[#64748b]">
                    W/A/S/D veya Yön Tuşları
                  </div>
                </div>
              </div>

              {/* Kompakt Dokunmatik / Tıklanabilir D-Pad */}
              <div className="flex items-center gap-1">
                {[
                  { k: 0x41, l: 'A', txt: '←' },
                  { k: 0x57, l: 'W', txt: '↑' },
                  { k: 0x53, l: 'S', txt: '↓' },
                  { k: 0x44, l: 'D', txt: '→' },
                ].map((btn) => (
                  <button
                    key={btn.l}
                    onClick={() => onPushKey(btn.k, btn.l)}
                    className="flex h-6 w-6 items-center justify-center rounded border border-[#2b3648] bg-[#161b22] text-[11px] font-bold text-[#c9d1d9] transition hover:border-[#22d3ee] hover:text-[#22d3ee]"
                  >
                    {btn.txt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {/* Büyük Retro 16x2 Karakter LCD Camı */}
            <div className="rounded-lg border-2 border-[#1b4332] bg-[#091c12] p-2.5 font-mono shadow-inner">
              <div className="mb-1 flex items-center justify-between text-[8.5px] font-bold text-[#34d399]/70">
                <span>16×2 CHARACTER LCD (0x0800–0x081F)</span>
                <span>7-SEG: {display.sevenSegText}</span>
              </div>
              <div className="rounded border border-[#10b981]/30 bg-[#0e2a1b] px-3 py-2 text-[14px] font-bold leading-snug tracking-widest text-[#6ee7b7] shadow-[inset_0_0_12px_rgba(16,185,129,0.2)]">
                <div className="whitespace-pre">{display.lcdLine1}</div>
                <div className="whitespace-pre">{display.lcdLine2}</div>
              </div>
            </div>

            {/* Büyük UART Konsol Camı */}
            <div className="relative overflow-hidden rounded-lg border-2 border-[#163327] bg-[#060d0a] font-mono">
              <pre
                ref={consoleRef}
                className="h-[188px] overflow-y-auto whitespace-pre-wrap break-words p-2.5 text-[12px] leading-relaxed text-[#6ee7b7]"
              >
                {uart.output || (
                  <span className="text-[#355c4c]">
                    {'; MC-816 UART CONSOLE READY\n; "0. Micro-OS v1.0 (BIOS Boot)" seçin.\n'}
                  </span>
                )}
                <span className="inline-block h-3 w-1.5 animate-pulse bg-[#34d399] align-middle" />
              </pre>
              <form
                onSubmit={handleSubmitCmd}
                className="flex items-center gap-1.5 border-t border-[#143326] bg-[#0a1611] p-1.5"
              >
                <span className="pl-1 text-xs font-bold text-[#34d399]">&gt;</span>
                <input
                  type="text"
                  value={cmdInput}
                  onChange={(e) => setCmdInput(e.target.value)}
                  placeholder="HELP, VER, MEM, DISK, BEEP, CLS..."
                  className="flex-1 bg-transparent px-1 py-0.5 text-[11px] text-[#a7f3d0] placeholder-[#36594b] outline-none"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1 rounded border border-[#10b981]/50 bg-[#10b981]/15 px-2 py-0.5 text-[10px] font-bold text-[#6ee7b7] hover:bg-[#10b981]/25"
                >
                  <Send className="h-2.5 w-2.5" />
                </button>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Alt Monitör Çerçeve Şeridi */}
      <div className="flex items-center justify-between rounded-b-[10px] border-t border-[#1d2533] bg-[#0e131b] px-3 py-1 font-mono text-[9px] text-[#64748b]">
        <span>VRAM: 0x0400 • LCD: 0x0800</span>
        <span className="text-[#34d399]">● PWR ON</span>
      </div>
    </div>
  );
};
