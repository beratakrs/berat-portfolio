import * as THREE from "three";

/**
 * Procedural crankshaft counterweight + crank-arm web geometry.
 * In local coordinates:
 * - Main journal axis is at (0, 0)
 * - Crankpin boss extends along +Y to y = crankRadius
 * - Heavy counterweight sector fans out along -Y to balance reciprocating mass
 */
export function createCrankWebGeometry(
  crankRadius: number,
  thickness: number,
  pinRadius: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const bossR = pinRadius * 1.42;
  const cwRadius = crankRadius * 1.38; // counterweight outer radius
  const neckHalfW = pinRadius * 1.32;

  // Start at right shoulder of crankpin boss (y = crankRadius)
  shape.absarc(0, crankRadius, bossR, 0, Math.PI, false);
  // Left waist down toward counterweight fan
  shape.lineTo(-neckHalfW * 1.15, 0.06);
  // Counterweight fan arc from ~152 deg to ~388 deg (-152 to -28 deg around -Y)
  const startAngle = Math.PI + 0.36; // ~200 deg (upper-left of lower half)
  const endAngle = Math.PI * 2 - 0.36; // ~340 deg (upper-right of lower half)
  shape.absarc(0, 0, cwRadius, startAngle, endAngle, false);
  // Right waist back up to crankpin boss
  shape.lineTo(bossR, crankRadius);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: Math.min(0.018, thickness * 0.14),
    bevelSize: 0.016,
    bevelSegments: 2,
    curveSegments: 28,
  });
  geo.translate(0, 0, -thickness / 2);
  return geo;
}

/**
 * Procedural flying web connecting two split crankpins (used on 60° V6 even-firing crankshaft).
 */
export function createFlyingWebGeometry(
  crankRadius: number,
  thickness: number,
  angleA: number,
  angleB: number,
  pinRadius: number
): THREE.ExtrudeGeometry {
  const xA = crankRadius * Math.sin(angleA);
  const yA = crankRadius * Math.cos(angleA);
  const xB = crankRadius * Math.sin(angleB);
  const yB = crankRadius * Math.cos(angleB);

  const midX = (xA + xB) * 0.5;
  const midY = (yA + yB) * 0.5;
  const rBoss = pinRadius * 1.38;

  // Build capsule hull around both crankpins + center hub
  const shape = new THREE.Shape();
  const dx = xB - xA;
  const dy = yB - yA;
  const baseAng = Math.atan2(dy, dx);

  shape.absarc(xA, yA, rBoss, baseAng + Math.PI * 0.5, baseAng + Math.PI * 1.5, false);
  shape.absarc(xB, yB, rBoss, baseAng - Math.PI * 0.5, baseAng + Math.PI * 0.5, false);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
    curveSegments: 20,
  });
  // Keep centered on Z
  geo.translate(0, 0, -thickness / 2);
  void midX;
  void midY;
  return geo;
}

/**
 * Procedural Connecting Rod I-Beam Shank ExtrudeGeometry.
 * Spans from big-end shoulder up to small-end shoulder along +Y.
 */
