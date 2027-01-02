import * as THREE from 'three';
import type { NetworkLayout } from '../types';

const ARC_SEGMENTS = 24;

/**
 * Renders 2-hop Residual / Skip Connection highways (H_l ↷ H_{l+2}) as sweeping
 * outer orbital glacial-cyan arcs leaping over intermediate hidden layers,
 * all inside a single THREE.LineSegments draw call.
 */
export class ResidualArcsLayer {
  public readonly object: THREE.LineSegments;
  private geometry: THREE.BufferGeometry;
  private material: THREE.LineBasicMaterial;

  constructor() {
    this.geometry = new THREE.BufferGeometry();
    this.material = new THREE.LineBasicMaterial({
      color: 0x74d4e4,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.object = new THREE.LineSegments(this.geometry, this.material);
    this.object.visible = false;
    this.object.renderOrder = 2;
  }

  public setVisible(visible: boolean): void {
    this.object.visible = visible;
  }

  public rebuild(layout: NetworkLayout): void {
    this.geometry.dispose();
    this.geometry = new THREE.BufferGeometry();

    const { layerSizes, nodePositions, layerRadii } = layout;
    const numLayers = layerSizes.length;
    const verts: number[] = [];

    // Compute layer node offsets locally
    const offsets: number[] = [];
    let acc = 0;
    for (let l = 0; l < numLayers; l++) {
      offsets.push(acc);
      acc += layerSizes[l]!;
    }

    // Build sweeping outer orbital arcs for every 2-hop hidden residual skip (l - 2 -> l)
    for (let dstL = 3; dstL < numLayers - 1; dstL++) {
      const srcL = dstL - 2;
      const overlap = Math.min(layerSizes[srcL]!, layerSizes[dstL]!);
      const srcOff = offsets[srcL]!;
      const dstOff = offsets[dstL]!;
      const midRadius = Math.max(layerRadii[dstL - 1]!, 2.6);

      for (let i = 0; i < overlap; i++) {
        const sp = (srcOff + i) * 3;
        const dp = (dstOff + i) * 3;
        const x0 = nodePositions[sp]!;
        const y0 = nodePositions[sp + 1]!;
        const z0 = nodePositions[sp + 2]!;
        const x3 = nodePositions[dp]!;
        const y3 = nodePositions[dp + 1]!;
        const z3 = nodePositions[dp + 2]!;

        // Project outward radially beyond the intermediate layer's grand ring
        const midY = (y0 + y3) * 0.5;
        const midZ = (z0 + z3) * 0.5;
        const radialMag = Math.hypot(midY, midZ) || 1;
        const archRadius = midRadius * 1.48 + (i % 3) * 0.35;
        const archY = (midY / radialMag) * archRadius;
        const archZ = (midZ / radialMag) * archRadius;

        const c1x = x0 + (x3 - x0) * 0.32;
        const c2x = x0 + (x3 - x0) * 0.68;

        let prevX = x0;
        let prevY = y0;
        let prevZ = z0;

        for (let s = 1; s <= ARC_SEGMENTS; s++) {
          const t = s / ARC_SEGMENTS;
          const omt = 1 - t;
          const omt2 = omt * omt;
          const t2 = t * t;
          const b0 = omt2 * omt;
          const b1 = 3 * omt2 * t;
          const b2 = 3 * omt * t2;
          const b3 = t2 * t;

          const nx = b0 * x0 + b1 * c1x + b2 * c2x + b3 * x3;
          const ny = b0 * y0 + b1 * archY + b2 * archY + b3 * y3;
          const nz = b0 * z0 + b1 * archZ + b2 * archZ + b3 * z3;

          verts.push(prevX, prevY, prevZ, nx, ny, nz);
          prevX = nx;
          prevY = ny;
          prevZ = nz;
        }
      }
    }

    this.geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(verts, 3)
    );
    this.geometry.computeBoundingSphere();
    this.object.geometry = this.geometry;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
