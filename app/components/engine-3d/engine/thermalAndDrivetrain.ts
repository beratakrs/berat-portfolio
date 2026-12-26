import * as THREE from "three";
import {
  AspirationType,
  FuelType,
  GearPosition,
  TurboTelemetryState,
} from "app/components/engine-3d/types/engine";

export type ThermalZoneId =
  | "cold_intake"
  | "cold_intercooler"
  | "cold_compressor"
  | "warm_crank"
  | "warm_lower_block"
  | "warm_valvetrain"
  | "hot_upper_head"
  | "hot_piston"
  | "hot_exhaust"
  | "hot_turbine";

/**
 * FLIR-style infrared thermal gradient stops [0.0 -> 1.0] corresponding to [60°C -> 950°C]:
 * Deep Indigo/Blue -> Cyan -> Green -> Yellow -> Hot Orange -> Crimson Red -> White-Hot
 */
const THERMAL_STOPS: { t: number; r: number; g: number; b: number }[] = [
  { t: 0.0, r: 0.11, g: 0.16, b: 0.58 }, // ~60°C  Deep Infrared Blue-Violet
  { t: 0.16, r: 0.04, g: 0.58, b: 0.88 }, // ~190°C Cool Cyan-Blue
  { t: 0.34, r: 0.08, g: 0.78, b: 0.48 }, // ~340°C Turquoise-Green
  { t: 0.52, r: 0.88, g: 0.82, b: 0.12 }, // ~500°C Thermal Yellow
  { t: 0.72, r: 0.98, g: 0.45, b: 0.06 }, // ~690°C Vivid Orange
  { t: 0.88, r: 0.94, g: 0.14, b: 0.08 }, // ~840°C Incandescent Red
  { t: 1.0, r: 1.0, g: 0.93, b: 0.84 }, // ~950°C White-Hot Core
];

export function sampleThermalColor(
  tempNorm: number,
  outColor: THREE.Color
): THREE.Color {
  const clamped = tempNorm < 0 ? 0 : tempNorm > 1 ? 1 : tempNorm;
  for (let i = 0; i < THERMAL_STOPS.length - 1; i++) {
    const a = THERMAL_STOPS[i];
    const b = THERMAL_STOPS[i + 1];
    if (clamped >= a.t && clamped <= b.t) {
      const u = (clamped - a.t) / (b.t - a.t);
      return outColor.setRGB(
        a.r + (b.r - a.r) * u,
        a.g + (b.g - a.g) * u,
        a.b + (b.b - a.b) * u
      );
    }
  }
  const last = THERMAL_STOPS[THERMAL_STOPS.length - 1];
  return outColor.setRGB(last.r, last.g, last.b);
}

/**
 * Returns normalized infrared temperature [0..1] for each engine structural zone
 * given instantaneous thermal load [0..1], turbine heat [0..1], and whether engine is running.
 */
