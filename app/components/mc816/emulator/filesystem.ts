import { SNAKE_ASM_SOURCE } from './games/snakeGame';
import { MICRO_OS_DISK_IMAGE } from './os/microOS';
import { MiniFSFileEntry, MiniFSFileType } from './types';

/**
 * 4 KB Mini-FS (Basit Dosya Sistemi) — Disk içi yerleşim (0x000 - 0xFFF, Bus: 0x1000 - 0x1FFF):
 *  - 0x000 - 0x00F (16 B):   Superblock ('M','F','S','1', version, maxEntries)
 *  - 0x010 - 0x0FF (240 B):  Dosya Tablosu (15 giriş × 16 byte)
 *      [0..9]   10 byte ASCII dosya adı (büyük harf, null-padded)
 *      [10]      1 byte flags (Bit0=Aktif, Bit1=Sistem/Korumalı)
 *      [11]      1 byte tip (0=TEXT, 1=ASM, 2=SYS)
 *      [12..13]  2 byte LE başlangıç offset (0x0100..0x0FFF)
 *      [14..15]  2 byte LE boyut (byte)
 *  - 0x100 - 0x3FF (768 B):  OS / Boot Alanı (KERNEL.SYS -> 0x0100..0x02FF, Bus 0x1100..0x12FF)
 *  - 0x400 - 0xFFF (3072 B): Kullanıcı Veri Bölgesi (Data Area)
 */

export const FS_DISK_SIZE = 32768;
export const FS_BUS_BASE = 0x1000;
export const FS_TABLE_OFFSET = 0x010;
export const FS_ENTRY_SIZE = 16;
export const FS_MAX_ENTRIES = 15;
export const FS_OS_OFFSET = 0x100;
export const FS_OS_AREA_END = 0x3ff;
export const FS_DATA_START = 0x400;
export const FS_DATA_END = 0x7fff;
export const FS_HISCORE_OFFSET = 0x7ff0; // Bus: 0x8FF0 (kalıcı yüksek skor)

const MAGIC = [0x4d, 0x46, 0x53, 0x31]; // 'M','F','S','1'

const FLAG_ACTIVE = 0x01;
const FLAG_PROTECTED = 0x02;

const TYPE_TEXT = 0;
const TYPE_ASM = 1;
const TYPE_SYS = 2;

export const DEFAULT_README_TEXT = `MC-816 MINI-FS v1.0\nTYPE HELP FOR CMDS`;

export const DEFAULT_HELLO_ASM = `; HELLO.ASM - Mini-FS Ornek
.org 0x0000
MAIN:
UMODE
LDI R1,'H'
SYSCALL 1
LDI R1,'E'
SYSCALL 1
LDI R1,'L'
SYSCALL 1
LDI R1,'L'
SYSCALL 1
LDI R1,'O'
SYSCALL 1
LDI R1,'!'
SYSCALL 1
LDI R1,10
SYSCALL 1
SYSCALL 3
SYSCALL 5
`;

export interface MiniFSOpResult {
  ok: boolean;
  message: string;
  entry?: MiniFSFileEntry;
}

function normalizeFileName(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9._-]/g, '')
    .slice(0, 11);
}

function typeCodeToEnum(code: number): MiniFSFileType {
  if (code === TYPE_ASM) return 'ASM';
  if (code === TYPE_SYS) return 'SYS';
  return 'TEXT';
}

function enumToTypeCode(t: MiniFSFileType): number {
  if (t === 'ASM') return TYPE_ASM;
  if (t === 'SYS') return TYPE_SYS;
  return TYPE_TEXT;
}

/**
 * 4 KB StorageDevice tamponu üzerinde çalışan saf TypeScript Mini-FS dosya sistemi.
 */
export class MiniFS {
  private readonly buffer: Uint8Array;
  private readonly onMutate?: () => void;

  constructor(diskBuffer: Uint8Array, onMutate?: () => void) {
    this.buffer = diskBuffer;
    this.onMutate = onMutate;
  }

  public isFormatted(): boolean {
    if (this.buffer.length < FS_DISK_SIZE) return false;
    for (let i = 0; i < MAGIC.length; i++) {
      if (this.buffer[i] !== MAGIC[i]) return false;
    }
    return true;
  }

