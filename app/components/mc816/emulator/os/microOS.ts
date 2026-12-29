import { assemble, AssemblyResult } from '../assembler';
import { PresetProgram } from '../ISA';

/**
 * Helper: Metni assembler .BYTE satırlarına çevirir (okunaklı ASCII karakterler + kontrol baytları).
 */
function formatAsmBytes(text: string, nullTerminated = true): string {
  const parts: string[] = [];
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i) & 0xff;
    if (code >= 0x20 && code <= 0x7e && code !== 0x27 && code !== 0x2c && code !== 0x3b) {
      parts.push(`'${text[i]}'`);
    } else {
      parts.push(`0x${code.toString(16).padStart(2, '0').toUpperCase()}`);
    }
  }
  if (nullTerminated) {
    parts.push('0x00');
  }
  return `.BYTE ${parts.join(', ')}`;
}

/**
 * Micro-OS v1.0 — Kernel + Etkileşimli UART Komut Yorumlayıcısı (Shell)
 * Bellek Yerleşimi (512B Mini Disk İmajına tam sığar: 0x0000 - 0x01FF):
 *  - 0x0000 - 0x0134: Kernel Açılışı, LCD/7-Seg Başlatma, UART Shell & Komut İşleyicileri
 *  - 0x0136 - 0x01FF: Sabit Metin Tablosu (Page 0x01 -> LOADX R0, [0x0100+R1])
 *  - 0x0200 - 0x021F: CLI Satır Tamponu (User/Data RAM; Kernel 0x0000-0x00FF alanına dokunmaz)
 *  - 0x0300 - 0x03FF: Donanım Yığını (Stack, SP = 0x03FF)
 */
