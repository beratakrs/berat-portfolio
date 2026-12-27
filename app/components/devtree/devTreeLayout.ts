import { Position, type Edge, type Node } from "@xyflow/react";
import {
  CATEGORY_META,
  DEV_TREE_NODE_MAP,
  type DevTreeCategory,
  type DevTreeLevel,
  type DevTreeNode,
  type DevTreeStatus,
} from "./devTreeData";

export type TreeNodeData = {
  id: string;
  title: string;
  category: DevTreeCategory;
  level: DevTreeLevel;
  status: DevTreeStatus;
  childCount: number;
  isExpanded: boolean;
  isSelected: boolean;
  isOnActivePath: boolean;
  isSearchMatch: boolean;
  onToggleExpand: (nodeId: string) => void;
};

export type DevTreeFlowNode = Node<TreeNodeData, "devTreeNode">;

/** Horizontal X coordinate for each hierarchy level (left-to-right). */
export const LEVEL_X_OFFSET: Record<DevTreeLevel, number> = {
  0: 0,
  1: 368,
  2: 728,
  3: 1084,
};

/** Approximate rendered card dimensions used for centering and overlap verification. */
export const NODE_DIMENSIONS: Record<
  DevTreeLevel,
  { width: number; height: number; slotHeight: number }
> = {
  0: { width: 272, height: 76, slotHeight: 96 },
  1: { width: 260, height: 62, slotHeight: 78 },
  2: { width: 254, height: 52, slotHeight: 68 },
  3: { width: 266, height: 46, slotHeight: 62 },
};

function hexWithAlpha(hex: string, alphaHex: string): string {
  return `${hex}${alphaHex}`;
}

/**
 * Walks up parentId links from `selectedNodeId` to `root`
 * to highlight the active lineage path (both nodes and edges).
 */
export function getActiveLineage(selectedNodeId: string | null): {
  nodeIds: Set<string>;
  edgeIds: Set<string>;
} {
  const nodeIds = new Set<string>();
  const edgeIds = new Set<string>();

  let currentId = selectedNodeId;
  while (currentId) {
    const current = DEV_TREE_NODE_MAP[currentId];
    if (!current) break;
    nodeIds.add(current.id);
    if (current.parentId) {
      edgeIds.add(`edge-${current.parentId}-${current.id}`);
    }
    currentId = current.parentId;
  }

  return { nodeIds, edgeIds };
}

export interface BuildTreeLayoutParams {
  allNodes: DevTreeNode[];
  expandedIds: Set<string>;
  selectedNodeId: string | null;
  searchMatchIds?: Set<string>;
  onToggleExpand: (nodeId: string) => void;
}

export interface TreeLayoutResult {
  nodes: DevTreeFlowNode[];
  edges: Edge[];
}

/**
 * Builds collision-free left-to-right React Flow nodes and edges
 * respecting progressive disclosure (`expandedIds`) and active path highlighting.
 */
