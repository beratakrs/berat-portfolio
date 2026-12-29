import { BusDevice } from './types';

/**
 * 16x16 Piksel Ekran / Mini GPU (VRAM)
 * Adres Aralığı: 0x0100 - 0x01FF (256 byte, her adres 1 piksel: row * 16 + col)
 * Renk Kodları:
 *  0x00 = Siyah / Kapalı
 *  0x01 = Cyan
 *  0x02 = Yeşil
 *  0x03 = Amber / Sarı
 *  0x04 = Kırmızı
 *  0x05 = Beyaz
 *  0x06 = Mor
 *  0x07 = Mavi
 */
export class VRAMDisplay implements BusDevice {
  public readonly id = 'VRAM';
  public readonly name = 'Mini GPU (16x16 VRAM)';
  public readonly startAddress: number;
  public readonly endAddress: number;
  public readonly width = 16;
  public readonly height = 16;

  private readonly pixels: Uint8Array;
  private lastWrittenAddress: number | null = null;
  private writeCount = 0;

  constructor(startAddress = 0x0400) {
    this.startAddress = startAddress & 0xffff;
    this.endAddress = (this.startAddress + 255) & 0xffff;
    this.pixels = new Uint8Array(256);
  }

  public read(address: number): number {
    const offset = (address & 0xffff) - this.startAddress;
    if (offset < 0 || offset >= this.pixels.length) return 0x00;
    return this.pixels[offset];
  }

  public write(address: number, value: number): void {
    const offset = (address & 0xffff) - this.startAddress;
    if (offset < 0 || offset >= this.pixels.length) return;
    this.pixels[offset] = value & 0xff;
    this.lastWrittenAddress = address & 0xffff;
    this.writeCount++;
  }

  public getLastWrittenAddress(): number | null {
    return this.lastWrittenAddress;
  }

  public getWriteCount(): number {
    return this.writeCount;
  }

  public getSnapshot(): Uint8Array {
    return new Uint8Array(this.pixels);
  }

  public reset(): void {
    this.pixels.fill(0);
    this.lastWrittenAddress = null;
    this.writeCount = 0;
  }
}
