import { DecodedInstruction } from './types';

/**
 * 8-bit Micro-Computer Instruction Set Architecture (ISA)
 * 16-bit adresleme kapasitesi (Faz 1'de 8-bit Zero-Page [0x00XX] ve 16-bit tam adresleme desteği)
 */
export enum Opcode {
  NOP    = 0x00, // 1 byte:  NOP
  LDI    = 0x01, // 3 bytes: LDI Rd, #imm8        -> [0x01, rd, imm8]
  LOAD   = 0x02, // 3 bytes: LOAD Rd, [addr8]     -> [0x02, rd, addr8] (Zero-page 0x0000-0x00FF)
  STORE  = 0x03, // 3 bytes: STORE Rs, [addr8]    -> [0x03, rs, addr8]
  MOV    = 0x04, // 3 bytes: MOV Rd, Rs           -> [0x04, rd, rs]
  LOAD16 = 0x05, // 4 bytes: LOAD16 Rd, [addr16]  -> [0x05, rd, lo, hi] (Genişletilebilir 16-bit MMIO/VRAM)
  STORE16= 0x06, // 4 bytes: STORE16 Rs, [addr16] -> [0x06, rs, lo, hi]
  STOREX = 0x07, // 3 bytes: STOREX Rs, [pageHi+Ridx] -> [0x07, pageHi, (rs << 4) | rIdx]
  LOADX  = 0x08, // 3 bytes: LOADX  Rd, [pageHi+Ridx] -> [0x08, pageHi, (rd << 4) | rIdx]
  LOADI  = 0x09, // 3 bytes: LOADI  Rd, [Rs] veya [Rhi:Rlo] -> [0x09, rd, rs] (high nibble=0 ise zero-page [Rs], >0 ise [(Rhi<<8)|Rlo])
  STOREI = 0x0a, // 3 bytes: STOREI Rs, [Rd] veya [Rhi:Rlo] -> [0x0a, rs, rd]

  // ALU 3-Operand Register Operations: OP Rd, Ra, Rb -> [opcode, rd, (ra << 4) | rb]
  ADD    = 0x10, // 3 bytes: ADD Rd, Ra, Rb
  SUB    = 0x11, // 3 bytes: SUB Rd, Ra, Rb
  AND    = 0x12, // 3 bytes: AND Rd, Ra, Rb
  OR     = 0x13, // 3 bytes: OR  Rd, Ra, Rb
  XOR    = 0x14, // 3 bytes: XOR Rd, Ra, Rb
  CMP    = 0x15, // 3 bytes: CMP Ra, Rb           -> [0x15, ra, rb]

  // Immediate & Unary/Shift ALU
  ADDI   = 0x16, // 3 bytes: ADDI Rd, #imm8       -> [0x16, rd, imm8]
  SUBI   = 0x17, // 3 bytes: SUBI Rd, #imm8       -> [0x17, rd, imm8]
  CMPI   = 0x18, // 3 bytes: CMPI Ra, #imm8       -> [0x18, ra, imm8]
  SHL    = 0x19, // 3 bytes: SHL  Rd, #imm8       -> [0x19, rd, imm8] (bit7=1 ise Rs ile kaydırma)
  SHR    = 0x1a, // 3 bytes: SHR  Rd, #imm8       -> [0x1a, rd, imm8]
  NOT    = 0x1b, // 2 bytes: NOT  Rd              -> [0x1b, rd]
  INC    = 0x1c, // 2 bytes: INC  Rd              -> [0x1c, rd]
  DEC    = 0x1d, // 2 bytes: DEC  Rd              -> [0x1d, rd]

  // Branch / Control Flow
  JMP    = 0x20, // 2 bytes: JMP addr8            -> [0x20, addr8]
  JZ     = 0x21, // 2 bytes: JZ  addr8            -> [0x21, addr8]
  JNZ    = 0x22, // 2 bytes: JNZ addr8            -> [0x22, addr8]
  JC     = 0x23, // 2 bytes: JC  addr8            -> [0x23, addr8]
  JN     = 0x24, // 2 bytes: JN  addr8            -> [0x24, addr8]
  JMP16  = 0x25, // 3 bytes: JMP16 addr16         -> [0x25, lo, hi]
  JZ16   = 0x26, // 3 bytes: JZ16  addr16         -> [0x26, lo, hi]
  JNZ16  = 0x27, // 3 bytes: JNZ16 addr16         -> [0x27, lo, hi]
  JC16   = 0x28, // 3 bytes: JC16  addr16         -> [0x28, lo, hi]
  JN16   = 0x29, // 3 bytes: JN16  addr16         -> [0x29, lo, hi]

