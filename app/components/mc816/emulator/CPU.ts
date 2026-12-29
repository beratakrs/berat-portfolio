import { ALU } from './ALU';
import { InterruptController } from './InterruptController';
import { decodeInstructionAt, INSTRUCTION_SPECS, Opcode } from './ISA';
import { SystemBus } from './SystemBus';
import {
  CPUFlags,
  CPUSnapshot,
  MicroStage,
  PipelineSlotSnapshot,
  PrivilegeMode,
} from './types';

interface InternalPipeSlot {
  valid: boolean;
  address: number;
  opcode: number;
  operands: number[];
  length: number;
  text: string;
}

const emptyPipeSlot = (): InternalPipeSlot => ({
  valid: false,
  address: 0,
  opcode: 0,
  operands: [],
  length: 1,
  text: '—',
});

/**
 * 8-Bit Modüler CPU Çekirdeği (16-Bit Adres Yolu Destekli)
 * - R0 - R7 genel amaçlı 8-bit registerlar
 * - PC (16-bit), IR (8-bit), SP (16-bit) özel registerlar
 * - Z, C, N durum bayrakları
 * - Control Unit: FETCH -> DECODE -> EXECUTE mikro-adım durum makinesi
 */
export class CPU {
  private registers = new Uint8Array(8); // R0 - R7
  private PC = 0x0000;
  private IR = 0x00;
  private SP = 0x03ff; // Stack 0x03FF'den aşağı doğru büyür (0x0300 - 0x03FF)
  private MAR = 0x0000;
  private MDR = 0x00;

  private flags: CPUFlags = { Z: false, C: false, N: false, V: false };
  private interruptsEnabled = false;
  private privilegeMode: PrivilegeMode = 'KERNEL';
  private stage: MicroStage = 'FETCH';
  private halted = false;

  // 3-Stage Pipeline (Fetch | Decode | Execute) durumu
  private pipelineEnabled = false;
  private pipeFetch: InternalPipeSlot = emptyPipeSlot();
  private pipeDecode: InternalPipeSlot = emptyPipeSlot();
  private pipeExecute: InternalPipeSlot = emptyPipeSlot();
  private pipeFetchPC = 0x0000;
  private pipeFlushCount = 0;
  private lastFlushTime = 0;
  private flushedJustNow = false;

  private cycleCount = 0;
  private instructionCount = 0;

  // Aktif komutun mikro-adım tamponu
  private currentInstructionAddr = 0x0000;
  private operandBuffer: number[] = [];
  private currentDecodedText = 'READY';
  private microStepDescription = 'System Ready — Waiting for FETCH cycle';
  private lastModifiedRegister: number | null = null;
  private lastAccessedAddress: number | null = null;

  public readonly alu = new ALU();
  private readonly bus: SystemBus;
  private irqController: InterruptController | null = null;
  private syscallFSHandler:
    | ((cmdLine: string) => { output: string; jumpPC?: number })
    | null = null;

  constructor(bus: SystemBus, irqController?: InterruptController) {
    this.bus = bus;
    this.irqController = irqController ?? null;
  }

  public attachIRQController(irq: InterruptController): void {
    this.irqController = irq;
  }

  public attachSyscallFSHandler(
    handler: (cmdLine: string) => { output: string; jumpPC?: number }
  ): void {
    this.syscallFSHandler = handler;
  }

  /**
   * Round-Robin Scheduler Context Switch için aktif CPU bağlamını yakalar.
   */
  public captureContext(): {
    registers: number[];
    PC: number;
    SP: number;
    flags: CPUFlags;
    privilegeMode: PrivilegeMode;
  } {
    return {
      registers: Array.from(this.registers),
      PC: this.PC & 0xffff,
      SP: this.SP & 0xffff,
      flags: { ...this.flags },
      privilegeMode: this.privilegeMode,
    };
  }

  /**
   * Round-Robin Scheduler Context Switch için kayıtlı görev bağlamını CPU'ya geri yükler.
   */
  public restoreContext(ctx: {
    registers: number[];
    PC: number;
    SP: number;
    flags: CPUFlags;
    privilegeMode: PrivilegeMode;
  }): void {
    for (let i = 0; i < 8; i++) {
      this.registers[i] = (ctx.registers[i] ?? 0) & 0xff;
    }
    this.PC = ctx.PC & 0xffff;
    this.SP = ctx.SP & 0xffff;
    this.flags = { ...ctx.flags };
    this.privilegeMode = ctx.privilegeMode;
    this.halted = false;
    this.stage = 'FETCH';
    this.operandBuffer = [];
    this.currentInstructionAddr = this.PC;
    this.MAR = this.PC;
    // Pipeline aktifse yeni görev için temizle
    this.pipeFetch = emptyPipeSlot();
    this.pipeDecode = emptyPipeSlot();
    this.pipeExecute = emptyPipeSlot();
    this.pipeFetchPC = this.PC;
    this.currentDecodedText = decodeInstructionAt(
      (a) => this.bus.peek(a),
      this.PC
    ).formatted;
  }

  public reset(startAddress = 0x0000): void {
    this.registers.fill(0);
    this.PC = startAddress & 0xffff;
    this.IR = 0x00;
    this.SP = 0x03ff;
    this.MAR = this.PC;
    this.MDR = 0x00;
    this.flags = { Z: false, C: false, N: false, V: false };
    this.interruptsEnabled = false;
    this.privilegeMode = 'KERNEL';
    this.stage = 'FETCH';
    this.halted = false;
    this.cycleCount = 0;
    this.instructionCount = 0;
    this.currentInstructionAddr = this.PC;
    this.operandBuffer = [];
    this.pipeFetch = emptyPipeSlot();
    this.pipeDecode = emptyPipeSlot();
    this.pipeExecute = emptyPipeSlot();
    this.pipeFetchPC = this.PC;
    this.pipeFlushCount = 0;
    this.lastFlushTime = 0;
    this.flushedJustNow = false;
    this.currentDecodedText = decodeInstructionAt(
      (a) => this.bus.peek(a),
      this.PC
    ).formatted;
    this.microStepDescription = 'CPU Reset — PC = 0x0000, Ready to FETCH';
    this.lastModifiedRegister = null;
    this.lastAccessedAddress = null;
    this.alu.reset();
  }

  public isHalted(): boolean {
    return this.halted;
  }

  public getStage(): MicroStage {
    return this.stage;
  }

  public getPrivilegeMode(): PrivilegeMode {
    return this.privilegeMode;
  }

  public setPrivilegeMode(mode: PrivilegeMode): void {
    this.privilegeMode = mode;
  }

