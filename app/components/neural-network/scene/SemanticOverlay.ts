import * as THREE from 'three';
import type { DominantPathResult, LayerStat, NetworkSnapshot } from 'app/components/neural-network/engine';
import type { NetworkLayout } from './types';

interface ProjectedCandidate {
  nodeIdx: number;
  sx: number;
  sy: number;
  camDist: number;
  priority: number;
  isDominant: boolean;
  isFocus: boolean;
  isAnchor: boolean;
}

const MAX_MACRO_TAGS = 8;
const MAX_MICRO_TAGS = 22;

/**
 * Zero-React-re-render 2D Canvas overlay synchronized with the Three.js camera.
 * Implements Semantic Zoom:
 * - Far away: subtle curated editorial micro-tags (H2-14, 0.8472) & faint layer headers.
 * - Zoomed in: reveals live activation & bias readouts for nearby nodes without overlap.
 * - Dominant Path active: highlights the traced end-to-end signal highway nodes.
 */
export class SemanticOverlay {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private width = 1;
  private height = 1;
  private pixelRatio = 1;

  private projVec = new THREE.Vector3();
  private candidates: ProjectedCandidate[] = [];
  private placedBoxes: Array<[number, number, number, number]> = [];

  constructor(container: HTMLElement, width: number, height: number, pixelRatio: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.style.position = 'absolute';
    this.canvas.style.inset = '0';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.pointerEvents = 'none';
    this.canvas.style.zIndex = '5';
    container.appendChild(this.canvas);

    this.ctx = this.canvas.getContext('2d');
    this.resize(width, height, pixelRatio);
  }

  public resize(width: number, height: number, pixelRatio: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.pixelRatio = pixelRatio;

    this.canvas.width = Math.round(this.width * pixelRatio);
    this.canvas.height = Math.round(this.height * pixelRatio);
  }

  public render(
    camera: THREE.PerspectiveCamera,
    layout: NetworkLayout | null,
    snapshot: NetworkSnapshot | null,
    layerStats: LayerStat[] | null,
    dominantPath: DominantPathResult | null
  ): void {
    const ctx = this.ctx;
    if (!ctx) return;

    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);

    if (!layout || !snapshot) return;

    const camOriginDist = camera.position.length();
    // 0 when far away (>= 32), 1 when zoomed in close (<= 15)
    const zoomDetail = Math.max(0, Math.min(1, (32 - camOriginDist) / 17));
    const numLayers = layout.layerSizes.length;

    this.placedBoxes.length = 0;

    // 1. Subtle Layer Headers above each layer's top orbital rim
    this.drawLayerHeaders(ctx, camera, layout, layerStats, zoomDetail, dominantPath !== null);

    // 2. Gather projected node candidates
    this.candidates.length = 0;
    const { nodePositions, nodeLayers, nodeLocalIndices, totalNodes } = layout;
    const activations = snapshot.activations;

    for (let i = 0; i < totalNodes; i++) {
      const p = i * 3;
      this.projVec.set(nodePositions[p]!, nodePositions[p + 1]!, nodePositions[p + 2]!);
      const camDist = camera.position.distanceTo(this.projVec);

      this.projVec.project(camera);
      if (this.projVec.z < -1 || this.projVec.z > 1) continue;

      const sx = (this.projVec.x * 0.5 + 0.5) * this.width;
      const sy = (-this.projVec.y * 0.5 + 0.5) * this.height;

      // Keep clear of HUD edges
      if (sx < 110 || sx > this.width - 235 || sy < 48 || sy > this.height - 64) {
        continue;
      }

      const layer = nodeLayers[i]!;
      const localIdx = nodeLocalIndices[i]!;
      const absAct = Math.abs(activations[i]!);

      const isFocus = dominantPath?.focusNode === i;
      const isDominant = dominantPath ? dominantPath.pathNodes[i] === 1 : false;

      // Deterministic curated anchors so macro view stays calm & editorial
      const isAnchor =
        layer === 0 ||
        layer === numLayers - 1 ||
        localIdx === 0 ||
        localIdx === Math.floor(layout.layerSizes[layer]! * 0.5);

      if (dominantPath && !isDominant && !isFocus) {
        continue;
      }

      const priority =
        (isFocus ? 1000 : 0) +
        (isDominant ? 400 : 0) +
        (isAnchor ? 30 : 0) +
        absAct * 18 -
        camDist * 0.6;

      this.candidates.push({
        nodeIdx: i,
        sx,
        sy,
        camDist,
        priority,
        isDominant,
        isFocus,
        isAnchor,
      });
    }

    this.candidates.sort((a, b) => b.priority - a.priority);

    const maxTags = dominantPath
      ? 18
      : Math.round(MAX_MACRO_TAGS + zoomDetail * (MAX_MICRO_TAGS - MAX_MACRO_TAGS));

