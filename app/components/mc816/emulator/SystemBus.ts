import { L1Cache } from './cache';
import { MMUDevice } from './mmu';
import { BusDevice, BusTransaction } from './types';

export type BusListener = (tx: BusTransaction) => void;

/**
 * Modüler 16-bit Adreslenebilir SystemBus (0x0000 - 0xFFFF).
 * İleride VRAM/GPU (ör: 0x8000-0xBFFF), Disk Controller veya Memory-Mapped I/O (ör: 0xFF00-0xFFFF)
 * doğrudan attachDevice() ile takılabilir.
 */
export class SystemBus {
  private devices: BusDevice[] = [];
  private listeners: Set<BusListener> = new Set();
  private txCounter = 0;
  private recentTransactions: BusTransaction[] = [];
  private readonly maxHistory = 32;
  private cache: L1Cache | null = null;
  private mmu: MMUDevice | null = null;
  private onMemoryFault?: (address: number, faultCode: number) => void;

  public attachCache(cache: L1Cache): void {
    this.cache = cache;
  }

  public attachMMU(
    mmu: MMUDevice,
    onMemoryFault?: (address: number, faultCode: number) => void
  ): void {
    this.mmu = mmu;
    this.onMemoryFault = onMemoryFault;
  }

  public attachDevice(device: BusDevice): void {
    // Çakışma kontrolü
    for (const existing of this.devices) {
      const overlaps =
        device.startAddress <= existing.endAddress &&
        device.endAddress >= existing.startAddress;
      if (overlaps) {
        throw new Error(
          `Bus Address Conflict: ${device.name} (0x${device.startAddress.toString(16)}-0x${device.endAddress.toString(16)}) overlaps with ${existing.name}`
        );
      }
    }
    this.devices.push(device);
  }

  public detachDevice(deviceId: string): void {
    this.devices = this.devices.filter((d) => d.id !== deviceId);
  }

  public getDevices(): readonly BusDevice[] {
    return this.devices;
  }

  private findDevice(address: number): BusDevice | undefined {
    const addr = address & 0xffff;
    return this.devices.find(
      (d) => addr >= d.startAddress && addr <= d.endAddress
    );
  }

  /**
   * Yan etkisiz (UI / Disassembler okuma amaçlı) bellek okuma.
   * Veri yolu üzerinde sinyal/pulse üretmez.
   */
  public peek(address: number): number {
    const addr = address & 0xffff;
    const device = this.findDevice(addr);
    if (!device) return 0x00;
    if (device.peek) return device.peek(addr) & 0xff;
    return device.read(addr) & 0xff;
  }

  /**
   * Gerçek donanım okuma işlemi. Address, Control ve Data bus sinyallerini tetikler.
   */
  public read(
    address: number,
    cycle = 0,
    controlSignal: BusTransaction['controlSignal'] = 'MEM_READ',
    description?: string
  ): number {
    const addr = address & 0xffff;
    const device = this.findDevice(addr);

    // L1 Cache aktifse ve adres Ana RAM (0x0000 - 0x03FF) içindeyse önce Cache'e bak
    if (this.cache && this.cache.isEnabled() && this.cache.isCacheableAddress(addr)) {
      const { value, hit } = this.cache.readThrough(addr, (a) =>
        device ? device.read(a) & 0xff : 0x00
      );

      this.emitTransaction({
        id: ++this.txCounter,
        timestamp: Date.now(),
        cycle,
        type: 'READ',
        targetDevice: hit ? 'CACHE' : 'RAM',
        address: addr,
        data: value,
        controlSignal: hit ? 'CACHE_HIT' : 'CACHE_MISS',
        description: hit
          ? `L1 CACHE HIT [0x${addr.toString(16).padStart(4, '0').toUpperCase()}] -> 0x${value
              .toString(16)
              .padStart(2, '0')
              .toUpperCase()}`
          : `L1 CACHE MISS -> RAM [0x${addr
              .toString(16)
              .padStart(4, '0')
              .toUpperCase()}] -> 0x${value.toString(16).padStart(2, '0').toUpperCase()}`,
      });

      return value;
    }

    const value = device ? device.read(addr) & 0xff : 0x00;

    this.emitTransaction({
      id: ++this.txCounter,
      timestamp: Date.now(),
      cycle,
      type: 'READ',
      targetDevice: device ? device.id : 'UNMAPPED',
      address: addr,
      data: value,
      controlSignal,
      description:
        description ??
        `READ [0x${addr.toString(16).padStart(4, '0').toUpperCase()}] -> 0x${value
          .toString(16)
          .padStart(2, '0')
          .toUpperCase()}`,
    });

    return value;
  }

