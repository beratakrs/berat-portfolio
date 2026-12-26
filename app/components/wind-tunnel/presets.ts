/**
 * High-Detail Cubic Bézier Automotive Silhouettes & Modular Aero Test Parts
 * Canonical design grid: 240 x 120 (automatically scaled to any solver grid size).
 */

export interface Point {
  x: number;
  y: number;
}

export type VehiclePresetId = "sedan" | "f1" | "suv" | "teardrop" | "none";

export type AeroPartType = "spoiler" | "splitter" | "cylinder" | "airfoil";

export interface PlacedAeroPart {
  id: string;
  type: AeroPartType;
  label: string;
  x: number; // Center X in grid coordinates
  y: number; // Center Y in grid coordinates
  angleDeg: number; // Angle of Attack (-30 to +30 deg)
  flipped: boolean;
  scale: number;
}

export interface VehiclePresetMeta {
  id: Exclude<VehiclePresetId, "none">;
  name: string;
  subtitle: string;
  tag: string;
  referenceAreaM2: number; // Frontal area A_ref for real-world Newton readout
  lengthM: number; // Characteristic physical length for real Re readout
}

export interface AeroPartMeta {
  type: AeroPartType;
  name: string;
  subtitle: string;
  defaultAngle: number;
  defaultFlipped: boolean;
  supportsAngle: boolean;
  supportsFlip: boolean;
}

export interface WheelSpec {
  cx: number;
  cy: number;
  r: number;
  style: "sport" | "f1" | "suv";
  caliperColor?: string;
}

export interface LightAccent {
  points: Point[];
  color: string;
  glow: string;
  width: number;
}

export interface StrokeAccent {
  points: Point[];
  color: string;
  width: number;
}

export interface VehicleGeometry {
  solidPolygons: Point[][];
  wheels?: WheelSpec[];
  glassPolygons?: Point[][];
  darkAccents?: Point[][];
  lights?: LightAccent[];
  bodyLines?: StrokeAccent[];
  helmet?: { cx: number; cy: number; r: number };
}

export const VEHICLE_PRESETS: VehiclePresetMeta[] = [
  {
    id: "sedan",
    name: "Modern Spor Sedan",
    subtitle: "Akıcı fastback GT silüeti",
    tag: "GT Sedan",
    referenceAreaM2: 2.22,
    lengthM: 4.85,
  },
  {
    id: "f1",
    name: "F1 / Yarış Aracı",
    subtitle: "Yer etkisi, halo & çift kanat",
    tag: "Downforce",
    referenceAreaM2: 1.52,
    lengthM: 5.5,
  },
  {
    id: "suv",
    name: "SUV / Kutu Profil",
    subtitle: "Dik burun & yoğun arka girdap",
    tag: "Yüksek Wake",
    referenceAreaM2: 2.85,
    lengthM: 4.9,
  },
  {
    id: "teardrop",
    name: "Damla (Teardrop)",
    subtitle: "İdeal laminar referans profili",
    tag: "Min Cd",
    referenceAreaM2: 1.0,
    lengthM: 3.5,
  },
];

export const AERO_PART_CATALOG: AeroPartMeta[] = [
  {
    type: "spoiler",
    name: "GT Wing / Spoiler",
    subtitle: "Açı ayarlı karbon arka kanat",
    defaultAngle: 14,
    defaultFlipped: true,
    supportsAngle: true,
    supportsFlip: true,
  },
  {
    type: "splitter",
    name: "Ön Lip / Splitter",
    subtitle: "Ön hava ayırıcı & çene lipi",
    defaultAngle: 0,
    defaultFlipped: false,
    supportsAngle: true,
    supportsFlip: false,
  },
  {
    type: "cylinder",
    name: "Daire / Silindir",
    subtitle: "Kármán girdap yolu testi",
    defaultAngle: 0,
    defaultFlipped: false,
    supportsAngle: false,
    supportsFlip: false,
  },
  {
    type: "airfoil",
    name: "Airfoil (NACA)",
    subtitle: "Kanat kesiti (ters çevrilebilir)",
    defaultAngle: 8,
    defaultFlipped: true,
    supportsAngle: true,
    supportsFlip: true,
  },
];

