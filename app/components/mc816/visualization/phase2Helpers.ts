import {
  assemble,
  DEFAULT_ADDITION_PROGRAM,
  EmulatorSnapshot,
  MULTITASK_END_ADDRESS,
  MULTITASK_RAM_IMAGE,
  Opcode,
  PresetProgram,
  PROGRAM_MICRO_OS,
  PROGRAM_SNAKE_GAME,
  TASK_A_ENTRY,
} from '../emulator';
import { SelectableComponentId } from './boardLayout';
import { PRESET_ASM_SOURCES } from './presetSources';

/**
 * Genişletilmiş 16-Bit Adres Haritasına Uyarlanmış 7 Hazır Örnek Program:
 *  - RAM:   0x0000 – 0x03FF (Stack: 0x0300 – 0x03FF, SP = 0x03FF)
 *  - VRAM:  0x0400 – 0x04FF (16x16 Piksel Ekran)
 *  - MMIO:  0x0500 (Key), 0x0501 (Ready), 0x0502 (PRNG), 0x0503 (Timer)
 *  - DISK:  0x0600 – 0x07FF (512B Kalıcı localStorage Mini Disk)
 */

export const PROGRAM_ADDITION: PresetProgram = {
  ...DEFAULT_ADDITION_PROGRAM,
  id: 'two-number-addition',
  name: '1. İki Sayıyı Toplama (Varsayılan)',
  description:
    '[0x20] ve [0x21] adreslerindeki iki sayıyı okur, ALU’da toplar ve sonucu [0x22] adresine yazar.',
};

export const PROGRAM_COUNTDOWN_LOOP: PresetProgram = {
  id: 'countdown-zero-flag',
  name: '2. Geri Sayım Döngüsü (Loop & Z Flag)',
  description:
    'R1 = 5 değerinden sıfıra kadar DEC ile geri sayar, her adımı [0x24] adresine yazar; Z=1 olduğunda HALT eder.',
  codeOffset: 0x0000,
  codeBytes: [
    // 0x00: LDI R1, 0x05
    Opcode.LDI, 0x01, 0x05,
    // 0x03: STORE R1, [0x24]
    Opcode.STORE, 0x01, 0x24,
    // 0x06 (LOOP): DEC R1
    Opcode.DEC, 0x01,
    // 0x08: STORE R1, [0x24]
    Opcode.STORE, 0x01, 0x24,
    // 0x0B: JNZ 0x06
    Opcode.JNZ, 0x06,
    // 0x0D: LDI R2, 0xFF
    Opcode.LDI, 0x02, 0xff,
    // 0x10: STORE R2, [0x25]
    Opcode.STORE, 0x02, 0x25,
    // 0x13: HALT
    Opcode.HALT,
  ],
  dataInitializer: [
    { address: 0x0024, value: 0x00, label: 'Counter Value' },
    { address: 0x0025, value: 0x00, label: 'Done Marker' },
  ],
  disassemblyEnd: 0x0014,
};

export const PROGRAM_FIBONACCI_MEM: PresetProgram = {
  id: 'fibonacci-memory-write',
  name: '3. Basit Fibonacci Üretimi (Belleğe Yazma)',
  description:
    'Fibonacci serisini (1, 1, 2, 3, 5, 8, 13) hesaplayıp RAM’de [0x30]–[0x36] adreslerine art arda yazar.',
  codeOffset: 0x0000,
  codeBytes: [
    Opcode.LDI, 0x01, 0x01,
    Opcode.LDI, 0x02, 0x01,
    Opcode.STORE, 0x01, 0x30,
    Opcode.STORE, 0x02, 0x31,
    Opcode.ADD, 0x03, 0x12,
    Opcode.STORE, 0x03, 0x32,
    Opcode.ADD, 0x04, 0x23,
    Opcode.STORE, 0x04, 0x33,
    Opcode.ADD, 0x05, 0x34,
    Opcode.STORE, 0x05, 0x34,
    Opcode.ADD, 0x06, 0x45,
    Opcode.STORE, 0x06, 0x35,
    Opcode.ADD, 0x07, 0x56,
    Opcode.STORE, 0x07, 0x36,
    Opcode.HALT,
  ],
  dataInitializer: [
    { address: 0x0030, value: 0x00, label: 'Fib[0]' },
    { address: 0x0031, value: 0x00, label: 'Fib[1]' },
    { address: 0x0032, value: 0x00, label: 'Fib[2]' },
    { address: 0x0033, value: 0x00, label: 'Fib[3]' },
    { address: 0x0034, value: 0x00, label: 'Fib[4]' },
    { address: 0x0035, value: 0x00, label: 'Fib[5]' },
    { address: 0x0036, value: 0x00, label: 'Fib[6]' },
  ],
  disassemblyEnd: 0x002b,
};

