import { assemble, AssemblyResult } from './assembler';
import { AudioDevice } from './AudioDevice';
import { L1Cache } from './cache';
import { Clock } from './Clock';
import { CPU } from './CPU';
import { DisplayDevice } from './DisplayDevice';
import { DMAController } from './DMAController';
import { MiniFSOpResult } from './filesystem';
import { InterruptController } from './InterruptController';
import { IOController } from './IOController';
import {
  DEFAULT_ADDITION_PROGRAM,
  disassembleRange,
  PresetProgram,
} from './ISA';
import { MMUDevice } from './mmu';
import { RAM } from './RAM';
import { ROMDevice } from './ROMDevice';
import {
  MULTITASK_END_ADDRESS,
  MULTITASK_RAM_IMAGE,
  RoundRobinScheduler,
  TASK_A_ENTRY,
} from './scheduler';
import { StorageDevice } from './StorageDevice';
import { SystemBus } from './SystemBus';
import { BusTransaction, EmulatorSnapshot, ExecutionMode } from './types';
import { UARTDevice } from './uart';
import { VRAMDisplay } from './VRAMDisplay';

export type EmulatorStateListener = (snapshot: EmulatorSnapshot) => void;
export type StepMode = 'MICRO' | 'INSTRUCTION';

/**
 * Tüm Headless Sanal Bilgisayar Bileşenlerini Birleştiren Ana Sınıf (MicroComputer).
 * 16-Bit Genişletilmiş Adres Haritası:
 *  - 0x0000 - 0x03FF: 1024B (1 KB) Ana RAM (0x0000-0x02FF Kod/Veri, 0x0300-0x03FF Stack)
 *  - 0x0400 - 0x04FF: 256B Mini GPU / 16x16 VRAM Display
 *  - 0x0500 - 0x050F: 16B Memory-Mapped I/O (0x0500 Key, 0x0501 Ready, 0x0502 PRNG, 0x0503 Timer)
 *  - 0x0600 - 0x07FF: 512B Mini Disk / Kalıcı Depolama (localStorage destekli)
 */
export class MicroComputer {
  public readonly bus: SystemBus;
  public readonly ram: RAM;
  public readonly vram: VRAMDisplay;
  public readonly io: IOController;
  public readonly disk: StorageDevice;
  public readonly audio: AudioDevice;
  public readonly display: DisplayDevice;
  public readonly dma: DMAController;
  public readonly irq: InterruptController;
  public readonly cache: L1Cache;
  public readonly rom: ROMDevice;
  public readonly uart: UARTDevice;
  public readonly mmu: MMUDevice;
  public readonly scheduler: RoundRobinScheduler;
  public readonly cpu: CPU;
  public readonly clock: Clock;

  private activeProgram: PresetProgram = DEFAULT_ADDITION_PROGRAM;
  private stepMode: StepMode = 'MICRO';
  private executionMode: ExecutionMode = 'LEARNING';
  private turboHz = 600;
  private turboTimerId: ReturnType<typeof setInterval> | null = null;
  private turboRunning = false;
  private lastTimerSyncCycle = 0;
  private lastSchedulerInstCount = 0;
  private biosBootEnabled = false;
  private monitorAutoOpenNonce = 0;
  private guiAutoOpenNonce = 0;

  private breakpoints: Set<number> = new Set();
  private lastTriggeredBreakpoint: number | null = null;
  private customAssembledImage: {
    bytes: Uint8Array;
    startAddress: number;
    endAddress: number;
  } | null = null;

  private listeners: Set<EmulatorStateListener> = new Set();