type BezierSegment =
  | { type: "L"; to: [number, number] }
  | {
      type: "C";
      c1: [number, number];
      c2: [number, number];
      to: [number, number];
      steps?: number;
    };

/** Sample a smooth closed polygon from line and cubic Bézier segments */
function sampleBezierPolygon(
  start: [number, number],
  segments: BezierSegment[],
  sx: number,
  sy: number
): Point[] {
  const pts: Point[] = [{ x: start[0] * sx, y: start[1] * sy }];
  let currX = start[0];
  let currY = start[1];

  for (const seg of segments) {
    if (seg.type === "L") {
      currX = seg.to[0];
      currY = seg.to[1];
      pts.push({ x: currX * sx, y: currY * sy });
    } else {
      const steps = seg.steps ?? 10;
      const [x1, y1] = seg.c1;
      const [x2, y2] = seg.c2;
      const [x3, y3] = seg.to;
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const mt = 1 - t;
        const x =
          mt * mt * mt * currX +
          3 * mt * mt * t * x1 +
          3 * mt * t * t * x2 +
          t * t * t * x3;
        const y =
          mt * mt * mt * currY +
          3 * mt * mt * t * y1 +
          3 * mt * t * t * y2 +
          t * t * t * y3;
        pts.push({ x: x * sx, y: y * sy });
      }
      currX = x3;
      currY = y3;
    }
  }

  return pts;
}

/** Generate NACA 4-digit cambered airfoil polygon centered at (0, 0) */
function createNacaAirfoil(
  chord: number,
  m: number,
  p: number,
  t: number,
  samples = 24
): Point[] {
  const upper: Point[] = [];
  const lower: Point[] = [];

  for (let i = 0; i <= samples; i++) {
    const beta = (Math.PI * i) / samples;
    const xc = 0.5 * (1 - Math.cos(beta));

    const yt =
      5 *
      t *
      (0.2969 * Math.sqrt(xc) -
        0.126 * xc -
        0.3516 * xc * xc +
        0.2843 * xc * xc * xc -
        0.1036 * xc * xc * xc * xc);

    let yc = 0;
    let dyc = 0;
    if (m > 0 && p > 0) {
      if (xc < p) {
        yc = (m / (p * p)) * (2 * p * xc - xc * xc);
        dyc = ((2 * m) / (p * p)) * (p - xc);
      } else {
        yc = (m / ((1 - p) * (1 - p))) * (1 - 2 * p + 2 * p * xc - xc * xc);
        dyc = ((2 * m) / ((1 - p) * (1 - p))) * (p - xc);
      }
    }

    const theta = Math.atan(dyc);
    const xu = (xc - yt * Math.sin(theta) - 0.5) * chord;
    const yu = -(yc + yt * Math.cos(theta)) * chord;
    const xl = (xc + yt * Math.sin(theta) - 0.5) * chord;
    const yl = -(yc - yt * Math.cos(theta)) * chord;

    upper.push({ x: xu, y: yu });
    lower.push({ x: xl, y: yl });
  }

  return [...upper, ...lower.reverse()];
}

function createCirclePolygon(radius: number, segments = 32): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (2 * Math.PI * i) / segments;
    pts.push({ x: Math.cos(a) * radius, y: Math.sin(a) * radius });
  }
  return pts;
}

function createTeardropPolygon(
  cx: number,
  cy: number,
  length: number,
  maxHalfThick: number,
  samples = 44
): Point[] {
  const top: Point[] = [];
  const bottom: Point[] = [];

  for (let i = 0; i <= samples; i++) {
    const u = i / samples;
    const x = cx - length * 0.4 + u * length;
    const halfY =
      maxHalfThick *
      Math.pow(Math.sin(Math.acos(1 - 2 * Math.pow(u, 0.7))), 0.92) *
      (1 - 0.1 * u);
    top.push({ x, y: cy - halfY });
    bottom.push({ x, y: cy + halfY });
  }

  return [...top, ...bottom.reverse()];
}

