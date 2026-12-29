import { MICRO_OS_ASM_SOURCE, MULTITASK_DEMO_ASM, SNAKE_ASM_SOURCE } from '../emulator';

/**
 * Hazır Örnek Programların Düzenlenebilir Assembly (.asm) Kaynak Kodları.
 * Program Seçici (Dropdown) değiştiğinde doğrudan Canlı Kod Editörüne yüklenir.
 */
export const PRESET_ASM_SOURCES: Record<string, string> = {
  'micro-os-v1': MICRO_OS_ASM_SOURCE,

  'two-number-addition': `; 1. İki Sayıyı Toplama & Bitwise Demo
; [0x20] = 28 (0x1C), [0x21] = 14 (0x0E) -> [0x22] = 42 (0x2A)
.org 0x0000

MAIN:
  LOAD R1, [0x20]     ; R1 <- 28
  LOAD R2, [0x21]     ; R2 <- 14
  ADD  R3, R1, R2     ; R3 = R1 + R2 (42)
  STORE R3, [0x22]    ; Toplamı [0x22]'ye yaz
  SUB  R4, R1, R2     ; R4 = R1 - R2 (14)
  STORE R4, [0x23]    ; Farkı [0x23]'e yaz
  XOR  R5, R1, R2     ; R5 = R1 ^ R2 (18)
  HALT

.org 0x0020
  .byte 0x1C, 0x0E, 0x00, 0x00
`,

  'countdown-zero-flag': `; 2. Geri Sayım Döngüsü (Loop & Zero Flag Testi)
; R1 = 5'ten 0'a kadar DEC ile geri sayar, Z=1 olunca çıkar.
.org 0x0000

MAIN:
  LDI   R1, 5         ; Başlangıç sayacı = 5
  STORE R1, [0x24]

LOOP:
  DEC   R1            ; R1 = R1 - 1 (Z flag güncellenir)
  STORE R1, [0x24]    ; Güncel sayacı RAM'e yaz
  JNZ   LOOP          ; Z == 0 ise dön

  LDI   R2, 0xFF      ; Döngü bitti işareti
  STORE R2, [0x25]
  HALT
`,

  'fibonacci-memory-write': `; 3. Basit Fibonacci Üretimi (1, 1, 2, 3, 5, 8, 13)
; Sonuçları RAM'de [0x30] - [0x36] adreslerine yazar.
.org 0x0000

MAIN:
  LDI   R1, 1
  LDI   R2, 1
  STORE R1, [0x30]    ; Fib[0] = 1
  STORE R2, [0x31]    ; Fib[1] = 1

  ADD   R3, R1, R2    ; 2
  STORE R3, [0x32]
  ADD   R4, R2, R3    ; 3
  STORE R4, [0x33]
  ADD   R5, R3, R4    ; 5
  STORE R5, [0x34]
  ADD   R6, R4, R5    ; 8
  STORE R6, [0x35]
  ADD   R7, R5, R6    ; 13 (0x0D)
  STORE R7, [0x36]
  HALT
`,

  'vram-pixel-plotter': `; 4. Piksel Çizici (Mini GPU VRAM 0x0400 - 0x04FF)
; Cyan/Amber diyagonal çizgiler ve Yeşil yatay çizgi çizer.
.org 0x0000

MAIN:
  LDI   R1, 0x01      ; Cyan
  LDI   R2, 0x03      ; Amber
  LDI   R4, 0x00      ; Ana diyagonal ofset
  LDI   R5, 0x0F      ; Ters diyagonal ofset
  LDI   R6, 16        ; 16 adım

DIAG_LOOP:
  STOREX R1, [0x0400+R4]
  STOREX R2, [0x0400+R5]
  ADDI  R4, 17        ; +17 (sonraki satır, +1 sütun)
  ADDI  R5, 15        ; +15 (sonraki satır, -1 sütun)
  DEC   R6
  JNZ   DIAG_LOOP

  LDI   R3, 0x02      ; Yeşil
  LDI   R4, 0x70      ; Satır 7 başlangıcı
  LDI   R6, 16

ROW_LOOP:
  STOREX R3, [0x0400+R4]
  INC   R4
  DEC   R6
  JNZ   ROW_LOOP
  HALT
`,

  'interactive-vram-cursor': `; 5. İnteraktif İmleç (W/A/S/D Çizim • MMIO 0x0500)
; Turbo Mod'da Play'e basın; W/A/S/D ile çizin, C ile renk değiştirin.
.org 0x0000

MAIN:
  LDI   R3, 0x01      ; Başlangıç rengi: Cyan
  LDI   R4, 0x77      ; Merkez piksel (x=7, y=7)

DRAW:
  STOREX R3, [0x0400+R4]

POLL:
  LOAD  R0, [0x0501]  ; Input Ready?
  CMP   R0, 1
  JNZ   POLL

  LOAD  R1, [0x0500]  ; Basılan tuşu oku
  CMP   R1, 'W'
  JZ    DO_UP
  CMP   R1, 'S'
  JZ    DO_DOWN
  CMP   R1, 'A'
  JZ    DO_LEFT
  CMP   R1, 'D'
  JZ    DO_RIGHT
  CMP   R1, 'C'
  JZ    DO_COLOR
  JMP   POLL

DO_UP:
  SUBI  R4, 16
  JMP   DRAW
DO_DOWN:
  ADDI  R4, 16
  JMP   DRAW
DO_LEFT:
  DEC   R4
  JMP   DRAW
DO_RIGHT:
  INC   R4
  JMP   DRAW
DO_COLOR:
  INC   R3
  CMP   R3, 6
  JNZ   DRAW
  LDI   R3, 1
  JMP   DRAW
`,

  'stack-subroutine-shl-test': `; 6. Stack & Subroutine Testi (CALL / RET / PUSH / POP / SHL)
; Alt program y*16 hesabını SHL ile yapar ve [R6:R5] pointer ile VRAM'e yazar.
.org 0x0000

MAIN:
  LDI   R1, 3         ; X = 3..12
  LDI   R4, 10        ; 10 sütun

MAIN_LOOP:
  LDI   R2, 4         ; Üst kenar Y = 4
  LDI   R3, 0x01      ; Cyan
  CALL  PLOT_PIXEL

  LDI   R2, 11        ; Alt kenar Y = 11
  LDI   R3, 0x03      ; Amber
  CALL  PLOT_PIXEL

  INC   R1
  DEC   R4
  JNZ   MAIN_LOOP

  STORE R1, [0x0040]  ; Kontrol: Final X = 13
  HALT

; Alt Program: R1=X, R2=Y, R3=Color -> VRAM [0x0400 + (Y<<4) | X]
PLOT_PIXEL:
  PUSH  R1
  PUSH  R2
  SHL   R2, 4         ; Y * 16
  OR    R5, R2, R1    ; Low byte = (Y<<4) | X
  LDI   R6, 0x04      ; High byte = 0x04 (VRAM)
  STORE R3, [R6:R5]   ; İndirekt 16-bit yazma
  POP   R2
  POP   R1
  RET
`,

  'disk-persistence-counter': `; 7. Kalıcı 32 KB Disk Testi (0x2000 • localStorage)
; Reset atıldığında bile [0x2000] kullanıcı sayacı kaldığı yerden artmaya devam eder!
.org 0x0000

MAIN:
  LDI   R6, 0x20      ; Disk Kullanıcı Alanı High Byte
  LDI   R5, 0x00      ; Disk Low Byte -> 0x2000
  LOAD  R1, [R6:R5]   ; Önceki sayacı diskten oku
  INC   R1            ; Sayacı 1 artır
  STORE R1, [R6:R5]   ; Kalıcı olarak diske geri yaz
  STORE R1, [0x0040]  ; RAM kopyası

  ; Sayacın alt 4 bitini VRAM satır 7'de yeşil bar olarak çiz
  LDI   R2, 0x0F
  AND   R3, R1, R2
  INC   R3
  LDI   R4, 0x70
  LDI   R7, 0x02      ; Yeşil

BAR_LOOP:
  STOREX R7, [0x0400+R4]
  INC   R4
  DEC   R3
  JNZ   BAR_LOOP
  HALT
`,

  'audio-lcd-score-test': `; 8. Ses & LCD / Skor Testi (Buzzer 0x0504 + 7-Seg 0x0506 + LCD 0x0800)
; 16x2 LCD'ye "READY TO PLAY!" yazar, 7-Segment'te 01->02->03 sayip melodi calar.
.org 0x0000

MAIN:
  ; --- Satir 1: "READY TO PLAY!" -> LCD [0x0800..0x080D] ---
  LDI   R1, MSG1        ; Kaynak RAM pointer (Low)
  LDI   R4, 0x00        ; Hedef LCD ofset (Satir 1)
  LDI   R5, 14          ; 14 karakter
LCD_LINE1:
  LOAD  R0, [R1]        ; RAM'den ASCII karakteri oku
  STOREX R0, [0x0800+R4]
  INC   R1
  INC   R4
  DEC   R5
  JNZ   LCD_LINE1

  ; --- Satir 2: "RETRO 8-BIT CPU" -> LCD [0x0810..0x081E] ---
  LDI   R1, MSG2
  LDI   R4, 0x10        ; Satir 2 baslangici (0x0810)
  LDI   R5, 15
LCD_LINE2:
  LOAD  R0, [R1]
  STOREX R0, [0x0800+R4]
  INC   R1
  INC   R4
  DEC   R5
  JNZ   LCD_LINE2

  ; --- 7-Segment Decimal Mod (0x0507 = 0) ---
  LDI   R0, 0
  STORE R0, [0x0507]

  ; --- Skor 01 + Nota 1 (~410 Hz) ---
  LDI   R1, 1
  STORE R1, [0x0506]    ; 7-Segment = 01
  LDI   R2, 0x32        ; Nota 1 (~410 Hz)
  STORE R2, [0x0504]
  LDI   R3, 0x24        ; ~180 ms bip
  STORE R3, [0x0505]
  CALL  DELAY

  ; --- Skor 02 + Nota 2 (~540 Hz) ---
  LDI   R1, 2
  STORE R1, [0x0506]    ; 7-Segment = 02
  LDI   R2, 0x4B        ; Nota 2 (~540 Hz)
  STORE R2, [0x0504]
  LDI   R3, 0x24
  STORE R3, [0x0505]
  CALL  DELAY

  ; --- Skor 03 + Nota 3 (~725 Hz) ---
  LDI   R1, 3
  STORE R1, [0x0506]    ; 7-Segment = 03
  LDI   R2, 0x6E        ; Nota 3 (~725 Hz)
  STORE R2, [0x0504]
  LDI   R3, 0x32        ; ~250 ms final bip
  STORE R3, [0x0505]
  HALT

; Kisa gecikme alt programi (melodi notalari arasi)
DELAY:
  PUSH  R6
  LDI   R6, 6
DELAY_LOOP:
  DEC   R6
  JNZ   DELAY_LOOP
  POP   R6
  RET

.org 0x00A0
MSG1:
  .byte 'R','E','A','D','Y',' ','T','O',' ','P','L','A','Y','!'
MSG2:
  .byte 'R','E','T','R','O',' ','8','-','B','I','T',' ','C','P','U'
`,

  'dma-irq-interrupt-test': `; 9. DMA & IRQ Kesme Testi (Polling YOK! Tam Donanim Kesmesi)
; Turbo Mod'da Play'e basin: Ana dongu 7-Segment'i sayar.
; Herhangi bir tusa bastiginizda IRQ ile ISR_KEY calisir, DMA tum ekrani aninda boyar!
.org 0x0000

MAIN:
  ; 1. Interrupt Vector Table (IVT 0x050F) -> ISR_KEY adresi
  LDI   R1, ISR_KEY
  STORE R1, [0x050F]

  ; 2. Klavye IRQ'sunu etkinlestir (IE 0x050D = Bit 0)
  LDI   R1, 0x01
  STORE R1, [0x050D]

  ; 3. 7-Segment Decimal Mod (0x0507 = 0) & baslangic sayaci R0 = 0
  LDI   R0, 0
  STORE R0, [0x0507]

  ; 4. Global Kesmeleri Ac (STI)
  STI

; Ana Dongu: Klavyeyi HIC sorgulamaz! Sadece R0'i artirip 7-Segment'e yazar.
MAIN_LOOP:
  INC   R0
  STORE R0, [0x0506]
  JMP   MAIN_LOOP

; === KESME SERVIS RUTINI (ISR) ===
; Klavyeden tusa basildiginda CPU otomatik PC+Flags PUSH edip buraya zıplar!
ISR_KEY:
  PUSH  R1
  PUSH  R2
  PUSH  R3

  ; Basilan tusu oku (0x0500)
  LOAD  R1, [0x0500]

  ; Tustan 1..4 arasi canli bir VRAM rengi uret: (key & 0x03) + 1
  LDI   R3, 0x03
  AND   R2, R1, R3
  INC   R2

  ; DMA CLS (0x0509 = Renk, 0x0508 = 0x01 -> Tek hamlede 256B VRAM boya!)
  STORE R2, [0x0509]
  LDI   R3, 0x01
  STORE R3, [0x0508]

  ; Kisa retro onay bip sesi (Buzzer 0x0504-0x0505)
  LDI   R3, 0x55
  STORE R3, [0x0504]
  LDI   R3, 0x16
  STORE R3, [0x0505]

  POP   R3
  POP   R2
  POP   R1
  IRET
`,

  'l1-cache-hit-miss-test': `; 10. L1 Cache Hit/Miss Testi (Direct-Mapped 32-Line Cache)
; [0x20..0x23] adreslerini 10 turluk döngüde tekrar tekrar okur.
; İlk turda CACHE MISS (RAM'den çekilir), sonraki 9 turda %88+ CACHE HIT!
.org 0x0000

MAIN:
  LDI   R6, 10          ; 10 iterasyonluk okuma döngüsü
  LDI   R5, 0           ; Toplam akümülatörü

CACHE_LOOP:
  LOAD  R1, [0x20]      ; İlk tur MISS -> sonraki turlar HIT!
  LOAD  R2, [0x21]      ; İlk tur MISS -> sonraki turlar HIT!
  LOAD  R3, [0x22]      ; İlk tur MISS -> sonraki turlar HIT!
  LOAD  R4, [0x23]      ; İlk tur MISS -> sonraki turlar HIT!
  ADD   R5, R5, R1
  DEC   R6
  JNZ   CACHE_LOOP

  STORE R5, [0x24]      ; Write-Through: Hem RAM hem Cache güncellenir!
  HALT

.org 0x0020
  .byte 0x04, 0x06, 0x08, 0x0A, 0x00
`,

  'uart-mini-terminal': `; 11. UART Mini Terminal / Echo & Komut Satiri (0x0510 - 0x0513)
; Turbo Mod'da Play'e basin, sagda "Terminal" sekmesini acip H, B, C veya S gonderin!
.org 0x0000

MAIN:
  LDI   R7, 0           ; Skor sayaci (S komutu ile artar)
  STORE R7, [0x0507]    ; 7-Segment Decimal mod
  STORE R7, [0x0506]    ; 7-Segment = 00

  ; Acilis mesajini bas: "MICRO-OS v1.0 READY\n> "
  LDI   R1, MSG_BANNER
  CALL  PRINT_STR

; RX Kuyrugu Sorgu Dongusu
RX_POLL:
  LOAD  R0, [0x0512]    ; UART Status Register
  LDI   R2, 0x01
  AND   R0, R0, R2      ; Bit 0 = RX Ready?
  JZ    RX_POLL

  LOAD  R3, [0x0511]    ; Siradaki ASCII karakteri oku
  STORE R3, [0x0510]    ; Karakteri terminale geri yansit (Echo)

  CMP   R3, 0x0A        ; Yeni satir ('\n') ise prompt bas
  JZ    DO_PROMPT
  CMP   R3, 'H'
  JZ    CMD_HELP
  CMP   R3, 'B'
  JZ    CMD_BEEP
  CMP   R3, 'C'
  JZ    CMD_CLS
  CMP   R3, 'S'
  JZ    CMD_SCORE
  JMP   RX_POLL

DO_PROMPT:
  LDI   R1, MSG_PROMPT
  CALL  PRINT_STR
  JMP   RX_POLL

CMD_HELP:
  LDI   R1, MSG_HELP
  CALL  PRINT_STR
  JMP   RX_POLL

CMD_BEEP:
  LDI   R2, 0x62        ; ~650 Hz retro bip
  STORE R2, [0x0504]
  LDI   R2, 0x1E        ; ~150 ms
  STORE R2, [0x0505]
  LDI   R1, MSG_BEEP
  CALL  PRINT_STR
  JMP   RX_POLL

CMD_CLS:
  LDI   R2, 0x01
  STORE R2, [0x0513]    ; UART Terminal temizle
  LDI   R2, 0x00
  STORE R2, [0x0509]    ; DMA renk = Siyah
  LDI   R2, 0x01
  STORE R2, [0x0508]    ; DMA CLS -> 16x16 GPU temizle
  JMP   RX_POLL

CMD_SCORE:
  INC   R7
  STORE R7, [0x0506]    ; 7-Segment skor +1
  LDI   R1, MSG_OK
  CALL  PRINT_STR
  JMP   RX_POLL

; Alt Program: R1 adresindeki null-terminated (0x00) stringi UART TX'e basar
PRINT_STR:
  PUSH  R0
  PUSH  R1
PRINT_LOOP:
  LOAD  R0, [R1]
  CMP   R0, 0x00
  JZ    PRINT_DONE
  STORE R0, [0x0510]
  INC   R1
  JMP   PRINT_LOOP
PRINT_DONE:
  POP   R1
  POP   R0
  RET

.org 0x00B8
MSG_BANNER:
  .byte 'M','I','C','R','O','-','O','S',' ','v','1','.','0',' ','R','E','A','D','Y',0x0A,'>',' ',0x00
MSG_HELP:
  .byte 0x0A,'H','E','L','P',':',' ','H','/','B','/','C','/','S',0x00
MSG_OK:
  .byte ' ','O','K','!',0x00
MSG_BEEP:
  .byte ' ','[','B','E','E','P',']',0x00
MSG_PROMPT:
  .byte '>',' ',0x00
`,

  'mmu-segfault-test': `; 12. MMU Segmentation Fault Testi (KERNEL -> USER Bellek Korumasi)
; USER moduna gecip yasakli Kernel alanina (0x0010) yazmayi dener!
; MMU aninda engeller, SEGFAULT uretir ve Fault Handler LCD'ye uyari yazar.
.org 0x0000

KERNEL_INIT:
  ; 1. Memory Fault IRQ Vektoru (IVT 0x050F) -> ISR_SEGFAULT
  LDI   R1, ISR_SEGFAULT
  STORE R1, [0x050F]
  ; 2. IE (0x050D) = Bit 2 (0x04 -> MMU Memory Fault IRQ aktif)
  LDI   R1, 0x04
  STORE R1, [0x050D]
  STI

  ; 3. USER (Mod 1) yetki seviyesine gec!
  UMODE

USER_APP:
  ; İzin verilen User RAM alanina (0x0120) yazma -> BASARILI!
  LDI   R2, 0xAA
  STORE R2, [0x0120]

  ; YASAKLI Kernel alanina (0x0010) yazma denemesi -> MMU SEGFAULT!
  LDI   R2, 0x99
  STORE R2, [0x0010]
  HALT

; === KERNEL MEMORY FAULT HANDLER (Otomatik KERNEL modunda calisir) ===
ISR_SEGFAULT:
  ; 16x2 LCD Satir 1'e "SEGFAULT @ 0010!" yaz
  LDI   R1, FAULT_MSG1
  LDI   R4, 0x00
  LDI   R5, 16
FAULT_L1:
  LOAD  R0, [R1]
  STOREX R0, [0x0800+R4]
  INC   R1
  INC   R4
  DEC   R5
  JNZ   FAULT_L1

  ; 16x2 LCD Satir 2'ye "KERNEL PROTECTED" yaz
  LDI   R1, FAULT_MSG2
  LDI   R4, 0x10
  LDI   R5, 16
FAULT_L2:
  LOAD  R0, [R1]
  STOREX R0, [0x0800+R4]
  INC   R1
  INC   R4
  DEC   R5
  JNZ   FAULT_L2

  ; Kisa uyari alarm sesi + Ekran Kirmizi (DMA CLS = 0x04)
  LDI   R0, 0x04
  STORE R0, [0x0509]
  LDI   R0, 0x01
  STORE R0, [0x0508]
  LDI   R0, 0x22
  STORE R0, [0x0504]
  LDI   R0, 0x28
  STORE R0, [0x0505]
  HALT

.org 0x0090
FAULT_MSG1:
  .byte 'S','E','G','F','A','U','L','T',' ','@',' ','0','0','1','0','!'
FAULT_MSG2:
  .byte 'K','E','R','N','E','L',' ','P','R','O','T','E','C','T','E','D'
`,

  'pipeline-flush-test': `; 13. 3-Stage Pipeline & Branch Flush Testi (F -> D -> E)
; Step (F10) ile ilerleyin: Ardisik komutlarda F/D/E ayni anda dolar (Yuksek IPC),
; JNZ PIPE_LOOP dallanmasi gerceklestiginde "PIPELINE FLUSH!" temizligi gorulur!
.org 0x0000

MAIN:
  LDI   R6, 3           ; 3 iterasyonluk boru hatti testi
  LDI   R1, 0
  LDI   R2, 0

PIPE_LOOP:
  INC   R1              ; F/D/E paralel akar
  INC   R2              ; F/D/E paralel akar
  ADD   R3, R1, R2      ; R3 = R1 + R2
  ADD   R4, R3, R1      ; R4 = R3 + R1
  DEC   R6              ; Sayac--
  JNZ   PIPE_LOOP       ; Dallanma alindiginda -> PIPELINE FLUSH!

  STORE R4, [0x0040]    ; Sonuc kontrol kaydi (9)
  STORE R4, [0x0506]    ; 7-Segment'te goster
  HALT
`,

  'vflag-syscall-test': `; 14. ALU Overflow (V) Flag & SYSCALL Kernel Koprusu Testi
; 1) 0x7F (+127) + 0x01 (+1) = 0x80 (-128) -> Signed Overflow (V = 1) yanar!
; 2) USER moduna (UMODE) gecer; MMU korumasi aktifken SYSCALL ile donanima erisir:
;    - SYSCALL 1 (SYS_PRINT_CHAR): UART'a "OK\\n" yazar
;    - SYSCALL 2 (SYS_SET_SCORE):  7-Segment LED'e 42 yazar
;    - SYSCALL 3 (SYS_BEEP):       Piezo Buzzer'dan kisa bip calar
;    - SYSCALL 5 (SYS_EXIT):       Guvenli cikis (HALT)
.org 0x0000

MAIN:
  ; --- 1. Signed 8-bit Overflow (V=1) Testi ---
  LDI   R2, 0x7F        ; +127 (en buyuk isaretli pozitif 8-bit)
  LDI   R3, 0x01        ; +1
  ADD   R4, R2, R3      ; R4 = 0x80 (-128) -> V=1, N=1!

  ; --- 2. USER Moduna Gec (MMU Korumali Alan Aktif) ---
  UMODE                 ; Privilege Mode = USER

  ; --- 3. SYSCALL #1: UART Terminal'e "OK" Yaz ---
  LDI   R1, 'O'
  SYSCALL 1             ; SYS_PRINT_CHAR -> 'O'
  LDI   R1, 'K'
  SYSCALL 1             ; SYS_PRINT_CHAR -> 'K'
  LDI   R1, 0x0A
  SYSCALL 1             ; SYS_PRINT_CHAR -> '\\n'

  ; --- 4. SYSCALL #2: 7-Segment LED = 42 ---
  LDI   R1, 42
  SYSCALL 2             ; SYS_SET_SCORE -> 42

  ; --- 5. SYSCALL #3: Kisa Sistem Bip Sesi ---
  SYSCALL 3             ; SYS_BEEP

  ; --- 6. SYSCALL #5: Guvenli Cikis (SYS_EXIT) ---
  SYSCALL 5             ; SYS_EXIT -> HALT
`,

  'multitask-scheduler-test': MULTITASK_DEMO_ASM,

  'snake-game': SNAKE_ASM_SOURCE,
};
