import * as THREE from 'three';
import type {
  DominantPathResult,
  NetworkSnapshot,
  SynapseLensMode,
} from 'app/components/neural-network/engine';
import type { NetworkLayout } from '../types';
import {
  SYNAPSE_FRAGMENT_SHADER,
  SYNAPSE_VERTEX_SHADER,
} from '../shaders/synapse.glsl';

/**
 * Renders all inter-layer synaptic connections as luminous cubic Bezier filaments
 * inside a single THREE.LineSegments draw call with adaptive segment count
 * (10–16 segments/edge) so even 3,400+ edge MACRO networks run at 60 FPS.
 */
export class SynapseLayer {
  public readonly object: THREE.LineSegments;
  private geometry: THREE.BufferGeometry;
  private material: THREE.ShaderMaterial;

  private colorAttr: THREE.BufferAttribute | null = null;
  private alphaAttr: THREE.BufferAttribute | null = null;
  private highlightAttr: THREE.BufferAttribute | null = null;
  private edgeCount = 0;
  private curveSegments = 12;
  private edgeNodeIndices: Uint32Array | null = null;
  private lensMode: SynapseLensMode = 'weights';

  constructor() {
    this.geometry = new THREE.BufferGeometry();
    this.material = new THREE.ShaderMaterial({
      vertexShader: SYNAPSE_VERTEX_SHADER,
      fragmentShader: SYNAPSE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.object = new THREE.LineSegments(this.geometry, this.material);
    this.object.renderOrder = 1;
  }

  public rebuild(layout: NetworkLayout): void {
    this.geometry.dispose();
    this.geometry = new THREE.BufferGeometry();
    this.edgeCount = layout.totalEdges;

    // Adaptive Bezier tessellation to protect 60 FPS on MACRO topologies
    this.curveSegments =
      this.edgeCount <= 600 ? 16 : this.edgeCount <= 2200 ? 12 : 10;

    const vertsPerEdge = this.curveSegments * 2;
    const totalVertices = this.edgeCount * vertsPerEdge;
    const positions = new Float32Array(totalVertices * 3);
    const colors = new Float32Array(totalVertices * 3);
    const alphas = new Float32Array(totalVertices);
    const highlights = new Float32Array(totalVertices).fill(1.0);
    const edgeTs = new Float32Array(totalVertices);

    const { nodePositions, edgeNodeIndices, edgeControlPoints } = layout;
    this.edgeNodeIndices = edgeNodeIndices;

    for (let e = 0; e < this.edgeCount; e++) {
      const srcIdx = edgeNodeIndices[e * 2]!;
      const dstIdx = edgeNodeIndices[e * 2 + 1]!;
      const sp = srcIdx * 3;
      const dp = dstIdx * 3;
      const cp = e * 6;

      const x0 = nodePositions[sp]!;
      const y0 = nodePositions[sp + 1]!;
      const z0 = nodePositions[sp + 2]!;

      const c1x = edgeControlPoints[cp]!;
      const c1y = edgeControlPoints[cp + 1]!;
      const c1z = edgeControlPoints[cp + 2]!;

      const c2x = edgeControlPoints[cp + 3]!;
      const c2y = edgeControlPoints[cp + 4]!;
      const c2z = edgeControlPoints[cp + 5]!;

      const x3 = nodePositions[dp]!;
      const y3 = nodePositions[dp + 1]!;
      const z3 = nodePositions[dp + 2]!;

      let prevX = x0;
      let prevY = y0;
      let prevZ = z0;
      let prevT = 0;

      const baseVert = e * vertsPerEdge;
      for (let s = 1; s <= this.curveSegments; s++) {
        const t = s / this.curveSegments;
        const omt = 1 - t;
        const omt2 = omt * omt;
        const t2 = t * t;
        const b0 = omt2 * omt;
        const b1 = 3 * omt2 * t;
        const b2 = 3 * omt * t2;
        const b3 = t2 * t;

        const nx = b0 * x0 + b1 * c1x + b2 * c2x + b3 * x3;
        const ny = b0 * y0 + b1 * c1y + b2 * c2y + b3 * y3;
        const nz = b0 * z0 + b1 * c1z + b2 * c2z + b3 * z3;

        const segVert = baseVert + (s - 1) * 2;
        const vp = segVert * 3;
        positions[vp] = prevX;
        positions[vp + 1] = prevY;
        positions[vp + 2] = prevZ;
        positions[vp + 3] = nx;
        positions[vp + 4] = ny;
        positions[vp + 5] = nz;
        edgeTs[segVert] = prevT;
        edgeTs[segVert + 1] = t;

        prevX = nx;
        prevY = ny;
        prevZ = nz;
        prevT = t;
      }
    }

    this.colorAttr = new THREE.BufferAttribute(colors, 3);
    this.colorAttr.setUsage(THREE.DynamicDrawUsage);

    this.alphaAttr = new THREE.BufferAttribute(alphas, 1);
    this.alphaAttr.setUsage(THREE.DynamicDrawUsage);

    this.highlightAttr = new THREE.BufferAttribute(highlights, 1);
    this.highlightAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('aColor', this.colorAttr);
    this.geometry.setAttribute('aAlpha', this.alphaAttr);
    this.geometry.setAttribute('aHighlight', this.highlightAttr);
    this.geometry.setAttribute('aEdgeT', new THREE.BufferAttribute(edgeTs, 1));
    this.geometry.computeBoundingSphere();

    this.object.geometry = this.geometry;
  }

  public setLensMode(mode: SynapseLensMode): void {
    this.lensMode = mode;
  }

  public updateFromSnapshot(snapshot: NetworkSnapshot): void {
    if (!this.colorAttr || !this.alphaAttr) return;
    const weights = snapshot.weights;
    const gradMags = snapshot.gradientMagnitudes;
    const activations = snapshot.activations;
    const pruned = snapshot.prunedEdges;
    const muted = snapshot.mutedNodes;
    if (weights.length !== this.edgeCount) return;

    const colors = this.colorAttr.array as Float32Array;
    const alphas = this.alphaAttr.array as Float32Array;
    const vertsPerEdge = this.curveSegments * 2;
    const edgeNodes = this.edgeNodeIndices;
    const mode = this.lensMode;

    let maxMetric = mode === 'weights' ? 1.1 : 0.02;
    for (let e = 0; e < this.edgeCount; e++) {
      if (pruned[e] === 1) continue;
      let val = 0;
      if (mode === 'weights') {
        val = Math.abs(weights[e]!);
      } else if (mode === 'gradient') {
        val = gradMags[e]!;
      } else {
        const srcIdx = edgeNodes ? edgeNodes[e * 2]! : 0;
        val = Math.abs(activations[srcIdx]! * weights[e]!);
      }
      if (val > maxMetric) maxMetric = val;
    }
    const invScale =
      mode === 'weights'
        ? 1 / Math.min(maxMetric, 4.2)
        : 1 / Math.max(maxMetric, 1e-4);

    const densityGain =
      this.edgeCount <= 400 ? 1.15 : this.edgeCount <= 2200 ? 0.92 : 0.72;

    for (let e = 0; e < this.edgeCount; e++) {
      const baseVert = e * vertsPerEdge;

      // Pruned synapses vanish cleanly from 3D space (Lottery Ticket skeleton reveal)
      if (pruned[e] === 1) {
        for (let v = 0; v < vertsPerEdge; v++) {
          alphas[baseVert + v] = 0;
        }
        continue;
      }

      const srcIdx = edgeNodes ? edgeNodes[e * 2]! : 0;
      const dstIdx = edgeNodes ? edgeNodes[e * 2 + 1]! : 0;
      const isEndpointMuted =
        edgeNodes !== null && (muted[srcIdx] === 1 || muted[dstIdx] === 1);

      const w = weights[e]!;
      let r: number;
      let g: number;
      let b: number;
      let alpha: number;

      if (isEndpointMuted) {
        r = 0.25;
        g = 0.25;
        b = 0.27;
        alpha = 0.015;
      } else if (mode === 'gradient') {
        // Backprop X-Ray: synapses undergoing strong gradient updates blaze cyan-white
        const norm = Math.min(1.0, gradMags[e]! * invScale);
        const heat = Math.pow(norm, 0.58);
        r = 0.28 + heat * 0.68;
        g = 0.62 + heat * 0.34;
        b = 0.74 + heat * 0.24;
        alpha = Math.min(0.88, (0.03 + heat * heat * 0.72) * densityGain);
      } else if (mode === 'signal') {
        // Active Signal Energy: |a_src * w_ij| shows live circuitry for current input
        const sig = activations[srcIdx]! * w;
        const norm = Math.min(1.0, Math.abs(sig) * invScale);
        const strength = Math.pow(norm, 0.62);
        if (sig >= 0) {
          const luma = 0.85 + strength * 0.15;
          r = luma;
          g = luma;
          b = luma;
        } else {
          r = 0.45;
          g = 0.84;
          b = 0.92;
        }
        alpha = Math.min(0.9, (0.025 + strength * strength * 0.76) * densityGain);
      } else {
        // Default WEIGHTS lens
        const absW = Math.abs(w);
        const norm = Math.min(1.0, absW * invScale);
        const strength = Math.pow(norm, 0.72);

        if (strength < 0.08) {
          r = 0.72;
          g = 0.74;
          b = 0.76;
        } else if (w >= 0) {
          const luma = 0.86 + strength * 0.14;
          r = luma;
          g = luma;
          b = luma;
        } else {
          r = 0.66 - strength * 0.18;
          g = 0.84 + strength * 0.04;
          b = 0.9 + strength * 0.04;
        }
        alpha = Math.min(0.82, (0.085 + strength * strength * 0.52) * densityGain);
      }

      for (let v = 0; v < vertsPerEdge; v++) {
        const vi = baseVert + v;
        const ci = vi * 3;
        colors[ci] = r;
        colors[ci + 1] = g;
        colors[ci + 2] = b;
        alphas[vi] = alpha;
      }
    }

    this.colorAttr.needsUpdate = true;
    this.alphaAttr.needsUpdate = true;
  }

  /**
   * 3-tier synaptic isolation:
   * - Dominant end-to-end pathway: blazing bright (2.3x)
   * - Direct 1-hop neighbors: medium clarity (0.65x)
   * - Rest of network: deep dark backdrop (0.025x)
   */
  public setDominantIsolation(path: DominantPathResult | null): void {
    if (!this.highlightAttr) return;
    const highlights = this.highlightAttr.array as Float32Array;
    const vertsPerEdge = this.curveSegments * 2;

    if (!path) {
      highlights.fill(1.0);
    } else {
      const { pathEdges, neighborEdges } = path;
      for (let e = 0; e < this.edgeCount; e++) {
        const val =
          pathEdges[e] === 1
            ? 2.35
            : neighborEdges[e] === 1
              ? 0.62
              : 0.025;
        const baseVert = e * vertsPerEdge;
        for (let v = 0; v < vertsPerEdge; v++) {
          highlights[baseVert + v] = val;
        }
      }
    }

    this.highlightAttr.needsUpdate = true;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
