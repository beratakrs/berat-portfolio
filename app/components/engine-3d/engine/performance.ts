import {
  AspirationType,
  EngineConfiguration,
  FuelSystemType,
  FuelType,
} from "app/components/engine-3d/types/engine";
import { computeTargetTurboTelemetry } from "./partsCatalog";

export interface DynoCurvePoint {
  rpm: number;
  torqueNm: number;
  powerHp: number;
  boostBar: number;
}

export interface DynoCurveSummary {
  points: DynoCurvePoint[];
  minRpm: number;
  maxRpm: number;
  peakTorqueNm: number;
  peakTorqueRpm: number;
  peakPowerHp: number;
  peakPowerRpm: number;
}

export interface LivePerformanceMetrics {
  powerHp: number;
  torqueNm: number;
  cylinderTempC: number;
  thermalEfficiencyPct: number;
  fuelFlowLph: number;
  estimatedLPer100Km: number;
  efficiencyProfileLabel: string;
}

/**
 * Evaluates realistic engine Torque (Nm) and Horsepower (HP) at any given RPM
 * based on displacement, fuel cycle, aspiration, fuel delivery, and live boost.
 */
export function evaluateEngineOutputAtRpm(
  config: EngineConfiguration,
  fuelType: FuelType,
  aspiration: AspirationType,
  fuelSystem: FuelSystemType,
  rpm: number,
  liveBoostBar?: number
): { torqueNm: number; powerHp: number; boostBar: number } {
  const maxRpm = fuelType === "diesel" ? 5000 : 8000;
  const idleRpm = fuelType === "diesel" ? 750 : 850;
  if (rpm <= 0) {
    return { torqueNm: 0, powerHp: 0, boostBar: 0 };
  }

  const effectiveFuelSys: FuelSystemType = fuelType === "diesel" ? "efi" : fuelSystem;
  const dispLiters = config.displacementCc / 1000;

  // Estimate steady-state boost if liveBoostBar is not provided (for static Dyno curve)
  const spoolApprox =
    aspiration === "turbo" ? Math.min(1, Math.pow(rpm / maxRpm, 0.78)) : 0;
  const boostBar =
    liveBoostBar !== undefined
      ? liveBoostBar
      : computeTargetTurboTelemetry(rpm, aspiration, fuelType, spoolApprox).boostBar;

  // Normalized RPM across operating band [0..1]
  const rpmNorm = Math.max(0, Math.min(1, (rpm - 400) / (maxRpm - 400)));

  // Volumetric Efficiency (VE) bell curve shape per engine architecture & fuel cycle
  let veCurve: number;
  let baseNmPerLiter: number;

  if (fuelType === "diesel") {
    // Diesel: broad, flat low-to-mid torque plateau peaking around 2100-2600 RPM, tapering above 3800 RPM
    const peakPos = 0.38;
    const dist = (rpmNorm - peakPos) / (rpmNorm < peakPos ? 0.52 : 0.72);
    veCurve = Math.max(0.46, 1 - 0.5 * dist * dist);
    baseNmPerLiter = 78;
  } else {
    // Gasoline Otto: peaks higher in rev range (~55-68% max RPM)
    const peakPos = effectiveFuelSys === "carburetor" ? 0.56 : 0.64;
    const widthLow = 0.78;
    const widthHigh = effectiveFuelSys === "carburetor" ? 0.52 : 0.62;
    const dist = (rpmNorm - peakPos) / (rpmNorm < peakPos ? widthLow : widthHigh);
    veCurve = Math.max(0.48, 1 - 0.44 * dist * dist);
    baseNmPerLiter = effectiveFuelSys === "carburetor" ? 86 : 96;
  }

  // Multi-cylinder breathing smoothness slight bonus (I6/V6/V8)
  const layoutBonus = config.cylinderCount >= 6 ? 1.03 : 1.0;

  // Forced induction multiplier from positive boost pressure (with intercooled charge density)
  const boostMultiplier =
    aspiration === "turbo"
      ? 1 + Math.max(0, boostBar) * (fuelType === "diesel" ? 0.82 : 0.64)
      : 1.0;

  // Smooth idle taper below idleRpm
  const idleFactor = rpm < idleRpm ? Math.max(0.25, rpm / idleRpm) : 1.0;

  const torqueNm =
    dispLiters * baseNmPerLiter * veCurve * boostMultiplier * layoutBonus * idleFactor;

  // Exact mechanical identity: HP = (Torque_Nm * RPM) / 7121
  const powerHp = (torqueNm * rpm) / 7121;

  return {
    torqueNm: Math.round(torqueNm),
    powerHp: Math.round(powerHp),
    boostBar,
  };
}

/**
 * Generates the full Dyno chart curve (Torque Nm & Power HP across RPM range)
 * for the selected engine configuration.
 */
