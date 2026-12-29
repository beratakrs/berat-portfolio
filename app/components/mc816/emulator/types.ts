export type CPUFlags = {
  Z: boolean; // Zero Flag
  C: boolean; // Carry Flag
  N: boolean; // Negative Flag (bit 7 = 1)
  V: boolean; // Signed 8-bit Overflow Flag (-128..+127)
};

export type ALUOp =
  | 'NONE'
  | 'ADD'
  | 'SUB'
  | 'AND'
  | 'OR'
  | 'XOR'
  | 'CMP'
  | 'SHL'
  | 'SHR'
  | 'NOT'
  | 'INC'
  | 'DEC';

export type MicroStage = 'IDLE' | 'FETCH' | 'DECODE' | 'EXECUTE' | 'HALTED';

export type BusDirection = 'CPU_TO_BUS' | 'BUS_TO_CPU';

export type BusType = 'ADDRESS' | 'DATA' | 'CONTROL';

export type ExecutionMode = 'LEARNING' | 'TURBO';

export type PrivilegeMode = 'KERNEL' | 'USER';

export interface PipelineSlotSnapshot {
  valid: boolean;
  address: number;
  opcode: number;
  text: string;
}

export interface PipelineSnapshot {
  enabled: boolean;
  fetchSlot: PipelineSlotSnapshot;
  decodeSlot: PipelineSlotSnapshot;
  executeSlot: PipelineSlotSnapshot;
  flushCount: number;
  lastFlushTime: number;
  flushedJustNow: boolean;
  ipc: number;
}

export interface MMUSnapshot {
  enabled: boolean;
  privilegeMode: PrivilegeMode;
  faultAddress: number | null;
  faultCode: number;
  faultCount: number;
  lastFaultTime: number;
  kernelRange: string;
  userWritableRange: string;
}

export interface IOControllerSnapshot {
  lastKeyCode: number;
  lastKeyLabel: string;
  inputReady: boolean;
  lastRandom: number;
  timerCounter: number;
  lastKeyTimestamp: number;
}

export type MiniFSFileType = 'TEXT' | 'ASM' | 'SYS';

export interface MiniFSFileEntry {
  index: number;
  name: string;
  type: MiniFSFileType;
  protected: boolean;
  startOffset: number; // Disk içi offset (0x000..0xFFF)
  busAddress: number;  // SystemBus adresi (0x1000..0x1FFF)
  size: number;
}

export interface StorageOccupiedRange {
  start: number;
  end: number;
  size: number;
  kind: 'OS_IMAGE' | 'USER_DATA';
  label: string;
}

export interface StorageSnapshot {
  data: Uint8Array;
  lastAccessedAddress: number | null;
  lastOp: 'IDLE' | 'READ' | 'WRITE';
  lastActivityTime: number;
  readCount: number;
  writeCount: number;
  osImageValid: boolean;
  totalBytes: number;
  usedBytes: number;
  freeBytes: number;
  usagePercent: number;
  osBytes: number;
  userBytes: number;
  /** 0 = Boş, 1 = Micro-OS / KERNEL.SYS (Cyan), 2 = Kullanıcı Dosyaları (Amber) */
  cellKinds: Uint8Array;
  occupiedRanges: StorageOccupiedRange[];
  files: MiniFSFileEntry[];
}

export interface AudioSnapshot {
  frequencyByte: number;
  frequencyHz: number;
  durationByte: number;
  durationMs: number;
  muted: boolean;
  isPlaying: boolean;
  lastTriggerTime: number;
  playCount: number;
}

export interface DisplaySnapshot {
  sevenSegValue: number;
  sevenSegMode: 0 | 1; // 0 = Decimal, 1 = Hex
  sevenSegText: string;
  lcdBytes: Uint8Array;
  lcdLine1: string;
  lcdLine2: string;
  lastWrittenAddress: number | null;
  lastActivityTime: number;
  writeCount: number;
}

export interface DMASnapshot {
  command: number;
  fillColor: number;
  srcOffset: number;
  dstOffset: number;
  length: number;
  lastCommand: 'NONE' | 'CLS' | 'MEMCOPY';
  lastActivityTime: number;
  totalOperations: number;
  totalBytesTransferred: number;
}

export interface IRQSnapshot {
  interruptEnable: number; // IE (0x050D)
  interruptFlags: number;  // IF (0x050E)
  vectorAddress: number;   // IVT (0x050F)
  cpuInterruptsEnabled: boolean;
  lastIrqSource: 'NONE' | 'KEYBOARD' | 'TIMER' | 'MMU_FAULT';
  lastIrqTime: number;
  totalIrqCount: number;
}

export interface CacheEntrySnapshot {
  index: number;
  valid: boolean;
  tag: number;
  address: number;
  data: number;
}

