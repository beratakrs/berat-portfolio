import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Binary,
  CircleOff,
  CircuitBoard,
  Code2,
  Cpu,
  FileCode2,
  HardDrive,
  Layers,
  MessageSquareText,
  Monitor,
  OctagonAlert,
  PanelRightClose,
  Radio,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Terminal,
  Trash2,
  Volume2,
  Workflow,
} from 'lucide-react';
import { AssemblyError, EmulatorSnapshot, PresetProgram } from '../emulator';
import { SelectableComponentId } from '../visualization/boardLayout';
import {
  computeFullAdderBit,
  deriveControlSignals,
  generateLiveTurkishExplanation,
  getVramColor,
  PHASE2_PROGRAMS,
  VRAM_PALETTE,
} from '../visualization/phase2Helpers';
import { CodeEditor } from './CodeEditor';

export type RightPanelTab = 'INSPECTOR' | 'CODE' | 'BUS' | 'TERMINAL';
export type CodeSubTab = 'TRACKER' | 'EDITOR';

export interface AssembleStatus {
  type: 'idle' | 'success' | 'error';
  message: string;
  errors?: AssemblyError[];
}

interface InspectorPanelProps {
  selectedId: SelectableComponentId;
  snapshot: EmulatorSnapshot;
  activeProgram: PresetProgram;
  sourceCode: string;
  addressToLine: Record<number, number>;
  lineToAddress: Record<number, number>;
  assembleStatus: AssembleStatus;
  activePanelTab: RightPanelTab;
  activeCodeSubTab: CodeSubTab;
  onChangePanelTab: (tab: RightPanelTab) => void;
  onChangeCodeSubTab: (sub: CodeSubTab) => void;
  onChangeSourceCode: (code: string) => void;
  onAssembleAndLoad: () => void;
  onSelectComponent: (id: SelectableComponentId) => void;
  onSelectProgram: (prog: PresetProgram) => void;
  onEditMemory: (address: number, value: number) => void;
  onPushKey: (code: number, label: string) => void;
  onFormatDisk: () => void;
  onRestoreOSImage: () => void;
  onToggleBreakpoint: (address: number) => void;
  onClearBreakpoints: () => void;
  onToggleCache: () => void;
  onFlushCache: () => void;
  onBootFromBios: () => void;
  onSendUART: (text: string) => void;
  onClearUART: () => void;
  onTogglePipeline: () => void;
  onToggleMMU: () => void;
  onTogglePrivilegeMode: () => void;
  onClosePanel: () => void;
  onSaveCodeToDisk: () => void;
  onOpenDiskFile: (name: string) => void;
  onDeleteDiskFile: (name: string) => void;
  onRunDiskFile: (name: string) => void;
  onToggleMultitask: () => void;
}

const COMPONENT_META: Record<
  SelectableComponentId,
  { title: string; role: string; badge: string }
> = {
  CPU: {
    title: '8-Bit Microprocessor Core',
    badge: 'MC-816 CPU',
    role: '16-bit adres yolu ve 8-bit veri yolu üzerinde çalışan merkezi işlem birimi.',
  },
  CONTROL_UNIT: {
    title: 'Control Unit (FSM)',
    badge: 'CU / DECODER',
    role: 'Fetch -> Decode -> Execute döngüsünü yöneten ve kontrol sinyallerini üreten sonlu durum makinesi.',
  },
  REGISTERS: {
    title: 'Register File (R0–R7 & Special)',
    badge: '8×8-BIT + 16-BIT',
    role: 'R0–R7 genel amaçlı yazmaçları ile PC, IR ve SP özel yazmaçlarını barındıran hızlı bellek birimi.',
  },
  ALU: {
    title: 'Arithmetic Logic Unit (ALU)',
    badge: '8-BIT + L3 GATES',
    role: 'ADD, SUB, AND, OR, XOR, SHL, SHR, NOT, INC, DEC ve CMP işlemlerini yürüten aritmetik mantık birimi.',
  },
  FLAGS: {
    title: 'Processor Status Flags',
    badge: 'Z • C • N',
    role: 'Son ALU/bellek işleminin sonucuna göre koşullu dallanma (JZ, JNZ, JC, JN) kararlarını belirleyen bayraklar.',
  },
  RAM: {
    title: '1 KB Main RAM & Stack',
    badge: '0x0000 – 0x03FF',
    role: '0x0000–0x02FF program kodu ve değişkenleri, 0x0300–0x03FF ise aşağı doğru büyüyen donanım Stack (Yığın) bölgesini tutar.',
  },
  CLOCK: {
    title: 'System Clock Oscillator',
    badge: 'CLK GEN',
    role: 'Tüm senkron devreleri tetikleyen kare dalga saat sinyali üreteci (1 Hz – 5000 Hz).',
  },
  SYSTEM_BUS: {
    title: 'Tri-Bus Interconnect Backbone',
    badge: 'ADDR / DATA / CTRL',
    role: '16-bit Address Bus (Amber), 8-bit Data Bus (Cyan) ve Control Bus (Yeşil/Mor) fiziksel iletişim hatları.',
  },
  GPU_SLOT: {
    title: 'Mini GPU • 16×16 VRAM Display',
    badge: '0x0400 – 0x04FF',
    role: 'Her baytı bir piksele (satır*16 + sütun) eşlenen 256 byte Memory-Mapped VRAM ekran modülü.',
  },
  IO_SLOT: {
    title: 'MMIO & Hardware Timer',
    badge: '0x0500 – 0x0503',
    role: 'Klavye girişi (0x0500), Input Ready bayrağı (0x0501), PRNG (0x0502) ve otomatik artan 8-bit Hardware Timer (0x0503).',
  },
  DISK_SLOT: {
    title: 'Mini Disk • 32 KB Persistent Storage',
    badge: '0x1000 – 0x8FFF',
    role: 'localStorage destekli 32 KB (32768 byte) Mini-FS kalıcı depolama birimi. 0x1100–0x13FF KERNEL.SYS imajını, 0x1400–0x8FFF (~31 KB) kullanıcı dosyalarını ve oyunları barındırır.',
  },
  AUDIO_SLOT: {
    title: 'Mini Sound Chip • Piezo Buzzer',
    badge: '0x0504 – 0x0505',
    role: 'Web Audio API ile 8-bit kare dalga (square wave) retro ses üreten ses yongası. 0x0504 frekansı, 0x0505 süreyi ve tetiklemeyi kontrol eder.',
  },
  DISPLAY_SLOT: {
    title: '7-Segment LED & 16×2 LCD',
    badge: '0x0506 • 0x0800',
    role: '2 haneli Decimal/Hex skor göstergesi (0x0506–0x0507) ve 32 byte ASCII karakter tamponlu 16×2 retro LCD ekran (0x0800–0x081F).',
  },
  DMA_SLOT: {
    title: 'DMA / Sprite-Blit Controller',
    badge: '0x0508 – 0x050C',
    role: 'CPU’yu 256 döngü meşgul etmeden tek bir donanım komutuyla ekran temizleme (CLS) veya RAM→VRAM blok kopyalama (MEMCOPY) yapan hızlandırıcı.',
  },
  IRQ_SLOT: {
    title: 'Interrupt Controller (IRQ)',
    badge: '0x050D – 0x050F',
    role: 'Klavye (Bit 0) veya Timer (Bit 1) kesmesi geldiğinde CPU’yu duraklatıp Stack’e PC/Flags kaydederek IVT (ISR) adresine yönlendiren kesme denetleyicisi.',
  },
  CACHE_SLOT: {
    title: 'Direct-Mapped L1 Cache (32-Line)',
    badge: 'WRITE-THROUGH',
    role: 'CPU ile Ana RAM (0x0000–0x03FF) arasında çalışan 32 satırlık donanım önbelleği. HIT durumunda Tri-Bus ve RAM’e gitmeden anında veri döner.',
  },
  ROM_SLOT: {
    title: 'BIOS / Bootloader ROM',
    badge: '0x0900 – 0x09FF',
    role: 'Salt-okunur (Read-Only) 256 byte sistem ROM’u. POST donanım kontrolü yapar, LCD’ye BIOS mesajı yazar, açılış bip sesi verir ve 0x0000 RAM programına zıplar.',
  },
  UART_SLOT: {
    title: 'UART / Serial Terminal Port',
    badge: '0x0510 – 0x0513',
    role: 'Seri haberleşme portu: 0x0510 (TX) terminale ASCII karakter basar, 0x0511 (RX) FIFO kuyruğundan karakter okur, 0x0512 durum bitlerini, 0x0513 CLS komutunu yönetir.',
  },
  MMU_SLOT: {
    title: 'MMU • Memory Protection Unit',
    badge: '0x0514 – 0x0517',
    role: 'KERNEL (Mod 0) ile USER (Mod 1) yetki ayrımı yapar. USER modunda Kernel (0x0000–0x00FF) ve BIOS ROM (0x0900–0x09FF) yazmalarını engelleyip SEGFAULT üretir.',
  },
  PIPELINE_SLOT: {
    title: '3-Stage Instruction Pipeline',
    badge: 'FETCH • DECODE • EXEC',
    role: 'İşlemcinin aynı çevrimde bir komutu Execute ederken sıradakini Decode ve üçüncüsünü Fetch etmesini sağlar. Dallanmalarda otomatik Pipeline Flush yapar.',
  },
  SCHEDULER_SLOT: {
    title: 'Round-Robin Task Scheduler',
    badge: 'PID 1 & PID 2',
    role: 'Zaman dilimi (timeSlice) dolduğunda iki USER görevi (TASK_A: 7-Segment Sayaç, TASK_B: VRAM Piksel) arasında R0-R7, PC, SP ve Flags bağlam değişimi (Context Switch) yapar.',
  },
};

const COMPONENT_OPTIONS: Array<{ id: SelectableComponentId; label: string }> = [
  { id: 'CPU', label: 'CPU — 8-Bit Microprocessor Core' },
  { id: 'SCHEDULER_SLOT', label: 'Scheduler — Multitasking Tasks (PID 1 / 2)' },
  { id: 'PIPELINE_SLOT', label: 'Pipeline — 3-Stage Fetch / Decode / Execute' },
  { id: 'MMU_SLOT', label: 'MMU — Memory Protection (Kernel / User)' },
  { id: 'CONTROL_UNIT', label: 'Control Unit — Fetch / Decode / Execute' },
  { id: 'REGISTERS', label: 'Registers — R0–R7, PC, SP, IR' },
  { id: 'ALU', label: 'ALU — 8-Bit Arithmetic Logic Unit' },
  { id: 'FLAGS', label: 'Flags — Zero (Z), Carry (C), Neg (N), Ovf (V)' },
  { id: 'CACHE_SLOT', label: 'L1 Cache — 32-Line Direct-Mapped Cache' },
  { id: 'ROM_SLOT', label: 'BIOS / ROM — Bootloader (0x0900–0x09FF)' },
  { id: 'RAM', label: 'RAM — 1 KB Main Memory & Stack (0x0000–0x03FF)' },
  { id: 'GPU_SLOT', label: 'Mini GPU — 16×16 VRAM (0x0400–0x04FF)' },
  { id: 'IO_SLOT', label: 'MMIO — Keyboard, PRNG, Timer (0x0500–0x0503)' },
  { id: 'AUDIO_SLOT', label: 'Audio — Piezo Buzzer SFX (0x0504–0x0505)' },
  { id: 'DISPLAY_SLOT', label: 'Display — 7-Seg LED & 16×2 LCD (0x0506 / 0x0800)' },
  { id: 'DMA_SLOT', label: 'DMA — Blit & CLS Accelerator (0x0508–0x050C)' },
  { id: 'IRQ_SLOT', label: 'IRQ — Interrupt Controller (0x050D–0x050F)' },
  { id: 'UART_SLOT', label: 'UART — Serial Terminal Port (0x0510–0x0513)' },
  { id: 'DISK_SLOT', label: 'Mini Disk — Persistent Storage (0x1000–0x8FFF, 32 KB)' },
  { id: 'CLOCK', label: 'Clock — System Oscillator' },
  { id: 'SYSTEM_BUS', label: 'System Bus — Tri-Bus Backbone' },
];