  constructor() {
    this.bus = new SystemBus();

    // 1. 1 KB Ana RAM (0x0000 - 0x03FF) + Direct-Mapped L1 Cache (+ Telemetri 0x0518-0x051A)
    this.ram = new RAM(0x0000, 1024);
    this.bus.attachDevice(this.ram);
    this.cache = new L1Cache();
    this.bus.attachCache(this.cache);
    this.bus.attachDevice(this.cache.createTelemetryPort());

    // 2. Mini GPU / VRAM (0x0400 - 0x04FF)
    this.vram = new VRAMDisplay(0x0400);
    this.bus.attachDevice(this.vram);

    // 3. I/O, PRNG & Hardware Timer (0x0500 - 0x0503)
    this.io = new IOController(6);
    this.bus.attachDevice(this.io);

    // 4. Mini Sound Chip / Piezo Buzzer (0x0504 - 0x0505)
    this.audio = new AudioDevice();
    this.bus.attachDevice(this.audio);

    // 5. 7-Segment LED (0x0506 - 0x0507) + 16x2 Karakter LCD (0x0800 - 0x081F)
    this.display = new DisplayDevice();
    this.bus.attachDevice(this.display.createSevenSegBusPort());
    this.bus.attachDevice(this.display.createLCDBusPort());

    // 6. Kalıcı 32 KB Disk (0x1000 - 0x8FFF)
    this.disk = new StorageDevice(0x1000, 32768);
    this.bus.attachDevice(this.disk);

    // 7. Interrupt Controller / IRQ (0x050D - 0x050F)
    this.irq = new InterruptController();
    this.bus.attachDevice(this.irq);

    this.cpu = new CPU(this.bus, this.irq);
    this.scheduler = new RoundRobinScheduler(14);
    this.cpu.attachSyscallFSHandler((cmdLine) => this.executeMiniFSShellCommand(cmdLine));

    // 8. DMA / Sprite-Blit Yardımcısı (0x0508 - 0x050C)
    this.dma = new DMAController(
      this.bus,
      this.ram,
      this.vram,
      () => this.cpu.getSnapshot().cycleCount
    );
    this.bus.attachDevice(this.dma);

    // 9. Salt-Okunur BIOS / Bootloader ROM (0x0900 - 0x09FF)
    this.rom = new ROMDevice();
    this.bus.attachDevice(this.rom);

    // 10. UART / Serial Terminal Port (0x0510 - 0x0513)
    this.uart = new UARTDevice();
    this.bus.attachDevice(this.uart);

    // 11. MMU / Bellek Yönetim Birimi (0x0514 - 0x0517)
    this.mmu = new MMUDevice(
      () => this.cpu.getPrivilegeMode(),
      (mode) => this.cpu.setPrivilegeMode(mode)
    );
    this.bus.attachDevice(this.mmu);
    this.bus.attachMMU(this.mmu, (faultAddr) => {
      // Eğer Memory Fault IRQ (Bit 2) ve Global STI açıksa kesme servis rutinine yönlendir; değilse güvenli durdur!
      const handledByIrq =
        this.cpu.getSnapshot().interruptsEnabled &&
        this.irq.raiseMemoryFaultIRQ();
      if (!handledByIrq) {
        this.cpu.haltOnMemoryFault(faultAddr);
        this.pause();
      }
    });

    this.clock = new Clock(2);

    this.clock.onTick(() => {
      if (this.cpu.isHalted()) {
        this.clock.pause();
        this.notifyListeners();
        return;
      }

      this.lastTriggeredBreakpoint = null;

      if (this.stepMode === 'MICRO') {
        this.cpu.stepMicro();
      } else {
        this.cpu.stepInstruction();
      }
      this.syncHardwareTimer();

      if (this.cpu.isHalted()) {
        this.clock.pause();
      } else if (this.checkBreakpointHit()) {
        this.clock.pause();
      }
      this.notifyListeners();
    });

    this.loadPresetProgram(DEFAULT_ADDITION_PROGRAM);
  }