export const MICRO_OS_ASM_SOURCE = `; ============================================================
; Micro-OS v1.0 — Mini İşletim Sistemi (Kernel + UART Shell)
; BIOS Boot (0x0900) tarafından Disk [0x0600] -> RAM [0x0000] kopyalanır.
; Komutlar: HELP, VER, BEEP, CLS, MEM, DISK
; ============================================================

KERNEL_INIT:
  ; 1. MMU Korumasını Aktif Et (KERNEL Modunda, 0x0000-0x00FF korumalı)
  LDI R0, 0x01
  STORE16 R0, [0x0514]       ; MMU Enable = 1 (Kernel Mode)

  ; 2. 7-Segment LED: 01 (OS Aktif Kodu, Decimal Mod)
  STORE16 R0, [0x0506]       ; 7-Seg Değer = 01
  LDI R0, 0x00
  STORE16 R0, [0x0507]       ; 7-Seg Mod = Decimal

  ; 3. 16x2 LCD Ekranı Güncelle ("MICRO-OS v1.0" / "READY ON UART")
  LDI R1, STR_VER            ; İlk 13 karakter "MICRO-OS v1.0"
  LDI R2, 0x00               ; LCD Satır 1 (0x0800)
  CALL LCD_PUT

  LDI R1, STR_LCD2           ; "READY ON UART"
  LDI R2, 0x10               ; LCD Satır 2 (0x0810)
  CALL LCD_PUT

  ; 4. UART Terminal Karşılama Mesajı
  LDI R1, STR_BANNER
  CALL PUTS

; ------------------------------------------------------------
; CLI / SHELL ANA DÖNGÜSÜ
; ------------------------------------------------------------
PROMPT_LOOP:
  LDI R1, STR_PROMPT         ; "> " istemi bas
  CALL PUTS
  LDI R6, 0x00               ; Satır tamponu uzunluğu = 0

RX_WAIT:
  LOAD16 R0, [0x0512]        ; UART Status (Bit0=RX_RDY, Bit1=TX_RDY)
  CMPI R0, 0x03              ; RX hazır mı?
  JNZ RX_WAIT

  LOAD16 R0, [0x0511]        ; Karakteri RX FIFO'dan oku
  STORE16 R0, [0x0510]       ; Ekrana yansıt (Echo)

  CMPI R0, 0x0A              ; Enter (LF / 0x0A) geldi mi?
  JZ DISPATCH

  ; Küçük harfi ('a'-'z') büyük harfe çevir
  CMPI R0, 0x61
  JC STORE_CH
  SUBI R0, 0x20

STORE_CH:
  STOREX R0, [0x0200+R6]     ; Tampon [0x0200+R6] = karakter
  INC R6
  JMP RX_WAIT

; ------------------------------------------------------------
; KOMUT YORUMLAYICI (DISPATCHER)
; ------------------------------------------------------------
DISPATCH:
  CMPI R6, 0x00              ; Boş satır ise sadece yeni istem bas
  JZ PROMPT_LOOP

  ; Tamponu null-terminate et (SYSCALL 6 Mini-FS komut yorumlayıcısı için)
  LDI R0, 0x00
  STOREX R0, [0x0200+R6]

  LOAD16 R0, [0x0200]        ; İlk karakteri oku
  CMPI R6, 3                 ; 3 harfli çekirdek komutlar: VER, CLS, MEM
  JZ CHECK_LEN3
  CMPI R6, 4                 ; 4 harfli çekirdek komutlar: HELP, BEEP, DISK
  JNZ DO_FS_CMD

  CMPI R0, 'H'
  JZ DO_HELP
  CMPI R0, 'B'
  JZ DO_BEEP
  CMPI R0, 'D'
  JZ DO_DISK
  JMP DO_FS_CMD

CHECK_LEN3:
  CMPI R0, 'V'
  JZ DO_VER
  CMPI R0, 'C'
  JZ DO_CLS
  CMPI R0, 'M'
  JZ DO_MEM

DO_FS_CMD:
  ; Mini-FS dosya komutları (DIR/LS, TYPE, SAVE, DEL, RUN) -> SYSCALL 6 (Kernel FS Bridge)
  SYSCALL 6
  JMP PROMPT_LOOP

PRINT_DONE:
  CALL PUTS
  JMP PROMPT_LOOP

; ------------------------------------------------------------
; KOMUT İŞLEYİCİLERİ (HELP, VER, DISK, BEEP, CLS, MEM)
; ------------------------------------------------------------
DO_HELP:
  LDI R1, STR_HELP
  JMP PRINT_DONE

DO_VER:
  LDI R1, STR_VER
  JMP PRINT_DONE

DO_DISK:
  LDI R1, STR_DISK
  JMP PRINT_DONE

DO_BEEP:
  LDI R0, 0x7A               ; ~790 Hz sistem bip sesi
  STORE16 R0, [0x0504]
  LDI R0, 0x1E               ; ~150 ms
  STORE16 R0, [0x0505]
  LDI R1, STR_BEEP
  JMP PRINT_DONE

DO_CLS:
  LDI R0, 0x00
  STORE16 R0, [0x0509]       ; DMA Fill Color = Siyah
  LDI R0, 0x01
  STORE16 R0, [0x0508]       ; DMA CLS -> 16x16 GPU Temizle
  STORE16 R0, [0x0513]       ; UART Terminal Temizle
  JMP PROMPT_LOOP

DO_MEM:
  LDI R1, STR_MEM            ; "RAM:1024B MMU:ON L1:"
  CALL PUTS
  LOAD16 R0, [0x0518]        ; Canlı L1 Cache Hit Oranı (0..99)
  LDI R2, 0x30               ; Onlar basamağı ('0')
MEM_DIV:
  CMPI R0, 10
  JC MEM_OUT
  SUBI R0, 10
  INC R2
  JMP MEM_DIV
MEM_OUT:
  STORE16 R2, [0x0510]       ; Onlar basamağını yaz
  ADDI R0, 0x30
  STORE16 R0, [0x0510]       ; Birler basamağını yaz
  LDI R1, STR_PCT_NL         ; "% + LF"
  JMP PRINT_DONE

; ------------------------------------------------------------
; ALT PROGRAMLAR (LCD_PUT & PUTS)
; ------------------------------------------------------------
LCD_PUT:
  LDI R3, 13                 ; 13 karakter kopyala + 3 boşlukla satırı temizle
LCD_LP1:
  LOADX R0, [0x0100+R1]
  STOREX R0, [0x0800+R2]
  INC R1
  INC R2
  DEC R3
  JNZ LCD_LP1
  LDI R0, 0x20               ; Kalan 3 sütuna boşluk yaz
  LDI R3, 3
LCD_LP2:
  STOREX R0, [0x0800+R2]
  INC R2
  DEC R3
  JNZ LCD_LP2
  RET

PUTS:
  LOADX R0, [0x0100+R1]      ; Page 0x01 metin tablosundan oku
  CMPI R0, 0x00              ; Null terminator?
  JZ PUTS_RET
  STORE16 R0, [0x0510]       ; UART TX portuna gönder
  INC R1
  JMP PUTS
PUTS_RET:
  RET

; ------------------------------------------------------------
; SABİT METİN TABLOSU (Page 0x01: 0x0148 - 0x01FF)
; ------------------------------------------------------------
.ORG 0x0148
STR_BANNER:
  ${formatAsmBytes('MICRO-OS v1.0 READY\nTYPE HELP\n')}
STR_PROMPT:
  ${formatAsmBytes('> ')}
STR_LCD2:
  ${formatAsmBytes('READY ON UART', false)}
STR_HELP:
  ${formatAsmBytes('HELP,VER,BEEP,CLS,MEM,DISK,PS,MT\nDIR,TYPE,SAVE,DEL,RUN,GUI\n')}
STR_VER:
  ${formatAsmBytes('MICRO-OS v1.0 (MMU+FS)\n')}
STR_BEEP:
  ${formatAsmBytes('BEEP OK\n')}
STR_MEM:
  ${formatAsmBytes('RAM:1024B MMU:ON L1:')}
STR_DISK:
  ${formatAsmBytes('DISK 0x1000: FS OK\n')}
STR_PCT_NL:
  ${formatAsmBytes('%\n')}
`;