  /**
   * 4 KB diski Mini-FS olarak biçimlendirir ve varsayılan dosyaları (KERNEL.SYS, README.TXT, HELLO.ASM) kurar.
   */
  public formatWithDefaultFiles(): void {
    this.buffer.fill(0);

    // Superblock @ 0x000
    for (let i = 0; i < MAGIC.length; i++) {
      this.buffer[i] = MAGIC[i];
    }
    this.buffer[4] = 0x01; // version
    this.buffer[5] = FS_MAX_ENTRIES;
    this.buffer[6] = FS_OS_OFFSET & 0xff;
    this.buffer[7] = (FS_OS_OFFSET >> 8) & 0xff;
    this.buffer[8] = FS_DATA_START & 0xff;
    this.buffer[9] = (FS_DATA_START >> 8) & 0xff;

    // 1. KERNEL.SYS -> OS/Boot Alanı (0x0100 - 0x02FF, korumalı)
    const osBytes = MICRO_OS_DISK_IMAGE.slice(0, 512);
    this.buffer.set(osBytes, FS_OS_OFFSET);
    this.writeRawEntry(0, 'KERNEL.SYS', FLAG_ACTIVE | FLAG_PROTECTED, TYPE_SYS, FS_OS_OFFSET, osBytes.length);

    // 2. README.TXT -> Kullanıcı Veri Bölgesi
    this.writeFileInternal('README.TXT', DEFAULT_README_TEXT, 'TEXT', false);

    // 3. HELLO.ASM -> Kullanıcı Veri Bölgesi
    this.writeFileInternal('HELLO.ASM', DEFAULT_HELLO_ASM, 'ASM', false);

    // 4. HISCORE.DAT -> Sabit Kalıcı Yüksek Skor (0x7FF0 / Bus 0x8FF0, 1 byte)
    this.buffer[FS_HISCORE_OFFSET] = 0x00;
    this.writeRawEntry(3, 'HISCORE.DAT', FLAG_ACTIVE, TYPE_TEXT, FS_HISCORE_OFFSET, 1);

    // 5. SNAKE.ASM -> 32 KB Disk'te Hazır Yılan Oyunu
    this.writeFileInternal('SNAKE.ASM', SNAKE_ASM_SOURCE, 'ASM', false);

    this.onMutate?.();
  }

  /**
   * Yalnızca KERNEL.SYS sistem imajını (0x0100-0x02FF) ve superblock'u onarır/geri yükler.
   */
  public restoreKernelImage(): void {
    if (!this.isFormatted()) {
      this.formatWithDefaultFiles();
      return;
    }
    const osBytes = MICRO_OS_DISK_IMAGE.slice(0, 512);
    this.buffer.set(osBytes, FS_OS_OFFSET);
    this.writeRawEntry(0, 'KERNEL.SYS', FLAG_ACTIVE | FLAG_PROTECTED, TYPE_SYS, FS_OS_OFFSET, osBytes.length);
    this.onMutate?.();
  }

  private writeRawEntry(
    slot: number,
    name: string,
    flags: number,
    typeCode: number,
    startOffset: number,
    size: number
  ): void {
    const base = FS_TABLE_OFFSET + slot * FS_ENTRY_SIZE;
    this.buffer.fill(0, base, base + FS_ENTRY_SIZE);
    const norm = normalizeFileName(name);
    for (let i = 0; i < Math.min(11, norm.length); i++) {
      this.buffer[base + i] = norm.charCodeAt(i) & 0xff;
    }
    this.buffer[base + 11] = (flags & 0x0f) | ((typeCode & 0x0f) << 4);
    this.buffer[base + 12] = startOffset & 0xff;
    this.buffer[base + 13] = (startOffset >> 8) & 0xff;
    this.buffer[base + 14] = size & 0xff;
    this.buffer[base + 15] = (size >> 8) & 0xff;
  }

  private readEntry(slot: number): MiniFSFileEntry | null {
    const base = FS_TABLE_OFFSET + slot * FS_ENTRY_SIZE;
    const packed = this.buffer[base + 11];
    const flags = packed & 0x0f;
    if ((flags & FLAG_ACTIVE) === 0) return null;

    let name = '';
    for (let i = 0; i < 11; i++) {
      const ch = this.buffer[base + i];
      if (ch === 0) break;
      name += String.fromCharCode(ch);
    }
    if (!name) return null;

    const typeCode = (packed >> 4) & 0x0f;
    const startOffset = this.buffer[base + 12] | (this.buffer[base + 13] << 8);
    const size = this.buffer[base + 14] | (this.buffer[base + 15] << 8);

    return {
      index: slot,
      name,
      type: typeCodeToEnum(typeCode),
      protected: (flags & FLAG_PROTECTED) !== 0,
      startOffset,
      busAddress: FS_BUS_BASE + startOffset,
      size,
    };
  }

  public listFiles(): MiniFSFileEntry[] {
    if (!this.isFormatted()) return [];
    const list: MiniFSFileEntry[] = [];
    for (let i = 0; i < FS_MAX_ENTRIES; i++) {
      const e = this.readEntry(i);
      if (e) list.push(e);
    }
    return list;
  }

  public findFile(name: string): MiniFSFileEntry | null {
    const target = normalizeFileName(name);
    if (!target) return null;
    return this.listFiles().find((f) => f.name === target) ?? null;
  }

