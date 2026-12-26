"use client";

import React, { useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Grid,
  Lightformer,
  OrbitControls,
} from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  AspirationType,
  BlockViewMode,
  EngineConfiguration,
  FuelSystemType,
  FuelType,
  InspectablePartId,
  SlowMotionFactor,
} from "app/components/engine-3d/types/engine";
import {
  DriveControlInputs,
  EngineAssembly,
  TelemetrySnapshot,
} from "./EngineAssembly";

export type CameraPreset = "overview" | "pistons" | "valvetrain" | "turbo";

interface EngineSceneProps {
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
  cameraPreset: CameraPreset;
  cameraPresetTrigger: number;
  activePartId: InspectablePartId | null;
  onHoverPart: (partId: InspectablePartId | null) => void;
  onClickPart: (partId: InspectablePartId) => void;
  onClearPinnedPart: () => void;
  onTelemetryTick: (snapshot: TelemetrySnapshot) => void;
}

function computeCameraPresetGoal(
  preset: CameraPreset,
  config: EngineConfiguration
): { pos: THREE.Vector3; target: THREE.Vector3 } {
  const distScale = Math.max(1.04, config.totalLength / 4.5);
  const isVEngine = config.vAngleDeg > 0;
  const firstMainZ = config.mainBearings[0]?.zPos ?? -2;

  switch (preset) {
    case "pistons":
      // Intimate cutaway focus straight onto the reciprocating pistons, rings & rods
      return {
        pos: new THREE.Vector3(2.9 * distScale, 0.72, -2.05 * distScale),
        target: new THREE.Vector3(0, 0.35, 0),
      };
    case "valvetrain":
      // Elevated top-down mechanical view of DOHC camshafts, lobes, springs & spark/injectors
      return {
        pos: new THREE.Vector3(1.55 * distScale, 4.95, -2.6 * distScale),
        target: new THREE.Vector3(0, 1.35, 0),
      };
    case "turbo": {
      // Showcase close-up of the 3D snail-shell Turbocharger, spinning impeller & Intercooler
      const turboX = isVEngine ? (config.vAngleDeg >= 80 ? 2.15 : 1.88) : 1.32;
      const turboY = (isVEngine ? 1.25 : 1.72) - 1.15; // engine root offset -1.15
      const turboZ = firstMainZ - 0.12;
      return {
        pos: new THREE.Vector3(turboX + 1.55, turboY + 0.55, turboZ - 2.35),
        target: new THREE.Vector3(turboX * 0.78, turboY - 0.08, turboZ - 0.05),
      };
    }
    case "overview":
    default:
      return {
        pos: new THREE.Vector3(5.1 * distScale, 2.75, -5.2 * distScale),
        target: new THREE.Vector3(0, 0.35, 0),
      };
  }
}

function CameraRig({
  preset,
  trigger,
  config,
}: {
  preset: CameraPreset;
  trigger: number;
  config: EngineConfiguration;
}) {
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const goalPosRef = useRef(new THREE.Vector3(5.2, 2.8, -5.3));
  const goalTargetRef = useRef(new THREE.Vector3(0, 0.35, 0));
  const isTransitioningRef = useRef(false);
  const hasInitializedRef = useRef(false);

  // Trigger smooth exponential lerp whenever preset or trigger changes
  useEffect(() => {
    const { pos, target } = computeCameraPresetGoal(preset, config);
    goalPosRef.current.copy(pos);
    goalTargetRef.current.copy(target);

    if (!hasInitializedRef.current) {
      hasInitializedRef.current = true;
      camera.position.copy(pos);
      if (controlsRef.current) {
        controlsRef.current.target.copy(target);
        controlsRef.current.update();
      }
      isTransitioningRef.current = false;
    } else {
      isTransitioningRef.current = true;
    }
  }, [preset, trigger, config, camera]);

  // Immediately yield smooth camera transition if user grabs OrbitControls manually
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const handleManualStart = () => {
      isTransitioningRef.current = false;
    };
    controls.addEventListener("start", handleManualStart);
    return () => {
      controls.removeEventListener("start", handleManualStart);
    };
  }, []);

  useFrame((_, delta) => {
    if (!isTransitioningRef.current || !controlsRef.current) return;

    const dt = Math.min(delta, 0.05);
    const alpha = 1 - Math.exp(-6.2 * dt);

    camera.position.lerp(goalPosRef.current, alpha);
    controlsRef.current.target.lerp(goalTargetRef.current, alpha);
    controlsRef.current.update();

    const posDist = camera.position.distanceTo(goalPosRef.current);
    const tgtDist = controlsRef.current.target.distanceTo(goalTargetRef.current);
    if (posDist < 0.015 && tgtDist < 0.015) {
      camera.position.copy(goalPosRef.current);
      controlsRef.current.target.copy(goalTargetRef.current);
      controlsRef.current.update();
      isTransitioningRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.065}
      minDistance={1.9}
      maxDistance={20}
      target={[0, 0.35, 0]}
    />
  );
}

