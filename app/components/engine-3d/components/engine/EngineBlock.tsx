"use client";

import React, { useMemo } from "react";
import * as THREE from "three";
import { BlockViewMode, EngineConfiguration } from "app/components/engine-3d/types/engine";

interface EngineBlockProps {
  config: EngineConfiguration;
  viewMode: BlockViewMode;
}

/**
 * Creates a cast-aluminum cylinder bank block with precision-bored cylinder holes!
 * Extruded along local Y (from bore bottom y=0.78 up to deckHeight=2.28).
 */
function createBoredBankGeometry(
  blockWidthX: number,
  zStart: number,
  zEnd: number,
  cylinderZPositions: number[],
  boreOuterRadius: number,
  height: number,
  cutawayFrontHalf: boolean
): THREE.ExtrudeGeometry {
  const halfX = blockWidthX * 0.5;
  // In THREE.Shape (x, y) -> after rotateX(-PI/2), shapeX = localX, shapeY = -localZ!
  // Let's build in (x, z) and map cleanly: if we rotateX(PI/2), (x, y_shape, z_extrude) -> (x, -z_extrude, y_shape).
  // Even simpler: rotateX(-PI/2) maps (x, y_shape, z_extrude) -> (x, z_extrude, -y_shape), so y_shape = -z!
  const sZStart = -zEnd;
  const sZEnd = -zStart;

  const shape = new THREE.Shape();
  // In cutaway mode, slice away the +X or -X outer wall partially? Wait:
  // Slicing the -X half (or +X front-facing half) exposes the cylinder liners!
  // Even better: in cutaway mode, keep the rear half of the block wall and cutaway the front-facing side!
  const xMin = cutawayFrontHalf ? -halfX : -halfX;
  const xMax = cutawayFrontHalf ? 0.0 : halfX;

  const rCorner = 0.09;
  shape.moveTo(xMin + rCorner, sZStart);
  shape.lineTo(xMax - rCorner, sZStart);
  shape.quadraticCurveTo(xMax, sZStart, xMax, sZStart + rCorner);
  shape.lineTo(xMax, sZEnd - rCorner);
  shape.quadraticCurveTo(xMax, sZEnd, xMax - rCorner, sZEnd);
  shape.lineTo(xMin + rCorner, sZEnd);
  shape.quadraticCurveTo(xMin, sZEnd, xMin, sZEnd - rCorner);
  shape.lineTo(xMin, sZStart + rCorner);
  shape.quadraticCurveTo(xMin, sZStart, xMin + rCorner, sZStart);
  shape.closePath();

  if (!cutawayFrontHalf) {
    // Full solid block: punch circular cylinder bores cleanly through the casting
    cylinderZPositions.forEach((cz) => {
      const hole = new THREE.Path();
      hole.absarc(0, -cz, boreOuterRadius, 0, Math.PI * 2, true);
      shape.holes.push(hole);
    });
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 32,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function EngineBlock({ config, viewMode }: EngineBlockProps) {
  const { dimensions, cylinders, banks, mainBearings } = config;
  const { boreRadius, deckHeight, camshaftHeight } = dimensions;

  const firstMainZ = mainBearings[0]?.zPos ?? -2;
  const lastMainZ = mainBearings[mainBearings.length - 1]?.zPos ?? 2;
  const crankcaseLength = lastMainZ - firstMainZ + 0.52;
  const crankcaseMidZ = (firstMainZ + lastMainZ) * 0.5;

  const linerBottomY = 0.8;
  const linerHeight = deckHeight - linerBottomY;
  const linerMidY = (deckHeight + linerBottomY) * 0.5;

  const solidBlockGeos = useMemo(() => {
    return banks.map((bank) => {
      const cylZs = bank.cylinderIndices.map((idx) => cylinders[idx].zPos);
      return createBoredBankGeometry(
        boreRadius * 2.55,
        bank.zStart,
        bank.zEnd,
        cylZs,
        boreRadius + 0.042,
        linerHeight,
        false
      );
    });
  }, [banks, cylinders, boreRadius, linerHeight]);

  // HIDDEN MODE: Only ultra-clean technical wireframe bore rings so moving parts take 100% spotlight
  if (viewMode === "hidden") {
    return (
      <group name="engine-block-hidden-guides">
        {cylinders.map((cyl) => (
          <group
            key={`guide-${cyl.cylinderNumber}`}
            rotation={[0, 0, -cyl.bankAngleRad]}
            position={[0, 0, cyl.zPos]}
          >
            {/* Subtle top TDC & bottom BDC technical rings */}
            <mesh position={[0, deckHeight - 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[boreRadius + 0.015, 0.008, 8, 36]} />
              <meshStandardMaterial
                color="#415a77"
                transparent
                opacity={0.45}
                metalness={0.5}
                roughness={0.4}
              />
            </mesh>
            <mesh position={[0, linerBottomY, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[boreRadius + 0.015, 0.006, 8, 36]} />
              <meshStandardMaterial
                color="#415a77"
                transparent
                opacity={0.3}
                metalness={0.5}
                roughness={0.4}
              />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  const isCutaway = viewMode === "cutaway";

  return (
    <group name={`engine-block-${viewMode}`}>
      {/* PER-CYLINDER HONED SLEEVE LINERS */}
      {cylinders.map((cyl) => {
        // For cutaway: open the outward-facing 195° arc so every piston & ring is razor sharp!
        // For inline/right bank (-angle or 0), open +X front half; for left bank (+angle), open +X outer side
        const isRightTilt = cyl.bankAngleDeg < 0;
        const thetaStart = isCutaway ? (isRightTilt ? 0.15 : Math.PI + 0.15) : 0;
        const thetaLength = isCutaway ? Math.PI * 0.92 : Math.PI * 2;

        return (
          <group
            key={`liner-${cyl.cylinderNumber}`}
            rotation={[0, 0, -cyl.bankAngleRad]}
            position={[0, 0, cyl.zPos]}
          >
            {/* Cast-iron / Nikasil Rear Cutaway Cylinder Sleeve */}
            <mesh position={[0, linerMidY, 0]}>
              <cylinderGeometry
                args={[
                  boreRadius + 0.036,
                  boreRadius + 0.036,
                  linerHeight,
                  36,
                  1,
                  true,
                  thetaStart,
                  thetaLength,
                ]}
              />
              <meshStandardMaterial
                color="#73869c"
                metalness={0.82}
                roughness={0.28}
                side={THREE.DoubleSide}
              />
            </mesh>

            {/* Cutaway section edge highlight (machined cross-section face - pass-through raycast so pistons remain hoverable!) */}
            {isCutaway && (
              <mesh position={[0, linerMidY, 0]} raycast={() => null}>
                <cylinderGeometry
                  args={[
                    boreRadius + 0.006,
                    boreRadius + 0.006,
                    linerHeight,
                    36,
                    1,
                    true,
                    0,
                    Math.PI * 2,
                  ]}
                />
                <meshPhysicalMaterial
                  color="#9ec5e8"
                  transparent
                  opacity={0.14}
                  roughness={0.12}
                  metalness={0.1}
                  depthWrite={false}
                  side={THREE.DoubleSide}
                />
              </mesh>
            )}

            {/* Upper Deck Sealing Ring (Head Gasket Fire Ring) */}
            <mesh position={[0, deckHeight, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[boreRadius + 0.024, 0.014, 10, 36]} />
              <meshStandardMaterial color="#e9c46a" metalness={0.88} roughness={0.25} />
            </mesh>
          </group>
        );
      })}

      {/* PER-BANK BLOCK CASTING, CYLINDER HEAD & DOHC VALVE COVER */}
      {banks.map((bank, bIdx) => {
        const bankLength = bank.zEnd - bank.zStart;
        const bankMidZ = (bank.zStart + bank.zEnd) * 0.5;
        const blockWidth = boreRadius * 2.55;
        // Which side faces outward for cutaway?
        const cutawaySign = bank.angleDeg >= 0 ? -1 : 1;

        return (
          <group
            key={`bank-housing-${bank.id}`}
            rotation={[0, 0, -bank.angleRad]}
            name={`housing-${bank.id}`}
          >
            {isCutaway ? (
              <>
                {/* Architectural Cutaway Block Casting (raycast pass-through on translucent shells so inner parts highlight cleanly) */}
                <mesh
                  position={[cutawaySign * (blockWidth * 0.27), linerMidY, bankMidZ]}
                  raycast={() => null}
                >
                  <boxGeometry args={[blockWidth * 0.44, linerHeight, bankLength]} />
                  <meshPhysicalMaterial
                    color="#394f68"
                    metalness={0.55}
                    roughness={0.32}
                    transparent
                    opacity={0.34}
                    depthWrite={false}
                  />
                </mesh>

                {/* Deck Plate Flange (Cutaway) */}
                <mesh position={[0, deckHeight + 0.03, bankMidZ]} raycast={() => null}>
                  <boxGeometry args={[blockWidth * 1.06, 0.06, bankLength + 0.08]} />
                  <meshPhysicalMaterial
                    color="#4f6580"
                    metalness={0.65}
                    roughness={0.3}
                    transparent
                    opacity={0.42}
                    depthWrite={false}
                  />
                </mesh>

                {/* Translucent Cutaway DOHC Cylinder Head & Cam Gallery */}
                <mesh
                  position={[0, (deckHeight + camshaftHeight + 0.16) * 0.5, bankMidZ]}
                  raycast={() => null}
                >
                  <boxGeometry
                    args={[
                      blockWidth * 1.12,
                      camshaftHeight - deckHeight + 0.22,
                      bankLength + 0.06,
                    ]}
                  />
                  <meshPhysicalMaterial
                    color="#415a77"
                    metalness={0.35}
                    roughness={0.25}
                    transparent
                    opacity={0.2}
                    depthWrite={false}
                  />
                </mesh>

                {/* Cutaway Ribbed Valve Cover Strip (leaves cams & springs visible!) */}
                <mesh
                  position={[
                    cutawaySign * (blockWidth * 0.28),
                    camshaftHeight + 0.25,
                    bankMidZ,
                  ]}
                >
                  <boxGeometry args={[blockWidth * 0.48, 0.12, bankLength + 0.04]} />
                  <meshStandardMaterial
                    color="#2b3d57"
                    metalness={0.65}
                    roughness={0.32}
                    transparent
                    opacity={0.72}
                  />
                </mesh>
                {/* Performance Accent Stripe on Cutaway Cam Cover */}
                <mesh
                  position={[
                    cutawaySign * (blockWidth * 0.28),
                    camshaftHeight + 0.315,
                    bankMidZ,
                  ]}
                >
                  <boxGeometry args={[0.07, 0.02, bankLength * 0.92]} />
                  <meshStandardMaterial color="#e76f51" metalness={0.7} roughness={0.28} />
                </mesh>
              </>
            ) : (
              <>
                {/* SOLID MODE: Full Sand-Cast Aluminum Engine Block */}
                <mesh
                  geometry={solidBlockGeos[bIdx]}
                  position={[0, linerBottomY, 0]}
                  castShadow
                  receiveShadow
                >
                  <meshStandardMaterial color="#586b80" metalness={0.78} roughness={0.36} />
                </mesh>

                {/* Solid Cylinder Head */}
                <mesh
                  position={[0, (deckHeight + camshaftHeight + 0.06) * 0.5, bankMidZ]}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry
                    args={[
                      blockWidth * 1.14,
                      camshaftHeight - deckHeight + 0.08,
                      bankLength + 0.08,
                    ]}
                  />
                  <meshStandardMaterial color="#677b91" metalness={0.8} roughness={0.32} />
                </mesh>

                {/* Solid DOHC Valve Cover with Performance Coral & Gold Trim */}
                <mesh
                  position={[0, camshaftHeight + 0.2, bankMidZ]}
                  castShadow
                  receiveShadow
                >
                  <boxGeometry args={[blockWidth * 1.08, 0.24, bankLength + 0.06]} />
                  <meshStandardMaterial color="#24344d" metalness={0.62} roughness={0.35} />
                </mesh>
                <mesh position={[-0.26, camshaftHeight + 0.33, bankMidZ]} castShadow>
                  <boxGeometry args={[0.24, 0.04, bankLength * 0.94]} />
                  <meshStandardMaterial color="#e76f51" metalness={0.72} roughness={0.28} />
                </mesh>
                <mesh position={[0.26, camshaftHeight + 0.33, bankMidZ]} castShadow>
                  <boxGeometry args={[0.24, 0.04, bankLength * 0.94]} />
                  <meshStandardMaterial color="#e9c46a" metalness={0.82} roughness={0.24} />
                </mesh>
              </>
            )}
          </group>
        );
      })}

      {/* MAIN BEARING CAPS / SADDLES & LOWER CRANKCASE SKIRT */}
      {mainBearings.map((mb, idx) => (
        <group key={`bearing-cap-${idx}`} position={[0, -0.22, mb.zPos]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.76, 0.34, mb.width * 0.92]} />
            <meshStandardMaterial
              color="#4f6378"
              metalness={0.78}
              roughness={0.36}
              transparent={isCutaway}
              opacity={isCutaway ? 0.62 : 1}
            />
          </mesh>
        </group>
      ))}

      {/* LOWER CRANKCASE & FINNED OIL PAN (SUMP) */}
      {isCutaway ? (
        <group position={[0, -0.76, crankcaseMidZ]}>
          {/* Cutaway translucent sump tray */}
          <mesh receiveShadow>
            <boxGeometry args={[1.52, 0.42, crankcaseLength]} />
            <meshPhysicalMaterial
              color="#24344d"
              metalness={0.45}
              roughness={0.3}
              transparent
              opacity={0.26}
              depthWrite={false}
            />
          </mesh>
          {/* Sump flange rim */}
          <mesh position={[0, 0.22, 0]}>
            <boxGeometry args={[1.64, 0.04, crankcaseLength + 0.08]} />
            <meshStandardMaterial
              color="#415a77"
              metalness={0.7}
              roughness={0.35}
              transparent
              opacity={0.55}
            />
          </mesh>
        </group>
      ) : (
        <group position={[0, -0.45, crankcaseMidZ]}>
          {/* Solid Upper Crankcase Skirt enclosing crank throws */}
          <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.76, 1.35, crankcaseLength]} />
            <meshStandardMaterial color="#4e6176" metalness={0.78} roughness={0.38} />
          </mesh>
          {/* Solid Cast Oil Pan */}
          <mesh position={[0, -0.3, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.48, 0.46, crankcaseLength * 0.96]} />
            <meshStandardMaterial color="#213047" metalness={0.68} roughness={0.38} />
          </mesh>
        </group>
      )}
    </group>
  );
}
