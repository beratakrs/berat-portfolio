export type SelectableComponentId =
  | 'CPU'
  | 'CONTROL_UNIT'
  | 'REGISTERS'
  | 'ALU'
  | 'FLAGS'
  | 'RAM'
  | 'CLOCK'
  | 'GPU_SLOT'
  | 'IO_SLOT'
  | 'DISK_SLOT'
  | 'AUDIO_SLOT'
  | 'DISPLAY_SLOT'
  | 'DMA_SLOT'
  | 'IRQ_SLOT'
  | 'CACHE_SLOT'
  | 'ROM_SLOT'
  | 'UART_SLOT'
  | 'MMU_SLOT'
  | 'PIPELINE_SLOT'
  | 'SCHEDULER_SLOT'
  | 'SYSTEM_BUS';

export interface BoardRect {
  id: SelectableComponentId;
  title: string;
  subtitle: string;
  x: number;
  y: number;
  w: number;
  h: number;
  parent?: SelectableComponentId;
  isSubBlock?: boolean;
  isExpansion?: boolean;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface BusTraceRoute {
  id: string;
  busKind: 'ADDRESS' | 'DATA' | 'CONTROL';
  points: Point2D[];
}

export interface ActiveBusPulse {
  id: number;
  busKind: 'ADDRESS' | 'DATA' | 'CONTROL';
  points: Point2D[];
  progress: number; // 0.0 -> 1.0
  speed: number;    // progress per second (clock-synced)
  color: string;
  glowColor: string;
  label: string;
  hexValue: string;
}

export type SemanticZoomLevel = 1 | 2 | 3;

export interface ZoomLayerInfo {
  level: SemanticZoomLevel;
  label: string;
  shortLabel: string;
}

export function getZoomLayerInfo(scale: number): ZoomLayerInfo {
  const pct = Math.round(scale * 100);
  if (pct >= 220) {
    return { level: 3, label: 'L3: Logic Gates', shortLabel: 'L3' };
  }
  if (pct > 100) {
    return { level: 2, label: 'L2: Component Detail', shortLabel: 'L2' };
  }
  return { level: 1, label: 'L1: Macro View', shortLabel: 'L1' };
}

export interface CameraFocusRequest {
  id: SelectableComponentId | 'OVERVIEW';
  targetScale?: number;
  nonce: number;
}

export const BOARD_WORLD_WIDTH = 1280;
export const BOARD_WORLD_HEIGHT = 900;

export const BOARD_BLOCKS: BoardRect[] = [
  // CLOCK Modülü (Sol Üst)
  {
    id: 'CLOCK',
    title: 'CLOCK GEN',
    subtitle: 'Crystal Oscillator',
    x: 60,
    y: 42,
    w: 205,
    h: 110,
  },

  // Aktif Modül: Kalıcı 32 KB Disk / Storage Controller (Üst Orta-Sol)
  {
    id: 'DISK_SLOT',
    title: 'MINI DISK (32 KB)',
    subtitle: '0x1000–0x8FFF • 32768B Flash',
    x: 285,
    y: 42,
    w: 265,
    h: 110,
    isExpansion: false,
  },

  // BIOS / Bootloader ROM Çipi (CPU'nun hemen sol üstü • 0x0900 - 0x09FF)
  {
    id: 'ROM_SLOT',
    title: 'BIOS / ROM',
    subtitle: '0x0900–0x09FF • Read-Only POST',
    x: 96,
    y: 164,
    w: 184,
    h: 74,
    isExpansion: false,
  },

  // Direct-Mapped L1 Cache (CPU ile MAIN RAM arasında • 32-Line Write-Through)
  {
    id: 'CACHE_SLOT',
    title: 'L1 CACHE (32-LINE)',
    subtitle: 'Direct-Mapped • Write-Through',
    x: 292,
    y: 164,
    w: 258,
    h: 74,
    isExpansion: false,
  },

  // MMU (Memory Management Unit) SystemBus Güvenlik Kapısı (0x0514 - 0x0517)
  {
    id: 'MMU_SLOT',
    title: 'MMU GUARD',
    subtitle: 'Kernel/User Protection',
    x: 576,
    y: 16,
    w: 138,
    h: 26,
    isExpansion: false,
  },

  // CPU Ana Paket (Sol/Orta Büyük Die)
  {
    id: 'CPU',
    title: '8-BIT MICROPROCESSOR (CPU)',
    subtitle: '16-Bit Addressable Core',
    x: 60,
    y: 250,
    w: 490,
    h: 470,
  },

  // CPU İçi 3 Aşamalı Komut Hattı Şeridi (Alt başlıktan temiz 8px boşluklu)
  {
    id: 'PIPELINE_SLOT',
    title: 'PIPELINE',
    subtitle: '3-Stage F/D/E',
    x: 86,
    y: 292,
    w: 438,
    h: 21,
    parent: 'CPU',
    isSubBlock: true,
  },

  // CPU İç Alt Blokları
  {
    id: 'CONTROL_UNIT',
    title: 'CONTROL UNIT',
    subtitle: 'Fetch / Decode / Exec FSM',
    x: 86,
    y: 320,
    w: 210,
    h: 180,
    parent: 'CPU',
    isSubBlock: true,
  },
  {
    id: 'REGISTERS',
    title: 'REGISTER FILE',
    subtitle: 'R0–R7 • PC • SP • IR',
    x: 316,
    y: 320,
    w: 208,
    h: 242,
    parent: 'CPU',
    isSubBlock: true,
  },
  {
    id: 'ALU',
    title: 'ALU (8-BIT)',
    subtitle: 'ADD SUB SHL SHR NOT CMP',
    x: 86,
    y: 516,
    w: 210,
    h: 180,
    parent: 'CPU',
    isSubBlock: true,
  },
  {
    id: 'FLAGS',
    title: 'STATUS FLAGS',
    subtitle: 'Z • C • N • V (Overflow)',
    x: 316,
    y: 576,
    w: 208,
    h: 120,
    parent: 'CPU',
    isSubBlock: true,
  },

  // 1 KB Ana RAM Modülü (Sağ Üst: 0x0000 - 0x03FF, Stack: 0x0300 - 0x03FF)
  {
    id: 'RAM',
    title: 'MAIN RAM (1 KB • 1024 Bytes)',
    subtitle: '0x0000–0x02FF Code/Data • 0x0300–0x03FF Stack',
    x: 740,
    y: 54,
    w: 470,
    h: 256,
  },

  // Aktif Modül: Mini GPU / 16x16 VRAM Display (0x0400 - 0x04FF)
  {
    id: 'GPU_SLOT',
    title: 'MINI GPU • 16x16 VRAM DISPLAY',
    subtitle: 'Mapped: 0x0400 – 0x04FF (256B)',
    x: 740,
    y: 328,
    w: 470,
    h: 238,
    isExpansion: false,
  },

  // Aktif Modül: I/O, PRNG & Hardware Timer (0x0500 - 0x0503)
  {
    id: 'IO_SLOT',
    title: 'MMIO & HARDWARE TIMER',
    subtitle: '0x0500 Key • 0x0501 Rdy • 0x0502 PRNG • 0x0503 Timer',
    x: 740,
    y: 584,
    w: 470,
    h: 152,
    isExpansion: false,
  },

  // Aktif Modül: Mini Sound Chip / Piezo Buzzer (0x0504 - 0x0505)
  {
    id: 'AUDIO_SLOT',
    title: 'SOUND CHIP • BUZZER',
    subtitle: '0x0504 Freq • 0x0505 Trig',
    x: 60,
    y: 744,
    w: 298,
    h: 120,
    isExpansion: false,
  },

  // Aktif Modül: UART / Serial Port (0x0510 - 0x0513)
  {
    id: 'UART_SLOT',
    title: 'UART (SERIAL)',
    subtitle: '0x0510 TX • 0x0511 RX',
    x: 370,
    y: 744,
    w: 180,
    h: 120,
    isExpansion: false,
  },

  // Aktif Modül: 7-Segment Skor + 16x2 Karakter LCD (0x0506-0x0507 & 0x0800-0x081F)
  {
    id: 'DISPLAY_SLOT',
    title: '7-SEG LED & 16×2 LCD DISPLAY',
    subtitle: '0x0506–0x0507 Score • 0x0800–0x081F ASCII LCD',
    x: 740,
    y: 752,
    w: 470,
    h: 112,
    isExpansion: false,
  },
];

export const BUS_SPINE_X = {
  ADDRESS: 604, // Amber / Altın — 41px temiz koridor aralığı
  DATA:    645, // Cyan
  CONTROL: 686, // Yeşil / Mor
};

export type BusTargetDevice =
  | 'RAM'
  | 'VRAM'
  | 'IO'
  | 'DISK'
  | 'AUDIO'
  | 'DISPLAY'
  | 'CACHE'
  | 'CACHE_MISS_RAM'
  | 'ROM'
  | 'UART';

/**
 * Ortogonal (90°) köşeleri gerçek PCB estetiğine uygun 45 derecelik pahlı (chamfered) köşelere dönüştürür.
 */
export function chamferPolyline(points: Point2D[], chamfer = 12): Point2D[] {
  if (points.length <= 2) return points;
  const out: Point2D[] = [points[0]];

  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];

    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const len1 = Math.hypot(v1x, v1y);

    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const len2 = Math.hypot(v2x, v2y);

