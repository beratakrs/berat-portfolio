import * as THREE from 'three';
import type { DominantPathResult, NetworkSnapshot } from 'app/components/neural-network/engine';
import type { NetworkLayout } from '../types';
import {
  NEURON_FRAGMENT_SHADER,
  NEURON_VERTEX_SHADER,
} from '../shaders/neuron.glsl';

/**
 * Renders all neural network nodes in a single THREE.Points draw call
 * using a custom radial-glow ShaderMaterial with zero-allocation buffer updates.
 */
export class NeuronLayer {
  public readonly object: THREE.Points;
  private geometry: THREE.BufferGeometry;
  private material: THREE.ShaderMaterial;

  private activationAttr: THREE.BufferAttribute | null = null;
  private highlightAttr: THREE.BufferAttribute | null = null;
  private selectedAttr: THREE.BufferAttribute | null = null;
  private nodeCount = 0;

  constructor(pixelRatio = 1) {
    this.geometry = new THREE.BufferGeometry();
    this.material = new THREE.ShaderMaterial({
      vertexShader: NEURON_VERTEX_SHADER,
      fragmentShader: NEURON_FRAGMENT_SHADER,
      uniforms: {
        uPixelRatio: { value: pixelRatio },
        uBaseSize: { value: 2.35 },
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.object = new THREE.Points(this.geometry, this.material);
    this.object.renderOrder = 2;
  }

  public rebuild(layout: NetworkLayout): void {
    this.geometry.dispose();
    this.geometry = new THREE.BufferGeometry();
    this.nodeCount = layout.totalNodes;

    const positions = new Float32Array(layout.nodePositions);
    const activations = new Float32Array(this.nodeCount);
    const highlights = new Float32Array(this.nodeCount).fill(1.0);
    const selected = new Float32Array(this.nodeCount).fill(0.0);
    const roles = new Float32Array(this.nodeCount);

    const lastLayer = layout.layerSizes.length - 1;
    for (let i = 0; i < this.nodeCount; i++) {
      const layer = layout.nodeLayers[i]!;
      roles[i] = layer === 0 ? 0.0 : layer === lastLayer ? 2.0 : 1.0;
    }

    this.activationAttr = new THREE.BufferAttribute(activations, 1);
    this.activationAttr.setUsage(THREE.DynamicDrawUsage);

    this.highlightAttr = new THREE.BufferAttribute(highlights, 1);
    this.highlightAttr.setUsage(THREE.DynamicDrawUsage);

    this.selectedAttr = new THREE.BufferAttribute(selected, 1);
    this.selectedAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('aActivation', this.activationAttr);
    this.geometry.setAttribute('aHighlight', this.highlightAttr);
    this.geometry.setAttribute('aSelected', this.selectedAttr);
    this.geometry.setAttribute('aRole', new THREE.BufferAttribute(roles, 1));
    this.geometry.computeBoundingSphere();

    this.object.geometry = this.geometry;
  }

  public updateFromSnapshot(snapshot: NetworkSnapshot): void {
    if (!this.activationAttr || snapshot.activations.length !== this.nodeCount) return;
    const dst = this.activationAttr.array as Float32Array;
    dst.set(snapshot.activations);
    this.activationAttr.needsUpdate = true;
  }

  public setDominantIsolation(path: DominantPathResult | null): void {
    if (!this.highlightAttr || !this.selectedAttr) return;
    const highlights = this.highlightAttr.array as Float32Array;
    const selected = this.selectedAttr.array as Float32Array;

    if (!path) {
      highlights.fill(1.0);
      selected.fill(0.0);
    } else {
      const { focusNode, pathNodes, neighborNodes } = path;
      for (let i = 0; i < this.nodeCount; i++) {
        if (i === focusNode) {
          highlights[i] = 1.0;
          selected[i] = 1.0;
        } else if (pathNodes[i] === 1) {
          highlights[i] = 1.0;
          selected[i] = 0.55;
        } else if (neighborNodes[i] === 1) {
          highlights[i] = 0.65;
          selected[i] = 0.0;
        } else {
          highlights[i] = 0.08;
          selected[i] = 0.0;
        }
      }
    }

    this.highlightAttr.needsUpdate = true;
    this.selectedAttr.needsUpdate = true;
  }

  public setPixelRatio(pixelRatio: number): void {
    this.material.uniforms.uPixelRatio!.value = pixelRatio;
  }

  public updateTime(elapsedSeconds: number): void {
    this.material.uniforms.uTime!.value = elapsedSeconds;
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
