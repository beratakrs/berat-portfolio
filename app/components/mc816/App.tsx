'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ControlBar } from './components/ControlBar';
import { ExternalMonitor, MonitorViewTab } from './components/ExternalMonitor';
import {
  AssembleStatus,
  CodeSubTab,
  InspectorPanel,
  RightPanelTab,
} from './components/InspectorPanel';
import { MotherboardCanvas } from './components/MotherboardCanvas';
import {
  assemble,
  EmulatorSnapshot,
  MicroComputer,
  PresetProgram,
  StepMode,
} from './emulator';
import {
  CameraFocusRequest,
  SelectableComponentId,
} from './visualization/boardLayout';
import { PROGRAM_ADDITION } from './visualization/phase2Helpers';
import { PRESET_ASM_SOURCES } from './visualization/presetSources';

export const App: React.FC = () => {
  const computerRef = useRef<MicroComputer | null>(null);
  if (!computerRef.current) {
    const mc = new MicroComputer();
    mc.loadPresetProgram(PROGRAM_ADDITION);
    computerRef.current = mc;
  }
  const computer = computerRef.current;

  const initialSource = PRESET_ASM_SOURCES[PROGRAM_ADDITION.id] ?? '';
  const initialCompiled = assemble(initialSource);

  const [snapshot, setSnapshot] = useState<EmulatorSnapshot>(() =>
    computer.getSnapshot()
  );
  const [selectedId, setSelectedId] = useState<SelectableComponentId>('CPU');
  const [activeProgram, setActiveProgram] = useState<PresetProgram>(
    PROGRAM_ADDITION
  );
  const [sourceCode, setSourceCode] = useState<string>(initialSource);
  const [sourceMap, setSourceMap] = useState<{
    addressToLine: Record<number, number>;
    lineToAddress: Record<number, number>;
  }>({
    addressToLine: initialCompiled.addressToLine,
    lineToAddress: initialCompiled.lineToAddress,
  });
  const [assembleStatus, setAssembleStatus] = useState<AssembleStatus>({
    type: 'idle',
    message: 'Hazır — Kodu düzenleyip "Derle ve Yükle" (Ctrl+Enter) ile çalıştırın.',
  });
  const [activePanelTab, setActivePanelTab] =
    useState<RightPanelTab>('INSPECTOR');
  const [activeCodeSubTab, setActiveCodeSubTab] =
    useState<CodeSubTab>('TRACKER');

  const [stepMode, setStepMode] = useState<StepMode>(() =>
    computer.getStepMode()
  );
  const [monitorOpen, setMonitorOpen] = useState<boolean>(false);
  const [monitorTab, setMonitorTab] = useState<MonitorViewTab>('GPU');
  const [monitorExpanded, setMonitorExpanded] = useState<boolean>(true);
  const [panelOpen, setPanelOpen] = useState<boolean>(true);
  const [focusRequest, setFocusRequest] = useState<CameraFocusRequest>({
    id: 'OVERVIEW',
    nonce: 0,
  });

  useEffect(() => {
    const unsubscribe = computer.subscribe((nextSnap) => {
      setSnapshot(nextSnap);
    });
    return () => {
      computer.pause();
      unsubscribe();
    };
  }, [computer]);

  // Micro-OS Terminal'de "RUN SNAKE" çalıştırıldığında Harici Monitörü GPU modunda otomatik aç
  const lastMonitorNonceRef = useRef<number>(0);
  useEffect(() => {
    if (snapshot.monitorAutoOpenNonce > lastMonitorNonceRef.current) {
      lastMonitorNonceRef.current = snapshot.monitorAutoOpenNonce;
      setMonitorOpen(true);
      setMonitorTab('GPU');
    }
  }, [snapshot.monitorAutoOpenNonce]);

  // Micro-OS Terminal'de "STARTX" veya "GUI" çalıştırıldığında Desktop (GUI) sekmesini otomatik aç
  const lastGuiNonceRef = useRef<number>(0);
  useEffect(() => {
    if (snapshot.guiAutoOpenNonce > lastGuiNonceRef.current) {
      lastGuiNonceRef.current = snapshot.guiAutoOpenNonce;
      setMonitorOpen(true);
      setMonitorTab('DESKTOP');
      setMonitorExpanded(true);
    }
  }, [snapshot.guiAutoOpenNonce]);

  // İlk kullanıcı etkileşiminde Web AudioContext'i uyandır
  useEffect(() => {
    const unlock = () => computer.unlockAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [computer]);

  // Canlı kodu derleyip RAM'e yükle
  const handleAssembleAndLoad = useCallback(() => {
    const result = assemble(sourceCode);
    if (!result.success) {
      const firstErr = result.errors[0];
      setAssembleStatus({
        type: 'error',
        message: firstErr
          ? `Satır ${firstErr.line}: ${firstErr.message}`
          : 'Derleme hatası oluştu',
        errors: result.errors,
      });
      return;
    }

    computer.loadAssembledProgram(result);
    setSourceMap({
      addressToLine: result.addressToLine,
      lineToAddress: result.lineToAddress,
    });
    setAssembleStatus({
      type: 'success',
      message: `Derlendi: ${result.codeSize} byte RAM'e yüklendi (PC=0x${result.startAddress
        .toString(16)
        .padStart(4, '0')
        .toUpperCase()})`,
    });
    setActivePanelTab('CODE');
    setActiveCodeSubTab('TRACKER');
  }, [computer, sourceCode]);

  // Global Klavye Dinleyicisi:
  //  - F5: Play/Pause
  //  - F10: Step Instruction
  //  - Ctrl + Enter: Derle ve Yükle
  //  - W/A/S/D, Yön Tuşları, C, 0-9 -> MMIO 0x0500 (Editör/input odaklı değilken)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F5') {
        e.preventDefault();
        computer.togglePlay();
        return;
      }
      if (e.key === 'F10') {
        e.preventDefault();
        computer.stepInstruction();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleAssembleAndLoad();
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      let code: number | null = null;
      let label = '';

      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          code = 0x57;
          label = 'W/↑';
          break;
        case 'ArrowDown':
          e.preventDefault();
          code = 0x53;
          label = 'S/↓';
          break;
        case 'ArrowLeft':
          e.preventDefault();
          code = 0x41;
          label = 'A/←';
          break;
        case 'ArrowRight':
          e.preventDefault();
          code = 0x44;
          label = 'D/→';
          break;
        case 'Enter':
          code = 0x0d;
          label = 'ENT';
          break;
        case ' ':
          e.preventDefault();
          code = 0x20;
          label = 'SPC';
          break;
        default: {
          if (e.key.length === 1) {
            const upper = e.key.toUpperCase();
            code = upper.charCodeAt(0) & 0xff;
            label = upper;
          }
          break;
        }
      }

      if (code !== null) {
        computer.pushKeyInput(code, label);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [computer, handleAssembleAndLoad]);

  const handleSelectProgram = (prog: PresetProgram) => {
    // Program 13 seçildiğinde Pipeline özelliğini otomatik aç
    if (prog.id === 'pipeline-flush-test' && !computer.cpu.isPipelineEnabled()) {
      computer.togglePipelineEnabled();
    }

    // 16. Yılan Oyunu (SNAKE.ASM): Harici Monitörü (MC-816 DISPLAY) otomatik aç ve Turbo moda hazırla
    if (prog.id === 'snake-game') {
      computer.setBiosBootEnabled(false);
      computer.loadPresetProgram(prog);
      setActiveProgram(prog);
      computer.setExecutionMode('TURBO');
      computer.setTurboHz(1500);
      setMonitorOpen(true);
      computer.play();
    } else if (prog.id === 'multitask-scheduler-test') {
      computer.startMultitasking();
      setActiveProgram(prog);
      setSelectedId('SCHEDULER_SLOT');
      setActivePanelTab('INSPECTOR');
      setPanelOpen(true);
      computer.setExecutionMode('TURBO');
      computer.setTurboHz(300);
      computer.play();
    } else if (prog.id === 'micro-os-v1') {
      if (!computer.disk.isOSImageValid()) {
        computer.restoreOSImage();
      }
      computer.loadPresetProgram(prog);
      setActiveProgram(prog);
      computer.setExecutionMode('TURBO');
      computer.setTurboHz(1500);
      computer.bootFromBIOS();
      setActivePanelTab('TERMINAL');
      setPanelOpen(true);
      computer.play();
    } else {
      computer.loadPresetProgram(prog);
      setActiveProgram(prog);
    }

    const asmSrc = PRESET_ASM_SOURCES[prog.id];
    if (asmSrc) {
      setSourceCode(asmSrc);
      const compiled = assemble(asmSrc);
      if (compiled.success) {
        setSourceMap({
          addressToLine: compiled.addressToLine,
          lineToAddress: compiled.lineToAddress,
        });
        setAssembleStatus({
          type: 'success',
          message: `Örnek yüklendi (${compiled.codeSize} byte). Editörde düzenleyebilirsiniz.`,
        });
      }
    }
  };

  const handleStepModeChange = (mode: StepMode) => {
    computer.setStepMode(mode);
    setStepMode(mode);
  };

  const handleRequestFocus = (
    id: SelectableComponentId | 'OVERVIEW',
    targetScale?: number
  ) => {
    setFocusRequest((prev) => ({
      id,
      targetScale,
      nonce: prev.nonce + 1,
    }));
  };

  const handleSaveCodeToDisk = useCallback(() => {
    const rawName = window.prompt(
      '32 KB Mini-FS Disk üzerine kaydetmek için dosya adı girin (ör. TEST.ASM):',
      'TEST.ASM'
    );
    if (!rawName || !rawName.trim()) return;
    const res = computer.saveFileToDisk(rawName.trim(), sourceCode, 'ASM');
    setAssembleStatus({
      type: res.ok ? 'success' : 'error',
      message: res.ok
        ? `32 KB Diske kaydedildi: ${res.message}`
        : `Disk kayıt hatası: ${res.message}`,
    });
  }, [computer, sourceCode]);

  const handleOpenDiskFile = useCallback(
    (name: string) => {
      const content = computer.readFileFromDisk(name);
      if (content === null) return;
      setSourceCode(content);
      const compiled = assemble(content);
      if (compiled.success) {
        setSourceMap({
          addressToLine: compiled.addressToLine,
          lineToAddress: compiled.lineToAddress,
        });
      }
      setAssembleStatus({
        type: 'idle',
        message: `Mini-FS’ten açıldı: ${name} (${content.length} B)`,
      });
      setActivePanelTab('CODE');
      setActiveCodeSubTab('EDITOR');
      setPanelOpen(true);
    },
    [computer]
  );

  const handleDeleteDiskFile = useCallback(
    (name: string) => {
      computer.deleteFileFromDisk(name);
    },
    [computer]
  );

  const handleRunDiskFile = useCallback(
    (name: string) => {
      const content = computer.readFileFromDisk(name);
      const runRes = computer.runFileFromDisk(name);
      if (!runRes.ok || !runRes.result) {
        setAssembleStatus({
          type: 'error',
          message: runRes.message,
        });
        setActivePanelTab('CODE');
        setActiveCodeSubTab('EDITOR');
        return;
      }
      if (content !== null) {
        setSourceCode(content);
      }
      setSourceMap({
        addressToLine: runRes.result.addressToLine,
        lineToAddress: runRes.result.lineToAddress,
      });
      setAssembleStatus({
        type: 'success',
        message: `${runRes.message} — Çalıştırılıyor...`,
      });
      setActivePanelTab('TERMINAL');
      setPanelOpen(true);
      computer.setExecutionMode('TURBO');
      computer.play();
    },
    [computer]
  );

  const handleToggleMultitask = useCallback(() => {
    if (computer.scheduler.isEnabled()) {
      computer.stopMultitasking();
    } else {
      computer.startMultitasking();
      setSelectedId('SCHEDULER_SLOT');
      setActivePanelTab('INSPECTOR');
      setPanelOpen(true);
      computer.setExecutionMode('TURBO');
      computer.setTurboHz(300);
      computer.play();
    }
  }, [computer]);

  const handleSelectBoardComponent = (id: SelectableComponentId) => {
    setSelectedId(id);
    setActivePanelTab('INSPECTOR');
    setPanelOpen(true);
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#0d1117] text-[#e6edf3]">
      <ControlBar
        snapshot={snapshot}
        activeProgram={activeProgram}
        stepMode={stepMode}
        onTogglePlay={() => computer.togglePlay()}
        onStepMicro={() => computer.stepMicro()}
        onStepInstruction={() => computer.stepInstruction()}
        onReset={() => computer.reset()}
        onSpeedChange={(hz) => computer.setClockHz(hz)}
        onTurboHzChange={(hz) => computer.setTurboHz(hz)}
        onExecutionModeChange={(mode) => computer.setExecutionMode(mode)}
        onResetZoom={() => handleRequestFocus('OVERVIEW')}
        onSelectProgram={handleSelectProgram}
        onStepModeChange={handleStepModeChange}
        onToggleMute={() => computer.toggleAudioMute()}
        onToggleCache={() => computer.toggleCacheEnabled()}
        onToggleBiosBoot={() => {
          const next = !snapshot.biosBootEnabled;
          computer.setBiosBootEnabled(next);
          if (next) {
            computer.bootFromBIOS();
            setActivePanelTab('TERMINAL');
            setPanelOpen(true);
          }
        }}
        onTogglePipeline={() => computer.togglePipelineEnabled()}
        onToggleMMU={() => computer.toggleMMUEnabled()}
        onTogglePrivilegeMode={() => computer.togglePrivilegeMode()}
        monitorOpen={monitorOpen}
        onToggleMonitor={() => setMonitorOpen((o) => !o)}
        panelOpen={panelOpen}
        onTogglePanel={() => setPanelOpen((o) => !o)}
        onToggleMultitask={handleToggleMultitask}
      />

      <main className="flex flex-1 min-h-0 overflow-hidden">
        <div className="flex-1 min-w-0 h-full">
          <MotherboardCanvas
            snapshot={snapshot}
            selectedId={selectedId}
            onSelectComponent={handleSelectBoardComponent}
            focusRequest={focusRequest}
          />
        </div>

        {panelOpen && (
          <InspectorPanel
            selectedId={selectedId}
            snapshot={snapshot}
            activeProgram={activeProgram}
            sourceCode={sourceCode}
            addressToLine={sourceMap.addressToLine}
            lineToAddress={sourceMap.lineToAddress}
            assembleStatus={assembleStatus}
            activePanelTab={activePanelTab}
            activeCodeSubTab={activeCodeSubTab}
            onChangePanelTab={setActivePanelTab}
            onChangeCodeSubTab={setActiveCodeSubTab}
            onChangeSourceCode={setSourceCode}
            onAssembleAndLoad={handleAssembleAndLoad}
            onSelectComponent={setSelectedId}
            onSelectProgram={handleSelectProgram}
            onEditMemory={(address, value) =>
              computer.writeMemoryDirect(address, value)
            }
            onPushKey={(code, label) => computer.pushKeyInput(code, label)}
            onFormatDisk={() => computer.formatDisk()}
            onRestoreOSImage={() => computer.restoreOSImage()}
            onToggleBreakpoint={(addr) => computer.toggleBreakpoint(addr)}
            onClearBreakpoints={() => computer.clearBreakpoints()}
            onToggleCache={() => computer.toggleCacheEnabled()}
            onFlushCache={() => computer.flushCache()}
            onBootFromBios={() => {
              computer.bootFromBIOS();
              setActivePanelTab('TERMINAL');
              setPanelOpen(true);
            }}
            onSendUART={(text) => computer.sendUARTInput(text, true)}
            onClearUART={() => computer.clearUARTTerminal()}
            onTogglePipeline={() => computer.togglePipelineEnabled()}
            onToggleMMU={() => computer.toggleMMUEnabled()}
            onTogglePrivilegeMode={() => computer.togglePrivilegeMode()}
            onClosePanel={() => setPanelOpen(false)}
            onSaveCodeToDisk={handleSaveCodeToDisk}
            onOpenDiskFile={handleOpenDiskFile}
            onDeleteDiskFile={handleDeleteDiskFile}
            onRunDiskFile={handleRunDiskFile}
            onToggleMultitask={handleToggleMultitask}
          />
        )}
      </main>

      <ExternalMonitor
        snapshot={snapshot}
        isOpen={monitorOpen}
        viewTab={monitorTab}
        onChangeViewTab={setMonitorTab}
        expanded={monitorExpanded}
        onToggleExpanded={() => setMonitorExpanded((e) => !e)}
        onClose={() => setMonitorOpen(false)}
        onSendUART={(text) => computer.sendUARTInput(text, true)}
        onClearUART={() => computer.clearUARTTerminal()}
        onPushKey={(code, label) => computer.pushKeyInput(code, label)}
        onReadDiskFile={(name) => computer.readFileFromDisk(name)}
        onSaveDiskFile={(name, content) => computer.saveFileToDisk(name, content)}
        onDeleteDiskFile={handleDeleteDiskFile}
        onRunDiskFile={handleRunDiskFile}
        onLaunchSnake={() => {
          const runRes = computer.runFileFromDisk('SNAKE.ASM');
          if (runRes.ok) {
            computer.setExecutionMode('TURBO');
            computer.setTurboHz(1500);
            computer.play();
          }
        }}
        onBootFromBios={() => {
          computer.bootFromBIOS();
          computer.setExecutionMode('TURBO');
          computer.setTurboHz(1500);
          computer.play();
        }}
        onToggleMultitask={handleToggleMultitask}
      />
    </div>
  );
};

export default App;