export const PROGRAM_PIXEL_PLOTTER: PresetProgram = {
  id: 'vram-pixel-plotter',
  name: '4. Piksel Çizici (VRAM 0x0400 Testi)',
  description:
    '0x0400–0x04FF VRAM adreslerine döngüyle Cyan/Amber diyagonal çizgiler ve Yeşil yatay çizgi çizer.',
  codeOffset: 0x0000,
  codeBytes: [
    // 0x00: LDI R1, 0x01 (Cyan)
    Opcode.LDI, 0x01, 0x01,
    // 0x03: LDI R2, 0x03 (Amber)
    Opcode.LDI, 0x02, 0x03,
    // 0x06: LDI R4, 0x00
    Opcode.LDI, 0x04, 0x00,
    // 0x09: LDI R5, 0x0F
    Opcode.LDI, 0x05, 0x0f,
    // 0x0C: LDI R6, 0x10 (16 steps)
    Opcode.LDI, 0x06, 0x10,
    // 0x0F (LOOP1): STOREX R1, [0x0400+R4]
    Opcode.STOREX, 0x04, (1 << 4) | 4,
    // 0x12: STOREX R2, [0x0400+R5]
    Opcode.STOREX, 0x04, (2 << 4) | 5,
    // 0x15: ADDI R4, 0x11 (+17)
    Opcode.ADDI, 0x04, 0x11,
    // 0x18: ADDI R5, 0x0F (+15)
    Opcode.ADDI, 0x05, 0x0f,
    // 0x1B: DEC R6
    Opcode.DEC, 0x06,
    // 0x1D: JNZ 0x0F
    Opcode.JNZ, 0x0f,
    // 0x1F: LDI R3, 0x02 (Green)
    Opcode.LDI, 0x03, 0x02,
    // 0x22: LDI R4, 0x70 (Row 7)
    Opcode.LDI, 0x04, 0x70,
    // 0x25: LDI R6, 0x10 (16 cols)
    Opcode.LDI, 0x06, 0x10,
    // 0x28 (LOOP2): STOREX R3, [0x0400+R4]
    Opcode.STOREX, 0x04, (3 << 4) | 4,
    // 0x2B: INC R4
    Opcode.INC, 0x04,
    // 0x2D: DEC R6
    Opcode.DEC, 0x06,
    // 0x2F: JNZ 0x28
    Opcode.JNZ, 0x28,
    // 0x31: HALT
    Opcode.HALT,
  ],
  dataInitializer: [],
  disassemblyEnd: 0x0032,
};

export const PROGRAM_INTERACTIVE_CURSOR: PresetProgram = {
  id: 'interactive-vram-cursor',
  name: '5. İnteraktif İmleç (W/A/S/D • 0x0500)',
  description:
    '0x0500 klavye portunu okuyarak W/A/S/D veya yön tuşlarıyla 16x16 VRAM (0x0400+) üzerinde çizim yapar; C renk değiştirir.',
  codeOffset: 0x0000,
  codeBytes: [
    // 0x00: LDI R3, 0x01 (Cyan)
    Opcode.LDI, 0x03, 0x01,
    // 0x03: LDI R4, 0x77 (x=7, y=7)
    Opcode.LDI, 0x04, 0x77,
    // 0x06 (DRAW): STOREX R3, [0x0400+R4]
    Opcode.STOREX, 0x04, (3 << 4) | 4,
    // 0x09 (POLL): LOAD16 R0, [0x0501] (Input Ready?)
    Opcode.LOAD16, 0x00, 0x01, 0x05,
    // 0x0D: CMPI R0, 0x01
    Opcode.CMPI, 0x00, 0x01,
    // 0x10: JNZ 0x09
    Opcode.JNZ, 0x09,
    // 0x12: LOAD16 R1, [0x0500] (Key Code)
    Opcode.LOAD16, 0x01, 0x00, 0x05,
    // 0x16: CMPI R1, 0x57 ('W')
    Opcode.CMPI, 0x01, 0x57,
    // 0x19: JZ 0x31
    Opcode.JZ, 0x31,
    // 0x1B: CMPI R1, 0x53 ('S')
    Opcode.CMPI, 0x01, 0x53,
    // 0x1E: JZ 0x36
    Opcode.JZ, 0x36,
    // 0x20: CMPI R1, 0x41 ('A')
    Opcode.CMPI, 0x01, 0x41,
    // 0x23: JZ 0x3B
    Opcode.JZ, 0x3b,
    // 0x25: CMPI R1, 0x44 ('D')
    Opcode.CMPI, 0x01, 0x44,
    // 0x28: JZ 0x3F
    Opcode.JZ, 0x3f,
    // 0x2A: CMPI R1, 0x43 ('C')
    Opcode.CMPI, 0x01, 0x43,
    // 0x2D: JZ 0x43
    Opcode.JZ, 0x43,
    // 0x2F: JMP 0x09
    Opcode.JMP, 0x09,
    // 0x31 (DO_UP): SUBI R4, 0x10
    Opcode.SUBI, 0x04, 0x10,
    // 0x34: JMP 0x06
    Opcode.JMP, 0x06,
    // 0x36 (DO_DOWN): ADDI R4, 0x10
    Opcode.ADDI, 0x04, 0x10,
    // 0x39: JMP 0x06
    Opcode.JMP, 0x06,
    // 0x3B (DO_LEFT): DEC R4
    Opcode.DEC, 0x04,
    // 0x3D: JMP 0x06
    Opcode.JMP, 0x06,
    // 0x3F (DO_RIGHT): INC R4
    Opcode.INC, 0x04,
    // 0x41: JMP 0x06
    Opcode.JMP, 0x06,
    // 0x43 (DO_COLOR): INC R3
    Opcode.INC, 0x03,
    // 0x45: CMPI R3, 0x06
    Opcode.CMPI, 0x03, 0x06,
    // 0x48: JNZ 0x06
    Opcode.JNZ, 0x06,
    // 0x4A: LDI R3, 0x01
    Opcode.LDI, 0x03, 0x01,
    // 0x4D: JMP 0x06
    Opcode.JMP, 0x06,
  ],
  dataInitializer: [],
  disassemblyEnd: 0x004f,
};