  // Stack & Subroutines (SP: 0x03FF -> 0x0300)
  PUSH   = 0x30, // 2 bytes: PUSH Rs              -> [0x30, rs]
  POP    = 0x31, // 2 bytes: POP  Rd              -> [0x31, rd]
  CALL   = 0x32, // 3 bytes: CALL addr16          -> [0x32, lo, hi]
  RET    = 0x33, // 1 byte:  RET                  -> [0x33]
  CLI    = 0x34, // 1 byte:  CLI (Clear Interrupts)
  STI    = 0x35, // 1 byte:  STI (Set Interrupts)
  IRET   = 0x36, // 1 byte:  IRET (Return from Interrupt: POP Flags & PC, STI)
  UMODE  = 0x37, // 1 byte:  UMODE (Switch CPU Privilege Mode to USER)
  SYSCALL= 0x38, // 2 bytes: SYSCALL [imm8] -> [0x38, imm8] (imm8=0 ise servis kodu R0'dan alınır)

  HALT   = 0xff, // 1 byte:  HALT
}

export interface InstructionSpec {
  mnemonic: string;
  length: number;
}

export const INSTRUCTION_SPECS: Record<number, InstructionSpec> = {
  [Opcode.NOP]:     { mnemonic: 'NOP',     length: 1 },
  [Opcode.LDI]:     { mnemonic: 'LDI',     length: 3 },
  [Opcode.LOAD]:    { mnemonic: 'LOAD',    length: 3 },
  [Opcode.STORE]:   { mnemonic: 'STORE',   length: 3 },
  [Opcode.MOV]:     { mnemonic: 'MOV',     length: 3 },
  [Opcode.LOAD16]:  { mnemonic: 'LOAD16',  length: 4 },
  [Opcode.STORE16]: { mnemonic: 'STORE16', length: 4 },
  [Opcode.STOREX]:  { mnemonic: 'STOREX',  length: 3 },
  [Opcode.LOADX]:   { mnemonic: 'LOADX',   length: 3 },
  [Opcode.LOADI]:   { mnemonic: 'LOAD',    length: 3 },
  [Opcode.STOREI]:  { mnemonic: 'STORE',   length: 3 },
  [Opcode.ADD]:     { mnemonic: 'ADD',     length: 3 },
  [Opcode.SUB]:     { mnemonic: 'SUB',     length: 3 },
  [Opcode.AND]:     { mnemonic: 'AND',     length: 3 },
  [Opcode.OR]:      { mnemonic: 'OR',      length: 3 },
  [Opcode.XOR]:     { mnemonic: 'XOR',     length: 3 },
  [Opcode.CMP]:     { mnemonic: 'CMP',     length: 3 },
  [Opcode.ADDI]:    { mnemonic: 'ADDI',    length: 3 },
  [Opcode.SUBI]:    { mnemonic: 'SUBI',    length: 3 },
  [Opcode.CMPI]:    { mnemonic: 'CMPI',    length: 3 },
  [Opcode.SHL]:     { mnemonic: 'SHL',     length: 3 },
  [Opcode.SHR]:     { mnemonic: 'SHR',     length: 3 },
  [Opcode.NOT]:     { mnemonic: 'NOT',     length: 2 },
  [Opcode.INC]:     { mnemonic: 'INC',     length: 2 },
  [Opcode.DEC]:     { mnemonic: 'DEC',     length: 2 },
  [Opcode.JMP]:     { mnemonic: 'JMP',     length: 2 },
  [Opcode.JZ]:      { mnemonic: 'JZ',      length: 2 },
  [Opcode.JNZ]:     { mnemonic: 'JNZ',     length: 2 },
  [Opcode.JC]:      { mnemonic: 'JC',      length: 2 },
  [Opcode.JN]:      { mnemonic: 'JN',      length: 2 },
  [Opcode.JMP16]:   { mnemonic: 'JMP',     length: 3 },
  [Opcode.JZ16]:    { mnemonic: 'JZ',      length: 3 },
  [Opcode.JNZ16]:   { mnemonic: 'JNZ',     length: 3 },
  [Opcode.JC16]:    { mnemonic: 'JC',      length: 3 },
  [Opcode.JN16]:    { mnemonic: 'JN',      length: 3 },
  [Opcode.PUSH]:    { mnemonic: 'PUSH',    length: 2 },
  [Opcode.POP]:     { mnemonic: 'POP',     length: 2 },
  [Opcode.CALL]:    { mnemonic: 'CALL',    length: 3 },
  [Opcode.RET]:     { mnemonic: 'RET',     length: 1 },
  [Opcode.CLI]:     { mnemonic: 'CLI',     length: 1 },
  [Opcode.STI]:     { mnemonic: 'STI',     length: 1 },
  [Opcode.IRET]:    { mnemonic: 'IRET',    length: 1 },
  [Opcode.UMODE]:   { mnemonic: 'UMODE',   length: 1 },
  [Opcode.SYSCALL]: { mnemonic: 'SYSCALL', length: 2 },
  [Opcode.HALT]:    { mnemonic: 'HALT',    length: 1 },
};

