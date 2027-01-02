import * as THREE from 'three';
import type { NetworkLayout } from '../types';

const RING_SEGMENTS = 72;
const SUBHUB_SEGMENTS = 48;

/**
 * Renders crisp monochrome orbital wireframe rings around each layer hub
 * AND interlocking satellite sub-hubs, creating high-precision geometric depth
 * in a single THREE.LineSegments draw call.
 */
export class OrbitRingsLayer {
  public readonly object: THREE.LineSegments;
  private geometry: THREE.BufferGeometry;
  private material: THREE.LineBasicMaterial;

  constructor() {
    this.geometry = new THREE.BufferGeometry();
    this.material = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.object = new THREE.LineSegments(this.geometry, this.material);
    this.object.renderOrder = 0;
  }

  public rebuild(layout: NetworkLayout): void {
    this.geometry.dispose();
    this.geometry = new THREE.BufferGeometry();

    const verts: number[] = [];
    const { layerXPositions, layerRadii, layerSizes, subHubs } = layout;

    for (let l = 0; l < layerSizes.length; l++) {
      const x = layerXPositions[l]!;
      const baseR = layerRadii[l]!;
      const rMain = baseR > 0 ? baseR : 1.05;

      // Primary grand orbital ring in YZ plane
      this.pushRing(verts, x, 0, 0, rMain, rMain * 0.88, RING_SEGMENTS);

      // Concentric outer echo ring + radial degree ticks on hidden layers
      if (l > 0 && l < layerSizes.length - 1) {
        this.pushRing(verts, x, 0, 0, rMain * 1.1, rMain * 0.968, RING_SEGMENTS);
        this.pushRadialTicks(verts, x, 0, 0, rMain * 1.02, rMain * 0.897, 36);
      }

      // Fine cross-axis registration hairlines
      const axisR = rMain * 0.95;
      verts.push(x, -axisR, 0, x, axisR, 0);
      verts.push(x, 0, -axisR * 0.88, x, 0, axisR * 0.88);
    }

    // Interlocking satellite sub-hub circles + center micro cross-reticles
    for (let h = 0; h < subHubs.length; h++) {
      const hub = subHubs[h]!;
      this.pushRing(
        verts,
        hub.x,
        hub.y,
        hub.z,
        hub.radiusY,
        hub.radiusZ,
        SUBHUB_SEGMENTS
      );
      this.pushRing(
        verts,
        hub.x,
        hub.y,
        hub.z,
        hub.radiusY * 1.08,
        hub.radiusZ * 1.08,
        SUBHUB_SEGMENTS
      );
      // Precision center reticle inside each sub-hub
      const ret = Math.min(0.28, hub.radiusY * 0.14);
      verts.push(
        hub.x, hub.y - ret, hub.z,
        hub.x, hub.y + ret, hub.z,
        hub.x, hub.y, hub.z - ret,
        hub.x, hub.y, hub.z + ret
      );
    }

    this.geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(verts, 3)
    );
    this.geometry.computeBoundingSphere();
    this.object.geometry = this.geometry;
  }

  private pushRing(
    verts: number[],
    x: number,
    cy: number,
    cz: number,
    radiusY: number,
    radiusZ: number,
    segments: number
  ): void {
    for (let s = 0; s < segments; s++) {
      const a0 = (s / segments) * Math.PI * 2;
      const a1 = ((s + 1) / segments) * Math.PI * 2;
      verts.push(
        x,
        cy + Math.cos(a0) * radiusY,
        cz + Math.sin(a0) * radiusZ,
        x,
        cy + Math.cos(a1) * radiusY,
        cz + Math.sin(a1) * radiusZ
      );
    }
  }

  private pushRadialTicks(
    verts: number[],
    x: number,
    cy: number,
    cz: number,
    radiusY: number,
    radiusZ: number,
    tickCount: number
  ): void {
    for (let t = 0; t < tickCount; t++) {
      const a = (t / tickCount) * Math.PI * 2;
      const isMajor = t % 9 === 0;
      const innerScale = isMajor ? 0.97 : 1.0;
      const outerScale = isMajor ? 1.09 : 1.05;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      verts.push(
        x,
        cy + cosA * radiusY * innerScale,
        cz + sinA * radiusZ * innerScale,
        x,
        cy + cosA * radiusY * outerScale,
        cz + sinA * radiusZ * outerScale
      );
    }
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