/**
 * Memoized 3D Canvas root: completely isolated from 20Hz UI telemetry state updates
 * to guarantee steady 60 FPS with zero unnecessary Three.js tree reconciliations.
 */
export const EngineScene = React.memo(function EngineScene({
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
  cameraPreset,
  cameraPresetTrigger,
  activePartId,
  onHoverPart,
  onClickPart,
  onClearPinnedPart,
  onTelemetryTick,
}: EngineSceneProps) {
  return (
    <div className="relative h-full w-full bg-[#1B263B]">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [5.2, 2.75, -5.3], fov: 40, near: 0.1, far: 100 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onPointerMissed={() => onClearPinnedPart()}
      >
        {/* Deep Midnight Navy Studio Backdrop */}
        <color attach="background" args={["#1B263B"]} />
        <fog attach="fog" args={["#1B263B", 14, 30]} />

        {/* Multi-Point Realistic Studio Lighting */}
        <ambientLight intensity={0.45} color="#cad8e8" />

        <directionalLight
          position={[6, 9, -5]}
          intensity={2.1}
          color="#fff6e8"
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-near={1}
          shadow-camera-far={26}
          shadow-camera-left={-7}
          shadow-camera-right={7}
          shadow-camera-top={7}
          shadow-camera-bottom={-7}
          shadow-bias={-0.0003}
        />

        <directionalLight position={[-7, 4, -3]} intensity={1.05} color="#8ec5fc" />
        {/* Crisp Back Silhouette Contour Rim Lights separating metallic silhouette from #1B263B backdrop */}
        <directionalLight position={[-2.5, 4.8, 9.5]} intensity={2.45} color="#dbeafe" />
        <directionalLight position={[5.5, 3.2, 8.5]} intensity={1.55} color="#f5d98e" />
        <pointLight position={[3, -2.5, 4]} intensity={0.85} color="#e76f51" distance={15} />

        {/* Procedural GPU Studio Environment Map */}
        <Environment resolution={256}>
          <Lightformer
            intensity={2.6}
            rotation-x={Math.PI / 2}
            position={[0, 5, 0]}
            scale={[10, 5, 1]}
            color="#ffffff"
          />
          <Lightformer
            intensity={1.8}
            rotation-y={Math.PI / 2}
            position={[-6, 2, 0]}
            scale={[10, 2.5, 1]}
            color="#a6cef0"
          />
          <Lightformer
            intensity={2.0}
            rotation-y={-Math.PI / 2}
            position={[6, 2, 1]}
            scale={[10, 2.5, 1]}
            color="#f5d996"
          />
          <Lightformer
            intensity={2.5}
            position={[0, 2.8, 8]}
            scale={[11, 2.6, 1]}
            color="#e0f2fe"
          />
        </Environment>

        {/* Procedural 3D Internal Combustion Engine */}
        <EngineAssembly
          config={config}
          fuelType={fuelType}
          aspiration={aspiration}
          fuelSystem={fuelSystem}
          driveControlRef={driveControlRef}
          slowMotion={slowMotion}
          viewMode={viewMode}
          explodedView={explodedView}
          thermalView={thermalView}
          soundEnabled={soundEnabled}
          activePartId={activePartId}
          onHoverPart={onHoverPart}
          onClickPart={onClickPart}
          onTelemetryTick={onTelemetryTick}
        />

        {/* Studio Floor Contact Shadows & Technical Engineering Grid */}
        <ContactShadows
          position={[0, -2.18, 0]}
          opacity={0.55}
          scale={15}
          blur={2.2}
          far={4.5}
          color="#0b111c"
        />
        <Grid
          position={[0, -2.2, 0]}
          args={[26, 26]}
          cellSize={0.5}
          cellThickness={0.5}
          cellColor="#2b3d59"
          sectionSize={2}
          sectionThickness={1}
          sectionColor="#415A77"
          fadeDistance={18}
          fadeStrength={1.4}
          infiniteGrid
        />

        <CameraRig
          preset={cameraPreset}
          trigger={cameraPresetTrigger}
          config={config}
        />
      </Canvas>
    </div>
  );
});
