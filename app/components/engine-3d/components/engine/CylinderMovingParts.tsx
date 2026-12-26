"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { CylinderSpec, FuelType, MechanicalDimensions } from "app/components/engine-3d/types/engine";
import { FUEL_PROFILES } from "app/components/engine-3d/engine/kinematics";
import {
  createConRodBeamGeometry,
  createPistonCrownLatheGeometry,
} from "./geometries";

export interface CylinderKinematicHandles {
  conRod: THREE.Group | null;
  piston: THREE.Group | null;
}

interface CylinderMovingPartsProps {
  cyl: CylinderSpec;
  dims: MechanicalDimensions;
  fuelType: FuelType;
  isSharedPin: boolean;
  registerHandles: (cylIndex: number, handles: CylinderKinematicHandles) => void;
}

export function CylinderMovingParts({
  cyl,
  dims,
  fuelType,
  isSharedPin,
  registerHandles,
}: CylinderMovingPartsProps) {
  const {
    boreRadius,
    conRodLength,
    pistonCrownHeight,
    pistonSkirtDepth,
    crankPinRadius,
  } = dims;

  const isDiesel = fuelType === "diesel";
  const effectiveCrownHeight =
    pistonCrownHeight + FUEL_PROFILES[fuelType].crownHeightOffset;

  const handlesRef = React.useRef<CylinderKinematicHandles>({
    conRod: null,
    piston: null,
  });

  React.useEffect(() => {
    registerHandles(cyl.index, handlesRef.current);
  }, [cyl.index, registerHandles]);

  const rodWidth = isSharedPin ? 0.3 : 0.34;
  const bigEndOuterR = crankPinRadius + 0.085;
  const smallEndOuterR = 0.145;

  const { rodBeamGeo, pistonLatheGeo } = useMemo(() => {
    return {
      rodBeamGeo: createConRodBeamGeometry(
        conRodLength,
        bigEndOuterR,
        smallEndOuterR,
        rodWidth * 0.72
      ),
      pistonLatheGeo: createPistonCrownLatheGeometry(
        boreRadius,
        effectiveCrownHeight,
        pistonSkirtDepth,
        isDiesel
      ),
    };
  }, [
    conRodLength,
    bigEndOuterR,
    smallEndOuterR,
    rodWidth,
    boreRadius,
    effectiveCrownHeight,
    pistonSkirtDepth,
    isDiesel,
  ]);

  const g1Y = effectiveCrownHeight - 0.0675;
  const g2Y = effectiveCrownHeight - 0.1225;
  const g3Y = effectiveCrownHeight - 0.1825;
  const ringR = boreRadius * 0.972;

  return (
    <group name={`moving-assembly-cyl-${cyl.cylinderNumber}`}>
      {/* CONNECTING ROD (Origin at big-end center; small-end at local +Y = conRodLength) */}
      <group
        userData={{ thermalZone: "warm_crank" }}
        ref={(el) => {
          handlesRef.current.conRod = el;
        }}
      >
        <mesh geometry={rodBeamGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#b4c2d1" metalness={0.92} roughness={0.19} />
        </mesh>

        <mesh position={[0, conRodLength * 0.52, 0]} castShadow>
          <boxGeometry args={[0.095, conRodLength * 0.56, rodWidth * 0.84]} />
          <meshStandardMaterial color="#8999aa" metalness={0.88} roughness={0.26} />
        </mesh>

        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[bigEndOuterR, bigEndOuterR, rodWidth, 32]} />
          <meshStandardMaterial color="#a8b7c7" metalness={0.92} roughness={0.19} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry
            args={[crankPinRadius + 0.014, crankPinRadius + 0.014, rodWidth + 0.008, 28]}
          />
          <meshStandardMaterial color="#d49b54" metalness={0.88} roughness={0.22} />
        </mesh>

        {[-1, 1].map((side) => (
          <group key={`cap-bolt-${side}`} position={[side * (bigEndOuterR * 0.92), 0, 0]}>
            <mesh>
              <boxGeometry args={[0.085, 0.24, rodWidth * 0.78]} />
              <meshStandardMaterial color="#8796a6" metalness={0.85} roughness={0.3} />
            </mesh>
            <mesh position={[0, -0.13, 0]}>
              <cylinderGeometry args={[0.028, 0.028, 0.06, 6]} />
              <meshStandardMaterial color="#e9c46a" metalness={0.92} roughness={0.18} />
            </mesh>
          </group>
        ))}

        <group position={[0, conRodLength, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[smallEndOuterR, smallEndOuterR, rodWidth * 0.88, 28]} />
            <meshStandardMaterial color="#9fb0c1" metalness={0.86} roughness={0.26} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.104, 0.104, rodWidth * 0.92, 24]} />
            <meshStandardMaterial color="#e9c46a" metalness={0.88} roughness={0.22} />
          </mesh>
        </group>
      </group>

      {/* PISTON (Origin at wrist-pin center; tilted along cylinder bore angle) */}
      <group
        rotation={[0, 0, -cyl.bankAngleRad]}
        ref={(el) => {
          handlesRef.current.piston = el;
        }}
      >
        <mesh geometry={pistonLatheGeo} castShadow receiveShadow>
          <meshStandardMaterial
            color={isDiesel ? "#dce5ef" : "#e6eef6"}
            metalness={0.95}
            roughness={0.13}
            side={THREE.DoubleSide}
          />
        </mesh>

        {/* Top Compression Ring */}
        <mesh position={[0, g1Y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[ringR, 0.011, 10, 36]} />
          <meshStandardMaterial color="#f2f6fa" metalness={0.96} roughness={0.08} />
        </mesh>

        {/* Second Scraper Ring */}
        <mesh position={[0, g2Y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[ringR, 0.011, 10, 36]} />
          <meshStandardMaterial color="#2a394a" metalness={0.85} roughness={0.3} />
        </mesh>

        {/* Third Oil-Control Ring */}
        <mesh position={[0, g3Y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[ringR, 0.013, 10, 36]} />
          <meshStandardMaterial color="#e9c46a" metalness={0.9} roughness={0.2} />
        </mesh>

        {/* Hardened Steel Piston Wrist Pin + Circlips */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.092, 0.092, boreRadius * 1.66, 24]} />
          <meshStandardMaterial color="#eef3f8" metalness={0.96} roughness={0.1} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.052, 0.052, boreRadius * 1.68, 16]} />
          <meshStandardMaterial color="#24344d" metalness={0.6} roughness={0.5} />
        </mesh>
        {[-1, 1].map((end) => (
          <mesh key={`clip-${end}`} position={[0, 0, end * (boreRadius * 0.83)]}>
            <torusGeometry args={[0.088, 0.008, 8, 24]} />
            <meshStandardMaterial color="#e76f51" metalness={0.85} roughness={0.25} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