/** Build detailed studio-grade vehicle geometry scaled to (nx, ny) */
export function getVehicleGeometry(
  preset: VehiclePresetId,
  nx: number,
  ny: number
): VehicleGeometry {
  if (preset === "none") {
    return { solidPolygons: [] };
  }

  const sx = nx / 240;
  const sy = ny / 120;
  const pt = (x: number, y: number): Point => ({ x: x * sx, y: y * sy });

  if (preset === "sedan") {
    // Modern Sports Fastback GT Sedan (Taycan / AMG GT 4-Door silhouette)
    const body = sampleBezierPolygon(
      [44, 108.5], // Front splitter leading edge
      [
        { type: "C", c1: [43.5, 104], c2: [44, 98.5], to: [47.5, 95], steps: 8 }, // Front bumper intake & nose
        { type: "C", c1: [52, 91.5], c2: [64, 89.2], to: [77.5, 88.2], steps: 10 }, // Sculpted aerodynamic hood
        { type: "C", c1: [84, 83.2], c2: [90.5, 77.5], to: [98, 75.5], steps: 10 }, // Raked panoramic windshield
        { type: "C", c1: [105, 73.8], c2: [115, 74.2], to: [124, 77.2], steps: 10 }, // Smooth coupe roofline
        { type: "C", c1: [132, 79.8], c2: [140, 84.2], to: [148.5, 86.2], steps: 10 }, // Fastback rear glass
        { type: "C", c1: [152.5, 86.8], c2: [154.5, 86.5], to: [155, 88], steps: 4 }, // Integrated ducktail lip
        { type: "C", c1: [156, 93], c2: [155.5, 100.5], to: [153, 105.5], steps: 8 }, // Sculpted rear fascia
        { type: "C", c1: [150, 108.5], c2: [145, 110.2], to: [140, 110.5], steps: 6 }, // Rear diffuser ramp
        { type: "L", to: [52, 110.5] }, // Flat aerodynamic underbody
        { type: "C", c1: [47, 110.5], c2: [44.5, 109.8], to: [44, 108.5], steps: 4 }, // Front splitter underside
      ],
      sx,
      sy
    );

    // Side greenhouse window (front + rear)
    const frontWindow = sampleBezierPolygon(
      [81, 88],
      [
        { type: "C", c1: [87, 83], c2: [93, 78.2], to: [99.5, 77], steps: 8 },
        { type: "L", to: [108.5, 76.8] },
        { type: "L", to: [106.5, 87.5] },
        { type: "L", to: [81, 88] },
      ],
      sx,
      sy
    );

    const rearWindow = sampleBezierPolygon(
      [110.5, 76.9],
      [
        { type: "C", c1: [118, 77.2], c2: [126, 80.2], to: [135.5, 85.8], steps: 8 },
        { type: "C", c1: [131, 87.2], c2: [121, 87.5], to: [108.5, 87.5], steps: 6 },
        { type: "L", to: [110.5, 76.9] },
      ],
      sx,
      sy
    );

    // Subtle front lower intake & rear diffuser cutout
    const diffuser = [
      pt(142, 110.5),
      pt(152.5, 106),
      pt(153.5, 108.2),
      pt(144, 110.5),
    ];

    return {
      solidPolygons: [body],
      glassPolygons: [frontWindow, rearWindow],
      darkAccents: [diffuser],
      wheels: [
        { cx: 67.5 * sx, cy: 107.2 * sy, r: 8.6 * sy, style: "sport", caliperColor: "#ef4444" },
        { cx: 132.5 * sx, cy: 107.2 * sy, r: 8.6 * sy, style: "sport", caliperColor: "#ef4444" },
      ],
      lights: [
        {
          points: [pt(46.2, 96.5), pt(53.5, 94.2)],
          color: "#e0f2fe",
          glow: "rgba(56, 189, 248, 0.75)",
          width: 2.2,
        },
        {
          points: [pt(149, 89.2), pt(154.8, 89.5)],
          color: "#fb7185",
          glow: "rgba(244, 63, 94, 0.85)",
          width: 2.4,
        },
      ],
      bodyLines: [
        {
          points: [pt(54, 96.2), pt(84, 93.2), pt(124, 92.2), pt(148, 91.5)],
          color: "rgba(255, 255, 255, 0.16)",
          width: 1.1,
        },
        {
          points: [pt(78, 107), pt(121, 107)],
          color: "rgba(255, 255, 255, 0.14)",
          width: 1.2,
        },
      ],
    };
  }

  if (preset === "f1") {
    // Modern Ground-Effect Formula 1 Race Car (RB20 / W15 / SF-24 inspired)
    const chassis = sampleBezierPolygon(
      [38, 110.5], // Front wing mainplane leading edge
      [
        { type: "C", c1: [39.5, 106.5], c2: [43, 104.5], to: [48.5, 104], steps: 6 }, // Front wing flap
        { type: "C", c1: [53, 101.8], c2: [65, 98.5], to: [77, 96.2], steps: 8 }, // Ultra-low tapered nose cone
        { type: "C", c1: [81, 93], c2: [86, 89.5], to: [92.5, 88.2], steps: 8 }, // Halo cockpit arch
        { type: "C", c1: [96, 87.5], c2: [97.5, 84.5], to: [99.5, 82.8], steps: 6 }, // Overhead airbox intake
        { type: "L", to: [108.5, 83.2] }, // Airbox top
        { type: "C", c1: [117, 85.2], c2: [127, 88.8], to: [137.5, 93.2], steps: 10 }, // Shark-fin engine cover
        { type: "C", c1: [142, 95.5], c2: [146, 98.5], to: [148.5, 102.5], steps: 6 }, // Rear crash structure
        { type: "C", c1: [147, 107], c2: [142.5, 110.8], to: [137, 112.2], steps: 6 }, // Upswept Venturi diffuser
        { type: "L", to: [51, 112.2] }, // Flat ground-effect floor
        { type: "C", c1: [44, 112.2], c2: [39.5, 111.8], to: [38, 110.5], steps: 4 }, // Front wing endplate bottom
      ],
      sx,
      sy
    );

    // High-downforce dual-plane F1 Rear Wing (separated from chassis for realistic slot-gap flow!)
    const rearWingMain = sampleBezierPolygon(
      [139, 82.5],
      [
        { type: "C", c1: [144, 80.2], c2: [149.5, 76.8], to: [154.5, 74.5], steps: 8 }, // Steep DRS upper flap
        { type: "L", to: [156, 76.8] }, // Trailing edge
        { type: "C", c1: [151, 80.5], c2: [145.5, 84.2], to: [140, 84.8], steps: 8 }, // High-suction lower surface
        { type: "L", to: [139, 82.5] },
      ],
      sx,
      sy
    );

    // Swan-neck rear wing pylon
    const pylon: Point[] = [
      pt(142.5, 84),
      pt(145, 84),
      pt(144.5, 99),
      pt(142, 99),
    ];

    // Sidepod undercut intake visual detail
    const sidepod = sampleBezierPolygon(
      [88, 99.5],
      [
        { type: "C", c1: [95, 98.2], c2: [112, 99.5], to: [128, 105.5], steps: 8 },
        { type: "L", to: [126, 109.5] },
        { type: "C", c1: [110, 108.5], c2: [96, 108.2], to: [87, 106.5], steps: 8 },
        { type: "L", to: [88, 99.5] },
      ],
      sx,
      sy
    );

    return {
      solidPolygons: [chassis, rearWingMain, pylon],
      darkAccents: [sidepod],
      helmet: { cx: 92.5 * sx, cy: 91.5 * sy, r: 3.1 * sy },
      wheels: [
        { cx: 61.5 * sx, cy: 106.5 * sy, r: 9.2 * sy, style: "f1" },
        { cx: 136.5 * sx, cy: 106.0 * sy, r: 9.7 * sy, style: "f1" },
      ],
      lights: [
        {
          // FIA Rear Rain Light
          points: [pt(148.5, 101.2), pt(148.5, 104.2)],
          color: "#ef4444",
          glow: "rgba(239, 68, 68, 0.9)",
          width: 2.5,
        },
      ],
      bodyLines: [
        {
          // Livery aero accent stripe along nose & sidepod
          points: [pt(49, 103.5), pt(79, 97.2), pt(106, 94.5), pt(136, 97.5)],
          color: "rgba(56, 189, 248, 0.45)",
          width: 1.4,
        },
        {
          // Halo structure highlight
          points: [pt(81, 93.8), pt(88.5, 89.2), pt(96, 88.2)],
          color: "rgba(228, 228, 231, 0.7)",
          width: 1.8,
        },
      ],
    };
  }

  if (preset === "suv") {
    // Modern Luxury Performance SUV (Range Rover Sport / G-Class bluff silhouette)
    const body = sampleBezierPolygon(
      [47, 106], // Front lower skid plate
      [
        { type: "C", c1: [46, 100], c2: [46, 91], to: [47.5, 86], steps: 8 }, // Bold upright front grille
        { type: "C", c1: [48.5, 84.2], c2: [52, 83.5], to: [56, 83.3], steps: 4 }, // Hood leading corner
        { type: "C", c1: [64, 83], c2: [72, 82.8], to: [78.5, 82.5], steps: 6 }, // Flat clamshell hood
        { type: "C", c1: [82.5, 76.5], c2: [86.5, 70.5], to: [90.5, 68.5], steps: 8 }, // Steep windshield
        { type: "C", c1: [108, 68], c2: [128, 68.5], to: [145, 69.5], steps: 8 }, // Long flat roofline
        { type: "C", c1: [148.5, 70], c2: [150.5, 71.5], to: [150.5, 74.5], steps: 4 }, // Rear roof spoiler lip
        { type: "C", c1: [151, 84], c2: [151, 95], to: [149.5, 103.5], steps: 8 }, // Boxy vertical tailgate
        { type: "C", c1: [148.5, 106], c2: [146, 107], to: [143, 107], steps: 4 }, // Rear bumper
        { type: "L", to: [52, 107] }, // High ground-clearance chassis
        { type: "L", to: [47, 106] },
      ],
      sx,
      sy
    );

    const frontGlass = [
      pt(81.5, 82.2),
      pt(91, 70.5),
      pt(107, 70.5),
      pt(106.5, 82.2),
    ];
    const midGlass = [
      pt(109.5, 70.5),
      pt(127.5, 70.8),
      pt(127.5, 82.2),
      pt(109, 82.2),
    ];
    const rearGlass = [
      pt(130, 71),
      pt(145.5, 71.5),
      pt(146.5, 82.2),
      pt(130, 82.2),
    ];

    return {
      solidPolygons: [body],
      glassPolygons: [frontGlass, midGlass, rearGlass],
      wheels: [
        { cx: 68.5 * sx, cy: 105.8 * sy, r: 9.8 * sy, style: "suv", caliperColor: "#f59e0b" },
        { cx: 131.5 * sx, cy: 105.8 * sy, r: 9.8 * sy, style: "suv", caliperColor: "#f59e0b" },
      ],
      lights: [
        {
          points: [pt(47.2, 87.8), pt(52.5, 87.8)],
          color: "#e0f2fe",
          glow: "rgba(56, 189, 248, 0.75)",
          width: 2.5,
        },
        {
          points: [pt(149.5, 84.5), pt(149.5, 92.5)],
          color: "#fb7185",
          glow: "rgba(244, 63, 94, 0.85)",
          width: 2.4,
        },
      ],
      bodyLines: [
        {
          points: [pt(50, 85), pt(148, 84.8)],
          color: "rgba(255, 255, 255, 0.16)",
          width: 1.1,
        },
        {
          points: [pt(93, 67.2), pt(141, 68.2)],
          color: "rgba(255, 255, 255, 0.25)",
          width: 1.2,
        },
      ],
    };
  }

  // Ideal Laminar Teardrop centered mid-tunnel
  const teardrop = createTeardropPolygon(102 * sx, 60 * sy, 94 * sx, 14.5 * sy, 48);
  return {
    solidPolygons: [teardrop],
    bodyLines: [
      {
        points: [pt(66, 60), pt(154, 60)],
        color: "rgba(56, 189, 248, 0.28)",
        width: 1,
      },
    ],
  };
}

