import { Opcode } from './ISA';

export interface AssemblyError {
  line: number; // 1-tabanlı satır numarası
  message: string;
}

export interface AssemblyResult {
  success: boolean;
  bytes: Uint8Array;
  codeSize: number;
  startAddress: number;
  endAddress: number;
  symbols: Record<string, number>;
  addressToLine: Record<number, number>;
  lineToAddress: Record<number, number>;
  errors: AssemblyError[];
}

interface ParsedStatement {
  line: number;
  mnemonic: string;
  operands: string[];
  address: number;
  size: number;
}

const MAX_CODE_ADDRESS = 0x02ff; // 0x0000 - 0x02FF (0x0300 - 0x03FF Stack için ayrılmış)

const REG_REGEX = /^R([0-7])$/i;

function parseRegister(token: string): number | null {
  const m = token.trim().match(REG_REGEX);
  if (!m) return null;
  return parseInt(m[1], 10);
}

/**
 * Sayısal literal veya etiket değerini çözer.
 * Desteklenen formatlar: Hex (0x1A), Binary (0b1010), Decimal (26), Karakter ('W'), Etiket (LOOP).
 */
function parseNumberLiteral(token: string): number | null {
  let raw = token.trim();
  if (raw.startsWith('#')) {
    raw = raw.slice(1).trim();
  }

  // Tek karakter literal: 'W', '0', ' '
  if (raw.length === 3 && raw.startsWith("'") && raw.endsWith("'")) {
    return raw.charCodeAt(1) & 0xff;
  }

  // Hex: 0x1A
  if (/^0x[0-9a-f]+$/i.test(raw)) {
    return parseInt(raw.slice(2), 16);
  }

  // Binary: 0b1010
  if (/^0b[01_]+$/i.test(raw)) {
    return parseInt(raw.slice(2).replace(/_/g, ''), 2);
  }

  // Decimal: 26 veya -1
  if (/^-?\d+$/.test(raw)) {
    return parseInt(raw, 10);
  }

  return null;
}

function resolveValue(
  token: string,
  symbols: Record<string, number>
): { value: number } | { error: string } {
  const lit = parseNumberLiteral(token);
  if (lit !== null) {
    return { value: lit };
  }
  const symKey = token.trim().toUpperCase();
  if (symKey in symbols) {
    return { value: symbols[symKey] };
  }
  return { error: `Tanımsız etiket veya geçersiz sayı '${token.trim()}'` };
}

/**
 * Tek karakter literal (' ') içindeki virgülleri bozmadan operandları ayırır.
 */
function splitOperands(rest: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < rest.length; i++) {
    const ch = rest[i];
    if (ch === "'") {
      inQuotes = !inQuotes;
      current += ch;
    } else if (ch === ',' && !inQuotes) {
      if (current.trim().length > 0) {
        result.push(current.trim());
      }
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0) {
    result.push(current.trim());
  }
  return result;
}

/**
 * Satırdan ';' ile başlayan yorumları (tek tırnak içi hariç) temizler.
 */
function stripComment(line: string): string {
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "'") {
      inQuotes = !inQuotes;
    } else if (ch === ';' && !inQuotes) {
      return line.slice(0, i);
    }
  }
  return line;
}

/**
 * Köşeli parantez içindeki bellek operandını çözümler:
 *  - [Rs] -> indirect zero-page
 *  - [Rhi:Rlo] -> indirect 16-bit register pair
 *  - [0x0400+R4] -> indexed page+register
 *  - [0x0400] / [LABEL] -> direct 8-bit or 16-bit
 */
type MemOperand =
  | { kind: 'INDIRECT_REG'; reg: number }
  | { kind: 'INDIRECT_PAIR'; rHi: number; rLo: number }
  | { kind: 'INDEXED_PAGE'; pageToken: string; rIdx: number }
  | { kind: 'DIRECT'; addrToken: string };