    if (len1 < 2 || len2 < 2) {
      out.push(curr);
      continue;
    }

    const d = Math.min(chamfer, len1 * 0.42, len2 * 0.42);
    out.push({
      x: curr.x + (v1x / len1) * d,
      y: curr.y + (v1y / len1) * d,
    });
    out.push({
      x: curr.x + (v2x / len2) * d,
      y: curr.y + (v2y / len2) * d,
    });
  }

  out.push(points[points.length - 1]);
  return out;
}

/**
 * Belirli bir donanım işlemi için 45° pahlı (CPU <-> RAM / VRAM / IO / DISK) veri yolu izini döndürür.
 */
export function buildBusPath(
  busKind: 'ADDRESS' | 'DATA' | 'CONTROL',
  direction: 'CPU_TO_DEV' | 'DEV_TO_CPU' | 'CPU_INTERNAL',
  target: BusTargetDevice = 'RAM'
): Point2D[] {
  if (direction === 'CPU_INTERNAL') {
    return chamferPolyline(
      [
        { x: 190, y: 493 },
        { x: 190, y: 515 },
        { x: 296, y: 590 },
        { x: 316, y: 590 },
      ],
      8
    );
  }

  const spineX = BUS_SPINE_X[busKind];
  const offsetIndex = busKind === 'ADDRESS' ? -24 : busKind === 'DATA' ? 0 : 24;
  const cpuPortY = 440 + offsetIndex;

  // L1 Cache HIT: Kısa yüksek hızlı yerel yol (CPU <-> L1 CACHE, RAM'e gitmez!)
  if (target === 'CACHE') {
    const localX = 420 + (busKind === 'ADDRESS' ? -14 : busKind === 'DATA' ? 0 : 14);
    const cpuToCache: Point2D[] = [
      { x: localX, y: 250 },
      { x: localX, y: 238 },
    ];
    return direction === 'CPU_TO_DEV' ? cpuToCache : [...cpuToCache].reverse();
  }

  // BIOS ROM: Yerel doğrudan ROM veri yolu (CPU <-> BIOS ROM)
  if (target === 'ROM') {
    const romX = 188 + (busKind === 'ADDRESS' ? -12 : busKind === 'DATA' ? 0 : 12);
    const cpuToRom: Point2D[] = [
      { x: romX, y: 250 },
      { x: romX, y: 238 },
    ];
    return direction === 'CPU_TO_DEV' ? cpuToRom : [...cpuToRom].reverse();
  }

  // L1 Cache MISS: RAM -> Tri-Bus -> L1 CACHE -> CPU zinciri!
  if (target === 'CACHE_MISS_RAM') {
    const ramPortY = 182 + offsetIndex;
    const cacheOffset = busKind === 'ADDRESS' ? -16 : busKind === 'DATA' ? 0 : 16;
    const cachePortY = 201 + cacheOffset;
    const ramToCacheToCpu = chamferPolyline(
      [
        { x: 740, y: ramPortY },
        { x: spineX, y: ramPortY },
        { x: spineX, y: cachePortY },
        { x: 550, y: cachePortY },
        { x: 420, y: cachePortY },
        { x: 420, y: 250 },
      ],
      10
    );
    return direction === 'DEV_TO_CPU'
      ? ramToCacheToCpu
      : [...ramToCacheToCpu].reverse();
  }

  if (target === 'DISK' || target === 'AUDIO' || target === 'UART') {
    const diskOffset = busKind === 'ADDRESS' ? -18 : busKind === 'DATA' ? 0 : 18;
    const devPortY =
      target === 'DISK' ? 97 + diskOffset : 804 + offsetIndex;
    const cpuToLeftDev = chamferPolyline(
      [
        { x: 550, y: cpuPortY },
        { x: spineX, y: cpuPortY },
        { x: spineX, y: devPortY },
        { x: 550, y: devPortY },
      ],
      14
    );
    return direction === 'CPU_TO_DEV' ? cpuToLeftDev : [...cpuToLeftDev].reverse();
  }

  const targetBaseY =
    target === 'VRAM'
      ? 447
      : target === 'IO'
      ? 660
      : target === 'DISPLAY'
      ? 808
      : 182;
  const devPortY = targetBaseY + offsetIndex;

  const cpuToDev = chamferPolyline(
    [
      { x: 550, y: cpuPortY },
      { x: spineX, y: cpuPortY },
      { x: spineX, y: devPortY },
      { x: 740, y: devPortY },
    ],
    14
  );

  return direction === 'CPU_TO_DEV' ? cpuToDev : [...cpuToDev].reverse();
}

export function hitTestBoard(worldX: number, worldY: number): SelectableComponentId | null {
  const subBlocks = BOARD_BLOCKS.filter((b) => b.isSubBlock);
  for (const b of subBlocks) {
    if (worldX >= b.x && worldX <= b.x + b.w && worldY >= b.y && worldY <= b.y + b.h) {
      return b.id;
    }
  }

  const mainBlocks = BOARD_BLOCKS.filter((b) => !b.isSubBlock);
  for (const b of mainBlocks) {
    if (worldX >= b.x && worldX <= b.x + b.w && worldY >= b.y && worldY <= b.y + b.h) {
      return b.id;
    }
  }

  if (worldX >= 582 && worldX <= 708 && worldY >= 56 && worldY <= 865) {
    return 'SYSTEM_BUS';
  }

  return null;
}
