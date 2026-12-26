"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  AspirationType,
  CylinderSpec,
  EngineConfiguration,
  FuelSystemType,
  FuelType,
} from "app/components/engine-3d/types/engine";
import { InteractivePart } from "./InteractivePart";

export interface ExhaustTurboHandles {
  update: (turboShaftAngleRad: number, turbineHeatNorm: number) => void;
}

interface ExhaustAndTurboSystemProps {
  config: EngineConfiguration;
  aspiration: AspirationType;
  fuelType: FuelType;
  fuelSystem: FuelSystemType;
  registerHandles: (handles: ExhaustTurboHandles) => void;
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

/**
 * Procedural spiral snail-shell volute geometry for Turbocharger turbine & compressor housings.
 */
function createSnailVoluteGeometry(
  orbitRadius: number,
  baseTubeRadius: number,
  directionSign: 1 | -1
): THREE.BufferGeometry {
  const segments = 42;
  const radialSegs = 16;
  const vertices: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const theta = t * Math.PI * 1.85;
    // Radius and cross-section grow smoothly around the volute spiral
    const rCenter = orbitRadius * (0.76 + 0.36 * t);
    const tubeR = baseTubeRadius * (0.42 + 0.72 * t);

    const cx = Math.cos(theta * directionSign) * rCenter;
    const cy = Math.sin(theta * directionSign) * rCenter;

    for (let j = 0; j <= radialSegs; j++) {
      const phi = (j / radialSegs) * Math.PI * 2;
      const cosPhi = Math.cos(phi);
      const sinPhi = Math.sin(phi);

      const nx = Math.cos(theta * directionSign) * cosPhi;
      const ny = Math.sin(theta * directionSign) * cosPhi;
      const nz = sinPhi;

      vertices.push(cx + nx * tubeR, cy + ny * tubeR, nz * tubeR);
      normals.push(nx, ny, nz);
    }
  }

  const ringStride = radialSegs + 1;
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * ringStride + j;
      const b = (i + 1) * ringStride + j;
      const c = (i + 1) * ringStride + (j + 1);
      const d = i * ringStride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  return geo;
}

