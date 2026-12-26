"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  AspirationType,
  CylinderKinematicState,
  CylinderSpec,
  EngineConfiguration,
  FuelSystemType,
  FuelType,
} from "app/components/engine-3d/types/engine";
import { InteractivePart } from "./InteractivePart";

export interface IntakeSystemHandles {
  update: (states: CylinderKinematicState[], rpm: number, maxRpm: number) => void;
}

interface IntakeSystemProps {
  config: EngineConfiguration;
  fuelType: FuelType;
  fuelSystem: FuelSystemType;
  aspiration: AspirationType;
  registerHandles: (handles: IntakeSystemHandles) => void;
}

function bankLocalToWorld(
  lx: number,
  ly: number,
  lz: number,
  bankAngleRad: number
): THREE.Vector3 {
  const c = Math.cos(bankAngleRad);
  const s = Math.sin(bankAngleRad);
  return new THREE.Vector3(lx * c + ly * s, -lx * s + ly * c, lz);
}

export function IntakeSystem({
  config,
  fuelType,
  fuelSystem,
  aspiration,
  registerHandles,
}: IntakeSystemProps) {
  const { cylinders, banks, vAngleDeg } = config;
  const isVEngine = vAngleDeg > 0;
  // Diesel engines always use direct Common-Rail injection + clean pressurized air intake plenum
  const effectiveSystem: FuelSystemType = fuelType === "diesel" ? "efi" : fuelSystem;

  const sprayMeshesRef = useRef<Map<number, THREE.Mesh | null>>(new Map());
  const butterflyRef = useRef<THREE.Group>(null);
  const carbMistRef = useRef<THREE.Mesh>(null);

  const minZ = useMemo(
    () => Math.min(...banks.map((b) => b.zStart)) + 0.15,
    [banks]
  );
  const maxZ = useMemo(
    () => Math.max(...banks.map((b) => b.zEnd)) - 0.15,
    [banks]
  );
  const midZ = (minZ + maxZ) * 0.5;
  const plenumLen = maxZ - minZ + 0.16;

  // Plenum world coordinates: central V-valley on V6/V8, or -X side on Inline-3/4/6
  const plenumPos = useMemo<[number, number, number]>(() => {
    if (isVEngine) {
      return [0, effectiveSystem === "carburetor" ? 2.84 : 2.92, midZ];
    }
    return [-1.22, effectiveSystem === "carburetor" ? 2.86 : 2.66, midZ];
  }, [isVEngine, effectiveSystem, midZ]);

  // Compute runner tubes, port flanges, and EFI injector placements per cylinder
  const runnerData = useMemo(() => {
    return cylinders.map((cyl: CylinderSpec) => {
      const inSign = cyl.bank === "right" ? 1 : -1;
      const portPos = bankLocalToWorld(inSign * 0.53, 2.55, cyl.zPos, cyl.bankAngleRad);
      const portOutward = bankLocalToWorld(
        inSign * 0.86,
        2.72,
        cyl.zPos,
        cyl.bankAngleRad
      );

      const plenumAttach = isVEngine
        ? new THREE.Vector3(
            cyl.bank === "left" ? 0.22 : -0.22,
            plenumPos[1] - 0.04,
            cyl.zPos
          )
        : new THREE.Vector3(plenumPos[0] + 0.16, plenumPos[1] - 0.04, cyl.zPos);

      const midCtrl = portOutward.clone().lerp(plenumAttach, 0.45);
      midCtrl.y += 0.12;

      const curve = new THREE.CatmullRomCurve3([portPos, portOutward, midCtrl, plenumAttach]);
      const tubeGeo = new THREE.TubeGeometry(curve, 22, 0.092, 14, false);

      // EFI port injector position & aim vector into the intake port
      const injBase = portPos
        .clone()
        .lerp(portOutward, 0.58)
        .add(new THREE.Vector3(0, 0.2, 0));
      const aimDir = portPos.clone().sub(injBase).normalize();
      const injQuat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, -1, 0),
        aimDir
      );

      return {
        cyl,
        portPos,
        injBase,
        injQuat,
        tubeGeo,
      };
    });
  }, [cylinders, isVEngine, plenumPos]);

  // Fuel rail lines (1 rail on Inline, 2 rails on V6/V8)
  const fuelRails = useMemo(() => {
    if (fuelType === "diesel" || effectiveSystem !== "efi") return [];
    const groups: { key: string; x: number; y: number; z1: number; z2: number }[] = [];
    if (isVEngine) {
      ["left", "right"].forEach((bId) => {
        const items = runnerData.filter((r) => r.cyl.bank === bId);
        if (items.length > 0) {
          const avgX = items.reduce((acc, r) => acc + r.injBase.x, 0) / items.length;
          const avgY = items.reduce((acc, r) => acc + r.injBase.y, 0) / items.length + 0.12;
          const zs = items.map((r) => r.cyl.zPos);
          groups.push({
            key: bId,
            x: avgX,
            y: avgY,
            z1: Math.min(...zs) - 0.18,
            z2: Math.max(...zs) + 0.18,
          });
        }
      });
    } else {
      const avgX = runnerData.reduce((acc, r) => acc + r.injBase.x, 0) / runnerData.length;
      const avgY =
        runnerData.reduce((acc, r) => acc + r.injBase.y, 0) / runnerData.length + 0.12;
      const zs = runnerData.map((r) => r.cyl.zPos);
      groups.push({
        key: "inline",
        x: avgX,
        y: avgY,
        z1: Math.min(...zs) - 0.18,
        z2: Math.max(...zs) + 0.18,
      });
    }
    return groups;
  }, [fuelType, effectiveSystem, isVEngine, runnerData]);

  useEffect(() => {
    registerHandles({
      update(states, rpm, maxRpm) {
        const throttleNorm = rpm <= 0 ? 0.06 : Math.min(1, 0.12 + (rpm / maxRpm) * 0.88);

        // Rotate carburetor brass throttle butterfly valve according to RPM/throttle
        if (butterflyRef.current) {
          // 0.15 rad (~8° idle) -> 1.48 rad (~85° wide-open throttle)
          butterflyRef.current.rotation.x = 0.15 + throttleNorm * 1.33;
        }

        // Carburetor venturi fuel mist cloud intensity
        if (carbMistRef.current) {
          const active = rpm > 40;
          carbMistRef.current.visible = active;
          if (active) {
            const mat = carbMistRef.current.material as THREE.MeshBasicMaterial;
            mat.opacity = 0.18 + throttleNorm * 0.42;
            const pulse = 0.92 + Math.sin(performance.now() * 0.025) * 0.08;
            carbMistRef.current.scale.set(pulse, 0.7 + throttleNorm * 0.55, pulse);
          }
        }

        // Update per-cylinder EFI micro-fuel-spray cones during each cylinder's Intake stroke
        if (effectiveSystem === "efi" && fuelType === "gasoline") {
          for (let i = 0; i < states.length; i++) {
            const st = states[i];
            const mesh = sprayMeshesRef.current.get(st.cylinderNumber);
            if (mesh) {
              const spray = rpm > 20 ? st.portInjectionIntensity : 0;
              const show = spray > 0.04;
              mesh.visible = show;
              if (show) {
                const mat = mesh.material as THREE.MeshBasicMaterial;
                mat.opacity = spray * 0.76;
                const s = 0.55 + spray * 0.65;
                mesh.scale.set(s, 0.6 + spray * 0.7, s);
              }
            }
          }
        }
      },
    });
  }, [effectiveSystem, fuelType, registerHandles]);

  const airCleanerRadius = isVEngine ? 0.78 : 0.64;

  return (
    <InteractivePart partId={effectiveSystem === "carburetor" ? "carburetor" : "efi_manifold"}>
      <group name={`intake-system-${effectiveSystem}`}>
        {/* 1. CURVED ALUMINUM INTAKE RUNNERS TO EACH CYLINDER HEAD PORT */}
        {runnerData.map(({ cyl, portPos, tubeGeo }) => (
          <group key={`intake-runner-${cyl.cylinderNumber}`}>
            <mesh geometry={tubeGeo} castShadow receiveShadow>
              <meshStandardMaterial
                color={effectiveSystem === "carburetor" ? "#8b99a8" : "#6c7f94"}
                metalness={0.8}
                roughness={0.32}
              />
            </mesh>
            {/* Port mounting flange collar */}
            <mesh position={portPos} rotation={[0, 0, -cyl.bankAngleRad]}>
              <boxGeometry args={[0.08, 0.22, 0.24]} />
              <meshStandardMaterial color="#586a7e" metalness={0.82} roughness={0.34} />
            </mesh>
          </group>
        ))}

        {effectiveSystem === "carburetor" ? (
          /* ================= CARBURETED SYSTEM (Vintage Air Cleaner + Butterfly Carburetor) ================= */
          <group position={plenumPos} name="carburetor-assembly">
            {/* Cast Aluminum Intake Log / Spider Base Collector */}
            <mesh castShadow receiveShadow>
              <boxGeometry args={[isVEngine ? 0.62 : 0.38, 0.2, plenumLen * 0.92]} />
              <meshStandardMaterial color="#8796a6" metalness={0.8} roughness={0.35} />
            </mesh>

            {/* Carburetor Riser Pad & Cast Zinc Twin-Venturi Body (centered at Z = 0) */}
            <group position={[0, 0.26, 0]}>
              {/* Base Mounting Flange */}
              <mesh position={[0, -0.13, 0]} castShadow>
                <boxGeometry args={[0.48, 0.06, 0.48]} />
                <meshStandardMaterial color="#5b6b7c" metalness={0.82} roughness={0.32} />
              </mesh>

              {/* Cutaway Transparent Venturi Throttle Bore Block (so butterfly valve & fuel mist are visible!) */}
              <mesh position={[0, 0.02, 0]}>
                <cylinderGeometry args={[0.21, 0.21, 0.26, 28, 1, true]} />
                <meshPhysicalMaterial
                  color="#9ab0c7"
                  metalness={0.45}
                  roughness={0.2}
                  transparent
                  opacity={0.48}
                  side={THREE.DoubleSide}
                  depthWrite={false}
                />
              </mesh>

              {/* Side Float Bowl (Yakıt Şamandıra Haznesi) & Brass Fuel Inlet Banjo */}
              <mesh position={[0, 0.03, 0.26]} castShadow>
                <boxGeometry args={[0.34, 0.22, 0.18]} />
                <meshStandardMaterial color="#96a4b3" metalness={0.85} roughness={0.28} />
              </mesh>
              <mesh position={[0.2, 0.06, 0.26]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.03, 0.03, 0.12, 12]} />
                <meshStandardMaterial color="#e9c46a" metalness={0.92} roughness={0.18} />
              </mesh>

              {/* Throttle Linkage Lever & Brass Butterfly Valve Plate */}
              <group position={[0, -0.04, 0]} ref={butterflyRef}>
                {/* Cross Throttle Shaft */}
                <mesh rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.016, 0.016, 0.52, 12]} />
                  <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.18} />
                </mesh>
                {/* Gold Brass Butterfly Disc */}
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.185, 0.185, 0.016, 24]} />
                  <meshStandardMaterial color="#e9c46a" metalness={0.92} roughness={0.16} />
                </mesh>
                {/* Exterior Throttle Cam Arm */}
                <mesh position={[0.26, 0.05, 0]}>
                  <boxGeometry args={[0.025, 0.14, 0.04]} />
                  <meshStandardMaterial color="#e76f51" metalness={0.82} roughness={0.25} />
                </mesh>
              </group>

              {/* Atomized Venturi Fuel Mist Cloud */}
              <mesh
                ref={carbMistRef}
                position={[0, -0.02, 0]}
                userData={{ skipPartHighlight: true }}
              >
                <coneGeometry args={[0.17, 0.28, 18, 1, true]} />
                <meshBasicMaterial
                  color="#7dd3fc"
                  transparent
                  opacity={0.35}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                />
              </mesh>

              {/* UPPER INTAKE TOP: Classic Vintage Round Chrome Air Cleaner (or Blow-Through Bonnet on Turbo) */}
              <group position={[0, 0.29, 0]}>
                {/* Spun Chrome Bottom Pan */}
                <mesh position={[0, -0.09, 0]} castShadow>
                  <cylinderGeometry
                    args={[airCleanerRadius, airCleanerRadius * 0.94, 0.03, 40]}
                  />
                  <meshStandardMaterial color="#e6edf5" metalness={0.96} roughness={0.09} />
                </mesh>

                {/* Pleated Vintage Coral-Orange Paper Filter Element (with front inspection cutout) */}
                <mesh position={[0, 0, 0]} castShadow>
                  <cylinderGeometry
                    args={[
                      airCleanerRadius * 0.93,
                      airCleanerRadius * 0.93,
                      0.16,
                      48,
                      1,
                      false,
                    ]}
                  />
                  <meshStandardMaterial color="#e76f51" metalness={0.18} roughness={0.72} />
                </mesh>
                {/* Wire mesh screen around pleated filter */}
                <mesh position={[0, 0, 0]}>
                  <cylinderGeometry
                    args={[
                      airCleanerRadius * 0.94,
                      airCleanerRadius * 0.94,
                      0.15,
                      28,
                      2,
                      true,
                    ]}
                  />
                  <meshStandardMaterial
                    color="#24344d"
                    metalness={0.8}
                    roughness={0.35}
                    wireframe
                  />
                </mesh>

                {/* Domed Mirror-Chrome Top Air Cleaner Lid */}
                <mesh position={[0, 0.095, 0]} castShadow>
                  <cylinderGeometry
                    args={[airCleanerRadius * 0.86, airCleanerRadius, 0.04, 40]}
                  />
                  <meshStandardMaterial color="#eef4fa" metalness={0.97} roughness={0.07} />
                </mesh>
                {/* Classic Gold Tri-Wing Nut at Center */}
                <mesh position={[0, 0.14, 0]}>
                  <cylinderGeometry args={[0.045, 0.055, 0.05, 16]} />
                  <meshStandardMaterial color="#e9c46a" metalness={0.92} roughness={0.16} />
                </mesh>
                <mesh position={[0, 0.165, 0]}>
                  <boxGeometry args={[0.16, 0.022, 0.024]} />
                  <meshStandardMaterial color="#e9c46a" metalness={0.92} roughness={0.16} />
                </mesh>

                {/* If Turbo + Carbureted: Cast Blow-Through Snorkel Collar on Front of Air Cleaner */}
                {aspiration === "turbo" && (
                  <mesh
                    position={[0, 0, -airCleanerRadius - 0.06]}
                    rotation={[Math.PI / 2, 0, 0]}
                  >
                    <cylinderGeometry args={[0.11, 0.12, 0.18, 20]} />
                    <meshStandardMaterial color="#cfd8e3" metalness={0.9} roughness={0.2} />
                  </mesh>
                )}
              </group>
            </group>
          </group>
        ) : (
          /* ================= MODERN EFI / MULTI-POINT INJECTION MANIFOLD & FUEL RAIL ================= */
          <group name="efi-manifold-assembly">
            {/* Cast Ribbed Aluminum Surge Plenum */}
            <group position={plenumPos}>
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
                <cylinderGeometry
                  args={[isVEngine ? 0.28 : 0.24, isVEngine ? 0.28 : 0.24, plenumLen, 28]}
                />
                <meshStandardMaterial color="#607388" metalness={0.82} roughness={0.28} />
              </mesh>
              {/* Plenum End Caps */}
              {[-1, 1].map((end) => (
                <mesh key={`cap-${end}`} position={[0, 0, end * (plenumLen * 0.5)]}>
                  <sphereGeometry args={[isVEngine ? 0.28 : 0.24, 20, 16]} />
                  <meshStandardMaterial color="#607388" metalness={0.82} roughness={0.28} />
                </mesh>
              ))}

              {/* Front Electronic Throttle Body */}
              <group position={[0, 0, -plenumLen * 0.5 - 0.18]}>
                <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.16, 0.17, 0.2, 24]} />
                  <meshStandardMaterial color="#9aa9b8" metalness={0.9} roughness={0.2} />
                </mesh>
                {/* Electronic stepper motor housing */}
                <mesh position={[0.16, 0, 0.02]}>
                  <boxGeometry args={[0.12, 0.14, 0.12]} />
                  <meshStandardMaterial color="#1e2b3e" metalness={0.5} roughness={0.5} />
                </mesh>

                {/* Naturally Aspirated Cone Performance Intake Filter on Front of Throttle Body */}
                {aspiration === "na" && (
                  <group position={[0, 0, -0.26]}>
                    <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                      <cylinderGeometry args={[0.18, 0.25, 0.32, 28]} />
                      <meshStandardMaterial color="#38bdf8" metalness={0.25} roughness={0.68} />
                    </mesh>
                    <mesh position={[0, 0, -0.17]} rotation={[Math.PI / 2, 0, 0]}>
                      <cylinderGeometry args={[0.185, 0.185, 0.03, 24]} />
                      <meshStandardMaterial color="#cfd8e3" metalness={0.9} roughness={0.2} />
                    </mesh>
                  </group>
                )}
              </group>
            </group>

            {/* ANODIZED FUEL RAIL(S) & ELECTRONIC PORT INJECTORS + MICRO FUEL SPRAY (Gasoline EFI) */}
            {fuelType === "gasoline" && (
              <group name="efi-fuel-rail-and-injectors">
                {fuelRails.map((rail) => {
                  const len = rail.z2 - rail.z1;
                  const mid = (rail.z1 + rail.z2) * 0.5;
                  return (
                    <group key={`rail-${rail.key}`} position={[rail.x, rail.y, mid]}>
                      {/* Anodized Coral-Red Billet Aluminum Fuel Rail */}
                      <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                        <cylinderGeometry args={[0.042, 0.042, len, 16]} />
                        <meshStandardMaterial color="#e76f51" metalness={0.86} roughness={0.22} />
                      </mesh>
                      {/* Fuel Pressure Regulator Drum at Front of Rail */}
                      <mesh position={[0, 0.05, -len * 0.5 - 0.04]}>
                        <cylinderGeometry args={[0.055, 0.055, 0.09, 16]} />
                        <meshStandardMaterial color="#e9c46a" metalness={0.9} roughness={0.2} />
                      </mesh>
                    </group>
                  );
                })}

                {/* Individual Port EFI Injectors + Animated Micro Fuel Spray Mist */}
                {runnerData.map(({ cyl, injBase, injQuat }) => (
                  <group
                    key={`efi-inj-${cyl.cylinderNumber}`}
                    position={injBase}
                    quaternion={injQuat}
                  >
                    {/* Upper Electrical Connector & Body */}
                    <mesh position={[0, 0.07, 0]} castShadow>
                      <cylinderGeometry args={[0.032, 0.032, 0.14, 14]} />
                      <meshStandardMaterial color="#24344d" metalness={0.6} roughness={0.35} />
                    </mesh>
                    <mesh position={[0, -0.02, 0]}>
                      <cylinderGeometry args={[0.026, 0.02, 0.11, 14]} />
                      <meshStandardMaterial color="#e9c46a" metalness={0.9} roughness={0.2} />
                    </mesh>
                    {/* Pintle Nozzle Tip */}
                    <mesh position={[0, -0.09, 0]}>
                      <cylinderGeometry args={[0.014, 0.009, 0.05, 12]} />
                      <meshStandardMaterial color="#dce4ec" metalness={0.95} roughness={0.14} />
                    </mesh>

                    {/* Synchronized Micro Fuel Spray Cone (Pulses during this cylinder's Intake stroke!) */}
                    <mesh
                      position={[0, -0.22, 0]}
                      visible={false}
                      userData={{ skipPartHighlight: true }}
                      ref={(el) => {
                        sprayMeshesRef.current.set(cyl.cylinderNumber, el);
                      }}
                    >
                      <coneGeometry args={[0.085, 0.24, 14, 1, true]} />
                      <meshBasicMaterial
                        color="#7dd3fc"
                        transparent
                        opacity={0}
                        depthWrite={false}
                        side={THREE.DoubleSide}
                      />
                    </mesh>
                  </group>
                ))}
              </group>
            )}
          </group>
        )}
      </group>
    </InteractivePart>
  );
}
