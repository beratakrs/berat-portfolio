"use client";

import React, { useCallback, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  AspirationType,
  BlockViewMode,
  EngineLayoutId,
  FuelSystemType,
  FuelType,
  GearPosition,
  InspectablePartId,
  SlowMotionFactor,
} from "app/components/engine-3d/types/engine";
import { ENGINE_CONFIGS } from "app/components/engine-3d/engine/configs";
import { FUEL_PROFILES } from "app/components/engine-3d/engine/kinematics";
import type {
  DriveControlInputs,
  TelemetrySnapshot,
} from "app/components/engine-3d/components/engine/EngineAssembly";
import type { CameraPreset } from "app/components/engine-3d/components/engine/EngineScene";
import { ControlPanel } from "app/components/engine-3d/components/ui/ControlPanel";

const EngineScene = dynamic(
  () => import("app/components/engine-3d/components/engine/EngineScene").then((mod) => mod.EngineScene),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-screen w-screen items-center justify-center bg-[#1B263B] text-[#E0E1DD]">
        <div className="rounded-2xl border border-[#415A77] bg-[#24344D]/80 px-6 py-4 text-center shadow-2xl backdrop-blur-md">
          <div className="mx-auto mb-2 h-7 w-7 animate-spin rounded-full border-2 border-[#E9C46A] border-t-transparent" />
          <p className="text-sm font-semibold tracking-wide text-[#E0E1DD]">
            3D Motor Sahnesi Hazırlanıyor...
          </p>
        </div>
      </div>
    ),
  }
);