/** Transform a local polygon by position, angleDeg, flip, and scale */
function transformPolygon(
  pts: Point[],
  cx: number,
  cy: number,
  angleDeg: number,
  flipped: boolean,
  scale: number
): Point[] {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const flipY = flipped ? -1 : 1;

  return pts.map((p) => {
    const sx = p.x * scale;
    const sy = p.y * scale * flipY;
    return {
      x: cx + sx * cos - sy * sin,
      y: cy + sx * sin + sy * cos,
    };
  });
}

/** Build transformed polygons for a placed modular aerodynamic test part */
export function getAeroPartPolygons(part: PlacedAeroPart): Point[][] {
  const { type, x, y, angleDeg, flipped, scale } = part;

  if (type === "cylinder") {
    return [transformPolygon(createCirclePolygon(10.5, 32), x, y, 0, false, scale)];
  }

  if (type === "airfoil") {
    const foil = createNacaAirfoil(46, 0.048, 0.4, 0.145, 26);
    return [transformPolygon(foil, x, y, -angleDeg, flipped, scale)];
  }

  if (type === "spoiler") {
    const wing = createNacaAirfoil(28, 0.068, 0.42, 0.15, 20);
    return [transformPolygon(wing, x, y, -angleDeg, flipped, scale)];
  }

  // Front Lip / Splitter
  const splitterLocal: Point[] = [
    { x: -16, y: 1.8 },
    { x: -15, y: -1.6 },
    { x: -3.5, y: -1.6 },
    { x: 2.5, y: -7.5 },
    { x: 13, y: -7.5 },
    { x: 13, y: 1.8 },
  ];
  return [transformPolygon(splitterLocal, x, y, -angleDeg, flipped, scale)];
}