export function ExhaustAndTurboSystem({
  config,
  aspiration,
  fuelType,
  fuelSystem,
  registerHandles,
}: ExhaustAndTurboSystemProps) {
  const { cylinders, banks, mainBearings, vAngleDeg } = config;
  const isVEngine = vAngleDeg > 0;
  const effectiveFuelSystem: FuelSystemType =
    fuelType === "diesel" ? "efi" : fuelSystem;

  const rotorGroupRef = useRef<THREE.Group>(null);
  const turbineMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const manifoldHotMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const heatLightRef = useRef<THREE.PointLight>(null);

  const firstMainZ = mainBearings[0]?.zPos ?? -2;
  const minZ = useMemo(() => Math.min(...banks.map((b) => b.zStart)), [banks]);
  const maxZ = useMemo(() => Math.max(...banks.map((b) => b.zEnd)), [banks]);

  // Turbocharger anchor position on the front-right (+X, -Z) exhaust flank
  const turboPos = useMemo(() => {
    const tx = isVEngine ? (vAngleDeg >= 80 ? 2.15 : 1.88) : 1.32;
    const ty = isVEngine ? 1.25 : 1.72;
    const tz = firstMainZ - 0.12;
    return new THREE.Vector3(tx, ty, tz);
  }, [isVEngine, vAngleDeg, firstMainZ]);

  // Front-Mount Intercooler position in front of the engine (-Z)
  const intercoolerPos = useMemo(() => {
    return new THREE.Vector3(0, -0.18, firstMainZ - 0.88);
  }, [firstMainZ]);

  // Build exhaust header / turbo manifold tubes per bank
  const exhaustGeometryData = useMemo(() => {
    const bankGroups = isVEngine
      ? [
          { side: "left", signX: 1, cyls: cylinders.filter((c) => c.bank === "left") },
          { side: "right", signX: -1, cyls: cylinders.filter((c) => c.bank === "right") },
        ]
      : [{ side: "center", signX: 1, cyls: cylinders }];

    const runners: { key: string; portPos: THREE.Vector3; bankRad: number; geo: THREE.TubeGeometry }[] = [];
    const collectors: { key: string; geo: THREE.TubeGeometry }[] = [];

    bankGroups.forEach((grp) => {
      if (grp.cyls.length === 0) return;

      // Collector target depends on NA (sweeps down-and-rearward) vs Turbo (routes forward to turbo inlet)
      const colX = isVEngine ? grp.signX * (vAngleDeg >= 80 ? 2.38 : 2.02) : 1.24;
      const colY = isVEngine ? 0.82 : 1.35;
      const colZTarget =
        aspiration === "na" ? maxZ + 0.25 : turboPos.z + 0.28;

      grp.cyls.forEach((cyl: CylinderSpec) => {
        const exSign = cyl.bank === "right" ? -1 : 1;
        const portPos = bankLocalToWorld(exSign * 0.54, 2.52, cyl.zPos, cyl.bankAngleRad);
        const outArch = bankLocalToWorld(exSign * 0.98, 2.48, cyl.zPos, cyl.bankAngleRad);
        const dropPt = new THREE.Vector3(
          colX,
          colY + 0.25,
          cyl.zPos + (aspiration === "na" ? 0.22 : -0.18)
        );
        const mergePt = new THREE.Vector3(
          colX,
          colY,
          THREE.MathUtils.lerp(cyl.zPos, colZTarget, 0.55)
        );

        const curve = new THREE.CatmullRomCurve3([portPos, outArch, dropPt, mergePt]);
        runners.push({
          key: `ex-run-${cyl.cylinderNumber}`,
          portPos,
          bankRad: cyl.bankAngleRad,
          geo: new THREE.TubeGeometry(curve, 24, 0.082, 12, false),
        });
      });

      if (aspiration === "na") {
        // Rearward NA exhaust tailpipe collector
        const zFirst = Math.min(...grp.cyls.map((c) => c.zPos));
        const tailCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(colX, colY, zFirst + 0.2),
          new THREE.Vector3(colX, colY - 0.06, maxZ + 0.3),
          new THREE.Vector3(colX * 0.88, colY - 0.14, maxZ + 0.85),
        ]);
        collectors.push({
          key: `na-col-${grp.side}`,
          geo: new THREE.TubeGeometry(tailCurve, 24, 0.125, 14, false),
        });
      } else {
        // Turbo exhaust collector feeding into the hot-side turbine volute inlet
        const zRear = Math.max(...grp.cyls.map((c) => c.zPos));
        if (grp.signX > 0) {
          // Right-hand (+X) bank feeds directly forward into turbo turbine bottom/rear scroll
          const feedCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(colX, colY, zRear - 0.1),
            new THREE.Vector3(colX, colY + 0.05, turboPos.z + 0.5),
            new THREE.Vector3(turboPos.x, turboPos.y - 0.26, turboPos.z + 0.18),
          ]);
          collectors.push({
            key: `turbo-feed-main`,
            geo: new THREE.TubeGeometry(feedCurve, 26, 0.12, 14, false),
          });
        } else {
          // Left-hand (-X) V-bank crossover pipe routing under front sump into turbo turbine!
          const crossCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(colX, colY, zRear - 0.1),
            new THREE.Vector3(colX, colY - 0.1, turboPos.z + 0.35),
            new THREE.Vector3(-0.9, -0.58, turboPos.z + 0.18),
            new THREE.Vector3(0.95, -0.52, turboPos.z + 0.18),
            new THREE.Vector3(turboPos.x, turboPos.y - 0.28, turboPos.z + 0.18),
          ]);
          collectors.push({
            key: `turbo-crossover`,
            geo: new THREE.TubeGeometry(crossCurve, 36, 0.11, 14, false),
          });
        }
      }
    });

    return { runners, collectors };
  }, [aspiration, cylinders, isVEngine, maxZ, turboPos, vAngleDeg]);

  // Procedural Turbo snail volutes, downpipe, and Intercooler hot/cold charge pipes
  const turboGeometries = useMemo(() => {
    const turbineVolute = createSnailVoluteGeometry(0.28, 0.135, 1);
    const compressorVolute = createSnailVoluteGeometry(0.29, 0.14, -1);

    // Hot exhaust downpipe exiting rear (+Z) of turbine housing and dropping down
    const downpipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(turboPos.x, turboPos.y, turboPos.z + 0.34),
      new THREE.Vector3(turboPos.x + 0.12, turboPos.y - 0.22, turboPos.z + 0.72),
      new THREE.Vector3(turboPos.x + 0.05, -0.55, turboPos.z + 1.15),
      new THREE.Vector3(turboPos.x - 0.05, -0.68, maxZ + 0.7),
    ]);
    const downpipeGeo = new THREE.TubeGeometry(downpipeCurve, 28, 0.125, 14, false);

    // Hot Charge Pipe: Turbo Compressor outlet -> Intercooler right (+X) end-tank
    const icHalfW = 0.92;
    const hotPipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(turboPos.x, turboPos.y - 0.31, turboPos.z - 0.18),
      new THREE.Vector3(turboPos.x + 0.06, 0.32, intercoolerPos.z + 0.22),
      new THREE.Vector3(icHalfW + 0.24, intercoolerPos.y, intercoolerPos.z + 0.06),
      new THREE.Vector3(icHalfW + 0.02, intercoolerPos.y, intercoolerPos.z),
    ]);
    const hotChargeGeo = new THREE.TubeGeometry(hotPipeCurve, 28, 0.088, 14, false);

    // Cold Charge Pipe: Intercooler left (-X) end-tank -> Up into EFI Throttle Body or Carburetor Bonnet!
    let intakeTarget: THREE.Vector3;
    if (effectiveFuelSystem === "carburetor") {
      const airCleanerR = isVEngine ? 0.78 : 0.64;
      const carbX = isVEngine ? 0 : -1.22;
      const carbY = (isVEngine ? 2.84 : 2.86) + 0.55;
      const carbZ = (minZ + maxZ) * 0.5 - airCleanerR - 0.12;
      intakeTarget = new THREE.Vector3(carbX, carbY, carbZ);
    } else {
      const plenX = isVEngine ? 0 : -1.22;
      const plenY = isVEngine ? 2.92 : 2.66;
      const throttleZ = minZ + 0.15 - 0.08 - 0.26;
      intakeTarget = new THREE.Vector3(plenX, plenY, throttleZ);
    }

    const coldPipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-icHalfW - 0.02, intercoolerPos.y, intercoolerPos.z),
      new THREE.Vector3(-icHalfW - 0.32, intercoolerPos.y + 0.15, intercoolerPos.z),
      new THREE.Vector3(-1.34, 1.45, intercoolerPos.z + 0.12),
      new THREE.Vector3(
        intakeTarget.x - (isVEngine ? 0.28 : 0.05),
        intakeTarget.y,
        intercoolerPos.z + 0.24
      ),
      intakeTarget,
    ]);
    const coldChargeGeo = new THREE.TubeGeometry(coldPipeCurve, 34, 0.092, 14, false);

    return {
      turbineVolute,
      compressorVolute,
      downpipeGeo,
      hotChargeGeo,
      coldChargeGeo,
      intakeTarget,
      icHalfW,
    };
  }, [
    effectiveFuelSystem,
    intercoolerPos,
    isVEngine,
    maxZ,
    minZ,
    turboPos,
  ]);

  useEffect(() => {
    registerHandles({
      update(turboShaftAngleRad, turbineHeatNorm) {
        if (rotorGroupRef.current) {
          rotorGroupRef.current.rotation.z = -turboShaftAngleRad;
        }

        // Dynamic Cherry-Red -> Incandescent Orange Thermal Glow on Exhaust Turbine Housing!
        if (turbineMatRef.current) {
          turbineMatRef.current.userData = { skipPartHighlight: turbineHeatNorm > 0.2 };
          turbineMatRef.current.emissive.setRGB(
            1.0,
            0.16 + turbineHeatNorm * 0.26,
            0.02
          );
          turbineMatRef.current.emissiveIntensity = turbineHeatNorm * 1.75;
        }

        if (manifoldHotMatRef.current) {
          manifoldHotMatRef.current.emissive.setRGB(0.95, 0.18, 0.02);
          manifoldHotMatRef.current.emissiveIntensity = turbineHeatNorm * 0.58;
        }

        if (heatLightRef.current) {
          heatLightRef.current.intensity = turbineHeatNorm * 2.5;
        }
      },
    });
  }, [registerHandles]);

  const bladeIndices = useMemo(() => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], []);

  if (aspiration === "na") {
    /* ================= NATURALLY ASPIRATED TUBULAR HEADERS ================= */
    return (
      <InteractivePart partId="exhaust_headers">
        <group name="na-exhaust-headers">
          {exhaustGeometryData.runners.map((r) => (
            <group key={r.key}>
              <mesh geometry={r.geo} castShadow>
                <meshStandardMaterial
                  ref={manifoldHotMatRef}
                  color="#b79f89"
                  metalness={0.86}
                  roughness={0.26}
                />
              </mesh>
              <mesh position={r.portPos} rotation={[0, 0, -r.bankRad]}>
                <boxGeometry args={[0.07, 0.21, 0.23]} />
                <meshStandardMaterial color="#6e645b" metalness={0.82} roughness={0.36} />
              </mesh>
            </group>
          ))}
          {exhaustGeometryData.collectors.map((c) => (
            <mesh key={c.key} geometry={c.geo} castShadow>
              <meshStandardMaterial color="#9e8976" metalness={0.85} roughness={0.28} />
            </mesh>
          ))}
        </group>
      </InteractivePart>
    );
  }

  /* ================= TURBOCHARGED SYSTEM (Manifold + Turbocharger + Intercooler + Charge Pipes) ================= */
  return (
    <group name="turbocharged-aspiration-system">
      {/* 1. TURBO EXHAUST MANIFOLD & 3D SNAIL-SHELL TURBOCHARGER */}
      <InteractivePart partId="turbocharger">
        <group name="turbo-and-manifold">
          {/* Exhaust Manifold Runners feeding Turbo */}
          {exhaustGeometryData.runners.map((r) => (
            <group key={r.key}>
              <mesh geometry={r.geo} castShadow>
                <meshStandardMaterial
                  ref={manifoldHotMatRef}
                  color="#6c5d54"
                  metalness={0.78}
                  roughness={0.42}
                />
              </mesh>
              <mesh position={r.portPos} rotation={[0, 0, -r.bankRad]}>
                <boxGeometry args={[0.07, 0.21, 0.23]} />
                <meshStandardMaterial color="#574c45" metalness={0.8} roughness={0.4} />
              </mesh>
            </group>
          ))}
          {exhaustGeometryData.collectors.map((c) => (
            <mesh key={c.key} geometry={c.geo} castShadow>
              <meshStandardMaterial color="#6c5d54" metalness={0.78} roughness={0.42} />
            </mesh>
          ))}

          {/* Exhaust Downpipe */}
          <mesh geometry={turboGeometries.downpipeGeo} castShadow>
            <meshStandardMaterial color="#7e726a" metalness={0.82} roughness={0.34} />
          </mesh>

          {/* 3D TURBOCHARGER UNIT */}
          <group position={turboPos}>
            {/* HOT SIDE: Cast Iron Exhaust Turbine Snail Volute (Glows red-orange with RPM/load!) */}
            <mesh
              geometry={turboGeometries.turbineVolute}
              position={[0, 0, 0.17]}
              userData={{ thermalZone: "hot_turbine" }}
              castShadow
            >
              <meshStandardMaterial
                ref={turbineMatRef}
                color="#5c4940"
                metalness={0.74}
                roughness={0.44}
              />
            </mesh>
            {/* Dynamic Thermal Heat Glow PointLight */}
            <pointLight
              ref={heatLightRef}
              position={[0, 0, 0.2]}
              color="#ff4d00"
              intensity={0}
              distance={2.8}
              decay={2}
            />

            {/* CHRA (Center Bearing Housing Cartridge) */}
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.17, 0.17, 0.22, 24]} />
              <meshStandardMaterial color="#425264" metalness={0.8} roughness={0.36} />
            </mesh>
            {/* Gold Oil Feed Line Fitting on top of CHRA */}
            <mesh position={[0, 0.2, 0]}>
              <cylinderGeometry args={[0.025, 0.025, 0.1, 12]} />
              <meshStandardMaterial color="#e9c46a" metalness={0.92} roughness={0.18} />
            </mesh>

            {/* Wastegate Actuator Canister & Rod */}
            <group position={[0.3, 0.22, -0.05]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.095, 0.095, 0.14, 18]} />
                <meshStandardMaterial color="#e9c46a" metalness={0.88} roughness={0.22} />
              </mesh>
              <mesh position={[0, 0, 0.16]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.015, 0.015, 0.24, 10]} />
                <meshStandardMaterial color="#d2dbe4" metalness={0.9} roughness={0.2} />
              </mesh>
            </group>

            {/* COLD SIDE: Polished Cast-Aluminum Compressor Snail Volute */}
            <mesh
              geometry={turboGeometries.compressorVolute}
              position={[0, 0, -0.18]}
              userData={{ thermalZone: "cold_compressor" }}
              castShadow
            >
              <meshStandardMaterial color="#d6e0ea" metalness={0.92} roughness={0.16} />
            </mesh>
            {/* Machined Bellmouth Intake Shroud Ring (leaves spinning compressor wheel clearly visible!) */}
            <mesh
              position={[0, 0, -0.3]}
              rotation={[0, 0, 0]}
              userData={{ thermalZone: "cold_compressor" }}
            >
              <torusGeometry args={[0.21, 0.036, 12, 32]} />
              <meshStandardMaterial color="#eef4fa" metalness={0.95} roughness={0.1} />
            </mesh>

            {/* SPINNING TURBO SHAFT: Hot Inconel Turbine Wheel + Cold Billet Compressor Impeller */}
            <group ref={rotorGroupRef}>
              {/* Common Turbo Center Shaft */}
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.032, 0.032, 0.56, 16]} />
                <meshStandardMaterial color="#eef3f8" metalness={0.95} roughness={0.1} />
              </mesh>

              {/* Cold Compressor Billet Impeller Hub & 10 Angled Inducer Blades (Visible from front -Z!) */}
              <group position={[0, 0, -0.22]} userData={{ thermalZone: "cold_compressor" }}>
                <mesh rotation={[-Math.PI / 2, 0, 0]}>
                  <coneGeometry args={[0.14, 0.16, 20]} />
                  <meshStandardMaterial color="#38bdf8" metalness={0.88} roughness={0.18} />
                </mesh>
                {bladeIndices.map((bIdx) => {
                  const ang = (bIdx / 10) * Math.PI * 2;
                  return (
                    <group key={`comp-blade-${bIdx}`} rotation={[0, 0, ang]}>
                      <mesh position={[0.095, 0, -0.01]} rotation={[0.42, 0.25, 0]}>
                        <boxGeometry args={[0.15, 0.012, 0.11]} />
                        <meshStandardMaterial
                          color="#e6eff8"
                          metalness={0.95}
                          roughness={0.12}
                        />
                      </mesh>
                    </group>
                  );
                })}
                {/* Billet Lock Nut */}
                <mesh position={[0, 0, -0.095]} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.028, 0.028, 0.035, 6]} />
                  <meshStandardMaterial color="#e9c46a" metalness={0.92} roughness={0.16} />
                </mesh>
              </group>

              {/* Hot Exhaust Turbine Wheel & 10 Inconel Blades (Visible from rear/side!) */}
              <group position={[0, 0, 0.21]} userData={{ thermalZone: "hot_turbine" }}>
                <mesh rotation={[Math.PI / 2, 0, 0]}>
                  <coneGeometry args={[0.135, 0.15, 20]} />
                  <meshStandardMaterial color="#d4906a" metalness={0.85} roughness={0.26} />
                </mesh>
                {bladeIndices.map((bIdx) => {
                  const ang = (bIdx / 10) * Math.PI * 2;
                  return (
                    <group key={`turb-blade-${bIdx}`} rotation={[0, 0, ang]}>
                      <mesh position={[0.09, 0, 0.01]} rotation={[-0.4, -0.22, 0]}>
                        <boxGeometry args={[0.14, 0.014, 0.1]} />
                        <meshStandardMaterial
                          color="#e5a582"
                          metalness={0.86}
                          roughness={0.24}
                        />
                      </mesh>
                    </group>
                  );
                })}
              </group>
            </group>
          </group>
        </group>
      </InteractivePart>

      {/* 2. FRONT-MOUNT INTERCOOLER (FMIC) & HOT/COLD BOOST CHARGE PIPES */}
      <InteractivePart partId="intercooler">
        <group name="intercooler-and-charge-piping">
          {/* Finned Aluminum Bar-and-Plate Intercooler Core */}
          <group position={intercoolerPos}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[1.62, 0.62, 0.18]} />
              <meshStandardMaterial color="#b9c7d6" metalness={0.88} roughness={0.26} />
            </mesh>
            {/* Horizontal Cooling Charge Bars across Intercooler Face */}
            {[-0.22, -0.11, 0, 0.11, 0.22].map((ry, idx) => (
              <mesh key={`ic-fin-${idx}`} position={[0, ry, -0.096]}>
                <boxGeometry args={[1.56, 0.032, 0.015]} />
                <meshStandardMaterial color="#eef4fa" metalness={0.94} roughness={0.14} />
              </mesh>
            ))}
            {/* Left & Right Cast Aluminum End-Tanks */}
            {[-1, 1].map((side) => (
              <mesh
                key={`ic-tank-${side}`}
                position={[side * 0.88, 0, 0]}
                castShadow
              >
                <boxGeometry args={[0.16, 0.6, 0.22]} />
                <meshStandardMaterial color="#cfd9e3" metalness={0.9} roughness={0.2} />
              </mesh>
            ))}
            {/* Coral Silicone Couplers at Intercooler Inlet (+X) & Blue Coupler at Outlet (-X) */}
            <mesh
              position={[turboGeometries.icHalfW + 0.06, 0, 0]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <cylinderGeometry args={[0.106, 0.106, 0.14, 18]} />
              <meshStandardMaterial color="#e76f51" metalness={0.25} roughness={0.55} />
            </mesh>
            <mesh
              position={[-turboGeometries.icHalfW - 0.06, 0, 0]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <cylinderGeometry args={[0.108, 0.108, 0.14, 18]} />
              <meshStandardMaterial color="#38bdf8" metalness={0.25} roughness={0.55} />
            </mesh>
          </group>

          {/* Hot Charge Pipe (Turbo Compressor -> Intercooler +X) */}
          <mesh geometry={turboGeometries.hotChargeGeo} castShadow>
            <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.18} />
          </mesh>

          {/* Cold Charge Pipe (Intercooler -X -> Intake Throttle Body / Carb Bonnet) */}
          <mesh geometry={turboGeometries.coldChargeGeo} castShadow>
            <meshStandardMaterial color="#d8e3ee" metalness={0.93} roughness={0.16} />
          </mesh>
          {/* Upper Silicone Coupler at Throttle Body / Carb Bonnet */}
          <mesh
            position={turboGeometries.intakeTarget}
            rotation={[Math.PI / 2, 0, 0]}
          >
            <cylinderGeometry args={[0.112, 0.112, 0.14, 18]} />
            <meshStandardMaterial color="#38bdf8" metalness={0.25} roughness={0.55} />
          </mesh>
        </group>
      </InteractivePart>
    </group>
  );
}
