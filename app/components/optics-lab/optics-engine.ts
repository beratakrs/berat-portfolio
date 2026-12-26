// 2D Geometric Optics & Ray Tracing Physics Engine
// Pure TypeScript — zero external physics or 3D dependencies.

export interface Vec2 {
  x: number;
  y: number;
}

export type LightSourceType = "laser" | "beam" | "point";

export type LightColorMode =
  | "white"
  | "red"
  | "green"
  | "blue"
  | "cyan"
  | "amber";

export type OpticalObjectType =
  | "prism"
  | "mirror"
  | "convex-lens"
  | "concave-lens"
  | "block"
  | "circle";

export interface LightSource {
  id: string;
  kind: "light";
  type: LightSourceType;
  x: number;
  y: number;
  angle: number; // radians
  colorMode: LightColorMode;
  beamCount: 3 | 5 | 7;
  beamSpacing: number;
  pointRayCount: number;
  intensity: number;
}

export interface OpticalObject {
  id: string;
  kind: "object";
  type: OpticalObjectType;
  x: number;
  y: number;
  angle: number; // radians
  ior: number; // Index of refraction at 589nm (1.00 - 2.42)
  width: number;
  height: number;
  radius: number;
}

export type SceneItem = LightSource | OpticalObject;

export interface RaySegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  glowColor: string;
  intensity: number;
  width: number;
}

export interface HitMarker {
  point: Vec2;
  normal: Vec2; // unit normal pointing into the incident medium
  incidentDir: Vec2; // unit direction pointing away from hit toward source
  incidentAngleDeg: number;
  refractedAngleDeg: number | null;
  isTIR: boolean;
  isMirror: boolean;
}

export interface TraceResult {
  segments: RaySegment[];
  markers: HitMarker[];
}

export interface SpectralBand {
  wavelengthUm: number; // micrometers (e.g., 0.650 for 650nm)
  color: string;
  glowColor: string;
  weight: number;
}

// 7-band visible spectrum for realistic Cauchy dispersion & additive white light
export const WHITE_SPECTRUM: SpectralBand[] = [
  { wavelengthUm: 0.665, color: "#ff2a2a", glowColor: "#ff1e1e", weight: 0.92 }, // Red
  { wavelengthUm: 0.612, color: "#ff8811", glowColor: "#ff7700", weight: 0.88 }, // Orange
  { wavelengthUm: 0.580, color: "#ffe600", glowColor: "#ffd000", weight: 0.85 }, // Yellow
  { wavelengthUm: 0.532, color: "#18ff62", glowColor: "#00e64d", weight: 0.92 }, // Green
  { wavelengthUm: 0.490, color: "#00e5ff", glowColor: "#00ccff", weight: 0.88 }, // Cyan
  { wavelengthUm: 0.452, color: "#2b6bff", glowColor: "#2255ff", weight: 0.94 }, // Blue
  { wavelengthUm: 0.415, color: "#9d3bff", glowColor: "#8822ff", weight: 0.90 }, // Violet
];

export const MONO_COLORS: Record<
  Exclude<LightColorMode, "white">,
  SpectralBand
> = {
  red: { wavelengthUm: 0.650, color: "#ff3344", glowColor: "#ff1a33", weight: 1 },
  green: { wavelengthUm: 0.532, color: "#22ff77", glowColor: "#00e65c", weight: 1 },
  blue: { wavelengthUm: 0.455, color: "#3b82f6", glowColor: "#2563eb", weight: 1 },
  cyan: { wavelengthUm: 0.490, color: "#22d3ee", glowColor: "#06b6d4", weight: 1 },
  amber: { wavelengthUm: 0.595, color: "#fbbf24", glowColor: "#f59e0b", weight: 1 },
};

export interface IORPreset {
  label: string;
  ior: number;
}

export const IOR_PRESETS: IORPreset[] = [
  { label: "Hava", ior: 1.0 },
  { label: "Su", ior: 1.33 },
  { label: "Cam", ior: 1.52 },
  { label: "Flint", ior: 1.68 },
  { label: "Elmas", ior: 2.42 },
];

export type PresetId = "prism-rainbow" | "lens-focus" | "tir-labyrinth";

