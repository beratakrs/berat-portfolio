import { Opcode } from './ISA';
import { BusDevice, ROMSnapshot } from './types';

/**
 * 256-Byte Salt-Okunur BIOS / Bootloader ROM Çipi (0x0900 - 0x09FF)
 *  - Power-On Self Test (POST) sekansı içerir:
 *    1) 7-Segment LED'e 0xFF (Hex modda "FF" POST kodu) ardından 0x00 yazar.
 *    2) 16x2 Karakter LCD'nin 1. satırına "BIOS v1.0 OK!   ", 2. satırına "BOOTING RAM...  " yazar.
 *    3) Piezo Buzzer'dan kısa bir açılış onay "bip" sesi çalar (0x0504/0x0505).
 *    4) JMP16 0x0000 ile RAM'deki ana programa kontrolü devreder.
 *  - Bu adres aralığına yazma (write) denemeleri engellenir ve ROM_WRITE_PROTECT uyarısı üretir.
 */
export class ROMDevice implements BusDevice {
  public readonly id = 'ROM';
  public readonly name = '256B BIOS / Bootloader ROM';
  public readonly startAddress = 0x0900;
  public readonly endAddress = 0x09ff;

  private readonly data = new Uint8Array(256);
  private lastAccessedAddress: number | null = null;
  private lastActivityTime = 0;
  private writeViolationCount = 0;
  private readonly onWriteViolation?: (address: number, attemptedValue: number) => void;

  constructor(onWriteViolation?: (address: number, attemptedValue: number) => void) {
    this.onWriteViolation = onWriteViolation;
    this.flashFactoryBIOS();
  }

