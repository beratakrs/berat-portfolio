export interface SubHubRing {
  x: number;
  y: number;
  z: number;
  radiusY: number;
  radiusZ: number;
}

export interface NetworkLayout {
  layerSizes: number[];
  totalNodes: number;
  totalEdges: number;
  /** Flat [x, y, z] per node (length = totalNodes * 3) */
  nodePositions: Float32Array;
  /** Layer index for each node (length = totalNodes) */
  nodeLayers: Uint16Array;
  /** Index within its layer for each node (length = totalNodes) */
  nodeLocalIndices: Uint16Array;
  /** Flat [srcNodeIdx, dstNodeIdx] per edge (length = totalEdges * 2) */
  edgeNodeIndices: Uint32Array;
  /**
   * Cubic Bezier control points per edge: [c1x, c1y, c1z, c2x, c2y, c2z]
   * (length = totalEdges * 6). Shared by SynapseLayer and PulseLayer so pulses
   * ride smoothly along the exact curved filaments.
   */
  edgeControlPoints: Float32Array;
  /** X coordinate of each layer */
  layerXPositions: Float32Array;
  /** Characteristic ring radius per layer */
  layerRadii: Float32Array;
  /** Interlocking satellite sub-hub circles for dense layers */
  subHubs: SubHubRing[];
  /** Bounding sphere radius for automatic camera framing */
  boundsRadius: number;
}

export interface SceneSelectionState {
  hoveredNode: number | null;
  selectedNode: number | null;
}