// --- Vector 2D helpers ---

export function vAdd(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function vSub(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function vScale(a: Vec2, s: number): Vec2 {
  return { x: a.x * s, y: a.y * s };
}

export function vDot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

export function vCross(a: Vec2, b: Vec2): number {
  return a.x * b.y - a.y * b.x;
}

export function vLen(a: Vec2): number {
  return Math.hypot(a.x, a.y);
}

export function vNorm(a: Vec2): Vec2 {
  const l = Math.hypot(a.x, a.y);
  return l > 1e-9 ? { x: a.x / l, y: a.y / l } : { x: 1, y: 0 };
}

export function vRotate(v: Vec2, angle: number): Vec2 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c };
}

export function toLocal(p: Vec2, obj: { x: number; y: number; angle: number }): Vec2 {
  return vRotate({ x: p.x - obj.x, y: p.y - obj.y }, -obj.angle);
}

export function toWorld(p: Vec2, obj: { x: number; y: number; angle: number }): Vec2 {
  const r = vRotate(p, obj.angle);
  return { x: r.x + obj.x, y: r.y + obj.y };
}

// --- Cauchy Dispersion ---

const LAMBDA_D_UM = 0.589;
const INV_LAMBDA_D_SQ = 1 / (LAMBDA_D_UM * LAMBDA_D_UM);

/**
 * Computes wavelength-dependent refractive index using a Cauchy-style formula.
 * Scales dispersion naturally with (ior - 1) so air (1.0) has zero dispersion
 * and high-IOR materials like flint glass / diamond have stronger chromatic spread.
 */
export function getDispersiveIOR(baseIOR: number, wavelengthUm: number): number {
  if (baseIOR <= 1.001) return 1.0;
  // Base Cauchy B coefficient calibrated for vivid, physically faithful 2D prism dispersion
  const bCoeff = 0.026 * ((baseIOR - 1) / 0.52);
  const delta = 1 / (wavelengthUm * wavelengthUm) - INV_LAMBDA_D_SQ;
  return Math.max(1.0, baseIOR + bCoeff * delta);
}

// --- Shape Geometry Builders (in local coordinates) ---

export function getPrismVerticesLocal(obj: OpticalObject): [Vec2, Vec2, Vec2] {
  // Equilateral triangle centered at centroid (0, 0)
  const r = obj.radius; // circumradius
  const v0: Vec2 = { x: 0, y: -r };
  const v1: Vec2 = { x: r * Math.cos(Math.PI / 6), y: r * Math.sin(Math.PI / 6) };
  const v2: Vec2 = { x: -r * Math.cos(Math.PI / 6), y: r * Math.sin(Math.PI / 6) };
  return [v0, v1, v2];
}

export function getConvexLensParams(obj: OpticalObject) {
  const h = obj.height / 2;
  const t = Math.min(obj.width / 2, h * 0.85);
  const R = (h * h + t * t) / (2 * t);
  const cx = R - t;
  return { h, t, R, cx };
}

export function getConcaveLensParams(obj: OpticalObject) {
  const h = obj.height / 2;
  const e = obj.width / 2; // half edge thickness
  const w = Math.max(5, e * 0.3); // half waist thickness
  const s = Math.max(4, e - w); // sagitta
  const R = (h * h + s * s) / (2 * s);
  const cx = w + R;
  return { h, e, w, s, R, cx };
}

// --- Analytical Ray-Shape Intersections (Local Space) ---

interface LocalHit {
  t: number;
  point: Vec2;
  outwardNormal: Vec2;
}

const RAY_EPS = 0.08;

function intersectLocalSegment(
  ro: Vec2,
  rd: Vec2,
  a: Vec2,
  b: Vec2,
  outwardNormal: Vec2
): LocalHit | null {
  const ab = vSub(b, a);
  const denom = vCross(rd, ab);
  if (Math.abs(denom) < 1e-9) return null;

  const ao = vSub(a, ro);
  const t = vCross(ao, ab) / denom;
  if (t <= RAY_EPS) return null;

  const u = vCross(ao, rd) / denom;
  if (u < -1e-6 || u > 1 + 1e-6) return null;

  return {
    t,
    point: { x: ro.x + rd.x * t, y: ro.y + rd.y * t },
    outwardNormal,
  };
}

