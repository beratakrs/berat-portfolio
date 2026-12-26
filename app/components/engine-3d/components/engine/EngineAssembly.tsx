"use client";

import React, { useCallback, useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import {
  AspirationType,
  BlockViewMode,
  CylinderKinematicState,
  DrivetrainTelemetryState,
  EngineConfiguration,
  FuelSystemType,
  FuelType,
  GearPosition,
  InspectablePartId,
  SlowMotionFactor,
  TurboTelemetryState,
} from "app/components/engine-3d/types/engine";
import { FUEL_PROFILES, solveCylinderKinematics } from "app/components/engine-3d/engine/kinematics";
import { EngineAudioSynthesizer } from "app/components/engine-3d/engine/engineAudio";
import {
  computeZoneThermalNorm,
  GEAR_SPECS,
  sampleThermalColor,
  stepDrivetrainPhysics,
  stepTurboLagPhysics,
  ThermalZoneId,
} from "app/components/engine-3d/engine/thermalAndDrivetrain";
import { Crankshaft } from "./Crankshaft";
import {
  CylinderKinematicHandles,
  CylinderMovingParts,
} from "./CylinderMovingParts";
import {
  CombustionChamberFX,
  CombustionFXHandles,
} from "./CombustionChamberFX";
import { BankValvetrain, BankValvetrainHandles } from "./Valvetrain";
import { EngineBlock } from "./EngineBlock";
import { IntakeSystem, IntakeSystemHandles } from "./IntakeSystem";
import {
  ExhaustAndTurboSystem,
  ExhaustTurboHandles,
} from "./ExhaustAndTurboSystem";
import { InteractivePart, PartInspectionProvider } from "./InteractivePart";

export interface DriveControlInputs {
  mode: "manual_rpm" | "throttle_drive";
  manualRpm: number;
  throttlePct: number; // 0..100
  gear: GearPosition;
  isStopped: boolean;
  shiftSyncPending: boolean;
}

export interface TelemetrySnapshot {
  crankAngleDeg720: number;
  cylinders: CylinderKinematicState[];
  turbo: TurboTelemetryState;
  drivetrain: DrivetrainTelemetryState;
}

interface SavedPbrSnapshot {
  color: THREE.Color;
  emissive: THREE.Color;
  emissiveIntensity: number;
  metalness: number;
  roughness: number;
}

interface EngineAssemblyProps {
  config: EngineConfiguration;
  fuelType: FuelType;
  aspiration: AspirationType;
  fuelSystem: FuelSystemType;
  driveControlRef: React.MutableRefObject<DriveControlInputs>;
  slowMotion: SlowMotionFactor;
  viewMode: BlockViewMode;
  explodedView: boolean;
  thermalView: boolean;
  soundEnabled: boolean;
  activePartId: InspectablePartId | null;
  onHoverPart: (partId: InspectablePartId | null) => void;
  onClickPart: (partId: InspectablePartId) => void;
  onTelemetryTick?: (snapshot: TelemetrySnapshot) => void;
}

const ALL_THERMAL_ZONES: ThermalZoneId[] = [
  "cold_intake",
  "cold_intercooler",
  "cold_compressor",
  "warm_crank",
  "warm_lower_block",
  "warm_valvetrain",
  "hot_upper_head",
  "hot_piston",
  "hot_exhaust",
  "hot_turbine",
];

function findAncestorThermalTag(obj: THREE.Object3D | null): ThermalZoneId | null {
  let cur: THREE.Object3D | null = obj;
  while (cur) {
    if (cur.userData?.thermalZone) {
      return cur.userData.thermalZone as ThermalZoneId;
    }
    if (cur.name === "intercooler-and-charge-piping") {
      return "cold_intercooler";
    }
    if (cur.name === "gasoline-spark-plug" || cur.name === "diesel-injector-and-glowplug") {
      return "hot_upper_head";
    }
    cur = cur.parent;
  }
  return null;
}

function TimingChainVisual({ config }: { config: EngineConfiguration }) {
  const { banks, dimensions, mainBearings } = config;
  const firstMainZ = mainBearings[0]?.zPos ?? -2;
  const chainZ = firstMainZ - 0.22;

  const chainGeo = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    pts.push(new THREE.Vector3(-0.27, -0.1, chainZ));
    pts.push(new THREE.Vector3(0, -0.29, chainZ));
    pts.push(new THREE.Vector3(0.27, -0.1, chainZ));

    const sortedBanks = [...banks].sort((a, b) => a.angleDeg - b.angleDeg);
    sortedBanks.forEach((b) => {
      const ca = Math.cos(b.angleRad);
      const sa = Math.sin(b.angleRad);
      const cy = dimensions.camshaftHeight;
      const cx = dimensions.camshaftLateralOffset;

      const rightCamX = cx * ca + cy * sa;
      const rightCamY = -cx * sa + cy * ca;
      const leftCamX = -cx * ca + cy * sa;
      const leftCamY = cx * sa + cy * ca;

      pts.push(new THREE.Vector3(rightCamX + 0.22 * ca, rightCamY + 0.24, chainZ));
      pts.push(new THREE.Vector3(leftCamX - 0.22 * ca, leftCamY + 0.24, chainZ));
    });

    const curve = new THREE.CatmullRomCurve3(pts, true, "catmullrom", 0.22);
    return new THREE.TubeGeometry(curve, 84, 0.024, 8, true);
  }, [banks, dimensions, chainZ]);

  return (
    <mesh geometry={chainGeo}>
      <meshStandardMaterial color="#46596e" metalness={0.85} roughness={0.35} />
    </mesh>
  );
}