function parseMemoryOperand(raw: string): MemOperand | { error: string } {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('[') || !trimmed.endsWith(']')) {
    return { error: `Bellek adresi köşeli parantez içinde olmalı: '${trimmed}'` };
  }
  const inner = trimmed.slice(1, -1).trim();

  // [R6:R5] 16-bit register çifti
  if (inner.includes(':')) {
    const parts = inner.split(':').map((s) => s.trim());
    if (parts.length !== 2) {
      return { error: `Geçersiz 16-bit register pointer '${trimmed}'` };
    }
    const rHi = parseRegister(parts[0]);
    const rLo = parseRegister(parts[1]);
    if (rHi === null || rLo === null) {
      return { error: `Pointer için geçersiz register '${trimmed}' (R0-R7 arası olmalı)` };
    }
    return { kind: 'INDIRECT_PAIR', rHi, rLo };
  }

  // [0x0400+R4] sayfalı indeksli adresleme
  if (inner.includes('+')) {
    const parts = inner.split('+').map((s) => s.trim());
    if (parts.length !== 2) {
      return { error: `Geçersiz indeksli adres '${trimmed}'` };
    }
    const rIdx = parseRegister(parts[1]);
    if (rIdx === null) {
      return { error: `İndeks registerı geçersiz '${parts[1]}' (R0-R7 arası olmalı)` };
    }
    return { kind: 'INDEXED_PAGE', pageToken: parts[0], rIdx };
  }

  // [R4] tek register indirekt
  const singleReg = parseRegister(inner);
  if (singleReg !== null) {
    return { kind: 'INDIRECT_REG', reg: singleReg };
  }

  // Doğrudan sabit adres veya etiket [0x20] / [0x0500] / [VAR]
  return { kind: 'DIRECT', addrToken: inner };
}

/**
 * Bir komutun Pass 1 aşamasında RAM'de kaç byte yer kaplayacağını belirler.
 */
function estimateInstructionSize(
  mnemonic: string,
  operands: string[]
): { size: number } | { error: string } {
  switch (mnemonic) {
    case 'NOP':
    case 'RET':
    case 'CLI':
    case 'STI':
    case 'IRET':
    case 'UMODE':
    case 'HALT':
      return { size: 1 };

    case 'SYSCALL':
      if (operands.length > 1) {
        return { error: `'SYSCALL' en fazla 1 servis numarası alabilir` };
      }
      return { size: 2 };

    case 'NOT':
    case 'INC':
    case 'DEC':
    case 'PUSH':
    case 'POP':
      if (operands.length !== 1) {
        return { error: `'${mnemonic}' komutu 1 operand gerektirir` };
      }
      return { size: 2 };

    case 'LDI':
    case 'MOV':
    case 'ADD':
    case 'SUB':
    case 'AND':
    case 'OR':
    case 'XOR':
    case 'ADDI':
    case 'SUBI':
    case 'CMP':
    case 'CMPI':
    case 'SHL':
    case 'SHR':
    case 'LOADI':
    case 'STOREI':
    case 'LOADX':
    case 'STOREX':
      if (operands.length < 2) {
        return { error: `'${mnemonic}' komutu için eksik operand` };
      }
      return { size: 3 };

    case 'LOAD16':
    case 'STORE16':
      if (operands.length !== 2) {
        return { error: `'${mnemonic}' komutu 2 operand gerektirir` };
      }
      return { size: 4 };

    case 'LOAD':
    case 'STORE': {
      if (operands.length !== 2) {
        return { error: `'${mnemonic}' komutu 2 operand gerektirir` };
      }
      const mem = parseMemoryOperand(operands[1]);
      if ('error' in mem) return { error: mem.error };
      if (mem.kind === 'DIRECT') {
        const lit = parseNumberLiteral(mem.addrToken);
        // 8-bit sabit adres ise 3 byte (LOAD/STORE), 16-bit adres veya etiket ise 4 byte (LOAD16/STORE16)
        if (lit !== null && lit >= 0 && lit <= 0xff) {
          return { size: 3 };
        }
        return { size: 4 };
      }
      return { size: 3 };
    }

    case 'CALL':
    case 'JMP16':
    case 'JZ16':
    case 'JNZ16':
    case 'JC16':
    case 'JN16':
      if (operands.length !== 1) {
        return { error: `'${mnemonic}' komutu 1 hedef adres/etiket gerektirir` };
      }
      return { size: 3 };

    case 'JMP':
    case 'JZ':
    case 'JNZ':
    case 'JC':
    case 'JN': {
      if (operands.length !== 1) {
        return { error: `'${mnemonic}' komutu 1 hedef adres/etiket gerektirir` };
      }
      const lit = parseNumberLiteral(operands[0]);
      // Sabit 8-bit adres ise 2 byte, etiket veya >0xFF ise her zaman güvenli 3 byte (16-bit dallanma)
      if (lit !== null && lit >= 0 && lit <= 0xff) {
        return { size: 2 };
      }
      return { size: 3 };
    }

    case '.BYTE':
    case '.DATA':
      if (operands.length === 0) {
        return { error: `'${mnemonic}' direktifi en az 1 değer gerektirir` };
      }
      return { size: operands.length };

    default:
      return { error: `Bilinmeyen komut '${mnemonic}'` };
  }
}

