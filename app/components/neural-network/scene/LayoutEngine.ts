import type { NetworkTopology } from 'app/components/neural-network/engine';
import type { NetworkLayout, SubHubRing } from './types';

/**
 * Computes monumental 3D multi-hub orbital constellation coordinates + bundled
 * cubic Bezier control points. Dense layers (>= 14 nodes) split into a grand
 * outer orbital ring plus interlocking satellite circular hubs so sweeping white
 * filaments naturally weave luminous caustic circles.
 */
export function computeNetworkLayout(
  topology: NetworkTopology,
  spreadMultiplier = 1.0
): NetworkLayout {
  const { layerSizes, totalNodes, totalEdges, layerNodeOffsets } = topology;
  const numLayers = layerSizes.length;

  const nodePositions = new Float32Array(totalNodes * 3);
  const nodeLayers = new Uint16Array(totalNodes);
  const nodeLocalIndices = new Uint16Array(totalNodes);
  const nodeHubCenterY = new Float32Array(totalNodes);
  const nodeHubCenterZ = new Float32Array(totalNodes);
  const nodeHubRadius = new Float32Array(totalNodes);
  const edgeNodeIndices = new Uint32Array(totalEdges * 2);
  const edgeControlPoints = new Float32Array(totalEdges * 6);
  const layerXPositions = new Float32Array(numLayers);
  const layerRadii = new Float32Array(numLayers);
  const subHubs: SubHubRing[] = [];

  const baseSpacing =
    numLayers <= 4 ? 6.4 : Math.max(4.6, 28 / (numLayers - 1));
  const layerSpacing = baseSpacing * Math.max(0.45, Math.min(2.2, spreadMultiplier));
  const totalWidth = (numLayers - 1) * layerSpacing;
  const startX = -totalWidth * 0.5;

  let maxExtent = totalWidth * 0.5;

  for (let l = 0; l < numLayers; l++) {
    const count = layerSizes[l]!;
    const x = startX + l * layerSpacing;
    layerXPositions[l] = x;
    const nodeOffset = layerNodeOffsets[l]!;

    // Special 8×8 3D pixel matrix layout for 64-input shape/digit grid
    const isGrid8x8 = l === 0 && count === 64;

    const ringRadius = isGrid8x8
      ? 4.6
      : count === 1
        ? 0.0
        : count <= 3
          ? 2.2
          : Math.min(6.4, 2.1 + Math.sqrt(count) * 0.72);
    layerRadii[l] = ringRadius;

    // Pre-define interlocking satellite sub-hubs for dense hidden layers
    const layerSubHubs: SubHubRing[] = [];
    if (!isGrid8x8 && count >= 14) {
      const hubCount = count >= 26 ? 3 : 2;
      const hubOrbit = ringRadius * 0.56;
      const hubRadius = ringRadius * (hubCount === 3 ? 0.36 : 0.42);
      const phase = l * 1.15;

      for (let h = 0; h < hubCount; h++) {
        const a = phase + (h / hubCount) * Math.PI * 2;
        const hub: SubHubRing = {
          x: x + (h % 2 === 0 ? 0.28 : -0.28),
          y: Math.cos(a) * hubOrbit,
          z: Math.sin(a) * hubOrbit * 0.88,
          radiusY: hubRadius,
          radiusZ: hubRadius * 0.88,
        };
        layerSubHubs.push(hub);
        subHubs.push(hub);
      }
    }

    const outerRingCount =
      layerSubHubs.length > 0 ? Math.ceil(count * 0.48) : count;

    for (let i = 0; i < count; i++) {
      const globalIdx = nodeOffset + i;
      nodeLayers[globalIdx] = l;
      nodeLocalIndices[globalIdx] = i;

      let nx = x;
      let y = 0;
      let z = 0;
      let hubCy = 0;
      let hubCz = 0;
      let hubR = ringRadius;

      if (isGrid8x8) {
        const row = Math.floor(i / 8);
        const col = i % 8;
        const cellSpacing = 0.92;
        y = (3.5 - row) * cellSpacing;
        z = (col - 3.5) * cellSpacing;
        hubR = 0;
      } else if (count === 1) {
        y = 0;
        z = 0;
        hubR = 1.1;
      } else if (count <= 3) {
        const spacing = 2.4;
        const center = (count - 1) * 0.5;
        y = (center - i) * spacing;
        z = Math.sin(((i / (count - 1)) - 0.5) * Math.PI) * 0.5;
      } else if (layerSubHubs.length === 0) {
        const angle = (i / count) * Math.PI * 2 - Math.PI * 0.5 + l * 0.25;
        y = Math.cos(angle) * ringRadius;
        z = Math.sin(angle) * (ringRadius * 0.88);
      } else if (i < outerRingCount) {
        // Grand outer orbital ring
        const angle = (i / outerRingCount) * Math.PI * 2 - Math.PI * 0.5 + l * 0.3;
        y = Math.cos(angle) * ringRadius;
        z = Math.sin(angle) * (ringRadius * 0.88);
        nx = x + Math.sin(angle * 2) * 0.22;
      } else {
        // Distribute remaining nodes around the interlocking satellite sub-hubs
        const innerIdx = i - outerRingCount;
        const hubIdx = innerIdx % layerSubHubs.length;
        const hub = layerSubHubs[hubIdx]!;
        const nodesInThisHub = Math.ceil(
          (count - outerRingCount - hubIdx) / layerSubHubs.length
        );
        const posInHub = Math.floor(innerIdx / layerSubHubs.length);
        const angle = (posInHub / Math.max(1, nodesInThisHub)) * Math.PI * 2 + hubIdx * 0.7;

        nx = hub.x;
        y = hub.y + Math.cos(angle) * hub.radiusY;
        z = hub.z + Math.sin(angle) * hub.radiusZ;
        hubCy = hub.y;
        hubCz = hub.z;
        hubR = hub.radiusY;
      }

      const p = globalIdx * 3;
      nodePositions[p] = nx;
      nodePositions[p + 1] = y;
      nodePositions[p + 2] = z;
      nodeHubCenterY[globalIdx] = hubCy;
      nodeHubCenterZ[globalIdx] = hubCz;
      nodeHubRadius[globalIdx] = hubR;

      const dist = Math.hypot(nx, y, z);
      if (dist > maxExtent) maxExtent = dist;
    }
  }

  // Build edge mappings + sweeping tangential cubic Bezier control points
  let edgeCursor = 0;
  for (let l = 1; l < numLayers; l++) {
    const inSize = layerSizes[l - 1]!;
    const outSize = layerSizes[l]!;
    const inOffset = layerNodeOffsets[l - 1]!;
    const outOffset = layerNodeOffsets[l]!;

    for (let o = 0; o < outSize; o++) {
      for (let i = 0; i < inSize; i++) {
        const srcIdx = inOffset + i;
        const dstIdx = outOffset + o;
        const e = edgeCursor * 2;
        edgeNodeIndices[e] = srcIdx;
        edgeNodeIndices[e + 1] = dstIdx;

        const sp = srcIdx * 3;
        const dp = dstIdx * 3;
        const sx = nodePositions[sp]!;
        const sy = nodePositions[sp + 1]!;
        const sz = nodePositions[sp + 2]!;
        const dx = nodePositions[dp]!;
        const dy = nodePositions[dp + 1]!;
        const dz = nodePositions[dp + 2]!;

        const spanX = dx - sx;
        const hash = Math.sin((edgeCursor + 1) * 12.9898 + l * 78.233) * 43758.5453;
        const frac = hash - Math.floor(hash);
        const fiberJitter = (frac - 0.5) * 0.28;

        // Orbital Edge Bundling: wrap filaments tangentially around each node's
        // owning orbital ring/sub-hub so circles form luminous caustic rims with
        // clean dark cavities inside.
        const srcCy = nodeHubCenterY[srcIdx]!;
        const srcCz = nodeHubCenterZ[srcIdx]!;
        const srcHubR = nodeHubRadius[srcIdx]!;
        const dstCy = nodeHubCenterY[dstIdx]!;
        const dstCz = nodeHubCenterZ[dstIdx]!;
        const dstHubR = nodeHubRadius[dstIdx]!;

        const sRelY = sy - srcCy;
        const sRelZ = sz - srcCz;
        const sRelMag = Math.hypot(sRelY, sRelZ);
        const dRelY = dy - dstCy;
        const dRelZ = dz - dstCz;
        const dRelMag = Math.hypot(dRelY, dRelZ);

        // Source tangent oriented toward destination to avoid awkward kinks
        let c1x = sx + spanX * (0.31 + fiberJitter * 0.18);
        let c1y = sy;
        let c1z = sz;
        if (srcHubR > 0.05 && sRelMag > 0.05) {
          const sTanY = -sRelZ / sRelMag;
          const sTanZ = sRelY / sRelMag;
          const sDot = sTanY * (dy - sy) + sTanZ * (dz - sz);
          const sDir = sDot >= 0 ? 1 : -1;
          const sWrap = Math.min(2.6, Math.max(0.85, srcHubR * 0.62)) * (0.86 + frac * 0.28);
          const sRadialPush = 1.07 + fiberJitter * 0.32;
          c1y = srcCy + sRelY * sRadialPush + sTanY * sDir * sWrap;
          c1z = srcCz + sRelZ * sRadialPush + sTanZ * sDir * sWrap;
        } else {
          // 8x8 pixel matrix or center single-node: gentle laminar fan-out
          c1y = sy * (1.03 + fiberJitter * 0.18);
          c1z = sz * (1.03 + fiberJitter * 0.18);
        }

        // Destination tangent arriving smoothly onto destination's orbital rim
        let c2x = sx + spanX * (0.69 - fiberJitter * 0.18);
        let c2y = dy;
        let c2z = dz;
        if (dstHubR > 0.05 && dRelMag > 0.05) {
          const dTanY = -dRelZ / dRelMag;
          const dTanZ = dRelY / dRelMag;
          const dDot = dTanY * (sy - dy) + dTanZ * (sz - dz);
          const dDir = dDot >= 0 ? 1 : -1;
          const dWrap = Math.min(2.6, Math.max(0.85, dstHubR * 0.62)) * (0.86 + (1 - frac) * 0.28);
          const dRadialPush = 1.07 - fiberJitter * 0.32;
          c2y = dstCy + dRelY * dRadialPush + dTanY * dDir * dWrap;
          c2z = dstCz + dRelZ * dRadialPush + dTanZ * dDir * dWrap;
        } else {
          // Single output node: sleek converging optical cone
          c2x = sx + spanX * 0.72;
          c2y = dy + (sy - dy) * (0.18 + frac * 0.12);
          c2z = dz + (sz - dz) * (0.18 + frac * 0.12);
        }

        const cp = edgeCursor * 6;
        edgeControlPoints[cp] = c1x;
        edgeControlPoints[cp + 1] = c1y;
        edgeControlPoints[cp + 2] = c1z;
        edgeControlPoints[cp + 3] = c2x;
        edgeControlPoints[cp + 4] = c2y;
        edgeControlPoints[cp + 5] = c2z;

        edgeCursor++;
      }
    }
  }

  return {
    layerSizes: [...layerSizes],
    totalNodes,
    totalEdges,
    nodePositions,
    nodeLayers,
    nodeLocalIndices,
    edgeNodeIndices,
    edgeControlPoints,
    layerXPositions,
    layerRadii,
    subHubs,
    boundsRadius: Math.max(7.5, maxExtent + 2.2),
  };
}
