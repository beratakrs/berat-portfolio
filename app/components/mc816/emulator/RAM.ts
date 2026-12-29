import { BusDevice } from './types';

/**
 * 256-Byte Ana Bellek Modülü (0x0000 - 0x00FF varsayılan adres aralığı).
 * Genişletilebilir yapıda tasarlanmıştır.
 */
export class RAM implements BusDevice {
  public readonly id = 'RAM';
  public readonly name = '1KB Static RAM';
  public readonly startAddress: number;
  public readonly endAddress: number;
  private readonly data: Uint8Array;

  constructor(startAddress = 0x0000, size = 1024) {
    this.startAddress = startAddress & 0xffff;
    this.endAddress = (this.startAddress + size - 1) & 0xffff;
    this.data = new Uint8Array(size);
  }

  public read(address: number): number {
    const offset = (address & 0xffff) - this.startAddress;
    if (offset < 0 || offset >= this.data.length) {
      return 0x00;
    }
    return this.data[offset];
  }

  public write(address: number, value: number): void {
    const offset = (address & 0xffff) - this.startAddress;
    if (offset < 0 || offset >= this.data.length) {
      return;
    }
    this.data[offset] = value & 0xff;
  }

  public loadBytes(offsetAddress: number, bytes: ArrayLike<number>): void {
    for (let i = 0; i < bytes.length; i++) {
      this.write(offsetAddress + i, bytes[i]);
    }
  }

  public getSnapshot(): Uint8Array {
    return new Uint8Array(this.data);
  }

  public reset(): void {
    this.data.fill(0);
  }
}