export function computeZoneThermalNorm(
  zone: ThermalZoneId,
  thermalLoad: number,
  turbineHeat: number,
  isRunning: boolean
): number {
  const idleBase = isRunning ? 1 : 0.35;
  switch (zone) {
    case "cold_intake":
      // Intake manifold & air filter stay cool blue/cyan due to incoming fresh charge air
      return 0.04 + 0.11 * thermalLoad * idleBase;
    case "cold_intercooler":
      // Intercooler dissipates charge heat: cool turquoise-blue
      return 0.07 + 0.15 * thermalLoad * idleBase;
    case "cold_compressor":
      // Cold compressor housing of turbocharger: cyan-teal
      return 0.12 + 0.18 * thermalLoad * idleBase;
    case "warm_lower_block":
      // Crankcase & oil sump (~90°C - 160°C): blue-green -> yellow-green
      return 0.22 * idleBase + 0.24 * thermalLoad;
    case "warm_crank":
      // Crankshaft journals & webs warmed by oil shear friction: green -> warm yellow
      return 0.25 * idleBase + 0.26 * thermalLoad;
    case "warm_valvetrain":
      // DOHC camshafts & springs in upper head oil gallery: green-yellow
      return 0.28 * idleBase + 0.27 * thermalLoad;
    case "hot_upper_head":
      // Cylinder head, liners & combustion chamber surround: yellow -> bright orange
      return 0.38 * idleBase + 0.42 * thermalLoad;
    case "hot_piston":
      // Piston crowns & upper rings directly absorbing flame front: hot orange -> red-orange
      return 0.42 * idleBase + 0.46 * thermalLoad;
    case "hot_exhaust":
      // Exhaust headers / manifold runners: bright orange -> crimson red under load
      return 0.46 * idleBase + 0.48 * Math.max(thermalLoad, turbineHeat * 0.95);
    case "hot_turbine":
      // Turbo exhaust snail volute: reaches incandescent crimson / white-hot at full boost!
      return 0.48 * idleBase + 0.52 * Math.max(thermalLoad, turbineHeat);
  }
}

export interface GearSpec {
  gear: GearPosition;
  label: string;
  /** Road speed (km/h) per 1000 engine RPM */
  kmhPer1000Rpm: number;
  /** Relative RPM climb responsiveness under full throttle */
  accelMultiplier: number;
  /** Engine braking deceleration factor when throttle is released */
  engineBrakeFactor: number;
}

export const GEAR_SPECS: Record<string, GearSpec> = {
  N: {
    gear: "N",
    label: "N",
    kmhPer1000Rpm: 0,
    accelMultiplier: 2.35, // Free-revving unloaded flywheel
    engineBrakeFactor: 2.1,
  },
  "1": {
    gear: 1,
    label: "1",
    kmhPer1000Rpm: 8.4,
    accelMultiplier: 1.15,
    engineBrakeFactor: 1.05,
  },
  "2": {
    gear: 2,
    label: "2",
    kmhPer1000Rpm: 13.8,
    accelMultiplier: 0.74,
    engineBrakeFactor: 0.76,
  },
  "3": {
    gear: 3,
    label: "3",
    kmhPer1000Rpm: 19.8,
    accelMultiplier: 0.5,
    engineBrakeFactor: 0.56,
  },
  "4": {
    gear: 4,
    label: "4",
    kmhPer1000Rpm: 26.2,
    accelMultiplier: 0.35,
    engineBrakeFactor: 0.42,
  },
  "5": {
    gear: 5,
    label: "5",
    kmhPer1000Rpm: 32.8,
    accelMultiplier: 0.24,
    engineBrakeFactor: 0.32,
  },
  "6": {
    gear: 6,
    label: "6",
    kmhPer1000Rpm: 39.5,
    accelMultiplier: 0.17,
    engineBrakeFactor: 0.25,
  },
};

export const GEAR_ORDER: GearPosition[] = ["N", 1, 2, 3, 4, 5, 6];

/**
 * Advances realistic throttle + 6-speed gearbox RPM & vehicle speed (km/h) for one frame dt.
 */