  public isPipelineEnabled(): boolean {
    return this.pipelineEnabled;
  }

  public setPipelineEnabled(enabled: boolean): void {
    if (this.pipelineEnabled === enabled) return;
    this.pipelineEnabled = enabled;
    // Mod geçişinde yarım kalmış aşama varsa temiz hizala
    this.pipeFetch = emptyPipeSlot();
    this.pipeDecode = emptyPipeSlot();
    this.pipeExecute = emptyPipeSlot();
    this.pipeFetchPC = this.PC;
    this.flushedJustNow = false;
    if (!this.halted) {
      this.stage = 'FETCH';
    }
  }

  public haltOnMemoryFault(faultAddress: number): void {
    this.halted = true;
    this.stage = 'HALTED';
    this.pipeFetch = emptyPipeSlot();
    this.pipeDecode = emptyPipeSlot();
    this.microStepDescription = `SEGFAULT: Unauthorized USER write @ 0x${faultAddress
      .toString(16)
      .padStart(4, '0')
      .toUpperCase()} — CPU Halted`;
  }

  /**
   * Tek bir mikro-adımı (FETCH -> DECODE -> EXECUTE) çalıştırır.
   * Veri yollarında her mikro-adıma özgü gerçek sinyaller üretir.
   */
  public stepMicro(): MicroStage {
    if (this.halted) {
      this.stage = 'HALTED';
      return this.stage;
    }

    if (this.pipelineEnabled) {
      return this.stepPipelineCycle();
    }

    this.flushedJustNow = false;
    this.cycleCount++;
    this.lastModifiedRegister = null;

    switch (this.stage) {
      case 'IDLE':
      case 'FETCH': {
        this.alu.setIdle();

        // Donanım Kesmesi (IRQ) Kontrolü: interruptsEnabled && (IF & IE !== 0)
        if (this.interruptsEnabled && this.irqController?.hasPendingIRQ()) {
          this.dispatchPendingIRQ(this.PC);
        }

        this.currentInstructionAddr = this.PC;
        this.MAR = this.PC;
        const opcode = this.bus.read(
          this.PC,
          this.cycleCount,
          'FETCH_OP',
          `FETCH Opcode @ 0x${this.PC.toString(16).padStart(4, '0').toUpperCase()}`
        );
        this.IR = opcode;
        this.MDR = opcode;
        this.lastAccessedAddress = this.PC;
        this.PC = (this.PC + 1) & 0xffff;
        this.operandBuffer = [];

        const preview = decodeInstructionAt(
          (a) => this.bus.peek(a),
          this.currentInstructionAddr
        );
        this.currentDecodedText = preview.formatted;
        this.microStepDescription = `FETCH: IR <- [0x${this.currentInstructionAddr
          .toString(16)
          .padStart(4, '0')
          .toUpperCase()}] (0x${opcode.toString(16).padStart(2, '0').toUpperCase()})`;

        this.stage = 'DECODE';
        return 'FETCH';
      }

      case 'DECODE': {
        this.alu.setIdle();
        const spec = INSTRUCTION_SPECS[this.IR];
        const extraBytes = spec ? spec.length - 1 : 0;

        for (let i = 0; i < extraBytes; i++) {
          this.MAR = this.PC;
          const arg = this.bus.read(
            this.PC,
            this.cycleCount,
            'FETCH_ARG',
            `DECODE Operand #${i + 1} @ 0x${this.PC.toString(16).padStart(4, '0').toUpperCase()}`
          );
          this.MDR = arg;
          this.lastAccessedAddress = this.PC;
          this.operandBuffer.push(arg);
          this.PC = (this.PC + 1) & 0xffff;
        }

        if (extraBytes === 0) {
          this.bus.emitControlPulse(
            'FETCH_ARG',
            this.cycleCount,
            `DECODE Instruction: ${this.currentDecodedText}`,
            this.currentInstructionAddr,
            this.IR
          );
        }

        this.microStepDescription = `DECODE: ${this.currentDecodedText}`;
        this.stage = 'EXECUTE';
        return 'DECODE';
      }

      case 'EXECUTE': {
        this.executeCurrentInstruction();
        this.instructionCount++;
        if (!this.halted) {
          this.stage = 'FETCH';
        }
        return 'EXECUTE';
      }

      case 'HALTED':
        return 'HALTED';
    }
  }

  /**
   * Tam bir makine komutunu (Fetch + Decode + Execute tamamlanana dek) tek seferde çalıştırır.
   */
  public stepInstruction(): void {
    if (this.halted) return;

    if (this.pipelineEnabled) {
      this.stepPipelineCycle();
      return;
    }

    // Eğer yarım kalmış bir mikro-adım varsa tamamla, yoksa tam FETCH->DECODE->EXECUTE yap
    let guard = 0;
    do {
      const executedStage = this.stepMicro();
      guard++;
      if (executedStage === 'EXECUTE' || executedStage === 'HALTED') {
        break;
      }
    } while (guard < 6);
  }

  private dispatchPendingIRQ(returnPC: number): void {
    if (!this.irqController) return;
    const { vector, source } = this.irqController.acknowledgeIRQ();
    const prevWasUser = this.privilegeMode === 'USER';
    // Kesme anında otomatik KERNEL moduna geç ki Stack yazmaları MMU'ya takılmasın!
    this.privilegeMode = 'KERNEL';

    const retHi = (returnPC >> 8) & 0xff;
    const retLo = returnPC & 0xff;
    const flagsByte =
      (this.flags.Z ? 1 : 0) |
      (this.flags.C ? 2 : 0) |
      (this.flags.N ? 4 : 0) |
      (prevWasUser ? 8 : 0) |
      (this.flags.V ? 16 : 0);

    this.bus.write(this.SP, retHi, this.cycleCount, `IRQ PUSH PC_HI`);
    this.SP = this.SP <= 0x0300 ? 0x03ff : (this.SP - 1) & 0xffff;
    this.bus.write(this.SP, retLo, this.cycleCount, `IRQ PUSH PC_LO`);
    this.SP = this.SP <= 0x0300 ? 0x03ff : (this.SP - 1) & 0xffff;
    this.bus.write(this.SP, flagsByte, this.cycleCount, `IRQ PUSH FLAGS`);
    this.SP = this.SP <= 0x0300 ? 0x03ff : (this.SP - 1) & 0xffff;

    this.interruptsEnabled = false;
    this.PC = vector & 0x00ff;
    this.bus.emitControlPulse(
      'IRQ_ACK',
      this.cycleCount,
      `IRQ_ACK (${source}) -> ISR 0x${this.PC.toString(16).padStart(4, '0').toUpperCase()}`,
      this.PC,
      flagsByte,
      'IO'
    );
  }

