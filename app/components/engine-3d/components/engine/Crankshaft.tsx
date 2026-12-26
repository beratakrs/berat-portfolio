"use client";

import React, { forwardRef, useMemo } from "react";
import * as THREE from "three";
import { EngineConfiguration } from "app/components/engine-3d/types/engine";
import {
  createCrankWebGeometry,
  createFlyingWebGeometry,
  createSprocketGeometry,
} from "./geometries";

interface CrankshaftProps {
  config: EngineConfiguration;
}

export const Crankshaft = forwardRef<THREE.Group, CrankshaftProps>(function Crankshaft(
  { config },
  ref
) {
  const { dimensions, mainBearings, crankPins, crankWebs } = config;
  const { crankRadius, mainJournalRadius, crankPinRadius } = dimensions;

  const firstZ = mainBearings[0]?.zPos ?? -2;
  const lastZ = mainBearings[mainBearings.length - 1]?.zPos ?? 2;
  const frontNoseZ = firstZ - 0.36;
  const rearFlangeZ = lastZ + 0.34;

  const { standardWebGeo, flyingWebGeos, crankSprocketGeo, flywheelRingGeo } = useMemo(() => {
    const stdThickness = crankWebs.find((w) => !w.isFlyingWeb)?.thickness ?? 0.14;
    const stdGeo = createCrankWebGeometry(crankRadius, stdThickness, crankPinRadius);

    const flyMap = new Map<number, THREE.ExtrudeGeometry>();
    crankWebs.forEach((w, idx) => {
      if (w.isFlyingWeb && w.angleA !== undefined && w.angleB !== undefined) {
        flyMap.set(
          idx,
          createFlyingWebGeometry(crankRadius, w.thickness, w.angleA, w.angleB, crankPinRadius)
        );
      }
    });

    const sprocket = createSprocketGeometry(0.27, 18, 0.1);
    const flywheelGear = createSprocketGeometry(0.92, 54, 0.09);

    return {
      standardWebGeo: stdGeo,
      flyingWebGeos: flyMap,
      crankSprocketGeo: sprocket,
      flywheelRingGeo: flywheelGear,
    };
  }, [crankRadius, crankPinRadius, crankWebs]);

  return (
    <group ref={ref} name="crankshaft-group">
      {/* Continuous central forged steel spine through main journals */}
      <mesh
        position={[0, 0, (frontNoseZ + rearFlangeZ) * 0.5]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
        receiveShadow
      >
        <cylinderGeometry
          args={[
            mainJournalRadius * 0.86,
            mainJournalRadius * 0.86,
            rearFlangeZ - frontNoseZ,
            28,
          ]}
        />
        <meshStandardMaterial color="#adb9c7" metalness={0.93} roughness={0.2} />
      </mesh>

      {/* Precision-ground Main Journals */}
      {mainBearings.map((mb, idx) => (
        <mesh
          key={`main-${idx}`}
          position={[0, 0, mb.zPos]}
          rotation={[Math.PI / 2, 0, 0]}
          castShadow
          receiveShadow
        >
          <cylinderGeometry args={[mainJournalRadius, mainJournalRadius, mb.width, 32]} />
          <meshStandardMaterial color="#f0f5fa" metalness={0.98} roughness={0.07} />
        </mesh>
      ))}

      {/* Crankpins (Rod Journals) with oil feed gallery holes */}
      {crankPins.map((pin, idx) => {
        const px = crankRadius * Math.sin(pin.angleRad);
        const py = crankRadius * Math.cos(pin.angleRad);
        return (
          <group key={`pin-${idx}`} position={[px, py, pin.zPos]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[crankPinRadius, crankPinRadius, pin.width, 32]} />
              <meshStandardMaterial color="#f2f6fb" metalness={0.98} roughness={0.07} />
            </mesh>
            {/* Cross-drilled lubrication oil port */}
            <mesh rotation={[0, 0, -pin.angleRad]}>
              <cylinderGeometry args={[0.022, 0.022, crankPinRadius * 2.03, 12]} />
              <meshStandardMaterial color="#1b263b" metalness={0.4} roughness={0.7} />
            </mesh>
          </group>
        );
      })}

      {/* Counterweights & Flying Webs */}
      {crankWebs.map((web, idx) => {
        if (web.isFlyingWeb) {
          const flyGeo = flyingWebGeos.get(idx);
          if (!flyGeo) return null;
          return (
            <mesh
              key={`web-${idx}`}
              geometry={flyGeo}
              position={[0, 0, web.zPos]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial color="#8d9dad" metalness={0.9} roughness={0.24} />
            </mesh>
          );
        }
        return (
          <mesh
            key={`web-${idx}`}
            geometry={standardWebGeo}
            position={[0, 0, web.zPos]}
            rotation={[0, 0, -web.pinAngleRad]}
            castShadow
            receiveShadow
          >
            <meshStandardMaterial color="#94a3b5" metalness={0.91} roughness={0.23} />
          </mesh>
        );
      })}

      {/* Front Crank Timing Sprocket & Harmonic Balancer Pulley */}
      <group position={[0, 0, frontNoseZ]}>
        <mesh geometry={crankSprocketGeo} position={[0, 0, 0.14]} castShadow>
          <meshStandardMaterial color="#d8e2ec" metalness={0.95} roughness={0.14} />
        </mesh>
        {/* Multi-ribbed serpentine damper pulley */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.04]} castShadow>
          <cylinderGeometry args={[0.42, 0.42, 0.16, 36]} />
          <meshStandardMaterial color="#2c3e55" metalness={0.72} roughness={0.35} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.04]}>
          <cylinderGeometry args={[0.31, 0.31, 0.18, 28]} />
          <meshStandardMaterial color="#e9c46a" metalness={0.85} roughness={0.24} />
        </mesh>
        {/* TDC timing mark on harmonic damper */}
        <mesh position={[0, 0.37, -0.13]}>
          <boxGeometry args={[0.035, 0.1, 0.02]} />
          <meshStandardMaterial color="#e76f51" emissive="#e76f51" emissiveIntensity={0.35} />
        </mesh>
      </group>

      {/* Rear Flywheel & Starter Ring Gear */}
      <group position={[0, 0, rearFlangeZ]}>
        <mesh geometry={flywheelRingGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#6e7d8d" metalness={0.86} roughness={0.3} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.84, 0.84, 0.12, 44]} />
          <meshStandardMaterial color="#96a4b3" metalness={0.88} roughness={0.24} />
        </mesh>
        {/* Gold flywheel clutch bolts */}
        {[0, 1, 2, 3, 4, 5].map((b) => {
          const ang = (b / 6) * Math.PI * 2;
          return (
            <mesh
              key={`fw-bolt-${b}`}
              position={[Math.cos(ang) * 0.32, Math.sin(ang) * 0.32, 0.07]}
              rotation={[Math.PI / 2, 0, 0]}
            >
              <cylinderGeometry args={[0.032, 0.032, 0.04, 6]} />
              <meshStandardMaterial color="#e9c46a" metalness={0.9} roughness={0.2} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
});