export function stepDrivetrainPhysics(params: {
  currentRpm: number;
  currentSpeedKmh: number;
  throttleNorm: number; // 0..1
  gear: GearPosition;
  idleRpm: number;
  maxRpm: number;
  displacementCc: number;
  boostBar: number;
  isStopped: boolean;
  dt: number;
}): { nextRpm: number; nextSpeedKmh: number } {
  const {
    currentRpm,
    currentSpeedKmh,
    throttleNorm,
    gear,
    idleRpm,
    maxRpm,
    displacementCc,
    boostBar,
    isStopped,
    dt,
  } = params;

  if (isStopped) {
    const coastSpeed = Math.max(0, currentSpeedKmh - 18 * dt);
    return { nextRpm: 0, nextSpeedKmh: coastSpeed };
  }

  const spec = GEAR_SPECS[String(gear)];
  const dispFactor = 0.82 + (displacementCc / 4000) * 0.35;
  const boostTorqueBonus = 1 + Math.max(0, boostBar) * 0.42;

  if (gear === "N") {
    // Neutral: fast free-revving between idleRpm and maxRpm, while road speed gently coasts down
    const targetRpm = idleRpm + throttleNorm * (maxRpm - idleRpm);
    const rate =
      targetRpm > currentRpm
        ? (3400 + 2200 * throttleNorm) * boostTorqueBonus
        : 2800;
    const diff = targetRpm - currentRpm;
    const step = Math.sign(diff) * Math.min(Math.abs(diff), rate * dt);
    const nextRpm = Math.max(idleRpm, Math.min(maxRpm, currentRpm + step));
    const nextSpeedKmh = Math.max(0, currentSpeedKmh - 14 * dt);
    return { nextRpm, nextSpeedKmh };
  }

  // In-Gear (1..6): Engine torque accelerates vehicle against aerodynamic drag (v^2) + rolling resistance
  const rpmNorm = Math.max(0, Math.min(1, currentRpm / maxRpm));
  // Mid-range torque swell curve
  const torqueBand = 0.65 + 0.35 * Math.sin(Math.min(1, rpmNorm * 1.15) * Math.PI * 0.85);

  // Forward acceleration in RPM/sec
  const driveRpmPerSec =
    throttleNorm *
    2650 *
    spec.accelMultiplier *
    dispFactor *
    boostTorqueBonus *
    torqueBand;

  // Aerodynamic drag grows quadratically with road speed + engine braking when throttle is closed
  const speedFromRpm = (currentRpm / 1000) * spec.kmhPer1000Rpm;
  const aeroDragRpmPerSec =
    (speedFromRpm * speedFromRpm) * 0.0145 * (1 / Math.max(0.45, dispFactor));
  const engineBrakingRpmPerSec =
    (1 - throttleNorm) * (620 * spec.engineBrakeFactor + 380 * rpmNorm);

  let netRpmDelta =
    (driveRpmPerSec - aeroDragRpmPerSec - engineBrakingRpmPerSec) * dt;

  // Smoothly pull up to idleRpm anti-stall governor if below idle
  if (currentRpm + netRpmDelta < idleRpm) {
    netRpmDelta = (idleRpm - currentRpm) * Math.min(1, dt * 6);
  }

  const nextRpm = Math.max(idleRpm, Math.min(maxRpm, currentRpm + netRpmDelta));
  const nextSpeedKmh = Math.max(0, (nextRpm / 1000) * spec.kmhPer1000Rpm);

  return { nextRpm, nextSpeedKmh };
}

/**
 * Steps dynamic Turbocharger Spool with authentic low-RPM Turbo Lag and throttle-close blow-off dump!
 */