function intersectLocalCircle(
  ro: Vec2,
  rd: Vec2,
  center: Vec2,
  radius: number,
  normalSign: 1 | -1,
  filter?: (p: Vec2) => boolean
): LocalHit | null {
  const oc = vSub(ro, center);
  const b = vDot(oc, rd);
  const c = vDot(oc, oc) - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;

  const sqrtDisc = Math.sqrt(disc);
  const candidates = [-b - sqrtDisc, -b + sqrtDisc];

  for (const t of candidates) {
    if (t <= RAY_EPS) continue;
    const p = { x: ro.x + rd.x * t, y: ro.y + rd.y * t };
    if (filter && !filter(p)) continue;
    const n = vNorm(vSub(p, center));
    return {
      t,
      point: p,
      outwardNormal: normalSign === 1 ? n : { x: -n.x, y: -n.y },
    };
  }
  return null;
}

function intersectObjectLocal(
  ro: Vec2,
  rd: Vec2,
  obj: OpticalObject
): LocalHit | null {
  let best: LocalHit | null = null;
  const consider = (hit: LocalHit | null) => {
    if (hit && (!best || hit.t < best.t)) {
      best = hit;
    }
  };

  switch (obj.type) {
    case "mirror": {
      const hh = obj.height / 2;
      // Thin reflective segment along local Y axis; outward normal along +X
      const hit = intersectLocalSegment(
        ro,
        rd,
        { x: 0, y: -hh },
        { x: 0, y: hh },
        { x: 1, y: 0 }
      );
      consider(hit);
      break;
    }

    case "prism": {
      const [v0, v1, v2] = getPrismVerticesLocal(obj);
      const edges: [Vec2, Vec2][] = [
        [v0, v1],
        [v1, v2],
        [v2, v0],
      ];
      for (const [a, b] of edges) {
        // Vertices are clockwise in screen coords (Y down): (0,-r) -> (+x,+y) -> (-x,+y)
        // Outward normal for clockwise edge a->b in Y-down coords is (dy, -dx)
        const edge = vSub(b, a);
        const n = vNorm({ x: edge.y, y: -edge.x });
        consider(intersectLocalSegment(ro, rd, a, b, n));
      }
      break;
    }

    case "block": {
      const hw = obj.width / 2;
      const hh = obj.height / 2;
      consider(
        intersectLocalSegment(
          ro,
          rd,
          { x: -hw, y: -hh },
          { x: hw, y: -hh },
          { x: 0, y: -1 }
        )
      );
      consider(
        intersectLocalSegment(
          ro,
          rd,
          { x: hw, y: -hh },
          { x: hw, y: hh },
          { x: 1, y: 0 }
        )
      );
      consider(
        intersectLocalSegment(
          ro,
          rd,
          { x: hw, y: hh },
          { x: -hw, y: hh },
          { x: 0, y: 1 }
        )
      );
      consider(
        intersectLocalSegment(
          ro,
          rd,
          { x: -hw, y: hh },
          { x: -hw, y: -hh },
          { x: -1, y: 0 }
        )
      );
      break;
    }

    case "circle": {
      consider(intersectLocalCircle(ro, rd, { x: 0, y: 0 }, obj.radius, 1));
      break;
    }

    case "convex-lens": {
      const { h, R, cx } = getConvexLensParams(obj);
      // Right surface: circle centered at (-cx, 0), x >= 0
      consider(
        intersectLocalCircle(ro, rd, { x: -cx, y: 0 }, R, 1, (p) => p.x >= -1e-3 && Math.abs(p.y) <= h + 1e-3)
      );
      // Left surface: circle centered at (+cx, 0), x <= 0
      consider(
        intersectLocalCircle(ro, rd, { x: cx, y: 0 }, R, 1, (p) => p.x <= 1e-3 && Math.abs(p.y) <= h + 1e-3)
      );
      break;
    }

    case "concave-lens": {
      const { h, e, R, cx } = getConcaveLensParams(obj);
      // Right concave arc: circle centered at (+cx, 0), outward normal points toward center (-1)
      consider(
        intersectLocalCircle(ro, rd, { x: cx, y: 0 }, R, -1, (p) => p.x <= e + 1e-3 && Math.abs(p.y) <= h + 1e-3)
      );
      // Left concave arc: circle centered at (-cx, 0), outward normal points toward center (-1)
      consider(
        intersectLocalCircle(ro, rd, { x: -cx, y: 0 }, R, -1, (p) => p.x >= -e - 1e-3 && Math.abs(p.y) <= h + 1e-3)
      );
      // Top flat cap
      consider(
        intersectLocalSegment(
          ro,
          rd,
          { x: -e, y: -h },
          { x: e, y: -h },
          { x: 0, y: -1 }
        )
      );
      // Bottom flat cap
      consider(
        intersectLocalSegment(
          ro,
          rd,
          { x: e, y: h },
          { x: -e, y: h },
          { x: 0, y: 1 }
        )
      );
      break;
    }
  }

  return best;
}