  private syncHardwareTimer(): void {
    const cpuSnap = this.cpu.getSnapshot();
    const currentCycle = cpuSnap.cycleCount;
    const delta = currentCycle - this.lastTimerSyncCycle;
    if (delta > 0) {
      const prevTimer = this.io.getSnapshot().timerCounter;
      this.io.tickCycles(delta);
      const nextTimer = this.io.getSnapshot().timerCounter;
      // Timer her 16 tick'te bir Timer IRQ (Bit 1) sinyali üretir (IE & 0x02 açıksa)
      if (nextTimer !== prevTimer && (nextTimer & 0x0f) === 0) {
        this.irq.raiseTimerIRQ();
      }
      this.lastTimerSyncCycle = currentCycle;
    }

    // Round-Robin Multitasking Scheduler: tamamlanan her komutta zaman dilimini azalt & Context Switch yap
    if (
      this.scheduler.isEnabled() &&
      !cpuSnap.halted &&
      cpuSnap.instructionCount > this.lastSchedulerInstCount
    ) {
      this.lastSchedulerInstCount = cpuSnap.instructionCount;
      const res = this.scheduler.onInstructionCompleted(this.cpu.captureContext());
      if (res.switched && res.nextContext && res.fromPid && res.toPid) {
        this.cpu.restoreContext(res.nextContext);
        this.bus.emitControlPulse(
          'CTX_SWITCH',
          currentCycle,
          `CTX_SWITCH: PID ${res.fromPid} -> PID ${res.toPid} (PC=0x${res.nextContext.PC.toString(
            16
          )
            .padStart(4, '0')
            .toUpperCase()})`,
          res.nextContext.PC,
          res.toPid
        );
      }
    }
  }

  private checkBreakpointHit(): boolean {
    if (this.breakpoints.size === 0) return false;
    const snap = this.cpu.getSnapshot();
    if (
      (snap.stage === 'FETCH' || snap.pipeline.enabled) &&
      this.breakpoints.has(snap.PC)
    ) {
      this.lastTriggeredBreakpoint = snap.PC;
      return true;
    }
    return false;
  }

  public toggleBreakpoint(address: number): boolean {
    const addr = address & 0xffff;
    let added = false;
    if (this.breakpoints.has(addr)) {
      this.breakpoints.delete(addr);
      if (this.lastTriggeredBreakpoint === addr) {
        this.lastTriggeredBreakpoint = null;
      }
    } else {
      this.breakpoints.add(addr);
      added = true;
    }
    this.notifyListeners();
    return added;
  }

  public clearBreakpoints(): void {
    this.breakpoints.clear();
    this.lastTriggeredBreakpoint = null;
    this.notifyListeners();
  }

  public loadAssembledProgram(result: AssemblyResult): void {
    if (!result.success) return;
    this.pause();
    this.lastTriggeredBreakpoint = null;
    this.customAssembledImage = {
      bytes: new Uint8Array(result.bytes),
      startAddress: result.startAddress,
      endAddress: result.endAddress,
    };
    this.bus.resetAll();
    this.scheduler.reset();
    this.ram.loadBytes(0x0000, result.bytes);
    this.cpu.reset(this.biosBootEnabled ? this.rom.startAddress : result.startAddress);
    this.lastTimerSyncCycle = 0;
    this.lastSchedulerInstCount = 0;
    this.notifyListeners();
  }

  public loadPresetProgram(program: PresetProgram): void {
    this.pause();
    this.customAssembledImage = null;
    this.lastTriggeredBreakpoint = null;
    this.activeProgram = program;
    this.bus.resetAll();
    this.scheduler.reset();

    this.ram.loadBytes(program.codeOffset, program.codeBytes);

    for (const item of program.dataInitializer) {
      this.ram.write(item.address, item.value);
    }

    this.cpu.reset(this.biosBootEnabled ? this.rom.startAddress : program.codeOffset);
    this.lastTimerSyncCycle = 0;
    this.lastSchedulerInstCount = 0;
    this.notifyListeners();
  }

  public getActiveProgram(): PresetProgram {
    return this.activeProgram;
  }

  public setStepMode(mode: StepMode): void {
    this.stepMode = mode;
    this.notifyListeners();
  }

  public getStepMode(): StepMode {
    return this.stepMode;
  }

  public setExecutionMode(mode: ExecutionMode): void {
    if (this.executionMode === mode) return;
    const wasRunning = this.isRunning();
    this.pause();
    this.executionMode = mode;
    if (wasRunning && !this.cpu.isHalted()) {
      this.play();
    } else {
      this.notifyListeners();
    }
  }

  public getExecutionMode(): ExecutionMode {
    return this.executionMode;
  }

  public setTurboHz(hz: number): void {
    this.turboHz = Math.max(100, Math.min(5000, Math.round(hz)));
    this.notifyListeners();
  }

