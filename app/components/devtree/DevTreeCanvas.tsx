"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Background,
  BackgroundVariant,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type NodeMouseHandler,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Maximize2, Minus, Plus } from "lucide-react";
import {
  CATEGORY_META,
  DEV_TREE_NODE_MAP,
  DEV_TREE_NODES,
  getChildrenOfNode,
  type DevTreeNode,
} from "./devTreeData";
import {
  buildHorizontalTreeLayout,
  NODE_DIMENSIONS,
  type DevTreeFlowNode,
} from "./devTreeLayout";
import { TreeNode } from "./TreeNode";
import { NodeDrawer } from "./NodeDrawer";
import {
  CATEGORY_FILTER_OPTIONS,
  FloatingHeader,
  type CategoryFilterId,
} from "./FloatingHeader";

const nodeTypes: NodeTypes = {
  devTreeNode: TreeNode,
};

/** Collects all descendant IDs of a node so collapsing a parent resets its subtree cleanly. */
function collectDescendantIds(parentId: string): string[] {
  const result: string[] = [];
  const stack = [...getChildrenOfNode(parentId)];
  while (stack.length > 0) {
    const current = stack.pop()!;
    result.push(current.id);
    const children = getChildrenOfNode(current.id);
    for (const child of children) {
      stack.push(child);
    }
  }
  return result;
}

/** Collects all ancestor IDs of a node (excluding itself) so jumping to a node makes it visible. */
function collectAncestorIds(nodeId: string): string[] {
  const ancestors: string[] = [];
  let current = DEV_TREE_NODE_MAP[nodeId];
  while (current && current.parentId) {
    ancestors.push(current.parentId);
    current = DEV_TREE_NODE_MAP[current.parentId];
  }
  return ancestors;
}

