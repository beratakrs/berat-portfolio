import { BusDevice, UARTSnapshot } from './types';

/**
 * Memory-Mapped UART / Serial Port Modülü (0x0510 - 0x0513)
 *  - 0x0510 (TX - Transmit): CPU bu adrese ASCII byte yazdığında karakter anında Terminal ekranına basılır (0x0A = yeni satır).
 *  - 0x0511 (RX - Receive): Terminalden gönderilen karakterler FIFO kuyruğunda bekler; CPU okuduğunda sıradaki byte döner.
 *  - 0x0512 (Status Register): Bit 0 = RX Ready (kuyrukta karakter var mı?), Bit 1 = TX Ready (her zaman 1).
 *  - 0x0513 (Command): 0x01 yazıldığında terminal ekranını temizler (CLS).
 */
export class UARTDevice implements BusDevice {
  public readonly id = 'UART';
  public readonly name = 'UART / Serial Terminal Port';
  public readonly startAddress = 0x0510;
  public readonly endAddress = 0x0513;

  private output = '';
  private readonly maxOutputChars = 4000;
  private rxQueue: number[] = [];
  private readonly maxRxQueue = 64;

  private lastTxByte = 0x00;
  private lastRxByte = 0x00;
  private lastTxTime = 0;
  private lastRxTime = 0;
  private txCount = 0;
  private rxCount = 0;

  /**
   * Kullanıcı Terminal giriş satırından bir metin/komut gönderdiğinde karakterleri FIFO RX kuyruğuna ekler.
   */
  public enqueueInput(text: string, appendNewline = true): void {
    for (let i = 0; i < text.length; i++) {
      if (this.rxQueue.length >= this.maxRxQueue) break;
      this.rxQueue.push(text.charCodeAt(i) & 0xff);
    }
    if (appendNewline && this.rxQueue.length < this.maxRxQueue) {
      this.rxQueue.push(0x0a); // '\n'
    }
    this.lastRxTime = Date.now();
  }

  public clearOutput(): void {
    this.output = '';
  }

  public peek(address: number): number {
    switch (address & 0xffff) {
      case 0x0510:
        return this.lastTxByte;
      case 0x0511:
        return this.rxQueue.length > 0 ? this.rxQueue[0] : 0x00;
      case 0x0512:
        // Bit 1 (TX Ready) = 1, Bit 0 (RX Ready) = rxQueue.length > 0 ? 1 : 0
        return 0x02 | (this.rxQueue.length > 0 ? 0x01 : 0x00);
      case 0x0513:
        return 0x00;
      default:
        return 0x00;
    }
  }

  public read(address: number): number {
    const addr = address & 0xffff;
    if (addr === 0x0511) {
      if (this.rxQueue.length === 0) return 0x00;
      const byteVal = this.rxQueue.shift()! & 0xff;
      this.lastRxByte = byteVal;
      this.lastRxTime = Date.now();
      this.rxCount++;
      return byteVal;
    }
    return this.peek(addr);
  }

  public write(address: number, value: number): void {
    const addr = address & 0xffff;
    const byteVal = value & 0xff;

    if (addr === 0x0510) {
      this.lastTxByte = byteVal;
      this.lastTxTime = Date.now();
      this.txCount++;

      if (byteVal === 0x0a) {
        this.output += '\n';
      } else if (byteVal === 0x08) {
        this.output = this.output.slice(0, -1);
      } else if (byteVal >= 0x20 && byteVal <= 0x7e) {
        this.output += String.fromCharCode(byteVal);
      }

      if (this.output.length > this.maxOutputChars) {
        this.output = this.output.slice(-this.maxOutputChars);
      }
    } else if (addr === 0x0513) {
      if (byteVal === 0x01) {
        this.clearOutput();
      }
    }
  }

  public reset(): void {
    this.output = '';
    this.rxQueue = [];
    this.lastTxByte = 0x00;
    this.lastRxByte = 0x00;
    this.lastTxTime = 0;
    this.lastRxTime = 0;
    this.txCount = 0;
    this.rxCount = 0;
  }

  public getSnapshot(): UARTSnapshot {
    return {
      output: this.output,
      rxQueueLength: this.rxQueue.length,
      statusByte: 0x02 | (this.rxQueue.length > 0 ? 0x01 : 0x00),
      lastTxByte: this.lastTxByte,
      lastRxByte: this.lastRxByte,
      lastTxTime: this.lastTxTime,
      lastRxTime: this.lastRxTime,
      txCount: this.txCount,
      rxCount: this.rxCount,
    };
  }
}