  public isRunning(): boolean {
    return this.executionMode === 'TURBO'
      ? this.turboRunning
      : this.clock.isRunning();
  }

  public play(): void {
    if (this.cpu.isHalted()) return;

    if (this.executionMode === 'TURBO') {
      if (this.turboRunning) return;
      this.lastTriggeredBreakpoint = null;
      this.turboRunning = true;
      this.turboTimerId = setInterval(() => {
        if (this.cpu.isHalted()) {
          this.stopTurboLoop();
          this.notifyListeners();
          return;
        }
        const cyclesPerFrame = Math.max(1, Math.round(this.turboHz / 60));
        for (let i = 0; i < cyclesPerFrame; i++) {
          if (this.cpu.isHalted()) break;
          this.cpu.stepMicro();
          this.syncHardwareTimer();
          if (this.checkBreakpointHit()) {
            this.stopTurboLoop();
            break;
          }
        }
        if (this.cpu.isHalted()) {
          this.stopTurboLoop();
        }
        this.notifyListeners();
      }, 16);
      this.notifyListeners();
    } else {
      this.lastTriggeredBreakpoint = null;
      this.clock.start();
      this.notifyListeners();
    }
  }

  public pause(): void {
    this.clock.pause();
    this.stopTurboLoop();
    this.notifyListeners();
  }

  private stopTurboLoop(): void {
    this.turboRunning = false;
    if (this.turboTimerId !== null) {
      clearInterval(this.turboTimerId);
      this.turboTimerId = null;
    }
  }

  public togglePlay(): void {
    if (this.cpu.isHalted()) return;
    if (this.isRunning()) {
      this.pause();
    } else {
      this.play();
    }
  }

  public stepMicro(): void {
    this.pause();
    this.lastTriggeredBreakpoint = null;
    this.cpu.stepMicro();
    this.syncHardwareTimer();
    this.notifyListeners();
  }

  public stepInstruction(): void {
    this.pause();
    this.lastTriggeredBreakpoint = null;
    this.cpu.stepInstruction();
    this.syncHardwareTimer();
    this.notifyListeners();
  }

  public reset(): void {
    this.lastTriggeredBreakpoint = null;
    if (this.customAssembledImage) {
      this.pause();
      this.bus.resetAll();
      this.ram.loadBytes(0x0000, this.customAssembledImage.bytes);
      this.cpu.reset(
        this.biosBootEnabled
          ? this.rom.startAddress
          : this.customAssembledImage.startAddress
      );
      this.lastTimerSyncCycle = 0;
      this.notifyListeners();
    } else {
      this.loadPresetProgram(this.activeProgram);
    }
  }

  public setBiosBootEnabled(enabled: boolean): void {
    this.biosBootEnabled = enabled;
    this.notifyListeners();
  }

  public bootFromBIOS(): void {
    this.biosBootEnabled = true;
    this.reset();
  }

  public toggleCacheEnabled(): void {
    this.cache.toggleEnabled();
    this.notifyListeners();
  }

  public flushCache(): void {
    this.cache.flush();
    this.notifyListeners();
  }

  public sendUARTInput(text: string, appendNewline = true): void {
    this.uart.enqueueInput(text, appendNewline);
    this.notifyListeners();
  }

  public clearUARTTerminal(): void {
    this.uart.clearOutput();
    this.notifyListeners();
  }

  public toggleMMUEnabled(): void {
    this.mmu.toggleEnabled();
    this.notifyListeners();
  }

  public togglePrivilegeMode(): void {
    const next = this.cpu.getPrivilegeMode() === 'KERNEL' ? 'USER' : 'KERNEL';
    this.cpu.setPrivilegeMode(next);
    this.notifyListeners();
  }

  public togglePipelineEnabled(): void {
    this.cpu.setPipelineEnabled(!this.cpu.isPipelineEnabled());
    this.notifyListeners();
  }

  public formatDisk(): void {
    this.disk.formatDisk();
    this.notifyListeners();
  }

  public restoreOSImage(): void {
    this.disk.installOSImage();
    this.notifyListeners();
  }