/**
 * 6. Stack & Subroutine Testi:
 * CALL/RET, PUSH/POP, SHL (y * 16 hesabı) ve 16-bit İndirekt Adresleme (STORE R3, [R6:R5]) doğrulaması.
 * Ana döngü X=3..12 için alt programı (PLOT_SYM @ 0x0022) CALL eder;
 * alt program R1/R2'yi Stack'e (0x03FF..) PUSH eder, Y=4 ve Y=11 satırlarını SHL 4 ile hesaplar,
 * [R6:R5] pointer'ı üzerinden 0x0400+ VRAM'e kutu/çerçeve çizer, POP ve RET ile döner.
 */
export const PROGRAM_STACK_SUBROUTINE: PresetProgram = {
  id: 'stack-subroutine-shl-test',
  name: '6. Stack & Subroutine Testi (CALL/RET/SHL)',
  description:
    'CALL/RET ile alt programa dallanır, PUSH/POP ile yazmaçları Stack’te (0x03FF) korur, SHL ve [R6:R5] pointer ile VRAM’e şekil çizer.',
  codeOffset: 0x0000,
  codeBytes: [
    // 0x00: LDI R1, 0x03 (X başlangıç = 3)
    Opcode.LDI, 0x01, 0x03,
    // 0x03: LDI R4, 0x0A (10 sütun çizilecek: X=3..12)
    Opcode.LDI, 0x04, 0x0a,
    // 0x06 (MAIN_LOOP): LDI R2, 0x04 (Üst kenar Y = 4)
    Opcode.LDI, 0x02, 0x04,
    // 0x09: LDI R3, 0x01 (Cyan)
    Opcode.LDI, 0x03, 0x01,
    // 0x0C: CALL 0x0022 (PLOT_PIXEL alt programı)
    Opcode.CALL, 0x22, 0x00,
    // 0x0F: LDI R2, 0x0B (Alt kenar Y = 11)
    Opcode.LDI, 0x02, 0x0b,
    // 0x12: LDI R3, 0x03 (Amber)
    Opcode.LDI, 0x03, 0x03,
    // 0x15: CALL 0x0022 (PLOT_PIXEL alt programı)
    Opcode.CALL, 0x22, 0x00,
    // 0x18: INC R1 (X++)
    Opcode.INC, 0x01,
    // 0x1A: DEC R4 (Counter--)
    Opcode.DEC, 0x04,
    // 0x1C: JNZ 0x06
    Opcode.JNZ, 0x06,
    // 0x1E: STORE R1, [0x40] (Bitiş X=13 kontrol kaydı)
    Opcode.STORE, 0x01, 0x40,
    // 0x21: HALT
    Opcode.HALT,

    // 0x22 (SUBROUTINE PLOT_PIXEL: R1=X, R2=Y, R3=Color -> VRAM [0x0400 + (Y<<4) + X])
    // 0x22: PUSH R1
    Opcode.PUSH, 0x01,
    // 0x24: PUSH R2
    Opcode.PUSH, 0x02,
    // 0x26: SHL R2, 4  (R2 = Y * 16)
    Opcode.SHL, 0x02, 0x04,
    // 0x29: OR R5, R2, R1 (R5 = (Y<<4) | X)
    Opcode.OR, 0x05, 0x21,
    // 0x2C: LDI R6, 0x04 (High byte = 0x04 -> VRAM 0x0400)
    Opcode.LDI, 0x06, 0x04,
    // 0x2F: STOREI R3, [R6:R5] (bit7=1, rHi=6, rLo=5 -> 0x80 | 0x65 = 0xE5)
    Opcode.STOREI, 0x03, 0xe5,
    // 0x32: POP R2
    Opcode.POP, 0x02,
    // 0x34: POP R1
    Opcode.POP, 0x01,
    // 0x36: RET
    Opcode.RET,
  ],
  dataInitializer: [
    { address: 0x0040, value: 0x00, label: 'Final X (13)' },
  ],
  disassemblyEnd: 0x0037,
};

/**
 * 7. Disk Kalıcılık Testi (Mini Disk 0x0600 • localStorage):
 * 0x0600 adresindeki kalıcı sayacı okur, INC ile 1 artırır, tekrar 0x0600 disk adresine yazar
 * ve sayaç değerini VRAM'de (0x0420+) ilerleyen yeşil bir bar olarak çizer.
 * Reset atıldığında veya sayfa yenilendiğinde sayaç sıfırlanmaz, kaldığı yerden artmaya devam eder!
 */