  /**
   * 3 Aşamalı Boru Hattı (3-Stage Pipeline: FETCH | DECODE | EXECUTE) Çevrimi.
   * İşlemci 1 komutu Execute ederken aynı anda bir sonrakini Decode ve bir sonrakini Fetch eder.
   * Dallanma (Branch Taken) durumunda hattaki eski komutlar temizlenir (Pipeline Flush).
   */
  private stepPipelineCycle(): MicroStage {
    this.cycleCount++;
    this.lastModifiedRegister = null;
    this.flushedJustNow = false;
    this.alu.setIdle();

    // 0. Bekleyen Donanım Kesmesi varsa hattı boşaltıp ISR'ye yönlendir
    if (this.interruptsEnabled && this.irqController?.hasPendingIRQ()) {
      const resumeAddr = this.pipeDecode.valid
        ? this.pipeDecode.address
        : this.pipeFetch.valid
        ? this.pipeFetch.address
        : this.pipeFetchPC;
      this.pipeFetch = emptyPipeSlot();
      this.pipeDecode = emptyPipeSlot();
      this.pipeExecute = emptyPipeSlot();
      this.dispatchPendingIRQ(resumeAddr);
      this.pipeFetchPC = this.PC;
    }

    let branchFlushed = false;

    // 1. EXECUTE AŞAMASI (Önceki çevrimin Decode kutusundaki komutu yürüt)
    if (this.pipeDecode.valid) {
      const execSlot = this.pipeDecode;
      this.pipeExecute = { ...execSlot };
      this.currentInstructionAddr = execSlot.address;
      this.IR = execSlot.opcode;
      this.operandBuffer = [...execSlot.operands];
      this.currentDecodedText = execSlot.text;

      const fallthroughPC = (execSlot.address + execSlot.length) & 0xffff;
      this.PC = fallthroughPC;

      this.executeCurrentInstruction();
      this.instructionCount++;

      if (this.halted) {
        this.pipeFetch = emptyPipeSlot();
        this.pipeDecode = emptyPipeSlot();
        this.stage = 'HALTED';
        return 'HALTED';
      }

      // Dallanma Tehlikesi (Control Hazard): PC ardışık adresten saptıysa -> PIPELINE FLUSH!
      if (this.PC !== fallthroughPC) {
        branchFlushed = true;
        const hadInFlight = this.pipeFetch.valid;
        this.pipeFetch = emptyPipeSlot();
        this.pipeDecode = emptyPipeSlot();
        this.pipeFetchPC = this.PC;

        if (hadInFlight) {
          this.pipeFlushCount++;
          this.lastFlushTime = Date.now();
          this.flushedJustNow = true;
          this.bus.emitControlPulse(
            'PIPE_FLUSH',
            this.cycleCount,
            `PIPELINE FLUSH! Branch -> 0x${this.PC.toString(16).padStart(4, '0').toUpperCase()}`,
            this.PC,
            0
          );
          this.microStepDescription = `PIPELINE FLUSH! Branch taken -> 0x${this.PC
            .toString(16)
            .padStart(4, '0')
            .toUpperCase()}`;
        }
      }
    } else {
      this.pipeExecute = emptyPipeSlot();
    }

    // 2. DECODE AŞAMASI (Flush olmadıysa önceki Fetch komutunun operandlarını çöz)
    let nextDecode: InternalPipeSlot = emptyPipeSlot();
    if (!branchFlushed && this.pipeFetch.valid) {
      const fSlot = this.pipeFetch;
      const spec = INSTRUCTION_SPECS[fSlot.opcode];
      const extraBytes = spec ? spec.length - 1 : 0;
      const ops: number[] = [];
      for (let i = 0; i < extraBytes; i++) {
        const argAddr = (fSlot.address + 1 + i) & 0xffff;
        const arg = this.bus.read(
          argAddr,
          this.cycleCount,
          'FETCH_ARG',
          `PIPE DECODE Arg @ 0x${argAddr.toString(16).padStart(4, '0').toUpperCase()}`
        );
        ops.push(arg);
      }
      nextDecode = {
        ...fSlot,
        operands: ops,
      };
    }

    // 3. FETCH AŞAMASI (Hattın girişine sıradaki komutu çek)
    let nextFetch: InternalPipeSlot = emptyPipeSlot();
    if (!this.halted) {
      const fAddr = this.pipeFetchPC & 0xffff;
      const opcode = this.bus.read(
        fAddr,
        this.cycleCount,
        'FETCH_OP',
        `PIPE FETCH @ 0x${fAddr.toString(16).padStart(4, '0').toUpperCase()}`
      );
      const preview = decodeInstructionAt((a) => this.bus.peek(a), fAddr);
      // HALT çekildiyse arkasından çöp bayt çekmeye devam etmesin, HALT execute olana dek beklesin
      nextFetch = {
        valid: true,
        address: fAddr,
        opcode,
        operands: [],
        length: preview.length,
        text: preview.formatted,
      };
      if (opcode !== Opcode.HALT) {
        this.pipeFetchPC = (fAddr + preview.length) & 0xffff;
      }
    }

    this.pipeDecode = nextDecode;
    this.pipeFetch = nextFetch;

    // Mimari PC: sıradaki yürütülecek en eski komutu göstersin (Takipçi & Breakpoint uyumu için)
    if (!branchFlushed) {
      this.PC = this.pipeDecode.valid
        ? this.pipeDecode.address
        : this.pipeFetch.valid
        ? this.pipeFetch.address
        : this.pipeFetchPC;
    }

    if (!this.flushedJustNow && !this.pipeExecute.valid) {
      this.currentDecodedText = this.pipeDecode.valid
        ? this.pipeDecode.text
        : this.pipeFetch.text;
      this.microStepDescription = `PIPELINE FILL: [F:${
        this.pipeFetch.valid ? '0x' + this.pipeFetch.address.toString(16).toUpperCase() : '—'
      }] [D:${
        this.pipeDecode.valid ? '0x' + this.pipeDecode.address.toString(16).toUpperCase() : '—'
      }]`;
    }

    this.stage = this.pipeExecute.valid
      ? 'EXECUTE'
      : this.pipeDecode.valid
      ? 'DECODE'
      : 'FETCH';
    return this.stage;
  }

  private setReg(idx: number, val: number): void {
    const r = idx & 0x07;
    const byteVal = val & 0xff;
    this.registers[r] = byteVal;
    this.lastModifiedRegister = r;
  }