  /**
   * 2 Eşzamanlı Görevi (TASK_A @ 0x0100 + TASK_B @ 0x0180) RAM'e yükleyip Round-Robin Scheduler'ı başlatır.
   */
  public startMultitasking(): void {
    this.pause();
    this.biosBootEnabled = false;
    this.bus.resetAll();
    this.ram.loadBytes(0x0000, MULTITASK_RAM_IMAGE);
    this.cache.flush();
    this.cpu.reset(TASK_A_ENTRY);
    const firstCtx = this.scheduler.start();
    this.cpu.restoreContext(firstCtx);
    this.lastTimerSyncCycle = 0;
    this.lastSchedulerInstCount = 0;
    this.customAssembledImage = {
      bytes: new Uint8Array(MULTITASK_RAM_IMAGE),
      startAddress: TASK_A_ENTRY,
      endAddress: MULTITASK_END_ADDRESS,
    };
    this.notifyListeners();
  }

  public stopMultitasking(): void {
    this.scheduler.stop();
    this.notifyListeners();
  }

  public saveFileToDisk(
    name: string,
    content: string,
    type?: 'TEXT' | 'ASM' | 'SYS'
  ): MiniFSOpResult {
    const res = this.disk.fs.writeFile(name, content, type);
    this.notifyListeners();
    return res;
  }

  public deleteFileFromDisk(name: string): MiniFSOpResult {
    const res = this.disk.fs.deleteFile(name);
    this.notifyListeners();
    return res;
  }

  public readFileFromDisk(name: string): string | null {
    return this.disk.fs.readFile(name);
  }

  /**
   * Diskteki bir .ASM dosyasını derleyip RAM'e (0x0000) yükler ve çalıştırmaya hazırlar.
   */
  public runFileFromDisk(name: string): { ok: boolean; message: string; result?: AssemblyResult } {
    const content = this.disk.fs.readFile(name);
    if (content === null) {
      return { ok: false, message: 'ERR: FILE NOT FOUND' };
    }
    const compiled = assemble(content);
    if (!compiled.success) {
      const err = compiled.errors[0];
      return {
        ok: false,
        message: err ? `ERR: ASM L${err.line} ${err.message}` : 'ERR: ASM COMPILE FAIL',
      };
    }
    this.biosBootEnabled = false;
    this.loadAssembledProgram(compiled);
    return {
      ok: true,
      message: `LOADED ${name.toUpperCase()} (${compiled.codeSize}B)`,
      result: compiled,
    };
  }