/**
 * İki Geçişli (Two-Pass) Saf TypeScript Assembler
 */
export function assemble(sourceCode: string): AssemblyResult {
  const lines = sourceCode.split(/\r?\n/);
  const symbols: Record<string, number> = {};
  const statements: ParsedStatement[] = [];
  const errors: AssemblyError[] = [];

  // =========================================================================
  // PASS 1: Yorum/boş satır temizleme, etiket tablosu (Symbol Table) & boyutlar
  // =========================================================================
  let loc = 0x0000;
  let firstCodeAddr: number | null = null;

  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    let cleaned = stripComment(lines[i]).trim();
    if (!cleaned) continue;

    // Satır başındaki etiketleri topla (ör: "LOOP:" veya "LOOP: ADD R1, R2, R3")
    while (true) {
      const labelMatch = cleaned.match(/^([A-Za-z_][A-Za-z0-9_]*):(.*)$/);
      if (!labelMatch) break;
      const labelName = labelMatch[1].toUpperCase();
      if (labelName in symbols) {
        errors.push({
          line: lineNum,
          message: `Etiket '${labelName}' zaten tanımlanmış`,
        });
      } else {
        symbols[labelName] = loc;
      }
      cleaned = labelMatch[2].trim();
    }

    if (!cleaned) continue;

    // İlk token (komut veya direktif) ve kalan operandlar
    const firstSpace = cleaned.search(/\s/);
    const mnemonic = (
      firstSpace === -1 ? cleaned : cleaned.slice(0, firstSpace)
    ).toUpperCase();
    const rest = firstSpace === -1 ? '' : cleaned.slice(firstSpace + 1).trim();
    const operands = rest ? splitOperands(rest) : [];

    // .org direktifi
    if (mnemonic === '.ORG') {
      if (operands.length !== 1) {
        errors.push({ line: lineNum, message: `.org direktifi 1 adres gerektirir` });
        continue;
      }
      const orgVal = parseNumberLiteral(operands[0]);
      if (orgVal === null || orgVal < 0 || orgVal > MAX_CODE_ADDRESS) {
        errors.push({
          line: lineNum,
          message: `Geçersiz .org adresi '${operands[0]}' (0x0000 - 0x02FF arası olmalı)`,
        });
        continue;
      }
      loc = orgVal;
      continue;
    }

    const sizeRes = estimateInstructionSize(mnemonic, operands);
    if ('error' in sizeRes) {
      errors.push({ line: lineNum, message: sizeRes.error });
      continue;
    }

    if (loc + sizeRes.size - 1 > MAX_CODE_ADDRESS) {
      errors.push({
        line: lineNum,
        message: `RAM kod sınırı aşıldı (0x0000 - 0x02FF; 0x0300 sonrası Stack alanıdır)`,
      });
      continue;
    }

    if (firstCodeAddr === null && mnemonic !== '.BYTE' && mnemonic !== '.DATA') {
      firstCodeAddr = loc;
    }

    statements.push({
      line: lineNum,
      mnemonic,
      operands,
      address: loc,
      size: sizeRes.size,
    });

    loc += sizeRes.size;
  }

  // =========================================================================
  // PASS 2: Sembol çözme, Bytecode üretimi ve Source Map oluşturma
  // =========================================================================
  const ramImage = new Uint8Array(MAX_CODE_ADDRESS + 1);
  const addressToLine: Record<number, number> = {};
  const lineToAddress: Record<number, number> = {};
  let totalBytes = 0;
  let maxEndAddress = 0;

  const requireReg = (tok: string, line: number): number | null => {
    const r = parseRegister(tok);
    if (r === null) {
      errors.push({
        line,
        message: `Geçersiz register '${tok}' (R0-R7 arası olmalı)`,
      });
    }
    return r;
  };

  for (const st of statements) {
    const { line, mnemonic, operands, address, size } = st;
    const emitted: number[] = [];

    switch (mnemonic) {
      case 'NOP':
        emitted.push(Opcode.NOP);
        break;
      case 'RET':
        emitted.push(Opcode.RET);
        break;
      case 'CLI':
        emitted.push(Opcode.CLI);
        break;
      case 'STI':
        emitted.push(Opcode.STI);
        break;
      case 'IRET':
        emitted.push(Opcode.IRET);
        break;
      case 'UMODE':
        emitted.push(Opcode.UMODE);
        break;
      case 'SYSCALL': {
        if (operands.length === 0) {
          emitted.push(Opcode.SYSCALL, 0x00);
        } else {
          const svc = resolveValue(operands[0], symbols);
          if ('error' in svc) {
            errors.push({ line, message: svc.error });
          } else {
            emitted.push(Opcode.SYSCALL, svc.value & 0xff);
          }
        }
        break;
      }
      case 'HALT':
        emitted.push(Opcode.HALT);
        break;

      case '.BYTE':
      case '.DATA': {
        for (const op of operands) {
          const v = resolveValue(op, symbols);
          if ('error' in v) {
            errors.push({ line, message: v.error });
          } else {
            emitted.push(v.value & 0xff);
          }
        }
        break;
      }

      case 'NOT':
      case 'INC':
      case 'DEC':
      case 'PUSH':
      case 'POP': {
        const r = requireReg(operands[0], line);
        if (r === null) break;
        const opMap = {
          NOT: Opcode.NOT,
          INC: Opcode.INC,
          DEC: Opcode.DEC,
          PUSH: Opcode.PUSH,
          POP: Opcode.POP,
        } as const;
        emitted.push(opMap[mnemonic], r);
        break;
      }

      case 'LDI': {
        const rd = requireReg(operands[0], line);
        const val = resolveValue(operands[1], symbols);
        if (rd === null) break;
        if ('error' in val) {
          errors.push({ line, message: val.error });
          break;
        }
        emitted.push(Opcode.LDI, rd, val.value & 0xff);
        break;
      }

      case 'MOV': {
        const rd = requireReg(operands[0], line);
        if (rd === null) break;
        const rs = parseRegister(operands[1]);
        if (rs !== null) {
          emitted.push(Opcode.MOV, rd, rs);
        } else {
          // MOV R1, 0x05 şeklinde yazılırsa LDI olarak derle
          const val = resolveValue(operands[1], symbols);
          if ('error' in val) {
            errors.push({ line, message: val.error });
            break;
          }
          emitted.push(Opcode.LDI, rd, val.value & 0xff);
        }
        break;
      }

      case 'LOAD':
      case 'LOAD16':
      case 'LOADI':
      case 'LOADX':
      case 'STORE':
      case 'STORE16':
      case 'STOREI':
      case 'STOREX': {
        const isLoad = mnemonic.startsWith('LOAD');
        const reg = requireReg(operands[0], line);
        if (reg === null) break;
        const mem = parseMemoryOperand(operands[1]);
        if ('error' in mem) {
          errors.push({ line, message: mem.error });
          break;
        }

        if (mem.kind === 'INDIRECT_REG') {
          emitted.push(isLoad ? Opcode.LOADI : Opcode.STOREI, reg, mem.reg);
        } else if (mem.kind === 'INDIRECT_PAIR') {
          const spec = 0x80 | ((mem.rHi & 0x07) << 4) | (mem.rLo & 0x07);
          emitted.push(isLoad ? Opcode.LOADI : Opcode.STOREI, reg, spec);
        } else if (mem.kind === 'INDEXED_PAGE') {
          const pageVal = resolveValue(mem.pageToken, symbols);
          if ('error' in pageVal) {
            errors.push({ line, message: pageVal.error });
            break;
          }
          const pageHi = pageVal.value > 0xff ? (pageVal.value >> 8) & 0xff : pageVal.value & 0xff;
          emitted.push(
            isLoad ? Opcode.LOADX : Opcode.STOREX,
            pageHi,
            ((reg & 0x07) << 4) | (mem.rIdx & 0x07)
          );
        } else {
          // DIRECT
          const addrVal = resolveValue(mem.addrToken, symbols);
          if ('error' in addrVal) {
            errors.push({ line, message: addrVal.error });
            break;
          }
          if (size === 3) {
            emitted.push(isLoad ? Opcode.LOAD : Opcode.STORE, reg, addrVal.value & 0xff);
          } else {
            emitted.push(
              isLoad ? Opcode.LOAD16 : Opcode.STORE16,
              reg,
              addrVal.value & 0xff,
              (addrVal.value >> 8) & 0xff
            );
          }
        }
        break;
      }

      case 'ADD':
      case 'SUB':
      case 'AND':
      case 'OR':
      case 'XOR': {
        const rd = requireReg(operands[0], line);
        if (rd === null) break;
        if (operands.length === 2 && (mnemonic === 'ADD' || mnemonic === 'SUB')) {
          // Kısayol: ADD R1, 5 -> ADDI R1, 5
          const imm = resolveValue(operands[1], symbols);
          if ('error' in imm) {
            errors.push({ line, message: imm.error });
            break;
          }
          emitted.push(mnemonic === 'ADD' ? Opcode.ADDI : Opcode.SUBI, rd, imm.value & 0xff);
          break;
        }
        if (operands.length !== 3) {
          errors.push({ line, message: `'${mnemonic}' komutu 3 register operandı gerektirir (ör: ${mnemonic} R3, R1, R2)` });
          break;
        }
        const ra = requireReg(operands[1], line);
        const rb = requireReg(operands[2], line);
        if (ra === null || rb === null) break;
        const opMap = {
          ADD: Opcode.ADD,
          SUB: Opcode.SUB,
          AND: Opcode.AND,
          OR: Opcode.OR,
          XOR: Opcode.XOR,
        } as const;
        emitted.push(opMap[mnemonic], rd, ((ra & 0x07) << 4) | (rb & 0x07));
        break;
      }

      case 'ADDI':
      case 'SUBI': {
        const rd = requireReg(operands[0], line);
        const imm = resolveValue(operands[1], symbols);
        if (rd === null) break;
        if ('error' in imm) {
          errors.push({ line, message: imm.error });
          break;
        }
        emitted.push(mnemonic === 'ADDI' ? Opcode.ADDI : Opcode.SUBI, rd, imm.value & 0xff);
        break;
      }

      case 'CMP':
      case 'CMPI': {
        const ra = requireReg(operands[0], line);
        if (ra === null) break;
        const rb = mnemonic === 'CMP' ? parseRegister(operands[1]) : null;
        if (rb !== null) {
          emitted.push(Opcode.CMP, ra, rb);
        } else {
          const imm = resolveValue(operands[1], symbols);
          if ('error' in imm) {
            errors.push({ line, message: imm.error });
            break;
          }
          emitted.push(Opcode.CMPI, ra, imm.value & 0xff);
        }
        break;
      }

      case 'SHL':
      case 'SHR': {
        const rd = requireReg(operands[0], line);
        if (rd === null) break;
        const rs = parseRegister(operands[1]);
        const op = mnemonic === 'SHL' ? Opcode.SHL : Opcode.SHR;
        if (rs !== null) {
          emitted.push(op, rd, 0x80 | (rs & 0x07));
        } else {
          const imm = resolveValue(operands[1], symbols);
          if ('error' in imm) {
            errors.push({ line, message: imm.error });
            break;
          }
          emitted.push(op, rd, imm.value & 0x07);
        }
        break;
      }

      case 'CALL': {
        const target = resolveValue(operands[0], symbols);
        if ('error' in target) {
          errors.push({ line, message: target.error });
          break;
        }
        emitted.push(Opcode.CALL, target.value & 0xff, (target.value >> 8) & 0xff);
        break;
      }

      case 'JMP':
      case 'JZ':
      case 'JNZ':
      case 'JC':
      case 'JN':
      case 'JMP16':
      case 'JZ16':
      case 'JNZ16':
      case 'JC16':
      case 'JN16': {
        const target = resolveValue(operands[0], symbols);
        if ('error' in target) {
          errors.push({ line, message: target.error });
          break;
        }
        const baseName = mnemonic.replace('16', '') as 'JMP' | 'JZ' | 'JNZ' | 'JC' | 'JN';
        if (size === 2) {
          const op8 = {
            JMP: Opcode.JMP,
            JZ: Opcode.JZ,
            JNZ: Opcode.JNZ,
            JC: Opcode.JC,
            JN: Opcode.JN,
          }[baseName];
          emitted.push(op8, target.value & 0xff);
        } else {
          const op16 = {
            JMP: Opcode.JMP16,
            JZ: Opcode.JZ16,
            JNZ: Opcode.JNZ16,
            JC: Opcode.JC16,
            JN: Opcode.JN16,
          }[baseName];
          emitted.push(op16, target.value & 0xff, (target.value >> 8) & 0xff);
        }
        break;
      }
    }

    if (emitted.length > 0) {
      for (let b = 0; b < emitted.length; b++) {
        ramImage[address + b] = emitted[b] & 0xff;
      }
      totalBytes += emitted.length;
      if (mnemonic !== '.BYTE' && mnemonic !== '.DATA') {
        addressToLine[address] = line;
        lineToAddress[line] = address;
        if (address + emitted.length > maxEndAddress) {
          maxEndAddress = address + emitted.length;
        }
      }
    }
  }

  return {
    success: errors.length === 0,
    bytes: ramImage,
    codeSize: totalBytes,
    startAddress: firstCodeAddr ?? 0x0000,
    endAddress: Math.max(maxEndAddress, 1),
    symbols,
    addressToLine,
    lineToAddress,
    errors,
  };
}