export function buildHorizontalTreeLayout({
  allNodes,
  expandedIds,
  selectedNodeId,
  searchMatchIds,
  onToggleExpand,
}: BuildTreeLayoutParams): TreeLayoutResult {
  // Group all children by parentId in declaration order
  const childrenByParent = new Map<string, DevTreeNode[]>();
  let rootNode: DevTreeNode | undefined;

  for (const node of allNodes) {
    if (node.parentId === null) {
      rootNode = node;
    } else {
      const list = childrenByParent.get(node.parentId);
      if (list) {
        list.push(node);
      } else {
        childrenByParent.set(node.parentId, [node]);
      }
    }
  }

  if (!rootNode) {
    return { nodes: [], edges: [] };
  }

  // Helper to get currently visible children of a node
  const getVisibleChildren = (nodeId: string): DevTreeNode[] => {
    if (!expandedIds.has(nodeId)) return [];
    return childrenByParent.get(nodeId) ?? [];
  };

  // Extra gap between adjacent sibling subtrees so expanded groups clearly separate
  const getSiblingGap = (leftChild: DevTreeNode, rightChild: DevTreeNode): number => {
    const leftExpanded = getVisibleChildren(leftChild.id).length > 0;
    const rightExpanded = getVisibleChildren(rightChild.id).length > 0;

    if (leftChild.level === 1) {
      return leftExpanded || rightExpanded ? 26 : 10;
    }
    if (leftChild.level === 2) {
      return leftExpanded || rightExpanded ? 18 : 8;
    }
    return 8;
  };

  // Pass 1: Compute exact vertical span (subtreeHeight) for every visible node
  const subtreeHeights = new Map<string, number>();

  const measureSubtree = (node: DevTreeNode): number => {
    const ownSlot = NODE_DIMENSIONS[node.level].slotHeight;
    const visibleChildren = getVisibleChildren(node.id);

    if (visibleChildren.length === 0) {
      subtreeHeights.set(node.id, ownSlot);
      return ownSlot;
    }

    let childrenSpan = 0;
    for (let i = 0; i < visibleChildren.length; i++) {
      childrenSpan += measureSubtree(visibleChildren[i]);
      if (i < visibleChildren.length - 1) {
        childrenSpan += getSiblingGap(visibleChildren[i], visibleChildren[i + 1]);
      }
    }

    const total = Math.max(ownSlot, childrenSpan);
    subtreeHeights.set(node.id, total);
    return total;
  };

  const rootTotalHeight = measureSubtree(rootNode);

  // Pass 2: Assign centerY and X coordinates top-down, centering parents across their children
  const { nodeIds: activeNodeIds, edgeIds: activeEdgeIds } =
    getActiveLineage(selectedNodeId);

  const flowNodes: DevTreeFlowNode[] = [];
  const flowEdges: Edge[] = [];

  const placeSubtree = (node: DevTreeNode, topY: number): number => {
    const visibleChildren = getVisibleChildren(node.id);
    const allChildren = childrenByParent.get(node.id) ?? [];
    const allocatedHeight = subtreeHeights.get(node.id) ?? NODE_DIMENSIONS[node.level].slotHeight;

    let centerY: number;

    if (visibleChildren.length === 0) {
      centerY = topY + allocatedHeight / 2;
    } else {
      // Compute total height of children block to center it within allocatedHeight
      let childrenBlockHeight = 0;
      for (let i = 0; i < visibleChildren.length; i++) {
        childrenBlockHeight +=
          subtreeHeights.get(visibleChildren[i].id) ??
          NODE_DIMENSIONS[visibleChildren[i].level].slotHeight;
        if (i < visibleChildren.length - 1) {
          childrenBlockHeight += getSiblingGap(
            visibleChildren[i],
            visibleChildren[i + 1]
          );
        }
      }

      let cursorY = topY + (allocatedHeight - childrenBlockHeight) / 2;
      const childCenters: number[] = [];

      for (let i = 0; i < visibleChildren.length; i++) {
        const child = visibleChildren[i];
        const childSpan =
          subtreeHeights.get(child.id) ?? NODE_DIMENSIONS[child.level].slotHeight;
        const childCenterY = placeSubtree(child, cursorY);
        childCenters.push(childCenterY);

        cursorY += childSpan;
        if (i < visibleChildren.length - 1) {
          cursorY += getSiblingGap(child, visibleChildren[i + 1]);
        }

        // Create edge from node -> child
        const edgeId = `edge-${node.id}-${child.id}`;
        const isActiveEdge = activeEdgeIds.has(edgeId);
        const childAccent = CATEGORY_META[child.category].accent;

        flowEdges.push({
          id: edgeId,
          source: node.id,
          target: child.id,
          type: "default", // Smooth horizontal cubic Bezier curve
          animated: false,
          zIndex: isActiveEdge ? 20 : 1,
          style: isActiveEdge
            ? {
                stroke: childAccent,
                strokeWidth: 2.35,
                filter: `drop-shadow(0 0 6px ${hexWithAlpha(childAccent, "80")})`,
              }
            : {
                stroke: hexWithAlpha(childAccent, "52"), // ~32% opacity category tint
                strokeWidth: 1.35,
              },
        });
      }

      // Parent aligns cleanly between its first and last visible child
      centerY =
        (childCenters[0] + childCenters[childCenters.length - 1]) / 2;
    }

    const dims = NODE_DIMENSIONS[node.level];
    const x = LEVEL_X_OFFSET[node.level];
    const y = centerY - dims.height / 2;

    flowNodes.push({
      id: node.id,
      type: "devTreeNode",
      position: { x, y },
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
      draggable: false,
      selectable: true,
      data: {
        id: node.id,
        title: node.title,
        category: node.category,
        level: node.level,
        status: node.status,
        childCount: allChildren.length,
        isExpanded: expandedIds.has(node.id),
        isSelected: selectedNodeId === node.id,
        isOnActivePath: activeNodeIds.has(node.id),
        isSearchMatch: searchMatchIds ? searchMatchIds.has(node.id) : false,
        onToggleExpand,
      },
    });

    return centerY;
  };

  // Center the root tree around Y = 0
  placeSubtree(rootNode, -rootTotalHeight / 2);

  return { nodes: flowNodes, edges: flowEdges };
}