  /**
   * Micro-OS v1.0 SYSCALL #6 (SYS_FS_EXEC) Mini-FS Shell Komut Yorumlayıcısı:
   * DIR / LS, TYPE <dosya>, SAVE <dosya> <metin>, DEL <dosya>, RUN <dosya>
   */
  private executeMiniFSShellCommand(cmdLine: string): { output: string; jumpPC?: number } {
    const trimmed = cmdLine.trim();
    if (!trimmed) return { output: '' };

    const firstSpace = trimmed.search(/\s/);
    const verb = (firstSpace === -1 ? trimmed : trimmed.slice(0, firstSpace)).toUpperCase();
    const rest = firstSpace === -1 ? '' : trimmed.slice(firstSpace + 1).trim();

    if (verb === 'STARTX' || verb === 'GUI') {
      this.guiAutoOpenNonce++;
      // Kısa açılış bip sesi (Buzzer 0x0504-0x0505)
      this.audio.write(0x0504, 0x8a);
      this.audio.write(0x0505, 0x12);
      return { output: 'STARTING MICRO-OS GUI...\n' };
    }

    if (verb === 'PS') {
      const sched = this.scheduler.getSnapshot();
      if (!sched.enabled) {
        const pcHex = `0x${this.cpu
          .getSnapshot()
          .PC.toString(16)
          .padStart(4, '0')
          .toUpperCase()}`;
        return {
          output: `PID  NAME          STATE    PC\n0    KERNEL.SYS    RUNNING  ${pcHex}\n(TYPE 'MT' FOR MULTITASK)\n`,
        };
      }
      const lines = ['PID  NAME            STATE    PC'];
      for (const t of sched.tasks) {
        const pcHex = `0x${t.pc.toString(16).padStart(4, '0').toUpperCase()}`;
        lines.push(
          `${String(t.pid).padEnd(4, ' ')} ${t.name.padEnd(15, ' ')} ${t.state.padEnd(
            8,
            ' '
          )} ${pcHex}`
        );
      }
      lines.push(`SWITCHES: ${sched.switchCount} | SLICE: ${sched.timeSlice}`);
      return { output: `${lines.join('\n')}\n` };
    }

    if (verb === 'MT' || verb === 'MULTITASK') {
      if (rest.toUpperCase() === 'STOP') {
        this.scheduler.stop();
        return { output: 'MULTITASK STOPPED\n' };
      }
      // TASK_A (0x0100) + TASK_B (0x0180) kodlarını kullanıcı alanına yükle (0x0000-0x00FF Kernel korunur!)
      for (let addr = 0x0100; addr < MULTITASK_END_ADDRESS; addr++) {
        this.ram.write(addr, MULTITASK_RAM_IMAGE[addr]);
      }
      this.cache.flush();
      const firstCtx = this.scheduler.start();
      this.lastSchedulerInstCount = this.cpu.getSnapshot().instructionCount;
      return {
        output: 'MULTITASK ON: PID 1 (TASK_A) + PID 2 (TASK_B)\n',
        jumpPC: firstCtx.PC,
      };
    }

    if (verb === 'DIR' || verb === 'LS') {
      const files = this.disk.fs.listFiles();
      const snap = this.disk.getSnapshot();
      const lines = files.map(
        (f) =>
          `${f.name.padEnd(11, ' ')} ${String(f.size).padStart(4, ' ')}B  ${f.type}${
            f.protected ? ' [RO]' : ''
          }`
      );
      lines.push(`USED: ${snap.usedBytes}B | FREE: ${snap.freeBytes}B`);
      return { output: `${lines.join('\n')}\n` };
    }

    if (verb === 'TYPE') {
      if (!rest) return { output: 'USAGE: TYPE <FILE>\n' };
      const text = this.disk.fs.readFile(rest);
      if (text === null) return { output: 'ERR: FILE NOT FOUND\n' };
      return { output: text.endsWith('\n') ? text : `${text}\n` };
    }

    if (verb === 'SAVE') {
      const sp = rest.search(/\s/);
      if (sp === -1) return { output: 'USAGE: SAVE <FILE> <TEXT>\n' };
      const fileName = rest.slice(0, sp).trim();
      const body = rest.slice(sp + 1);
      const res = this.disk.fs.writeFile(fileName, body);
      return { output: `${res.message}\n` };
    }

    if (verb === 'DEL') {
      if (!rest) return { output: 'USAGE: DEL <FILE>\n' };
      const res = this.disk.fs.deleteFile(rest);
      return { output: `${res.message}\n` };
    }

    if (verb === 'RUN') {
      if (!rest) return { output: 'USAGE: RUN <FILE.ASM>\n' };
      let targetName = rest.trim().toUpperCase();
      let content = this.disk.fs.readFile(targetName);
      if (content === null && !targetName.includes('.')) {
        targetName = `${targetName}.ASM`;
        content = this.disk.fs.readFile(targetName);
      }
      if (content === null) return { output: 'ERR: FILE NOT FOUND\n' };
      const compiled = assemble(content);
      if (!compiled.success) {
        const line = compiled.errors[0]?.line ?? 1;
        return { output: `ERR: ASM SYNTAX L${line}\n` };
      }
      this.ram.loadBytes(0x0000, compiled.bytes);
      this.cache.flush();
      if (targetName === 'SNAKE.ASM') {
        this.monitorAutoOpenNonce++;
        this.setExecutionMode('TURBO');
        this.setTurboHz(1500);
      }
      return {
        output: `RUN ${targetName} (${compiled.codeSize}B)...\n`,
        jumpPC: compiled.startAddress,
      };
    }

    return { output: 'ERR: UNKNOWN CMD\n' };
  }

  public toggleAudioMute(): void {
    this.audio.toggleMute();
    this.notifyListeners();
  }

