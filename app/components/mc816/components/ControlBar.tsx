import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Cpu,
  FastForward,
  Maximize2,
  Monitor,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  StepForward,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  EmulatorSnapshot,
  ExecutionMode,
  PresetProgram,
  StepMode,
} from '../emulator';
import { PHASE2_PROGRAMS } from '../visualization/phase2Helpers';

interface ControlBarProps {
  snapshot: EmulatorSnapshot;
  activeProgram: PresetProgram;
  stepMode: StepMode;
  onTogglePlay: () => void;
  onStepMicro: () => void;
  onStepInstruction: () => void;
  onReset: () => void;
  onSpeedChange: (hz: number) => void;
  onTurboHzChange: (hz: number) => void;
  onExecutionModeChange: (mode: ExecutionMode) => void;
  onResetZoom: () => void;
  onSelectProgram: (prog: PresetProgram) => void;
  onStepModeChange: (mode: StepMode) => void;
  onToggleMute: () => void;
  onToggleCache: () => void;
  onToggleBiosBoot: () => void;
  onTogglePipeline: () => void;
  onToggleMMU: () => void;
  onTogglePrivilegeMode: () => void;
  monitorOpen: boolean;
  onToggleMonitor: () => void;
  panelOpen: boolean;
  onTogglePanel: () => void;
  onToggleMultitask: () => void;
}

