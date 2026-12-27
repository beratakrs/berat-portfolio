"use client";

import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  FoldVertical,
  GitBranch,
  Search,
  UnfoldVertical,
  X,
} from "lucide-react";
import {
  CATEGORY_META,
  DEV_TREE_NODE_MAP,
  type DevTreeCategory,
  type DevTreeNode,
} from "./devTreeData";
import { NodeIcon } from "./NodeIcon";

export type CategoryFilterId =
  | "all"
  | "cs-core"
  | "web"
  | "security"
  | "ai"
  | "systems";

export interface CategoryFilterOption {
  id: CategoryFilterId;
  label: string;
  categories: DevTreeCategory[] | null;
}

export const CATEGORY_FILTER_OPTIONS: CategoryFilterOption[] = [
  { id: "all", label: "Tümü", categories: null },
  {
    id: "cs-core",
    label: "CS Temelleri",
    categories: ["programming", "cs", "development"],
  },
  { id: "web", label: "Web", categories: ["web"] },
  { id: "security", label: "Güvenlik", categories: ["security"] },
  { id: "ai", label: "AI", categories: ["ai"] },
  { id: "systems", label: "Sistem", categories: ["systems", "tools"] },
];

const STATUS_DOT_COLOR: Record<DevTreeNode["status"], string> = {
  mastered: "#10B981",
  learning: "#F59E0B",
  planned: "#64748B",
};

interface FloatingHeaderProps {
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  searchResults: DevTreeNode[];
  onSelectSearchResult: (node: DevTreeNode) => void;
  activeFilter: CategoryFilterId;
  onFilterChange: (filterId: CategoryFilterId) => void;
  isAllExpanded: boolean;
  onToggleExpandAll: () => void;
}