  private updateZeroNegFlags(val: number): void {
    const b = val & 0xff;
    this.flags.Z = b === 0;
    this.flags.N = (b & 0x80) !== 0;
  }

  private executeCurrentInstruction(): void {
    const op = this.IR;
    const args = this.operandBuffer;

    switch (op) {
      case Opcode.NOP: {
        this.microStepDescription = 'EXECUTE: NOP (No Operation)';
        break;
      }

      case Opcode.LDI: {
        const rd = args[0] & 0x07;
        const imm = args[1] & 0xff;
        this.setReg(rd, imm);
        this.updateZeroNegFlags(imm);
        this.bus.emitControlPulse(
          'ALU_EXEC',
          this.cycleCount,
          `EXEC: R${rd} <- 0x${imm.toString(16).padStart(2, '0').toUpperCase()}`,
          this.currentInstructionAddr,
          imm
        );
        this.microStepDescription = `EXECUTE: R${rd} <- 0x${imm
          .toString(16)
          .padStart(2, '0')
          .toUpperCase()} (${imm})`;
        break;
      }

      case Opcode.LOAD: {
        const rd = args[0] & 0x07;
        const addr = args[1] & 0x00ff;
        this.MAR = addr;
        const val = this.bus.read(
          addr,
          this.cycleCount,
          'MEM_READ',
          `LOAD R${rd} <- [0x${addr.toString(16).padStart(4, '0').toUpperCase()}]`
        );
        this.MDR = val;
        this.lastAccessedAddress = addr;
        this.setReg(rd, val);
        this.updateZeroNegFlags(val);
        this.microStepDescription = `EXECUTE: R${rd} <- [0x${addr
          .toString(16)
          .padStart(2, '0')
          .toUpperCase()}] = 0x${val.toString(16).padStart(2, '0').toUpperCase()} (${val})`;
        break;
      }

      case Opcode.STORE: {
        const rs = args[0] & 0x07;
        const addr = args[1] & 0x00ff;
        const val = this.registers[rs];
        this.MAR = addr;
        this.MDR = val;
        this.lastAccessedAddress = addr;
        this.bus.write(
          addr,
          val,
          this.cycleCount,
          `STORE [0x${addr.toString(16).padStart(4, '0').toUpperCase()}] <- R${rs} (0x${val
            .toString(16)
            .padStart(2, '0')
            .toUpperCase()})`
        );
        this.microStepDescription = `EXECUTE: [0x${addr
          .toString(16)
          .padStart(2, '0')
          .toUpperCase()}] <- R${rs} (0x${val.toString(16).padStart(2, '0').toUpperCase()})`;
        break;
      }

      case Opcode.LOAD16: {
        const rd = args[0] & 0x07;
        const addr = ((args[2] << 8) | args[1]) & 0xffff;
        this.MAR = addr;
        const val = this.bus.read(addr, this.cycleCount, 'MEM_READ');
        this.MDR = val;
        this.lastAccessedAddress = addr;
        this.setReg(rd, val);
        this.updateZeroNegFlags(val);
        this.microStepDescription = `EXECUTE: R${rd} <- [0x${addr
          .toString(16)
          .padStart(4, '0')
          .toUpperCase()}]`;
        break;
      }

      case Opcode.STORE16: {
        const rs = args[0] & 0x07;
        const addr = ((args[2] << 8) | args[1]) & 0xffff;
        const val = this.registers[rs];
        this.MAR = addr;
        this.MDR = val;
        this.lastAccessedAddress = addr;
        this.bus.write(addr, val, this.cycleCount);
        this.microStepDescription = `EXECUTE: [0x${addr
          .toString(16)
          .padStart(4, '0')
          .toUpperCase()}] <- R${rs}`;
        break;
      }

      case Opcode.STOREX: {
        const pageHi = args[0] & 0xff;
        const rs = (args[1] >> 4) & 0x07;
        const rIdx = args[1] & 0x07;
        const addr = ((pageHi << 8) | (this.registers[rIdx] & 0xff)) & 0xffff;
        const val = this.registers[rs];
        this.MAR = addr;
        this.MDR = val;
        this.lastAccessedAddress = addr;
        this.bus.write(
          addr,
          val,
          this.cycleCount,
          `STOREX [0x${addr.toString(16).padStart(4, '0').toUpperCase()}] <- R${rs} (0x${val
            .toString(16)
            .padStart(2, '0')
            .toUpperCase()})`
        );
        this.microStepDescription = `EXECUTE: [0x${addr
          .toString(16)
          .padStart(4, '0')
          .toUpperCase()}] <- R${rs} (0x${val.toString(16).padStart(2, '0').toUpperCase()})`;
        break;
      }

      case Opcode.LOADX: {
        const pageHi = args[0] & 0xff;
        const rd = (args[1] >> 4) & 0x07;
        const rIdx = args[1] & 0x07;
        const addr = ((pageHi << 8) | (this.registers[rIdx] & 0xff)) & 0xffff;
        this.MAR = addr;
        const val = this.bus.read(addr, this.cycleCount, 'MEM_READ');
        this.MDR = val;
        this.lastAccessedAddress = addr;
        this.setReg(rd, val);
        this.updateZeroNegFlags(val);
        this.microStepDescription = `EXECUTE: R${rd} <- [0x${addr
          .toString(16)
          .padStart(4, '0')
          .toUpperCase()}] = 0x${val.toString(16).padStart(2, '0').toUpperCase()}`;
        break;
      }

      case Opcode.LOADI: {
        const rd = args[0] & 0x07;
        const ptrSpec = args[1];
        const addr =
          (ptrSpec & 0x80) !== 0
            ? ((this.registers[(ptrSpec >> 4) & 0x07] << 8) |
                this.registers[ptrSpec & 0x07]) &
              0xffff
            : this.registers[ptrSpec & 0x07] & 0x00ff;
        this.MAR = addr;
        const val = this.bus.read(
          addr,
          this.cycleCount,
          'MEM_READ',
          `LOADI R${rd} <- [0x${addr.toString(16).padStart(4, '0').toUpperCase()}]`
        );
        this.MDR = val;
        this.lastAccessedAddress = addr;
        this.setReg(rd, val);
        this.updateZeroNegFlags(val);
        this.microStepDescription = `EXECUTE LOADI: R${rd} <- [0x${addr
          .toString(16)
          .padStart(4, '0')
          .toUpperCase()}] = 0x${val.toString(16).padStart(2, '0').toUpperCase()}`;
        break;
      }

      case Opcode.STOREI: {
        const rs = args[0] & 0x07;
        const ptrSpec = args[1];
        const addr =
          (ptrSpec & 0x80) !== 0
            ? ((this.registers[(ptrSpec >> 4) & 0x07] << 8) |
                this.registers[ptrSpec & 0x07]) &
              0xffff
            : this.registers[ptrSpec & 0x07] & 0x00ff;
        const val = this.registers[rs];
        this.MAR = addr;
        this.MDR = val;
        this.lastAccessedAddress = addr;
        this.bus.write(
          addr,
          val,
          this.cycleCount,
          `STOREI [0x${addr.toString(16).padStart(4, '0').toUpperCase()}] <- R${rs} (0x${val
            .toString(16)
            .padStart(2, '0')
            .toUpperCase()})`
        );
        this.microStepDescription = `EXECUTE STOREI: [0x${addr
          .toString(16)
          .padStart(4, '0')
          .toUpperCase()}] <- R${rs}`;
        break;
      }

      case Opcode.MOV: {
        const rd = args[0] & 0x07;
        const rs = args[1] & 0x07;
        const val = this.registers[rs];
        this.setReg(rd, val);
        this.updateZeroNegFlags(val);
        this.bus.emitControlPulse(
          'ALU_EXEC',
          this.cycleCount,
          `MOV R${rd} <- R${rs}`,
          this.currentInstructionAddr,
          val
        );
        this.microStepDescription = `EXECUTE: R${rd} <- R${rs} (0x${val
          .toString(16)
          .padStart(2, '0')
          .toUpperCase()})`;
        break;
      }

      case Opcode.ADD:
      case Opcode.SUB:
      case Opcode.AND:
      case Opcode.OR:
      case Opcode.XOR: {
        const rd = args[0] & 0x07;
        const ra = (args[1] >> 4) & 0x07;
        const rb = args[1] & 0x07;
        const opMap = {
          [Opcode.ADD]: 'ADD',
          [Opcode.SUB]: 'SUB',
          [Opcode.AND]: 'AND',
          [Opcode.OR]: 'OR',
          [Opcode.XOR]: 'XOR',
        } as const;
        const aluOp = opMap[op];
        const out = this.alu.execute(
          aluOp,
          this.registers[ra],
          this.registers[rb]
        );
        this.flags = { ...out.flags };
        if (out.writeBack) {
          this.setReg(rd, out.result);
        }
        this.bus.emitControlPulse(
          'ALU_EXEC',
          this.cycleCount,
          `ALU ${aluOp}: R${rd} = 0x${out.result.toString(16).padStart(2, '0').toUpperCase()}`,
          this.currentInstructionAddr,
          out.result
        );
        this.microStepDescription = `EXECUTE ALU ${aluOp}: R${rd} = ${this.registers[ra]} op ${this.registers[rb]} -> 0x${out.result
          .toString(16)
          .padStart(2, '0')
          .toUpperCase()} (${out.result})`;
        break;
      }

      case Opcode.CMP: {
        const ra = args[0] & 0x07;
        const rb = args[1] & 0x07;
        const out = this.alu.execute('CMP', this.registers[ra], this.registers[rb]);
        this.flags = { ...out.flags };
        this.bus.emitControlPulse(
          'ALU_EXEC',
          this.cycleCount,
          `ALU CMP R${ra}, R${rb} -> Z=${out.flags.Z ? 1 : 0}`,
          this.currentInstructionAddr,
          out.result
        );
        this.microStepDescription = `EXECUTE CMP: R${ra} vs R${rb} (Z=${
          this.flags.Z ? 1 : 0
        }, C=${this.flags.C ? 1 : 0}, N=${this.flags.N ? 1 : 0})`;
        break;
      }

      case Opcode.ADDI:
      case Opcode.SUBI: {
        const rd = args[0] & 0x07;
        const imm = args[1] & 0xff;
        const aluOp = op === Opcode.ADDI ? 'ADD' : 'SUB';
        const out = this.alu.execute(aluOp, this.registers[rd], imm);
        this.flags = { ...out.flags };
        this.setReg(rd, out.result);
        this.bus.emitControlPulse(
          'ALU_EXEC',
          this.cycleCount,
          `ALU ${aluOp}I R${rd} -> 0x${out.result.toString(16).padStart(2, '0').toUpperCase()}`,
          this.currentInstructionAddr,
          out.result
        );
        this.microStepDescription = `EXECUTE ${aluOp}I: R${rd} <- 0x${out.result
          .toString(16)
          .padStart(2, '0')
          .toUpperCase()}`;
        break;
      }

      case Opcode.CMPI: {
        const ra = args[0] & 0x07;
        const imm = args[1] & 0xff;
        const out = this.alu.execute('CMP', this.registers[ra], imm);
        this.flags = { ...out.flags };
        this.bus.emitControlPulse(
          'ALU_EXEC',
          this.cycleCount,
          `ALU CMPI R${ra}, 0x${imm.toString(16).padStart(2, '0').toUpperCase()} -> Z=${out.flags.Z ? 1 : 0}`,
          this.currentInstructionAddr,
          out.result
        );
        this.microStepDescription = `EXECUTE CMPI: R${ra} vs 0x${imm
          .toString(16)
          .padStart(2, '0')
          .toUpperCase()} (Z=${this.flags.Z ? 1 : 0})`;
        break;
      }

      case Opcode.SHL:
      case Opcode.SHR: {
        const rd = args[0] & 0x07;
        const arg = args[1];
        const shiftAmt =
          (arg & 0x80) !== 0 ? this.registers[arg & 0x07] & 0x07 : arg & 0x07;
        const aluOp = op === Opcode.SHL ? 'SHL' : 'SHR';
        const out = this.alu.execute(aluOp, this.registers[rd], shiftAmt);
        this.flags = { ...out.flags };
        this.setReg(rd, out.result);
        this.bus.emitControlPulse(
          'ALU_EXEC',
          this.cycleCount,
          `ALU ${aluOp} R${rd}, ${shiftAmt} -> 0x${out.result
            .toString(16)
            .padStart(2, '0')
            .toUpperCase()}`,
          this.currentInstructionAddr,
          out.result
        );
        this.microStepDescription = `EXECUTE ${aluOp}: R${rd} <- 0x${out.result
          .toString(16)
          .padStart(2, '0')
          .toUpperCase()} (C=${this.flags.C ? 1 : 0})`;
        break;
      }

      case Opcode.NOT: {
        const rd = args[0] & 0x07;
        const out = this.alu.execute('NOT', this.registers[rd], 0);
        this.flags = { ...out.flags };
        this.setReg(rd, out.result);
        this.bus.emitControlPulse('ALU_EXEC', this.cycleCount, `ALU NOT R${rd}`);
        this.microStepDescription = `EXECUTE NOT: R${rd} <- 0x${out.result
          .toString(16)
          .padStart(2, '0')
          .toUpperCase()}`;
        break;
      }

      case Opcode.INC:
      case Opcode.DEC: {
        const rd = args[0] & 0x07;
        const aluOp = op === Opcode.INC ? 'INC' : 'DEC';
        const prevC = this.flags.C;
        const out = this.alu.execute(aluOp, this.registers[rd], 1);
        // INC / DEC Zero, Negative ve Overflow (V) bayraklarını günceller, Carry bayrağını korur
        this.flags = { Z: out.flags.Z, N: out.flags.N, C: prevC, V: out.flags.V };
        this.setReg(rd, out.result);
        this.bus.emitControlPulse(
          'ALU_EXEC',
          this.cycleCount,
          `ALU ${aluOp} R${rd} -> 0x${out.result.toString(16).padStart(2, '0').toUpperCase()}`,
          this.currentInstructionAddr,
          out.result
        );
        this.microStepDescription = `EXECUTE ${aluOp}: R${rd} <- 0x${out.result
          .toString(16)
          .padStart(2, '0')
          .toUpperCase()} (Z=${this.flags.Z ? 1 : 0}, N=${this.flags.N ? 1 : 0})`;
        break;
      }

      case Opcode.JMP: {
        const target = args[0] & 0x00ff;
        this.PC = target;
        this.microStepDescription = `EXECUTE JMP -> PC = 0x${target
          .toString(16)
          .padStart(4, '0')
          .toUpperCase()}`;
        break;
      }

      case Opcode.JZ: {
        const target = args[0] & 0x00ff;
        if (this.flags.Z) {
          this.PC = target;
          this.microStepDescription = `EXECUTE JZ (Taken) -> PC = 0x${target
            .toString(16)
            .padStart(2, '0')
            .toUpperCase()}`;
        } else {
          this.microStepDescription = 'EXECUTE JZ (Not Taken, Z=0)';
        }
        break;
      }

      case Opcode.JNZ: {
        const target = args[0] & 0x00ff;
        if (!this.flags.Z) {
          this.PC = target;
          this.microStepDescription = `EXECUTE JNZ (Taken) -> PC = 0x${target
            .toString(16)
            .padStart(2, '0')
            .toUpperCase()}`;
        } else {
          this.microStepDescription = 'EXECUTE JNZ (Not Taken, Z=1)';
        }
        break;
      }

      case Opcode.JC: {
        const target = args[0] & 0x00ff;
        if (this.flags.C) {
          this.PC = target;
          this.microStepDescription = `EXECUTE JC (Taken) -> PC = 0x${target
            .toString(16)
            .padStart(2, '0')
            .toUpperCase()}`;
        } else {
          this.microStepDescription = 'EXECUTE JC (Not Taken, C=0)';
        }
        break;
      }

      case Opcode.JN: {
        const target = args[0] & 0x00ff;
        if (this.flags.N) {
          this.PC = target;
          this.microStepDescription = `EXECUTE JN (Taken) -> PC = 0x${target
            .toString(16)
            .padStart(2, '0')
            .toUpperCase()}`;
        } else {
          this.microStepDescription = 'EXECUTE JN (Not Taken, N=0)';
        }
        break;
      }

      case Opcode.JMP16:
      case Opcode.JZ16:
      case Opcode.JNZ16:
      case Opcode.JC16:
      case Opcode.JN16: {
        const target = ((args[1] << 8) | args[0]) & 0xffff;
        const take =
          op === Opcode.JMP16 ||
          (op === Opcode.JZ16 && this.flags.Z) ||
          (op === Opcode.JNZ16 && !this.flags.Z) ||
          (op === Opcode.JC16 && this.flags.C) ||
          (op === Opcode.JN16 && this.flags.N);
        if (take) {
          this.PC = target;
          this.microStepDescription = `EXECUTE BRANCH -> PC = 0x${target
            .toString(16)
            .padStart(4, '0')
            .toUpperCase()}`;
        } else {
          this.microStepDescription = 'EXECUTE BRANCH (Not Taken)';
        }
        break;
      }

      case Opcode.PUSH: {
        const rs = args[0] & 0x07;
        const val = this.registers[rs];
        this.MAR = this.SP;
        this.MDR = val;
        this.bus.write(
          this.SP,
          val,
          this.cycleCount,
          `PUSH R${rs} -> [SP: 0x${this.SP.toString(16).padStart(4, '0').toUpperCase()}]`
        );
        this.lastAccessedAddress = this.SP;
        this.SP = this.SP <= 0x0300 ? 0x03ff : (this.SP - 1) & 0xffff;
        this.microStepDescription = `EXECUTE PUSH R${rs} (SP -> 0x${this.SP
          .toString(16)
          .padStart(4, '0')
          .toUpperCase()})`;
        break;
      }

      case Opcode.POP: {
        const rd = args[0] & 0x07;
        this.SP = this.SP >= 0x03ff ? 0x0300 : (this.SP + 1) & 0xffff;
        this.MAR = this.SP;
        const val = this.bus.read(
          this.SP,
          this.cycleCount,
          'MEM_READ',
          `POP R${rd} <- [SP: 0x${this.SP.toString(16).padStart(4, '0').toUpperCase()}]`
        );
        this.MDR = val;
        this.lastAccessedAddress = this.SP;
        this.setReg(rd, val);
        this.updateZeroNegFlags(val);
        this.microStepDescription = `EXECUTE POP R${rd} = 0x${val
          .toString(16)
          .padStart(2, '0')
          .toUpperCase()}`;
        break;
      }

      case Opcode.CALL: {
        const target = ((args[1] << 8) | args[0]) & 0xffff;
        const retHi = (this.PC >> 8) & 0xff;
        const retLo = this.PC & 0xff;
        // 16-bit dönüş adresini Stack'e kaydet (High byte, ardından Low byte)
        this.bus.write(
          this.SP,
          retHi,
          this.cycleCount,
          `CALL PUSH RetHi -> [0x${this.SP.toString(16).padStart(4, '0').toUpperCase()}]`
        );
        this.SP = this.SP <= 0x0300 ? 0x03ff : (this.SP - 1) & 0xffff;
        this.bus.write(
          this.SP,
          retLo,
          this.cycleCount,
          `CALL PUSH RetLo -> [0x${this.SP.toString(16).padStart(4, '0').toUpperCase()}]`
        );
        this.lastAccessedAddress = this.SP;
        this.MAR = this.SP;
        this.SP = this.SP <= 0x0300 ? 0x03ff : (this.SP - 1) & 0xffff;
        this.PC = target;
        this.microStepDescription = `EXECUTE CALL -> 0x${target
          .toString(16)
          .padStart(4, '0')
          .toUpperCase()} (SP=0x${this.SP.toString(16).padStart(4, '0').toUpperCase()})`;
        break;
      }

      case Opcode.RET: {
        this.SP = this.SP >= 0x03ff ? 0x0300 : (this.SP + 1) & 0xffff;
        const retLo = this.bus.read(
          this.SP,
          this.cycleCount,
          'MEM_READ',
          `RET POP RetLo <- [0x${this.SP.toString(16).padStart(4, '0').toUpperCase()}]`
        );
        this.SP = this.SP >= 0x03ff ? 0x0300 : (this.SP + 1) & 0xffff;
        const retHi = this.bus.read(
          this.SP,
          this.cycleCount,
          'MEM_READ',
          `RET POP RetHi <- [0x${this.SP.toString(16).padStart(4, '0').toUpperCase()}]`
        );
        this.lastAccessedAddress = this.SP;
        this.MAR = this.SP;
        this.PC = ((retHi << 8) | retLo) & 0xffff;
        this.microStepDescription = `EXECUTE RET -> PC = 0x${this.PC
          .toString(16)
          .padStart(4, '0')
          .toUpperCase()}`;
        break;
      }

      case Opcode.CLI: {
        this.interruptsEnabled = false;
        this.microStepDescription = 'EXECUTE CLI: Hardware Interrupts DISABLED';
        break;
      }

      case Opcode.STI: {
        this.interruptsEnabled = true;
        this.microStepDescription = 'EXECUTE STI: Hardware Interrupts ENABLED';
        break;
      }

      case Opcode.IRET: {
        this.SP = this.SP >= 0x03ff ? 0x0300 : (this.SP + 1) & 0xffff;
        const flagsByte = this.bus.read(
          this.SP,
          this.cycleCount,
          'MEM_READ',
          `IRET POP FLAGS <- [0x${this.SP.toString(16).padStart(4, '0').toUpperCase()}]`
        );
        this.SP = this.SP >= 0x03ff ? 0x0300 : (this.SP + 1) & 0xffff;
        const retLo = this.bus.read(
          this.SP,
          this.cycleCount,
          'MEM_READ',
          `IRET POP PC_LO <- [0x${this.SP.toString(16).padStart(4, '0').toUpperCase()}]`
        );
        this.SP = this.SP >= 0x03ff ? 0x0300 : (this.SP + 1) & 0xffff;
        const retHi = this.bus.read(
          this.SP,
          this.cycleCount,
          'MEM_READ',
          `IRET POP PC_HI <- [0x${this.SP.toString(16).padStart(4, '0').toUpperCase()}]`
        );
        this.flags = {
          Z: (flagsByte & 1) !== 0,
          C: (flagsByte & 2) !== 0,
          N: (flagsByte & 4) !== 0,
          V: (flagsByte & 16) !== 0,
        };
        this.privilegeMode = (flagsByte & 8) !== 0 ? 'USER' : 'KERNEL';
        this.PC = ((retHi << 8) | retLo) & 0xffff;
        this.interruptsEnabled = true;
        this.lastAccessedAddress = this.SP;
        this.MAR = this.SP;
        this.microStepDescription = `EXECUTE IRET -> PC = 0x${this.PC
          .toString(16)
          .padStart(4, '0')
          .toUpperCase()} (${this.privilegeMode})`;
        break;
      }

      case Opcode.UMODE: {
        this.privilegeMode = 'USER';
        this.microStepDescription =
          'EXECUTE UMODE: Switched CPU Privilege Mode to USER (Protected)';
        break;
      }

      case Opcode.SYSCALL: {
        const svcImm = args[0] & 0xff;
        const svcNum = svcImm !== 0 ? svcImm : this.registers[0] & 0xff;
        const prevMode: PrivilegeMode = this.privilegeMode;
        const returnPC = this.PC & 0xffff;

        // 1. Önce KERNEL moduna yükselip PC ve eski yetki modunu Stack'e (SP) kaydet
        this.privilegeMode = 'KERNEL';
        const retHi = (returnPC >> 8) & 0xff;
        const retLo = returnPC & 0xff;
        const modeByte = prevMode === 'USER' ? 0x01 : 0x00;

        this.bus.write(this.SP, retHi, this.cycleCount, `SYSCALL PUSH PC_HI`);
        this.SP = this.SP <= 0x0300 ? 0x03ff : (this.SP - 1) & 0xffff;
        this.bus.write(this.SP, retLo, this.cycleCount, `SYSCALL PUSH PC_LO`);
        this.SP = this.SP <= 0x0300 ? 0x03ff : (this.SP - 1) & 0xffff;
        this.bus.write(this.SP, modeByte, this.cycleCount, `SYSCALL PUSH MODE`);
        this.SP = this.SP <= 0x0300 ? 0x03ff : (this.SP - 1) & 0xffff;

        const svcNames: Record<number, string> = {
          1: 'SYS_PRINT_CHAR',
          2: 'SYS_SET_SCORE',
          3: 'SYS_BEEP',
          4: 'SYS_CLS',
          5: 'SYS_EXIT',
          6: 'SYS_FS_EXEC',
        };
        const svcLabel = svcNames[svcNum] ?? `SYS_UNKNOWN(${svcNum})`;

        this.bus.emitControlPulse(
          'SYSCALL',
          this.cycleCount,
          `SYSCALL #${svcNum} (${svcLabel}) [${prevMode} -> KERNEL]`,
          this.currentInstructionAddr,
          svcNum
        );

        // 2. Kernel Servis Köprüsü (SystemBus üzerinden gerçek donanım erişimi)
        let shouldHalt = false;
        let overrideJumpPC: number | undefined;
        switch (svcNum) {
          case 1: {
            // SYS_PRINT_CHAR: R1 ASCII -> UART TX (0x0510)
            const ch = this.registers[1] & 0xff;
            this.bus.write(0x0510, ch, this.cycleCount, `SYSCALL #1 UART TX <- R1`);
            break;
          }
          case 2: {
            // SYS_SET_SCORE: R1 -> 7-Segment LED (0x0506, Decimal Mod)
            const score = this.registers[1] & 0xff;
            this.bus.write(0x0507, 0x00, this.cycleCount, `SYSCALL #2 7-SEG DEC MODE`);
            this.bus.write(0x0506, score, this.cycleCount, `SYSCALL #2 7-SEG <- R1 (${score})`);
            break;
          }
          case 3: {
            // SYS_BEEP: Piezo Buzzer (0x0504-0x0505)
            this.bus.write(0x0504, 0x7a, this.cycleCount, `SYSCALL #3 BUZZER FREQ`);
            this.bus.write(0x0505, 0x1e, this.cycleCount, `SYSCALL #3 BUZZER TRIGGER`);
            break;
          }
          case 4: {
            // SYS_CLS: DMA CLS (0x0509=0x00, 0x0508=0x01)
            this.bus.write(0x0509, 0x00, this.cycleCount, `SYSCALL #4 DMA FILL COLOR`);
            this.bus.write(0x0508, 0x01, this.cycleCount, `SYSCALL #4 DMA CLS GPU`);
            break;
          }
          case 5: {
            // SYS_EXIT: Güvenli çıkış
            shouldHalt = true;
            break;
          }
          case 6: {
            // SYS_FS_EXEC: RAM [0x0200..] CLI satırını Mini-FS Kernel köprüsünde yürüt
            let cmdLine = '';
            for (let i = 0; i < 64; i++) {
              const b = this.bus.peek(0x0200 + i);
              if (b === 0) break;
              cmdLine += String.fromCharCode(b);
            }
            const res = this.syscallFSHandler
              ? this.syscallFSHandler(cmdLine)
              : { output: 'ERR: UNKNOWN CMD\n' };
            for (let i = 0; i < res.output.length; i++) {
              this.bus.write(
                0x0510,
                res.output.charCodeAt(i) & 0xff,
                this.cycleCount,
                `SYSCALL #6 FS UART TX`
              );
            }
            if (res.jumpPC !== undefined) {
              overrideJumpPC = res.jumpPC & 0xffff;
            }
            break;
          }
        }

        // 3. Stack'ten eski yetki modunu ve PC'yi geri yükle
        this.SP = this.SP >= 0x03ff ? 0x0300 : (this.SP + 1) & 0xffff;
        const poppedMode = this.bus.read(this.SP, this.cycleCount, 'MEM_READ', `SYSCALL POP MODE`);
        this.SP = this.SP >= 0x03ff ? 0x0300 : (this.SP + 1) & 0xffff;
        const poppedLo = this.bus.read(this.SP, this.cycleCount, 'MEM_READ', `SYSCALL POP PC_LO`);
        this.SP = this.SP >= 0x03ff ? 0x0300 : (this.SP + 1) & 0xffff;
        const poppedHi = this.bus.read(this.SP, this.cycleCount, 'MEM_READ', `SYSCALL POP PC_HI`);

        this.lastAccessedAddress = this.SP;
        this.MAR = this.SP;
        this.privilegeMode = (poppedMode & 0x01) !== 0 ? 'USER' : 'KERNEL';
        this.PC =
          overrideJumpPC !== undefined
            ? overrideJumpPC
            : ((poppedHi << 8) | poppedLo) & 0xffff;

        if (shouldHalt) {
          this.halted = true;
          this.stage = 'HALTED';
          this.bus.emitControlPulse(
            'HALT',
            this.cycleCount,
            'SYSCALL #5 (SYS_EXIT): Program safely terminated',
            this.currentInstructionAddr,
            0x05
          );
          this.microStepDescription = `EXECUTE SYSCALL #5 (SYS_EXIT) — Safe Program Termination`;
        } else {
          this.microStepDescription = `EXECUTE SYSCALL #${svcNum} (${svcLabel}) -> Returned to ${this.privilegeMode}`;
        }
        break;
      }

      case Opcode.HALT:
      default: {
        this.halted = true;
        this.stage = 'HALTED';
        this.bus.emitControlPulse(
          'HALT',
          this.cycleCount,
          'CONTROL: CPU HALT SIGNAL ASSERTED',
          this.currentInstructionAddr,
          0xff
        );
        this.microStepDescription = 'EXECUTE: HALT — Program Execution Complete';
        break;
      }
    }
  }