const compiledMicroOS: AssemblyResult = assemble(MICRO_OS_ASM_SOURCE);

if (!compiledMicroOS.success) {
  const errText = compiledMicroOS.errors
    .map((e) => `L${e.line}: ${e.message}`)
    .join('; ');
  throw new Error(`Micro-OS v1.0 derleme hatası: ${errText}`);
}

/**
 * 512-Byte Mini Disk (0x0600 - 0x07FF) için derlenmiş Micro-OS v1.0 başlangıç imajı.
 */
export const MICRO_OS_DISK_IMAGE: Uint8Array = compiledMicroOS.bytes.slice(0, 512);

export const MICRO_OS_META = {
  version: 'v1.0',
  codeSize: compiledMicroOS.codeSize,
  endAddress: compiledMicroOS.endAddress,
  imageSize: 512,
};

/**
 * Verilen 512-byte disk görüntüsünün geçerli bir Micro-OS v1.0 imajı içerip içermediğini doğrular.
 * İlk 16 byte Kernel boot imzası ve metin tablosu başlangıcı kontrol edilir.
 */
export function isMicroOSImageValid(diskData: Uint8Array): boolean {
  if (diskData.length < 512) return false;
  for (let i = 0; i < 16; i++) {
    if (diskData[i] !== MICRO_OS_DISK_IMAGE[i]) return false;
  }
  // Metin tablosu ("MICRO-OS") başlangıcını da doğrula (0x0148..0x014F)
  for (let i = 0x148; i < 0x150; i++) {
    if (diskData[i] !== MICRO_OS_DISK_IMAGE[i]) return false;
  }
  return true;
}

/**
 * Program Seçici için "0. Micro-OS v1.0 (BIOS Boot)" tanımı.
 */
export const PROGRAM_MICRO_OS: PresetProgram = {
  id: 'micro-os-v1',
  name: '0. Micro-OS v1.0 (BIOS Boot)',
  description:
    'BIOS (0x0900) POST sonrası Mini-FS (0x1100 KERNEL.SYS) -> RAM yüklenen İşletim Sistemi ve Shell (HELP, VER, BEEP, MEM, DISK, DIR, TYPE, SAVE, DEL, RUN).',
  codeOffset: 0x0000,
  codeBytes: Array.from(MICRO_OS_DISK_IMAGE),
  dataInitializer: [],
  disassemblyEnd: 0x0148,
};