interface WorldHit {
  t: number;
  point: Vec2;
  outwardNormal: Vec2;
  object: OpticalObject;
}

function findClosestHit(
  origin: Vec2,
  dir: Vec2,
  objects: OpticalObject[]
): WorldHit | null {
  let closest: WorldHit | null = null;

  for (let i = 0; i < objects.length; i++) {
    const obj = objects[i];
    // Quick bounding-sphere rejection for performance
    const maxR = getItemBoundingRadius(obj) + 4;
    const ocx = origin.x - obj.x;
    const ocy = origin.y - obj.y;
    const proj = ocx * dir.x + ocy * dir.y;
    const c = ocx * ocx + ocy * ocy - maxR * maxR;
    if (c > 0 && proj > 0) continue; // ray starts outside and points away
    if (proj * proj - c < 0) continue; // ray misses bounding sphere

    const localRo = toLocal(origin, obj);
    const localRd = vRotate(dir, -obj.angle);
    const localHit = intersectObjectLocal(localRo, localRd, obj);

    if (localHit && (!closest || localHit.t < closest.t)) {
      closest = {
        t: localHit.t,
        point: toWorld(localHit.point, obj),
        outwardNormal: vRotate(localHit.outwardNormal, obj.angle),
        object: obj,
      };
    }
  }

  return closest;
}

// --- Ray Tracer ---

export interface TraceOptions {
  maxBounces?: number;
  maxRayLength?: number;
  collectMarkers?: boolean;
}

interface QueuedRay {
  origin: Vec2;
  dir: Vec2;
  band: SpectralBand;
  intensity: number;
  depth: number;
  isPrimaryMarkerRay: boolean;
  isDispersed: boolean;
  lineWidth: number;
}

const MAX_TOTAL_SEGMENTS = 1800;