  private flashFactoryBIOS(): void {
    this.data.fill(0x00);

    // Sabit BIOS mesajları: ROM ofset 0x90 (0x0990) ve 0xA0 (0x09A0)
    const line1 = 'BIOS v1.0 POST..'; // 16 byte @ 0x0990
    const line2 = 'DISK->RAM OS... '; // 16 byte @ 0x09A0
    for (let i = 0; i < 16; i++) {
      this.data[0x90 + i] = line1.charCodeAt(i) & 0xff;
      this.data[0xa0 + i] = line2.charCodeAt(i) & 0xff;
    }

    // Bootloader Makine Kodu @ 0x0900:
    //  1) 7-Segment POST kodu "FF"
    //  2) LCD'ye "BIOS v1.0 POST.." / "DISK->RAM OS... " yaz
    //  3) Açılış bip sesi çal
    //  4) Disk [0x0600] doluysa 512 byte OS imajını DISK (0x0600-0x07FF) -> RAM (0x0000-0x01FF) kopyala
    //  5) JMP16 0x0000 ile kontrolü Micro-OS Kernel'e devret
    const code: number[] = [
      // 0x0900: LDI R0, 0x01 -> 7-Segment Hex Mod (0x0507 = 1)
      Opcode.LDI, 0x00, 0x01,
      // 0x0903: STORE16 R0, [0x0507]
      Opcode.STORE16, 0x00, 0x07, 0x05,
      // 0x0907: LDI R0, 0xFF -> POST Kodu "FF" (0x0506 = 0xFF)
      Opcode.LDI, 0x00, 0xff,
      // 0x090A: STORE16 R0, [0x0506]
      Opcode.STORE16, 0x00, 0x06, 0x05,

      // LCD Satır 1 & 2 kopyalama döngüsü: 32 karakter [0x0990+R4] -> [0x0800+R4]
      // 0x090E: LDI R1, 0x90 (ROM kaynak ofseti: 0x90..0xAF)
      Opcode.LDI, 0x01, 0x90,
      // 0x0911: LDI R4, 0x00 (LCD hedef ofseti: 0x00..0x1F)
      Opcode.LDI, 0x04, 0x00,
      // 0x0914: LDI R5, 32 (32 karakter)
      Opcode.LDI, 0x05, 0x20,

      // 0x0917 (POST_LCD_LOOP): LOADX R2, [0x0900+R1]
      Opcode.LOADX, 0x09, (2 << 4) | 1,
      // 0x091A: STOREX R2, [0x0800+R4]
      Opcode.STOREX, 0x08, (2 << 4) | 4,
      // 0x091D: INC R1
      Opcode.INC, 0x01,
      // 0x091F: INC R4
      Opcode.INC, 0x04,
      // 0x0921: DEC R5
      Opcode.DEC, 0x05,
      // 0x0923: JNZ16 0x0917
      Opcode.JNZ16, 0x17, 0x09,

      // POST Başarılı Kısa Açılış Bip Sesi (~880 Hz, ~110 ms)
      // 0x0926: LDI R0, 0x8A
      Opcode.LDI, 0x00, 0x8a,
      // 0x0929: STORE16 R0, [0x0504]
      Opcode.STORE16, 0x00, 0x04, 0x05,
      // 0x092D: LDI R0, 0x16
      Opcode.LDI, 0x00, 0x16,
      // 0x0930: STORE16 R0, [0x0505]
      Opcode.STORE16, 0x00, 0x05, 0x05,

      // Disk Boot Kontrolü: Mini-FS KERNEL.SYS [0x1100] == 0x00 ise kopyalamayı atla
      // 0x0934: LOAD16 R0, [0x1100]
      Opcode.LOAD16, 0x00, 0x00, 0x11,
      // 0x0938: CMPI R0, 0x00
      Opcode.CMPI, 0x00, 0x00,
      // 0x093B: JZ16 0x0952 (BOOT_HANDOFF)
      Opcode.JZ16, 0x52, 0x09,

      // 4 KB Mini-FS OS Alanı (0x1100-0x12FF KERNEL.SYS) -> Ana RAM (0x0000-0x01FF) 512B Kopyalama
      // 0x093E: LDI R4, 0x00
      Opcode.LDI, 0x04, 0x00,
      // 0x0941 (DISK_COPY_LOOP): LOADX R2, [0x1100+R4]
      Opcode.LOADX, 0x11, (2 << 4) | 4,
      // 0x0944: STOREX R2, [0x0000+R4]
      Opcode.STOREX, 0x00, (2 << 4) | 4,
      // 0x0947: LOADX R2, [0x1200+R4]
      Opcode.LOADX, 0x12, (2 << 4) | 4,
      // 0x094A: STOREX R2, [0x0100+R4]
      Opcode.STOREX, 0x01, (2 << 4) | 4,
      // 0x094D: INC R4 (255 -> 0 olduğunda Z=1)
      Opcode.INC, 0x04,
      // 0x094F: JNZ16 0x0941
      Opcode.JNZ16, 0x41, 0x09,

      // 0x0952 (BOOT_HANDOFF): 7-Segment'i 00 Decimal moda hazırla
      // 0x0952: LDI R0, 0x00
      Opcode.LDI, 0x00, 0x00,
      // 0x0955: STORE16 R0, [0x0507]
      Opcode.STORE16, 0x00, 0x07, 0x05,
      // 0x0959: STORE16 R0, [0x0506]
      Opcode.STORE16, 0x00, 0x06, 0x05,

      // Yazmaçları temizle ve RAM [0x0000] Micro-OS Kernel'e zıpla!
      // 0x095D: LDI R1, 0x00
      Opcode.LDI, 0x01, 0x00,
      // 0x0960: LDI R2, 0x00
      Opcode.LDI, 0x02, 0x00,
      // 0x0963: LDI R4, 0x00
      Opcode.LDI, 0x04, 0x00,
      // 0x0966: LDI R5, 0x00
      Opcode.LDI, 0x05, 0x00,
      // 0x0969: JMP16 0x0000
      Opcode.JMP16, 0x00, 0x00,
    ];

    for (let i = 0; i < code.length; i++) {
      this.data[i] = code[i] & 0xff;
    }
  }

  public getCodeEndAddress(): number {
    return 0x096c;
  }

  public peek(address: number): number {
    const offset = (address & 0xffff) - this.startAddress;
    if (offset < 0 || offset >= this.data.length) return 0x00;
    return this.data[offset];
  }

  public read(address: number): number {
    const offset = (address & 0xffff) - this.startAddress;
    if (offset < 0 || offset >= this.data.length) return 0x00;
    this.lastAccessedAddress = address & 0xffff;
    this.lastActivityTime = Date.now();
    return this.data[offset];
  }

  public write(address: number, value: number): void {
    // Salt-okunur bellek: Yazma engellenir!
    this.writeViolationCount++;
    this.lastAccessedAddress = address & 0xffff;
    this.lastActivityTime = Date.now();
    this.onWriteViolation?.(address & 0xffff, value & 0xff);
  }

  public reset(): void {
    this.lastAccessedAddress = null;
    this.lastActivityTime = 0;
  }

  public getSnapshot(): ROMSnapshot {
    return {
      data: new Uint8Array(this.data),
      lastAccessedAddress: this.lastAccessedAddress,
      lastActivityTime: this.lastActivityTime,
      writeViolationCount: this.writeViolationCount,
    };
  }
}
