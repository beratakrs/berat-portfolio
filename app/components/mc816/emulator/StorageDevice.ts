import {
  FS_DATA_START,
  FS_OS_AREA_END,
  FS_OS_OFFSET,
  MiniFS,
} from './filesystem';
import { isMicroOSImageValid } from './os/microOS';
import { BusDevice, StorageOccupiedRange, StorageSnapshot } from './types';

const STORAGE_KEY = 'mc816_disk_v3_32kb';

/**
 * 32 KB (32768 Byte) Kalıcı Mini Disk / Storage Controller + Mini-FS Dosya Sistemi
 * Adres Aralığı: 0x1000 - 0x8FFF (32768 byte)
 *  - 0x1000 - 0x10FF (256 B):   Superblock & File Table
 *  - 0x1100 - 0x13FF (768 B):   OS / Boot Alanı (KERNEL.SYS)
 *  - 0x1400 - 0x8FFF (31744 B): Kullanıcı Veri Bölgesi (README.TXT, HELLO.ASM, SNAKE.ASM, HISCORE.DAT)
 */
export class StorageDevice implements BusDevice {
  public readonly id = 'DISK';
  public readonly name = '32 KB Mini-FS Disk';
  public readonly startAddress: number;
  public readonly endAddress: number;
  public readonly fs: MiniFS;

  private readonly data: Uint8Array;
  private lastAccessedAddress: number | null = null;
  private lastOp: 'IDLE' | 'READ' | 'WRITE' = 'IDLE';
  private lastActivityTime = 0;
  private readCount = 0;
  private writeCount = 0;

  constructor(startAddress = 0x1000, size = 32768) {
    this.startAddress = startAddress & 0xffff;
    this.endAddress = (this.startAddress + size - 1) & 0xffff;
    this.data = new Uint8Array(size);
    this.fs = new MiniFS(this.data, () => {
      this.lastOp = 'WRITE';
      this.lastActivityTime = Date.now();
      this.writeCount++;
      this.saveToLocalStorage();
    });

    const loaded = this.loadFromLocalStorage();
    if (!loaded || !this.fs.isFormatted()) {
      this.fs.formatWithDefaultFiles();
    }
  }

  private hasLocalStorage(): boolean {
    try {
      return (
        typeof globalThis !== 'undefined' &&
        'localStorage' in globalThis &&
        globalThis.localStorage !== null
      );
    } catch {
      return false;
    }
  }

