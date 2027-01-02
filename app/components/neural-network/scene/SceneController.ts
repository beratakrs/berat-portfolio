import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type {
  DominantPathResult,
  LayerStat,
  NetworkSnapshot,
  NetworkTopology,
  SynapseLensMode,
} from 'app/components/neural-network/engine';
import { computeNetworkLayout } from './LayoutEngine';
import { ManifoldSurfaceLayer } from './layers/ManifoldSurfaceLayer';
import { NeuronLayer } from './layers/NeuronLayer';
import { OrbitRingsLayer } from './layers/OrbitRingsLayer';
import { PulseLayer, type PulseMode } from './layers/PulseLayer';
import { ResidualArcsLayer } from './layers/ResidualArcsLayer';
import { StarfieldLayer } from './layers/StarfieldLayer';
import { SynapseLayer } from './layers/SynapseLayer';
import { SemanticOverlay } from './SemanticOverlay';
import type { NetworkLayout } from './types';

export type FrameCallback = (deltaSeconds: number, elapsedSeconds: number) => void;

/**
 * Pure Three.js 3D space scene controller.
 * Runs a unified 60 FPS requestAnimationFrame loop with zero React re-renders,
 * driving WebGL layers + synchronized Semantic Zoom 2D overlay.
 */
export class SceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private bloomEnabled = true;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;

  private starfield: StarfieldLayer;
  private orbitRings: OrbitRingsLayer;
  private residualArcs: ResidualArcsLayer;
  private manifoldSurface: ManifoldSurfaceLayer;
  private neurons: NeuronLayer;
  private synapses: SynapseLayer;
  private pulses: PulseLayer;
  private semanticOverlay: SemanticOverlay;
  private networkGroup: THREE.Group;

  private topology: NetworkTopology | null = null;
  private layout: NetworkLayout | null = null;
  private lastSnapshot: NetworkSnapshot | null = null;
  private layerStats: LayerStat[] | null = null;
  private dominantPath: DominantPathResult | null = null;
  private layerSpread = 1.0;

  // Smooth Camera Fly-To state
  private flyActive = false;
  private flyProgress = 0;
  private flyDuration = 0.65;
  private flyStartPos = new THREE.Vector3();
  private flyEndPos = new THREE.Vector3();
  private flyStartTarget = new THREE.Vector3();
  private flyEndTarget = new THREE.Vector3();

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedSeconds = 0;
  private onFrame: FrameCallback | null = null;
  private resizeObserver: ResizeObserver;
  private disposed = false;

  constructor(container: HTMLElement) {
    this.container = container;
    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);
    this.renderer.setClearColor(0x020203, 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    container.appendChild(this.renderer.domElement);

    // Pure pitch-black editorial scene & subtle depth fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020203);
    this.scene.fog = new THREE.FogExp2(0x020203, 0.0085);

    this.camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 280);
    this.camera.position.set(4, 3.5, 28);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.95;
    this.controls.panSpeed = 0.75;
    this.controls.minDistance = 4.0;
    this.controls.maxDistance = 96;
    this.controls.target.set(0, 0, 0);
    // Cancel automatic camera flight if user manually grabs the scene
    this.controls.addEventListener('start', () => {
      this.flyActive = false;
    });

    // 3D Layers
    this.starfield = new StarfieldLayer(950, pixelRatio);
    this.scene.add(this.starfield.object);

    this.networkGroup = new THREE.Group();
    this.scene.add(this.networkGroup);

    this.orbitRings = new OrbitRingsLayer();
    this.residualArcs = new ResidualArcsLayer();
    this.manifoldSurface = new ManifoldSurfaceLayer();
    this.synapses = new SynapseLayer();
    this.neurons = new NeuronLayer(pixelRatio);
    this.pulses = new PulseLayer(pixelRatio);
    this.networkGroup.add(this.orbitRings.object);
    this.networkGroup.add(this.residualArcs.object);
    this.networkGroup.add(this.manifoldSurface.object);
    this.networkGroup.add(this.synapses.object);
    this.networkGroup.add(this.neurons.object);
    this.networkGroup.add(this.pulses.object);

    // Semantic Zoom 2D Canvas overlay
    this.semanticOverlay = new SemanticOverlay(container, width, height, pixelRatio);

    // Selective Optical Bloom post-processing (caustic glow on overlapping white filaments)
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.44, // subtle editorial optical strength
      0.36, // tight halo radius
      0.62  // high threshold: only bright caustic hubs & pulses bloom
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.startLoop();
  }

  public setTopology(
    topology: NetworkTopology,
    initialSnapshot?: NetworkSnapshot,
    layerStats?: LayerStat[]
  ): NetworkLayout {
    this.topology = topology;
    const layout = computeNetworkLayout(topology, this.layerSpread);
    this.layout = layout;
    this.dominantPath = null;
    this.layerStats = layerStats ?? null;

    this.orbitRings.rebuild(layout);
    this.residualArcs.rebuild(layout);
    this.neurons.rebuild(layout);
    this.synapses.rebuild(layout);
    this.pulses.rebuild(layout);

    let maxRingR = 4.0;
    for (let l = 0; l < layout.layerRadii.length; l++) {
      if (layout.layerRadii[l]! > maxRingR) maxRingR = layout.layerRadii[l]!;
    }
    this.manifoldSurface.setBaseY(-(maxRingR + 3.4));

    if (initialSnapshot) {
      this.updateSnapshot(initialSnapshot, layerStats);
    }

    this.frameCameraToBounds(layout.boundsRadius);
    return layout;
  }

  /**
   * Dynamically explodes or compresses layer spacing along the X axis (0.5x – 2.0x)
   * without resetting training or jumping the camera.
   */
  public setLayerSpread(multiplier: number): void {
    const clamped = Math.max(0.5, Math.min(2.0, multiplier));
    if (Math.abs(this.layerSpread - clamped) < 0.005) return;
    this.layerSpread = clamped;
    if (!this.topology) return;

    const layout = computeNetworkLayout(this.topology, this.layerSpread);
    this.layout = layout;
    this.orbitRings.rebuild(layout);
    this.residualArcs.rebuild(layout);
    this.neurons.rebuild(layout);
    this.synapses.rebuild(layout);
    this.pulses.rebuild(layout);

    let maxRingR = 4.0;
    for (let l = 0; l < layout.layerRadii.length; l++) {
      if (layout.layerRadii[l]! > maxRingR) maxRingR = layout.layerRadii[l]!;
    }
    this.manifoldSurface.setBaseY(-(maxRingR + 3.4));

    if (this.lastSnapshot) {
      this.neurons.updateFromSnapshot(this.lastSnapshot);
      this.synapses.updateFromSnapshot(this.lastSnapshot);
    }
    if (this.dominantPath) {
      this.neurons.setDominantIsolation(this.dominantPath);
      this.synapses.setDominantIsolation(this.dominantPath);
      this.pulses.setDominantIsolation(this.dominantPath);
    }
  }

  /**
   * Smoothly flies the camera directly in front of the requested layer hub.
   */
  public flyToLayer(layerIndex: number): void {
    if (!this.layout) return;
    const clamped = Math.max(0, Math.min(this.layout.layerSizes.length - 1, layerIndex));
    const x = this.layout.layerXPositions[clamped]!;
    const r = Math.max(2.2, this.layout.layerRadii[clamped]!);
    const dist = Math.max(9.5, r * 2.55);

    this.flyStartPos.copy(this.camera.position);
    this.flyStartTarget.copy(this.controls.target);
    this.flyEndTarget.set(x, 0, 0);
    // Slight oblique angle so the circular hub and incoming/outgoing curves stay dramatic
    this.flyEndPos.set(x + dist * 0.28, r * 0.22, dist);
    this.flyProgress = 0;
    this.flyActive = true;
  }

  public updateSnapshot(
    snapshot: NetworkSnapshot,
    layerStats?: LayerStat[]
  ): void {
    this.lastSnapshot = snapshot;
    if (layerStats) this.layerStats = layerStats;
    this.neurons.updateFromSnapshot(snapshot);
    this.synapses.updateFromSnapshot(snapshot);
  }

  public emitPulseWave(snapshot: NetworkSnapshot, mode: PulseMode = 'train'): void {
    this.pulses.emitWave(snapshot, mode);
  }

  /**
   * Applies 3-tier Dominant Path isolation across neurons, curved filaments,
   * signal pulses, and Semantic Zoom micro-labels.
   */
  public setDominantIsolation(path: DominantPathResult | null): void {
    this.dominantPath = path;
    this.neurons.setDominantIsolation(path);
    this.synapses.setDominantIsolation(path);
    this.pulses.setDominantIsolation(path);
  }

  public setOnFrame(cb: FrameCallback | null): void {
    this.onFrame = cb;
  }

  public setResidualVisible(visible: boolean): void {
    this.residualArcs.setVisible(visible);
  }

  public setManifoldVisible(visible: boolean): void {
    this.manifoldSurface.setVisible(visible);
  }

  public isManifoldVisible(): boolean {
    return this.manifoldSurface.isVisible();
  }

  public getManifoldResolution(): number {
    return this.manifoldSurface.resolution;
  }

  public updateManifoldGrid(grid: Float32Array): void {
    this.manifoldSurface.updateFromGrid(grid);
  }

  public setLensMode(mode: SynapseLensMode): void {
    this.synapses.setLensMode(mode);
    if (this.lastSnapshot) {
      this.synapses.updateFromSnapshot(this.lastSnapshot);
    }
  }

  public setBloomEnabled(enabled: boolean): void {
    this.bloomEnabled = enabled;
  }

  public isBloomEnabled(): boolean {
    return this.bloomEnabled;
  }

  public resetCamera(): void {
    const radius = this.layout?.boundsRadius ?? 14;
    this.frameCameraToBounds(radius);
  }

  public getCamera(): THREE.PerspectiveCamera {
    return this.camera;
  }

  public getNetworkGroup(): THREE.Group {
    return this.networkGroup;
  }

  public getLayout(): NetworkLayout | null {
    return this.layout;
  }

  public getDomElement(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public getPixelRatio(): number {
    return this.renderer.getPixelRatio();
  }

  private frameCameraToBounds(boundsRadius: number): void {
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const aspect = Math.max(this.camera.aspect, 0.75);
    const horizFov = 2 * Math.atan(Math.tan(fovRad * 0.5) * aspect);
    const minFov = Math.min(fovRad, horizFov);
    const distance = Math.max(15, (boundsRadius / Math.sin(minFov * 0.5)) * 0.86);

    // Slight dramatic oblique angle so circular hubs & curved depth shine immediately
    this.camera.position.set(distance * 0.24, distance * 0.14, distance * 0.94);
    this.controls.target.set(0, 0, 0);
    this.controls.update();
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);

    this.starfield.setPixelRatio(pixelRatio);
    this.neurons.setPixelRatio(pixelRatio);
    this.pulses.setPixelRatio(pixelRatio);
    this.semanticOverlay.resize(width, height, pixelRatio);
  }

  private startLoop(): void {
    this.lastTimestamp = performance.now();

    const tick = (now: number) => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(tick);

      const deltaSeconds = Math.min((now - this.lastTimestamp) / 1000, 0.05);
      this.lastTimestamp = now;
      this.elapsedSeconds += deltaSeconds;

      this.starfield.update(deltaSeconds);
      this.neurons.updateTime(this.elapsedSeconds);
      this.onFrame?.(deltaSeconds, this.elapsedSeconds);
      this.pulses.update(deltaSeconds);

      if (this.flyActive) {
        this.flyProgress = Math.min(1, this.flyProgress + deltaSeconds / this.flyDuration);
        // Smooth cubic ease-out
        const ease = 1 - Math.pow(1 - this.flyProgress, 3);
        this.camera.position.lerpVectors(this.flyStartPos, this.flyEndPos, ease);
        this.controls.target.lerpVectors(this.flyStartTarget, this.flyEndTarget, ease);
        if (this.flyProgress >= 1) {
          this.flyActive = false;
        }
      }

      this.controls.update();
      if (this.bloomEnabled) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
      this.semanticOverlay.render(
        this.camera,
        this.layout,
        this.lastSnapshot,
        this.layerStats,
        this.dominantPath
      );
    };

    this.rafId = requestAnimationFrame(tick);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    this.resizeObserver.disconnect();
    this.controls.dispose();
    this.starfield.dispose();
    this.orbitRings.dispose();
    this.residualArcs.dispose();
    this.manifoldSurface.dispose();
    this.neurons.dispose();
    this.synapses.dispose();
    this.pulses.dispose();
    this.semanticOverlay.dispose();
    this.bloomPass.dispose();
    this.composer.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
