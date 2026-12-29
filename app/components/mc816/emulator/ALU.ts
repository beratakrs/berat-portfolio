import { ALUOp, ALUState, CPUFlags } from './types';

export interface ALUResult {
  result: number;
  flags: CPUFlags;
  writeBack: boolean;
}

/**
 * 8-bit Aritmetik ve Mantık Birimi (ALU).
 * ADD, SUB, AND, OR, XOR ve CMP işlemlerini gerçekleştirir, Z/C/N bayraklarını üretir.
 */
export class ALU {
  private lastState: ALUState = {
    op: 'NONE',
    inputA: 0,
    inputB: 0,
    result: 0,
    flagsOut: { Z: false, C: false, N: false, V: false },
    active: false,
  };

  public execute(op: ALUOp, a: number, b: number): ALUResult {
    const valA = a & 0xff;
    const valB = b & 0xff;

    let raw = 0;
    let carry = false;
    let overflow = false;
    let writeBack = true;

    switch (op) {
      case 'ADD': {
        raw = valA + valB;
        carry = raw > 0xff;
        const res8 = raw & 0xff;
        // Signed 8-bit overflow: A ve B aynı işaretli, sonuç farklı işaretli
        overflow = (((~(valA ^ valB)) & (valA ^ res8)) & 0x80) !== 0;
        break;
      }
      case 'SUB': {
        raw = valA - valB;
        carry = valA < valB; // Borrow / unsigned underflow
        const res8 = raw & 0xff;
        // Signed 8-bit sub overflow: A ve B farklı işaretli, sonuç B ile aynı işaretli
        overflow = (((valA ^ valB) & (valA ^ res8)) & 0x80) !== 0;
        break;
      }
      case 'CMP': {
        raw = valA - valB;
        carry = valA < valB;
        const res8 = raw & 0xff;
        overflow = (((valA ^ valB) & (valA ^ res8)) & 0x80) !== 0;
        writeBack = false; // CMP sadece flag günceller, hedef register'ı değiştirmez
        break;
      }
      case 'AND': {
        raw = valA & valB;
        carry = false;
        break;
      }
      case 'OR': {
        raw = valA | valB;
        carry = false;
        break;
      }
      case 'XOR': {
        raw = valA ^ valB;
        carry = false;
        break;
      }
      case 'SHL': {
        const shift = valB & 0x07;
        if (shift === 0) {
          raw = valA;
          carry = false;
        } else {
          raw = valA << shift;
          carry = ((valA >> (8 - shift)) & 1) === 1;
        }
        break;
      }
      case 'SHR': {
        const shift = valB & 0x07;
        if (shift === 0) {
          raw = valA;
          carry = false;
        } else {
          raw = valA >>> shift;
          carry = ((valA >>> (shift - 1)) & 1) === 1;
        }
        break;
      }
      case 'NOT': {
        raw = (~valA) & 0xff;
        carry = false;
        break;
      }
      case 'INC': {
        raw = valA + 1;
        carry = raw > 0xff;
        overflow = valA === 0x7f; // +127 + 1 = -128 (0x80)
        break;
      }
      case 'DEC': {
        raw = valA - 1;
        carry = valA === 0;
        overflow = valA === 0x80; // -128 - 1 = +127 (0x7F)
        break;
      }
      case 'NONE':
      default: {
        raw = valA;
        carry = false;
        overflow = false;
        writeBack = false;
        break;
      }
    }

    const result = raw & 0xff;
    const flags: CPUFlags = {
      Z: result === 0,
      C: carry,
      N: (result & 0x80) !== 0,
      V: overflow,
    };

    this.lastState = {
      op,
      inputA: valA,
      inputB: valB,
      result,
      flagsOut: { ...flags },
      active: op !== 'NONE',
    };

    return { result, flags, writeBack };
  }

  public setIdle(): void {
    this.lastState = {
      ...this.lastState,
      active: false,
    };
  }

  public reset(): void {
    this.lastState = {
      op: 'NONE',
      inputA: 0,
      inputB: 0,
      result: 0,
      flagsOut: { Z: false, C: false, N: false, V: false },
      active: false,
    };
  }

  public getState(): ALUState {
    return {
      ...this.lastState,
      flagsOut: { ...this.lastState.flagsOut },
    };
  }
}