export const PROGRAM_DISK_PERSISTENCE: PresetProgram = {
  id: 'disk-persistence-counter',
  name: '7. Disk Kalıcılık Testi (0x2000 32KB Disk)',
  description:
    '32 KB Disk kullanıcı alanındaki [0x2000] sayacını okuyup 1 artırır, diske geri yazar (Micro-OS imajını bozmaz ve Reset’te korunur!).',
  codeOffset: 0x0000,
  codeBytes: [
    // 0x00: LDI R6, 0x20 (Disk Kullanıcı Bölgesi High Byte = 0x20)
    Opcode.LDI, 0x06, 0x20,
    // 0x03: LDI R5, 0x00 (Disk Low Byte = 0x00 -> 0x2000)
    Opcode.LDI, 0x05, 0x00,
    // 0x06: LOADI R1, [R6:R5] (0x80 | 0x65 = 0xE5 -> R1 = Disk[0x0600])
    Opcode.LOADI, 0x01, 0xe5,
    // 0x09: INC R1 (Sayacı 1 artır)
    Opcode.INC, 0x01,
    // 0x0B: STOREI R1, [R6:R5] (Yeni sayacı tekrar Disk[0x0600]'a yaz -> localStorage)
    Opcode.STOREI, 0x01, 0xe5,
    // 0x0E: STORE R1, [0x40] (RAM izleme kopyası)
    Opcode.STORE, 0x01, 0x40,

    // Sayacın alt 4 bitine (1..16) kadar VRAM'de (satır 7: 0x0470+) yeşil ilerleme çubuğu çiz
    // 0x11: LDI R2, 0x0F
    Opcode.LDI, 0x02, 0x0f,
    // 0x14: AND R3, R1, R2 (R3 = R1 & 0x0F)
    Opcode.AND, 0x03, 0x12,
    // 0x17: INC R3 (En az 1 piksel yansın: 1..16)
    Opcode.INC, 0x03,
    // 0x19: LDI R4, 0x70 (VRAM satır 7 başlangıcı)
    Opcode.LDI, 0x04, 0x70,
    // 0x1C: LDI R7, 0x02 (Yeşil renk)
    Opcode.LDI, 0x07, 0x02,
    // 0x1F (BAR_LOOP): STOREX R7, [0x0400+R4]
    Opcode.STOREX, 0x04, (7 << 4) | 4,
    // 0x22: INC R4
    Opcode.INC, 0x04,
    // 0x24: DEC R3
    Opcode.DEC, 0x03,
    // 0x26: JNZ 0x1F
    Opcode.JNZ, 0x1f,
    // 0x28: HALT
    Opcode.HALT,
  ],
  dataInitializer: [
    { address: 0x0040, value: 0x00, label: 'Boot Count (RAM Copy)' },
  ],
  disassemblyEnd: 0x0029,
};

const compiledAudioLcd = assemble(PRESET_ASM_SOURCES['audio-lcd-score-test']);

export const PROGRAM_AUDIO_LCD_SCORE: PresetProgram = {
  id: 'audio-lcd-score-test',
  name: '8. Ses & LCD / Skor Testi (0x0504–0x081F)',
  description:
    '16x2 LCD ekrana "READY TO PLAY!" yazar, 7-Segment göstergede 01→02→03 sayıp Buzzer’dan 3 notalı retro melodi çalar.',
  codeOffset: 0x0000,
  codeBytes: Array.from(compiledAudioLcd.bytes.slice(0, 0x00c0)),
  dataInitializer: [],
  disassemblyEnd: compiledAudioLcd.endAddress,
};

const compiledDmaIrq = assemble(PRESET_ASM_SOURCES['dma-irq-interrupt-test']);

export const PROGRAM_DMA_IRQ_TEST: PresetProgram = {
  id: 'dma-irq-interrupt-test',
  name: '9. DMA & IRQ Kesme Testi (0x0508–0x050F)',
  description:
    'Polling olmadan 7-Segment’i sayar; herhangi bir tuşa basıldığında IRQ ile ISR’ye zıplayıp DMA CLS ile tüm 16×16 ekranı tek hamlede boyar ve IRET ile döner.',
  codeOffset: 0x0000,
  codeBytes: Array.from(compiledDmaIrq.bytes.slice(0, compiledDmaIrq.endAddress)),
  dataInitializer: [],
  disassemblyEnd: compiledDmaIrq.endAddress,
};

const compiledCacheTest = assemble(PRESET_ASM_SOURCES['l1-cache-hit-miss-test']);

export const PROGRAM_CACHE_HIT_MISS: PresetProgram = {
  id: 'l1-cache-hit-miss-test',
  name: '10. L1 Cache Hit/Miss Testi (0x0020–0x0023)',
  description:
    '[0x0020–0x0023] bellek adreslerini 10 turluk döngüde tekrar tekrar okur; ilk turda CACHE MISS, sonraki turlarda %85+ CACHE HIT oranına ulaşır.',
  codeOffset: 0x0000,
  codeBytes: Array.from(compiledCacheTest.bytes.slice(0, 0x0026)),
  dataInitializer: [],
  disassemblyEnd: compiledCacheTest.endAddress,
};

const compiledUartCli = assemble(PRESET_ASM_SOURCES['uart-mini-terminal']);

