"use client";

import { memo, type MouseEvent } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { Minus, Plus } from "lucide-react";
import { CATEGORY_META, type DevTreeStatus } from "./devTreeData";
import type { DevTreeFlowNode } from "./devTreeLayout";
import { NodeIcon } from "./NodeIcon";

const STATUS_META: Record<
  DevTreeStatus,
  { label: string; color: string; glow: string }
> = {
  mastered: {
    label: "Hakimim",
    color: "#10B981",
    glow: "0 0 8px rgba(16, 185, 129, 0.55)",
  },
  learning: {
    label: "Öğreniyorum",
    color: "#F59E0B",
    glow: "0 0 8px rgba(245, 158, 11, 0.5)",
  },
  planned: {
    label: "Planlandı",
    color: "#64748B",
    glow: "none",
  },
};

function TreeNodeComponent({ data }: NodeProps<DevTreeFlowNode>) {
  const {
    id,
    title,
    category,
    level,
    status,
    childCount,
    isExpanded,
    isSelected,
    isOnActivePath,
    isSearchMatch,
    onToggleExpand,
  } = data;

  const catMeta = CATEGORY_META[category];
  const statusMeta = STATUS_META[status];
  const hasChildren = childCount > 0;

  const handleToggleClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onToggleExpand(id);
  };

  // Level-specific dimensions and typography
  const sizeClass =
    level === 0
      ? "w-[272px] min-h-[76px] rounded-2xl px-4 py-3"
      : level === 1
        ? "w-[260px] min-h-[62px] rounded-xl px-3.5 py-2.5"
        : level === 2
          ? "w-[254px] min-h-[52px] rounded-lg px-3 py-2"
          : "w-[266px] min-h-[46px] rounded-lg px-2.5 py-1.5";

  const titleClass =
    level === 0
      ? "text-[15px] font-semibold tracking-tight text-white"
      : level === 1
        ? "text-[13.5px] font-semibold tracking-tight text-slate-100"
        : level === 2
          ? "text-[12.5px] font-medium text-slate-200"
          : "text-[12px] font-normal text-slate-200/95";

  const iconBoxClass =
    level === 0
      ? "h-9 w-9 rounded-lg"
      : level === 1
        ? "h-7 w-7 rounded-lg"
        : "h-6 w-6 rounded-md";

  const iconSizeClass =
    level === 0
      ? "h-4 w-4"
      : level === 1
        ? "h-3.5 w-3.5"
        : "h-3.5 w-3.5";

  // Subtle dynamic border and shadow based on level + selection/path/search state
  const dynamicBorderColor = isSelected
    ? catMeta.accent
    : isSearchMatch
      ? "#38BDF8"
      : isOnActivePath
        ? catMeta.border
        : level === 0
          ? "rgba(56, 189, 248, 0.38)"
          : level === 1
            ? "rgba(255, 255, 255, 0.14)"
            : "rgba(255, 255, 255, 0.10)";

  const dynamicBoxShadow = isSelected
    ? `0 0 0 1.5px ${catMeta.accent}99, 0 0 28px -4px ${catMeta.accent}66, 0 12px 30px -10px rgba(0, 0, 0, 0.8)`
    : isSearchMatch
      ? "0 0 0 1px rgba(56, 189, 248, 0.7), 0 0 22px -4px rgba(56, 189, 248, 0.45)"
      : level === 0
        ? "0 0 32px -8px rgba(56, 189, 248, 0.32), 0 12px 28px -10px rgba(0, 0, 0, 0.75)"
        : isOnActivePath
          ? `0 6px 20px -8px ${catMeta.accent}30`
          : "0 8px 24px -10px rgba(0, 0, 0, 0.65)";

  return (
    <div
      className={`group relative flex items-center justify-between gap-2.5 border border-white/10 backdrop-blur-md transition-all duration-200 ${
        isSelected
          ? "bg-[#121B31]/95"
          : "bg-[#0D1322]/85 hover:bg-[#11192D]/90"
      } ${sizeClass}`}
      style={{
        borderColor: dynamicBorderColor,
        boxShadow: dynamicBoxShadow,
      }}
    >
      {/* Left Category Accent Bar for Level 1 & Active Path Nodes */}
      {(level === 1 || (level >= 2 && isOnActivePath)) && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full transition-opacity"
          style={{
            backgroundColor: catMeta.accent,
            opacity: isSelected || level === 1 ? 0.9 : 0.6,
          }}
        />
      )}

      {/* Target Handle (Left) — hidden for Root */}
      {level > 0 && (
        <Handle
          type="target"
          position={Position.Left}
          isConnectable={false}
          className="!-left-[4px] !h-2 !w-2 !border !border-slate-700 !bg-[#0D1322]"
          style={
            isOnActivePath
              ? { borderColor: catMeta.accent, backgroundColor: catMeta.accent }
              : undefined
          }
        />
      )}

      {/* Main Content: Language/Concept Icon Badge + Title */}
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <span
          className={`flex shrink-0 items-center justify-center border ${iconBoxClass}`}
          style={{
            backgroundColor:
              level <= 1 ? catMeta.badgeBg : "rgba(255, 255, 255, 0.04)",
            borderColor:
              level <= 1 ? catMeta.border : "rgba(255, 255, 255, 0.08)",
            color: catMeta.accent,
          }}
        >
          <NodeIcon nodeId={id} category={category} className={iconSizeClass} />
        </span>

        <div className="flex min-w-0 flex-1 flex-col">
          {level === 0 && (
            <span className="mb-0.5 font-mono text-[9.5px] font-medium uppercase tracking-[0.14em] text-sky-400/90">
              Core Root
            </span>
          )}
          <span className={`leading-snug ${titleClass}`}>{title}</span>
        </div>
      </div>

      {/* Right Controls: Status Dot + Expand/Collapse Badge */}
      <div className="flex shrink-0 items-center gap-2">
        <span
          title={`Durum: ${statusMeta.label}`}
          aria-label={`Durum: ${statusMeta.label}`}
          className="inline-block h-2 w-2 shrink-0 rounded-full"
          style={{
            backgroundColor: statusMeta.color,
            boxShadow: statusMeta.glow,
          }}
        />

        {hasChildren && (
          <button
            type="button"
            onClick={handleToggleClick}
            title={
              isExpanded
                ? "Alt dalları kapat"
                : `${childCount} alt dalı göster`
            }
            aria-expanded={isExpanded}
            aria-label={
              isExpanded
                ? `${title} alt dallarını kapat`
                : `${title} (${childCount} alt dal) aç`
            }
            className="inline-flex h-5 items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-1.5 font-mono text-[10px] font-medium text-slate-300 transition hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
            style={
              isExpanded
                ? {
                    borderColor: catMeta.border,
                    backgroundColor: catMeta.badgeBg,
                    color: catMeta.accent,
                  }
                : undefined
            }
          >
            <span>{childCount}</span>
            {isExpanded ? (
              <Minus className="h-2.5 w-2.5 stroke-[2.5]" />
            ) : (
              <Plus className="h-2.5 w-2.5 stroke-[2.5]" />
            )}
          </button>
        )}
      </div>

      {/* Source Handle (Right) — shown only when node has children */}
      {hasChildren && (
        <Handle
          type="source"
          position={Position.Right}
          isConnectable={false}
          className="!-right-[4px] !h-2 !w-2 !border !border-slate-700 !bg-[#0D1322]"
          style={
            isExpanded
              ? { borderColor: catMeta.accent, backgroundColor: catMeta.accent }
              : undefined
          }
        />
      )}
    </div>
  );
}

export const TreeNode = memo(TreeNodeComponent);
export default TreeNode;
