"use client";

import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import {
  CylinderKinematicState,
  CylinderSpec,
  FuelType,
  MechanicalDimensions,
} from "app/components/engine-3d/types/engine";

const PARTICLE_COUNT = 84;

export interface CombustionFXHandles {
  update: (kin: CylinderKinematicState, pistonCrownTopY: number, visible: boolean) => void;
}

interface CombustionChamberFXProps {
  cyl: CylinderSpec;
  dims: MechanicalDimensions;
  fuelType: FuelType;
  registerFXHandles: (cylIndex: number, handles: CombustionFXHandles) => void;
}

/**
 * Generates an in-memory radial soft-glow particle texture (zero external image files).
 */
let cachedParticleTexture: THREE.CanvasTexture | null = null;
function getSoftParticleTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  if (cachedParticleTexture) return cachedParticleTexture;

  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      2,
      size / 2,
      size / 2,
      size / 2
    );
    grad.addColorStop(0, "rgba(255, 255, 255, 1.0)");
    grad.addColorStop(0.35, "rgba(255, 255, 255, 0.72)");
    grad.addColorStop(0.7, "rgba(255, 255, 255, 0.22)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0.0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  cachedParticleTexture = new THREE.CanvasTexture(canvas);
  return cachedParticleTexture;
}

export function CombustionChamberFX({
  cyl,
  dims,
  fuelType,
  registerFXHandles,
}: CombustionChamberFXProps) {
  const { boreRadius, deckHeight } = dims;

  const rootRef = useRef<THREE.Group>(null);
  const gasColumnRef = useRef<THREE.Mesh>(null);
  const sparkGroupRef = useRef<THREE.Group>(null);
  const sparkLightRef = useRef<THREE.PointLight>(null);
  const sprayGroupRef = useRef<THREE.Group>(null);
  const flameDomeRef = useRef<THREE.Mesh>(null);
  const flameLightRef = useRef<THREE.PointLight>(null);
  const pointsRef = useRef<THREE.Points>(null);

  // Deterministic per-particle seeds + mutable typed buffers for zero-GC 60-120 FPS animation
  const { seeds, particleGeometry, particleTexture } = useMemo(() => {
    const seedArr = new Float32Array(PARTICLE_COUNT * 4);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      // Golden-ratio quasi-random sequence for even volumetric distribution
      const u1 = ((i * 0.61803398875) % 1 + 1) % 1;
      const u2 = ((i * 0.38196601125 + 0.17) % 1 + 1) % 1;
      const u3 = ((i * 0.7548776662 + 0.31) % 1 + 1) % 1;
      const u4 = ((i * 0.5698402909 + 0.53) % 1 + 1) % 1;
      seedArr[i * 4 + 0] = Math.sqrt(u1); // radial [0..1]
      seedArr[i * 4 + 1] = u2 * Math.PI * 2; // azimuth [0..2PI]
      seedArr[i * 4 + 2] = u3; // vertical [0..1]
      seedArr[i * 4 + 3] = u4; // stream phase [0..1]
    }

    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const colors = new Float32Array(PARTICLE_COUNT * 3);
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    return {
      seeds: seedArr,
      particleGeometry: geo,
      particleTexture: getSoftParticleTexture(),
    };
  }, []);

  // Multi-jet diesel spray cone directions (6 radial plumes angled into piston Omega bowl)
  const dieselJetAngles = useMemo(() => {
    return [0, 1, 2, 3, 4, 5].map((i) => (i / 6) * Math.PI * 2);
  }, []);

  // Jagged electric spark arc segments for Gasoline Spark Plug
  const sparkArcGeometry = useMemo(() => {
    const pts = [
      new THREE.Vector3(0, 0.018, 0),
      new THREE.Vector3(0.012, 0.004, 0.006),
      new THREE.Vector3(-0.006, -0.008, -0.005),
      new THREE.Vector3(0.014, -0.022, 0.002),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, 12, 0.006, 6, false);
  }, []);

  useEffect(() => {
    const handle: CombustionFXHandles = {
      update(kin, pistonCrownTopY, visible) {
        if (!rootRef.current) return;
        rootRef.current.visible = visible;
        if (!visible) return;

        const chamberTopY = deckHeight + 0.02;
        const chamberHeight = Math.max(0.035, chamberTopY - pistonCrownTopY);
        const chamberMidY = pistonCrownTopY + chamberHeight * 0.5;

        // 1. Update Volumetric In-Cylinder Gas Column
        if (gasColumnRef.current) {
          gasColumnRef.current.position.y = chamberMidY;
          gasColumnRef.current.scale.set(1, chamberHeight, 1);
          const mat = gasColumnRef.current.material as THREE.MeshBasicMaterial;
          mat.color.setRGB(kin.gasColorR, kin.gasColorG, kin.gasColorB);
          mat.opacity = kin.gasOpacity;
        }

        // 2. Gasoline Blue-White Electric Spark Arc at Plug Tip (approaching TDC)
        if (sparkGroupRef.current) {
          const showSpark = fuelType === "gasoline" && kin.sparkIntensity > 0.02;
          sparkGroupRef.current.visible = showSpark;
          if (showSpark) {
            const s = 0.75 + kin.sparkIntensity * 0.75;
            sparkGroupRef.current.scale.set(s, s, s);
            // Rapid electric arc flicker rotation
            sparkGroupRef.current.rotation.y = kin.cycleDeltaDeg * 1.9;
            if (sparkLightRef.current) {
              sparkLightRef.current.intensity = kin.sparkIntensity * 2.8;
            }
          }
        }

        // 3. Diesel High-Pressure Atomized Fuel Spray Plumes (no spark!)
        if (sprayGroupRef.current) {
          const showSpray = fuelType === "diesel" && kin.injectionIntensity > 0.02;
          sprayGroupRef.current.visible = showSpray;
          if (showSpray) {
            const jetScale = 0.35 + kin.injectionIntensity * 0.75;
            sprayGroupRef.current.scale.set(jetScale, jetScale, jetScale);
          }
        }

        // 4. Expanding Flame Front (Gasoline orange-yellow dome vs Diesel reddish-amber compression ignition)
        if (flameDomeRef.current) {
          const showFlame = kin.ignitionIntensity > 0.02;
          flameDomeRef.current.visible = showFlame;
          if (showFlame) {
            const mat = flameDomeRef.current.material as THREE.MeshBasicMaterial;
            if (fuelType === "gasoline") {
              // Bright yellow-white core expanding into vivid orange-red flame front
              mat.color.setRGB(
                1.0,
                0.42 + kin.ignitionIntensity * 0.48,
                0.08 + kin.ignitionIntensity * 0.22
              );
              mat.opacity = kin.ignitionIntensity * 0.85;
            } else {
              // Diesel high-pressure reddish-amber compression ignition glow
              mat.color.setRGB(
                0.98,
                0.24 + kin.ignitionIntensity * 0.34,
                0.03 + kin.ignitionIntensity * 0.06
              );
              mat.opacity = kin.ignitionIntensity * 0.9;
            }

            const radScale = Math.max(0.18, kin.flameRadiusNorm) * boreRadius * 0.95;
            const ySpan = Math.max(0.05, chamberHeight * Math.min(1, kin.flameRadiusNorm * 1.15));
            flameDomeRef.current.position.y = chamberTopY - ySpan * 0.48;
            flameDomeRef.current.scale.set(radScale, ySpan * 0.55, radScale);

            if (flameLightRef.current) {
              flameLightRef.current.intensity = kin.ignitionIntensity * 2.4;
              flameLightRef.current.color.setRGB(
                1.0,
                fuelType === "gasoline" ? 0.58 : 0.38,
                fuelType === "gasoline" ? 0.18 : 0.06
              );
            }
          } else if (flameLightRef.current) {
            flameLightRef.current.intensity = 0;
          }
        }

        // 5. Update In-Cylinder 4-Stroke Swirl & Flow Particle System
        if (pointsRef.current) {
          const posAttr = particleGeometry.getAttribute("position") as THREE.BufferAttribute;
          const colAttr = particleGeometry.getAttribute("color") as THREE.BufferAttribute;
          const posArr = posAttr.array as Float32Array;
          const colArr = colAttr.array as Float32Array;

          const p = kin.phaseProgress;
          const maxR = boreRadius * 0.88;
          const inSign = cyl.bank === "right" ? 1 : -1;
          const exSign = -inSign;

          for (let i = 0; i < PARTICLE_COUNT; i++) {
            const rSeed = seeds[i * 4 + 0];
            const aSeed = seeds[i * 4 + 1];
            const hSeed = seeds[i * 4 + 2];
            const fSeed = seeds[i * 4 + 3];

            let px = 0;
            let py = chamberMidY;
            let pz = 0;
            let cr = kin.gasColorR;
            let cg = kin.gasColorG;
            let cb = kin.gasColorB;

            if (kin.strokePhase === "intake") {
              // Cool blue mist streaming from intake valve swirling down into cylinder
              const streamT = (fSeed + p * 1.45) % 1;
              const swirlAng = aSeed + p * 5.2 + streamT * 3.0;
              const swirlR = rSeed * maxR * (0.28 + 0.72 * streamT);
              const intakeBiasX = inSign * 0.15 * (1 - streamT);
              px = intakeBiasX + Math.cos(swirlAng) * swirlR * 0.85;
              pz = Math.sin(swirlAng) * swirlR * 0.85;
              py = chamberTopY - streamT * chamberHeight * 0.94;

              // Cool light-blue / cyan mist tint variation
              cr = 0.32 + fSeed * 0.22;
              cg = 0.78 + fSeed * 0.18;
              cb = 0.98;
            } else if (kin.strokePhase === "compression") {
              // Trapped mist condensing & accelerating swirl as piston compresses upward;
              // color shifts blue -> warm pale yellow (or hot amber in diesel)
              const swirlSpeed = 4.0 + p * 6.5;
              const swirlAng = aSeed + p * swirlSpeed;
              const rad = rSeed * maxR * (0.95 - p * 0.12);
              px = Math.cos(swirlAng) * rad;
              pz = Math.sin(swirlAng) * rad;
              py = pistonCrownTopY + 0.015 + hSeed * (chamberHeight - 0.025);

              const glowBoost = fSeed * 0.12;
              cr = Math.min(1, kin.gasColorR + glowBoost);
              cg = Math.min(1, kin.gasColorG + glowBoost * 0.8);
              cb = kin.gasColorB;
            } else if (kin.strokePhase === "power") {
              // Turbulent hot orange-red combustion embers & expanding gas
              const swirlAng = aSeed + p * 7.5;
              const expandT = Math.min(1, hSeed * (0.35 + p * 0.95));
              const rad = rSeed * maxR * Math.min(1, 0.35 + kin.flameRadiusNorm * 0.65);
              px = Math.cos(swirlAng) * rad;
              pz = Math.sin(swirlAng) * rad;
              py = chamberTopY - 0.015 - expandT * (chamberHeight - 0.025);

              if (p < 0.45) {
                // Bright glowing yellow-orange / amber-red sparks
                const hot = 1 - p / 0.45;
                cr = 1.0;
                cg = (fuelType === "gasoline" ? 0.45 : 0.28) + fSeed * 0.42 * hot;
                cb = (fuelType === "gasoline" ? 0.12 : 0.04) * hot;
              } else {
                // Cooling into smoky grey embers
                cr = kin.gasColorR + fSeed * 0.12;
                cg = kin.gasColorG + fSeed * 0.08;
                cb = kin.gasColorB + fSeed * 0.08;
              }
            } else {
              // EXHAUST: Dark charcoal/gunmetal smoke swept upward and expelled out the open exhaust valve
              const streamT = (fSeed + p * 1.35) % 1;
              if (streamT > 0.72 && kin.exhaustValveLift > 0.12) {
                const outT = (streamT - 0.72) / 0.28;
                const zPort = i % 2 === 0 ? -0.155 : 0.155;
                px = exSign * (0.155 + outT * 0.34);
                py = chamberTopY + outT * 0.22;
                pz = zPort + (rSeed - 0.5) * 0.11;
              } else {
                const inT = streamT / 0.72;
                const swirlAng = aSeed + p * 3.5;
                const rad = rSeed * maxR * (1 - inT * 0.35);
                px = Math.cos(swirlAng) * rad + exSign * inT * 0.1;
                pz = Math.sin(swirlAng) * rad;
                py = pistonCrownTopY + 0.015 + inT * (chamberHeight - 0.02);
              }
              // Dark charcoal / fume grey
              const shade = (fuelType === "diesel" ? 0.22 : 0.3) + fSeed * 0.16;
              cr = shade;
              cg = shade * 1.03;
              cb = shade * 1.08;
            }

            posArr[i * 3 + 0] = px;
            posArr[i * 3 + 1] = py;
            posArr[i * 3 + 2] = pz;

            colArr[i * 3 + 0] = cr;
            colArr[i * 3 + 1] = cg;
            colArr[i * 3 + 2] = cb;
          }

          posAttr.needsUpdate = true;
          colAttr.needsUpdate = true;

          const pMat = pointsRef.current.material as THREE.PointsMaterial;
          pMat.size =
            kin.strokePhase === "power" && kin.phaseProgress < 0.35
              ? 0.075
              : kin.strokePhase === "exhaust"
                ? 0.085
                : 0.065;
          pMat.opacity = kin.strokePhase === "exhaust" ? 0.78 : 0.86;
        }
      },
    };

    registerFXHandles(cyl.index, handle);
  }, [
    boreRadius,
    cyl.index,
    deckHeight,
    fuelType,
    particleGeometry,
    registerFXHandles,
    seeds,
  ]);

  return (
    <group
      ref={rootRef}
      rotation={[0, 0, -cyl.bankAngleRad]}
      position={[0, 0, cyl.zPos]}
      name={`combustion-fx-cyl-${cyl.cylinderNumber}`}
    >
      {/* 1. Dynamic Volumetric Gas Column (raycast disabled so pistons/valves can be hovered cleanly) */}
      <mesh ref={gasColumnRef} renderOrder={2} raycast={() => null}>
        <cylinderGeometry args={[boreRadius * 0.955, boreRadius * 0.955, 1, 28]} />
        <meshBasicMaterial
          color="#38bdf8"
          transparent
          opacity={0.25}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* 2. In-Cylinder 4-Stroke Swirl & Smoke Particle Cloud */}
      <points
        ref={pointsRef}
        geometry={particleGeometry}
        renderOrder={3}
        raycast={() => null}
      >
        <pointsMaterial
          size={0.068}
          vertexColors
          transparent
          opacity={0.85}
          depthWrite={false}
          map={particleTexture ?? undefined}
          alphaTest={0.02}
          sizeAttenuation
        />
      </points>

      {/* 3. GASOLINE (OTTO): Blue-White Electric Spark Arc at Spark Plug Tip */}
      <group
        ref={sparkGroupRef}
        position={[0, deckHeight + 0.045, 0]}
        visible={false}
        renderOrder={5}
      >
        {/* Blinding white-cyan plasma core */}
        <mesh>
          <sphereGeometry args={[0.036, 12, 12]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.072, 12, 12]} />
          <meshBasicMaterial
            color="#38bdf8"
            transparent
            opacity={0.78}
            depthWrite={false}
          />
        </mesh>
        {/* Jagged electric lightning arc */}
        <mesh geometry={sparkArcGeometry}>
          <meshBasicMaterial color="#bae6fd" />
        </mesh>
        <pointLight
          ref={sparkLightRef}
          color="#7dd3fc"
          intensity={0}
          distance={1.6}
          decay={2}
        />
      </group>

      {/* 4. DIESEL: 6-Hole Atomized High-Pressure Fuel Spray Jets from Central Nozzle */}
      <group
        ref={sprayGroupRef}
        position={[0, deckHeight + 0.035, 0]}
        visible={false}
        renderOrder={4}
      >
        {dieselJetAngles.map((ang, idx) => (
          <group key={`jet-${idx}`} rotation={[0, ang, 0]}>
            {/* Tilted conical atomized fuel plume shooting outward & downward at 58° */}
            <mesh position={[0.11, -0.065, 0]} rotation={[0, 0, Math.PI * 0.34]}>
              <coneGeometry args={[0.032, 0.24, 10, 1, true]} />
              <meshBasicMaterial
                color="#fef08a"
                transparent
                opacity={0.62}
                depthWrite={false}
                side={THREE.DoubleSide}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* 5. Expanding Flame Front Sphere/Dome + Dynamic Chamber Illumination */}
      <mesh ref={flameDomeRef} visible={false} renderOrder={4}>
        <sphereGeometry args={[1, 22, 16]} />
        <meshBasicMaterial
          color="#ff8c1a"
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>
      <pointLight
        ref={flameLightRef}
        position={[0, deckHeight - 0.08, 0]}
        color="#ff7b29"
        intensity={0}
        distance={1.9}
        decay={2}
      />
    </group>
  );
}