export function createConRodBeamGeometry(
  rodLength: number,
  bigEndOuterR: number,
  smallEndOuterR: number,
  depth: number
): THREE.ExtrudeGeometry {
  const yStart = bigEndOuterR * 0.82;
  const yEnd = rodLength - smallEndOuterR * 0.8;
  const wBottom = bigEndOuterR * 0.62;
  const wTop = smallEndOuterR * 0.64;

  const shape = new THREE.Shape();
  shape.moveTo(-wBottom, yStart);
  shape.lineTo(wBottom, yStart);
  shape.lineTo(wTop, yEnd);
  shape.lineTo(-wTop, yEnd);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/**
 * Procedural Piston Crown + Ring Grooves LatheGeometry.
 * Local origin (0, 0, 0) is at the wrist-pin axis; crown top is at +crownHeight,
 * skirt bottom is at -skirtDepth.
 * In 'diesel' mode, features a higher compression height and an authentic Direct-Injection
 * Omega toroidal combustion bowl carved into the piston crown.
 */
export function createPistonCrownLatheGeometry(
  boreRadius: number,
  crownHeight: number,
  skirtDepth: number,
  isDiesel = false
): THREE.LatheGeometry {
  const rOuter = boreRadius * 0.985;
  const rGroove = boreRadius * 0.92;
  const rInner = boreRadius * 0.82;

  const g1Top = crownHeight - 0.055;
  const g1Bot = crownHeight - 0.08;
  const g2Top = crownHeight - 0.11;
  const g2Bot = crownHeight - 0.135;
  const g3Top = crownHeight - 0.165;
  const g3Bot = crownHeight - 0.2;

  const crownPts: THREE.Vector2[] = isDiesel
    ? [
        // Diesel Direct-Injection Omega Bowl (raised center cone + deep toroidal swirl bowl + high squish rim)
        new THREE.Vector2(0, crownHeight - 0.02),
        new THREE.Vector2(rOuter * 0.16, crownHeight - 0.035),
        new THREE.Vector2(rOuter * 0.36, crownHeight - 0.095),
        new THREE.Vector2(rOuter * 0.56, crownHeight - 0.085),
        new THREE.Vector2(rOuter * 0.62, crownHeight),
        new THREE.Vector2(rOuter * 0.97, crownHeight),
        new THREE.Vector2(rOuter, crownHeight - 0.012),
      ]
    : [
        // Gasoline Otto cycle flat/shallow-dish crown
        new THREE.Vector2(0, crownHeight - 0.015),
        new THREE.Vector2(rOuter * 0.62, crownHeight - 0.015),
        new THREE.Vector2(rOuter * 0.78, crownHeight),
        new THREE.Vector2(rOuter * 0.97, crownHeight),
        new THREE.Vector2(rOuter, crownHeight - 0.012),
      ];

  const pts: THREE.Vector2[] = [
    ...crownPts,

    // Top land -> Ring groove 1 (top compression ring)
    new THREE.Vector2(rOuter, g1Top),
    new THREE.Vector2(rGroove, g1Top),
    new THREE.Vector2(rGroove, g1Bot),
    new THREE.Vector2(rOuter, g1Bot),

    // Second land -> Ring groove 2 (scraper ring)
    new THREE.Vector2(rOuter, g2Top),
    new THREE.Vector2(rGroove, g2Top),
    new THREE.Vector2(rGroove, g2Bot),
    new THREE.Vector2(rOuter, g2Bot),

    // Third land -> Ring groove 3 (oil control ring)
    new THREE.Vector2(rOuter, g3Top),
    new THREE.Vector2(rGroove, g3Top),
    new THREE.Vector2(rGroove, g3Bot),
    new THREE.Vector2(rOuter, g3Bot),

    // Lower piston skirt down to -skirtDepth
    new THREE.Vector2(rOuter, -skirtDepth + 0.02),
    new THREE.Vector2(rOuter * 0.96, -skirtDepth),
    // Hollow underside cavity of piston
    new THREE.Vector2(rInner, -skirtDepth),
    new THREE.Vector2(rInner, crownHeight - 0.11),
    new THREE.Vector2(0, crownHeight - 0.11),
  ];

  return new THREE.LatheGeometry(pts, 40);
}

/**
 * Procedural Egg-Shaped Camshaft Lobe ExtrudeGeometry.
 * Nose points straight down along (0, -(baseRadius + lift)) when rotation.z === 0.
 */
export function createCamLobeGeometry(
  baseRadius: number,
  lift: number,
  width: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const segments = 56;

  for (let i = 0; i <= segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    // Angle relative to -Y (-PI/2): delta = 0 when pointing straight down (0, -1)
    let delta = theta + Math.PI / 2;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;

    // Lobe profile covers +-68 deg around nose
    const lobeHalfSpan = 1.18; // ~67.6 deg
    let extra = 0;
    if (Math.abs(delta) < lobeHalfSpan) {
      const c = Math.cos((delta / lobeHalfSpan) * (Math.PI / 2));
      extra = lift * c * c;
    }
    const r = baseRadius + extra;
    const x = r * Math.cos(theta);
    const y = r * Math.sin(theta);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -width / 2);
  return geo;
}

/**
 * Procedural Toothed Timing Sprocket Gear ExtrudeGeometry.
 */
export function createSprocketGeometry(
  pitchRadius: number,
  toothCount: number,
  thickness: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const steps = toothCount * 4;
  const addendum = 0.028;
  const dedendum = 0.022;

  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    const mod = i % 4;
    const r = mod === 0 || mod === 1 ? pitchRadius + addendum : pitchRadius - dedendum;
    const x = r * Math.cos(angle);
    const y = r * Math.sin(angle);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  // Lightening holes inside larger cam sprockets
  if (pitchRadius > 0.32) {
    const holeCount = 5;
    const holeOrbit = pitchRadius * 0.54;
    const holeR = pitchRadius * 0.17;
    for (let h = 0; h < holeCount; h++) {
      const a = (h / holeCount) * Math.PI * 2;
      const hole = new THREE.Path();
      hole.absarc(Math.cos(a) * holeOrbit, Math.sin(a) * holeOrbit, holeR, 0, Math.PI * 2, true);
      shape.holes.push(hole);
    }
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -thickness / 2);
  return geo;
}

/**
 * Procedural Helical Valve Spring TubeGeometry along local +Y [0 .. height].
 * Compresses cleanly via mesh.scale.y!
 */
export function createHelicalSpringGeometry(
  radius: number,
  height: number,
  coils = 5.5,
  wireRadius = 0.014
): THREE.TubeGeometry {
  class HelixCurve extends THREE.Curve<THREE.Vector3> {
    getPoint(t: number, optionalTarget = new THREE.Vector3()): THREE.Vector3 {
      const angle = t * Math.PI * 2 * coils;
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      const y = t * height;
      return optionalTarget.set(x, y, z);
    }
  }
  return new THREE.TubeGeometry(new HelixCurve(), 64, wireRadius, 8, false);
}