export function traceScene(
  items: SceneItem[],
  canvasWidth: number,
  canvasHeight: number,
  options: TraceOptions = {}
): TraceResult {
  const maxBounces = options.maxBounces ?? 14;
  const maxRayLength =
    options.maxRayLength ?? Math.hypot(canvasWidth, canvasHeight) + 200;
  const collectMarkers = options.collectMarkers ?? false;

  const lights: LightSource[] = [];
  const objects: OpticalObject[] = [];

  for (const item of items) {
    if (item.kind === "light") lights.push(item);
    else objects.push(item);
  }

  const segments: RaySegment[] = [];
  const markers: HitMarker[] = [];
  const queue: QueuedRay[] = [];

  // Emit initial rays from all light sources
  for (const light of lights) {
    const isWhite = light.colorMode === "white";
    const bands: SpectralBand[] = isWhite
      ? WHITE_SPECTRUM
      : [MONO_COLORS[light.colorMode as Exclude<LightColorMode, "white">]];

    const baseWidth = light.type === "point" ? 1.35 : isWhite ? 2.1 : 2.3;
    const baseIntensity =
      light.type === "point"
        ? light.intensity * (isWhite ? 0.28 : 0.65)
        : light.intensity * (isWhite ? 0.58 : 0.95);

    if (light.type === "laser") {
      const dir = { x: Math.cos(light.angle), y: Math.sin(light.angle) };
      const start = {
        x: light.x + dir.x * 16,
        y: light.y + dir.y * 16,
      };
      for (let bIdx = 0; bIdx < bands.length; bIdx++) {
        queue.push({
          origin: start,
          dir,
          band: bands[bIdx],
          intensity: baseIntensity * bands[bIdx].weight,
          depth: 0,
          isPrimaryMarkerRay: bIdx === Math.floor(bands.length / 2),
          isDispersed: isWhite,
          lineWidth: baseWidth,
        });
      }
    } else if (light.type === "beam") {
      const dir = { x: Math.cos(light.angle), y: Math.sin(light.angle) };
      const perp = { x: -dir.y, y: dir.x };
      const count = light.beamCount;
      const half = (count - 1) / 2;
      const centerIndex = Math.floor(count / 2);

      for (let i = 0; i < count; i++) {
        const offset = (i - half) * light.beamSpacing;
        const start = {
          x: light.x + dir.x * 16 + perp.x * offset,
          y: light.y + dir.y * 16 + perp.y * offset,
        };
        for (let bIdx = 0; bIdx < bands.length; bIdx++) {
          queue.push({
            origin: start,
            dir,
            band: bands[bIdx],
            intensity: baseIntensity * bands[bIdx].weight * (isWhite ? 0.85 : 0.92),
            depth: 0,
            isPrimaryMarkerRay:
              (i === centerIndex || i === 0 || i === count - 1) &&
              bIdx === Math.floor(bands.length / 2),
            isDispersed: isWhite,
            lineWidth: baseWidth * 0.9,
          });
        }
      }
    } else if (light.type === "point") {
      const count = isWhite
        ? Math.min(light.pointRayCount, 18)
        : light.pointRayCount;
      for (let i = 0; i < count; i++) {
        const a = light.angle + (i / count) * Math.PI * 2;
        const dir = { x: Math.cos(a), y: Math.sin(a) };
        const start = {
          x: light.x + dir.x * 10,
          y: light.y + dir.y * 10,
        };
        for (let bIdx = 0; bIdx < bands.length; bIdx++) {
          queue.push({
            origin: start,
            dir,
            band: bands[bIdx],
            intensity: baseIntensity * bands[bIdx].weight,
            depth: 0,
            isPrimaryMarkerRay:
              i % 4 === 0 && bIdx === Math.floor(bands.length / 2),
            isDispersed: isWhite,
            lineWidth: baseWidth,
          });
        }
      }
    }
  }

  // Process ray queue iteratively
  let head = 0;
  while (head < queue.length && segments.length < MAX_TOTAL_SEGMENTS) {
    const ray = queue[head++];
    if (ray.depth > maxBounces || ray.intensity < 0.04) continue;

    const hit = findClosestHit(ray.origin, ray.dir, objects);
    if (!hit) {
      // Ray escapes to infinity (edge of viewport)
      segments.push({
        x1: ray.origin.x,
        y1: ray.origin.y,
        x2: ray.origin.x + ray.dir.x * maxRayLength,
        y2: ray.origin.y + ray.dir.y * maxRayLength,
        color: ray.band.color,
        glowColor: ray.band.glowColor,
        intensity: ray.intensity,
        width: ray.lineWidth,
      });
      continue;
    }

    // Add segment up to hit point
    segments.push({
      x1: ray.origin.x,
      y1: ray.origin.y,
      x2: hit.point.x,
      y2: hit.point.y,
      color: ray.band.color,
      glowColor: ray.band.glowColor,
      intensity: ray.intensity,
      width: ray.lineWidth,
    });

    const obj = hit.object;

    // Orient normal against incoming ray direction
    let n = hit.outwardNormal;
    let cosI = -vDot(ray.dir, n);
    let entering = true;
    if (cosI < 0) {
      entering = false;
      n = { x: -n.x, y: -n.y };
      cosI = -cosI;
    }
    cosI = Math.min(1, Math.max(0, cosI));

    const incidentAngleDeg = (Math.acos(cosI) * 180) / Math.PI;

    // Ideal Mirror reflection
    if (obj.type === "mirror") {
      const reflDir = vNorm({
        x: ray.dir.x + 2 * cosI * n.x,
        y: ray.dir.y + 2 * cosI * n.y,
      });

      if (collectMarkers && ray.isPrimaryMarkerRay && markers.length < 64) {
        markers.push({
          point: hit.point,
          normal: n,
          incidentDir: { x: -ray.dir.x, y: -ray.dir.y },
          incidentAngleDeg,
          refractedAngleDeg: null,
          isTIR: false,
          isMirror: true,
        });
      }

      queue.push({
        origin: {
          x: hit.point.x + n.x * RAY_EPS,
          y: hit.point.y + n.y * RAY_EPS,
        },
        dir: reflDir,
        band: ray.band,
        intensity: ray.intensity * 0.96,
        depth: ray.depth + 1,
        isPrimaryMarkerRay: ray.isPrimaryMarkerRay,
        isDispersed: ray.isDispersed,
        lineWidth: ray.lineWidth,
      });
      continue;
    }

    // Dielectric Refraction & Reflection (Snell's Law + Fresnel + TIR)
    const objIOR = getDispersiveIOR(obj.ior, ray.band.wavelengthUm);
    const n1 = entering ? 1.0 : objIOR;
    const n2 = entering ? objIOR : 1.0;
    const eta = n1 / n2;
    const sin2T = eta * eta * (1 - cosI * cosI);

    const reflDir = vNorm({
      x: ray.dir.x + 2 * cosI * n.x,
      y: ray.dir.y + 2 * cosI * n.y,
    });

    if (sin2T > 1.0 - 1e-9) {
      // Total Internal Reflection (TIR)
      if (collectMarkers && ray.isPrimaryMarkerRay && markers.length < 64) {
        markers.push({
          point: hit.point,
          normal: n,
          incidentDir: { x: -ray.dir.x, y: -ray.dir.y },
          incidentAngleDeg,
          refractedAngleDeg: null,
          isTIR: true,
          isMirror: false,
        });
      }

      queue.push({
        origin: {
          x: hit.point.x + n.x * RAY_EPS,
          y: hit.point.y + n.y * RAY_EPS,
        },
        dir: reflDir,
        band: ray.band,
        intensity: ray.intensity * 0.97,
        depth: ray.depth + 1,
        isPrimaryMarkerRay: ray.isPrimaryMarkerRay,
        isDispersed: ray.isDispersed,
        lineWidth: ray.lineWidth,
      });
    } else {
      // Snell Refraction
      const cosT = Math.sqrt(Math.max(0, 1 - sin2T));
      const refrDir = vNorm({
        x: eta * ray.dir.x + (eta * cosI - cosT) * n.x,
        y: eta * ray.dir.y + (eta * cosI - cosT) * n.y,
      });
      const refractedAngleDeg = (Math.acos(Math.min(1, cosT)) * 180) / Math.PI;

      // Schlick Fresnel reflectance
      const r0Sqrt = (n1 - n2) / (n1 + n2);
      const r0 = r0Sqrt * r0Sqrt;
      const cosFresnel = n1 <= n2 ? cosI : cosT;
      const reflectance =
        r0 + (1 - r0) * Math.pow(Math.max(0, 1 - cosFresnel), 5);

      if (collectMarkers && ray.isPrimaryMarkerRay && markers.length < 64) {
        markers.push({
          point: hit.point,
          normal: n,
          incidentDir: { x: -ray.dir.x, y: -ray.dir.y },
          incidentAngleDeg,
          refractedAngleDeg,
          isTIR: false,
          isMirror: false,
        });
      }

      // Primary transmitted (refracted) ray
      const transmitIntensity = ray.intensity * Math.max(0.25, 1 - reflectance * 0.65);
      queue.push({
        origin: {
          x: hit.point.x - n.x * RAY_EPS,
          y: hit.point.y - n.y * RAY_EPS,
        },
        dir: refrDir,
        band: ray.band,
        intensity: transmitIntensity,
        depth: ray.depth + 1,
        isPrimaryMarkerRay: ray.isPrimaryMarkerRay,
        isDispersed: ray.isDispersed,
        lineWidth: ray.lineWidth,
      });

      // Subtle partial Fresnel reflection (bounded to avoid exponential explosion)
      const reflIntensity = ray.intensity * Math.max(reflectance, 0.08);
      if (
        reflIntensity > 0.12 &&
        ray.depth < Math.min(4, maxBounces - 2) &&
        (!ray.isDispersed || ray.isPrimaryMarkerRay)
      ) {
        queue.push({
          origin: {
            x: hit.point.x + n.x * RAY_EPS,
            y: hit.point.y + n.y * RAY_EPS,
          },
          dir: reflDir,
          band: ray.band,
          intensity: reflIntensity * 0.55,
          depth: ray.depth + 2,
          isPrimaryMarkerRay: false,
          isDispersed: ray.isDispersed,
          lineWidth: Math.max(1.1, ray.lineWidth * 0.72),
        });
      }
    }
  }

  return { segments, markers };
}