  public getSnapshot(): CPUSnapshot {
    const toSlotSnap = (s: InternalPipeSlot): PipelineSlotSnapshot => ({
      valid: s.valid,
      address: s.address,
      opcode: s.opcode,
      text: s.text,
    });

    // Klasik modda da aktif aşamanın slot görünümünü tutarlı doldur
    const fetchSlot: PipelineSlotSnapshot = this.pipelineEnabled
      ? toSlotSnap(this.pipeFetch)
      : {
          valid: this.stage === 'DECODE',
          address: this.currentInstructionAddr,
          opcode: this.IR,
          text: this.currentDecodedText,
        };
    const decodeSlot: PipelineSlotSnapshot = this.pipelineEnabled
      ? toSlotSnap(this.pipeDecode)
      : {
          valid: this.stage === 'EXECUTE',
          address: this.currentInstructionAddr,
          opcode: this.IR,
          text: this.currentDecodedText,
        };
    const executeSlot: PipelineSlotSnapshot = this.pipelineEnabled
      ? toSlotSnap(this.pipeExecute)
      : {
          valid: this.stage === 'FETCH' && this.instructionCount > 0,
          address: this.currentInstructionAddr,
          opcode: this.IR,
          text: this.currentDecodedText,
        };

    const ipc =
      this.cycleCount > 0
        ? Math.round((this.instructionCount / this.cycleCount) * 100) / 100
        : 0;

    return {
      registers: Array.from(this.registers),
      PC: this.PC,
      IR: this.IR,
      SP: this.SP,
      MAR: this.MAR,
      MDR: this.MDR,
      flags: { ...this.flags },
      interruptsEnabled: this.interruptsEnabled,
      privilegeMode: this.privilegeMode,
      pipeline: {
        enabled: this.pipelineEnabled,
        fetchSlot,
        decodeSlot,
        executeSlot,
        flushCount: this.pipeFlushCount,
        lastFlushTime: this.lastFlushTime,
        flushedJustNow: this.flushedJustNow,
        ipc,
      },
      stage: this.stage,
      halted: this.halted,
      cycleCount: this.cycleCount,
      instructionCount: this.instructionCount,
      currentInstructionAddr: this.currentInstructionAddr,
      currentDecodedText: this.currentDecodedText,
      microStepDescription: this.microStepDescription,
      alu: this.alu.getState(),
      lastModifiedRegister: this.lastModifiedRegister,
      lastAccessedAddress: this.lastAccessedAddress,
    };
  }
}