function DevTreeFlowInner() {
  // Initial progressive disclosure: ONLY root + 8 level-1 main branches are visible
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set(["root"])
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<CategoryFilterId>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const focusTargetRef = useRef<{
    nodeId?: string;
    mode: "expand" | "jump" | "fit";
  } | null>(null);

  const { fitView, zoomIn, zoomOut, setCenter, getZoom } = useReactFlow();

  // Filter dataset by active quick-category filter (always keeping root)
  const filteredAllNodes = useMemo(() => {
    const filterOption = CATEGORY_FILTER_OPTIONS.find(
      (f) => f.id === activeFilter
    );
    if (!filterOption || !filterOption.categories) {
      return DEV_TREE_NODES;
    }
    const allowed = new Set(filterOption.categories);
    return DEV_TREE_NODES.filter(
      (node) => node.id === "root" || allowed.has(node.category)
    );
  }, [activeFilter]);

  // Live search across all concepts (prioritizing title matches)
  const searchResults = useMemo(() => {
    const normalized = searchQuery.trim().toLocaleLowerCase("tr-TR");
    if (!normalized) return [];

    const titleMatches: DevTreeNode[] = [];
    const contentMatches: DevTreeNode[] = [];

    for (const node of DEV_TREE_NODES) {
      const titleLower = node.title.toLocaleLowerCase("tr-TR");
      const catLower =
        CATEGORY_META[node.category].label.toLocaleLowerCase("tr-TR");
      if (titleLower.includes(normalized) || catLower.includes(normalized)) {
        titleMatches.push(node);
      } else if (
        node.summary.toLocaleLowerCase("tr-TR").includes(normalized) ||
        node.vibecodingWarning.toLocaleLowerCase("tr-TR").includes(normalized)
      ) {
        contentMatches.push(node);
      }
    }

    return [...titleMatches, ...contentMatches];
  }, [searchQuery]);

  const searchMatchIds = useMemo(() => {
    if (searchResults.length === 0) return undefined;
    return new Set(searchResults.map((n) => n.id));
  }, [searchResults]);

  // Check if all expandable nodes in current filtered view are expanded
  const expandableIdsInView = useMemo(() => {
    const parentSet = new Set<string>();
    for (const node of filteredAllNodes) {
      if (node.parentId) parentSet.add(node.parentId);
    }
    return Array.from(parentSet);
  }, [filteredAllNodes]);

  const isAllExpanded = useMemo(
    () =>
      expandableIdsInView.length > 0 &&
      expandableIdsInView.every((id) => expandedIds.has(id)),
    [expandableIdsInView, expandedIds]
  );

  const handleToggleExpand = useCallback((nodeId: string) => {
    setSelectedNodeId(nodeId);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
        for (const descId of collectDescendantIds(nodeId)) {
          next.delete(descId);
        }
        focusTargetRef.current = null;
      } else {
        next.add(nodeId);
        focusTargetRef.current = { nodeId, mode: "expand" };
      }
      return next;
    });
  }, []);

  const handleNavigateToNode = useCallback((targetId: string) => {
    if (!DEV_TREE_NODE_MAP[targetId]) return;

    setSelectedNodeId(targetId);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      for (const ancestorId of collectAncestorIds(targetId)) {
        next.add(ancestorId);
      }
      return next;
    });
    focusTargetRef.current = { nodeId: targetId, mode: "jump" };
  }, []);

  const handleSelectSearchResult = useCallback(
    (node: DevTreeNode) => {
      // Ensure category filter doesn't hide the searched node
      const currentFilter = CATEGORY_FILTER_OPTIONS.find(
        (f) => f.id === activeFilter
      );
      if (
        currentFilter?.categories &&
        node.id !== "root" &&
        !currentFilter.categories.includes(node.category)
      ) {
        setActiveFilter("all");
      }

      setExpandedIds((prev) => {
        const next = new Set(prev);
        for (const ancestorId of collectAncestorIds(node.id)) {
          next.add(ancestorId);
        }
        return next;
      });
      setSelectedNodeId(node.id);
      focusTargetRef.current = { nodeId: node.id, mode: "jump" };
    },
    [activeFilter]
  );

  const handleFilterChange = useCallback((filterId: CategoryFilterId) => {
    setActiveFilter(filterId);
    setSelectedNodeId(null);

    const option = CATEGORY_FILTER_OPTIONS.find((f) => f.id === filterId);
    if (!option || !option.categories) {
      setExpandedIds(new Set(["root"]));
    } else {
      const allowed = new Set(option.categories);
      const branchIds = DEV_TREE_NODES.filter(
        (n) => n.level === 1 && allowed.has(n.category)
      ).map((n) => n.id);
      setExpandedIds(new Set(["root", ...branchIds]));
    }
    focusTargetRef.current = { mode: "fit" };
  }, []);

  const handleToggleExpandAll = useCallback(() => {
    if (isAllExpanded) {
      setExpandedIds(new Set(["root"]));
      setSelectedNodeId(null);
    } else {
      setExpandedIds(new Set(expandableIdsInView));
    }
    focusTargetRef.current = { mode: "fit" };
  }, [isAllExpanded, expandableIdsInView]);

  const handleCloseDrawer = useCallback(() => {
    setSelectedNodeId(null);
  }, []);

  const { nodes, edges } = useMemo(
    () =>
      buildHorizontalTreeLayout({
        allNodes: filteredAllNodes,
        expandedIds,
        selectedNodeId,
        searchMatchIds,
        onToggleExpand: handleToggleExpand,
      }),
    [
      filteredAllNodes,
      expandedIds,
      selectedNodeId,
      searchMatchIds,
      handleToggleExpand,
    ]
  );

  const selectedNode = useMemo(
    () => (selectedNodeId ? DEV_TREE_NODE_MAP[selectedNodeId] ?? null : null),
    [selectedNodeId]
  );
  const isDrawerOpen = selectedNode !== null;

  // Smoothly frame newly opened branches, jumped-to search targets, or filter changes
  useEffect(() => {
    const focusTarget = focusTargetRef.current;
    if (!focusTarget) return;
    focusTargetRef.current = null;

    const timer = window.setTimeout(() => {
      if (focusTarget.mode === "fit") {
        void fitView({
          duration: 380,
          padding: 0.2,
          maxZoom: 1.02,
          minZoom: 0.25,
        });
        return;
      }

      if (!focusTarget.nodeId) return;
      const targetNode = nodes.find((n) => n.id === focusTarget.nodeId);
      if (!targetNode) return;

      if (focusTarget.mode === "jump") {
        const dims = NODE_DIMENSIONS[targetNode.data.level];
        const targetZoom = Math.max(Math.min(getZoom(), 1.02), 0.82);
        const drawerOffsetX = window.innerWidth >= 768 ? 140 / targetZoom : 0;
        void setCenter(
          targetNode.position.x + dims.width / 2 + drawerOffsetX,
          targetNode.position.y + dims.height / 2,
          { zoom: targetZoom, duration: 380 }
        );
        return;
      }

      if (nodes.length <= 24) {
        void fitView({
          duration: 360,
          padding: 0.22,
          maxZoom: 1.0,
          minZoom: 0.55,
        });
        return;
      }

      const childIds = new Set(
        getChildrenOfNode(focusTarget.nodeId).map((c) => c.id)
      );
      const targetGroup = nodes.filter(
        (n) => n.id === focusTarget.nodeId || childIds.has(n.id)
      );

      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;

      for (const n of targetGroup) {
        const dims = NODE_DIMENSIONS[n.data.level];
        minX = Math.min(minX, n.position.x);
        maxX = Math.max(maxX, n.position.x + dims.width);
        minY = Math.min(minY, n.position.y);
        maxY = Math.max(maxY, n.position.y + dims.height);
      }

      const targetZoom = Math.max(Math.min(getZoom(), 1.0), 0.72);
      const drawerOffsetX = window.innerWidth >= 768 ? 110 / targetZoom : 0;

      void setCenter((minX + maxX) / 2 + drawerOffsetX, (minY + maxY) / 2, {
        zoom: targetZoom,
        duration: 360,
      });
    }, 35);

    return () => window.clearTimeout(timer);
  }, [nodes, fitView, setCenter, getZoom]);

  const handleNodeClick: NodeMouseHandler<DevTreeFlowNode> = useCallback(
    (_event, node) => {
      if (node.data.childCount > 0) {
        handleToggleExpand(node.id);
      } else {
        setSelectedNodeId(node.id);
      }
    },
    [handleToggleExpand]
  );

  const handlePaneClick = useCallback(() => {
    setSelectedNodeId(null);
  }, []);

  const handleZoomIn = useCallback(() => {
    void zoomIn({ duration: 200 });
  }, [zoomIn]);

  const handleZoomOut = useCallback(() => {
    void zoomOut({ duration: 200 });
  }, [zoomOut]);

  const handleFitView = useCallback(() => {
    void fitView({ duration: 340, padding: 0.2, maxZoom: 1.04 });
  }, [fitView]);

  return (
    <div className="devtree-flow relative h-full w-full">
      {/* Floating Top Minimalist Control Bar */}
      <FloatingHeader
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        searchResults={searchResults}
        onSelectSearchResult={handleSelectSearchResult}
        activeFilter={activeFilter}
        onFilterChange={handleFilterChange}
        isAllExpanded={isAllExpanded}
        onToggleExpandAll={handleToggleExpandAll}
      />

      {/* Interactive 2D React Flow Canvas */}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodeClick={handleNodeClick}
        onPaneClick={handlePaneClick}
        style={{ background: "transparent", backgroundColor: "transparent" }}
        fitView
        fitViewOptions={{ padding: 0.24, maxZoom: 1.02 }}
        minZoom={0.2}
        maxZoom={1.75}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={true}
        zoomOnDoubleClick={false}
        proOptions={{ hideAttribution: true }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={26}
          size={1.25}
          color="rgba(224, 173, 39, 0.2)"
          bgColor="transparent"
        />
      </ReactFlow>

      {/* Bottom-Left Compact Status Legend */}
      <div className="pointer-events-auto absolute bottom-4 left-4 z-20 flex items-center gap-3 rounded-xl border border-white/10 bg-[#0a171b]/85 px-3 py-1.5 text-[10.5px] text-slate-300 shadow-xl shadow-black/50 backdrop-blur-md sm:bottom-5 sm:left-5">
        <span className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-full bg-[#10B981]"
            style={{ boxShadow: "0 0 7px rgba(16, 185, 129, 0.55)" }}
          />
          <span>Hakimim</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="h-2 w-2 rounded-full bg-[#F59E0B]"
            style={{ boxShadow: "0 0 7px rgba(245, 158, 11, 0.5)" }}
          />
          <span>Öğreniyorum</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#64748B]" />
          <span>Planlandı</span>
        </span>
      </div>

      {/* Bottom-Right Simplified Dark-Theme Zoom / Fit Controls */}
      <div
        className={`pointer-events-auto absolute bottom-4 z-20 flex items-center gap-1 rounded-xl border border-white/10 bg-[#0a171b]/85 p-1 shadow-xl shadow-black/50 backdrop-blur-md transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:bottom-5 ${
          isDrawerOpen ? "right-4 sm:right-[452px]" : "right-4 sm:right-5"
        }`}
      >
        <button
          type="button"
          onClick={handleZoomIn}
          title="Yakınlaştır"
          aria-label="Yakınlaştır"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          title="Uzaklaştır"
          aria-label="Uzaklaştır"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
        >
          <Minus className="h-4 w-4" />
        </button>
        <div className="mx-0.5 h-4 w-px bg-white/10" />
        <button
          type="button"
          onClick={handleFitView}
          title="Ekrana Sığdır"
          aria-label="Ekrana Sığdır"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/[0.08] hover:text-white"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Right-Side Animated Concept Detail Drawer */}
      <NodeDrawer
        node={selectedNode}
        onClose={handleCloseDrawer}
        onNavigateToNode={handleNavigateToNode}
      />
    </div>
  );
}

export function DevTreeCanvas() {
  return (
    <ReactFlowProvider>
      <DevTreeFlowInner />
    </ReactFlowProvider>
  );
}

export default DevTreeCanvas;