const hex2 = (n: number) => `0x${(n & 0xff).toString(16).padStart(2, '0').toUpperCase()}`;
const hex4 = (n: number) => `0x${(n & 0xffff).toString(16).padStart(4, '0').toUpperCase()}`;
const regName = (r: number) => `R${r & 0x07}`;

export function decodeInstructionAt(
  peekByte: (addr: number) => number,
  address: number
): DecodedInstruction {
  const opcode = peekByte(address);
  const spec = INSTRUCTION_SPECS[opcode];

  if (!spec) {
    return {
      address,
      opcode,
      mnemonic: 'DB',
      length: 1,
      rawBytes: [opcode],
      formatted: `DB ${hex2(opcode)}`,
    };
  }

  const rawBytes: number[] = [];
  for (let i = 0; i < spec.length; i++) {
    rawBytes.push(peekByte(address + i));
  }

  let formatted = spec.mnemonic;

  switch (opcode) {
    case Opcode.NOP:
    case Opcode.RET:
    case Opcode.CLI:
    case Opcode.STI:
    case Opcode.IRET:
    case Opcode.UMODE:
    case Opcode.HALT:
      formatted = spec.mnemonic;
      break;
    case Opcode.LDI:
      formatted = `LDI ${regName(rawBytes[1])}, ${hex2(rawBytes[2])}`;
      break;
    case Opcode.LOAD:
      formatted = `LOAD ${regName(rawBytes[1])}, [${hex2(rawBytes[2])}]`;
      break;
    case Opcode.STORE:
      formatted = `STORE ${regName(rawBytes[1])}, [${hex2(rawBytes[2])}]`;
      break;
    case Opcode.MOV:
      formatted = `MOV ${regName(rawBytes[1])}, ${regName(rawBytes[2])}`;
      break;
    case Opcode.LOAD16: {
      const addr16 = rawBytes[2] | (rawBytes[3] << 8);
      formatted = `LOAD16 ${regName(rawBytes[1])}, [${hex4(addr16)}]`;
      break;
    }
    case Opcode.STORE16: {
      const addr16 = rawBytes[2] | (rawBytes[3] << 8);
      formatted = `STORE16 ${regName(rawBytes[1])}, [${hex4(addr16)}]`;
      break;
    }
    case Opcode.STOREX: {
      const pageBase = (rawBytes[1] & 0xff) << 8;
      const rs = (rawBytes[2] >> 4) & 0x07;
      const rIdx = rawBytes[2] & 0x07;
      formatted = `STOREX ${regName(rs)}, [${hex4(pageBase)}+${regName(rIdx)}]`;
      break;
    }
    case Opcode.LOADX: {
      const pageBase = (rawBytes[1] & 0xff) << 8;
      const rd = (rawBytes[2] >> 4) & 0x07;
      const rIdx = rawBytes[2] & 0x07;
      formatted = `LOADX ${regName(rd)}, [${hex4(pageBase)}+${regName(rIdx)}]`;
      break;
    }
    case Opcode.LOADI: {
      const rd = rawBytes[1] & 0x07;
      const ptrSpec = rawBytes[2];
      const usePair = (ptrSpec & 0x80) !== 0;
      if (usePair) {
        const rHi = (ptrSpec >> 4) & 0x07;
        const rLo = ptrSpec & 0x07;
        formatted = `LOAD ${regName(rd)}, [${regName(rHi)}:${regName(rLo)}]`;
      } else {
        formatted = `LOAD ${regName(rd)}, [${regName(ptrSpec & 0x07)}]`;
      }
      break;
    }
    case Opcode.STOREI: {
      const rs = rawBytes[1] & 0x07;
      const ptrSpec = rawBytes[2];
      const usePair = (ptrSpec & 0x80) !== 0;
      if (usePair) {
        const rHi = (ptrSpec >> 4) & 0x07;
        const rLo = ptrSpec & 0x07;
        formatted = `STORE ${regName(rs)}, [${regName(rHi)}:${regName(rLo)}]`;
      } else {
        formatted = `STORE ${regName(rs)}, [${regName(ptrSpec & 0x07)}]`;
      }
      break;
    }
    case Opcode.ADD:
    case Opcode.SUB:
    case Opcode.AND:
    case Opcode.OR:
    case Opcode.XOR: {
      const rd = rawBytes[1] & 0x07;
      const ra = (rawBytes[2] >> 4) & 0x07;
      const rb = rawBytes[2] & 0x07;
      formatted = `${spec.mnemonic} ${regName(rd)}, ${regName(ra)}, ${regName(rb)}`;
      break;
    }
    case Opcode.CMP:
      formatted = `CMP ${regName(rawBytes[1])}, ${regName(rawBytes[2])}`;
      break;
    case Opcode.ADDI:
    case Opcode.SUBI:
    case Opcode.CMPI:
      formatted = `${spec.mnemonic} ${regName(rawBytes[1])}, ${hex2(rawBytes[2])}`;
      break;
    case Opcode.SHL:
    case Opcode.SHR: {
      const rd = rawBytes[1] & 0x07;
      const arg = rawBytes[2];
      if ((arg & 0x80) !== 0) {
        formatted = `${spec.mnemonic} ${regName(rd)}, ${regName(arg & 0x07)}`;
      } else {
        formatted = `${spec.mnemonic} ${regName(rd)}, ${arg & 0x07}`;
      }
      break;
    }
    case Opcode.NOT:
    case Opcode.INC:
    case Opcode.DEC:
      formatted = `${spec.mnemonic} ${regName(rawBytes[1])}`;
      break;
    case Opcode.JMP:
    case Opcode.JZ:
    case Opcode.JNZ:
    case Opcode.JC:
    case Opcode.JN:
      formatted = `${spec.mnemonic} ${hex2(rawBytes[1])}`;
      break;
    case Opcode.JMP16:
    case Opcode.JZ16:
    case Opcode.JNZ16:
    case Opcode.JC16:
    case Opcode.JN16:
    case Opcode.CALL: {
      const addr16 = rawBytes[1] | (rawBytes[2] << 8);
      formatted = `${spec.mnemonic} ${hex4(addr16)}`;
      break;
    }
    case Opcode.PUSH:
    case Opcode.POP:
      formatted = `${spec.mnemonic} ${regName(rawBytes[1])}`;
      break;
    case Opcode.SYSCALL:
      formatted =
        rawBytes[1] === 0
          ? 'SYSCALL (R0)'
          : `SYSCALL ${rawBytes[1]}`;
      break;
  }

  return {
    address,
    opcode,
    mnemonic: spec.mnemonic,
    length: spec.length,
    rawBytes,
    formatted,
  };
}