export interface L1CacheSnapshot {
  enabled: boolean;
  hits: number;
  misses: number;
  hitRate: number;
  lastOutcome: 'NONE' | 'HIT' | 'MISS' | 'WRITE_THROUGH';
  lastAddress: number | null;
  lastLineIndex: number | null;
  lastEventTime: number;
  entries: CacheEntrySnapshot[];
}

export interface ROMSnapshot {
  data: Uint8Array;
  lastAccessedAddress: number | null;
  lastActivityTime: number;
  writeViolationCount: number;
}

export interface TaskControlBlockSnapshot {
  pid: 1 | 2;
  name: string;
  state: 'RUNNING' | 'READY';
  pc: number;
  sp: number;
  stackBase: number;
  stackTop: number;
  flags: CPUFlags;
  registers: number[];
  timeSlice: number;
  sliceRemaining: number;
  totalInstructions: number;
  switchesIn: number;
}

export interface SchedulerSnapshot {
  enabled: boolean;
  activePid: 1 | 2 | null;
  timeSlice: number;
  switchCount: number;
  lastSwitchTime: number;
  lastSwitchText: string;
  tasks: TaskControlBlockSnapshot[];
}

export interface UARTSnapshot {
  output: string;
  rxQueueLength: number;
  statusByte: number; // Bit 0 = RX Ready, Bit 1 = TX Ready (1)
  lastTxByte: number;
  lastRxByte: number;
  lastTxTime: number;
  lastRxTime: number;
  txCount: number;
  rxCount: number;
}

export interface BusTransaction {
  id: number;
  timestamp: number;
  cycle: number;
  type: 'READ' | 'WRITE' | 'CONTROL';
  targetDevice: string;
  address: number; // 16-bit address (0x0000 - 0xFFFF)
  data: number;    // 8-bit data (0x00 - 0xFF)
  controlSignal:
    | 'MEM_READ'
    | 'MEM_WRITE'
    | 'FETCH_OP'
    | 'FETCH_ARG'
    | 'HALT'
    | 'ALU_EXEC'
    | 'IO_IRQ'
    | 'IRQ_ACK'
    | 'DMA_BLIT'
    | 'CACHE_HIT'
    | 'CACHE_MISS'
    | 'ROM_WRITE_PROTECT'
    | 'MMU_FAULT'
    | 'PIPE_FLUSH'
    | 'SYSCALL'
    | 'CTX_SWITCH';
  description: string;
}

export interface BusDevice {
  readonly id: string;
  readonly name: string;
  readonly startAddress: number;
  readonly endAddress: number;
  read(address: number): number;
  peek?(address: number): number;
  write(address: number, value: number): void;
  reset(): void;
}

export interface ALUState {
  op: ALUOp;
  inputA: number;
  inputB: number;
  result: number;
  flagsOut: CPUFlags;
  active: boolean;
}

export interface DecodedInstruction {
  address: number;
  opcode: number;
  mnemonic: string;
  length: number;
  rawBytes: number[];
  formatted: string;
  comment?: string;
}

export interface CPUSnapshot {
  registers: number[]; // R0 - R7 (8-bit each)
  PC: number;          // 16-bit Program Counter
  IR: number;          // 8-bit Instruction Register (current opcode)
  SP: number;          // 16-bit Stack Pointer
  MAR: number;         // 16-bit Memory Address Register (internal Latch for bus display)
  MDR: number;         // 8-bit Memory Data Register
  flags: CPUFlags;
  interruptsEnabled: boolean;
  privilegeMode: PrivilegeMode;
  pipeline: PipelineSnapshot;
  stage: MicroStage;
  halted: boolean;
  cycleCount: number;
  instructionCount: number;
  currentInstructionAddr: number;
  currentDecodedText: string;
  microStepDescription: string;
  alu: ALUState;
  lastModifiedRegister: number | null;
  lastAccessedAddress: number | null;
}

export interface EmulatorSnapshot {
  cpu: CPUSnapshot;
  ram: Uint8Array;
  vram: Uint8Array;
  vramLastWrittenAddress: number | null;
  vramWriteCount: number;
  io: IOControllerSnapshot;
  disk: StorageSnapshot;
  audio: AudioSnapshot;
  display: DisplaySnapshot;
  dma: DMASnapshot;
  irq: IRQSnapshot;
  cache: L1CacheSnapshot;
  rom: ROMSnapshot;
  uart: UARTSnapshot;
  mmu: MMUSnapshot;
  scheduler: SchedulerSnapshot;
  biosBootEnabled: boolean;
  monitorAutoOpenNonce: number;
  guiAutoOpenNonce: number;
  recentTransactions: BusTransaction[];
  clockRunning: boolean;
  clockHz: number;
  executionMode: ExecutionMode;
  turboHz: number;
  breakpoints: number[];
  lastTriggeredBreakpoint: number | null;
  disassembly: DecodedInstruction[];
}