export const ControlBar: React.FC<ControlBarProps> = ({
  snapshot,
  activeProgram,
  stepMode,
  onTogglePlay,
  onStepMicro,
  onStepInstruction,
  onReset,
  onSpeedChange,
  onTurboHzChange,
  onExecutionModeChange,
  onResetZoom,
  onSelectProgram,
  onStepModeChange,
  onToggleMute,
  onToggleCache,
  onToggleBiosBoot,
  onTogglePipeline,
  onToggleMMU,
  onTogglePrivilegeMode,
  monitorOpen,
  onToggleMonitor,
  panelOpen,
  onTogglePanel,
  onToggleMultitask,
}) => {
  const [hwMenuOpen, setHwMenuOpen] = useState(false);
  const hwMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!hwMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (hwMenuRef.current && !hwMenuRef.current.contains(e.target as Node)) {
        setHwMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [hwMenuOpen]);

  const {
    clockRunning,
    clockHz,
    executionMode,
    turboHz,
    cpu,
    audio,
    cache,
    mmu,
    biosBootEnabled,
  } = snapshot;
  const isTurbo = executionMode === 'TURBO';
  const hasMmuFault = mmu.faultCode !== 0;

  return (
    <header className="relative z-30 flex h-13 shrink-0 items-center justify-between gap-3 border-b border-[#212936] bg-[#11161f] px-3.5 text-xs">
      {/* ===================================================================
       * SOL: Kompakt Logo + Program Seçici (Dropdown)
       * ================================================================= */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-md border border-[#d97706]/50 bg-[#d97706]/10 text-[#eab308]">
            <Cpu className="h-4 w-4" />
          </div>
          <div className="hidden lg:block leading-tight">
            <div className="font-mono text-[11px] font-bold tracking-wider text-[#e6edf3]">
              MC-816
            </div>
            <div className="font-mono text-[9px] text-[#6e7681]">
              MICRO-CPU SIM
            </div>
          </div>
        </div>

        <select
          value={activeProgram.id}
          onChange={(e) => {
            const found = PHASE2_PROGRAMS.find((p) => p.id === e.target.value);
            if (found) onSelectProgram(found);
          }}
          title="Program Seç"
          className="h-8 w-[210px] xl:w-[245px] rounded-md border border-[#2b3648] bg-[#0d1117] px-2.5 font-mono text-[11px] text-[#e6edf3] outline-none transition focus:border-[#22d3ee]"
        >
          {PHASE2_PROGRAMS.map((prog) => (
            <option key={prog.id} value={prog.id}>
              {prog.name}
            </option>
          ))}
        </select>
      </div>

      {/* ===================================================================
       * ORTA: Temel Yürütme Kontrolleri + Kompakt Hız Ayarı
       * ================================================================= */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={onTogglePlay}
          disabled={cpu.halted}
          title={clockRunning ? 'Duraklat (F5)' : 'Başlat (F5)'}
          className={`flex h-8 items-center gap-1.5 rounded-md border px-3 font-mono text-[11px] font-bold transition ${
            cpu.halted
              ? 'cursor-not-allowed border-[#2b3648] bg-[#161b22] text-[#6e7681]'
              : clockRunning
              ? 'border-[#f59e0b]/70 bg-[#f59e0b]/18 text-[#fde047] hover:bg-[#f59e0b]/28'
              : 'border-[#10b981]/70 bg-[#10b981]/18 text-[#34d399] hover:bg-[#10b981]/28'
          }`}
        >
          {clockRunning ? (
            <>
              <Pause className="h-3.5 w-3.5" />
              Pause
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" />
              Play
            </>
          )}
        </button>

        <button
          onClick={onStepMicro}
          disabled={cpu.halted}
          title="Tek Mikro-Adım (Fetch / Decode / Execute)"
          className="flex h-8 items-center gap-1 rounded-md border border-[#2b3648] bg-[#161b22] px-2.5 font-mono text-[11px] text-[#e6edf3] transition hover:border-[#22d3ee]/60 hover:text-[#22d3ee] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <StepForward className="h-3.5 w-3.5" />
          Step
        </button>

        <button
          onClick={onStepInstruction}
          disabled={cpu.halted}
          title="Tek Tam Komut İlerle (F10)"
          className="flex h-8 items-center gap-1 rounded-md border border-[#2b3648] bg-[#161b22] px-2.5 font-mono text-[11px] text-[#e6edf3] transition hover:border-[#eab308]/60 hover:text-[#fde047] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <FastForward className="h-3.5 w-3.5" />
          Inst
        </button>

        <button
          onClick={onReset}
          title="CPU ve RAM'i Sıfırla (Kalıcı Disk Korunur)"
          className="flex h-8 items-center gap-1 rounded-md border border-[#2b3648] bg-[#161b22] px-2.5 font-mono text-[11px] text-[#e6edf3] transition hover:border-[#f87171]/60 hover:text-[#f87171]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>

        <button
          onClick={onToggleBiosBoot}
          title={
            biosBootEnabled
              ? 'BIOS Boot Açık (PC=0x0900 POST + Disk→RAM)'
              : 'BIOS Boot ile Başlat (PC=0x0900)'
          }
          className={`flex h-8 items-center rounded-md border px-2.5 font-mono text-[10.5px] font-bold transition ${
            biosBootEnabled
              ? 'border-[#c084fc]/60 bg-[#a855f7]/20 text-[#e9d5ff]'
              : 'border-[#2b3648] bg-[#0d1117] text-[#8b949e] hover:border-[#c084fc]/50 hover:text-[#e9d5ff]'
          }`}
        >
          BIOS Boot
        </button>

        <div className="mx-1 h-5 w-px bg-[#263244]" />

        {/* Kompakt Hız Modu + Sürgü */}
        <div className="flex h-8 items-center gap-2 rounded-md border border-[#263244] bg-[#0d1117] px-1.5 font-mono text-[10px]">
          <div className="flex h-6 items-center rounded bg-[#161b22] p-0.5">
            <button
              onClick={() => onExecutionModeChange('LEARNING')}
              className={`h-full rounded px-2 font-semibold transition ${
                !isTurbo
                  ? 'bg-[#22d3ee]/20 text-[#22d3ee]'
                  : 'text-[#8b949e] hover:text-[#e6edf3]'
              }`}
            >
              Öğrenme
            </button>
            <button
              onClick={() => onExecutionModeChange('TURBO')}
              className={`flex h-full items-center gap-0.5 rounded px-2 font-semibold transition ${
                isTurbo
                  ? 'bg-[#f59e0b]/22 text-[#fde047]'
                  : 'text-[#8b949e] hover:text-[#e6edf3]'
              }`}
            >
              <Zap className="h-2.5 w-2.5" />
              Turbo
            </button>
          </div>

          {!isTurbo ? (
            <>
              <input
                type="range"
                min={1}
                max={10}
                step={1}
                value={clockHz}
                onChange={(e) => onSpeedChange(Number(e.target.value))}
                className="w-16 accent-[#22d3ee]"
              />
              <span className="w-9 text-right font-bold text-[#22d3ee]">
                {clockHz} Hz
              </span>
            </>
          ) : (
            <>
              <input
                type="range"
                min={100}
                max={5000}
                step={100}
                value={turboHz}
                onChange={(e) => onTurboHzChange(Number(e.target.value))}
                className="w-16 accent-[#f59e0b]"
              />
              <span className="w-12 text-right font-bold text-[#fde047]">
                {turboHz >= 1000
                  ? `${(turboHz / 1000).toFixed(1)}kHz`
                  : `${turboHz}Hz`}
              </span>
            </>
          )}
        </div>
      </div>

      {/* ===================================================================
       * SAĞ: Monitör, Ses, Donanım (Popover), Paneli Gizle/Göster
       * ================================================================= */}
      <div className="flex items-center gap-1.5">
        <button
          onClick={onToggleMonitor}
          title={
            monitorOpen
              ? 'Harici Retro Monitörü Kapat'
              : 'Harici Retro Monitörü Aç (MC-816 DISPLAY)'
          }
          className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 font-mono text-[11px] font-semibold transition ${
            monitorOpen
              ? 'border-[#10b981]/65 bg-[#10b981]/18 text-[#6ee7b7] hover:bg-[#10b981]/28'
              : 'border-[#2b3648] bg-[#161b22] text-[#c9d1d9] hover:border-[#22d3ee]/60 hover:text-[#22d3ee]'
          }`}
        >
          <Monitor className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Monitör</span>
        </button>

        <button
          onClick={onToggleMute}
          title={audio.muted ? 'Sesi Aç (Piezo Buzzer)' : 'Sesi Kapat (Mute)'}
          className={`flex h-8 items-center gap-1 rounded-md border px-2 font-mono text-[11px] font-semibold transition ${
            audio.muted
              ? 'border-[#ef4444]/50 bg-[#ef4444]/12 text-[#fca5a5] hover:bg-[#ef4444]/22'
              : 'border-[#2b3648] bg-[#161b22] text-[#67e8f9] hover:border-[#22d3ee]/60'
          }`}
        >
          {audio.muted ? (
            <VolumeX className="h-3.5 w-3.5" />
          ) : (
            <Volume2 className="h-3.5 w-3.5" />
          )}
        </button>

        {/* Donanım Popover / Dropdown (L1 Cache, Pipeline, MMU, Privilege Mode, Zoom Reset) */}
        <div ref={hwMenuRef} className="relative">
          <button
            onClick={() => setHwMenuOpen((v) => !v)}
            title="Donanım Anahtarları: L1 Cache, Pipeline, MMU, Privilege Mode"
            className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 font-mono text-[11px] font-semibold transition ${
              hasMmuFault
                ? 'border-[#ef4444] bg-[#ef4444]/20 text-[#fecaca]'
                : hwMenuOpen
                ? 'border-[#22d3ee]/70 bg-[#22d3ee]/15 text-[#67e8f9]'
                : 'border-[#2b3648] bg-[#161b22] text-[#c9d1d9] hover:border-[#22d3ee]/60 hover:text-[#22d3ee]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Donanım</span>
            <ChevronDown
              className={`h-3 w-3 transition-transform ${
                hwMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {hwMenuOpen && (
            <div className="absolute right-0 top-10 z-50 w-72 rounded-xl border border-[#2a364a] bg-[#121822] p-3 font-mono shadow-[0_18px_45px_rgba(0,0,0,0.75)]">
              <div className="mb-2.5 flex items-center justify-between border-b border-[#1f2937] pb-2">
                <span className="text-[10.5px] font-bold tracking-wide text-[#e6edf3]">
                  DONANIM ANAHTARLARI
                </span>
                <span className="text-[9.5px] text-[#6e7681]">MC-816 CORE</span>
              </div>

              <div className="space-y-2">
                {/* L1 Cache Toggle */}
                <HardwareToggleRow
                  label="L1 Cache (32-Line)"
                  sub={
                    cache.enabled
                      ? `Aktif • Hit: ${cache.hitRate.toFixed(0)}%`
                      : 'Devre dışı (Bypass)'
                  }
                  active={cache.enabled}
                  accent="emerald"
                  onClick={onToggleCache}
                />

                {/* 3-Stage Pipeline Toggle */}
                <HardwareToggleRow
                  label="3-Stage Pipeline"
                  sub={
                    cpu.pipeline.enabled
                      ? `Açık • IPC: ${cpu.pipeline.ipc.toFixed(2)}`
                      : 'Klasik sıralı yürütme'
                  }
                  active={cpu.pipeline.enabled}
                  accent="cyan"
                  onClick={onTogglePipeline}
                />

                {/* MMU Bellek Koruması Toggle */}
                <HardwareToggleRow
                  label="MMU Koruması"
                  sub={
                    hasMmuFault
                      ? `SEGFAULT! (${mmu.faultCount} ihlal)`
                      : mmu.enabled
                      ? 'Kernel 0x0000-0x00FF korumalı'
                      : 'Koruma kapalı'
                  }
                  active={mmu.enabled}
                  accent={hasMmuFault ? 'red' : 'emerald'}
                  onClick={onToggleMMU}
                />

                {/* Multitasking Round-Robin Scheduler Toggle */}
                <HardwareToggleRow
                  label="Multitasking (Scheduler)"
                  sub={
                    snapshot.scheduler.enabled
                      ? `Aktif • PID ${snapshot.scheduler.activePid} • CTX: ${snapshot.scheduler.switchCount}`
                      : '2 görevli Round-Robin kapalı'
                  }
                  active={snapshot.scheduler.enabled}
                  accent="cyan"
                  onClick={() => {
                    onToggleMultitask();
                    setHwMenuOpen(false);
                  }}
                />

                {/* Yetki Modu: KERNEL / USER */}
                <div className="flex items-center justify-between rounded-lg border border-[#1f2937] bg-[#0d121a] px-2.5 py-2">
                  <div>
                    <div className="text-[10.5px] font-bold text-[#e6edf3]">
                      Yetki Modu
                    </div>
                    <div className="text-[9.5px] text-[#8b949e]">
                      {cpu.privilegeMode === 'KERNEL'
                        ? 'Mod 0 • Tam Erişim'
                        : 'Mod 1 • Korumalı Alan'}
                    </div>
                  </div>
                  <button
                    onClick={onTogglePrivilegeMode}
                    className={`rounded border px-2 py-1 text-[10px] font-bold transition ${
                      cpu.privilegeMode === 'USER'
                        ? 'border-[#f59e0b]/60 bg-[#f59e0b]/18 text-[#fde047]'
                        : 'border-[#3b82f6]/60 bg-[#3b82f6]/18 text-[#93c5fd]'
                    }`}
                  >
                    {cpu.privilegeMode}
                  </button>
                </div>

                {/* Adım Modu & Zoom Sıfırlama */}
                <div className="flex items-center gap-1.5 pt-1 border-t border-[#1f2937]">
                  <button
                    onClick={() =>
                      onStepModeChange(
                        stepMode === 'MICRO' ? 'INSTRUCTION' : 'MICRO'
                      )
                    }
                    className="flex-1 rounded border border-[#263244] bg-[#0d1117] px-2 py-1.5 text-[10px] font-semibold text-[#c9d1d9] hover:border-[#22d3ee]/60 hover:text-[#22d3ee]"
                  >
                    Step: {stepMode === 'MICRO' ? 'Mikro' : 'Komut'}
                  </button>
                  <button
                    onClick={() => {
                      onResetZoom();
                      setHwMenuOpen(false);
                    }}
                    className="flex flex-1 items-center justify-center gap-1 rounded border border-[#263244] bg-[#0d1117] px-2 py-1.5 text-[10px] font-semibold text-[#c9d1d9] hover:border-[#eab308]/60 hover:text-[#fde047]"
                  >
                    <Maximize2 className="h-3 w-3" />
                    Zoom Sıfırla
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sağ Paneli Gizle / Göster */}
        <button
          onClick={onTogglePanel}
          title={panelOpen ? 'Sağ Paneli Gizle (Geniş Ekran PCB)' : 'Sağ Paneli Göster'}
          className={`flex h-8 items-center gap-1 rounded-md border px-2 font-mono text-[11px] font-semibold transition ${
            panelOpen
              ? 'border-[#2b3648] bg-[#161b22] text-[#c9d1d9] hover:border-[#22d3ee]/60 hover:text-[#22d3ee]'
              : 'border-[#22d3ee]/60 bg-[#22d3ee]/15 text-[#67e8f9] hover:bg-[#22d3ee]/25'
          }`}
        >
          {panelOpen ? (
            <PanelRightClose className="h-4 w-4" />
          ) : (
            <PanelRightOpen className="h-4 w-4" />
          )}
        </button>
      </div>
    </header>
  );
};

function HardwareToggleRow({
  label,
  sub,
  active,
  accent,
  onClick,
}: {
  label: string;
  sub: string;
  active: boolean;
  accent: 'emerald' | 'cyan' | 'red';
  onClick: () => void;
}) {
  const pillStyle =
    accent === 'red'
      ? 'bg-[#ef4444] shadow-[0_0_8px_rgba(239,68,68,0.5)]'
      : accent === 'cyan'
      ? 'bg-[#22d3ee] shadow-[0_0_8px_rgba(34,211,238,0.45)]'
      : 'bg-[#10b981] shadow-[0_0_8px_rgba(16,185,129,0.45)]';

  return (
    <button
      onClick={onClick}
      className="flex w-full items-center justify-between rounded-lg border border-[#1f2937] bg-[#0d121a] px-2.5 py-2 text-left transition hover:border-[#2f3d52]"
    >
      <div>
        <div className="text-[10.5px] font-bold text-[#e6edf3]">{label}</div>
        <div className="text-[9.5px] text-[#8b949e]">{sub}</div>
      </div>
      <div
        className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition ${
          active ? pillStyle : 'bg-[#263244]'
        }`}
      >
        <span
          className={`h-4 w-4 rounded-full bg-[#0d1117] transition-transform ${
            active ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </div>
    </button>
  );
}