    let drawn = 0;
    for (let c = 0; c < this.candidates.length && drawn < maxTags; c++) {
      const cand = this.candidates[c]!;

      // When zoomed out and not isolated, only show curated anchors
      if (!dominantPath && zoomDetail < 0.2 && !cand.isAnchor) continue;

      const i = cand.nodeIdx;
      const layer = nodeLayers[i]!;
      const localIdx = nodeLocalIndices[i]!;
      const act = activations[i]!;
      const bias = snapshot.biases[i]!;

      const layerCode =
        layer === 0 ? 'IN' : layer === numLayers - 1 ? 'OUT' : `H${layer}`;
      const nodeCode = `${layerCode}-${String(localIdx + 1).padStart(2, '0')}`;

      const showDetailed = cand.isFocus || cand.isDominant || zoomDetail > 0.35;
      const boxW = showDetailed ? 92 : 52;
      const boxH = showDetailed ? 24 : 13;
      const tx = cand.sx + 9;
      const ty = cand.sy - (showDetailed ? 12 : 6);

      if (this.overlaps(tx, ty, boxW, boxH)) continue;
      this.placedBoxes.push([tx, ty, boxW, boxH]);
      drawn++;

      const alpha = cand.isFocus
        ? 0.98
        : cand.isDominant
          ? 0.88
          : cand.isAnchor
            ? 0.44 + zoomDetail * 0.44
            : Math.min(0.85, zoomDetail * 0.92);

      // Subtle leader hairline from node to tag
      ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.35).toFixed(2)})`;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(cand.sx + 3, cand.sy);
      ctx.lineTo(tx, cand.sy);
      ctx.stroke();

      // Micro tag badge (cyan for dominant/negative/edge, bone-white for positive)
      const useCyan = cand.isFocus || act < 0 || layer === 0 || layer === numLayers - 1;
      ctx.fillStyle = useCyan
        ? `rgba(116, 212, 228, ${(alpha * 0.92).toFixed(2)})`
        : `rgba(244, 245, 247, ${(alpha * 0.86).toFixed(2)})`;
      ctx.fillRect(tx, ty, 42, 12);

      ctx.font = '600 8.5px "JetBrains Mono", Consolas, monospace';
      ctx.fillStyle = '#020203';
      ctx.fillText(nodeCode, tx + 3, ty + 9);

      // Numeric readout beside or below badge
      if (showDetailed) {
        ctx.font = '400 8.5px "JetBrains Mono", Consolas, monospace';
        ctx.fillStyle = `rgba(228, 228, 231, ${(alpha * 0.9).toFixed(2)})`;
        const actStr = `${act >= 0 ? '+' : ''}${act.toFixed(3)}`;
        ctx.fillText(actStr, tx + 46, ty + 9);

        if (layer > 0) {
          const isMuted = snapshot.mutedNodes[i] === 1;
          ctx.fillStyle = isMuted
            ? `rgba(244, 63, 94, ${alpha.toFixed(2)})`
            : `rgba(161, 161, 170, ${(alpha * 0.72).toFixed(2)})`;
          ctx.fillText(
            isMuted ? 'MUTED' : `b:${bias >= 0 ? '+' : ''}${bias.toFixed(2)}`,
            tx + 1,
            ty + 21
          );
        } else if (dominantPath?.topInputNode === localIdx) {
          ctx.fillStyle = `rgba(116, 212, 228, ${alpha.toFixed(2)})`;
          ctx.fillText('TOP SRC', tx + 1, ty + 21);
        }
      } else {
        // Macro editorial numeric whisper (like 54.7831 in reference)
        ctx.font = '400 8px "JetBrains Mono", Consolas, monospace';
        ctx.fillStyle = `rgba(212, 212, 216, ${(alpha * 0.65).toFixed(2)})`;
        ctx.fillText(Math.abs(act).toFixed(4), tx + 46, ty + 9);
      }
    }
  }

  private drawLayerHeaders(
    ctx: CanvasRenderingContext2D,
    camera: THREE.PerspectiveCamera,
    layout: NetworkLayout,
    layerStats: LayerStat[] | null,
    zoomDetail: number,
    isIsolated: boolean
  ): void {
    const numLayers = layout.layerSizes.length;
    const baseAlpha = isIsolated ? 0.22 : 0.32 + zoomDetail * 0.42;

    for (let l = 0; l < numLayers; l++) {
      const x = layout.layerXPositions[l]!;
      const r = layout.layerRadii[l]!;
      const topY = (r > 0 ? r : 1.1) + 0.9;

      this.projVec.set(x, topY, 0);
      this.projVec.project(camera);
      if (this.projVec.z < -1 || this.projVec.z > 1) continue;

      const sx = (this.projVec.x * 0.5 + 0.5) * this.width;
      const sy = (-this.projVec.y * 0.5 + 0.5) * this.height;
      if (sx < 80 || sx > this.width - 210 || sy < 28 || sy > this.height - 40) {
        continue;
      }

      const name = l === 0 ? 'IN' : l === numLayers - 1 ? 'OUT' : `L${l}`;
      const stat = layerStats?.[l];
      const text =
        zoomDetail > 0.35 && stat
          ? `${name} · ${layout.layerSizes[l]}N · μ${stat.meanAbsActivation.toFixed(2)}`
          : `${name} — ${layout.layerSizes[l]}`;

      ctx.font = '400 9px "JetBrains Mono", Consolas, monospace';
      ctx.fillStyle = `rgba(212, 212, 216, ${baseAlpha.toFixed(2)})`;
      ctx.textAlign = 'center';
      ctx.fillText(text, sx, sy);
      ctx.textAlign = 'left';
    }
  }

  private overlaps(x: number, y: number, w: number, h: number): boolean {
    const pad = 4;
    for (let i = 0; i < this.placedBoxes.length; i++) {
      const [bx, by, bw, bh] = this.placedBoxes[i]!;
      if (
        x < bx + bw + pad &&
        x + w + pad > bx &&
        y < by + bh + pad &&
        y + h + pad > by
      ) {
        return true;
      }
    }
    return false;
  }

  public dispose(): void {
    if (this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
  }
}