export function SimulatorWorkspace() {
  const [layoutId, setLayoutId] = useState<EngineLayoutId>("I4");
  const [fuelType, setFuelType] = useState<FuelType>("gasoline");
  const [aspiration, setAspiration] = useState<AspirationType>("turbo");
  const [fuelSystem, setFuelSystem] = useState<FuelSystemType>("efi");

  const [rpm, setRpm] = useState<number>(2400);
  const [lastNonZeroRpm, setLastNonZeroRpm] = useState<number>(2400);
  const [throttlePct, setThrottlePct] = useState<number>(25);
  const [gear, setGear] = useState<GearPosition>(2);

  const [slowMotion, setSlowMotion] = useState<SlowMotionFactor>(0.2);
  const [viewMode, setViewMode] = useState<BlockViewMode>("cutaway");
  const [explodedView, setExplodedView] = useState<boolean>(false);
  const [thermalView, setThermalView] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);

  const [cameraPreset, setCameraPreset] = useState<CameraPreset>("overview");
  const [cameraPresetTrigger, setCameraPresetTrigger] = useState<number>(0);

  const [hoveredPartId, setHoveredPartId] = useState<InspectablePartId | null>(null);
  const [pinnedPartId, setPinnedPartId] = useState<InspectablePartId | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot | null>(null);

  // Authoritative zero-re-render control ref read at 60-120Hz inside Three.js useFrame
  const driveControlRef = useRef<DriveControlInputs>({
    mode: "manual_rpm",
    manualRpm: 2400,
    throttlePct: 25,
    gear: 2,
    isStopped: false,
    shiftSyncPending: false,
  });

  const handleSelectFuelType = useCallback((nextFuel: FuelType) => {
    const profile = FUEL_PROFILES[nextFuel];
    const maxAllowed = profile.maxRpm;
    setFuelType(nextFuel);
    setRpm((prev) => {
      const clamped = Math.min(prev, maxAllowed);
      driveControlRef.current.manualRpm = clamped;
      return clamped;
    });
    setLastNonZeroRpm((prev) => Math.min(prev, maxAllowed));
    if (nextFuel === "diesel") {
      setFuelSystem("efi");
    }
  }, []);

  const handleSelectAspiration = useCallback((nextAsp: AspirationType) => {
    setAspiration(nextAsp);
    if (nextAsp === "na") {
      setCameraPreset((cur) => (cur === "turbo" ? "overview" : cur));
      setCameraPresetTrigger((c) => c + 1);
    }
  }, []);

  // Manual RPM Slider handler -> puts engine in manual_rpm cruise & syncs matching throttle %
  const handleRpmChange = useCallback(
    (nextRpm: number) => {
      const profile = FUEL_PROFILES[fuelType];
      const clamped = Math.max(0, Math.min(profile.maxRpm, nextRpm));
      setRpm(clamped);
      if (clamped > 0) {
        setLastNonZeroRpm(clamped);
      }

      const eqThrottle =
        clamped <= 0
          ? 0
          : Math.round(
              Math.min(
                100,
                Math.max(
                  0,
                  ((clamped - profile.idleRpm) / (profile.maxRpm - profile.idleRpm)) * 100
                )
              )
            );
      setThrottlePct(eqThrottle);

      driveControlRef.current.mode = "manual_rpm";
      driveControlRef.current.manualRpm = clamped;
      driveControlRef.current.throttlePct = eqThrottle;
      driveControlRef.current.isStopped = clamped === 0;
    },
    [fuelType]
  );

  // Throttle Pedal (%0-%100) handler -> switches to dynamic gear-coupled drivetrain physics!
  const handleThrottleChange = useCallback((nextThrottlePct: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(nextThrottlePct)));
    setThrottlePct(clamped);
    driveControlRef.current.mode = "throttle_drive";
    driveControlRef.current.throttlePct = clamped;
    driveControlRef.current.isStopped = false;
  }, []);

  // Gear selector (N, 1..6) handler -> triggers realistic mechanical road-speed RPM sync
  const handleSelectGear = useCallback((nextGear: GearPosition) => {
    setGear(nextGear);
    driveControlRef.current.gear = nextGear;
    driveControlRef.current.shiftSyncPending = true;
    if (!driveControlRef.current.isStopped) {
      driveControlRef.current.mode = "throttle_drive";
    }
  }, []);

  const handleToggleStopResume = useCallback(() => {
    const profile = FUEL_PROFILES[fuelType];
    if (!driveControlRef.current.isStopped && rpm > 0) {
      driveControlRef.current.mode = "manual_rpm";
      driveControlRef.current.manualRpm = 0;
      driveControlRef.current.throttlePct = 0;
      driveControlRef.current.isStopped = true;
      setRpm(0);
      setThrottlePct(0);
    } else {
      const resumeRpm = Math.min(
        profile.maxRpm,
        Math.max(profile.idleRpm, lastNonZeroRpm || 1800)
      );
      driveControlRef.current.mode = "manual_rpm";
      driveControlRef.current.manualRpm = resumeRpm;
      driveControlRef.current.isStopped = false;
      setRpm(resumeRpm);
    }
  }, [fuelType, lastNonZeroRpm, rpm]);

  // Sync live drivetrain RPM back to UI display at ~22 Hz when driving via Throttle & Gears
  const handleTelemetryTick = useCallback((snapshot: TelemetrySnapshot) => {
    setTelemetry(snapshot);
    if (driveControlRef.current.mode === "throttle_drive") {
      setRpm(snapshot.drivetrain.rpm);
      if (snapshot.drivetrain.rpm > 0) {
        setLastNonZeroRpm(snapshot.drivetrain.rpm);
      }
    }
  }, []);

  const handleSelectCameraPreset = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    setCameraPresetTrigger((c) => c + 1);
  }, []);

  const handleTogglePinPart = useCallback((partId: InspectablePartId) => {
    setPinnedPartId((prev) => (prev === partId ? null : partId));
  }, []);

  const handleClearPinnedPart = useCallback(() => {
    setPinnedPartId(null);
  }, []);

  const handleToggleExplodedView = useCallback(() => {
    setExplodedView((v) => !v);
  }, []);

  const handleToggleThermalView = useCallback(() => {
    setThermalView((v) => !v);
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled((v) => !v);
  }, []);

  const activeConfig = ENGINE_CONFIGS[layoutId];
  const activePartId = hoveredPartId ?? pinnedPartId;

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#1B263B]">
      <EngineScene
        config={activeConfig}
        fuelType={fuelType}
        aspiration={aspiration}
        fuelSystem={fuelSystem}
        driveControlRef={driveControlRef}
        slowMotion={slowMotion}
        viewMode={viewMode}
        explodedView={explodedView}
        thermalView={thermalView}
        soundEnabled={soundEnabled}
        cameraPreset={cameraPreset}
        cameraPresetTrigger={cameraPresetTrigger}
        activePartId={activePartId}
        onHoverPart={setHoveredPartId}
        onClickPart={handleTogglePinPart}
        onClearPinnedPart={handleClearPinnedPart}
        onTelemetryTick={handleTelemetryTick}
      />

      <ControlPanel
        layoutId={layoutId}
        onSelectLayout={setLayoutId}
        fuelType={fuelType}
        onSelectFuelType={handleSelectFuelType}
        aspiration={aspiration}
        onSelectAspiration={handleSelectAspiration}
        fuelSystem={fuelSystem}
        onSelectFuelSystem={setFuelSystem}
        rpm={rpm}
        onChangeRpm={handleRpmChange}
        throttlePct={throttlePct}
        onChangeThrottle={handleThrottleChange}
        gear={gear}
        onSelectGear={handleSelectGear}
        onToggleStopResume={handleToggleStopResume}
        slowMotion={slowMotion}
        onChangeSlowMotion={setSlowMotion}
        viewMode={viewMode}
        onChangeViewMode={setViewMode}
        explodedView={explodedView}
        onToggleExplodedView={handleToggleExplodedView}
        thermalView={thermalView}
        onToggleThermalView={handleToggleThermalView}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
        cameraPreset={cameraPreset}
        onSelectCameraPreset={handleSelectCameraPreset}
        activePartId={activePartId}
        isPartPinned={pinnedPartId !== null && activePartId === pinnedPartId}
        onQuickSelectPart={handleTogglePinPart}
        onClearPinnedPart={handleClearPinnedPart}
        telemetry={telemetry}
      />
    </main>
  );
}
