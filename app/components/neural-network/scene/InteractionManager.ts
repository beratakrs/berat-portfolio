import * as THREE from 'three';
import type { SceneController } from './SceneController';

export interface InteractionCallbacks {
  onHover: (nodeIndex: number | null) => void;
  onSelect: (nodeIndex: number | null) => void;
}

const CLICK_DRAG_THRESHOLD_PX = 5;

/**
 * Analytical ray-sphere picking against NetworkLayout.nodePositions.
 * More accurate and faster than default THREE.Points raycasting,
 * and cleanly distinguishes clicks from OrbitControls camera drags.
 */
export class InteractionManager {
  private scene: SceneController;
  private domElement: HTMLCanvasElement;
  private callbacks: InteractionCallbacks;

  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private nodeVec = new THREE.Vector3();
  private closestPoint = new THREE.Vector3();

  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastHovered: number | null = null;

  constructor(scene: SceneController, callbacks: InteractionCallbacks) {
    this.scene = scene;
    this.domElement = scene.getDomElement();
    this.callbacks = callbacks;

    this.domElement.addEventListener('pointermove', this.handlePointerMove);
    this.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.domElement.addEventListener('pointerleave', this.handlePointerLeave);
  }

  private pickNode(clientX: number, clientY: number): number | null {
    const layout = this.scene.getLayout();
    if (!layout || layout.totalNodes === 0) return null;

    const rect = this.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    const camera = this.scene.getCamera();
    this.raycaster.setFromCamera(this.ndc, camera);
    const ray = this.raycaster.ray;

    const positions = layout.nodePositions;
    let bestNode: number | null = null;
    let bestCamDist = Infinity;

    for (let i = 0; i < layout.totalNodes; i++) {
      const p = i * 3;
      this.nodeVec.set(positions[p]!, positions[p + 1]!, positions[p + 2]!);

      // Ignore nodes behind the camera
      const camDist = camera.position.distanceTo(this.nodeVec);
      ray.closestPointToPoint(this.nodeVec, this.closestPoint);
      const perpDist = this.closestPoint.distanceTo(this.nodeVec);

      // Scale hit radius slightly with distance so picking feels effortless at any zoom
      const hitRadius = Math.max(0.42, camDist * 0.025);
      if (perpDist <= hitRadius && camDist < bestCamDist) {
        bestCamDist = camDist;
        bestNode = i;
      }
    }

    return bestNode;
  }

  private handlePointerMove = (e: PointerEvent): void => {
    const hit = this.pickNode(e.clientX, e.clientY);
    if (hit !== this.lastHovered) {
      this.lastHovered = hit;
      this.domElement.style.cursor = hit !== null ? 'pointer' : '';
      this.callbacks.onHover(hit);
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const dx = e.clientX - this.pointerDownX;
    const dy = e.clientY - this.pointerDownY;
    if (Math.hypot(dx, dy) > CLICK_DRAG_THRESHOLD_PX) return;

    const hit = this.pickNode(e.clientX, e.clientY);
    this.callbacks.onSelect(hit);
  };

  private handlePointerLeave = (): void => {
    if (this.lastHovered !== null) {
      this.lastHovered = null;
      this.domElement.style.cursor = '';
      this.callbacks.onHover(null);
    }
  };

  public dispose(): void {
    this.domElement.removeEventListener('pointermove', this.handlePointerMove);
    this.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.domElement.removeEventListener('pointerleave', this.handlePointerLeave);
    this.domElement.style.cursor = '';
  }
}
