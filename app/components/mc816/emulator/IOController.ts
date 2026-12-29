import { BusDevice, IOControllerSnapshot } from './types';

/**
 * Memory-Mapped I/O, PRNG & Hardware Timer Denetleyicisi
 * Adres Haritası (0x0500 - 0x050F):
 *  - 0x0500: Klavye / Input Portu (son basılan tuşun kodu)
 *  - 0x0501: Input Ready Flag (1 = yeni tuş var, okunduğunda 0 olur)
 *  - 0x0502: PRNG / Rastgele Sayı Üreteci (her okumada 0x00 - 0xFF arası yeni değer)
 *  - 0x0503: Hardware Timer (her N CPU döngüsünde otomatik 1 artan, 0xFF sonrası 0x00'a dönen 8-bit sayaç)
 */
export class IOController implements BusDevice {
  public readonly id = 'IO';
  public readonly name = 'MMIO & Hardware Timer';
  public readonly startAddress = 0x0500;
  public readonly endAddress = 0x0503;

  private lastKeyCode = 0x00;
  private lastKeyLabel = 'NONE';
  private inputReady = 0;
  private lastKeyTimestamp = 0;

  private rngState = 0x5a3c9e17;
  private lastRandom = 0x00;

  private timerCounter = 0x00;
  private cycleAccumulator = 0;
  private readonly cyclesPerTimerTick: number;

  constructor(cyclesPerTimerTick = 8) {
    this.cyclesPerTimerTick = Math.max(1, cyclesPerTimerTick);
  }

  public tickCycles(cycles = 1): void {
    this.cycleAccumulator += cycles;
    while (this.cycleAccumulator >= this.cyclesPerTimerTick) {
      this.cycleAccumulator -= this.cyclesPerTimerTick;
      this.timerCounter = (this.timerCounter + 1) & 0xff;
    }
  }

  public pushKey(code: number, label: string): void {
    this.lastKeyCode = code & 0xff;
    this.lastKeyLabel = label;
    this.inputReady = 1;
    this.lastKeyTimestamp = Date.now();
  }

  public peek(address: number): number {
    const addr = address & 0xffff;
    switch (addr) {
      case 0x0500:
        return this.lastKeyCode;
      case 0x0501:
        return this.inputReady;
      case 0x0502:
        return this.lastRandom;
      case 0x0503:
        return this.timerCounter;
      default:
        return 0x00;
    }
  }

  public read(address: number): number {
    const addr = address & 0xffff;
    switch (addr) {
      case 0x0500: {
        // Klavye portu okunduğunda Input Ready bayrağı otomatik sıfırlanır
        this.inputReady = 0;
        return this.lastKeyCode;
      }
      case 0x0501: {
        return this.inputReady;
      }
      case 0x0502: {
        let x = this.rngState | 0;
        x ^= x << 13;
        x ^= x >>> 17;
        x ^= x << 5;
        this.rngState = x === 0 ? 0x12345678 : x;
        this.lastRandom = (this.rngState >>> 0) & 0xff;
        return this.lastRandom;
      }
      case 0x0503: {
        return this.timerCounter;
      }
      default:
        return 0x00;
    }
  }

  public write(address: number, value: number): void {
    const addr = address & 0xffff;
    if (addr === 0x0501) {
      this.inputReady = value ? 1 : 0;
    } else if (addr === 0x0502 && (value & 0xff) !== 0) {
      this.rngState = ((this.rngState << 8) ^ (value & 0xff)) >>> 0;
    } else if (addr === 0x0503) {
      this.timerCounter = value & 0xff;
      this.cycleAccumulator = 0;
    }
  }

  public getSnapshot(): IOControllerSnapshot {
    return {
      lastKeyCode: this.lastKeyCode,
      lastKeyLabel: this.lastKeyLabel,
      inputReady: this.inputReady === 1,
      lastRandom: this.lastRandom,
      timerCounter: this.timerCounter,
      lastKeyTimestamp: this.lastKeyTimestamp,
    };
  }

  public reset(): void {
    this.lastKeyCode = 0x00;
    this.lastKeyLabel = 'NONE';
    this.inputReady = 0;
    this.lastKeyTimestamp = 0;
    this.lastRandom = 0x00;
    this.rngState = 0x5a3c9e17;
    this.timerCounter = 0x00;
    this.cycleAccumulator = 0;
  }
}