  public unlockAudio(): void {
    this.audio.unlockAudio();
  }

  public setClockHz(hz: number): void {
    this.clock.setHz(hz);
    this.notifyListeners();
  }

  public pushKeyInput(keyCode: number, keyLabel: string): void {
    this.io.pushKey(keyCode, keyLabel);
    this.irq.raiseKeyboardIRQ();
    this.bus.emitControlPulse(
      'IO_IRQ',
      this.cpu.getSnapshot().cycleCount,
      `KEY INPUT [0x0500] <- 0x${(keyCode & 0xff)
        .toString(16)
        .padStart(2, '0')
        .toUpperCase()} '${keyLabel}'`,
      0x0500,
      keyCode & 0xff,
      'IO'
    );
    this.notifyListeners();
  }

  public writeMemoryDirect(address: number, value: number): void {
    const addr = address & 0xffff;
    if (addr >= 0x1000 && addr <= 0x8fff) {
      this.disk.write(addr, value);
    } else if (addr >= 0x0400 && addr <= 0x04ff) {
      this.vram.write(addr, value);
    } else {
      this.ram.write(addr, value);
    }
    this.notifyListeners();
  }

  public subscribe(listener: EmulatorStateListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public onBusTransaction(cb: (tx: BusTransaction) => void): () => void {
    return this.bus.onTransaction(cb);
  }

  private notifyListeners(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((l) => l(snap));
  }

  public getSnapshot(): EmulatorSnapshot {
    const cpuSnap = this.cpu.getSnapshot();
    const inRom = cpuSnap.PC >= this.rom.startAddress && cpuSnap.PC <= this.rom.endAddress;

    const disStart = inRom
      ? this.rom.startAddress
      : this.customAssembledImage
      ? this.customAssembledImage.startAddress
      : this.activeProgram.codeOffset;
    const disEnd = inRom
      ? this.rom.getCodeEndAddress()
      : this.customAssembledImage
      ? this.customAssembledImage.endAddress
      : this.activeProgram.disassemblyEnd;

    return {
      cpu: cpuSnap,
      ram: this.ram.getSnapshot(),
      vram: this.vram.getSnapshot(),
      vramLastWrittenAddress: this.vram.getLastWrittenAddress(),
      vramWriteCount: this.vram.getWriteCount(),
      io: this.io.getSnapshot(),
      disk: this.disk.getSnapshot(),
      audio: this.audio.getSnapshot(),
      display: this.display.getSnapshot(),
      dma: this.dma.getSnapshot(),
      irq: this.irq.getSnapshot(cpuSnap.interruptsEnabled),
      cache: this.cache.getSnapshot(),
      rom: this.rom.getSnapshot(),
      uart: this.uart.getSnapshot(),
      mmu: this.mmu.getSnapshot(),
      scheduler: this.scheduler.getSnapshot(),
      biosBootEnabled: this.biosBootEnabled,
      monitorAutoOpenNonce: this.monitorAutoOpenNonce,
      guiAutoOpenNonce: this.guiAutoOpenNonce,
      recentTransactions: this.bus.getRecentTransactions(),
      clockRunning: this.isRunning(),
      clockHz: this.clock.getHz(),
      executionMode: this.executionMode,
      turboHz: this.turboHz,
      breakpoints: Array.from(this.breakpoints).sort((a, b) => a - b),
      lastTriggeredBreakpoint: this.lastTriggeredBreakpoint,
      disassembly: disassembleRange(
        (addr) => this.bus.peek(addr),
        disStart,
        Math.max(1, disEnd - disStart)
      ),
    };
  }
}

export * from './types';
export * from './SystemBus';
export * from './RAM';
export * from './VRAMDisplay';
export * from './IOController';
export * from './StorageDevice';
export * from './AudioDevice';
export * from './DisplayDevice';
export * from './DMAController';
export * from './InterruptController';
export * from './cache';
export * from './ROMDevice';
export * from './uart';
export * from './mmu';
export * from './ALU';
export * from './CPU';
export * from './Clock';
export * from './ISA';
export * from './assembler';
export * from './filesystem';
export * from './scheduler';
export * from './games/snakeGame';
export * from './os/microOS';