export const PROGRAM_UART_TERMINAL: PresetProgram = {
  id: 'uart-mini-terminal',
  name: '11. UART Mini Terminal / Echo (0x0510–0x0513)',
  description:
    'Terminal’e "MICRO-OS v1.0 READY" basar, yazdıklarınızı geri yansıtır ve H (Help), B (Beep), C (CLS+DMA), S (Skor+1) komutlarını çalıştırır.',
  codeOffset: 0x0000,
  codeBytes: Array.from(compiledUartCli.bytes.slice(0, 0x00f8)),
  dataInitializer: [],
  disassemblyEnd: compiledUartCli.endAddress,
};

const compiledMmuTest = assemble(PRESET_ASM_SOURCES['mmu-segfault-test']);

export const PROGRAM_MMU_SEGFAULT: PresetProgram = {
  id: 'mmu-segfault-test',
  name: '12. MMU Segmentation Fault Testi (USER → 0x0010)',
  description:
    'UMODE ile USER moduna geçip korumalı Kernel alanına (0x0010) yazmayı dener; MMU anında engelleyip SEGFAULT kesmesi üretir ve LCD’ye yazar.',
  codeOffset: 0x0000,
  codeBytes: Array.from(compiledMmuTest.bytes.slice(0, 0x00b4)),
  dataInitializer: [],
  disassemblyEnd: compiledMmuTest.endAddress,
};

const compiledPipelineTest = assemble(PRESET_ASM_SOURCES['pipeline-flush-test']);

export const PROGRAM_PIPELINE_FLUSH: PresetProgram = {
  id: 'pipeline-flush-test',
  name: '13. 3-Stage Pipeline & Flush Testi (F/D/E)',
  description:
    'Ardışık aritmetik komutlarla 3 aşamalı boru hattını (Fetch/Decode/Execute) doldurur ve JNZ dallanmasında Pipeline Flush temizliğini gösterir.',
  codeOffset: 0x0000,
  codeBytes: Array.from(
    compiledPipelineTest.bytes.slice(0, compiledPipelineTest.endAddress)
  ),
  dataInitializer: [
    { address: 0x0040, value: 0x00, label: 'Pipeline Result (9)' },
  ],
  disassemblyEnd: compiledPipelineTest.endAddress,
};

const compiledVFlagSyscallTest = assemble(PRESET_ASM_SOURCES['vflag-syscall-test']);

export const PROGRAM_VFLAG_SYSCALL: PresetProgram = {
  id: 'vflag-syscall-test',
  name: '14. V Flag & SYSCALL Testi (USER → KERNEL)',
  description:
    '0x7F + 0x01 ile Signed Overflow (V=1) bayrağını yakar, ardından USER modunda SYSCALL ile UART’a "OK", 7-Segment’e 42 yazıp bip sesi çalarak güvenli çıkış yapar.',
  codeOffset: 0x0000,
  codeBytes: Array.from(
    compiledVFlagSyscallTest.bytes.slice(0, compiledVFlagSyscallTest.endAddress)
  ),
  dataInitializer: [],
  disassemblyEnd: compiledVFlagSyscallTest.endAddress,
};

export const PROGRAM_MULTITASK_SCHEDULER: PresetProgram = {
  id: 'multitask-scheduler-test',
  name: '15. Multitasking (2 Görevli Scheduler) Testi',
  description:
    'Round-Robin Scheduler ile PID 1 (TASK_A: 7-Segment Sayaç) ve PID 2 (TASK_B: 16×16 VRAM Cyan Piksel) görevlerini ayrı stack alanlarında eşzamanlı yürütür.',
  codeOffset: TASK_A_ENTRY,
  codeBytes: Array.from(MULTITASK_RAM_IMAGE.slice(TASK_A_ENTRY, MULTITASK_END_ADDRESS)),
  dataInitializer: [],
  disassemblyEnd: MULTITASK_END_ADDRESS,
};

export const PHASE2_PROGRAMS: PresetProgram[] = [
  PROGRAM_MICRO_OS,
  PROGRAM_ADDITION,
  PROGRAM_COUNTDOWN_LOOP,
  PROGRAM_FIBONACCI_MEM,
  PROGRAM_PIXEL_PLOTTER,
  PROGRAM_INTERACTIVE_CURSOR,
  PROGRAM_STACK_SUBROUTINE,
  PROGRAM_DISK_PERSISTENCE,
  PROGRAM_AUDIO_LCD_SCORE,
  PROGRAM_DMA_IRQ_TEST,
  PROGRAM_CACHE_HIT_MISS,
  PROGRAM_UART_TERMINAL,
  PROGRAM_MMU_SEGFAULT,
  PROGRAM_PIPELINE_FLUSH,
  PROGRAM_VFLAG_SYSCALL,
  PROGRAM_MULTITASK_SCHEDULER,
  PROGRAM_SNAKE_GAME,
];

export const VRAM_PALETTE: Record<number, { hex: string; name: string }> = {
  0x00: { hex: '#080c12', name: 'Kapalı' },
  0x01: { hex: '#22d3ee', name: 'Cyan' },
  0x02: { hex: '#10b981', name: 'Yeşil' },
  0x03: { hex: '#f59e0b', name: 'Amber' },
  0x04: { hex: '#ef4444', name: 'Kırmızı' },
  0x05: { hex: '#f8fafc', name: 'Beyaz' },
  0x06: { hex: '#a855f7', name: 'Mor' },
  0x07: { hex: '#3b82f6', name: 'Mavi' },
};