export function EngineAssembly({
  config,
  fuelType,
  aspiration,
  fuelSystem,
  driveControlRef,
  slowMotion,
  viewMode,
  explodedView,
  thermalView,
  soundEnabled,
  activePartId,
  onHoverPart,
  onClickPart,
  onTelemetryTick,
}: EngineAssemblyProps) {
  const crankRef = useRef<THREE.Group>(null);
  const cylHandlesRef = useRef<Map<number, CylinderKinematicHandles>>(new Map());
  const fxHandlesRef = useRef<Map<number, CombustionFXHandles>>(new Map());
  const bankValvetrainRef = useRef<Map<string, BankValvetrainHandles>>(new Map());
  const intakeHandlesRef = useRef<IntakeSystemHandles | null>(null);
  const exhaustTurboHandlesRef = useRef<ExhaustTurboHandles | null>(null);

  // Sub-assembly group refs (used for both Exploded View smooth lerp & Thermal Zone indexing)
  const explodeProgressRef = useRef<number>(0);
  const crankExplodeRef = useRef<THREE.Group>(null);
  const pistonsGroupRef = useRef<THREE.Group>(null);
  const blockExplodeRef = useRef<THREE.Group>(null);
  const valvetrainExplodeRef = useRef<THREE.Group>(null);
  const timingExplodeRef = useRef<THREE.Group>(null);
  const intakeExplodeRef = useRef<THREE.Group>(null);
  const exhaustExplodeRef = useRef<THREE.Group>(null);

  // Live continuous physics state refs (60-120 FPS zero-React-overhead)
  const crankAngleRadRef = useRef<number>(0);
  const liveRpmRef = useRef<number>(driveControlRef.current.manualRpm);
  const liveSpeedKmhRef = useRef<number>(0);
  const spoolNormRef = useRef<number>(0);
  const turboShaftAngleRef = useRef<number>(0);
  const prevThrottleNormRef = useRef<number>(driveControlRef.current.throttlePct / 100);
  const prevBoostBarRef = useRef<number>(0);

  // Thermal View material buckets & smooth thermal inertia state
  const savedPbrMapRef = useRef<WeakMap<THREE.MeshStandardMaterial, SavedPbrSnapshot>>(
    new WeakMap()
  );
  const thermalBucketsRef = useRef<Map<ThermalZoneId, THREE.MeshStandardMaterial[]>>(
    new Map()
  );
  const thermalBlendRef = useRef<number>(0);
  const thermalWasActiveRef = useRef<boolean>(false);
  const engineThermalLoadRef = useRef<number>(0.28);
  const scratchColorRef = useRef<THREE.Color>(new THREE.Color());

  const lastTelemetryTimeRef = useRef<number>(0);

  // Web Audio API Synthesizer lifecycle
  const audioSynthRef = useRef<EngineAudioSynthesizer | null>(null);

  useEffect(() => {
    if (soundEnabled) {
      if (!audioSynthRef.current) {
        audioSynthRef.current = new EngineAudioSynthesizer();
      }
      audioSynthRef.current.start();
    } else {
      audioSynthRef.current?.stop();
    }
  }, [soundEnabled]);

  useEffect(() => {
    return () => {
      audioSynthRef.current?.dispose();
      audioSynthRef.current = null;
    };
  }, []);

  useEffect(() => {
    cylHandlesRef.current.clear();
    fxHandlesRef.current.clear();
    bankValvetrainRef.current.clear();
  }, [config.id]);

  // Index materials into 10 physical Thermal Zones whenever engine hardware geometry changes
  useEffect(() => {
    const buckets = new Map<ThermalZoneId, THREE.MeshStandardMaterial[]>();
    ALL_THERMAL_ZONES.forEach((z) => buckets.set(z, []));
    const seen = new Set<THREE.MeshStandardMaterial>();

    const registerGroup = (
      root: THREE.Object3D | null,
      fallbackZone: (mesh: THREE.Mesh) => ThermalZoneId
    ) => {
      if (!root) return;
      root.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const mesh = obj as THREE.Mesh;
        if (mesh.userData?.skipPartHighlight) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const explicitZone = findAncestorThermalTag(mesh);
        const zone = explicitZone ?? fallbackZone(mesh);

        mats.forEach((m) => {
          const std = m as THREE.MeshStandardMaterial;
          if (!std || !std.isMeshStandardMaterial || seen.has(std)) return;
          seen.add(std);

          if (!savedPbrMapRef.current.has(std)) {
            savedPbrMapRef.current.set(std, {
              color: std.color.clone(),
              emissive: std.emissive.clone(),
              emissiveIntensity: std.emissiveIntensity ?? 1,
              metalness: std.metalness ?? 0.5,
              roughness: std.roughness ?? 0.5,
            });
          }
          buckets.get(zone)?.push(std);
        });
      });
    };

    registerGroup(intakeExplodeRef.current, () => "cold_intake");
    registerGroup(crankExplodeRef.current, () => "warm_crank");
    registerGroup(timingExplodeRef.current, () => "warm_crank");
    registerGroup(pistonsGroupRef.current, () => "hot_piston");
    registerGroup(valvetrainExplodeRef.current, () => "warm_valvetrain");
    registerGroup(exhaustExplodeRef.current, () => "hot_exhaust");
    registerGroup(blockExplodeRef.current, (mesh) => {
      const worldLikeY = mesh.position.y + (mesh.parent?.position.y ?? 0);
      return worldLikeY < 0.2 ? "warm_lower_block" : "hot_upper_head";
    });

    thermalBucketsRef.current = buckets;
  }, [config.id, fuelType, aspiration, fuelSystem, viewMode]);

  const registerCylinderHandles = useCallback(
    (cylIndex: number, handles: CylinderKinematicHandles) => {
      cylHandlesRef.current.set(cylIndex, handles);
    },
    []
  );

  const registerFXHandles = useCallback(
    (cylIndex: number, handles: CombustionFXHandles) => {
      fxHandlesRef.current.set(cylIndex, handles);
    },
    []
  );

  const registerBankValvetrain = useCallback(
    (bankId: string, handles: BankValvetrainHandles) => {
      bankValvetrainRef.current.set(bankId, handles);
    },
    []
  );

  const registerIntakeHandles = useCallback((handles: IntakeSystemHandles) => {
    intakeHandlesRef.current = handles;
  }, []);

  const registerExhaustTurboHandles = useCallback((handles: ExhaustTurboHandles) => {
    exhaustTurboHandlesRef.current = handles;
  }, []);

  const isSharedPin = config.id === "V8";

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const fuelProfile = FUEL_PROFILES[fuelType];
    const maxRpm = fuelProfile.maxRpm;
    const idleRpm = fuelProfile.idleRpm;
    const ctrl = driveControlRef.current;

    // 0. Gear Shift RPM Matching & Manual vs Throttle Drivetrain Physics
    if (ctrl.shiftSyncPending) {
      ctrl.shiftSyncPending = false;
      if (ctrl.gear !== "N" && liveSpeedKmhRef.current > 4) {
        const spec = GEAR_SPECS[String(ctrl.gear)];
        const matchedRpm = (liveSpeedKmhRef.current / spec.kmhPer1000Rpm) * 1000;
        if (matchedRpm < liveRpmRef.current - 450 && aspiration === "turbo" && prevBoostBarRef.current > 0.3) {
          audioSynthRef.current?.triggerBlowOff(Math.min(1, prevBoostBarRef.current / 1.4));
          spoolNormRef.current *= 0.76;
        }
        liveRpmRef.current = Math.max(idleRpm, Math.min(maxRpm, matchedRpm));
      }
    }

    let effectiveThrottleNorm: number;
    if (ctrl.mode === "manual_rpm") {
      const targetManual = Math.max(0, Math.min(maxRpm, ctrl.manualRpm));
      liveRpmRef.current += (targetManual - liveRpmRef.current) * Math.min(1, dt * 14);
      if (Math.abs(targetManual - liveRpmRef.current) < 4) {
        liveRpmRef.current = targetManual;
      }
      const spec = GEAR_SPECS[String(ctrl.gear)];
      liveSpeedKmhRef.current =
        ctrl.gear === "N" || liveRpmRef.current <= 0
          ? 0
          : (liveRpmRef.current / 1000) * spec.kmhPer1000Rpm;
      effectiveThrottleNorm =
        liveRpmRef.current <= 0
          ? 0
          : Math.min(
              1,
              Math.max(0.08, (liveRpmRef.current - idleRpm * 0.7) / (maxRpm - idleRpm * 0.7))
            );
    } else {
      effectiveThrottleNorm = Math.max(0, Math.min(1, ctrl.throttlePct / 100));
      const stepped = stepDrivetrainPhysics({
        currentRpm: liveRpmRef.current,
        currentSpeedKmh: liveSpeedKmhRef.current,
        throttleNorm: effectiveThrottleNorm,
        gear: ctrl.gear,
        idleRpm,
        maxRpm,
        displacementCc: config.displacementCc,
        boostBar: prevBoostBarRef.current,
        isStopped: ctrl.isStopped,
        dt,
      });
      liveRpmRef.current = stepped.nextRpm;
      liveSpeedKmhRef.current = stepped.nextSpeedKmh;
    }

    const rpm = Math.round(liveRpmRef.current);

    // Detect Sudden Throttle Lift-Off under Positive Turbo Boost -> Blow-Off Valve ("Çuf")!
    const throttleDrop = prevThrottleNormRef.current - effectiveThrottleNorm;
    if (
      aspiration === "turbo" &&
      prevBoostBarRef.current >= 0.25 &&
      (throttleDrop >= 0.24 ||
        (prevThrottleNormRef.current >= 0.25 && effectiveThrottleNorm <= 0.1))
    ) {
      const bovStrength = Math.min(1, prevBoostBarRef.current / 1.35);
      audioSynthRef.current?.triggerBlowOff(bovStrength);
      // Dump excess compressor plenum charge pressure
      spoolNormRef.current *= 0.72;
    }
    prevThrottleNormRef.current = effectiveThrottleNorm;

    // 1. Advance Crankshaft & Camshafts
    const omega = ((rpm * 2 * Math.PI) / 60) * slowMotion;
    crankAngleRadRef.current =
      (crankAngleRadRef.current + omega * dt) % (Math.PI * 4);
    const theta = crankAngleRadRef.current;

    if (crankRef.current) {
      crankRef.current.rotation.z = -theta;
    }

    bankValvetrainRef.current.forEach((vt) => {
      if (vt.intakeCam) vt.intakeCam.rotation.z = -theta * 0.5;
      if (vt.exhaustCam) vt.exhaustCam.rotation.z = -theta * 0.5;
    });

    // 2. Realistic Turbo Lag Physics, Rotor Spin & Exhaust Thermal Glow
    const turboStepped = stepTurboLagPhysics({
      currentSpoolNorm: spoolNormRef.current,
      rpm,
      maxRpm,
      throttleNorm: effectiveThrottleNorm,
      aspiration,
      fuelType,
      dt,
    });
    spoolNormRef.current = turboStepped.nextSpoolNorm;
    const turboTelemetry = turboStepped.telemetry;
    prevBoostBarRef.current = turboTelemetry.boostBar;

    if (aspiration === "turbo" && turboTelemetry.turboRpm > 0) {
      const turboVisualOmega = (turboTelemetry.turboRpm / 1400) * slowMotion;
      turboShaftAngleRef.current =
        (turboShaftAngleRef.current + turboVisualOmega * dt) % (Math.PI * 200);
    }

    exhaustTurboHandlesRef.current?.update(
      turboShaftAngleRef.current,
      turboTelemetry.turbineHeatNorm
    );

    // 3. Solve Per-Cylinder Slider-Crank Kinematics, Valve Lift & Combustion FX
    const states: CylinderKinematicState[] = [];
    const { cylinders, dimensions } = config;
    const maxLift = dimensions.maxValveLift;
    const effectiveCrownHeight =
      dimensions.pistonCrownHeight + fuelProfile.crownHeightOffset;
    const showInCylinderFX = viewMode !== "solid";
    const boostDensityBonus =
      aspiration === "turbo" && turboTelemetry.boostBar > 0
        ? turboTelemetry.boostBar * 0.08
        : 0;

    for (let i = 0; i < cylinders.length; i++) {
      const cyl = cylinders[i];
      const kin = solveCylinderKinematics(cyl, dimensions, theta, fuelType);
      if (
        boostDensityBonus > 0 &&
        (kin.strokePhase === "intake" || kin.strokePhase === "compression")
      ) {
        kin.gasOpacity = Math.min(0.85, kin.gasOpacity + boostDensityBonus);
      }
      states.push(kin);

      const handles = cylHandlesRef.current.get(cyl.index);
      if (handles) {
        if (handles.conRod) {
          handles.conRod.position.set(kin.pinX, kin.pinY, kin.pinZ);
          handles.conRod.rotation.z = kin.rodWorldAngleZ;
        }
        if (handles.piston) {
          handles.piston.position.set(kin.wristX, kin.wristY, kin.wristZ);
        }
      }

      const fx = fxHandlesRef.current.get(cyl.index);
      if (fx) {
        const pistonCrownTopY = kin.pistonDisplacement + effectiveCrownHeight;
        fx.update(kin, pistonCrownTopY, showInCylinderFX);
      }

      const bankVt = bankValvetrainRef.current.get(cyl.bank);
      if (bankVt) {
        const intDisplacement = kin.intakeValveLift * maxLift;
        const exhDisplacement = kin.exhaustValveLift * maxLift;
        const intSpringScale = Math.max(0.55, 1 - intDisplacement / 0.34);
        const exhSpringScale = Math.max(0.55, 1 - exhDisplacement / 0.34);

        const intValves = bankVt.intakeValves.get(cyl.index);
        const intSprings = bankVt.intakeSprings.get(cyl.index);
        if (intValves) {
          for (let v = 0; v < intValves.length; v++) {
            const vg = intValves[v];
            if (vg) vg.position.y = -intDisplacement;
          }
        }
        if (intSprings) {
          for (let v = 0; v < intSprings.length; v++) {
            const sm = intSprings[v];
            if (sm) sm.scale.y = intSpringScale;
          }
        }

        const exhValves = bankVt.exhaustValves.get(cyl.index);
        const exhSprings = bankVt.exhaustSprings.get(cyl.index);
        if (exhValves) {
          for (let v = 0; v < exhValves.length; v++) {
            const vg = exhValves[v];
            if (vg) vg.position.y = -exhDisplacement;
          }
        }
        if (exhSprings) {
          for (let v = 0; v < exhSprings.length; v++) {
            const sm = exhSprings[v];
            if (sm) sm.scale.y = exhSpringScale;
          }
        }
      }
    }

    // 4. Update Intake System
    intakeHandlesRef.current?.update(states, rpm, maxRpm);

    // 5. Smooth-Lerp Exploded View Sub-Assembly Separation
    const explodeTarget = explodedView ? 1 : 0;
    const explodeAlpha = 1 - Math.exp(-5.8 * dt);
    explodeProgressRef.current +=
      (explodeTarget - explodeProgressRef.current) * explodeAlpha;
    if (Math.abs(explodeTarget - explodeProgressRef.current) < 0.0008) {
      explodeProgressRef.current = explodeTarget;
    }
    const e = explodeProgressRef.current;

    if (crankExplodeRef.current) crankExplodeRef.current.position.y = -1.05 * e;
    if (blockExplodeRef.current) blockExplodeRef.current.position.y = 0.72 * e;
    if (valvetrainExplodeRef.current) valvetrainExplodeRef.current.position.y = 1.55 * e;
    if (timingExplodeRef.current) timingExplodeRef.current.position.z = -0.62 * e;
    if (intakeExplodeRef.current) {
      if (config.vAngleDeg > 0) {
        intakeExplodeRef.current.position.set(0, 1.72 * e, 0);
      } else {
        intakeExplodeRef.current.position.set(-1.18 * e, 0.35 * e, 0);
      }
    }
    if (exhaustExplodeRef.current) {
      exhaustExplodeRef.current.position.set(
        1.15 * e,
        0,
        aspiration === "turbo" ? -0.35 * e : 0
      );
    }

    // 6. Thermal Inertia & FLIR Infrared Heat-Map Smooth Material Blending (0 GC, <0.05ms)
    const rpmNorm = rpm <= 0 ? 0 : Math.min(1, rpm / maxRpm);
    const boostHeat = Math.max(0, turboTelemetry.boostBar) * 0.16;
    const targetThermalLoad =
      rpm <= 0
        ? 0.06
        : Math.min(
            1,
            0.16 +
              rpmNorm * 0.46 +
              effectiveThrottleNorm * (0.12 + 0.32 * rpmNorm) +
              boostHeat
          );
    const heatRate =
      targetThermalLoad > engineThermalLoadRef.current ? 0.95 : 0.42;
    engineThermalLoadRef.current +=
      (targetThermalLoad - engineThermalLoadRef.current) * Math.min(1, dt * heatRate);

    const thermalTarget = thermalView ? 1 : 0;
    thermalBlendRef.current +=
      (thermalTarget - thermalBlendRef.current) * (1 - Math.exp(-6.5 * dt));
    if (Math.abs(thermalTarget - thermalBlendRef.current) < 0.001) {
      thermalBlendRef.current = thermalTarget;
    }

    const tBlend = thermalBlendRef.current;
    if (tBlend > 0.001) {
      thermalWasActiveRef.current = true;
      const tLoad = engineThermalLoadRef.current;
      const isRunning = rpm > 0;
      const col = scratchColorRef.current;

      thermalBucketsRef.current.forEach((mats, zone) => {
        if (mats.length === 0) return;
        const zoneTemp = computeZoneThermalNorm(
          zone,
          tLoad,
          turboTelemetry.turbineHeatNorm,
          isRunning
        );
        sampleThermalColor(zoneTemp, col);
        const targetEmissiveInt = 0.34 + zoneTemp * 0.98;

        for (let mIdx = 0; mIdx < mats.length; mIdx++) {
          const mat = mats[mIdx];
          const orig = savedPbrMapRef.current.get(mat);
          if (!orig) continue;
          mat.userData.isThermalActive = true;
          mat.color.copy(orig.color).lerp(col, tBlend);
          mat.emissive.copy(orig.emissive).lerp(col, tBlend);
          mat.emissiveIntensity =
            orig.emissiveIntensity + (targetEmissiveInt - orig.emissiveIntensity) * tBlend;
          mat.metalness = orig.metalness + (0.16 - orig.metalness) * tBlend;
          mat.roughness = orig.roughness + (0.46 - orig.roughness) * tBlend;
        }
      });
    } else if (thermalWasActiveRef.current) {
      // Clean one-shot restoration back to crisp metallic PBR when Thermal Mode finishes fading out
      thermalWasActiveRef.current = false;
      thermalBucketsRef.current.forEach((mats) => {
        for (let mIdx = 0; mIdx < mats.length; mIdx++) {
          const mat = mats[mIdx];
          const orig = savedPbrMapRef.current.get(mat);
          if (!orig) continue;
          mat.userData.isThermalActive = false;
          mat.color.copy(orig.color);
          mat.emissive.copy(orig.emissive);
          mat.emissiveIntensity = orig.emissiveIntensity;
          mat.metalness = orig.metalness;
          mat.roughness = orig.roughness;
        }
      });
    }

    // 7. Real-Time Multi-Layered Web Audio API Engine Sound Update
    if (soundEnabled && audioSynthRef.current) {
      audioSynthRef.current.update({
        rpm,
        cylinderCount: config.cylinderCount,
        layoutId: config.id,
        fuelType,
        aspiration,
        slowMotion,
        spoolNorm: turboTelemetry.spoolNorm,
        throttleNorm: effectiveThrottleNorm,
        boostBar: turboTelemetry.boostBar,
      });
    }

    // 8. Throttled Live UI Telemetry (~22 Hz)
    if (onTelemetryTick) {
      const now = state.clock.elapsedTime;
      if (now - lastTelemetryTimeRef.current >= 0.045) {
        lastTelemetryTimeRef.current = now;
        const crankAngleDeg720 = (((theta * 180) / Math.PI) % 720 + 720) % 720;
        const hotZoneNorm = computeZoneThermalNorm(
          aspiration === "turbo" ? "hot_turbine" : "hot_exhaust",
          engineThermalLoadRef.current,
          turboTelemetry.turbineHeatNorm,
          rpm > 0
        );
        const peakSurfaceTempC = Math.round(60 + hotZoneNorm * 890);

        onTelemetryTick({
          crankAngleDeg720,
          cylinders: states,
          turbo: turboTelemetry,
          drivetrain: {
            rpm,
            throttlePct: Math.round(effectiveThrottleNorm * 100),
            gear: ctrl.gear,
            speedKmh: Math.round(liveSpeedKmhRef.current),
            thermalLoadNorm: engineThermalLoadRef.current,
            peakSurfaceTempC,
          },
        });
      }
    }
  });

  return (
    <PartInspectionProvider
      activePartId={activePartId}
      onHoverPart={onHoverPart}
      onClickPart={onClickPart}
    >
      <group position={[0, -1.15, 0]} name={`engine-root-${config.id}`}>
        {/* 1. Crankshaft Assembly */}
        <group ref={crankExplodeRef}>
          <InteractivePart partId="crankshaft">
            <Crankshaft ref={crankRef} config={config} />
          </InteractivePart>
        </group>

        {/* 2. Pistons & Connecting Rods */}
        <group ref={pistonsGroupRef}>
          <InteractivePart partId="piston_rod">
            {config.cylinders.map((cyl) => (
              <CylinderMovingParts
                key={`${config.id}-moving-${cyl.cylinderNumber}`}
                cyl={cyl}
                dims={config.dimensions}
                fuelType={fuelType}
                isSharedPin={isSharedPin}
                registerHandles={registerCylinderHandles}
              />
            ))}
          </InteractivePart>
        </group>

        {config.cylinders.map((cyl) => (
          <CombustionChamberFX
            key={`${config.id}-fx-${cyl.cylinderNumber}`}
            cyl={cyl}
            dims={config.dimensions}
            fuelType={fuelType}
            registerFXHandles={registerFXHandles}
          />
        ))}

        {/* 3. DOHC Valvetrain & Spark Plugs / Diesel Injectors */}
        <group ref={valvetrainExplodeRef}>
          {config.banks.map((bank) => (
            <BankValvetrain
              key={`${config.id}-vt-${bank.id}`}
              config={config}
              bank={bank}
              fuelType={fuelType}
              registerHandles={registerBankValvetrain}
            />
          ))}
        </group>

        <group ref={timingExplodeRef}>
          <TimingChainVisual config={config} />
        </group>

        {/* 4. Intake & Fuel Delivery Hardware */}
        <group ref={intakeExplodeRef}>
          <IntakeSystem
            config={config}
            fuelType={fuelType}
            fuelSystem={fuelSystem}
            aspiration={aspiration}
            registerHandles={registerIntakeHandles}
          />
        </group>

        {/* 5. Exhaust & Aspiration Hardware */}
        <group ref={exhaustExplodeRef}>
          <ExhaustAndTurboSystem
            config={config}
            aspiration={aspiration}
            fuelType={fuelType}
            fuelSystem={fuelSystem}
            registerHandles={registerExhaustTurboHandles}
          />
        </group>

        {/* 6. Cutaway / Solid / Hidden Engine Block */}
        <group ref={blockExplodeRef}>
          <InteractivePart partId="engine_block">
            <EngineBlock config={config} viewMode={viewMode} />
          </InteractivePart>
        </group>
      </group>
    </PartInspectionProvider>
  );
}