export function getPartHitRadius(part: PlacedAeroPart): number {
  switch (part.type) {
    case "cylinder":
      return 12 * part.scale;
    case "airfoil":
      return 23 * part.scale;
    case "spoiler":
      return 16 * part.scale;
    case "splitter":
      return 16 * part.scale;
  }
}

function pointInPolygon(px: number, py: number, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;

    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/** Rasterize polygons into a watertight Uint8Array solid mask for LBM */
export function rasterizePolygonsToMask(
  polygons: Point[][],
  mask: Uint8Array,
  nx: number,
  ny: number
): void {
  for (const poly of polygons) {
    if (poly.length < 3) continue;

    let minX = nx;
    let maxX = 0;
    let minY = ny;
    let maxY = 0;
    for (const p of poly) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    const x0 = Math.max(3, Math.floor(minX) - 1);
    const x1 = Math.min(nx - 4, Math.ceil(maxX) + 1);
    const y0 = Math.max(2, Math.floor(minY) - 1);
    const y1 = Math.min(ny - 3, Math.ceil(maxY) + 1);

    for (let y = y0; y <= y1; y++) {
      const row = y * nx;
      for (let x = x0; x <= x1; x++) {
        if (pointInPolygon(x + 0.5, y + 0.5, poly)) {
          mask[row + x] = 1;
        }
      }
    }

    // Stamp polygon edges so thin wings/splitters remain solid & leak-free
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 1.6));
      for (let s = 0; s <= steps; s++) {
        const gx = Math.round(a.x + (dx * s) / steps);
        const gy = Math.round(a.y + (dy * s) / steps);
        if (gx >= 3 && gx <= nx - 4 && gy >= 2 && gy <= ny - 3) {
          mask[gy * nx + gx] = 1;
        }
      }
    }
  }
}

export function getDefaultPartPlacement(
  type: AeroPartType,
  vehicle: VehiclePresetId,
  nx: number,
  ny: number
): { x: number; y: number } {
  const sx = nx / 240;
  const sy = ny / 120;

  if (type === "spoiler") {
    if (vehicle === "sedan") return { x: 155 * sx, y: 78 * sy };
    if (vehicle === "suv") return { x: 156 * sx, y: 65 * sy };
    if (vehicle === "f1") return { x: 156 * sx, y: 69 * sy };
    return { x: 108 * sx, y: 60 * sy };
  }

  if (type === "splitter") {
    if (vehicle === "sedan") return { x: 41 * sx, y: 109 * sy };
    if (vehicle === "suv") return { x: 44 * sx, y: 106 * sy };
    if (vehicle === "f1") return { x: 36 * sx, y: 110 * sy };
    return { x: 100 * sx, y: 66 * sy };
  }

  if (type === "cylinder") {
    return { x: 76 * sx, y: 60 * sy };
  }

  return { x: 96 * sx, y: 58 * sy };
}