// --- Hit Testing & UI Handle Helpers ---

export function getItemBoundingRadius(item: SceneItem): number {
  if (item.kind === "light") {
    if (item.type === "beam") {
      return Math.max(28, ((item.beamCount - 1) * item.beamSpacing) / 2 + 16);
    }
    return 24;
  }
  switch (item.type) {
    case "prism":
      return item.radius;
    case "mirror":
      return item.height / 2;
    case "block":
      return Math.hypot(item.width / 2, item.height / 2);
    case "circle":
      return item.radius;
    case "convex-lens":
    case "concave-lens":
      return Math.hypot(item.width / 2, item.height / 2);
  }
}

export function getRotationHandlePos(item: SceneItem): Vec2 {
  const dist = getItemBoundingRadius(item) + 28;
  return {
    x: item.x + Math.cos(item.angle) * dist,
    y: item.y + Math.sin(item.angle) * dist,
  };
}

export function hitTestItem(item: SceneItem, worldPoint: Vec2): boolean {
  const p = toLocal(worldPoint, item);

  if (item.kind === "light") {
    if (item.type === "beam") {
      const halfSpan = ((item.beamCount - 1) * item.beamSpacing) / 2 + 14;
      return Math.abs(p.x) <= 24 && Math.abs(p.y) <= halfSpan;
    }
    return Math.hypot(p.x, p.y) <= 24;
  }

  switch (item.type) {
    case "circle":
      return Math.hypot(p.x, p.y) <= item.radius + 6;
    case "mirror":
      return Math.abs(p.x) <= 14 && Math.abs(p.y) <= item.height / 2 + 8;
    case "block":
      return (
        Math.abs(p.x) <= item.width / 2 + 6 &&
        Math.abs(p.y) <= item.height / 2 + 6
      );
    case "convex-lens": {
      const { h, R, cx } = getConvexLensParams(item);
      if (Math.abs(p.y) > h + 6) return false;
      return (
        Math.hypot(p.x + cx, p.y) <= R + 6 &&
        Math.hypot(p.x - cx, p.y) <= R + 6
      );
    }
    case "concave-lens": {
      const { h, e } = getConcaveLensParams(item);
      return Math.abs(p.x) <= e + 6 && Math.abs(p.y) <= h + 6;
    }
    case "prism": {
      const [v0, v1, v2] = getPrismVerticesLocal(item);
      const s1 = vCross(vSub(v1, v0), vSub(p, v0));
      const s2 = vCross(vSub(v2, v1), vSub(p, v1));
      const s3 = vCross(vSub(v0, v2), vSub(p, v2));
      const hasNeg = s1 < -600 || s2 < -600 || s3 < -600;
      const hasPos = s1 > 600 || s2 > 600 || s3 > 600;
      return !(hasNeg && hasPos);
    }
  }
}