  private loadFromLocalStorage(): boolean {
    if (!this.hasLocalStorage()) return false;
    try {
      const raw = globalThis.localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      // Base64 kompakt format (32 KB hızlı okuma)
      if (raw.startsWith('b64:') && typeof globalThis.atob === 'function') {
        const bin = globalThis.atob(raw.slice(4));
        const len = Math.min(bin.length, this.data.length);
        for (let i = 0; i < len; i++) {
          this.data[i] = bin.charCodeAt(i) & 0xff;
        }
        return len > 0;
      }
      const arr = JSON.parse(raw) as number[];
      if (Array.isArray(arr) && arr.length > 0) {
        const len = Math.min(arr.length, this.data.length);
        for (let i = 0; i < len; i++) {
          this.data[i] = arr[i] & 0xff;
        }
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  private saveToLocalStorage(): void {
    if (!this.hasLocalStorage()) return;
    try {
      if (typeof globalThis.btoa === 'function') {
        let bin = '';
        const chunk = 0x4000;
        for (let i = 0; i < this.data.length; i += chunk) {
          bin += String.fromCharCode(...Array.from(this.data.subarray(i, i + chunk)));
        }
        globalThis.localStorage.setItem(STORAGE_KEY, `b64:${globalThis.btoa(bin)}`);
      } else {
        globalThis.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(Array.from(this.data))
        );
      }
    } catch {
      // Quota vb. hataları yut
    }
  }

  public peek(address: number): number {
    const offset = (address & 0xffff) - this.startAddress;
    if (offset < 0 || offset >= this.data.length) return 0x00;
    return this.data[offset];
  }

  public read(address: number): number {
    const offset = (address & 0xffff) - this.startAddress;
    if (offset < 0 || offset >= this.data.length) return 0x00;
    this.lastAccessedAddress = address & 0xffff;
    this.lastOp = 'READ';
    this.lastActivityTime = Date.now();
    this.readCount++;
    return this.data[offset];
  }

  public write(address: number, value: number): void {
    const offset = (address & 0xffff) - this.startAddress;
    if (offset < 0 || offset >= this.data.length) return;
    this.data[offset] = value & 0xff;
    this.lastAccessedAddress = address & 0xffff;
    this.lastOp = 'WRITE';
    this.lastActivityTime = Date.now();
    this.writeCount++;
    this.saveToLocalStorage();
  }

  /**
   * CPU Reset sırasında kalıcı disk içeriği korunur, yalnızca geçici aktivite durumu sıfırlanır.
   */
  public reset(): void {
    this.lastAccessedAddress = null;
    this.lastOp = 'IDLE';
  }

  /**
   * Diski tamamen sıfırlar (Format Disk) ve localStorage kaydını temizler.
   */
  public formatDisk(): void {
    this.data.fill(0);
    this.lastAccessedAddress = null;
    this.lastOp = 'IDLE';
    this.readCount = 0;
    this.writeCount = 0;
    this.saveToLocalStorage();
  }

  /**
   * Varsayılan Micro-OS v1.0 imajını (KERNEL.SYS) ve Mini-FS yapısını diske geri yükler.
   */
  public installOSImage(): void {
    this.fs.restoreKernelImage();
    this.lastAccessedAddress = this.startAddress + FS_OS_OFFSET;
  }

  public isOSImageValid(): boolean {
    if (this.data.length < FS_OS_OFFSET + 512) return false;
    return isMicroOSImageValid(this.data.subarray(FS_OS_OFFSET, FS_OS_OFFSET + 512));
  }

  public getSnapshot(): StorageSnapshot {
    const totalBytes = this.data.length;
    const osImageValid = this.isOSImageValid();
    const files = this.fs.listFiles();
    const cellKinds = new Uint8Array(totalBytes); // 0=EMPTY, 1=OS/KERNEL.SYS (Cyan), 2=USER_FILES (Amber)

    let osBytes = 0;
    let userBytes = 0;

    for (let i = 0; i < totalBytes; i++) {
      const val = this.data[i];
      if (val === 0) {
        cellKinds[i] = 0;
        continue;
      }
      if (i <= FS_OS_AREA_END) {
        // Superblock / File Table / KERNEL.SYS OS alanı -> Cyan
        cellKinds[i] = 1;
        osBytes++;
      } else {
        // 0x400 - 0xFFF Kullanıcı Veri Bölgesi -> Amber
        cellKinds[i] = 2;
        userBytes++;
      }
    }

    const usedBytes = osBytes + userBytes;
    const freeBytes = totalBytes - usedBytes;
    const usagePercent = totalBytes > 0 ? Math.round((usedBytes / totalBytes) * 100) : 0;

    // Dolu adres aralıkları: Mini-FS dosyalarını + veri alanındaki dosya dışı ham baytları özetle
    const occupiedRanges: StorageOccupiedRange[] = files.map((f) => ({
      start: f.busAddress,
      end: f.busAddress + Math.max(0, f.size - 1),
      size: f.size,
      kind: f.type === 'SYS' || f.startOffset < FS_DATA_START ? 'OS_IMAGE' : 'USER_DATA',
      label: `${f.name} (${f.type})`,
    }));

    return {
      data: new Uint8Array(this.data),
      lastAccessedAddress: this.lastAccessedAddress,
      lastOp: this.lastOp,
      lastActivityTime: this.lastActivityTime,
      readCount: this.readCount,
      writeCount: this.writeCount,
      osImageValid,
      totalBytes,
      usedBytes,
      freeBytes,
      usagePercent,
      osBytes,
      userBytes,
      cellKinds,
      occupiedRanges,
      files,
    };
  }
}
