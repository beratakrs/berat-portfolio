"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { EngineBankSpec, EngineConfiguration, FuelType } from "app/components/engine-3d/types/engine";
import { getCamLobeRotationZ } from "app/components/engine-3d/engine/kinematics";
import {
  createCamLobeGeometry,
  createHelicalSpringGeometry,
  createSprocketGeometry,
} from "./geometries";
import { InteractivePart } from "./InteractivePart";

export interface BankValvetrainHandles {
  intakeCam: THREE.Group | null;
  exhaustCam: THREE.Group | null;
  intakeValves: Map<number, (THREE.Group | null)[]>;
  intakeSprings: Map<number, (THREE.Mesh | null)[]>;
  exhaustValves: Map<number, (THREE.Group | null)[]>;
  exhaustSprings: Map<number, (THREE.Mesh | null)[]>;
}

interface BankValvetrainProps {
  config: EngineConfiguration;
  bank: EngineBankSpec;
  fuelType: FuelType;
  registerHandles: (bankId: string, handles: BankValvetrainHandles) => void;
}

const VALVE_TILT_RAD = 0.21;
const VALVE_Z_OFFSETS = [-0.155, 0.155];
export const SPRING_REST_HEIGHT = 0.34;

export function BankValvetrain({
  config,
  bank,
  fuelType,
  registerHandles,
}: BankValvetrainProps) {
  const { dimensions, cylinders } = config;
  const { camshaftHeight, camshaftLateralOffset, maxValveLift } = dimensions;

  // On V-engines, 'right' bank (-30°/-45°) mirrors intake to +localX so BOTH banks
  // face their intake ports inward into the central V-valley and exhaust ports outward!
  const inSign = bank.id === "right" ? 1 : -1;
  const exSign = -inSign;
  const intakeTilt = -inSign * VALVE_TILT_RAD;
  const exhaustTilt = -exSign * VALVE_TILT_RAD;

  const bankCylinders = useMemo(
    () => bank.cylinderIndices.map((idx) => cylinders[idx]),
    [bank.cylinderIndices, cylinders]
  );

  const handlesRef = React.useRef<BankValvetrainHandles>({
    intakeCam: null,
    exhaustCam: null,
    intakeValves: new Map(),
    intakeSprings: new Map(),
    exhaustValves: new Map(),
    exhaustSprings: new Map(),
  });

  React.useEffect(() => {
    registerHandles(bank.id, handlesRef.current);
  }, [bank.id, registerHandles]);

  const frontZ = bank.zStart - 0.18;
  const rearZ = bank.zEnd + 0.1;
  const shaftLength = rearZ - frontZ;
  const shaftMidZ = (frontZ + rearZ) * 0.5;

  const { camLobeGeo, camSprocketGeo, springGeo } = useMemo(() => {
    return {
      camLobeGeo: createCamLobeGeometry(0.135, maxValveLift * 0.95, 0.11),
      camSprocketGeo: createSprocketGeometry(0.32, 36, 0.09),
      springGeo: createHelicalSpringGeometry(0.068, SPRING_REST_HEIGHT, 5.5, 0.013),
    };
  }, [maxValveLift]);

  return (
    <group rotation={[0, 0, -bank.angleRad]} name={`valvetrain-bank-${bank.id}`}>
      {/* DOHC CAMSHAFTS & VALVES (Interactive Highlightable Group) */}
      <InteractivePart partId="camshaft_valves">
        {/* INTAKE CAMSHAFT */}
        <group
          position={[inSign * camshaftLateralOffset, camshaftHeight, 0]}
          ref={(el) => {
            handlesRef.current.intakeCam = el;
          }}
        >
          <mesh position={[0, 0, shaftMidZ]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.075, shaftLength, 20]} />
            <meshStandardMaterial color="#b9c6d3" metalness={0.9} roughness={0.2} />
          </mesh>

          <group position={[0, 0, frontZ]}>
            <mesh geometry={camSprocketGeo} castShadow>
              <meshStandardMaterial color="#9ac3e8" metalness={0.93} roughness={0.16} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.095, 0.095, 0.12, 16]} />
              <meshStandardMaterial color="#e9c46a" metalness={0.95} roughness={0.14} />
            </mesh>
          </group>

          {bankCylinders.map((cyl) => {
            const lobeRotZ = getCamLobeRotationZ(cyl.firingAngleDeg, true, intakeTilt);
            return VALVE_Z_OFFSETS.map((dz, vIdx) => (
              <mesh
                key={`int-lobe-${cyl.cylinderNumber}-${vIdx}`}
                geometry={camLobeGeo}
                position={[0, 0, cyl.zPos + dz]}
                rotation={[0, 0, lobeRotZ]}
                castShadow
              >
                <meshStandardMaterial color="#e5ecf4" metalness={0.95} roughness={0.12} />
              </mesh>
            ));
          })}
        </group>

        {/* EXHAUST CAMSHAFT */}
        <group
          position={[exSign * camshaftLateralOffset, camshaftHeight, 0]}
          ref={(el) => {
            handlesRef.current.exhaustCam = el;
          }}
        >
          <mesh position={[0, 0, shaftMidZ]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.075, shaftLength, 20]} />
            <meshStandardMaterial color="#b9c6d3" metalness={0.9} roughness={0.2} />
          </mesh>

          <group position={[0, 0, frontZ]}>
            <mesh geometry={camSprocketGeo} castShadow>
              <meshStandardMaterial color="#e76f51" metalness={0.91} roughness={0.17} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.095, 0.095, 0.12, 16]} />
              <meshStandardMaterial color="#e9c46a" metalness={0.95} roughness={0.14} />
            </mesh>
          </group>

          {bankCylinders.map((cyl) => {
            const lobeRotZ = getCamLobeRotationZ(cyl.firingAngleDeg, false, exhaustTilt);
            return VALVE_Z_OFFSETS.map((dz, vIdx) => (
              <mesh
                key={`exh-lobe-${cyl.cylinderNumber}-${vIdx}`}
                geometry={camLobeGeo}
                position={[0, 0, cyl.zPos + dz]}
                rotation={[0, 0, lobeRotZ]}
                castShadow
              >
                <meshStandardMaterial color="#f0dfd8" metalness={0.94} roughness={0.14} />
              </mesh>
            ));
          })}
        </group>

        {/* POPPET VALVES & SPRINGS */}
        {bankCylinders.map((cyl) => {
          if (!handlesRef.current.intakeValves.has(cyl.index)) {
            handlesRef.current.intakeValves.set(cyl.index, [null, null]);
            handlesRef.current.intakeSprings.set(cyl.index, [null, null]);
            handlesRef.current.exhaustValves.set(cyl.index, [null, null]);
            handlesRef.current.exhaustSprings.set(cyl.index, [null, null]);
          }

          return (
            <group key={`valves-only-${cyl.cylinderNumber}`} position={[0, 0, cyl.zPos]}>
              {/* 2 Intake Valves */}
              {VALVE_Z_OFFSETS.map((dz, vIdx) => (
                <group
                  key={`int-valve-mount-${vIdx}`}
                  position={[inSign * 0.155, 2.33, dz]}
                  rotation={[0, 0, intakeTilt]}
                >
                  <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
                    <torusGeometry args={[0.125, 0.016, 10, 24]} />
                    <meshStandardMaterial color="#5c6f84" metalness={0.85} roughness={0.3} />
                  </mesh>

                  <mesh
                    geometry={springGeo}
                    position={[0, 0.14, 0]}
                    ref={(el) => {
                      const arr = handlesRef.current.intakeSprings.get(cyl.index);
                      if (arr) arr[vIdx] = el;
                    }}
                  >
                    <meshStandardMaterial color="#d2dbe4" metalness={0.9} roughness={0.22} />
                  </mesh>

                  <group
                    ref={(el) => {
                      const arr = handlesRef.current.intakeValves.get(cyl.index);
                      if (arr) arr[vIdx] = el;
                    }}
                  >
                    <mesh position={[0, 0, 0]} castShadow>
                      <cylinderGeometry args={[0.032, 0.132, 0.045, 24]} />
                      <meshStandardMaterial color="#a8cbe8" metalness={0.9} roughness={0.18} />
                    </mesh>
                    <mesh position={[0, 0.25, 0]}>
                      <cylinderGeometry args={[0.021, 0.021, 0.48, 12]} />
                      <meshStandardMaterial color="#e4ecf2" metalness={0.95} roughness={0.12} />
                    </mesh>
                    <mesh position={[0, 0.49, 0]}>
                      <cylinderGeometry args={[0.088, 0.082, 0.055, 20]} />
                      <meshStandardMaterial color="#e9c46a" metalness={0.88} roughness={0.22} />
                    </mesh>
                  </group>
                </group>
              ))}

              {/* 2 Exhaust Valves */}
              {VALVE_Z_OFFSETS.map((dz, vIdx) => (
                <group
                  key={`exh-valve-mount-${vIdx}`}
                  position={[exSign * 0.155, 2.33, dz]}
                  rotation={[0, 0, exhaustTilt]}
                >
                  <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0.015, 0]}>
                    <torusGeometry args={[0.112, 0.016, 10, 24]} />
                    <meshStandardMaterial color="#5c6f84" metalness={0.85} roughness={0.3} />
                  </mesh>

                  <mesh
                    geometry={springGeo}
                    position={[0, 0.14, 0]}
                    ref={(el) => {
                      const arr = handlesRef.current.exhaustSprings.get(cyl.index);
                      if (arr) arr[vIdx] = el;
                    }}
                  >
                    <meshStandardMaterial color="#d2dbe4" metalness={0.9} roughness={0.22} />
                  </mesh>

                  <group
                    ref={(el) => {
                      const arr = handlesRef.current.exhaustValves.get(cyl.index);
                      if (arr) arr[vIdx] = el;
                    }}
                  >
                    <mesh position={[0, 0, 0]} castShadow>
                      <cylinderGeometry args={[0.03, 0.116, 0.045, 24]} />
                      <meshStandardMaterial color="#e78a6e" metalness={0.88} roughness={0.22} />
                    </mesh>
                    <mesh position={[0, 0.25, 0]}>
                      <cylinderGeometry args={[0.021, 0.021, 0.48, 12]} />
                      <meshStandardMaterial color="#e4ecf2" metalness={0.95} roughness={0.12} />
                    </mesh>
                    <mesh position={[0, 0.49, 0]}>
                      <cylinderGeometry args={[0.088, 0.082, 0.055, 20]} />
                      <meshStandardMaterial color="#e76f51" metalness={0.85} roughness={0.24} />
                    </mesh>
                  </group>
                </group>
              ))}
            </group>
          );
        })}
      </InteractivePart>

      {/* IGNITION / DIRECT INJECTION HARDWARE (Separately Highlightable!) */}
      {fuelType === "gasoline" ? (
        <InteractivePart partId="spark_plug">
          {bankCylinders.map((cyl) => (
            <group
              key={`spark-plug-${cyl.cylinderNumber}`}
              position={[0, 2.62, cyl.zPos]}
              name="gasoline-spark-plug"
            >
              <mesh position={[0, 0.34, 0]}>
                <cylinderGeometry args={[0.018, 0.022, 0.07, 12]} />
                <meshStandardMaterial color="#e9c46a" metalness={0.92} roughness={0.18} />
              </mesh>
              <mesh position={[0, 0.18, 0]}>
                <cylinderGeometry args={[0.038, 0.044, 0.26, 18]} />
                <meshStandardMaterial color="#f5f7fa" metalness={0.1} roughness={0.22} />
              </mesh>
              <mesh position={[0, 0.23, 0]}>
                <cylinderGeometry args={[0.041, 0.042, 0.035, 18]} />
                <meshStandardMaterial color="#38bdf8" metalness={0.3} roughness={0.3} />
              </mesh>
              <mesh position={[0, 0.0, 0]}>
                <cylinderGeometry args={[0.062, 0.062, 0.12, 6]} />
                <meshStandardMaterial color="#9fb0c2" metalness={0.88} roughness={0.24} />
              </mesh>
              <mesh position={[0, -0.16, 0]}>
                <cylinderGeometry args={[0.044, 0.044, 0.2, 16]} />
                <meshStandardMaterial color="#687787" metalness={0.86} roughness={0.34} />
              </mesh>
              <mesh position={[0, -0.275, 0]}>
                <cylinderGeometry args={[0.008, 0.012, 0.04, 10]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.95} roughness={0.12} />
              </mesh>
              <mesh position={[0.022, -0.285, 0]}>
                <boxGeometry args={[0.01, 0.045, 0.014]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.25} />
              </mesh>
              <mesh position={[0.01, -0.305, 0]}>
                <boxGeometry args={[0.03, 0.009, 0.014]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.25} />
              </mesh>
            </group>
          ))}
        </InteractivePart>
      ) : (
        <InteractivePart partId="diesel_injector">
          {/* Common-Rail Distribution Pipe */}
          <group position={[inSign * 0.08, 3.09, shaftMidZ]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.036, 0.036, bank.zEnd - bank.zStart - 0.2, 16]} />
              <meshStandardMaterial color="#e9c46a" metalness={0.9} roughness={0.22} />
            </mesh>
          </group>

          {bankCylinders.map((cyl) => (
            <group
              key={`diesel-inj-${cyl.cylinderNumber}`}
              position={[0, 0, cyl.zPos]}
              name="diesel-injector-and-glowplug"
            >
              {/* High-Pressure Common-Rail Injector */}
              <group position={[0, 2.64, 0]}>
                <mesh position={[0, 0.34, 0]} castShadow>
                  <cylinderGeometry args={[0.068, 0.062, 0.17, 20]} />
                  <meshStandardMaterial color="#24344d" metalness={0.75} roughness={0.3} />
                </mesh>
                <mesh
                  position={[inSign * 0.04, 0.43, 0]}
                  rotation={[0, 0, -inSign * 0.45]}
                >
                  <cylinderGeometry args={[0.018, 0.018, 0.12, 12]} />
                  <meshStandardMaterial color="#e9c46a" metalness={0.92} roughness={0.2} />
                </mesh>
                <mesh position={[0, 0.11, 0]} castShadow>
                  <cylinderGeometry args={[0.052, 0.048, 0.3, 20]} />
                  <meshStandardMaterial color="#8fa0b3" metalness={0.9} roughness={0.22} />
                </mesh>
                <mesh position={[0, -0.06, 0]}>
                  <cylinderGeometry args={[0.058, 0.058, 0.03, 18]} />
                  <meshStandardMaterial color="#d97706" metalness={0.88} roughness={0.24} />
                </mesh>
                <mesh position={[0, -0.18, 0]}>
                  <cylinderGeometry args={[0.036, 0.032, 0.22, 16]} />
                  <meshStandardMaterial color="#64748b" metalness={0.88} roughness={0.28} />
                </mesh>
                <mesh position={[0, -0.305, 0]}>
                  <cylinderGeometry args={[0.022, 0.01, 0.045, 14]} />
                  <meshStandardMaterial color="#cbd5e1" metalness={0.95} roughness={0.14} />
                </mesh>
              </group>

              {/* Glow Plug (Kızdırma Bujisi) */}
              <group
                position={[inSign * 0.095, 2.53, 0.075]}
                rotation={[0.14, 0, inSign * 0.32]}
              >
                <mesh position={[0, 0.26, 0]}>
                  <cylinderGeometry args={[0.016, 0.016, 0.08, 10]} />
                  <meshStandardMaterial color="#e9c46a" metalness={0.9} roughness={0.2} />
                </mesh>
                <mesh position={[0, 0.14, 0]}>
                  <cylinderGeometry args={[0.03, 0.03, 0.18, 6]} />
                  <meshStandardMaterial color="#94a3b8" metalness={0.88} roughness={0.25} />
                </mesh>
                <mesh position={[0, -0.03, 0]}>
                  <cylinderGeometry args={[0.018, 0.016, 0.18, 14]} />
                  <meshStandardMaterial color="#64748b" metalness={0.85} roughness={0.3} />
                </mesh>
                <mesh position={[0, -0.155, 0]}>
                  <cylinderGeometry args={[0.013, 0.009, 0.085, 12]} />
                  <meshStandardMaterial
                    color="#ff6b35"
                    emissive="#ff4500"
                    emissiveIntensity={1.6}
                    metalness={0.4}
                    roughness={0.3}
                  />
                </mesh>
              </group>
            </group>
          ))}
        </InteractivePart>
      )}
    </group>
  );
}