export function getVramColor(val: number): string {
  return VRAM_PALETTE[val & 0x07]?.hex ?? '#22d3ee';
}

export interface ControlPinState {
  id: string;
  label: string;
  active: boolean;
  color: 'cyan' | 'amber' | 'emerald' | 'purple' | 'red';
  description: string;
}

export function deriveControlSignals(snapshot: EmulatorSnapshot): ControlPinState[] {
  const { cpu, recentTransactions } = snapshot;
  const lastTx = recentTransactions[0];
  const sameCycle = lastTx && lastTx.cycle === cpu.cycleCount;

  const isFetch = cpu.stage === 'DECODE' && sameCycle && lastTx.controlSignal === 'FETCH_OP';
  const isDecode = cpu.stage === 'EXECUTE' && sameCycle && lastTx.controlSignal === 'FETCH_ARG';

  const memRead = Boolean(
    sameCycle &&
      (lastTx.controlSignal === 'MEM_READ' ||
        lastTx.controlSignal === 'FETCH_OP' ||
        lastTx.controlSignal === 'FETCH_ARG')
  );
  const memWrite = Boolean(sameCycle && lastTx.controlSignal === 'MEM_WRITE');
  const regWrite = cpu.lastModifiedRegister !== null;
  const aluEn = cpu.alu.active;
  const irLoad = isFetch;
  const pcInc = isFetch || isDecode;
  const marLoad = memRead || memWrite;
  const haltSig = cpu.halted;

  return [
    {
      id: 'MEM_READ',
      label: 'MEM_READ',
      active: memRead,
      color: 'cyan',
      description: 'Bus okuma hattı etkin',
    },
    {
      id: 'MEM_WRITE',
      label: 'MEM_WRITE',
      active: memWrite,
      color: 'purple',
      description: 'Bus yazma hattı etkin',
    },
    {
      id: 'REG_WRITE',
      label: 'REG_WRITE',
      active: regWrite,
      color: 'emerald',
      description:
        cpu.lastModifiedRegister !== null
          ? `R${cpu.lastModifiedRegister} yazma izni açık`
          : 'Register yazma pasif',
    },
    {
      id: 'ALU_EN',
      label: 'ALU_EN',
      active: aluEn,
      color: 'amber',
      description: aluEn ? `ALU ${cpu.alu.op} devresi aktif` : 'ALU beklemede',
    },
    {
      id: 'IR_LOAD',
      label: 'IR_LOAD',
      active: irLoad,
      color: 'cyan',
      description: 'Opcode Instruction Register’a yükleniyor',
    },
    {
      id: 'PC_INC',
      label: 'PC_INC',
      active: pcInc,
      color: 'amber',
      description: 'Program Counter bir sonraki bayta artırıldı',
    },
    {
      id: 'MAR_LOAD',
      label: 'MAR_LOAD',
      active: marLoad,
      color: 'emerald',
      description: 'Adres yolu (MAR) kilitlendi',
    },
    {
      id: 'HALT_SIG',
      label: 'HALT_SIG',
      active: haltSig,
      color: 'red',
      description: haltSig ? 'İşlemci durduruldu' : 'Normal çalışma',
    },
  ];
}

const hex2 = (n: number) => `0x${(n & 0xff).toString(16).padStart(2, '0').toUpperCase()}`;
const hex4 = (n: number) => `0x${(n & 0xffff).toString(16).padStart(4, '0').toUpperCase()}`;

