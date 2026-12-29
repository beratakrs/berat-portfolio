import { BusDevice, IRQSnapshot } from './types';

export const IRQ_BIT_KEYBOARD  = 0x01; // Bit 0
export const IRQ_BIT_TIMER     = 0x02; // Bit 1
export const IRQ_BIT_MMU_FAULT = 0x04; // Bit 2 (Memory / Segmentation Fault)

/**
 * Interrupt Controller / IRQ (0x050D - 0x050F)
 *  - 0x050D (IE - Interrupt Enable): Bit 0 = Klavye IRQ, Bit 1 = Timer IRQ
 *  - 0x050E (IF - Interrupt Flags): Hangi donanımın kesme ürettiğini tutar (okunduğunda veya 0x00 yazıldığında temizlenir)
 *  - 0x050F (IVT - Interrupt Vector Address): ISR adresinin düşük byte'ı (0x00XX)
 */
export class InterruptController implements BusDevice {
  public readonly id = 'IRQ';
  public readonly name = 'Interrupt Controller (IRQ)';
  public readonly startAddress = 0x050d;
  public readonly endAddress = 0x050f;

  private interruptEnable = 0x00; // IE (0x050D)
  private interruptFlags = 0x00;  // IF (0x050E)
  private vectorAddress = 0x00;   // IVT (0x050F)

  private lastIrqSource: 'NONE' | 'KEYBOARD' | 'TIMER' | 'MMU_FAULT' = 'NONE';
  private lastIrqTime = 0;
  private totalIrqCount = 0;

  public raiseKeyboardIRQ(): void {
    if ((this.interruptEnable & IRQ_BIT_KEYBOARD) !== 0) {
      this.interruptFlags |= IRQ_BIT_KEYBOARD;
    }
  }

  public raiseTimerIRQ(): void {
    if ((this.interruptEnable & IRQ_BIT_TIMER) !== 0) {
      this.interruptFlags |= IRQ_BIT_TIMER;
    }
  }

  public raiseMemoryFaultIRQ(): boolean {
    if ((this.interruptEnable & IRQ_BIT_MMU_FAULT) !== 0) {
      this.interruptFlags |= IRQ_BIT_MMU_FAULT;
      return true;
    }
    return false;
  }

  public hasPendingIRQ(): boolean {
    return (this.interruptFlags & this.interruptEnable) !== 0;
  }

  /**
   * CPU kesmeyi kabul edip ISR'ye zıplarken çağrılır.
   * İlgili kesme bayrağını temizler ve vektör adresini (0x00XX) döndürür.
   */
  public acknowledgeIRQ(): {
    vector: number;
    source: 'KEYBOARD' | 'TIMER' | 'MMU_FAULT';
  } {
    const active = this.interruptFlags & this.interruptEnable;
    let source: 'KEYBOARD' | 'TIMER' | 'MMU_FAULT' = 'KEYBOARD';
    if ((active & IRQ_BIT_MMU_FAULT) !== 0) {
      this.interruptFlags &= ~IRQ_BIT_MMU_FAULT;
      source = 'MMU_FAULT';
    } else if ((active & IRQ_BIT_KEYBOARD) !== 0) {
      this.interruptFlags &= ~IRQ_BIT_KEYBOARD;
      source = 'KEYBOARD';
    } else if ((active & IRQ_BIT_TIMER) !== 0) {
      this.interruptFlags &= ~IRQ_BIT_TIMER;
      source = 'TIMER';
    }
    this.lastIrqSource = source;
    this.lastIrqTime = Date.now();
    this.totalIrqCount++;
    return { vector: this.vectorAddress & 0x00ff, source };
  }

  public peek(address: number): number {
    switch (address & 0xffff) {
      case 0x050d:
        return this.interruptEnable;
      case 0x050e:
        return this.interruptFlags;
      case 0x050f:
        return this.vectorAddress;
      default:
        return 0x00;
    }
  }

  public read(address: number): number {
    const addr = address & 0xffff;
    if (addr === 0x050e) {
      const val = this.interruptFlags;
      this.interruptFlags = 0x00; // Okunduğunda temizlenir
      return val;
    }
    return this.peek(addr);
  }

  public write(address: number, value: number): void {
    const byteVal = value & 0xff;
    switch (address & 0xffff) {
      case 0x050d:
        this.interruptEnable = byteVal;
        break;
      case 0x050e:
        this.interruptFlags = byteVal === 0 ? 0x00 : this.interruptFlags & ~byteVal;
        break;
      case 0x050f:
        this.vectorAddress = byteVal;
        break;
    }
  }

  public getSnapshot(cpuInterruptsEnabled: boolean): IRQSnapshot {
    return {
      interruptEnable: this.interruptEnable,
      interruptFlags: this.interruptFlags,
      vectorAddress: this.vectorAddress,
      cpuInterruptsEnabled,
      lastIrqSource: this.lastIrqSource,
      lastIrqTime: this.lastIrqTime,
      totalIrqCount: this.totalIrqCount,
    };
  }

  public reset(): void {
    this.interruptEnable = 0x00;
    this.interruptFlags = 0x00;
    this.vectorAddress = 0x00;
    this.lastIrqSource = 'NONE';
    this.lastIrqTime = 0;
    this.totalIrqCount = 0;
  }
}