  public readFileBytes(name: string): Uint8Array | null {
    const entry = this.findFile(name);
    if (!entry) return null;
    const end = Math.min(this.buffer.length, entry.startOffset + entry.size);
    return this.buffer.slice(entry.startOffset, end);
  }

  public readFile(name: string): string | null {
    const bytes = this.readFileBytes(name);
    if (!bytes) return null;
    let out = '';
    for (let i = 0; i < bytes.length; i++) {
      out += String.fromCharCode(bytes[i]);
    }
    return out;
  }

  /**
   * Veri bölgesinde (0x400 - 0xFFF) ardışık boş alan bulur (First-Fit).
   */
  private findFreeRegion(requiredSize: number, excludeSlot = -1): number | null {
    const occupied = new Uint8Array(FS_DISK_SIZE);
    for (let i = 0; i < FS_MAX_ENTRIES; i++) {
      if (i === excludeSlot) continue;
      const e = this.readEntry(i);
      if (!e) continue;
      const end = Math.min(FS_DISK_SIZE, e.startOffset + e.size);
      for (let a = e.startOffset; a < end; a++) {
        occupied[a] = 1;
      }
    }

    let runStart = -1;
    let runLen = 0;
    const needed = Math.max(1, requiredSize);
    for (let addr = FS_DATA_START; addr <= FS_DATA_END; addr++) {
      if (occupied[addr] === 0) {
        if (runStart === -1) runStart = addr;
        runLen++;
        if (runLen >= needed) {
          return runStart;
        }
      } else {
        runStart = -1;
        runLen = 0;
      }
    }
    return null;
  }

  private writeFileInternal(
    name: string,
    content: string | Uint8Array,
    type: MiniFSFileType,
    notify: boolean
  ): MiniFSOpResult {
    const normName = normalizeFileName(name);
    if (!normName) {
      return { ok: false, message: 'ERR: INVALID FILENAME' };
    }

    const bytes =
      typeof content === 'string'
        ? Uint8Array.from(Array.from(content, (c) => c.charCodeAt(0) & 0xff))
        : content;

    const existing = this.findFile(normName);
    if (existing?.protected) {
      return { ok: false, message: `ERR: ${normName} PROTECTED` };
    }

    let targetSlot = existing ? existing.index : -1;
    if (targetSlot === -1) {
      for (let i = 0; i < FS_MAX_ENTRIES; i++) {
        if (!this.readEntry(i)) {
          targetSlot = i;
          break;
        }
      }
    }
    if (targetSlot === -1) {
      return { ok: false, message: 'ERR: FILE TABLE FULL' };
    }

    const freeStart = this.findFreeRegion(bytes.length, existing ? existing.index : -1);
    if (freeStart === null) {
      return { ok: false, message: 'ERR: DISK FULL' };
    }

    // Eski dosya verisini temizle (güncelleme ise)
    if (existing) {
      const oldEnd = Math.min(FS_DISK_SIZE, existing.startOffset + existing.size);
      this.buffer.fill(0, existing.startOffset, oldEnd);
    }

    // Yeni veriyi yaz
    this.buffer.set(bytes, freeStart);
    this.writeRawEntry(
      targetSlot,
      normName,
      FLAG_ACTIVE,
      enumToTypeCode(type),
      freeStart,
      bytes.length
    );

    if (notify) {
      this.onMutate?.();
    }

    const entry = this.readEntry(targetSlot) ?? undefined;
    return {
      ok: true,
      message: `SAVED ${normName} (${bytes.length}B)`,
      entry,
    };
  }

  public writeFile(
    name: string,
    content: string | Uint8Array,
    type?: MiniFSFileType
  ): MiniFSOpResult {
    if (!this.isFormatted()) {
      this.formatWithDefaultFiles();
    }
    const norm = normalizeFileName(name);
    const inferredType: MiniFSFileType =
      type ?? (norm.endsWith('.ASM') ? 'ASM' : norm.endsWith('.SYS') ? 'SYS' : 'TEXT');
    return this.writeFileInternal(norm, content, inferredType, true);
  }

  public deleteFile(name: string): MiniFSOpResult {
    const norm = normalizeFileName(name);
    const existing = this.findFile(norm);
    if (!existing) {
      return { ok: false, message: 'ERR: FILE NOT FOUND' };
    }
    if (existing.protected) {
      return { ok: false, message: `ERR: ${existing.name} PROTECTED` };
    }

    // Veri alanını ve tablo girişini temizle
    const end = Math.min(FS_DISK_SIZE, existing.startOffset + existing.size);
    this.buffer.fill(0, existing.startOffset, end);
    const entryBase = FS_TABLE_OFFSET + existing.index * FS_ENTRY_SIZE;
    this.buffer.fill(0, entryBase, entryBase + FS_ENTRY_SIZE);

    this.onMutate?.();
    return { ok: true, message: `DELETED ${existing.name}` };
  }
}