/**
 * Belirtilen bellek aralığını disassemble eder.
 */
export function disassembleRange(
  peekByte: (addr: number) => number,
  startAddr = 0x0000,
  maxBytes = 0x0024
): DecodedInstruction[] {
  const list: DecodedInstruction[] = [];
  let addr = startAddr;
  const end = startAddr + maxBytes;

  while (addr < end) {
    const inst = decodeInstructionAt(peekByte, addr);
    list.push(inst);
    addr += inst.length;
  }
  return list;
}

export interface PresetProgram {
  id: string;
  name: string;
  description: string;
  codeOffset: number;
  codeBytes: number[];
  dataInitializer: Array<{ address: number; value: number; label?: string }>;
  disassemblyEnd: number;
}

/**
 * Varsayılan ön yüklü program:
 * Bellekten (0x20 ve 0x21) iki sayıyı R1 ve R2'ye okur, ALU'da toplar (R3 = R1 + R2),
 * sonucu 0x22 adresine yazar, ardından farklarını ve XOR değerini hesaplayıp HALT eder.
 */
export const DEFAULT_ADDITION_PROGRAM: PresetProgram = {
  id: 'add-two-numbers',
  name: 'Memory Addition & Bitwise Demo',
  description:
    '0x20 (28) ve 0x21 (14) adreslerindeki iki sayıyı okur, R3 = R1 + R2 toplamını [0x22] adresine yazar.',
  codeOffset: 0x0000,
  codeBytes: [
    // 0x00: LOAD R1, [0x20]
    Opcode.LOAD, 0x01, 0x20,
    // 0x03: LOAD R2, [0x21]
    Opcode.LOAD, 0x02, 0x21,
    // 0x06: ADD R3, R1, R2   (ra=1, rb=2 -> 0x12)
    Opcode.ADD,  0x03, 0x12,
    // 0x09: STORE R3, [0x22]
    Opcode.STORE, 0x03, 0x22,
    // 0x0C: SUB R4, R1, R2
    Opcode.SUB,  0x04, 0x12,
    // 0x0F: STORE R4, [0x23]
    Opcode.STORE, 0x04, 0x23,
    // 0x12: XOR R5, R1, R2
    Opcode.XOR,  0x05, 0x12,
    // 0x15: HALT
    Opcode.HALT,
  ],
  dataInitializer: [
    { address: 0x0020, value: 0x1c, label: 'Operand A (28)' },
    { address: 0x0021, value: 0x0e, label: 'Operand B (14)' },
    { address: 0x0022, value: 0x00, label: 'Sum Output' },
    { address: 0x0023, value: 0x00, label: 'Diff Output' },
  ],
  disassemblyEnd: 0x0018,
};