export function stepTurboLagPhysics(params: {
  currentSpoolNorm: number;
  rpm: number;
  maxRpm: number;
  throttleNorm: number;
  aspiration: AspirationType;
  fuelType: FuelType;
  dt: number;
}): {
  nextSpoolNorm: number;
  telemetry: TurboTelemetryState;
} {
  const {
    currentSpoolNorm,
    rpm,
    maxRpm,
    throttleNorm,
    aspiration,
    fuelType,
    dt,
  } = params;

  if (aspiration === "na") {
    const loadNorm = rpm <= 0 ? 0 : Math.min(1, rpm / maxRpm);
    // NA manifold vacuum responds immediately to throttle plate opening!
    const vacBar =
      rpm <= 0 ? 0 : -0.58 * (1 - throttleNorm * 0.92) * (1 - loadNorm * 0.18);
    return {
      nextSpoolNorm: 0,
      telemetry: {
        boostBar: Number(vacBar.toFixed(2)),
        boostPsi: Number((vacBar * 14.5038).toFixed(1)),
        turboRpm: 0,
        turbineHeatNorm: Math.pow(loadNorm, 1.5) * (0.2 + 0.22 * throttleNorm),
        spoolNorm: 0,
      },
    };
  }

  // TURBOCHARGED WITH REALISTIC EXHAUST-ENTHALPY LAG:
  if (rpm <= 0) {
    const decayed = Math.max(0, currentSpoolNorm - dt * 1.6);
    return {
      nextSpoolNorm: decayed,
      telemetry: {
        boostBar: 0,
        boostPsi: 0,
        turboRpm: Math.round(decayed * 150000),
        turbineHeatNorm: decayed * 0.25,
        spoolNorm: decayed,
      },
    };
  }

  const rpmNorm = Math.min(1, rpm / maxRpm);
  const spoolThresholdNorm = fuelType === "diesel" ? 0.22 : 0.25; // ~1100 RPM diesel, ~2000 RPM gas

  // Exhaust gas enthalpy depends heavily on BOTH throttle opening AND engine RPM!
  const exhaustEnergy =
    rpmNorm < spoolThresholdNorm
      ? (rpmNorm / spoolThresholdNorm) * 0.28 * throttleNorm
      : Math.min(
          1,
          Math.pow((rpmNorm - spoolThresholdNorm * 0.55) / (1 - spoolThresholdNorm * 0.55), 0.85) *
            (0.12 + 0.88 * Math.pow(throttleNorm, 0.82))
        );

  // Key Turbo Lag Mechanic:
  // At low RPM (e.g. 1600-2500 RPM), turbine acceleration rate is noticeably slow (~0.55 /s -> ~1.6s lag);
  // once RPM & existing spool build exhaust velocity, spool rate surges (~2.4 /s)!
  let spoolRate: number;
  if (exhaustEnergy > currentSpoolNorm) {
    spoolRate = 0.42 + 2.15 * Math.pow(rpmNorm, 1.25) * (0.45 + 0.55 * throttleNorm);
  } else {
    // Turbine spin-down inertia when lifting off throttle
    spoolRate = 1.45;
  }

  let nextSpool =
    currentSpoolNorm + (exhaustEnergy - currentSpoolNorm) * Math.min(1, dt * spoolRate);
  if (nextSpool < 0.001) nextSpool = 0;

  const peakBoostBar = fuelType === "diesel" ? 1.65 : 1.45;

  // Manifold Gauge Pressure:
  // If throttle plate closes (<18%), manifold immediately pulls vacuum even while turbine spins down;
  // when throttle is open, boost pressure tracks actual spooled compressor pressure (showing true turbo lag!).
  let gaugeBar: number;
  if (throttleNorm < 0.16 && fuelType === "gasoline") {
    const t = throttleNorm / 0.16;
    gaugeBar = -0.52 * (1 - t) + nextSpool * peakBoostBar * 0.22 * t;
  } else {
    const vacuumFloor = fuelType === "diesel" ? 0 : -0.38 * (1 - throttleNorm);
    const boostComponent = Math.pow(nextSpool, 1.12) * peakBoostBar;
    gaugeBar = vacuumFloor + boostComponent;
  }

  gaugeBar = Math.max(-0.58, Math.min(peakBoostBar, gaugeBar));

  const turboRpm = Math.round(
    12000 + nextSpool * (fuelType === "diesel" ? 150000 : 170000)
  );
  const turbineHeatNorm = Math.min(
    1,
    Math.pow(rpmNorm, 1.25) * (0.35 + 0.45 * throttleNorm) +
      Math.max(0, gaugeBar / peakBoostBar) * 0.35
  );

  return {
    nextSpoolNorm: nextSpool,
    telemetry: {
      boostBar: Number(gaugeBar.toFixed(2)),
      boostPsi: Number((gaugeBar * 14.5038).toFixed(1)),
      turboRpm,
      turbineHeatNorm,
      spoolNorm: nextSpool,
    },
  };
}