const hex2 = (n: number) => `0x${(n & 0xff).toString(16).padStart(2, '0').toUpperCase()}`;
const hex4 = (n: number) => `0x${(n & 0xffff).toString(16).padStart(4, '0').toUpperCase()}`;
const bin8 = (n: number) => (n & 0xff).toString(2).padStart(8, '0');

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  selectedId,
  snapshot,
  activeProgram,
  sourceCode,
  addressToLine,
  lineToAddress,
  assembleStatus,
  activePanelTab,
  activeCodeSubTab,
  onChangePanelTab,
  onChangeCodeSubTab,
  onChangeSourceCode,
  onAssembleAndLoad,
  onSelectComponent,
  onSelectProgram,
  onEditMemory,
  onPushKey,
  onFormatDisk,
  onRestoreOSImage,
  onToggleBreakpoint,
  onClearBreakpoints,
  onToggleCache,
  onFlushCache,
  onBootFromBios,
  onSendUART,
  onClearUART,
  onTogglePipeline,
  onToggleMMU,
  onTogglePrivilegeMode,
  onClosePanel,
  onSaveCodeToDisk,
  onOpenDiskFile,
  onDeleteDiskFile,
  onRunDiskFile,
  onToggleMultitask,
}) => {
  const [ramPage, setRamPage] = useState<number>(0);
  const [diskPage, setDiskPage] = useState<number>(0);
  const [romPage, setRomPage] = useState<number>(0);
  const [termInput, setTermInput] = useState<string>('');
  const termOutputRef = useRef<HTMLPreElement | null>(null);

  useEffect(() => {
    if (termOutputRef.current) {
      termOutputRef.current.scrollTop = termOutputRef.current.scrollHeight;
    }
  }, [snapshot.uart.output, activePanelTab]);

  const handleSubmitTerminal = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!termInput.trim()) return;
    onSendUART(termInput.trim());
    setTermInput('');
  };

  const meta = COMPONENT_META[selectedId];
  const {
    cpu,
    ram,
    disassembly,
    recentTransactions,
    breakpoints,
    lastTriggeredBreakpoint,
  } = snapshot;

  const highlightedInstAddr =
    cpu.stage === 'FETCH' ? cpu.PC : cpu.currentInstructionAddr;
  const activeSourceLine = addressToLine[highlightedInstAddr] ?? null;
  const bpSet = new Set(breakpoints);

  const liveExplanation = generateLiveTurkishExplanation(snapshot, selectedId);
  const controlSignals = deriveControlSignals(snapshot);

  return (
    <aside className="flex h-full w-[420px] shrink-0 flex-col border-l border-[#212936] bg-[#11161f] text-[#e6edf3]">
      {/* EN ÜST: 4 Ana Sekme (Inspector | Kod | Bus | Terminal) + Paneli Kapat Butonu */}
      <nav className="flex shrink-0 items-center gap-1 border-b border-[#212936] bg-[#0d1117] p-1.5">
        <div className="grid flex-1 grid-cols-4 gap-1">
          <button
            onClick={() => onChangePanelTab('INSPECTOR')}
            className={`flex items-center justify-center gap-1 rounded-md py-2 font-mono text-[10.5px] font-bold transition ${
              activePanelTab === 'INSPECTOR'
                ? 'border border-[#22d3ee]/60 bg-[#22d3ee]/15 text-[#22d3ee] shadow-[0_0_12px_rgba(34,211,238,0.12)]'
                : 'border border-transparent text-[#8b949e] hover:bg-[#161b22] hover:text-[#e6edf3]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Inspector
          </button>

          <button
            onClick={() => onChangePanelTab('CODE')}
            className={`relative flex items-center justify-center gap-1 rounded-md py-2 font-mono text-[10.5px] font-bold transition ${
              activePanelTab === 'CODE'
                ? 'border border-[#eab308]/60 bg-[#eab308]/15 text-[#fde047] shadow-[0_0_12px_rgba(234,179,8,0.12)]'
                : 'border border-transparent text-[#8b949e] hover:bg-[#161b22] hover:text-[#e6edf3]'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            Kod
            {lastTriggeredBreakpoint !== null && (
              <span className="h-2 w-2 rounded-full bg-[#ef4444] animate-ping" />
            )}
          </button>

          <button
            onClick={() => onChangePanelTab('BUS')}
            className={`flex items-center justify-center gap-1 rounded-md py-2 font-mono text-[10.5px] font-bold transition ${
              activePanelTab === 'BUS'
                ? 'border border-[#10b981]/60 bg-[#10b981]/15 text-[#34d399] shadow-[0_0_12px_rgba(16,185,129,0.12)]'
                : 'border border-transparent text-[#8b949e] hover:bg-[#161b22] hover:text-[#e6edf3]'
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            Bus
          </button>

          <button
            onClick={() => onChangePanelTab('TERMINAL')}
            className={`flex items-center justify-center gap-1 rounded-md py-2 font-mono text-[10.5px] font-bold transition ${
              activePanelTab === 'TERMINAL'
                ? 'border border-[#34d399]/60 bg-[#10b981]/18 text-[#6ee7b7] shadow-[0_0_12px_rgba(16,185,129,0.15)]'
                : 'border border-transparent text-[#8b949e] hover:bg-[#161b22] hover:text-[#e6edf3]'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            Terminal
          </button>
        </div>

        <button
          onClick={onClosePanel}
          title="Sağ Paneli Gizle"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-[#263244] bg-[#161b22] text-[#8b949e] transition hover:border-[#22d3ee]/60 hover:text-[#22d3ee]"
        >
          <PanelRightClose className="h-4 w-4" />
        </button>
      </nav>

      {/* =====================================================================
       * SEKME 1: INSPECTOR (Tam Boy, Kendi Dikey Kaydırma Çubuğuyla)
       * =================================================================== */}
      {activePanelTab === 'INSPECTOR' && (
        <div className="flex flex-1 min-h-0 flex-col">
          {/* Tek Satırlık Temiz Bileşen Seçici Dropdown */}
          <div className="flex shrink-0 items-center gap-2 border-b border-[#1e2633] bg-[#0e141d] px-4 py-2.5">
            <label
              htmlFor="component-selector"
              className="shrink-0 font-mono text-[10px] font-bold tracking-wide text-[#8b949e]"
            >
              BİLEŞEN:
            </label>
            <select
              id="component-selector"
              value={selectedId}
              onChange={(e) =>
                onSelectComponent(e.target.value as SelectableComponentId)
              }
              className="w-full rounded-md border border-[#2b3648] bg-[#161b22] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#e6edf3] outline-none transition focus:border-[#22d3ee]"
            >
              {COMPONENT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5">
            {/* Seçili Bileşen Başlık Kartı */}
            <div className="rounded-lg border border-[#263244] bg-[#161b22] p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ComponentIcon id={selectedId} />
                  <h2 className="font-mono text-xs font-bold text-[#e6edf3]">
                    {meta.title}
                  </h2>
                </div>
                <span className="shrink-0 rounded border border-[#d97706]/40 bg-[#d97706]/10 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[#eab308]">
                  {meta.badge}
                </span>
              </div>
              <p className="mt-2 text-[11.5px] leading-relaxed text-[#8b949e]">
                {meta.role}
              </p>
            </div>

            {/* CANLI AÇIKLAMA */}
            <div className="rounded-lg border border-[#22d3ee]/35 bg-[#0c1622] p-3">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-wide text-[#22d3ee]">
                <MessageSquareText className="h-3.5 w-3.5" />
                CANLI AÇIKLAMA
              </div>
              <p className="mt-1.5 text-[11.5px] leading-relaxed text-[#e6edf3]">
                {liveExplanation}
              </p>
            </div>

            {/* Seçili Bileşene Özgü Canlı Veri & Bit Detayları */}
            {renderLiveComponentDetails(
              selectedId,
              snapshot,
              ramPage,
              setRamPage,
              diskPage,
              setDiskPage,
              romPage,
              setRomPage,
              onEditMemory,
              onPushKey,
              onFormatDisk,
              onRestoreOSImage,
              onToggleCache,
              onFlushCache,
              onBootFromBios,
              onTogglePipeline,
              onToggleMMU,
              onTogglePrivilegeMode,
              onOpenDiskFile,
              onDeleteDiskFile,
              onRunDiskFile,
              onToggleMultitask
            )}

            {/* AKTİF KONTROL SİNYALLERİ */}
            <div className="rounded-lg border border-[#263244] bg-[#0d1117] p-3 font-mono">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[10px] font-bold text-[#8b949e]">
                  <Radio className="h-3 w-3 text-[#10b981]" />
                  AKTİF KONTROL SİNYALLERİ
                </span>
                <span className="text-[10px] text-[#6e7681]">
                  STAGE: <span className="font-bold text-[#22d3ee]">{cpu.stage}</span>
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {controlSignals.map((sig) => (
                  <div
                    key={sig.id}
                    title={sig.description}
                    className={`flex items-center justify-between rounded border px-2 py-1 text-[10px] transition ${
                      sig.active
                        ? 'border-[#10b981]/60 bg-[#10b981]/15 text-[#e6edf3]'
                        : 'border-[#1e2633] bg-[#121720] text-[#586577]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          sig.active
                            ? 'bg-[#10b981] shadow-[0_0_6px_#10b981]'
                            : 'bg-[#334155]'
                        }`}
                      />
                      {sig.label}
                    </span>
                    <span
                      className={`font-bold ${
                        sig.active ? 'text-[#34d399]' : 'text-[#475569]'
                      }`}
                    >
                      {sig.active ? '1' : '0'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
       * SEKME 2: KOD (Takipçi & Canlı Kod Editörü — Tüm Panel Yüksekliği!)
       * =================================================================== */}
      {activePanelTab === 'CODE' && (
        <div className="flex flex-1 min-h-0 flex-col bg-[#0d1117]">
          {/* Breakpoint Tetiklendi Bildirimi */}
          {lastTriggeredBreakpoint !== null && (
            <div className="flex shrink-0 items-center justify-between border-b border-[#ef4444]/60 bg-[#ef4444]/18 px-3.5 py-2 font-mono text-[10.5px] font-bold text-[#fecaca]">
              <span className="flex items-center gap-1.5">
                <OctagonAlert className="h-3.5 w-3.5 animate-pulse text-[#f87171]" />
                Breakpoint tetiklendi: {hex4(lastTriggeredBreakpoint)}
                {addressToLine[lastTriggeredBreakpoint]
                  ? ` (Satır ${addressToLine[lastTriggeredBreakpoint]})`
                  : ''}
              </span>
              <span className="text-[9px] text-[#fca5a5]">F5 • F10</span>
            </div>
          )}

          {/* Alt Sekme Seçici (Takipçi vs Editör) + Breakpoint Temizle + PC */}
          <div className="flex shrink-0 items-center justify-between border-b border-[#1e2633] bg-[#131923] px-3 py-2">
            <div className="flex items-center gap-1 rounded-md border border-[#263244] bg-[#0d1117] p-0.5">
              <button
                onClick={() => onChangeCodeSubTab('TRACKER')}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 font-mono text-[10.5px] font-semibold transition ${
                  activeCodeSubTab === 'TRACKER'
                    ? 'bg-[#eab308]/20 text-[#fde047]'
                    : 'text-[#8b949e] hover:text-[#e6edf3]'
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                Takipçi
              </button>
              <button
                onClick={() => onChangeCodeSubTab('EDITOR')}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 font-mono text-[10.5px] font-semibold transition ${
                  activeCodeSubTab === 'EDITOR'
                    ? 'bg-[#10b981]/20 text-[#34d399]'
                    : 'text-[#8b949e] hover:text-[#e6edf3]'
                }`}
              >
                <FileCode2 className="h-3.5 w-3.5" />
                Editör
              </button>
            </div>

            <div className="flex items-center gap-2">
              {breakpoints.length > 0 && (
                <button
                  onClick={onClearBreakpoints}
                  title={`Tüm Breakpoint'leri Temizle (${breakpoints.length})`}
                  className="flex items-center gap-1 rounded border border-[#ef4444]/40 bg-[#ef4444]/10 px-2 py-1 font-mono text-[10px] font-semibold text-[#fca5a5] transition hover:bg-[#ef4444]/25"
                >
                  <CircleOff className="h-3 w-3" />
                  BP ({breakpoints.length})
                </button>
              )}
              <span className="rounded border border-[#263244] bg-[#0d1117] px-2 py-1 font-mono text-[10.5px] font-bold text-[#eab308]">
                PC: {hex4(cpu.PC)}
              </span>
            </div>
          </div>

          {/* Program Seçici Dropdown */}
          <div className="flex shrink-0 items-center gap-2 border-b border-[#1b2230] bg-[#10151e] px-3 py-2">
            <label
              htmlFor="inspector-program-select"
              className="shrink-0 font-mono text-[10px] font-bold text-[#8b949e]"
            >
              PROGRAM:
            </label>
            <select
              id="inspector-program-select"
              value={activeProgram.id}
              onChange={(e) => {
                const found = PHASE2_PROGRAMS.find((p) => p.id === e.target.value);
                if (found) onSelectProgram(found);
              }}
              className="w-full rounded border border-[#2b3648] bg-[#0d1117] px-2.5 py-1.5 font-mono text-[11px] text-[#e6edf3] outline-none focus:border-[#22d3ee]"
            >
              {PHASE2_PROGRAMS.map((prog) => (
                <option key={prog.id} value={prog.id}>
                  {prog.name}
                </option>
              ))}
            </select>
          </div>

          {/* Tam Boy Editör veya Tam Boy Takipçi */}
          {activeCodeSubTab === 'EDITOR' ? (
            <CodeEditor
              sourceCode={sourceCode}
              onChangeSource={onChangeSourceCode}
              onAssembleAndLoad={onAssembleAndLoad}
              onSaveToDisk={onSaveCodeToDisk}
              lineToAddress={lineToAddress}
              activeLine={activeSourceLine}
              breakpoints={breakpoints}
              lastTriggeredBreakpoint={lastTriggeredBreakpoint}
              onToggleBreakpoint={onToggleBreakpoint}
              status={assembleStatus}
            />
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto p-3 font-mono text-[11.5px]">
              {disassembly.map((inst) => {
                const isCurrent = inst.address === highlightedInstAddr;
                const hasBp = bpSet.has(inst.address);
                const isTriggered = lastTriggeredBreakpoint === inst.address;
                const bytesHex = inst.rawBytes
                  .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
                  .join(' ');

                return (
                  <div
                    key={inst.address}
                    className={`mb-1 flex items-center justify-between rounded px-2 py-1.5 transition ${
                      isTriggered
                        ? 'border border-[#ef4444] bg-[#ef4444]/20 text-[#fecaca] shadow-[0_0_12px_rgba(239,68,68,0.22)]'
                        : isCurrent
                        ? 'border border-[#eab308]/70 bg-[#eab308]/18 text-[#fef08a] shadow-[0_0_12px_rgba(234,179,8,0.12)]'
                        : 'border border-transparent text-[#c9d1d9] hover:bg-[#161b22]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <button
                        onClick={() => onToggleBreakpoint(inst.address)}
                        title={
                          hasBp
                            ? `Breakpoint kaldır (${hex4(inst.address)})`
                            : `Breakpoint ekle (${hex4(inst.address)})`
                        }
                        className="flex h-4 w-4 shrink-0 items-center justify-center rounded hover:bg-[#263244]"
                      >
                        {hasBp ? (
                          <span
                            className={`h-2.5 w-2.5 rounded-full bg-[#ef4444] ${
                              isTriggered
                                ? 'animate-ping ring-2 ring-[#fca5a5]'
                                : 'shadow-[0_0_6px_#ef4444]'
                            }`}
                          />
                        ) : (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#263244] opacity-50 hover:bg-[#ef4444]/60 hover:opacity-100" />
                        )}
                      </button>

                      <span
                        className={`w-11 text-[10.5px] ${
                          isCurrent ? 'font-bold text-[#fde047]' : 'text-[#6e7681]'
                        }`}
                      >
                        {hex2(inst.address)}
                      </span>
                      <span className="w-18 text-[10px] text-[#8b949e]">
                        {bytesHex}
                      </span>
                      <span className="font-semibold">{inst.formatted}</span>
                    </div>
                    {isCurrent && (
                      <span className="rounded bg-[#eab308] px-1.5 py-0.5 text-[9px] font-bold text-[#0d1117]">
                        {cpu.stage}
                      </span>
                    )}
                  </div>
                );
              })}

              {activeProgram.dataInitializer.length > 0 && (
                <div className="mt-3 rounded-lg border border-[#212b3a] bg-[#131922] p-3 text-[10.5px] text-[#8b949e]">
                  <div className="mb-1.5 text-[9.5px] font-bold uppercase tracking-wider text-[#6e7681]">
                    Canlı Bellek İzleyici ({activeProgram.name})
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {activeProgram.dataInitializer.map((item) => {
                      const val = ram[item.address & 0x03ff];
                      return (
                        <div
                          key={item.address}
                          className="flex justify-between rounded bg-[#0d1117] px-2 py-1"
                        >
                          <span className="text-[#8b949e]">
                            [{hex2(item.address)}]
                          </span>
                          <span className="font-bold text-[#22d3ee]">
                            {hex2(val)} ({val})
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
       * SEKME 3: BUS LOG (Tam Boy Canlı Veri Yolu Trafiği Akışı)
       * =================================================================== */}
      {activePanelTab === 'BUS' && (
        <div className="flex flex-1 min-h-0 flex-col bg-[#0d1117]">
          <div className="flex shrink-0 items-center justify-between border-b border-[#1e2633] bg-[#131923] px-4 py-2.5 font-mono text-[10.5px]">
            <span className="font-bold text-[#34d399]">
              CANLI VERİ YOLU TRAFİĞİ (TRI-BUS)
            </span>
            <span className="text-[#8b949e]">
              CYCLE #{cpu.cycleCount} • {recentTransactions.length} kayıt
            </span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-3 font-mono text-[11px] space-y-1.5">
            {recentTransactions.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#263244] bg-[#11161f] px-4 py-10 text-center text-xs text-[#6e7681]">
                Henüz veri yolu transferi gerçekleşmedi.
                <div className="mt-1 text-[10.5px] text-[#4b5563]">
                  Step (F10) veya Play (F5) ile çalıştırarak canlı bus trafiğini izleyin.
                </div>
              </div>
            ) : (
              recentTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="rounded-md border border-[#1e2633] bg-[#131923] px-3 py-2 transition hover:border-[#2c3a4f]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold ${
                          tx.controlSignal === 'MMU_FAULT' ||
                          tx.controlSignal === 'ROM_WRITE_PROTECT' ||
                          tx.controlSignal === 'PIPE_FLUSH'
                            ? 'bg-[#ef4444]/20 text-[#fca5a5]'
                            : tx.type === 'READ'
                            ? 'bg-[#22d3ee]/15 text-[#22d3ee]'
                            : tx.type === 'WRITE'
                            ? 'bg-[#f59e0b]/15 text-[#f59e0b]'
                            : 'bg-[#a855f7]/15 text-[#c084fc]'
                        }`}
                      >
                        {tx.controlSignal}
                      </span>
                      <span className="rounded bg-[#0d1117] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#8b949e]">
                        {tx.targetDevice}
                      </span>
                    </div>
                    <span className="text-[10px] text-[#6e7681]">
                      Cycle #{tx.cycle}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#e6edf3]">
                    <span className="truncate">{tx.description}</span>
                    <span className="ml-2 shrink-0 text-[10px] text-[#eab308]">
                      {hex4(tx.address)} : {hex2(tx.data)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
      {/* =====================================================================
       * SEKME 4: SERIAL TERMINAL (UART 0x0510 TX / 0x0511 RX)
       * =================================================================== */}
      {activePanelTab === 'TERMINAL' && (
        <div className="flex flex-1 min-h-0 flex-col bg-[#080e0c]">
          {/* Üst Terminal Başlığı & CLS Butonu */}
          <div className="flex shrink-0 items-center justify-between border-b border-[#143326] bg-[#0b1813] px-3.5 py-2 font-mono text-[10.5px]">
            <div className="flex items-center gap-2">
              <Terminal className="h-3.5 w-3.5 text-[#34d399]" />
              <span className="font-bold text-[#6ee7b7]">
                UART SERIAL CONSOLE
              </span>
              <span className="rounded bg-[#10b981]/15 px-1.5 py-0.5 text-[9px] text-[#34d399]">
                RX FIFO: {snapshot.uart.rxQueueLength}
              </span>
            </div>
            <button
              onClick={onClearUART}
              className="rounded border border-[#1f4d3a] bg-[#0d2219] px-2 py-1 text-[10px] font-semibold text-[#6ee7b7] transition hover:border-[#34d399] hover:bg-[#143326]"
            >
              Temizle (CLS)
            </button>
          </div>

          {/* Hızlı Komut Kısayolları */}
          <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-[#11291f] bg-[#091410] px-3.5 py-1.5 font-mono text-[10px]">
            <span className="text-[#4b7a67]">OS:</span>
            {[
              { cmd: 'DIR', label: 'DIR' },
              { cmd: 'TYPE README.TXT', label: 'README' },
              { cmd: 'RUN HELLO.ASM', label: 'RUN HELLO' },
              { cmd: 'HELP', label: 'HELP' },
              { cmd: 'MEM', label: 'MEM' },
              { cmd: 'CLS', label: 'CLS' },
            ].map((item) => (
              <button
                key={item.cmd}
                onClick={() => onSendUART(item.cmd)}
                className="rounded border border-[#1a3d2e] bg-[#0d1f18] px-2 py-0.5 text-[#6ee7b7] transition hover:border-[#34d399] hover:bg-[#143326]"
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Retro Monospace Terminal Çıktı Ekranı */}
          <pre
            ref={termOutputRef}
            className="flex-1 min-h-0 overflow-y-auto whitespace-pre-wrap break-words p-3.5 font-mono text-[12.5px] leading-relaxed text-[#6ee7b7]"
          >
            {snapshot.uart.output || (
              <span className="text-[#36594b]">
                {'; UART 0x0510 (TX) bağlantısı hazır.\n; Program "0. Micro-OS v1.0 (BIOS Boot)" seçerek işletim sistemini başlatın.\n'}
              </span>
            )}
            <span className="inline-block h-3.5 w-2 animate-pulse bg-[#34d399] align-middle" />
          </pre>

          {/* Alt Komut Giriş Satırı (> _) + Gönder */}
          <form
            onSubmit={handleSubmitTerminal}
            className="flex shrink-0 items-center gap-2 border-t border-[#143326] bg-[#0b1813] p-2.5 font-mono"
          >
            <span className="text-sm font-bold text-[#34d399]">&gt;</span>
            <input
              type="text"
              value={termInput}
              onChange={(e) => setTermInput(e.target.value)}
              placeholder="Komut yaz (HELP, VER, MEM, DISK, BEEP, CLS)..."
              className="flex-1 rounded border border-[#1a3d2e] bg-[#060c0a] px-2.5 py-1.5 text-xs text-[#a7f3d0] placeholder-[#36594b] outline-none focus:border-[#34d399]"
            />
            <button
              type="submit"
              className="flex items-center gap-1 rounded border border-[#10b981]/60 bg-[#10b981]/20 px-3 py-1.5 text-[11px] font-bold text-[#6ee7b7] transition hover:bg-[#10b981]/30"
            >
              <Send className="h-3 w-3" />
              Gönder
            </button>
          </form>
        </div>
      )}
    </aside>
  );
};

function ComponentIcon({ id }: { id: SelectableComponentId }) {
  switch (id) {
    case 'ALU':
      return <Binary className="h-4 w-4 text-[#eab308]" />;
    case 'RAM':
      return <Layers className="h-4 w-4 text-[#22d3ee]" />;
    case 'GPU_SLOT':
    case 'DISPLAY_SLOT':
      return <Monitor className="h-4 w-4 text-[#22d3ee]" />;
    case 'AUDIO_SLOT':
      return <Volume2 className="h-4 w-4 text-[#22d3ee]" />;
    case 'MMU_SLOT':
      return <ShieldAlert className="h-4 w-4 text-[#10b981]" />;
    case 'PIPELINE_SLOT':
      return <Workflow className="h-4 w-4 text-[#22d3ee]" />;
    case 'IO_SLOT':
    case 'DISK_SLOT':
      return <HardDrive className="h-4 w-4 text-[#f59e0b]" />;
    case 'SYSTEM_BUS':
      return <CircuitBoard className="h-4 w-4 text-[#10b981]" />;
    default:
      return <Cpu className="h-4 w-4 text-[#22d3ee]" />;
  }
}

function BitPills({ value, accent = 'cyan' }: { value: number; accent?: 'cyan' | 'amber' }) {
  const bits = bin8(value).split('');
  return (
    <div className="mt-1.5 flex gap-0.5">
      {bits.map((b, i) => (
        <span
          key={i}
          className={`flex h-4 w-4 items-center justify-center rounded text-[9px] font-bold ${
            b === '1'
              ? accent === 'amber'
                ? 'border border-[#eab308]/50 bg-[#eab308]/25 text-[#fde047]'
                : 'border border-[#22d3ee]/50 bg-[#22d3ee]/25 text-[#67e8f9]'
              : 'border border-[#1e2633] bg-[#0b1017] text-[#475569]'
          }`}
        >
          {b}
        </span>
      ))}
    </div>
  );
}

function renderLiveComponentDetails(
  id: SelectableComponentId,
  snapshot: EmulatorSnapshot,
  ramPage: number,
  setRamPage: (p: number) => void,
  diskPage: number,
  setDiskPage: (p: number) => void,
  romPage: number,
  setRomPage: (p: number) => void,
  onEditMemory: (addr: number, val: number) => void,
  onPushKey: (code: number, label: string) => void,
  onFormatDisk: () => void,
  onRestoreOSImage: () => void,
  onToggleCache: () => void,
  onFlushCache: () => void,
  onBootFromBios: () => void,
  onTogglePipeline: () => void,
  onToggleMMU: () => void,
  onTogglePrivilegeMode: () => void,
  onOpenDiskFile: (name: string) => void,
  onDeleteDiskFile: (name: string) => void,
  onRunDiskFile: (name: string) => void,
  onToggleMultitask: () => void
) {
  const { cpu, ram } = snapshot;

  switch (id) {
    case 'ALU': {
      const { alu, flags } = cpu;
      const fa = computeFullAdderBit(alu.inputA & 1, alu.inputB & 1, 0);
      return (
        <div className="space-y-3 font-mono text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-lg border border-[#263244] bg-[#0d1117] p-2.5">
              <div className="text-[9.5px] text-[#8b949e]">OPERAND A</div>
              <div className="mt-0.5 text-sm font-bold text-[#eab308]">
                {hex2(alu.inputA)}{' '}
                <span className="text-[10px] text-[#8b949e]">({alu.inputA})</span>
              </div>
              <BitPills value={alu.inputA} accent="amber" />
            </div>
            <div className="rounded-lg border border-[#263244] bg-[#0d1117] p-2.5">
              <div className="text-[9.5px] text-[#8b949e]">OPERAND B</div>
              <div className="mt-0.5 text-sm font-bold text-[#eab308]">
                {hex2(alu.inputB)}{' '}
                <span className="text-[10px] text-[#8b949e]">({alu.inputB})</span>
              </div>
              <BitPills value={alu.inputB} accent="amber" />
            </div>
          </div>

          <div className="rounded-lg border border-[#263244] bg-[#0d1117] p-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-[#8b949e]">İŞLEM & ÇIKIŞ</span>
              <span className="rounded bg-[#eab308]/20 px-2 py-0.5 text-[11px] font-bold text-[#fde047]">
                {alu.op}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-[#1e2633] pt-2">
              <span className="text-sm font-bold text-[#22d3ee]">
                {hex2(alu.result)} ({alu.result})
              </span>
              <BitPills value={alu.result} accent="cyan" />
            </div>
          </div>

          <div className="rounded-lg border border-[#10b981]/30 bg-[#0b1518] p-2.5 text-[10px]">
            <div className="font-bold text-[#34d399]">
              L3 FULL ADDER (LSB BIT-0) SİNYALLERİ
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded bg-[#0d1117] py-1">
                A0={fa.a} • B0={fa.b}
              </div>
              <div className="rounded bg-[#0d1117] py-1 text-[#22d3ee]">
                XOR1={fa.xor1Out} • SUM={fa.sumOut}
              </div>
              <div className="rounded bg-[#0d1117] py-1 text-[#34d399]">
                AND={fa.and2Out} • COUT={fa.cout}
              </div>
            </div>
          </div>

          <FlagsRow flags={flags} />
        </div>
      );
    }

    case 'REGISTERS': {
      return (
        <div className="space-y-3 font-mono text-xs">
          <div className="grid grid-cols-3 gap-2">
            <MetricBox label="PC (16-bit)" hex={hex4(cpu.PC)} sub={`DEC: ${cpu.PC}`} accent="amber" />
            <MetricBox
              label="IR (Opcode)"
              hex={hex2(cpu.IR)}
              sub={cpu.currentDecodedText.split(' ')[0]}
              accent="cyan"
            />
            <MetricBox label="SP (Stack)" hex={hex4(cpu.SP)} sub={`DEC: ${cpu.SP}`} />
          </div>

          <div className="rounded-lg border border-[#263244] bg-[#0d1117] p-3">
            <div className="mb-2 flex justify-between text-[10px] text-[#8b949e]">
              <span>REG</span>
              <span>HEX</span>
              <span>DEC</span>
              <span>BINARY (8-BIT)</span>
            </div>
            <div className="space-y-1">
              {cpu.registers.map((val, idx) => {
                const isMod = cpu.lastModifiedRegister === idx;
                return (
                  <div
                    key={idx}
                    className={`flex items-center justify-between rounded px-2.5 py-1.5 text-[11px] ${
                      isMod
                        ? 'border border-[#22d3ee]/60 bg-[#22d3ee]/15 text-[#22d3ee]'
                        : 'bg-[#151b24] text-[#e6edf3]'
                    }`}
                  >
                    <span className="font-bold">R{idx}</span>
                    <span>{hex2(val)}</span>
                    <span className="w-8 text-right text-[#9ca3af]">{val}</span>
                    <span className="text-[10px] tracking-wider text-[#8b949e]">
                      {bin8(val)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    case 'CONTROL_UNIT':
    case 'CPU': {
      return (
        <div className="space-y-3 font-mono text-xs">
          <div className="rounded-lg border border-[#263244] bg-[#0d1117] p-3">
            <div className="text-[10px] text-[#8b949e]">INSTRUCTION CYCLE STATE</div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(['FETCH', 'DECODE', 'EXECUTE'] as const).map((st) => {
                const active = cpu.stage === st;
                return (
                  <div
                    key={st}
                    className={`rounded border py-1.5 text-center text-[10.5px] font-bold ${
                      active
                        ? 'border-[#22d3ee] bg-[#22d3ee]/15 text-[#22d3ee]'
                        : 'border-[#222c3a] bg-[#141a23] text-[#6e7681]'
                    }`}
                  >
                    {st}
                  </div>
                );
              })}
            </div>
            <div className="mt-2.5 border-t border-[#1e2633] pt-2 text-[11px] text-[#eab308]">
              Decoded: <span className="font-bold">{cpu.currentDecodedText}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <MetricBox label="PROGRAM COUNTER" hex={hex4(cpu.PC)} sub={`MAR: ${hex4(cpu.MAR)}`} accent="amber" />
            <MetricBox label="CYCLES / INST" hex={`${cpu.cycleCount}`} sub={`Executed: ${cpu.instructionCount} inst`} accent="cyan" />
          </div>

          <FlagsRow flags={cpu.flags} />
        </div>
      );
    }

    case 'FLAGS': {
      return (
        <div className="space-y-2.5 font-mono text-xs">
          <FlagsRow flags={cpu.flags} detailed />
        </div>
      );
    }

    case 'RAM': {
      const base = ramPage * 64;
      const isStackPage = base >= 0x0300;
      return (
        <div className="space-y-2.5 font-mono text-xs">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="text-[10px] text-[#8b949e]">
              1 KB RAM •{' '}
              <span className={isStackPage ? 'font-bold text-[#c084fc]' : 'text-[#22d3ee]'}>
                {isStackPage ? 'STACK BÖLGESİ (0x0300–0x03FF)' : 'CODE / DATA'}
              </span>
            </span>
            <span className="text-[10px] font-bold text-[#e879f9]">
              SP: {hex4(cpu.SP)}
            </span>
          </div>

          <div className="flex flex-wrap gap-1">
            {[
              { p: 0, label: '0x0000' },
              { p: 1, label: '0x0040' },
              { p: 4, label: '0x0100' },
              { p: 8, label: '0x0200' },
              { p: 12, label: 'STK 0x0300', stack: true },
              { p: 15, label: 'STK 0x03C0', stack: true },
            ].map((item) => (
              <button
                key={item.p}
                onClick={() => setRamPage(item.p)}
                className={`rounded px-2 py-0.5 text-[10px] font-semibold transition ${
                  ramPage === item.p
                    ? item.stack
                      ? 'border border-[#c084fc] bg-[#a855f7]/25 text-[#f3e8ff]'
                      : 'border border-[#22d3ee]/60 bg-[#22d3ee]/20 text-[#22d3ee]'
                    : item.stack
                    ? 'border border-[#a855f7]/35 bg-[#a855f7]/10 text-[#c084fc]'
                    : 'bg-[#161b22] text-[#8b949e]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div
            className={`rounded-lg border p-2.5 ${
              isStackPage
                ? 'border-[#a855f7]/45 bg-[#110c1a]'
                : 'border-[#263244] bg-[#0d1117]'
            }`}
          >
            {Array.from({ length: 8 }).map((_, row) => {
              const rowAddr = base + row * 8;
              return (
                <div key={rowAddr} className="mb-1 flex items-center gap-1 last:mb-0">
                  <span
                    className={`w-12 text-[9.5px] ${
                      isStackPage ? 'text-[#c084fc]' : 'text-[#6e7681]'
                    }`}
                  >
                    {hex4(rowAddr)}
                  </span>
                  <div className="grid flex-1 grid-cols-8 gap-1">
                    {Array.from({ length: 8 }).map((__, col) => {
                      const addr = rowAddr + col;
                      const val = ram[addr];
                      const isPC = addr === cpu.PC;
                      const isSP = addr === cpu.SP;
                      const isLast = addr === cpu.lastAccessedAddress;
                      return (
                        <button
                          key={addr}
                          onClick={() => {
                            const input = window.prompt(
                              `Bellek Adresi ${hex4(addr)} için yeni değer (Hex 0x.. veya Decimal 0-255):`,
                              hex2(val)
                            );
                            if (input !== null) {
                              const parsed = input.trim().toLowerCase().startsWith('0x')
                                ? parseInt(input, 16)
                                : parseInt(input, 10);
                              if (!Number.isNaN(parsed)) {
                                onEditMemory(addr, parsed & 0xff);
                              }
                            }
                          }}
                          title={`Adres ${hex4(addr)} = ${val} (${hex2(val)})${
                            isSP ? ' [SP - Stack Top]' : ''
                          }`}
                          className={`rounded py-1 text-center text-[10px] transition ${
                            isPC
                              ? 'border border-[#eab308] bg-[#eab308]/25 font-bold text-[#fef08a]'
                              : isSP
                              ? 'border border-[#e879f9] bg-[#a855f7]/35 font-bold text-[#fae8ff] shadow-[0_0_8px_rgba(232,121,249,0.35)]'
                              : isLast
                              ? 'border border-[#22d3ee] bg-[#22d3ee]/20 font-bold text-[#22d3ee]'
                              : val !== 0
                              ? isStackPage
                                ? 'bg-[#231538] text-[#e9d5ff] hover:bg-[#2f1d4b]'
                                : 'bg-[#161e2b] text-[#e6edf3] hover:bg-[#1f2a3c]'
                              : isStackPage
                              ? 'bg-[#170f24] text-[#6b4c8c] hover:bg-[#211534]'
                              : 'bg-[#121720] text-[#4b5563] hover:bg-[#1b2230]'
                          }`}
                        >
                          {val.toString(16).padStart(2, '0').toUpperCase()}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    case 'CLOCK': {
      return (
        <div className="grid grid-cols-2 gap-2.5 font-mono text-xs">
          <MetricBox
            label="FREQUENCY"
            hex={
              snapshot.executionMode === 'TURBO'
                ? `${snapshot.turboHz} Hz`
                : `${snapshot.clockHz.toFixed(1)} Hz`
            }
            sub={`Mod: ${snapshot.executionMode}`}
            accent="amber"
          />
          <MetricBox
            label="STATE"
            hex={snapshot.clockRunning ? 'RUNNING' : 'PAUSED'}
            sub={`Total Cycles: ${cpu.cycleCount}`}
            accent="cyan"
          />
        </div>
      );
    }

    case 'SYSTEM_BUS': {
      const lastTx = snapshot.recentTransactions[0];
      return (
        <div className="grid grid-cols-3 gap-2 font-mono text-xs">
          <MetricBox
            label="ADDRESS BUS"
            hex={hex4(lastTx ? lastTx.address : cpu.MAR)}
            sub="16-Bit Amber"
            accent="amber"
          />
          <MetricBox
            label="DATA BUS"
            hex={hex2(lastTx ? lastTx.data : cpu.MDR)}
            sub="8-Bit Cyan"
            accent="cyan"
          />
          <MetricBox
            label="CONTROL BUS"
            hex={lastTx ? lastTx.controlSignal : 'IDLE'}
            sub="Signal Line"
          />
        </div>
      );
    }

    case 'GPU_SLOT': {
      return (
        <div className="space-y-3 font-mono text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <MetricBox
              label="LAST PIXEL WRITE"
              hex={
                snapshot.vramLastWrittenAddress !== null
                  ? hex4(snapshot.vramLastWrittenAddress)
                  : '—'
              }
              sub={`Toplam Yazım: ${snapshot.vramWriteCount}`}
              accent="cyan"
            />
            <MetricBox
              label="RESOLUTION"
              hex="16 × 16"
              sub="256B VRAM (0x0400–0x04FF)"
              accent="amber"
            />
          </div>

          <div className="rounded-lg border border-[#263244] bg-[#0d1117] p-3">
            <div className="mb-2 text-[9.5px] text-[#8b949e]">
              CANLI 16×16 VRAM ÖNİZLEME
            </div>
            <div className="mx-auto grid w-[208px] grid-cols-16 gap-[1px] rounded border border-[#263244] bg-[#05080d] p-1">
              {Array.from(snapshot.vram).map((val, idx) => (
                <div
                  key={idx}
                  title={`${hex4(0x0400 + idx)} = ${hex2(val)} (${
                    VRAM_PALETTE[val & 0x07]?.name ?? 'Renk'
                  })`}
                  style={{ backgroundColor: getVramColor(val) }}
                  className="h-3 w-3 rounded-[1px]"
                />
              ))}
            </div>
          </div>
        </div>
      );
    }

    case 'IO_SLOT': {
      const io = snapshot.io;
      return (
        <div className="space-y-3 font-mono text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <MetricBox
              label="KEY [0x0500]"
              hex={`${hex2(io.lastKeyCode)}`}
              sub={`Tuş: '${io.lastKeyLabel}'`}
              accent="cyan"
            />
            <MetricBox
              label="RDY [0x0501]"
              hex={io.inputReady ? '1 (WAIT)' : '0 (IDLE)'}
              sub="Auto-clear on read"
              accent="amber"
            />
            <MetricBox
              label="PRNG [0x0502]"
              hex={hex2(io.lastRandom)}
              sub={`DEC: ${io.lastRandom}`}
            />
            <MetricBox
              label="TIMER [0x0503]"
              hex={hex2(io.timerCounter)}
              sub={`DEC: ${io.timerCounter} / 255`}
              accent="cyan"
            />
          </div>

          <div className="rounded-lg border border-[#263244] bg-[#0d1117] p-3">
            <div className="mb-2 text-[9.5px] text-[#8b949e]">
              SANAL KLAVYE (veya fiziksel W/A/S/D / Yön Tuşları)
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="grid grid-cols-3 gap-1">
                <div />
                <button
                  onClick={() => onPushKey(0x57, 'W')}
                  className="rounded border border-[#2b3648] bg-[#161b22] px-2.5 py-1.5 text-[11px] font-bold hover:border-[#22d3ee] hover:text-[#22d3ee]"
                >
                  W ↑
                </button>
                <div />
                <button
                  onClick={() => onPushKey(0x41, 'A')}
                  className="rounded border border-[#2b3648] bg-[#161b22] px-2.5 py-1.5 text-[11px] font-bold hover:border-[#22d3ee] hover:text-[#22d3ee]"
                >
                  A ←
                </button>
                <button
                  onClick={() => onPushKey(0x53, 'S')}
                  className="rounded border border-[#2b3648] bg-[#161b22] px-2.5 py-1.5 text-[11px] font-bold hover:border-[#22d3ee] hover:text-[#22d3ee]"
                >
                  S ↓
                </button>
                <button
                  onClick={() => onPushKey(0x44, 'D')}
                  className="rounded border border-[#2b3648] bg-[#161b22] px-2.5 py-1.5 text-[11px] font-bold hover:border-[#22d3ee] hover:text-[#22d3ee]"
                >
                  D →
                </button>
              </div>
              <button
                onClick={() => onPushKey(0x43, 'C')}
                className="rounded border border-[#eab308]/50 bg-[#eab308]/12 px-3 py-2 text-[10.5px] font-bold text-[#fde047] hover:bg-[#eab308]/25"
              >
                C • Renk
              </button>
            </div>
          </div>
        </div>
      );
    }

    case 'AUDIO_SLOT': {
      const audio = snapshot.audio;
      return (
        <div className="space-y-3 font-mono text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <MetricBox
              label="FREQ [0x0504]"
              hex={audio.frequencyHz > 0 ? `${audio.frequencyHz} Hz` : '0 Hz'}
              sub={`Byte: ${hex2(audio.frequencyByte)} (150–1500Hz)`}
              accent="cyan"
            />
            <MetricBox
              label="DUR / TRIG [0x0505]"
              hex={`${audio.durationMs} ms`}
              sub={`Byte: ${hex2(audio.durationByte)} • Çalma: ${audio.playCount}`}
              accent="amber"
            />
          </div>
          <div className="rounded-lg border border-[#263244] bg-[#0d1117] p-3 text-[11px] text-[#8b949e]">
            Durum:{' '}
            <span
              className={`font-bold ${
                audio.muted
                  ? 'text-[#f87171]'
                  : audio.isPlaying
                  ? 'text-[#22d3ee]'
                  : 'text-[#10b981]'
              }`}
            >
              {audio.muted
                ? 'SESSİZ (MUTE)'
                : audio.isPlaying
                ? 'SES ÇALIYOR (SQUARE WAVE)'
                : 'HAZIR'}
            </span>
          </div>
        </div>
      );
    }

    case 'DISPLAY_SLOT': {
      const disp = snapshot.display;
      return (
        <div className="space-y-3 font-mono text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <MetricBox
              label="7-SEGMENT [0x0506]"
              hex={disp.sevenSegText}
              sub={`Raw: ${hex2(disp.sevenSegValue)} (${disp.sevenSegValue})`}
              accent="amber"
            />
            <MetricBox
              label="MODE [0x0507]"
              hex={disp.sevenSegMode === 1 ? 'HEX (1)' : 'DEC (0)'}
              sub={`Toplam Yazım: ${disp.writeCount}`}
              accent="cyan"
            />
          </div>

          <div className="rounded-lg border border-[#10b981]/50 bg-[#0b1f14] p-3">
            <div className="mb-1.5 flex items-center justify-between text-[9.5px] text-[#34d399]">
              <span>16×2 KARAKTER LCD (0x0800–0x081F)</span>
              <span>ASCII</span>
            </div>
            <div className="rounded border border-[#10b981]/30 bg-[#11301e] px-3 py-2.5 font-mono text-sm font-bold tracking-widest text-[#6ee7b7]">
              <div className="whitespace-pre">{disp.lcdLine1}</div>
              <div className="whitespace-pre">{disp.lcdLine2}</div>
            </div>
          </div>
        </div>
      );
    }

    case 'DMA_SLOT': {
      const dma = snapshot.dma;
      return (
        <div className="space-y-3 font-mono text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <MetricBox
              label="LAST DMA OP [0x0508]"
              hex={dma.lastCommand}
              sub={`Toplam İşlem: ${dma.totalOperations}`}
              accent="cyan"
            />
            <MetricBox
              label="FILL COLOR [0x0509]"
              hex={`${hex2(dma.fillColor)} (${VRAM_PALETTE[dma.fillColor & 0x07]?.name ?? 'Renk'})`}
              sub={`Aktarılan: ${dma.totalBytesTransferred} B`}
              accent="amber"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <MetricBox label="SRC [0x050A]" hex={hex2(dma.srcOffset)} sub="RAM Offset" />
            <MetricBox label="DST [0x050B]" hex={hex2(dma.dstOffset)} sub="VRAM Offset" />
            <MetricBox label="LEN [0x050C]" hex={`${dma.length}`} sub="Bytes" />
          </div>
        </div>
      );
    }

    case 'IRQ_SLOT': {
      const irq = snapshot.irq;
      const keyEn = (irq.interruptEnable & 0x01) !== 0;
      const tmrEn = (irq.interruptEnable & 0x02) !== 0;
      const keyFlag = (irq.interruptFlags & 0x01) !== 0;
      const tmrFlag = (irq.interruptFlags & 0x02) !== 0;

      return (
        <div className="space-y-3 font-mono text-xs">
          <div className="grid grid-cols-3 gap-2">
            <MetricBox
              label="IE [0x050D]"
              hex={hex2(irq.interruptEnable)}
              sub={`Key:${keyEn ? 1 : 0} Tmr:${tmrEn ? 1 : 0}`}
              accent="cyan"
            />
            <MetricBox
              label="IF [0x050E]"
              hex={hex2(irq.interruptFlags)}
              sub={`Key:${keyFlag ? 1 : 0} Tmr:${tmrFlag ? 1 : 0}`}
              accent="amber"
            />
            <MetricBox
              label="IVT [0x050F]"
              hex={hex4(irq.vectorAddress)}
              sub="ISR Adresi"
              accent="amber"
            />
          </div>

          <div className="rounded-lg border border-[#263244] bg-[#0d1117] p-3 space-y-2 text-[10.5px]">
            <div className="flex items-center justify-between">
              <span className="text-[#8b949e]">CPU GLOBAL IRQ (STI / CLI):</span>
              <span
                className={`rounded px-2 py-0.5 font-bold ${
                  irq.cpuInterruptsEnabled
                    ? 'bg-[#10b981]/20 text-[#34d399]'
                    : 'bg-[#ef4444]/15 text-[#fca5a5]'
                }`}
              >
                {irq.cpuInterruptsEnabled ? 'ENABLED (STI)' : 'DISABLED (CLI)'}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-[#1e2633] pt-2">
              <span className="text-[#8b949e]">SON KESME KAYNAĞI:</span>
              <span className="font-bold text-[#fde047]">
                {irq.lastIrqSource} (Toplam: {irq.totalIrqCount})
              </span>
            </div>
          </div>
        </div>
      );
    }

    case 'CACHE_SLOT': {
      const cache = snapshot.cache;
      return (
        <div className="space-y-3 font-mono text-xs">
          {/* L1 Cache Aç/Kapat & Flush Kontrolleri */}
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={onToggleCache}
              className={`flex-1 rounded-md border py-1.5 text-[11px] font-bold transition ${
                cache.enabled
                  ? 'border-[#10b981]/60 bg-[#10b981]/15 text-[#34d399] hover:bg-[#10b981]/25'
                  : 'border-[#ef4444]/50 bg-[#ef4444]/12 text-[#fca5a5] hover:bg-[#ef4444]/22'
              }`}
            >
              L1 Cache: {cache.enabled ? 'AÇIK (ON)' : 'KAPALI (BYPASS)'}
            </button>
            <button
              onClick={onFlushCache}
              className="rounded-md border border-[#f59e0b]/50 bg-[#f59e0b]/12 px-3 py-1.5 text-[11px] font-bold text-[#fde047] transition hover:bg-[#f59e0b]/25"
            >
              Flush (Temizle)
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <MetricBox
              label="CACHE HITS"
              hex={`${cache.hits}`}
              sub="Kısa Yol (0 Bus)"
              accent="cyan"
            />
            <MetricBox
              label="CACHE MISSES"
              hex={`${cache.misses}`}
              sub="RAM Fetch"
              accent="amber"
            />
            <MetricBox
              label="HIT RATE"
              hex={`${cache.hitRate.toFixed(1)}%`}
              sub={`Son: ${cache.lastOutcome}`}
              accent="cyan"
            />
          </div>

          {/* 32 Satırlık Önbellek Tablosu: Index | Valid | Tag | Data */}
          <div className="rounded-lg border border-[#263244] bg-[#0d1117] p-2.5">
            <div className="mb-1.5 grid grid-cols-5 border-b border-[#1e2633] pb-1 text-[9.5px] font-bold text-[#8b949e]">
              <span>IDX</span>
              <span>V</span>
              <span>TAG</span>
              <span>ADDR</span>
              <span className="text-right">DATA</span>
            </div>
            <div className="max-h-56 overflow-y-auto space-y-0.5 pr-1">
              {cache.entries.map((e) => {
                const isLast = cache.lastLineIndex === e.index;
                return (
                  <div
                    key={e.index}
                    className={`grid grid-cols-5 items-center rounded px-1.5 py-0.5 text-[10.5px] ${
                      isLast
                        ? cache.lastOutcome === 'HIT'
                          ? 'border border-[#10b981]/60 bg-[#10b981]/18 text-[#6ee7b7]'
                          : 'border border-[#f59e0b]/60 bg-[#f59e0b]/18 text-[#fde047]'
                        : e.valid
                        ? 'bg-[#141c27] text-[#e6edf3]'
                        : 'text-[#4b5563]'
                    }`}
                  >
                    <span className="font-bold">#{e.index.toString().padStart(2, '0')}</span>
                    <span className={e.valid ? 'font-bold text-[#34d399]' : ''}>
                      {e.valid ? '1' : '0'}
                    </span>
                    <span>{e.valid ? hex2(e.tag) : '—'}</span>
                    <span>{e.valid ? hex4(e.address) : '—'}</span>
                    <span className="text-right font-bold">
                      {e.valid ? hex2(e.data) : '0x00'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    case 'ROM_SLOT': {
      const rom = snapshot.rom;
      const romBase = romPage * 64;
      return (
        <div className="space-y-3 font-mono text-xs">
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={onBootFromBios}
              className="flex-1 rounded-md border border-[#c084fc]/60 bg-[#a855f7]/20 py-1.5 text-[11px] font-bold text-[#f3e8ff] transition hover:bg-[#a855f7]/30"
            >
              BIOS Cold Boot Başlat (PC = 0x0900)
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <MetricBox
              label="ROM RANGE"
              hex="0x0900–0x09FF"
              sub="256B Read-Only POST"
              accent="amber"
            />
            <MetricBox
              label="WRITE BLOCKED"
              hex={`${rom.writeViolationCount}`}
              sub="ROM_WRITE_PROTECT"
              accent="cyan"
            />
          </div>

          <div className="flex gap-1">
            {[0, 1, 2, 3].map((p) => (
              <button
                key={p}
                onClick={() => setRomPage(p)}
                className={`rounded px-2 py-0.5 text-[9.5px] ${
                  romPage === p
                    ? 'border border-[#c084fc] bg-[#a855f7]/25 text-[#f3e8ff]'
                    : 'bg-[#161b22] text-[#8b949e]'
                }`}
              >
                {hex4(0x0900 + p * 64)}
              </button>
            ))}
          </div>

          <div className="rounded-lg border border-[#263244] bg-[#0d1117] p-2.5">
            {Array.from({ length: 8 }).map((_, row) => {
              const rowOffset = romBase + row * 8;
              const absAddr = 0x0900 + rowOffset;
              return (
                <div key={absAddr} className="mb-1 flex items-center gap-1 last:mb-0">
                  <span className="w-12 text-[9.5px] text-[#c084fc]">
                    {hex4(absAddr)}
                  </span>
                  <div className="grid flex-1 grid-cols-8 gap-1">
                    {Array.from({ length: 8 }).map((__, col) => {
                      const offset = rowOffset + col;
                      const addr = 0x0900 + offset;
                      const val = rom.data[offset];
                      const isPC = addr === cpu.PC;
                      return (
                        <div
                          key={addr}
                          title={`ROM ${hex4(addr)} = ${hex2(val)} (Salt-Okunur)`}
                          className={`rounded py-1 text-center text-[10px] ${
                            isPC
                              ? 'border border-[#eab308] bg-[#eab308]/25 font-bold text-[#fef08a]'
                              : val !== 0
                              ? 'bg-[#1b152b] text-[#e9d5ff]'
                              : 'bg-[#121720] text-[#4b5563]'
                          }`}
                        >
                          {val.toString(16).padStart(2, '0').toUpperCase()}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    case 'PIPELINE_SLOT': {
      const pipe = cpu.pipeline;
      const stageCards = [
        {
          title: '1. FETCH (Komut Çekme)',
          slot: pipe.fetchSlot,
          border: 'border-[#f59e0b]/55',
          bg: 'bg-[#f59e0b]/12',
          text: 'text-[#fde047]',
        },
        {
          title: '2. DECODE (Çözme & Operand)',
          slot: pipe.decodeSlot,
          border: 'border-[#22d3ee]/55',
          bg: 'bg-[#22d3ee]/12',
          text: 'text-[#67e8f9]',
        },
        {
          title: '3. EXECUTE (Yürütme & ALU)',
          slot: pipe.executeSlot,
          border: 'border-[#10b981]/55',
          bg: 'bg-[#10b981]/12',
          text: 'text-[#6ee7b7]',
        },
      ];

      return (
        <div className="space-y-3 font-mono text-xs">
          <button
            onClick={onTogglePipeline}
            className={`w-full rounded-md border py-2 text-[11px] font-bold transition ${
              pipe.enabled
                ? 'border-[#22d3ee]/60 bg-[#22d3ee]/18 text-[#67e8f9] hover:bg-[#22d3ee]/28'
                : 'border-[#2b3648] bg-[#161b22] text-[#9ca3af] hover:text-[#e6edf3]'
            }`}
          >
            3-Stage Pipeline: {pipe.enabled ? 'AÇIK (PIPELINED)' : 'KAPALI (KLASİK SIRALI)'}
          </button>

          <div className="grid grid-cols-3 gap-2">
            <MetricBox
              label="IPC"
              hex={pipe.ipc.toFixed(2)}
              sub="Inst / Cycle"
              accent="cyan"
            />
            <MetricBox
              label="CYCLES / INST"
              hex={`${cpu.cycleCount} / ${cpu.instructionCount}`}
              sub="Toplam"
              accent="amber"
            />
            <MetricBox
              label="BRANCH FLUSH"
              hex={`${pipe.flushCount}`}
              sub={pipe.flushedJustNow ? 'FLUSH!' : 'Hazard Temizliği'}
            />
          </div>

          <div className="space-y-2">
            {stageCards.map((sc) => (
              <div
                key={sc.title}
                className={`rounded-lg border p-2.5 ${
                  sc.slot.valid
                    ? `${sc.border} ${sc.bg}`
                    : 'border-[#222c3a] bg-[#0d1117]'
                }`}
              >
                <div className="flex items-center justify-between text-[10px]">
                  <span className={sc.slot.valid ? sc.text : 'text-[#6e7681]'}>
                    {sc.title}
                  </span>
                  <span className="font-bold text-[#eab308]">
                    {sc.slot.valid ? hex4(sc.slot.address) : 'BOŞ (BUBBLE)'}
                  </span>
                </div>
                <div className="mt-1 text-xs font-bold text-[#e6edf3]">
                  {sc.slot.valid ? sc.slot.text : '—'}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    case 'MMU_SLOT': {
      const mmu = snapshot.mmu;
      const faultNames: Record<number, string> = {
        0: 'YOK (OK)',
        1: 'KERNEL_WRITE (0x0000–0x00FF)',
        2: 'ROM_WRITE (0x0900–0x09FF)',
        3: 'MMU_REG_WRITE (0x0514–0x0517)',
      };

      return (
        <div className="space-y-3 font-mono text-xs">
          <div className="flex items-center gap-2">
            <button
              onClick={onToggleMMU}
              className={`flex-1 rounded-md border py-1.5 text-[11px] font-bold transition ${
                mmu.enabled
                  ? 'border-[#10b981]/60 bg-[#10b981]/15 text-[#34d399]'
                  : 'border-[#ef4444]/50 bg-[#ef4444]/12 text-[#fca5a5]'
              }`}
            >
              MMU: {mmu.enabled ? 'AÇIK (ON)' : 'KAPALI (OFF)'}
            </button>
            <button
              onClick={onTogglePrivilegeMode}
              className={`flex-1 rounded-md border py-1.5 text-[11px] font-bold transition ${
                mmu.privilegeMode === 'USER'
                  ? 'border-[#f59e0b]/60 bg-[#f59e0b]/18 text-[#fde047]'
                  : 'border-[#3b82f6]/60 bg-[#3b82f6]/18 text-[#93c5fd]'
              }`}
            >
              Mode: {mmu.privilegeMode}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <MetricBox
              label="LAST FAULT ADDR"
              hex={mmu.faultAddress !== null ? hex4(mmu.faultAddress) : '—'}
              sub={`Toplam Fault: ${mmu.faultCount}`}
              accent="amber"
            />
            <MetricBox
              label="FAULT CODE [0x0516]"
              hex={hex2(mmu.faultCode)}
              sub={faultNames[mmu.faultCode] ?? 'FAULT'}
              accent="cyan"
            />
          </div>

          {/* Bellek Koruma Kuralları Özeti */}
          <div className="rounded-lg border border-[#263244] bg-[#0d1117] p-2.5 space-y-1.5 text-[10.5px]">
            <div className="text-[9.5px] font-bold text-[#8b949e]">
              AKTİF BELLEK BÖLGELERİ (USER MODU KURALLARI)
            </div>
            <div className="flex justify-between rounded bg-[#151b24] px-2 py-1">
              <span className="text-[#fca5a5]">0x0000 – 0x00FF (Kernel)</span>
              <span className="font-bold text-[#ef4444]">WRITE PROTECTED</span>
            </div>
            <div className="flex justify-between rounded bg-[#151b24] px-2 py-1">
              <span className="text-[#6ee7b7]">0x0100 – 0x08FF (User/MMIO)</span>
              <span className="font-bold text-[#34d399]">READ / WRITE OK</span>
            </div>
            <div className="flex justify-between rounded bg-[#151b24] px-2 py-1">
              <span className="text-[#fca5a5]">0x0900 – 0x09FF (BIOS ROM)</span>
              <span className="font-bold text-[#ef4444]">WRITE PROTECTED</span>
            </div>
          </div>
        </div>
      );
    }

    case 'UART_SLOT': {
      const uart = snapshot.uart;
      const rxReady = (uart.statusByte & 0x01) !== 0;
      const txReady = (uart.statusByte & 0x02) !== 0;
      const fmtChar = (b: number) =>
        b === 0x0a
          ? '\\n'
          : b >= 0x20 && b <= 0x7e
          ? `'${String.fromCharCode(b)}'`
          : hex2(b);
      return (
        <div className="space-y-3 font-mono text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <MetricBox
              label="TX [0x0510]"
              hex={`${hex2(uart.lastTxByte)} (${fmtChar(uart.lastTxByte)})`}
              sub={`Toplam Gönderim: ${uart.txCount}`}
              accent="cyan"
            />
            <MetricBox
              label="RX [0x0511]"
              hex={`${hex2(uart.lastRxByte)} (${fmtChar(uart.lastRxByte)})`}
              sub={`Toplam Okuma: ${uart.rxCount}`}
              accent="amber"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <MetricBox
              label="STATUS [0x0512]"
              hex={hex2(uart.statusByte)}
              sub={`RX_RDY:${rxReady ? 1 : 0} • TX_RDY:${txReady ? 1 : 0}`}
              accent="cyan"
            />
            <MetricBox
              label="RX FIFO QUEUE"
              hex={`${uart.rxQueueLength} B`}
              sub="64B Ring Buffer"
              accent="amber"
            />
          </div>
        </div>
      );
    }

    case 'SCHEDULER_SLOT': {
      const sched = snapshot.scheduler;
      return (
        <div className="space-y-3 font-mono text-xs">
          {/* Scheduler Başlat / Durdur */}
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={onToggleMultitask}
              className={`flex-1 rounded-md border py-1.5 text-[11px] font-bold transition ${
                sched.enabled
                  ? 'border-[#ef4444]/60 bg-[#ef4444]/15 text-[#fca5a5] hover:bg-[#ef4444]/25'
                  : 'border-[#10b981]/60 bg-[#10b981]/15 text-[#34d399] hover:bg-[#10b981]/25'
              }`}
            >
              {sched.enabled ? 'Scheduler Durdur (MT STOP)' : '2 Görevli Multitasking Başlat (MT)'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <MetricBox
              label="AKTİF GÖREV"
              hex={sched.activePid ? `PID ${sched.activePid}` : 'OFF'}
              sub={sched.lastSwitchText}
              accent="cyan"
            />
            <MetricBox
              label="CONTEXT SWITCHES"
              hex={`${sched.switchCount}`}
              sub={`Time Slice: ${sched.timeSlice} komut`}
              accent="amber"
            />
          </div>

          {/* PID 1 & PID 2 Görev Kartları */}
          <div className="space-y-2">
            {sched.tasks.map((t) => {
              const isRunning = sched.enabled && t.state === 'RUNNING';
              const usedSlice = t.timeSlice - t.sliceRemaining;
              const pct = Math.max(
                0,
                Math.min(100, Math.round((t.sliceRemaining / Math.max(1, t.timeSlice)) * 100))
              );
              return (
                <div
                  key={t.pid}
                  className={`rounded-lg border p-2.5 space-y-1.5 ${
                    isRunning
                      ? 'border-[#10b981]/60 bg-[#0b1b15]'
                      : 'border-[#263244] bg-[#0d1117]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#e6edf3]">
                      PID {t.pid} • {t.name}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[9.5px] font-bold ${
                        isRunning
                          ? 'bg-[#10b981]/20 text-[#34d399]'
                          : 'bg-[#f59e0b]/18 text-[#fde047]'
                      }`}
                    >
                      {sched.enabled ? t.state : 'IDLE'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 text-[10px] text-[#8b949e]">
                    <div>
                      PC: <span className="font-bold text-[#fde047]">{hex4(t.pc)}</span>
                    </div>
                    <div>
                      SP: <span className="font-bold text-[#c084fc]">{hex4(t.sp)}</span>
                    </div>
                    <div className="text-right">
                      STK: {hex4(t.stackBase).slice(2)}–{hex4(t.stackTop).slice(2)}
                    </div>
                  </div>

                  {/* Time Slice İlerleme Çubuğu */}
                  <div className="space-y-0.5">
                    <div className="flex justify-between text-[9px] text-[#6e7681]">
                      <span>TIME SLICE ({usedSlice}/{t.timeSlice})</span>
                      <span>{t.totalInstructions} inst</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded bg-[#161b22]">
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full transition-all duration-150 ${
                          isRunning ? 'bg-[#10b981]' : 'bg-[#f59e0b]/60'
                        }`}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    case 'DISK_SLOT': {
      const disk = snapshot.disk;
      const diskBase = diskPage * 64;
      return (
        <div className="space-y-3 font-mono text-xs">
          {/* Micro-OS v1.0 İmaj Durum Rozeti & Geri Yükleme */}
          <div className="flex items-center justify-between gap-2 rounded-lg border border-[#263244] bg-[#0d1117] px-3 py-2">
            <div className="flex items-center gap-2">
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  disk.osImageValid ? 'bg-[#10b981]' : 'bg-[#f59e0b]'
                }`}
              />
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                  disk.osImageValid
                    ? 'border border-[#10b981]/50 bg-[#10b981]/15 text-[#34d399]'
                    : 'border border-[#f59e0b]/50 bg-[#f59e0b]/15 text-[#fde047]'
                }`}
              >
                {disk.osImageValid ? 'OS IMAGE: VALID' : 'OS IMAGE: MISSING'}
              </span>
            </div>
            <button
              onClick={onRestoreOSImage}
              title="Micro-OS v1.0 (KERNEL.SYS) imajını 32 KB Diske (0x1000–0x8FFF) geri yükle"
              className="rounded border border-[#22d3ee]/50 bg-[#22d3ee]/12 px-2.5 py-1 text-[10px] font-bold text-[#67e8f9] transition hover:bg-[#22d3ee]/25"
            >
              Restore OS Image
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <MetricBox
              label="TOPLAM KAPASİTE"
              hex={`${(disk.totalBytes / 1024).toFixed(0)} KB (${disk.totalBytes} B)`}
              sub="0x1000–0x8FFF"
              accent="amber"
            />
            <MetricBox
              label="KULLANILAN"
              hex={`${disk.usedBytes} B (${disk.usagePercent}%)`}
              sub={`OS:${disk.osBytes}B • USR:${disk.userBytes}B`}
              accent="cyan"
            />
            <MetricBox
              label="BOŞ ALAN"
              hex={`${disk.freeBytes} B`}
              sub={`R:${disk.readCount} W:${disk.writeCount}`}
            />
          </div>

          {/* Yatay Segmentli Doluluk Çubuğu */}
          <div className="rounded-lg border border-[#263244] bg-[#0d1117] p-2.5 space-y-2">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-bold text-[#8b949e]">DİSK DOLULUK ORANI</span>
              <span className="font-bold text-[#e6edf3]">
                {disk.usedBytes} / {disk.totalBytes} B ({disk.usagePercent}%)
              </span>
            </div>
            <div className="flex h-2.5 w-full overflow-hidden rounded bg-[#161b22] border border-[#263244]">
              {disk.osBytes > 0 && (
                <div
                  style={{ width: `${(disk.osBytes / disk.totalBytes) * 100}%` }}
                  className="h-full bg-[#22d3ee]"
                  title={`Micro-OS İmajı: ${disk.osBytes} B`}
                />
              )}
              {disk.userBytes > 0 && (
                <div
                  style={{ width: `${(disk.userBytes / disk.totalBytes) * 100}%` }}
                  className="h-full bg-[#f59e0b]"
                  title={`Kullanıcı Verisi: ${disk.userBytes} B`}
                />
              )}
            </div>
            <div className="flex items-center justify-between text-[9.5px] text-[#8b949e]">
              <span className="flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-sm bg-[#22d3ee]" />
                Micro-OS ({disk.osBytes} B)
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-sm bg-[#f59e0b]" />
                Kullanıcı ({disk.userBytes} B)
              </span>
              <span className="flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-sm bg-[#263244]" />
                Boş ({disk.freeBytes} B)
              </span>
            </div>
          </div>

          {/* Dosya Listesi (Mini-FS • 4 KB Disk) */}
          <div className="rounded-lg border border-[#263244] bg-[#0d1117] p-2.5">
            <div className="mb-2 flex items-center justify-between text-[9.5px] font-bold text-[#8b949e]">
              <span>DOSYA LİSTESİ (MINI-FS)</span>
              <span className="text-[#22d3ee]">{disk.files.length} / 15 DOSYA</span>
            </div>
            {disk.files.length === 0 ? (
              <div className="py-2 text-center text-[10px] text-[#6e7681]">
                Mini-FS dosya tablosu boş. "Restore OS Image" ile varsayılan dosyaları kurabilirsiniz.
              </div>
            ) : (
              <div className="max-h-44 overflow-y-auto space-y-1.5">
                {disk.files.map((f) => (
                  <div
                    key={f.index}
                    className="flex items-center justify-between gap-1.5 rounded border border-[#1d2736] bg-[#131a24] px-2 py-1.5 text-[10px]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`truncate font-bold ${
                            f.type === 'SYS'
                              ? 'text-[#67e8f9]'
                              : f.type === 'ASM'
                              ? 'text-[#d8b4fe]'
                              : 'text-[#fde047]'
                          }`}
                        >
                          {f.name}
                        </span>
                        <span className="rounded bg-[#0d1117] px-1 py-0.2 text-[8.5px] text-[#8b949e]">
                          {f.type}
                        </span>
                      </div>
                      <div className="text-[9px] text-[#6e7681]">
                        {hex4(f.busAddress)} • {f.size} B
                        {f.protected ? ' • Korumalı' : ''}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {!f.protected && (
                        <button
                          onClick={() => onOpenDiskFile(f.name)}
                          title="Dosyayı Editörde Aç"
                          className="rounded border border-[#2b3648] bg-[#161b22] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#c9d1d9] hover:border-[#22d3ee] hover:text-[#22d3ee]"
                        >
                          Aç
                        </button>
                      )}
                      {f.type === 'ASM' && (
                        <button
                          onClick={() => onRunDiskFile(f.name)}
                          title="Derle ve RAM'de Çalıştır"
                          className="rounded border border-[#10b981]/50 bg-[#10b981]/15 px-1.5 py-0.5 text-[9.5px] font-bold text-[#34d399] hover:bg-[#10b981]/25"
                        >
                          Çalıştır
                        </button>
                      )}
                      {!f.protected && (
                        <button
                          onClick={() => onDeleteDiskFile(f.name)}
                          title="Dosyayı Diskten Sil"
                          className="rounded border border-[#ef4444]/40 bg-[#ef4444]/10 px-1.5 py-0.5 text-[9.5px] font-semibold text-[#fca5a5] hover:bg-[#ef4444]/25"
                        >
                          Sil
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Dolu Adres Aralıkları Tablosu */}
          <div className="rounded-lg border border-[#263244] bg-[#0d1117] p-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[9.5px] font-bold text-[#8b949e]">
              <span>DOLU ADRES ARALIKLARI</span>
              <span>{disk.occupiedRanges.length} BLOK</span>
            </div>
            {disk.occupiedRanges.length === 0 ? (
              <div className="py-2 text-center text-[10px] text-[#6e7681]">
                Disk tamamen boş (32768 B / 32 KB kullanılabilir).
              </div>
            ) : (
              <div className="max-h-28 overflow-y-auto space-y-1">
                {disk.occupiedRanges.map((r, idx) => (
                  <div
                    key={`${r.start}-${idx}`}
                    className="flex items-center justify-between rounded bg-[#141c27] px-2 py-1 text-[10px]"
                  >
                    <span
                      className={
                        r.kind === 'OS_IMAGE'
                          ? 'font-bold text-[#67e8f9]'
                          : 'font-bold text-[#fde047]'
                      }
                    >
                      {hex4(r.start)}–{hex4(r.end)}
                    </span>
                    <span className="truncate px-2 text-[#c9d1d9]">{r.label}</span>
                    <span className="shrink-0 font-bold text-[#8b949e]">
                      {r.size} B
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1">
              <button
                onClick={() => setDiskPage(Math.max(0, diskPage - 1))}
                disabled={diskPage === 0}
                className="rounded bg-[#161b22] px-1.5 py-0.5 text-[9.5px] text-[#8b949e] hover:text-[#e6edf3] disabled:opacity-35"
              >
                ◀
              </button>
              {[0, 4, 16, 64, 511].map((p) => (
                <button
                  key={p}
                  onClick={() => setDiskPage(p)}
                  className={`rounded px-1.5 py-0.5 text-[9.5px] ${
                    diskPage === p
                      ? 'border border-[#f59e0b]/60 bg-[#f59e0b]/20 text-[#fde047]'
                      : 'bg-[#161b22] text-[#8b949e]'
                  }`}
                >
                  {hex4(0x1000 + p * 64)}
                </button>
              ))}
              <button
                onClick={() => setDiskPage(Math.min(511, diskPage + 1))}
                disabled={diskPage >= 511}
                className="rounded bg-[#161b22] px-1.5 py-0.5 text-[9.5px] text-[#8b949e] hover:text-[#e6edf3] disabled:opacity-35"
              >
                ▶
              </button>
            </div>

            <button
              onClick={onFormatDisk}
              title="Kalıcı 32 KB Diski ve localStorage kaydını sıfırla"
              className="flex items-center gap-1 rounded border border-[#ef4444]/50 bg-[#ef4444]/12 px-2.5 py-1 text-[10px] font-bold text-[#f87171] transition hover:bg-[#ef4444]/25"
            >
              <Trash2 className="h-3 w-3" />
              Format Disk
            </button>
          </div>

          <div className="rounded-lg border border-[#263244] bg-[#0d1117] p-2.5">
            {Array.from({ length: 8 }).map((_, row) => {
              const rowOffset = diskBase + row * 8;
              const absRowAddr = 0x1000 + rowOffset;
              return (
                <div key={absRowAddr} className="mb-1 flex items-center gap-1 last:mb-0">
                  <span className="w-12 text-[9.5px] text-[#6e7681]">
                    {hex4(absRowAddr)}
                  </span>
                  <div className="grid flex-1 grid-cols-8 gap-1">
                    {Array.from({ length: 8 }).map((__, col) => {
                      const offset = rowOffset + col;
                      const addr = 0x1000 + offset;
                      const val = disk.data[offset] ?? 0;
                      const isLast = addr === disk.lastAccessedAddress;
                      return (
                        <button
                          key={addr}
                          onClick={() => {
                            const input = window.prompt(
                              `Disk Adresi ${hex4(addr)} için yeni değer (0-255 veya 0x..):`,
                              hex2(val)
                            );
                            if (input !== null) {
                              const parsed = input.trim().toLowerCase().startsWith('0x')
                                ? parseInt(input, 16)
                                : parseInt(input, 10);
                              if (!Number.isNaN(parsed)) {
                                onEditMemory(addr, parsed & 0xff);
                              }
                            }
                          }}
                          className={`rounded py-1 text-center text-[10px] transition ${
                            isLast
                              ? 'border border-[#f59e0b] bg-[#f59e0b]/25 font-bold text-[#fef08a]'
                              : val !== 0
                              ? 'bg-[#1a2230] text-[#e6edf3] hover:bg-[#232e42]'
                              : 'bg-[#121720] text-[#4b5563] hover:bg-[#1b2230]'
                          }`}
                        >
                          {val.toString(16).padStart(2, '0').toUpperCase()}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }
  }
}

function MetricBox({
  label,
  hex,
  sub,
  accent,
}: {
  label: string;
  hex: string;
  sub: string;
  accent?: 'cyan' | 'amber';
}) {
  const valueColor =
    accent === 'cyan'
      ? 'text-[#22d3ee]'
      : accent === 'amber'
      ? 'text-[#eab308]'
      : 'text-[#e6edf3]';

  return (
    <div className="rounded-lg border border-[#263244] bg-[#0d1117] p-2.5">
      <div className="text-[9.5px] text-[#8b949e]">{label}</div>
      <div className={`mt-1 text-sm font-bold ${valueColor}`}>{hex}</div>
      <div className="mt-0.5 truncate text-[9.5px] text-[#6e7681]">{sub}</div>
    </div>
  );
}

function FlagsRow({
  flags,
  detailed = false,
}: {
  flags: { Z: boolean; C: boolean; N: boolean; V: boolean };
  detailed?: boolean;
}) {
  const list = [
    {
      k: 'Z',
      name: 'Zero',
      active: flags.Z,
      desc: 'Sonuç 0x00 olduğunda 1 olur (Eşitlik / Geri sayım bitişi).',
    },
    {
      k: 'C',
      name: 'Carry',
      active: flags.C,
      desc: '8-bit işaretsiz taşma (>255) veya ödünç durumunda 1 olur.',
    },
    {
      k: 'N',
      name: 'Negative',
      active: flags.N,
      desc: 'Sonucun 7. işaret biti (MSB) 1 olduğunda aktifleşir.',
    },
    {
      k: 'V',
      name: 'Overflow',
      active: flags.V,
      desc: 'İşaretli 8-bit (-128..+127) taşmada 1 olur (ör: 0x7F + 0x01 = 0x80).',
    },
  ];

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-4 gap-1.5">
        {list.map((f) => (
          <div
            key={f.k}
            className={`rounded-lg border p-2 text-center ${
              f.active
                ? f.k === 'V'
                  ? 'border-[#f59e0b]/70 bg-[#f59e0b]/18 text-[#fde047]'
                  : 'border-[#10b981]/60 bg-[#10b981]/15 text-[#10b981]'
                : 'border-[#243040] bg-[#0d1117] text-[#6b7280]'
            }`}
          >
            <div className="text-xs font-bold">
              {f.k} = {f.active ? '1' : '0'}
            </div>
            <div className="text-[9px]">{f.name}</div>
          </div>
        ))}
      </div>
      {detailed && (
        <div className="space-y-1 pt-1">
          {list.map((f) => (
            <div
              key={f.k}
              className="rounded border border-[#1f2937] bg-[#0d1117] px-2.5 py-1.5 text-[10.5px] text-[#8b949e]"
            >
              <span className="font-bold text-[#e6edf3]">
                {f.k} ({f.name}):
              </span>{' '}
              {f.desc}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
