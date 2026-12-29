import { BusDevice, DisplaySnapshot } from './types';

/**
 * 2 Haneli 7-Segment LED Skor Göstergesi + 16x2 Karakter LCD Ekran Modülü.
 * SystemBus üzerinde iki ayrı adres aralığına eşlenir:
 *  - 0x0506 - 0x0507: 7-Segment LED (0x0506 = değer, 0x0507 = mod [0: Decimal, 1: Hex])
 *  - 0x0800 - 0x081F: 16x2 Karakter LCD (0x0800-0x080F Satır 1, 0x0810-0x081F Satır 2)
 */
export class DisplayDevice {
  private sevenSegValue = 0x00;
  private sevenSegMode: 0 | 1 = 0; // 0 = Decimal, 1 = Hex
  private readonly lcdBuffer = new Uint8Array(32); // 32 ASCII karakter (2 satır x 16)
  private lastActivityTime = 0;
  private lastWrittenAddress: number | null = null;
  private writeCount = 0;

  constructor() {
    this.lcdBuffer.fill(0x20); // Boşluk (Space)
  }

  public createSevenSegBusPort(): BusDevice {
    return {
      id: 'DISPLAY',
      name: '7-Segment LED Display',
      startAddress: 0x0506,
      endAddress: 0x0507,
      peek: (addr) => this.peekSevenSeg(addr),
      read: (addr) => this.peekSevenSeg(addr),
      write: (addr, val) => this.writeSevenSeg(addr, val),
      reset: () => this.resetSevenSeg(),
    };
  }

  public createLCDBusPort(): BusDevice {
    return {
      id: 'DISPLAY',
      name: '16x2 Character LCD',
      startAddress: 0x0800,
      endAddress: 0x081f,
      peek: (addr) => this.peekLCD(addr),
      read: (addr) => this.peekLCD(addr),
      write: (addr, val) => this.writeLCD(addr, val),
      reset: () => this.resetLCD(),
    };
  }

  private peekSevenSeg(address: number): number {
    const addr = address & 0xffff;
    if (addr === 0x0506) return this.sevenSegValue;
    if (addr === 0x0507) return this.sevenSegMode;
    return 0x00;
  }

  private writeSevenSeg(address: number, value: number): void {
    const addr = address & 0xffff;
    const byteVal = value & 0xff;
    if (addr === 0x0506) {
      this.sevenSegValue = byteVal;
    } else if (addr === 0x0507) {
      this.sevenSegMode = byteVal ? 1 : 0;
    }
    this.lastWrittenAddress = addr;
    this.lastActivityTime = Date.now();
    this.writeCount++;
  }

  private peekLCD(address: number): number {
    const offset = (address & 0xffff) - 0x0800;
    if (offset < 0 || offset >= 32) return 0x20;
    return this.lcdBuffer[offset];
  }

  private writeLCD(address: number, value: number): void {
    const offset = (address & 0xffff) - 0x0800;
    if (offset < 0 || offset >= 32) return;
    const byteVal = value & 0xff;
    // 0x00 yazılırsa boşluk olarak göster
    this.lcdBuffer[offset] = byteVal === 0 ? 0x20 : byteVal;
    this.lastWrittenAddress = address & 0xffff;
    this.lastActivityTime = Date.now();
    this.writeCount++;
  }

  private resetSevenSeg(): void {
    this.sevenSegValue = 0x00;
    this.sevenSegMode = 0;
  }

  private resetLCD(): void {
    this.lcdBuffer.fill(0x20);
    this.lastWrittenAddress = null;
    this.lastActivityTime = 0;
    this.writeCount = 0;
  }

  public getFormattedSevenSeg(): string {
    if (this.sevenSegMode === 1) {
      return this.sevenSegValue.toString(16).padStart(2, '0').toUpperCase();
    }
    const dec = this.sevenSegValue % 100;
    return dec.toString(10).padStart(2, '0');
  }

  private decodeLine(start: number, length: number): string {
    let out = '';
    for (let i = start; i < start + length; i++) {
      const code = this.lcdBuffer[i];
      out += code >= 0x20 && code <= 0x7e ? String.fromCharCode(code) : ' ';
    }
    return out;
  }

  public getSnapshot(): DisplaySnapshot {
    return {
      sevenSegValue: this.sevenSegValue,
      sevenSegMode: this.sevenSegMode,
      sevenSegText: this.getFormattedSevenSeg(),
      lcdBytes: new Uint8Array(this.lcdBuffer),
      lcdLine1: this.decodeLine(0, 16),
      lcdLine2: this.decodeLine(16, 16),
      lastWrittenAddress: this.lastWrittenAddress,
      lastActivityTime: this.lastActivityTime,
      writeCount: this.writeCount,
    };
  }
}
