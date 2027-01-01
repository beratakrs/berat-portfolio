import * as THREE from 'three';
import type { DominantPathResult, NetworkSnapshot } from 'app/components/neural-network/engine';
import type { NetworkLayout } from '../types';
import {
  PULSE_FRAGMENT_SHADER,
  PULSE_VERTEX_SHADER,
} from '../shaders/pulse.glsl';

export type PulseMode = 'forward' | 'train';

const MAX_PULSES = 900;

/**
 * Renders animated light pulses traveling along synaptic connections
 * in a single THREE.Points draw call using a fixed zero-allocation particle pool.
 */
export class PulseLayer {
  public readonly object: THREE.Points;
  private geometry: THREE.BufferGeometry;
  private material: THREE.ShaderMaterial;

  private positionAttr: THREE.BufferAttribute;
  private colorAttr: THREE.BufferAttribute;
  private alphaAttr: THREE.BufferAttribute;
  private sizeAttr: THREE.BufferAttribute;

  // Structure-of-Arrays particle pool (zero GC allocation per frame)
  private edgeIndex = new Int32Array(MAX_PULSES).fill(-1);
  private progress = new Float32Array(MAX_PULSES);
  private speed = new Float32Array(MAX_PULSES);
  private direction = new Int8Array(MAX_PULSES); // +1 forward, -1 backward
  private intensity = new Float32Array(MAX_PULSES);
  private baseR = new Float32Array(MAX_PULSES);
  private baseG = new Float32Array(MAX_PULSES);
  private baseB = new Float32Array(MAX_PULSES);

  private layout: NetworkLayout | null = null;
  private dominantPath: DominantPathResult | null = null;
  private dominantEdgeIndices: number[] = [];
  private writeCursor = 0;
  private randSeed = 31415926;