export function buildDynoCurve(
  config: EngineConfiguration,
  fuelType: FuelType,
  aspiration: AspirationType,
  fuelSystem: FuelSystemType
): DynoCurveSummary {
  const minRpm = fuelType === "diesel" ? 750 : 850;
  const maxRpm = fuelType === "diesel" ? 5000 : 8000;
  const steps = 38;
  const points: DynoCurvePoint[] = [];

  let peakTorqueNm = 0;
  let peakTorqueRpm = minRpm;
  let peakPowerHp = 0;
  let peakPowerRpm = minRpm;

  for (let i = 0; i <= steps; i++) {
    const r = Math.round(minRpm + ((maxRpm - minRpm) * i) / steps);
    const out = evaluateEngineOutputAtRpm(config, fuelType, aspiration, fuelSystem, r);
    points.push({
      rpm: r,
      torqueNm: out.torqueNm,
      powerHp: out.powerHp,
      boostBar: out.boostBar,
    });

    if (out.torqueNm > peakTorqueNm) {
      peakTorqueNm = out.torqueNm;
      peakTorqueRpm = r;
    }
    if (out.powerHp > peakPowerHp) {
      peakPowerHp = out.powerHp;
      peakPowerRpm = r;
    }
  }

  return {
    points,
    minRpm,
    maxRpm,
    peakTorqueNm,
    peakTorqueRpm,
    peakPowerHp,
    peakPowerRpm,
  };
}

/**
 * Computes instantaneous telemetry (HP, Nm, estimated in-cylinder combustion temp °C,
 * thermal efficiency %, and fuel consumption profile).
 */
export function computeLivePerformanceMetrics(
  config: EngineConfiguration,
  fuelType: FuelType,
  aspiration: AspirationType,
  fuelSystem: FuelSystemType,
  rpm: number,
  liveBoostBar: number
): LivePerformanceMetrics {
  const maxRpm = fuelType === "diesel" ? 5000 : 8000;
  const effectiveFuelSys: FuelSystemType = fuelType === "diesel" ? "efi" : fuelSystem;
  const out = evaluateEngineOutputAtRpm(
    config,
    fuelType,
    aspiration,
    effectiveFuelSys,
    rpm,
    liveBoostBar
  );

  const rpmNorm = rpm <= 0 ? 0 : Math.min(1, rpm / maxRpm);
  const boostPos = Math.max(0, liveBoostBar);

  // Estimated cycle-averaged in-cylinder peak gas temperature (°C)
  let cylinderTempC: number;
  if (rpm <= 0) {
    cylinderTempC = 68; // Warm resting engine block temperature
  } else if (fuelType === "diesel") {
    // Lean diesel average chamber temp: ~310°C idle -> ~740°C full boost load
    cylinderTempC = Math.round(310 + rpmNorm * 310 + boostPos * 75);
  } else {
    // Stoichiometric gasoline Otto chamber temp: ~390°C idle -> ~930°C high RPM + boost
    const carbOffset = effectiveFuelSys === "carburetor" ? -25 : 0;
    cylinderTempC = Math.round(390 + rpmNorm * 410 + boostPos * 85 + carbOffset);
  }

  // Thermal Efficiency (%) & Profile Label
  let baseEff: number;
  let efficiencyProfileLabel: string;
  if (fuelType === "diesel") {
    baseEff = aspiration === "turbo" ? 44 : 38;
    efficiencyProfileLabel =
      aspiration === "turbo" ? "Yüksek Verimli Dizel" : "Ekonomik Sıkıştırma";
  } else if (effectiveFuelSys === "carburetor") {
    baseEff = aspiration === "turbo" ? 28 : 26;
    efficiencyProfileLabel = "Klasik Zengin Karışım";
  } else {
    baseEff = aspiration === "turbo" ? 36 : 33;
    efficiencyProfileLabel =
      aspiration === "turbo" ? "Yüksek Özgül Güç (EFI)" : "Dengeli Stokiyometrik";
  }

  // Efficiency peaks in mid-RPM cruise band and dips slightly at idle / redline
  const effBand =
    rpm <= 0 ? 0 : 1 - Math.abs(rpmNorm - 0.45) * 0.28;
  const thermalEfficiencyPct = Math.round(baseEff * effBand);

  // Fuel flow in L/hour from power output & BSFC (Brake Specific Fuel Consumption)
  const dispLiters = config.displacementCc / 1000;
  const bsfcLPerHpHr =
    fuelType === "diesel"
      ? 0.24
      : effectiveFuelSys === "carburetor"
        ? 0.39
        : 0.31;
  const idleFlowLph = dispLiters * (fuelType === "diesel" ? 0.32 : 0.45);
  const fuelFlowLph =
    rpm <= 0
      ? 0
      : Number((idleFlowLph + out.powerHp * bsfcLPerHpHr * (0.38 + 0.62 * rpmNorm)).toFixed(1));

  // Indicative mixed-drive consumption estimate (L/100km)
  const estimatedLPer100Km =
    rpm <= 0
      ? 0
      : Number(
          Math.max(
            3.8,
            Math.min(
              32,
              (dispLiters * (fuelType === "diesel" ? 2.6 : effectiveFuelSys === "carburetor" ? 4.8 : 3.5)) *
                (0.7 + rpmNorm * 0.95 + boostPos * 0.25)
            )
          ).toFixed(1)
        );

  return {
    powerHp: out.powerHp,
    torqueNm: out.torqueNm,
    cylinderTempC,
    thermalEfficiencyPct,
    fuelFlowLph,
    estimatedLPer100Km,
    efficiencyProfileLabel,
  };
}