export function generateLiveTurkishExplanation(
  snapshot: EmulatorSnapshot,
  selectedId: SelectableComponentId
): string {
  const { cpu, recentTransactions } = snapshot;

  if (cpu.halted) {
    return 'Sistem durdu (HALT): Program tüm komutlarını tamamladı. Reset ile baştan çalıştırabilir (Disk verisi korunur!) veya aşağıdan başka bir program seçebilirsiniz.';
  }

  if (cpu.cycleCount === 0) {
    return `Hazır bekliyor: Sıradaki ilk komut ${hex4(cpu.PC)} adresindeki "${cpu.currentDecodedText}" (SP=${hex4(
      cpu.SP
    )}). Step veya Play ile başlatabilirsiniz.`;
  }

  const lastTx = recentTransactions[0];

  if (cpu.stage === 'DECODE') {
    return `Fetch aşaması tamamlandı: Control Unit, ${hex4(
      cpu.currentInstructionAddr
    )} adresinden ${hex2(cpu.IR)} opcode değerini çekti. Sıradaki adım: Decode (${cpu.currentDecodedText}).`;
  }

  if (cpu.stage === 'EXECUTE') {
    return `Decode aşaması tamamlandı: "${cpu.currentDecodedText}" komutu çözüldü ve operandlar okundu. Sıradaki saat darbesinde Execute aşaması çalışacak.`;
  }

  if (cpu.alu.active) {
    const opNames: Record<string, string> = {
      ADD: 'toplanıyor',
      SUB: 'çıkarılıyor',
      AND: 'VE (AND) işlemine sokuluyor',
      OR: 'VEYA (OR) işlemine sokuluyor',
      XOR: 'Özel VEYA (XOR) işlemine sokuluyor',
      CMP: 'karşılaştırılıyor',
      SHL: 'sola bit kaydırılıyor (SHL)',
      SHR: 'sağa bit kaydırılıyor (SHR)',
      NOT: 'tersleniyor (NOT)',
      INC: '1 artırılıyor (INC)',
      DEC: '1 azaltılıyor (DEC)',
    };
    const opText = opNames[cpu.alu.op] ?? 'işleniyor';
    const destText =
      cpu.lastModifiedRegister !== null
        ? `, sonuç R${cpu.lastModifiedRegister} yazmacına (${hex2(cpu.alu.result)} / ${cpu.alu.result}) yazıldı.`
        : `, bayraklar güncellendi (Z=${cpu.flags.Z ? 1 : 0}, C=${cpu.flags.C ? 1 : 0}, N=${cpu.flags.N ? 1 : 0}).`;

    return `Execute aşaması: ALU’da ${hex2(cpu.alu.inputA)} (${cpu.alu.inputA}) değeri ${opText}${destText}`;
  }

  if (lastTx && lastTx.type === 'WRITE') {
    if (lastTx.targetDevice === 'VRAM') {
      const colorName = VRAM_PALETTE[lastTx.data & 0x07]?.name ?? hex2(lastTx.data);
      const offset = lastTx.address - 0x0400;
      const col = offset & 0x0f;
      const row = (offset >> 4) & 0x0f;
      return `Execute aşaması: Mini GPU’da (${col}, ${row}) pikseli [${hex4(
        lastTx.address
      )}] için ${hex2(lastTx.data)} (${colorName}) rengi VRAM’e yazıldı.`;
    }
    if (lastTx.targetDevice === 'DISK') {
      return `Execute aşaması: Kalıcı Mini Disk [${hex4(
        lastTx.address
      )}] adresine ${hex2(lastTx.data)} (${lastTx.data}) yazıldı ve localStorage’a kaydedildi.`;
    }
    if (lastTx.targetDevice === 'AUDIO') {
      return `Execute aşaması: Piezo Buzzer [${hex4(lastTx.address)}] portuna ${hex2(
        lastTx.data
      )} yazıldı (${snapshot.audio.frequencyHz} Hz, ${snapshot.audio.durationMs} ms).`;
    }
    if (lastTx.targetDevice === 'DISPLAY') {
      if (lastTx.address >= 0x0800) {
        const ch =
          lastTx.data >= 0x20 && lastTx.data <= 0x7e
            ? `'${String.fromCharCode(lastTx.data)}'`
            : hex2(lastTx.data);
        return `Execute aşaması: 16×2 LCD [${hex4(lastTx.address)}] adresine ${ch} (${hex2(
          lastTx.data
        )}) karakteri yazıldı.`;
      }
      return `Execute aşaması: 7-Segment LED [${hex4(lastTx.address)}] portuna ${hex2(
        lastTx.data
      )} yazıldı (Skor: ${snapshot.display.sevenSegText}).`;
    }
    if (lastTx.address >= 0x0300 && lastTx.address <= 0x03ff) {
      return `Execute aşaması: Stack bölgesine [${hex4(lastTx.address)}] ${hex2(
        lastTx.data
      )} değeri PUSH edildi (Güncel SP=${hex4(cpu.SP)}).`;
    }
    return `Execute aşaması: ${hex2(lastTx.data)} (${lastTx.data}) verisi RAM’deki ${hex4(
      lastTx.address
    )} adresine yazıldı.`;
  }

  if (lastTx && lastTx.type === 'READ' && lastTx.controlSignal === 'MEM_READ') {
    if (lastTx.targetDevice === 'DISK') {
      return `Execute aşaması: Kalıcı Mini Disk [${hex4(
        lastTx.address
      )}] adresinden ${hex2(lastTx.data)} (${lastTx.data}) okundu.`;
    }
    if (lastTx.targetDevice === 'IO') {
      return `Execute aşaması: I/O Portu [${hex4(lastTx.address)}] üzerinden ${hex2(
        lastTx.data
      )} değeri okundu.`;
    }
    if (lastTx.address >= 0x0300 && lastTx.address <= 0x03ff) {
      return `Execute aşaması: Stack bölgesinden [${hex4(lastTx.address)}] ${hex2(
        lastTx.data
      )} değeri POP edildi (Güncel SP=${hex4(cpu.SP)}).`;
    }
    const regStr =
      cpu.lastModifiedRegister !== null ? `R${cpu.lastModifiedRegister}` : 'yazmaca';
    return `Execute aşaması: RAM [${hex4(lastTx.address)}] adresinden okunan ${hex2(
      lastTx.data
    )} (${lastTx.data}) değeri ${regStr} yazmacına yüklendi.`;
  }

  if (selectedId === 'DISK_SLOT') {
    const d = snapshot.disk;
    return `32 KB Mini-FS Disk (0x1000–0x8FFF) aktif: ${d.usedBytes} / ${d.totalBytes} B dolu (%${d.usagePercent}), ${d.files.length} dosya kayıtlı. Veriler tarayıcı yenilense bile korunur.`;
  }

  if (selectedId === 'DMA_SLOT') {
    return `DMA Denetleyici (0x0508–0x050C): Son komut ${snapshot.dma.lastCommand}, toplam ${snapshot.dma.totalBytesTransferred} byte donanımsal aktarım yapıldı.`;
  }

  if (lastTx && lastTx.controlSignal === 'MMU_FAULT') {
    return `MMU SEGFAULT! USER modundaki program korumalı [${hex4(
      lastTx.address
    )}] adresine yazmaya çalıştı; MMU işlemi engelledi ve Fault üretti!`;
  }

  if (lastTx && lastTx.controlSignal === 'PIPE_FLUSH') {
    return `PIPELINE FLUSH! Dallanma gerçekleştiği için boru hattındaki eski Fetch/Decode komutları temizlendi ve PC=${hex4(
      cpu.PC
    )} hedefinden yeniden dolduruluyor.`;
  }

  if (selectedId === 'MMU_SLOT') {
    return `MMU Bellek Koruması (${snapshot.mmu.enabled ? 'AÇIK' : 'KAPALI'}): Aktif mod ${
      snapshot.mmu.privilegeMode
    }, engellenen SEGFAULT sayısı: ${snapshot.mmu.faultCount}.`;
  }

  if (selectedId === 'PIPELINE_SLOT') {
    const p = cpu.pipeline;
    return `3 Aşamalı Pipeline (${p.enabled ? 'AÇIK' : 'KLASİK'}): IPC=${p.ipc.toFixed(
      2
    )}, Toplam Dallanma Temizliği (Flush)=${p.flushCount}.`;
  }

  if (lastTx && lastTx.controlSignal === 'ROM_WRITE_PROTECT') {
    return `Koruma Uyarısı (ROM_WRITE_PROTECT): Salt-okunur BIOS ROM [${hex4(
      lastTx.address
    )}] adresine yazma denemesi (${hex2(lastTx.data)}) donanım tarafından engellendi!`;
  }

  if (lastTx && lastTx.controlSignal === 'CACHE_HIT') {
    return `L1 CACHE HIT: [${hex4(lastTx.address)}] adresindeki ${hex2(
      lastTx.data
    )} verisi Ana RAM’e gitmeden doğrudan L1 Önbellekten okundu (İsabet: %${snapshot.cache.hitRate.toFixed(
      1
    )}).`;
  }

  if (lastTx && lastTx.controlSignal === 'CACHE_MISS') {
    return `L1 CACHE MISS: [${hex4(lastTx.address)}] verisi önbellekte bulunamadı; Tri-Bus üzerinden RAM’den çekilip L1 Cache satırına yüklendi.`;
  }

  if (selectedId === 'CACHE_SLOT') {
    return `Direct-Mapped L1 Cache (${snapshot.cache.enabled ? 'AÇIK' : 'KAPALI'}): ${
      snapshot.cache.hits
    } HIT, ${snapshot.cache.misses} MISS — İsabet Oranı: %${snapshot.cache.hitRate.toFixed(1)}.`;
  }

  if (selectedId === 'ROM_SLOT') {
    return `BIOS / Bootloader ROM (0x0900–0x09FF): POST donanım testi, LCD karşılama mesajı ve 0x0000 RAM yükleyicisi hazır (Engellenen yazma: ${snapshot.rom.writeViolationCount}).`;
  }

  if (selectedId === 'UART_SLOT') {
    return `UART Seri Port (0x0510–0x0513): TX=${snapshot.uart.txCount} byte, RX=${snapshot.uart.rxCount} byte, FIFO kuyruğunda ${snapshot.uart.rxQueueLength} karakter bekliyor.`;
  }

  if (selectedId === 'IRQ_SLOT') {
    return `Interrupt Controller (0x050D–0x050F): Global IRQ ${
      snapshot.irq.cpuInterruptsEnabled ? 'AÇIK (STI)' : 'KAPALI (CLI)'
    }, IVT=${hex4(snapshot.irq.vectorAddress)}, toplam ${snapshot.irq.totalIrqCount} kesme işlendi.`;
  }

  return `Execute aşaması tamamlandı: "${cpu.currentDecodedText}" yürütüldü. PC = ${hex4(
    cpu.PC
  )}, SP = ${hex4(cpu.SP)}.`;
}

export interface FullAdderSignals {
  a: 0 | 1;
  b: 0 | 1;
  cin: 0 | 1;
  xor1Out: 0 | 1;
  sumOut: 0 | 1;
  and1Out: 0 | 1;
  and2Out: 0 | 1;
  cout: 0 | 1;
}

export function computeFullAdderBit(aBit: number, bBit: number, cinBit: number): FullAdderSignals {
  const a = (aBit & 1) as 0 | 1;
  const b = (bBit & 1) as 0 | 1;
  const cin = (cinBit & 1) as 0 | 1;
  const xor1Out = (a ^ b) as 0 | 1;
  const sumOut = (xor1Out ^ cin) as 0 | 1;
  const and1Out = (xor1Out & cin) as 0 | 1;
  const and2Out = (a & b) as 0 | 1;
  const cout = (and1Out | and2Out) as 0 | 1;
  return { a, b, cin, xor1Out, sumOut, and1Out, and2Out, cout };
}
