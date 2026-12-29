import { assemble } from './assembler';
import {
  CPUFlags,
  PrivilegeMode,
  SchedulerSnapshot,
  TaskControlBlockSnapshot,
} from './types';

export interface CPUContextState {
  registers: number[];
  PC: number;
  SP: number;
  flags: CPUFlags;
  privilegeMode: PrivilegeMode;
}

interface InternalTCB {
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

/**
 * 2 Eşzamanlı USER Görevi (Ayrı Kod Adresleri & Ayrı Stack Alanları):
 *  - PID 1 (TASK_A @ 0x0100, Stack: 0x0380-0x03FF): SYSCALL #2 ile 7-Segment LED sayacını (00..99) artırır.
 *  - PID 2 (TASK_B @ 0x0180, Stack: 0x0300-0x037F): 16x16 VRAM satır 7'de cyan pikseli soldan sağa yürütür.
 */
export const MULTITASK_DEMO_ASM = `; 15. Multitasking (2 Gorevli Round-Robin Scheduler) Testi
; PID 1 (TASK_A @ 0x0100, Stack 0x0380-0x03FF): 7-Segment Sayac (SYSCALL 2)
; PID 2 (TASK_B @ 0x0180, Stack 0x0300-0x037F): 16x16 VRAM Yatay Cyan Piksel
; Her zaman dilimi (14 komut) doldugunda Scheduler Context Switch yapar!

.org 0x0100
TASK_A:
  LDI   R1, 0x00          ; 7-Segment sayac = 0
TASK_A_LOOP:
  SYSCALL 2               ; SYS_SET_SCORE -> 7-Segment = R1
  INC   R1
  CMPI  R1, 100
  JNZ   TASK_A_WAIT_INIT
  LDI   R1, 0x00
TASK_A_WAIT_INIT:
  LDI   R2, 3
TASK_A_WAIT:
  DEC   R2
  JNZ   TASK_A_WAIT
  JMP   TASK_A_LOOP

.org 0x0180
TASK_B:
  LDI   R4, 0x70          ; VRAM Satir 7 baslangici (0x0470)
  LDI   R5, 0x00          ; Sutun X = 0..15
TASK_B_LOOP:
  LDI   R3, 0x00          ; Eski pikseli sondur
  STOREX R3, [0x0400+R4]
  INC   R5                ; X++
  LDI   R6, 0x0F
  AND   R5, R5, R6        ; X = X & 15
  LDI   R4, 0x70
  OR    R4, R4, R5        ; R4 = 0x70 | X
  LDI   R3, 0x01          ; Cyan piksel yak!
  STOREX R3, [0x0400+R4]
  LDI   R7, 4             ; Kisa bekleme (piksel ekranda net gorunsun)
TASK_B_WAIT:
  DEC   R7
  JNZ   TASK_B_WAIT
  JMP   TASK_B_LOOP
`;

const compiledMultitask = assemble(MULTITASK_DEMO_ASM);
if (!compiledMultitask.success) {
  throw new Error(
    `Multitask demo derleme hatası: ${compiledMultitask.errors
      .map((e) => `L${e.line}: ${e.message}`)
      .join('; ')}`
  );
}

export const MULTITASK_RAM_IMAGE: Uint8Array = compiledMultitask.bytes;
export const MULTITASK_END_ADDRESS = compiledMultitask.endAddress;
export const TASK_A_ENTRY = 0x0100;
export const TASK_B_ENTRY = 0x0180;

/**
 * Basit Round-Robin Görev Zamanlayıcı (2 Görev: PID 1 & PID 2)
 * Her göreve ayrı Stack alanı (0x0380-0x03FF ve 0x0300-0x037F) ve sabit zaman dilimi (timeSlice) atar.
 */
export class RoundRobinScheduler {
  private enabled = false;
  private defaultTimeSlice = 14;
  private activeIdx = 0; // 0 -> PID 1, 1 -> PID 2
  private switchCount = 0;
  private lastSwitchTime = 0;
  private lastSwitchText = 'IDLE';
  private tasks: [InternalTCB, InternalTCB];

  constructor(timeSlice = 14) {
    this.defaultTimeSlice = timeSlice;
    this.tasks = this.createInitialTasks();
  }