function FloatingHeaderComponent({
  searchQuery,
  onSearchQueryChange,
  searchResults,
  onSelectSearchResult,
  activeFilter,
  onFilterChange,
  isAllExpanded,
  onToggleExpandAll,
}: FloatingHeaderProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [isEmbedded, setIsEmbedded] = useState(true);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      setIsEmbedded(window.self !== window.top);
    } catch {
      setIsEmbedded(true);
    }
  }, []);

  const visibleResults = searchResults.slice(0, 8);
  const showDropdown = isSearchOpen && searchQuery.trim().length > 0;

  // Close search dropdown on outside click
  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  // Reset highlighted index whenever query changes
  useEffect(() => {
    setHighlightedIndex(0);
  }, [searchQuery]);

  const handleSelectItem = useCallback(
    (node: DevTreeNode) => {
      onSelectSearchResult(node);
      setIsSearchOpen(false);
      inputRef.current?.blur();
    },
    [onSelectSearchResult]
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Escape") {
        setIsSearchOpen(false);
        inputRef.current?.blur();
        return;
      }

      if (visibleResults.length === 0) return;

      if (event.key === "ArrowDown") {
        event.preventDefault();
        setIsSearchOpen(true);
        setHighlightedIndex((prev) => (prev + 1) % visibleResults.length);
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setIsSearchOpen(true);
        setHighlightedIndex(
          (prev) => (prev - 1 + visibleResults.length) % visibleResults.length
        );
      } else if (event.key === "Enter") {
        event.preventDefault();
        const chosen = visibleResults[highlightedIndex] ?? visibleResults[0];
        if (chosen) {
          handleSelectItem(chosen);
        }
      }
    },
    [visibleResults, highlightedIndex, handleSelectItem]
  );

  return (
    <header className="pointer-events-none fixed left-3 right-3 top-3 z-30 flex justify-center sm:left-4 sm:right-4 sm:top-4">
      <div className="pointer-events-auto flex w-full max-w-[1440px] flex-col gap-2 rounded-2xl border border-white/10 bg-[#0a171b]/86 px-3 py-2.5 shadow-2xl shadow-black/60 backdrop-blur-xl lg:flex-row lg:items-center lg:justify-between lg:gap-3 lg:px-4">
        {/* Top Row on Mobile / Left + Center on Desktop */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
          {/* Left: Back to Projects (standalone only) + DevTree Brand */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {!isEmbedded && (
              <Link
                href="/projeler"
                title="Projelere Geri Dön"
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-xs font-medium text-slate-300 transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Projeler</span>
              </Link>
            )}

            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#e0ad27]/35 bg-[#e0ad27]/12 text-[#e0ad27]">
                <GitBranch className="h-3.5 w-3.5" />
              </span>
              <span className="text-sm font-semibold tracking-tight text-[#F4F4F6]">
                DevTree
              </span>
            </div>
          </div>

          {/* Center: Live Search Bar */}
          <div
            ref={searchContainerRef}
            className="relative min-w-0 flex-1 lg:mx-auto lg:max-w-sm"
          >
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-slate-400" />
              <input
                ref={inputRef}
                type="text"
                value={searchQuery}
                onFocus={() => setIsSearchOpen(true)}
                onChange={(e) => {
                  onSearchQueryChange(e.target.value);
                  setIsSearchOpen(true);
                }}
                onKeyDown={handleKeyDown}
                placeholder="Ara: RLS, Docker, Big O..."
                aria-label="Kavram ara"
                className="h-8 w-full rounded-xl border border-white/10 bg-[#081215]/85 pl-8.5 pr-8 text-xs text-slate-100 placeholder-slate-500 outline-none transition focus:border-[#e0ad27]/50 focus:bg-[#081215] focus:ring-2 focus:ring-[#e0ad27]/15"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    onSearchQueryChange("");
                    setIsSearchOpen(false);
                    inputRef.current?.focus();
                  }}
                  aria-label="Aramayı temizle"
                  className="absolute right-2 flex h-5 w-5 items-center justify-center rounded-md text-slate-400 transition hover:bg-white/10 hover:text-slate-100"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            {/* Instant Search Results Dropdown */}
            {showDropdown && (
              <div
                role="listbox"
                aria-label="Arama sonuçları"
                className="absolute left-0 right-0 top-10 z-50 max-h-72 overflow-y-auto rounded-xl border border-white/15 bg-[#0a171b]/95 p-1.5 shadow-2xl shadow-black/80 backdrop-blur-xl"
              >
                {visibleResults.length === 0 ? (
                  <div className="px-3 py-4 text-center text-xs text-slate-400">
                    &ldquo;{searchQuery}&rdquo; ile eşleşen kavram bulunamadı.
                  </div>
                ) : (
                  visibleResults.map((node, index) => {
                    const catMeta = CATEGORY_META[node.category];
                    const parentTitle = node.parentId
                      ? DEV_TREE_NODE_MAP[node.parentId]?.title
                      : null;
                    const isHighlighted = index === highlightedIndex;

                    return (
                      <button
                        key={node.id}
                        type="button"
                        role="option"
                        aria-selected={isHighlighted}
                        onMouseEnter={() => setHighlightedIndex(index)}
                        onClick={() => handleSelectItem(node)}
                        className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${
                          isHighlighted
                            ? "bg-sky-500/15 text-white"
                            : "text-slate-200 hover:bg-white/[0.06]"
                        }`}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <span
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/[0.04]"
                            style={{ color: catMeta.accent }}
                          >
                            <NodeIcon
                              nodeId={node.id}
                              category={node.category}
                              className="h-3.5 w-3.5"
                            />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="h-1.5 w-1.5 shrink-0 rounded-full"
                                style={{
                                  backgroundColor:
                                    STATUS_DOT_COLOR[node.status],
                                }}
                              />
                              <span className="truncate text-xs font-medium">
                                {node.title}
                              </span>
                            </div>
                            {parentTitle && (
                              <div className="mt-0.5 truncate pl-3 text-[10.5px] text-slate-400">
                                {parentTitle}
                              </div>
                            )}
                          </div>
                        </div>
                        <span
                          className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium"
                          style={{
                            backgroundColor: catMeta.badgeBg,
                            borderColor: catMeta.border,
                            color: catMeta.accent,
                          }}
                        >
                          {catMeta.label}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Horizontally Scrollable Category Filters + Expand/Collapse All Toggle */}
        <div className="flex min-w-0 items-center justify-between gap-2 border-t border-white/[0.06] pt-2 lg:border-t-0 lg:pt-0">
          <nav
            aria-label="Kategori hızlı filtreleri"
            className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
          >
            {CATEGORY_FILTER_OPTIONS.map((filter) => {
              const isActive = activeFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => onFilterChange(filter.id)}
                  className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                    isActive
                      ? "border border-[#e0ad27]/45 bg-[#e0ad27]/14 text-[#f5d06a] shadow-sm shadow-[#e0ad27]/10"
                      : "border border-transparent text-slate-400 hover:bg-white/[0.06] hover:text-slate-200"
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </nav>

          <div className="h-4 w-px shrink-0 bg-white/10" />

          <button
            type="button"
            onClick={onToggleExpandAll}
            title={
              isAllExpanded
                ? "Sadece ana dalları göster"
                : "Tüm ağacı genişlet"
            }
            className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-[11px] font-medium text-slate-200 transition hover:border-[#e0ad27]/40 hover:bg-[#e0ad27]/10 hover:text-[#f5d06a]"
          >
            {isAllExpanded ? (
              <>
                <FoldVertical className="h-3.5 w-3.5 text-[#e0ad27]" />
                <span className="whitespace-nowrap">Sadece Ana Dallar</span>
              </>
            ) : (
              <>
                <UnfoldVertical className="h-3.5 w-3.5 text-[#e0ad27]" />
                <span className="whitespace-nowrap">Tümünü Aç</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

export const FloatingHeader = memo(FloatingHeaderComponent);
export default FloatingHeader;
