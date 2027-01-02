import * as THREE from 'three';

const GRID_RES = 34;
const SPAN_WORLD = 14.5;
const HEIGHT_SCALE = 3.2;

/**
 * Renders a live 3D wireframe Decision Manifold topography beneath the network
 * for 2D datasets (Class 1 = elevated bone-white peaks, Class 0 = glacial-cyan valleys),
 * showing how the neural network warps 2D input space into separable elevations.
 */
export class ManifoldSurfaceLayer {
  public readonly object: THREE.LineSegments;
  private geometry: THREE.BufferGeometry;
  private material: THREE.LineBasicMaterial;
  private positionAttr: THREE.BufferAttribute;
  private colorAttr: THREE.BufferAttribute;
  private baseY = -8.2;

  // Reusable grid buffer for zero-allocation updates
  public readonly resolution = GRID_RES;

  constructor() {
    const segsPerAxis = GRID_RES * (GRID_RES - 1);
    const totalSegments = segsPerAxis * 2;
    const totalVerts = totalSegments * 2;

    const positions = new Float32Array(totalVerts * 3);
    const colors = new Float32Array(totalVerts * 3);

    this.positionAttr = new THREE.BufferAttribute(positions, 3);
    this.positionAttr.setUsage(THREE.DynamicDrawUsage);
    this.colorAttr = new THREE.BufferAttribute(colors, 3);
    this.colorAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', this.positionAttr);
    this.geometry.setAttribute('color', this.colorAttr);

    this.material = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.object = new THREE.LineSegments(this.geometry, this.material);
    this.object.visible = false;
    this.object.renderOrder = 0;
  }

  public setVisible(visible: boolean): void {
    this.object.visible = visible;
  }

  public isVisible(): boolean {
    return this.object.visible;
  }

  public setBaseY(y: number): void {
    this.baseY = y;
  }

  /**
   * Updates all wireframe vertices directly from a GRID_RES×GRID_RES prediction grid.
   */
  public updateFromGrid(grid: Float32Array): void {
    if (grid.length < GRID_RES * GRID_RES) return;

    const pos = this.positionAttr.array as Float32Array;
    const col = this.colorAttr.array as Float32Array;
    const half = SPAN_WORLD * 0.5;
    const step = SPAN_WORLD / (GRID_RES - 1);
    const baseY = this.baseY;

    let cursor = 0;

    const writeVertex = (row: number, colIdx: number) => {
      const prob = grid[row * GRID_RES + colIdx]!;
      const x = -half + colIdx * step;
      const z = -half + row * step;
      const y = baseY + (prob - 0.5) * HEIGHT_SCALE;

      const p3 = cursor * 3;
      pos[p3] = x;
      pos[p3 + 1] = y;
      pos[p3 + 2] = z;

      // Decision contour (near 0.5) glows brightest; peaks = bone-white, valleys = glacial cyan
      const contourBoost = Math.exp(-Math.pow((prob - 0.5) * 9.0, 2)) * 0.45;
      if (prob >= 0.5) {
        const s = (prob - 0.5) * 2;
        const luma = Math.min(1, 0.42 + s * 0.55 + contourBoost);
        col[p3] = luma;
        col[p3 + 1] = luma;
        col[p3 + 2] = Math.min(1, luma + 0.03);
      } else {
        const s = (0.5 - prob) * 2;
        col[p3] = Math.min(1, 0.16 + s * 0.28 + contourBoost * 0.6);
        col[p3 + 1] = Math.min(1, 0.34 + s * 0.48 + contourBoost * 0.7);
        col[p3 + 2] = Math.min(1, 0.42 + s * 0.5 + contourBoost * 0.7);
      }

      cursor++;
    };

    // Horizontal lines
    for (let r = 0; r < GRID_RES; r++) {
      for (let c = 0; c < GRID_RES - 1; c++) {
        writeVertex(r, c);
        writeVertex(r, c + 1);
      }
    }

    // Vertical lines
    for (let c = 0; c < GRID_RES; c++) {
      for (let r = 0; r < GRID_RES - 1; r++) {
        writeVertex(r, c);
        writeVertex(r + 1, c);
      }
    }

    this.positionAttr.needsUpdate = true;
    this.colorAttr.needsUpdate = true;
    this.geometry.computeBoundingSphere();
  }

  public dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}