  constructor(pixelRatio = 1) {
    const positions = new Float32Array(MAX_PULSES * 3);
    const colors = new Float32Array(MAX_PULSES * 3);
    const alphas = new Float32Array(MAX_PULSES);
    const sizes = new Float32Array(MAX_PULSES);

    this.positionAttr = new THREE.BufferAttribute(positions, 3);
    this.positionAttr.setUsage(THREE.DynamicDrawUsage);

    this.colorAttr = new THREE.BufferAttribute(colors, 3);
    this.colorAttr.setUsage(THREE.DynamicDrawUsage);

    this.alphaAttr = new THREE.BufferAttribute(alphas, 1);
    this.alphaAttr.setUsage(THREE.DynamicDrawUsage);

    this.sizeAttr = new THREE.BufferAttribute(sizes, 1);
    this.sizeAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', this.positionAttr);
    this.geometry.setAttribute('aColor', this.colorAttr);
    this.geometry.setAttribute('aAlpha', this.alphaAttr);
    this.geometry.setAttribute('aSize', this.sizeAttr);

    this.material = new THREE.ShaderMaterial({
      vertexShader: PULSE_VERTEX_SHADER,
      fragmentShader: PULSE_FRAGMENT_SHADER,
      uniforms: {
        uPixelRatio: { value: pixelRatio },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.object = new THREE.Points(this.geometry, this.material);
    this.object.frustumCulled = false;
    this.object.renderOrder = 3;
  }

  public rebuild(layout: NetworkLayout): void {
    this.layout = layout;
    this.dominantPath = null;
    this.dominantEdgeIndices = [];
    this.clear();
  }

  public clear(): void {
    this.edgeIndex.fill(-1);
    (this.alphaAttr.array as Float32Array).fill(0);
    this.alphaAttr.needsUpdate = true;
  }

  public setDominantIsolation(path: DominantPathResult | null): void {
    this.dominantPath = path;
    this.dominantEdgeIndices = [];
    if (path) {
      for (let e = 0; e < path.pathEdges.length; e++) {
        if (path.pathEdges[e] === 1) {
          this.dominantEdgeIndices.push(e);
        }
      }
    }
  }

  public setPixelRatio(pixelRatio: number): void {
    this.material.uniforms.uPixelRatio!.value = pixelRatio;
  }

  /**
   * Spawns a coherent wave of light pulses flowing layer-by-layer through active edges.
   */
  public emitWave(snapshot: NetworkSnapshot, mode: PulseMode = 'train'): void {
    if (!this.layout || this.layout.totalEdges === 0) return;

    const { totalEdges, edgeNodeIndices, nodeLayers, layerSizes } = this.layout;
    const weights = snapshot.weights;
    const gradMags = snapshot.gradientMagnitudes;
    const pruned = snapshot.prunedEdges;
    const muted = snapshot.mutedNodes;
    const numLayerTransitions = Math.max(1, layerSizes.length - 1);

    // Budget per wave scales gracefully with large DENSE/MACRO topologies
    const forwardBudget = Math.min(120, Math.max(24, Math.floor(totalEdges * 0.08)));
    const backwardBudget =
      mode === 'train'
        ? Math.min(44, Math.max(10, Math.floor(totalEdges * 0.03)))
        : 0;

    const hasDominant = this.dominantEdgeIndices.length > 0;

    // Emit forward signal pulses (Input -> Hidden -> Output)
    for (let k = 0; k < forwardBudget; k++) {
      // When a dominant path is isolated, route 80% of pulses directly along that highway
      const useDominant = hasDominant && this.nextRand() < 0.8;
      const e = useDominant
        ? this.dominantEdgeIndices[
            Math.floor(this.nextRand() * this.dominantEdgeIndices.length)
          ]!
        : Math.floor(this.nextRand() * totalEdges);

      if (pruned[e] === 1) continue;
      const srcNode = edgeNodeIndices[e * 2]!;
      const dstNode = edgeNodeIndices[e * 2 + 1]!;
      if (muted[srcNode] === 1 || muted[dstNode] === 1) continue;

      const w = weights[e]!;
      const absW = Math.abs(w);

      if (!useDominant && absW < 0.12 && this.nextRand() > 0.25) continue;

      const srcLayer = nodeLayers[srcNode]!;
      const delay = srcLayer * 0.22 + this.nextRand() * 0.08;

      const isPos = w >= 0;
      this.spawnPulse(
        e,
        -delay,
        1.1 + this.nextRand() * 0.45,
        1,
        Math.min(1.0, 0.5 + absW * 0.35),
        isPos ? 0.96 : 0.455,
        isPos ? 0.97 : 0.831,
        isPos ? 0.98 : 0.894
      );
    }

    // Emit subtle backprop echo pulses in glacial cyan (Output -> Hidden -> Input)
    for (let k = 0; k < backwardBudget; k++) {
      const e = Math.floor(this.nextRand() * totalEdges);
      if (pruned[e] === 1) continue;
      const gMag = gradMags[e] ?? 0;
      if (gMag < 0.005 && this.nextRand() > 0.2) continue;

      const srcNode = edgeNodeIndices[e * 2]!;
      const dstNode = edgeNodeIndices[e * 2 + 1]!;
      if (muted[srcNode] === 1 || muted[dstNode] === 1) continue;
      const srcLayer = nodeLayers[srcNode]!;
      const revLayer = numLayerTransitions - 1 - srcLayer;
      const delay = 0.28 + revLayer * 0.22 + this.nextRand() * 0.08;

      this.spawnPulse(
        e,
        -delay,
        1.0 + this.nextRand() * 0.35,
        -1,
        Math.min(0.85, 0.32 + gMag * 2.4),
        0.455,
        0.831,
        0.894
      );
    }
  }

  private spawnPulse(
    edgeIdx: number,
    initialProgress: number,
    speed: number,
    direction: 1 | -1,
    intensity: number,
    r: number,
    g: number,
    b: number
  ): void {
    const slot = this.writeCursor;
    this.writeCursor = (this.writeCursor + 1) % MAX_PULSES;

    this.edgeIndex[slot] = edgeIdx;
    this.progress[slot] = initialProgress;
    this.speed[slot] = speed;
    this.direction[slot] = direction;
    this.intensity[slot] = intensity;
    this.baseR[slot] = r;
    this.baseG[slot] = g;
    this.baseB[slot] = b;
  }

  public update(deltaSeconds: number): void {
    if (!this.layout) return;

    const positions = this.positionAttr.array as Float32Array;
    const colors = this.colorAttr.array as Float32Array;
    const alphas = this.alphaAttr.array as Float32Array;
    const sizes = this.sizeAttr.array as Float32Array;

    const { nodePositions, edgeNodeIndices, edgeControlPoints } = this.layout;
    const dominant = this.dominantPath;
    let hasAnyActive = false;

    for (let i = 0; i < MAX_PULSES; i++) {
      const e = this.edgeIndex[i]!;
      if (e < 0) {
        alphas[i] = 0;
        continue;
      }

      const nextP = this.progress[i]! + this.speed[i]! * deltaSeconds;
      if (nextP >= 1.0) {
        this.edgeIndex[i] = -1;
        alphas[i] = 0;
        continue;
      }

      this.progress[i] = nextP;
      hasAnyActive = true;

      if (nextP < 0) {
        alphas[i] = 0;
        continue;
      }

      const srcNode = edgeNodeIndices[e * 2]!;
      const dstNode = edgeNodeIndices[e * 2 + 1]!;
      const dir = this.direction[i]!;
      const t = dir > 0 ? nextP : 1.0 - nextP;

      const sp = srcNode * 3;
      const dp = dstNode * 3;
      const cp = e * 6;

      // Evaluate exact cubic Bezier point so pulse rides along the curved filament
      const omt = 1 - t;
      const omt2 = omt * omt;
      const t2 = t * t;
      const b0 = omt2 * omt;
      const b1 = 3 * omt2 * t;
      const b2 = 3 * omt * t2;
      const b3 = t2 * t;

      const pIdx = i * 3;
      positions[pIdx] =
        b0 * nodePositions[sp]! +
        b1 * edgeControlPoints[cp]! +
        b2 * edgeControlPoints[cp + 3]! +
        b3 * nodePositions[dp]!;
      positions[pIdx + 1] =
        b0 * nodePositions[sp + 1]! +
        b1 * edgeControlPoints[cp + 1]! +
        b2 * edgeControlPoints[cp + 4]! +
        b3 * nodePositions[dp + 1]!;
      positions[pIdx + 2] =
        b0 * nodePositions[sp + 2]! +
        b1 * edgeControlPoints[cp + 2]! +
        b2 * edgeControlPoints[cp + 5]! +
        b3 * nodePositions[dp + 2]!;

      colors[pIdx] = this.baseR[i]!;
      colors[pIdx + 1] = this.baseG[i]!;
      colors[pIdx + 2] = this.baseB[i]!;

      // Smooth fade-in and fade-out along the edge
      const envelope = Math.sin(nextP * Math.PI);
      let isolationMul = 1.0;
      if (dominant) {
        if (dominant.pathEdges[e] === 1) isolationMul = 1.5;
        else if (dominant.neighborEdges[e] === 1) isolationMul = 0.45;
        else isolationMul = 0.025;
      }

      alphas[i] = Math.min(1.0, envelope * this.intensity[i]! * isolationMul);
      sizes[i] = (dir > 0 ? 1.15 : 0.9) * (0.75 + envelope * 0.45);
    }

    if (hasAnyActive || this.dominantPath !== null) {
      this.positionAttr.needsUpdate = true;
      this.colorAttr.needsUpdate = true;
      this.alphaAttr.needsUpdate = true;
      this.sizeAttr.needsUpdate = true;
    }
  }

  private nextRand(): number {
    this.randSeed = (Math.imul(this.randSeed, 1664525) + 1013904223) >>> 0;
    return this.randSeed / 4294967296;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