  private createInitialTasks(): [InternalTCB, InternalTCB] {
    return [
      {
        pid: 1,
        name: 'TASK_A (Sayaç)',
        state: 'RUNNING',
        pc: TASK_A_ENTRY,
        sp: 0x03ff,
        stackBase: 0x0380,
        stackTop: 0x03ff,
        flags: { Z: false, C: false, N: false, V: false },
        registers: [0, 0, 0, 0, 0, 0, 0, 0],
        timeSlice: this.defaultTimeSlice,
        sliceRemaining: this.defaultTimeSlice,
        totalInstructions: 0,
        switchesIn: 1,
      },
      {
        pid: 2,
        name: 'TASK_B (Piksel)',
        state: 'READY',
        pc: TASK_B_ENTRY,
        sp: 0x037f,
        stackBase: 0x0300,
        stackTop: 0x037f,
        flags: { Z: false, C: false, N: false, V: false },
        registers: [0, 0, 0, 0, 0, 0, 0, 0],
        timeSlice: this.defaultTimeSlice,
        sliceRemaining: this.defaultTimeSlice,
        totalInstructions: 0,
        switchesIn: 0,
      },
    ];
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public start(): CPUContextState {
    this.tasks = this.createInitialTasks();
    this.activeIdx = 0;
    this.enabled = true;
    this.switchCount = 0;
    this.lastSwitchTime = Date.now();
    this.lastSwitchText = 'START: PID 1 (TASK_A)';
    const first = this.tasks[0];
    return {
      registers: [...first.registers],
      PC: first.pc,
      SP: first.sp,
      flags: { ...first.flags },
      privilegeMode: 'USER',
    };
  }

  public stop(): void {
    this.enabled = false;
    this.lastSwitchText = 'STOPPED';
  }

  public reset(): void {
    this.enabled = false;
    this.activeIdx = 0;
    this.switchCount = 0;
    this.lastSwitchTime = 0;
    this.lastSwitchText = 'IDLE';
    this.tasks = this.createInitialTasks();
  }

  /**
   * Her tamamlanan CPU komutu sonrasında çağrılır.
   * Zaman dilimi dolduğunda mevcut görevin bağlamını kaydedip diğer göreve geçiş yapar.
   */
  public onInstructionCompleted(
    currentCtx: CPUContextState
  ): {
    switched: boolean;
    fromPid?: 1 | 2;
    toPid?: 1 | 2;
    nextContext?: CPUContextState;
  } {
    if (!this.enabled) return { switched: false };

    const curr = this.tasks[this.activeIdx];
    curr.pc = currentCtx.PC & 0xffff;
    curr.sp = currentCtx.SP & 0xffff;
    curr.flags = { ...currentCtx.flags };
    curr.registers = currentCtx.registers.map((r) => r & 0xff);
    curr.totalInstructions++;
    curr.sliceRemaining--;

    if (curr.sliceRemaining > 0) {
      return { switched: false };
    }

    // Zaman dilimi doldu -> Round-Robin Context Switch!
    const nextIdx = this.activeIdx === 0 ? 1 : 0;
    const next = this.tasks[nextIdx];

    curr.state = 'READY';
    curr.sliceRemaining = curr.timeSlice;

    next.state = 'RUNNING';
    next.sliceRemaining = next.timeSlice;
    next.switchesIn++;

    this.activeIdx = nextIdx;
    this.switchCount++;
    this.lastSwitchTime = Date.now();
    this.lastSwitchText = `CTX_SWITCH: PID ${curr.pid} -> PID ${next.pid}`;

    return {
      switched: true,
      fromPid: curr.pid,
      toPid: next.pid,
      nextContext: {
        registers: [...next.registers],
        PC: next.pc,
        SP: next.sp,
        flags: { ...next.flags },
        privilegeMode: 'USER',
      },
    };
  }

  public getSnapshot(): SchedulerSnapshot {
    const tasksSnap: TaskControlBlockSnapshot[] = this.tasks.map((t) => ({
      pid: t.pid,
      name: t.name,
      state: t.state,
      pc: t.pc,
      sp: t.sp,
      stackBase: t.stackBase,
      stackTop: t.stackTop,
      flags: { ...t.flags },
      registers: [...t.registers],
      timeSlice: t.timeSlice,
      sliceRemaining: t.sliceRemaining,
      totalInstructions: t.totalInstructions,
      switchesIn: t.switchesIn,
    }));

    return {
      enabled: this.enabled,
      activePid: this.enabled ? this.tasks[this.activeIdx].pid : null,
      timeSlice: this.defaultTimeSlice,
      switchCount: this.switchCount,
      lastSwitchTime: this.lastSwitchTime,
      lastSwitchText: this.lastSwitchText,
      tasks: tasksSnap,
    };
  }
}
