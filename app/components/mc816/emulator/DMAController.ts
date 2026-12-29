import { RAM } from './RAM';
import { SystemBus } from './SystemBus';
import { BusDevice, DMASnapshot } from './types';
import { VRAMDisplay } from './VRAMDisplay';

/**
 * DMA / Sprite-Blit Yardımcısı (0x0508 - 0x050C)
 *  - 0x0508: Command Register (yazıldığında anında çalışır ve 0 olur)
 *      0x01 = CLS (Clear Screen): 0x0509 rengini tüm VRAM'e (0x0400-0x04FF) doldurur.
 *      0x02 = MEMCOPY: RAM [0x0000+src] -> VRAM [0x0400+dst], length byte kopyalar.
 *  - 0x0509: Fill Color / Değer (0x00 - 0x05)
 *  - 0x050A: Kaynak Adres ofseti (RAM 0x00 - 0xFF)
 *  - 0x050B: Hedef Adres ofseti (VRAM 0x00 - 0xFF)
 *  - 0x050C: Uzunluk (Byte sayısı)
 */
export class DMAController implements BusDevice {
  public readonly id = 'DMA';
  public readonly name = 'DMA / Blit Controller';
  public readonly startAddress = 0x0508;
  public readonly endAddress = 0x050c;

  private command = 0x00;
  private fillColor = 0x00;
  private srcOffset = 0x00;
  private dstOffset = 0x00;
  private length = 0x00;

  private lastCommand: 'NONE' | 'CLS' | 'MEMCOPY' = 'NONE';
  private lastActivityTime = 0;
  private totalOperations = 0;
  private totalBytesTransferred = 0;

  private readonly bus: SystemBus;
  private readonly ram: RAM;
  private readonly vram: VRAMDisplay;
  private readonly getCycle: () => number;

  constructor(
    bus: SystemBus,
    ram: RAM,
    vram: VRAMDisplay,
    getCycle: () => number
  ) {
    this.bus = bus;
    this.ram = ram;
    this.vram = vram;
    this.getCycle = getCycle;
  }

  public peek(address: number): number {
    switch (address & 0xffff) {
      case 0x0508:
        return this.command;
      case 0x0509:
        return this.fillColor;
      case 0x050a:
        return this.srcOffset;
      case 0x050b:
        return this.dstOffset;
      case 0x050c:
        return this.length;
      default:
        return 0x00;
    }
  }

  public read(address: number): number {
    return this.peek(address);
  }

  public write(address: number, value: number): void {
    const byteVal = value & 0xff;
    switch (address & 0xffff) {
      case 0x0508:
        this.command = byteVal;
        if (byteVal === 0x01) {
          this.executeCLS();
        } else if (byteVal === 0x02) {
          this.executeMemCopy();
        }
        this.command = 0x00; // Tamamlandığında 0'a döner
        break;
      case 0x0509:
        this.fillColor = byteVal;
        break;
      case 0x050a:
        this.srcOffset = byteVal;
        break;
      case 0x050b:
        this.dstOffset = byteVal;
        break;
      case 0x050c:
        this.length = byteVal;
        break;
    }
  }

  private executeCLS(): void {
    const color = this.fillColor & 0xff;
    for (let i = 0; i < 256; i++) {
      this.vram.write(0x0400 + i, color);
    }
    this.lastCommand = 'CLS';
    this.lastActivityTime = Date.now();
    this.totalOperations++;
    this.totalBytesTransferred += 256;

    this.bus.emitControlPulse(
      'DMA_BLIT',
      this.getCycle(),
      `DMA_BLIT CLS: 256B VRAM [0x0400-0x04FF] <- Color 0x${color
        .toString(16)
        .padStart(2, '0')
        .toUpperCase()}`,
      0x0400,
      color,
      'VRAM'
    );
  }

  private executeMemCopy(): void {
    const count = this.length === 0 ? 16 : this.length;
    for (let i = 0; i < count; i++) {
      const srcVal = this.ram.read((this.srcOffset + i) & 0x03ff);
      this.vram.write(0x0400 + ((this.dstOffset + i) & 0xff), srcVal);
    }
    this.lastCommand = 'MEMCOPY';
    this.lastActivityTime = Date.now();
    this.totalOperations++;
    this.totalBytesTransferred += count;

    this.bus.emitControlPulse(
      'DMA_BLIT',
      this.getCycle(),
      `DMA_BLIT MEMCOPY: ${count}B RAM[0x${this.srcOffset
        .toString(16)
        .padStart(2, '0')
        .toUpperCase()}] -> VRAM[0x04${this.dstOffset
        .toString(16)
        .padStart(2, '0')
        .toUpperCase()}]`,
      0x0400 + this.dstOffset,
      count & 0xff,
      'VRAM'
    );
  }

  public getSnapshot(): DMASnapshot {
    return {
      command: this.command,
      fillColor: this.fillColor,
      srcOffset: this.srcOffset,
      dstOffset: this.dstOffset,
      length: this.length,
      lastCommand: this.lastCommand,
      lastActivityTime: this.lastActivityTime,
      totalOperations: this.totalOperations,
      totalBytesTransferred: this.totalBytesTransferred,
    };
  }

  public reset(): void {
    this.command = 0x00;
    this.fillColor = 0x00;
    this.srcOffset = 0x00;
    this.dstOffset = 0x00;
    this.length = 0x00;
    this.lastCommand = 'NONE';
    this.lastActivityTime = 0;
    this.totalOperations = 0;
    this.totalBytesTransferred = 0;
  }
}
