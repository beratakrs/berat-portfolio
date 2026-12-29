import { BusDevice, CacheEntrySnapshot, L1CacheSnapshot } from './types';

interface CacheLine {
  valid: boolean;
  tag: number;
  address: number;
  data: number;
}

/**
 * Direct-Mapped L1 Cache (32 Satır / Entry)
 * CPU ile Ana RAM (0x0000 - 0x03FF) arasında konumlanır:
 *  - Index = address & 0x1F (alt 5 bit: 0..31)
 *  - Tag   = (address >> 5) & 0x1F (üst 5 bit: 0..31)
 *  - Okuma: Veri geçerli ve tag eşleşiyorsa -> CACHE HIT (RAM'e gitmez); değilse -> CACHE MISS (RAM'den çeker ve satıra yazar).
 *  - Yazma: Write-Through politikası (hem RAM'e hem ilgili Cache satırına yazar).
 */
export class L1Cache {
  public readonly numLines = 32;
  private readonly lines: CacheLine[];
  private enabled = true;

  private hits = 0;
  private misses = 0;
  private lastOutcome: 'NONE' | 'HIT' | 'MISS' | 'WRITE_THROUGH' = 'NONE';
  private lastAddress: number | null = null;
  private lastLineIndex: number | null = null;
  private lastEventTime = 0;

  constructor() {
    this.lines = Array.from({ length: this.numLines }, () => ({
      valid: false,
      tag: 0,
      address: 0,
      data: 0,
    }));
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public toggleEnabled(): boolean {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  public isCacheableAddress(address: number): boolean {
    const addr = address & 0xffff;
    return addr >= 0x0000 && addr <= 0x03ff;
  }

  /**
   * RAM okuma isteğini L1 Cache üzerinden geçirir.
   * HIT durumunda RAM'e erişmeden veriyi döner; MISS durumunda fetchFromRam çağrılır ve satır doldurulur.
   */
  public readThrough(
    address: number,
    fetchFromRam: (addr: number) => number
  ): { value: number; hit: boolean } {
    const addr = address & 0x03ff;
    const index = addr & 0x1f;
    const tag = (addr >> 5) & 0x1f;
    const line = this.lines[index];

    this.lastAddress = addr;
    this.lastLineIndex = index;
    this.lastEventTime = Date.now();

    if (line.valid && line.tag === tag) {
      this.hits++;
      this.lastOutcome = 'HIT';
      return { value: line.data & 0xff, hit: true };
    }

    // CACHE MISS: RAM'den oku ve satırı güncelle
    this.misses++;
    this.lastOutcome = 'MISS';
    const ramValue = fetchFromRam(addr) & 0xff;
    line.valid = true;
    line.tag = tag;
    line.address = addr;
    line.data = ramValue;

    return { value: ramValue, hit: false };
  }

  /**
   * Write-Through politikası: Hem RAM'e yazılır hem de Cache satırı güncellenir.
   */
  public writeThrough(address: number, value: number): void {
    if (!this.enabled || !this.isCacheableAddress(address)) return;
    const addr = address & 0x03ff;
    const byteVal = value & 0xff;
    const index = addr & 0x1f;
    const tag = (addr >> 5) & 0x1f;
    const line = this.lines[index];

    line.valid = true;
    line.tag = tag;
    line.address = addr;
    line.data = byteVal;

    this.lastAddress = addr;
    this.lastLineIndex = index;
    this.lastOutcome = 'WRITE_THROUGH';
    this.lastEventTime = Date.now();
  }

  /**
   * Tüm geçerli önbellek satırlarını temizler (Cache Flush).
   */
  public flush(): void {
    for (const line of this.lines) {
      line.valid = false;
      line.tag = 0;
      line.address = 0;
      line.data = 0;
    }
    this.lastOutcome = 'NONE';
    this.lastAddress = null;
    this.lastLineIndex = null;
  }

  public reset(): void {
    this.flush();
    this.hits = 0;
    this.misses = 0;
    this.lastEventTime = 0;
  }

  /**
   * Salt-okunur L1 Cache Telemetri Portu (0x0518 - 0x051A):
   *  - 0x0518: Hit Oranı (0..99 tam sayı yüzde, Micro-OS MEM komutu için)
   *  - 0x0519: Hits Low Byte
   *  - 0x051A: Misses Low Byte
   */
  public createTelemetryPort(): BusDevice {
    return {
      id: 'CACHE_STAT',
      name: 'L1 Cache Telemetry Port',
      startAddress: 0x0518,
      endAddress: 0x051a,
      peek: (address: number) => this.readTelemetry(address),
      read: (address: number) => this.readTelemetry(address),
      write: () => {
        // Salt-okunur telemetri portları
      },
      reset: () => {
        // L1Cache.reset() tarafından yönetilir
      },
    };
  }

  private readTelemetry(address: number): number {
    const total = this.hits + this.misses;
    const pct = total > 0 ? Math.min(99, Math.round((this.hits / total) * 100)) : 0;
    switch (address & 0xffff) {
      case 0x0518:
        return pct & 0xff;
      case 0x0519:
        return this.hits & 0xff;
      case 0x051a:
        return this.misses & 0xff;
      default:
        return 0x00;
    }
  }

  public getSnapshot(): L1CacheSnapshot {
    const total = this.hits + this.misses;
    const hitRate = total > 0 ? Math.round((this.hits / total) * 1000) / 10 : 0;

    const entries: CacheEntrySnapshot[] = this.lines.map((l, idx) => ({
      index: idx,
      valid: l.valid,
      tag: l.tag,
      address: l.address,
      data: l.data,
    }));

    return {
      enabled: this.enabled,
      hits: this.hits,
      misses: this.misses,
      hitRate,
      lastOutcome: this.lastOutcome,
      lastAddress: this.lastAddress,
      lastLineIndex: this.lastLineIndex,
      lastEventTime: this.lastEventTime,
      entries,
    };
  }
}
