import {
  CylinderKinematicState,
  CylinderSpec,
  FuelCycleProfile,
  FuelType,
  MechanicalDimensions,
  StrokePhase,
} from "app/components/engine-3d/types/engine";

const RAD2DEG = 180 / Math.PI;
const DEG2RAD = Math.PI / 180;

export const FUEL_PROFILES: Record<FuelType, FuelCycleProfile> = {
  gasoline: {
    id: "gasoline",
    name: "Benzinli (Otto)",
    cycleName: "Otto Çevrimi • Buji Ateşlemeli (SI)",
    maxRpm: 8000,
    idleRpm: 850,
    compressionRatio: "10.5 : 1",
    ignitionMethod: "Yüksek Gerilim Buji Kıvılcımı",
    crownHeightOffset: 0,
  },
  diesel: {
    id: "diesel",
    name: "Dizel (Diesel)",
    cycleName: "Dizel Çevrimi • Sıkıştırma Ateşlemeli (CI)",
    maxRpm: 5000,
    idleRpm: 750,
    compressionRatio: "17.5 : 1",
    ignitionMethod: "Common-Rail Enjektör + Basınç/Isı",
    crownHeightOffset: 0.034, // Higher compression crown -> tighter TDC squish volume!
  },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerpRgb(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
  t: number
): [number, number, number] {
  const c = clamp01(t);
  return [lerp(r1, r2, c), lerp(g1, g2, c), lerp(b1, b2, c)];
}

/**
 * Smooth raised-cosine valve lift curve over an opening window [openDeg, closeDeg]
 * within the 0..720 4-stroke cycle.
 */
export function computeValveLiftProfile(
  cycleDeltaDeg: number,
  openDeg: number,
  closeDeg: number
): number {
  const duration = closeDeg - openDeg;
  let rel = cycleDeltaDeg - openDeg;
  if (rel < 0) rel += 720;
  if (rel > duration) return 0;

  const phase = (rel / duration) * Math.PI;
  const s = Math.sin(phase);
  return s * s;
}

/**
 * Computes continuous 4-stroke thermodynamic gas color, opacity, spark/injection,
 * and flame expansion state for Gasoline (Otto) vs Diesel cycles.
 */
function computeCombustionAndGasVisuals(
  cycleDeltaDeg: number,
  fuelType: FuelType
): {
  strokePhase: StrokePhase;
  phaseProgress: number;
  sparkIntensity: number;
  injectionIntensity: number;
  ignitionIntensity: number;
  flameRadiusNorm: number;
  gasColorR: number;
  gasColorG: number;
  gasColorB: number;
  gasOpacity: number;
} {
  let strokePhase: StrokePhase;
  let phaseProgress: number;

  if (cycleDeltaDeg < 180) {
    strokePhase = "power";
    phaseProgress = cycleDeltaDeg / 180;
  } else if (cycleDeltaDeg < 360) {
    strokePhase = "exhaust";
    phaseProgress = (cycleDeltaDeg - 180) / 180;
  } else if (cycleDeltaDeg < 540) {
    strokePhase = "intake";
    phaseProgress = (cycleDeltaDeg - 360) / 180;
  } else {
    strokePhase = "compression";
    phaseProgress = (cycleDeltaDeg - 540) / 180;
  }

  let sparkIntensity = 0;
  let injectionIntensity = 0;
  let ignitionIntensity = 0;
  let flameRadiusNorm = 0;

  if (fuelType === "gasoline") {
    // OTTO CYCLE:
    // 1. Sharp blue-white electric spark arc across [706°..720°] and [0°..6°] (14° BTDC to 6° ATDC)
    if (cycleDeltaDeg >= 706) {
      const t = (cycleDeltaDeg - 706) / 14;
      sparkIntensity = Math.sin(t * Math.PI * 0.65);
    } else if (cycleDeltaDeg <= 7) {
      sparkIntensity = Math.max(0, 1 - cycleDeltaDeg / 7);
    }

    // 2. Rapid orange-yellow spherical flame front propagating from spark plug [716°..95°]
    if (cycleDeltaDeg >= 716) {
      const pre = (cycleDeltaDeg - 716) / 4;
      ignitionIntensity = pre * 0.45;
      flameRadiusNorm = pre * 0.22;
    } else if (cycleDeltaDeg < 110) {
      const t = cycleDeltaDeg / 110;
      ignitionIntensity = Math.pow(1 - t, 1.85);
      flameRadiusNorm = clamp01(0.22 + (cycleDeltaDeg / 38) * 0.78);
    }
  } else {
    // DIESEL CYCLE:
    // No electric spark! High-pressure fuel injection spray [714°..34°],
    // triggering intense reddish-amber compression ignition [718°..125°]
    if (cycleDeltaDeg >= 714) {
      injectionIntensity = (cycleDeltaDeg - 714) / 6;
    } else if (cycleDeltaDeg < 34) {
      injectionIntensity = cycleDeltaDeg < 18 ? 1 : 1 - (cycleDeltaDeg - 18) / 16;
    }

    if (cycleDeltaDeg >= 718) {
      const pre = (cycleDeltaDeg - 718) / 2;
      ignitionIntensity = pre * 0.55;
      flameRadiusNorm = pre * 0.3;
    } else if (cycleDeltaDeg < 125) {
      const t = cycleDeltaDeg / 125;
      // Diesel diffusion burn has a broader torque/heat plateau in early power stroke
      ignitionIntensity =
        cycleDeltaDeg < 16
          ? 0.75 + (cycleDeltaDeg / 16) * 0.25
          : Math.pow(1 - (cycleDeltaDeg - 16) / 109, 1.65);
      flameRadiusNorm = clamp01(0.3 + (cycleDeltaDeg / 30) * 0.7);
    }
  }

  // 4-STROKE VOLUMETRIC GAS COLOR & DENSITY
  let r = 0.3;
  let g = 0.75;
  let b = 0.98;
  let gasOpacity = 0.22;

  if (strokePhase === "intake") {
    // Cool blue air-fuel mist (gasoline) or fresh cool charge air (diesel) filling cylinder
    const fill = Math.sin(phaseProgress * Math.PI * 0.85);
    if (fuelType === "gasoline") {
      // Cool sky-cyan air/fuel mist (#42B6F5 -> #5CC8FF)
      [r, g, b] = lerpRgb(0.24, 0.68, 0.96, 0.34, 0.79, 1.0, phaseProgress);
      gasOpacity = 0.14 + fill * 0.18;
    } else {
      // Crisp cool oxygen-rich intake air (#38BDF8)
      [r, g, b] = lerpRgb(0.2, 0.72, 0.98, 0.28, 0.78, 0.99, phaseProgress);
      gasOpacity = 0.12 + fill * 0.16;
    }
  } else if (strokePhase === "compression") {
    // Valves closed: piston rises, mist condenses & heats up!
    // Adiabatic heating curve accelerates sharply near TDC (phaseProgress -> 1)
    const heat = Math.pow(phaseProgress, 1.65);
    if (fuelType === "gasoline") {
      // Cool blue (#48BFF8) -> warm pale yellow (#F6DC73)
      if (heat < 0.6) {
        [r, g, b] = lerpRgb(0.28, 0.76, 0.98, 0.68, 0.85, 0.78, heat / 0.6);
      } else {
        [r, g, b] = lerpRgb(0.68, 0.85, 0.78, 0.97, 0.86, 0.42, (heat - 0.6) / 0.4);
      }
      gasOpacity = lerp(0.22, 0.48, heat);
    } else {
      // Diesel 17.5:1 high compression: blue -> pale yellow -> glowing hot amber-orange (#EB6A1E) right before auto-ignition!
      if (heat < 0.45) {
        [r, g, b] = lerpRgb(0.26, 0.75, 0.98, 0.92, 0.84, 0.45, heat / 0.45);
      } else {
        [r, g, b] = lerpRgb(0.92, 0.84, 0.45, 0.96, 0.42, 0.1, (heat - 0.45) / 0.55);
      }
      gasOpacity = lerp(0.22, 0.58, heat);
    }
  } else if (strokePhase === "power") {
    // Power / Combustion expansion: bright orange-yellow/red blast cooling into smoky grey-brown near BDC
    if (fuelType === "gasoline") {
      if (phaseProgress < 0.35) {
        // Intense yellow-orange flame -> fiery red-orange
        [r, g, b] = lerpRgb(1.0, 0.76, 0.18, 0.97, 0.34, 0.1, phaseProgress / 0.35);
      } else {
        // Expanding hot gas transitions toward dark burnt exhaust gas near BDC
        [r, g, b] = lerpRgb(0.97, 0.34, 0.1, 0.4, 0.42, 0.46, (phaseProgress - 0.35) / 0.65);
      }
      gasOpacity = lerp(0.68, 0.32, Math.pow(phaseProgress, 0.75));
    } else {
      // Diesel compression ignition: deep incandescent reddish-amber -> burnt soot grey
      if (phaseProgress < 0.42) {
        [r, g, b] = lerpRgb(1.0, 0.5, 0.06, 0.86, 0.22, 0.05, phaseProgress / 0.42);
      } else {
        [r, g, b] = lerpRgb(0.86, 0.22, 0.05, 0.32, 0.34, 0.38, (phaseProgress - 0.42) / 0.58);
      }
      gasOpacity = lerp(0.74, 0.36, Math.pow(phaseProgress, 0.75));
    }
  } else {
    // EXHAUST: dark charcoal/gunmetal smoke (#4A525D -> #333A42) expelled out as piston rises
    const purge = phaseProgress;
    if (fuelType === "gasoline") {
      [r, g, b] = lerpRgb(0.38, 0.41, 0.45, 0.27, 0.3, 0.35, purge);
      gasOpacity = lerp(0.34, 0.16, purge);
    } else {
      // Slightly darker charcoal soot haze for Diesel exhaust
      [r, g, b] = lerpRgb(0.31, 0.33, 0.37, 0.21, 0.24, 0.28, purge);
      gasOpacity = lerp(0.4, 0.18, purge);
    }
  }

  return {
    strokePhase,
    phaseProgress,
    sparkIntensity,
    injectionIntensity,
    ignitionIntensity,
    flameRadiusNorm,
    gasColorR: r,
    gasColorG: g,
    gasColorB: b,
    gasOpacity,
  };
}

/**
 * Exact closed-form slider-crank kinematics + 4-stroke Otto/Diesel combustion solver.
 */
export function solveCylinderKinematics(
  cyl: CylinderSpec,
  dims: MechanicalDimensions,
  crankAngleRad: number,
  fuelType: FuelType = "gasoline"
): CylinderKinematicState {
  const R = dims.crankRadius;
  const L = dims.conRodLength;

  const alpha = crankAngleRad + cyl.crankPinAngleRad;
  const pinX = R * Math.sin(alpha);
  const pinY = R * Math.cos(alpha);
  const pinZ = cyl.zPos;

  const beta = cyl.bankAngleRad;
  const sinBeta = Math.sin(beta);
  const cosBeta = Math.cos(beta);

  const gamma = alpha - beta;
  const sinGamma = Math.sin(gamma);
  const cosGamma = Math.cos(gamma);

  const radical = Math.max(0, L * L - R * R * sinGamma * sinGamma);
  const s = R * cosGamma + Math.sqrt(radical);

  const wristX = s * sinBeta;
  const wristY = s * cosBeta;
  const wristZ = cyl.zPos;

  const dx = wristX - pinX;
  const dy = wristY - pinY;
  const rodWorldAngleZ = Math.atan2(-dx, dy);

  const sMin = L - R;
  const sMax = L + R;
  const normalizedStroke = (s - sMin) / (sMax - sMin);

  const crankDeg720 = (((crankAngleRad * RAD2DEG) % 720) + 720) % 720;
  const cycleDeltaDeg = (((crankDeg720 - cyl.firingAngleDeg) % 720) + 720) % 720;

  // Valve lift timing
  const exhaustValveLift = computeValveLiftProfile(cycleDeltaDeg, 155, 372);
  const intakeValveLift = computeValveLiftProfile(cycleDeltaDeg, 348, 565);

  // Port EFI micro-fuel-spray pulse timed with intake valve opening (355° .. 515°)
  const portInjectionIntensity =
    fuelType === "gasoline" ? computeValveLiftProfile(cycleDeltaDeg, 355, 515) : 0;

  const visuals = computeCombustionAndGasVisuals(cycleDeltaDeg, fuelType);

  return {
    cylinderNumber: cyl.cylinderNumber,
    pinX,
    pinY,
    pinZ,
    wristX,
    wristY,
    wristZ,
    pistonDisplacement: s,
    normalizedStroke,
    rodWorldAngleZ,
    cycleDeltaDeg,
    strokePhase: visuals.strokePhase,
    phaseProgress: visuals.phaseProgress,
    intakeValveLift,
    exhaustValveLift,
    sparkIntensity: visuals.sparkIntensity,
    injectionIntensity: visuals.injectionIntensity,
    portInjectionIntensity,
    ignitionIntensity: visuals.ignitionIntensity,
    flameRadiusNorm: visuals.flameRadiusNorm,
    gasColorR: visuals.gasColorR,
    gasColorG: visuals.gasColorG,
    gasColorB: visuals.gasColorB,
    gasOpacity: visuals.gasOpacity,
  };
}

export function getCamLobeRotationZ(
  firingAngleDeg: number,
  isIntake: boolean,
  valveTiltRad = 0
): number {
  const peakCycleDeg = isIntake ? 456.5 : 263.5;
  const peakCrankDeg = firingAngleDeg + peakCycleDeg;
  return peakCrankDeg * 0.5 * DEG2RAD + valveTiltRad;
}

export const STROKE_PHASE_LABELS: Record<
  StrokePhase,
  { tr: string; short: string; color: string; bgBadge: string }
> = {
  intake: {
    tr: "Emme",
    short: "EMME",
    color: "#38BDF8",
    bgBadge: "rgba(56, 189, 248, 0.18)",
  },
  compression: {
    tr: "Sıkıştırma",
    short: "SIKIŞTIRMA",
    color: "#E9C46A",
    bgBadge: "rgba(233, 196, 106, 0.20)",
  },
  power: {
    tr: "Yanma / Güç",
    short: "YANMA",
    color: "#E76F51",
    bgBadge: "rgba(231, 111, 81, 0.26)",
  },
  exhaust: {
    tr: "Egzoz",
    short: "EGZOZ",
    color: "#94A3B8",
    bgBadge: "rgba(148, 163, 184, 0.20)",
  },
};