// --- Item Factories & Presets ---

let uidCounter = 1;
export function createId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${uidCounter}`;
}

export function createLightSource(
  type: LightSourceType,
  x: number,
  y: number,
  overrides: Partial<LightSource> = {}
): LightSource {
  return {
    id: createId(type),
    kind: "light",
    type,
    x,
    y,
    angle: 0,
    colorMode: type === "laser" ? "white" : type === "beam" ? "cyan" : "amber",
    beamCount: 5,
    beamSpacing: 18,
    pointRayCount: 28,
    intensity: 1.0,
    ...overrides,
  };
}

export function createOpticalObject(
  type: OpticalObjectType,
  x: number,
  y: number,
  overrides: Partial<OpticalObject> = {}
): OpticalObject {
  const defaults: Record<
    OpticalObjectType,
    { ior: number; width: number; height: number; radius: number }
  > = {
    prism: { ior: 1.54, width: 130, height: 130, radius: 78 },
    mirror: { ior: 1.0, width: 8, height: 148, radius: 74 },
    "convex-lens": { ior: 1.52, width: 40, height: 164, radius: 82 },
    "concave-lens": { ior: 1.52, width: 42, height: 158, radius: 79 },
    block: { ior: 1.52, width: 150, height: 78, radius: 85 },
    circle: { ior: 1.52, width: 120, height: 120, radius: 60 },
  };
  const d = defaults[type];
  return {
    id: createId(type),
    kind: "object",
    type,
    x,
    y,
    angle: 0,
    ior: d.ior,
    width: d.width,
    height: d.height,
    radius: d.radius,
    ...overrides,
  };
}

export function buildPresetScene(
  preset: PresetId,
  width: number,
  height: number
): SceneItem[] {
  const cx = width * 0.5;
  const cy = height * 0.5;
  const scale = Math.min(1, Math.max(0.68, Math.min(width / 960, height / 580)));

  switch (preset) {
    case "prism-rainbow": {
      // Classic Newton prism dispersion: white beam hits left face of equilateral prism
      const prismX = cx - 35 * scale;
      const prismY = cy + 12 * scale;
      const laserX = prismX - 245 * scale;
      const laserY = prismY + 62 * scale;
      return [
        createLightSource("laser", laserX, laserY, {
          angle: -0.25, // angled slightly upward into the left face
          colorMode: "white",
          intensity: 1.15,
        }),
        createOpticalObject("prism", prismX, prismY, {
          angle: 0,
          ior: 1.58,
          radius: Math.round(92 * scale),
        }),
      ];
    }

    case "lens-focus": {
      // 7-ray parallel cyan beam converging sharply through a biconvex lens
      const lensX = cx - 40 * scale;
      const lensY = cy;
      const beamX = lensX - 265 * scale;
      return [
        createLightSource("beam", beamX, lensY, {
          angle: 0,
          colorMode: "cyan",
          beamCount: 7,
          beamSpacing: Math.round(17 * scale),
          intensity: 1.0,
        }),
        createOpticalObject("convex-lens", lensX, lensY, {
          angle: 0,
          ior: 1.52,
          width: Math.round(42 * scale),
          height: Math.round(176 * scale),
        }),
      ];
    }

    case "tir-labyrinth": {
      // Fiber-optic Total Internal Reflection inside a long glass block + mirror labyrinth
      const blockX = cx - 40 * scale;
      const blockY = cy - 35 * scale;
      const blockW = Math.round(290 * scale);
      const blockH = Math.round(64 * scale);
      return [
        createLightSource(
          "laser",
          blockX - blockW / 2 - 96 * scale,
          blockY + 94 * scale,
          {
            angle: -0.78, // enters left edge at steep angle -> multiple internal TIR bounces!
            colorMode: "red",
            intensity: 1.15,
          }
        ),
        createOpticalObject("block", blockX, blockY, {
          angle: 0,
          ior: 1.65,
          width: blockW,
          height: blockH,
        }),
        createOpticalObject(
          "mirror",
          blockX + blockW / 2 + 125 * scale,
          blockY - 55 * scale,
          {
            angle: 2.38,
            height: Math.round(145 * scale),
          }
        ),
        createOpticalObject(
          "mirror",
          blockX + 120 * scale,
          blockY + 165 * scale,
          {
            angle: -1.18,
            height: Math.round(150 * scale),
          }
        ),
        createOpticalObject(
          "prism",
          blockX - 115 * scale,
          blockY + 145 * scale,
          {
            angle: 0.2,
            ior: 1.54,
            radius: Math.round(64 * scale),
          }
        ),
      ];
    }
  }
}