/**
 * İkinci hazır örnek program: Fibonacci Serisi Hesaplayıcı (Döngü, Dallanma ve Register transferi testi)
 */
export const FIBONACCI_PROGRAM: PresetProgram = {
  id: 'fibonacci-loop',
  name: 'Fibonacci Sequence Generator',
  description:
    'R1 ve R2 ile Fibonacci sayılarını üretir, CMP ve JNZ kullanarak döngü çalıştırır ve [0x30] adresine son değeri yazar.',
  codeOffset: 0x0000,
  codeBytes: [
    // 0x00: LDI R1, 0x01
    Opcode.LDI, 0x01, 0x01,
    // 0x03: LDI R2, 0x01
    Opcode.LDI, 0x02, 0x01,
    // 0x06: LDI R6, 0x05     (Counter = 5 iterasyon)
    Opcode.LDI, 0x06, 0x05,
    // 0x09 (LOOP): ADD R3, R1, R2
    Opcode.ADD, 0x03, 0x12,
    // 0x0C: MOV R1, R2
    Opcode.MOV, 0x01, 0x02,
    // 0x0F: MOV R2, R3
    Opcode.MOV, 0x02, 0x03,
    // 0x12: SUBI R6, 0x01
    Opcode.SUBI, 0x06, 0x01,
    // 0x15: JNZ 0x09
    Opcode.JNZ, 0x09,
    // 0x17: STORE R3, [0x30]
    Opcode.STORE, 0x03, 0x30,
    // 0x1A: HALT
    Opcode.HALT,
  ],
  dataInitializer: [
    { address: 0x0030, value: 0x00, label: 'Fib Result' },
  ],
  disassemblyEnd: 0x001c,
};

export const PRESET_PROGRAMS: PresetProgram[] = [
  DEFAULT_ADDITION_PROGRAM,
  FIBONACCI_PROGRAM,
];