  /**
   * Gerçek donanım yazma işlemi. Address, Data ve Control bus sinyallerini tetikler.
   */
  public write(
    address: number,
    value: number,
    cycle = 0,
    description?: string
  ): void {
    const addr = address & 0xffff;
    const byteVal = value & 0xff;

    // 1. MMU Bellek Koruma Kontrolü (USER modunda Kernel/ROM/MMU yazma ihlali -> SEGFAULT!)
    if (this.mmu) {
      const access = this.mmu.checkWriteAccess(addr);
      if (!access.allowed) {
        this.emitTransaction({
          id: ++this.txCounter,
          timestamp: Date.now(),
          cycle,
          type: 'CONTROL',
          targetDevice: 'MMU',
          address: addr,
          data: byteVal,
          controlSignal: 'MMU_FAULT',
          description: `SEGFAULT: Unauthorized write @ 0x${addr
            .toString(16)
            .padStart(4, '0')
            .toUpperCase()} (USER Mode)`,
        });
        this.onMemoryFault?.(addr, access.faultCode);
        return;
      }
    }

    const device = this.findDevice(addr);

    if (device && device.id === 'ROM') {
      device.write(addr, byteVal);
      this.emitTransaction({
        id: ++this.txCounter,
        timestamp: Date.now(),
        cycle,
        type: 'CONTROL',
        targetDevice: 'ROM',
        address: addr,
        data: byteVal,
        controlSignal: 'ROM_WRITE_PROTECT',
        description: `ROM_WRITE_PROTECT: Write blocked @ [0x${addr
          .toString(16)
          .padStart(4, '0')
          .toUpperCase()}] (0x${byteVal.toString(16).padStart(2, '0').toUpperCase()})`,
      });
      return;
    }

    if (device) {
      device.write(addr, byteVal);
    }

    // Write-Through L1 Cache güncellemesi (RAM yazmalarında hem RAM hem Cache güncellenir)
    if (this.cache && this.cache.isEnabled() && this.cache.isCacheableAddress(addr)) {
      this.cache.writeThrough(addr, byteVal);
    }

    this.emitTransaction({
      id: ++this.txCounter,
      timestamp: Date.now(),
      cycle,
      type: 'WRITE',
      targetDevice: device ? device.id : 'UNMAPPED',
      address: addr,
      data: byteVal,
      controlSignal: 'MEM_WRITE',
      description:
        description ??
        `WRITE [0x${addr.toString(16).padStart(4, '0').toUpperCase()}] <- 0x${byteVal
          .toString(16)
          .padStart(2, '0')
          .toUpperCase()}`,
    });
  }

  public emitControlPulse(
    controlSignal: BusTransaction['controlSignal'],
    cycle: number,
    description: string,
    address = 0,
    data = 0,
    targetDevice = 'CPU_INTERNAL'
  ): void {
    this.emitTransaction({
      id: ++this.txCounter,
      timestamp: Date.now(),
      cycle,
      type: 'CONTROL',
      targetDevice,
      address: address & 0xffff,
      data: data & 0xff,
      controlSignal,
      description,
    });
  }

  private emitTransaction(tx: BusTransaction): void {
    this.recentTransactions.unshift(tx);
    if (this.recentTransactions.length > this.maxHistory) {
      this.recentTransactions.pop();
    }
    this.listeners.forEach((listener) => listener(tx));
  }

  public onTransaction(listener: BusListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  public getRecentTransactions(): BusTransaction[] {
    return [...this.recentTransactions];
  }

  public clearTransactions(): void {
    this.recentTransactions = [];
  }

  public resetAll(): void {
    this.devices.forEach((d) => d.reset());
    this.cache?.reset();
    this.clearTransactions();
  }
}
