import { BusDevice, MMUSnapshot, PrivilegeMode } from './types';

export const MMU_FAULT_NONE             = 0x00;
export const MMU_FAULT_KERNEL_WRITE     = 0x01; // USER modunda 0x0000 - 0x00FF Kernel alanına yazma
export const MMU_FAULT_ROM_WRITE        = 0x02; // USER modunda 0x0900 - 0x09FF BIOS ROM alanına yazma
export const MMU_FAULT_MMU_REG_WRITE    = 0x03; // USER modunda MMU kontrol yazmaçlarını değiştirme

/**
 * Basit Bellek Yönetim Birimi / Memory Management Unit (MMU • 0x0514 - 0x0517)
 *  - KERNEL (Mod 0): Tüm adreslere (ROM salt-okunur fiziksel sınırı hariç) tam erişim izni vardır.
 *  - USER   (Mod 1):
 *      * 0x0000 - 0x00FF (Kernel / OS Kod Alanı): YAZMA KORUMALI -> SEGFAULT!
 *      * 0x0900 - 0x09FF (BIOS / ROM Alanı):      YAZMA KORUMALI -> SEGFAULT!
 *      * 0x0514 - 0x0517 (MMU Kontrol Portları):  YAZMA KORUMALI -> SEGFAULT!
 *
 * Memory-Mapped MMU Yazmaçları:
 *  - 0x0514: MMU Control (Bit 0 = MMU Enable, Bit 1 = USER moduna geçiş tetikleyici)
 *  - 0x0515: Son Hata Veren Adres Low Byte (Fault Address Low)
 *  - 0x0516: Son Hata Kodu (0x01 = Kernel Write, 0x02 = ROM Write, 0x03 = MMU Reg Write)
 *  - 0x0517: Son Hata Veren Adres High Byte (Fault Address High)
 */
export class MMUDevice implements BusDevice {
  public readonly id = 'MMU';
  public readonly name = 'Memory Management Unit (MMU)';
  public readonly startAddress = 0x0514;
  public readonly endAddress = 0x0517;

  private enabled = true;
  private faultAddress: number | null = null;
  private faultCode = MMU_FAULT_NONE;
  private faultCount = 0;
  private lastFaultTime = 0;

  private readonly getPrivilegeMode: () => PrivilegeMode;
  private readonly setPrivilegeMode: (mode: PrivilegeMode) => void;

  constructor(
    getPrivilegeMode: () => PrivilegeMode,
    setPrivilegeMode: (mode: PrivilegeMode) => void
  ) {
    this.getPrivilegeMode = getPrivilegeMode;
    this.setPrivilegeMode = setPrivilegeMode;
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

  /**
   * SystemBus.write() öncesinde çağrılır.
   * İzin varsa null döner; ihlal varsa SEGFAULT kaydı oluşturup hata bilgisini döner.
   */
  public checkWriteAccess(
    address: number
  ): { allowed: true } | { allowed: false; faultCode: number; reason: string } {
    if (!this.enabled) {
      return { allowed: true };
    }

    const mode = this.getPrivilegeMode();
    if (mode === 'KERNEL') {
      return { allowed: true };
    }

    const addr = address & 0xffff;

    // USER Modu Korumalı Bölgeler:
    if (addr >= 0x0000 && addr <= 0x00ff) {
      this.recordFault(addr, MMU_FAULT_KERNEL_WRITE);
      return {
        allowed: false,
        faultCode: MMU_FAULT_KERNEL_WRITE,
        reason: 'Kernel Space (0x0000–0x00FF) Write Protected in USER mode',
      };
    }

    if (addr >= 0x0900 && addr <= 0x09ff) {
      this.recordFault(addr, MMU_FAULT_ROM_WRITE);
      return {
        allowed: false,
        faultCode: MMU_FAULT_ROM_WRITE,
        reason: 'BIOS ROM (0x0900–0x09FF) Write Protected in USER mode',
      };
    }

    if (addr >= this.startAddress && addr <= this.endAddress) {
      this.recordFault(addr, MMU_FAULT_MMU_REG_WRITE);
      return {
        allowed: false,
        faultCode: MMU_FAULT_MMU_REG_WRITE,
        reason: 'MMU Control Registers Protected in USER mode',
      };
    }

    return { allowed: true };
  }

  private recordFault(address: number, code: number): void {
    this.faultAddress = address & 0xffff;
    this.faultCode = code;
    this.faultCount++;
    this.lastFaultTime = Date.now();
  }

  public clearFault(): void {
    this.faultCode = MMU_FAULT_NONE;
    this.faultAddress = null;
  }

  public peek(address: number): number {
    switch (address & 0xffff) {
      case 0x0514:
        return (
          (this.enabled ? 0x01 : 0x00) |
          (this.getPrivilegeMode() === 'USER' ? 0x02 : 0x00)
        );
      case 0x0515:
        return this.faultAddress !== null ? this.faultAddress & 0xff : 0x00;
      case 0x0516:
        return this.faultCode & 0xff;
      case 0x0517:
        return this.faultAddress !== null ? (this.faultAddress >> 8) & 0xff : 0x00;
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
      case 0x0514:
        this.enabled = (byteVal & 0x01) !== 0;
        if ((byteVal & 0x02) !== 0) {
          this.setPrivilegeMode('USER');
        } else {
          this.setPrivilegeMode('KERNEL');
        }
        break;
      case 0x0516:
        if (byteVal === 0x00) {
          this.clearFault();
        }
        break;
    }
  }

  public reset(): void {
    this.faultAddress = null;
    this.faultCode = MMU_FAULT_NONE;
    this.faultCount = 0;
    this.lastFaultTime = 0;
  }

  public getSnapshot(): MMUSnapshot {
    return {
      enabled: this.enabled,
      privilegeMode: this.getPrivilegeMode(),
      faultAddress: this.faultAddress,
      faultCode: this.faultCode,
      faultCount: this.faultCount,
      lastFaultTime: this.lastFaultTime,
      kernelRange: '0x0000 – 0x00FF',
      userWritableRange: '0x0100 – 0x08FF, 0x1000 – 0x8FFF',
    };
  }
}
