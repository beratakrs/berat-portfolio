"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlignJustify,
  Circle,
  Eye,
  Grid,
  Layers,
  Minus,
  Plus,
  RotateCw,
  Sliders,
  Sparkles,
  Square,
  Sun,
  Trash2,
  Triangle,
  X,
  Zap,
} from "lucide-react";
import {
  buildPresetScene,
  createLightSource,
  createOpticalObject,
  getConcaveLensParams,
  getConvexLensParams,
  getItemBoundingRadius,
  getPrismVerticesLocal,
  getRotationHandlePos,
  hitTestItem,
  IOR_PRESETS,
  LightColorMode,
  LightSource,
  LightSourceType,
  MONO_COLORS,
  OpticalObject,
  OpticalObjectType,
  PresetId,
  RaySegment,
  SceneItem,
  traceScene,
  TraceResult,
  Vec2,
} from "./optics-engine";

export interface OpticsLabProps {
  className?: string;
  initialPreset?: PresetId;
  maxBounces?: number;
}

type DragMode =
  | { type: "none" }
  | { type: "move"; itemId: string; offsetX: number; offsetY: number }
  | { type: "rotate"; itemId: string };

const COLOR_OPTIONS: {
  mode: LightColorMode;
  label: string;
  swatch: string;
}[] = [
  {
    mode: "white",
    label: "Beyaz (Spektrum)",
    swatch:
      "linear-gradient(135deg, #ff3b30, #ffcc00, #34c759, #00c7be, #007aff, #af52de)",
  },
  { mode: "red", label: "Kırmızı", swatch: "#ff3344" },
  { mode: "green", label: "Yeşil", swatch: "#22ff77" },
  { mode: "blue", label: "Mavi", swatch: "#3b82f6" },
  { mode: "cyan", label: "Camgöbeği", swatch: "#22d3ee" },
  { mode: "amber", label: "Kehribar", swatch: "#fbbf24" },
];

const PRESET_META: { id: PresetId; label: string; shortDesc: string }[] = [
  {
    id: "prism-rainbow",
    label: "Prizma Gökkuşağı",
    shortDesc: "Cauchy renk ayrışması",
  },
  {
    id: "lens-focus",
    label: "Mercek Odaklama",
    shortDesc: "Yakınsak odak noktası",
  },
  {
    id: "tir-labyrinth",
    label: "Tam İç Yansıma",
    shortDesc: "Optik blok & ayna labirenti",
  },
];

const ITEM_LABELS: Record<OpticalObjectType | LightSourceType, string> = {
  laser: "Tekil Lazer",
  beam: "Paralel Demet",
  point: "Noktasal Işık (360°)",
  prism: "Üçgen Cam Prizma",
  mirror: "Düz Ayna",
  "convex-lens": "İnce Kenarlı Mercek",
  "concave-lens": "Kalın Kenarlı Mercek",
  block: "Dikdörtgen Cam Blok",
  circle: "Cam Küre / Silindir",
};

function radToDeg(rad: number): number {
  const deg = Math.round(((rad * 180) / Math.PI) % 360);
  return deg < 0 ? deg + 360 : deg;
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export default function OpticsLab({
  className = "",
  initialPreset = "prism-rainbow",
  maxBounces = 14,
}: OpticsLabProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [items, setItems] = useState<SceneItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<PresetId | null>(
    initialPreset
  );
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [showNormals, setShowNormals] = useState<boolean>(false);
  const [isHovering, setIsHovering] = useState<boolean>(false);
  const [rayCount, setRayCount] = useState<number>(0);
  const [toolboxOpen, setToolboxOpen] = useState<boolean>(true);

  // Mobilde başlangıçta sol araç kutusunu kapalı başlat (masaüstü açık kalır)
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setToolboxOpen(false);
    }
  }, []);

  // Refs for zero-React-overhead 60/120 FPS rendering
  const itemsRef = useRef<SceneItem[]>(items);
  const selectedIdRef = useRef<string | null>(selectedId);
  const hoveredIdRef = useRef<string | null>(null);
  const showGridRef = useRef<boolean>(showGrid);
  const showNormalsRef = useRef<boolean>(showNormals);
  const dragRef = useRef<DragMode>({ type: "none" });
  const sizeRef = useRef<{ width: number; height: number; dpr: number }>({
    width: 1000,
    height: 620,
    dpr: 1,
  });
  const initializedRef = useRef<boolean>(false);

  // Cached GPU/CPU assets
  const gridPatternRef = useRef<CanvasPattern | null>(null);
  const bgGradientRef = useRef<CanvasGradient | null>(null);
  const traceCacheRef = useRef<TraceResult>({ segments: [], markers: [] });
  const traceDirtyRef = useRef<boolean>(true);
  const rafIdRef = useRef<number>(0);
  const maxBouncesRef = useRef<number>(maxBounces);
  maxBouncesRef.current = maxBounces;

  const selectedItem = items.find((it) => it.id === selectedId) ?? null;

  // On-demand single-frame scheduler (0% CPU when idle, 60/120 FPS when active)
  const scheduleRender = useCallback((retrace = false) => {
    if (retrace) {
      traceDirtyRef.current = true;
    }
    if (rafIdRef.current !== 0) return;

    rafIdRef.current = window.requestAnimationFrame(() => {
      rafIdRef.current = 0;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d", { alpha: false });
      if (!ctx) return;

      const { width, height, dpr } = sizeRef.current;
      if (width <= 0 || height <= 0) return;

      // Recompute ray physics ONLY when geometry/light/normals actually changed
      if (traceDirtyRef.current) {
        traceDirtyRef.current = false;
        const result = traceScene(itemsRef.current, width, height, {
          maxBounces: maxBouncesRef.current,
          collectMarkers: showNormalsRef.current,
        });
        traceCacheRef.current = result;
        setRayCount((prev) =>
          prev === result.segments.length ? prev : result.segments.length
        );
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Deep dark background + cached radial vignette
      ctx.fillStyle = "#09090b";
      ctx.fillRect(0, 0, width, height);

      if (bgGradientRef.current) {
        ctx.fillStyle = bgGradientRef.current;
        ctx.fillRect(0, 0, width, height);
      }

      // 2. Cached 1-call dotted grid pattern (replaces 1000+ fillRects)
      if (showGridRef.current && gridPatternRef.current) {
        ctx.fillStyle = gridPatternRef.current;
        ctx.fillRect(0, 0, width, height);
      }

      const currentItems = itemsRef.current;
      const selId = selectedIdRef.current;
      const hovId = hoveredIdRef.current;

      // 3. Optical glass/mirror objects
      for (let i = 0; i < currentItems.length; i++) {
        const item = currentItems[i];
        if (item.kind === "object") {
          drawOpticalObject(ctx, item, item.id === selId, item.id === hovId);
        }
      }

      // 4. Ultra-fast batched additive neon rays (ZERO shadowBlur!)
      drawRaysFast(ctx, traceCacheRef.current.segments);

      // 5. Optional educational surface normals & angles
      if (showNormalsRef.current && traceCacheRef.current.markers.length > 0) {
        drawHitMarkers(ctx, traceCacheRef.current.markers);
      }

      // 6. Light emitters
      for (let i = 0; i < currentItems.length; i++) {
        const item = currentItems[i];
        if (item.kind === "light") {
          drawLightSource(ctx, item, item.id === selId, item.id === hovId);
        }
      }

      // 7. Selection ring & rotation handle
      if (selId) {
        for (let i = 0; i < currentItems.length; i++) {
          if (currentItems[i].id === selId) {
            drawSelectionGizmo(ctx, currentItems[i]);
            break;
          }
        }
      }

      ctx.restore();
    });
  }, []);

  // Sync React state changes -> refs -> single redraw
  useEffect(() => {
    itemsRef.current = items;
    scheduleRender(true);
  }, [items, scheduleRender]);

  useEffect(() => {
    selectedIdRef.current = selectedId;
    scheduleRender(false);
  }, [selectedId, scheduleRender]);

  useEffect(() => {
    showGridRef.current = showGrid;
    scheduleRender(false);
  }, [showGrid, scheduleRender]);

  useEffect(() => {
    showNormalsRef.current = showNormals;
    scheduleRender(true);
  }, [showNormals, scheduleRender]);

  // Cleanup any pending animation frame on unmount
  useEffect(() => {
    return () => {
      if (rafIdRef.current !== 0) {
        window.cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  // Load preset centered to current canvas dimensions
  const loadPreset = useCallback((preset: PresetId) => {
    const { width, height } = sizeRef.current;
    const built = buildPresetScene(preset, width, height);
    itemsRef.current = built;
    setItems(built);
    setSelectedId(built[1]?.id ?? built[0]?.id ?? null);
    setActivePreset(preset);
  }, []);

  // Update a single item immutably (for UI slider/button controls)
  const updateItem = useCallback(
    (id: string, updater: (item: SceneItem) => SceneItem) => {
      setItems((prev) => prev.map((it) => (it.id === id ? updater(it) : it)));
    },
    []
  );

  // Add new optical object or light source
  const addLight = useCallback((type: LightSourceType) => {
    const { width, height } = sizeRef.current;
    const jitterX = (Math.random() - 0.5) * 40;
    const jitterY = (Math.random() - 0.5) * 40;
    const newLight = createLightSource(
      type,
      width * 0.28 + jitterX,
      height * 0.5 + jitterY
    );
    setItems((prev) => [...prev, newLight]);
    setSelectedId(newLight.id);
    setActivePreset(null);
  }, []);

  const addObject = useCallback((type: OpticalObjectType) => {
    const { width, height } = sizeRef.current;
    const jitterX = (Math.random() - 0.5) * 50;
    const jitterY = (Math.random() - 0.5) * 50;
    const newObj = createOpticalObject(
      type,
      width * 0.54 + jitterX,
      height * 0.5 + jitterY
    );
    setItems((prev) => [...prev, newObj]);
    setSelectedId(newObj.id);
    setActivePreset(null);
  }, []);

  const deleteSelected = useCallback(() => {
    if (!selectedIdRef.current) return;
    const target = selectedIdRef.current;
    setItems((prev) => prev.filter((it) => it.id !== target));
    setSelectedId(null);
    setActivePreset(null);
  }, []);

  const clearScene = useCallback(() => {
    setItems([]);
    setSelectedId(null);
    setActivePreset(null);
  }, []);

  // Keyboard shortcuts (Delete / Backspace / Escape / R)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedIdRef.current) {
          e.preventDefault();
          deleteSelected();
        }
      } else if (e.key === "Escape") {
        setSelectedId(null);
      } else if ((e.key === "r" || e.key === "R") && selectedIdRef.current) {
        const id = selectedIdRef.current;
        updateItem(id, (it) => ({ ...it, angle: it.angle + Math.PI / 12 }));
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [deleteSelected, updateItem]);

  // Responsive ResizeObserver + Cached Offscreen Grid Pattern & Radial Gradient
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    // Build reusable 32x32 dotted grid tile once
    const ctx = canvas.getContext("2d", { alpha: false });
    if (ctx && !gridPatternRef.current) {
      const tile = document.createElement("canvas");
      tile.width = 32;
      tile.height = 32;
      const tCtx = tile.getContext("2d");
      if (tCtx) {
        tCtx.fillStyle = "rgba(255, 255, 255, 0.09)";
        tCtx.fillRect(15.25, 15.25, 1.5, 1.5);
        gridPatternRef.current = ctx.createPattern(tile, "repeat");
      }
    }

    const updateCanvasSize = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(320, Math.floor(rect.width));
      const height = Math.max(420, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      sizeRef.current = { width, height, dpr };
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      // Cache radial vignette gradient for this viewport size
      const c = canvas.getContext("2d", { alpha: false });
      if (c) {
        const bgGrad = c.createRadialGradient(
          width * 0.5,
          height * 0.5,
          20,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.72
        );
        bgGrad.addColorStop(0, "rgba(24, 32, 48, 0.30)");
        bgGrad.addColorStop(1, "rgba(9, 9, 11, 0)");
        bgGradientRef.current = bgGrad;
      }

      if (!initializedRef.current) {
        initializedRef.current = true;
        const built = buildPresetScene(initialPreset, width, height);
        itemsRef.current = built;
        setItems(built);
        setSelectedId(built[1]?.id ?? built[0]?.id ?? null);
      } else {
        scheduleRender(true);
      }
    };

    updateCanvasSize();
    const observer = new ResizeObserver(updateCanvasSize);
    observer.observe(container);
    return () => observer.disconnect();
  }, [initialPreset, scheduleRender]);

  // --- Pointer Interactions (Zero React Re-render While Dragging!) ---

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>): Vec2 => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getPointerPos(e);
    const currentItems = itemsRef.current;

    // 1. Check rotation handle of currently selected item first
    if (selectedIdRef.current) {
      const sel = currentItems.find((it) => it.id === selectedIdRef.current);
      if (sel) {
        const handle = getRotationHandlePos(sel);
        if (Math.hypot(pt.x - handle.x, pt.y - handle.y) <= 18) {
          dragRef.current = { type: "rotate", itemId: sel.id };
          e.currentTarget.setPointerCapture(e.pointerId);
          return;
        }
      }
    }

    // 2. Hit test items top-down
    for (let i = currentItems.length - 1; i >= 0; i--) {
      const item = currentItems[i];
      if (hitTestItem(item, pt)) {
        if (selectedIdRef.current !== item.id) {
          selectedIdRef.current = item.id;
          setSelectedId(item.id);
        }
        dragRef.current = {
          type: "move",
          itemId: item.id,
          offsetX: pt.x - item.x,
          offsetY: pt.y - item.y,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }

    // 3. Clicked empty canvas space -> deselect
    if (selectedIdRef.current !== null) {
      selectedIdRef.current = null;
      setSelectedId(null);
    }
    dragRef.current = { type: "none" };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getPointerPos(e);
    const drag = dragRef.current;

    // Fast path: mutate itemsRef in-place & schedule canvas frame (ZERO React re-render!)
    if (drag.type === "move") {
      const { width, height } = sizeRef.current;
      const nx = Math.max(20, Math.min(width - 20, pt.x - drag.offsetX));
      const ny = Math.max(20, Math.min(height - 20, pt.y - drag.offsetY));
      const list = itemsRef.current;
      for (let i = 0; i < list.length; i++) {
        if (list[i].id === drag.itemId) {
          list[i] = { ...list[i], x: nx, y: ny };
          break;
        }
      }
      scheduleRender(true);
      return;
    }

    if (drag.type === "rotate") {
      const list = itemsRef.current;
      for (let i = 0; i < list.length; i++) {
        if (list[i].id === drag.itemId) {
          const target = list[i];
          let angle = Math.atan2(pt.y - target.y, pt.x - target.x);
          if (e.shiftKey) {
            const step = Math.PI / 12;
            angle = Math.round(angle / step) * step;
          }
          list[i] = { ...target, angle };
          break;
        }
      }
      scheduleRender(true);
      return;
    }

    // Hover feedback (no re-tracing needed!)
    let foundHover: string | null = null;
    const currentItems = itemsRef.current;
    for (let i = currentItems.length - 1; i >= 0; i--) {
      if (hitTestItem(currentItems[i], pt)) {
        foundHover = currentItems[i].id;
        break;
      }
    }
    if (foundHover !== hoveredIdRef.current) {
      hoveredIdRef.current = foundHover;
      setIsHovering(foundHover !== null);
      scheduleRender(false);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.type !== "none") {
      dragRef.current = { type: "none" };
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      // Commit final drag/rotate state to React once so Inspector angle/values stay in sync
      setItems([...itemsRef.current]);
    }
  };

  return (
    <div
      className={`relative w-full h-full min-h-[620px] bg-[#09090b] text-zinc-100 overflow-hidden select-none rounded-2xl border border-white/10 shadow-2xl ${className}`}
    >
      {/* Full-Bleed Responsive Canvas */}
      <div ref={containerRef} className="absolute inset-0 w-full h-full">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`block w-full h-full touch-none ${
            isHovering
              ? "cursor-grab active:cursor-grabbing"
              : "cursor-crosshair"
          }`}
        />
      </div>

      {/* TOP BAR: Presets + View Toggles */}
      <header className="pointer-events-none absolute top-2 left-2 right-2 sm:top-3 sm:left-3 sm:right-3 z-20 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
        {/* Brand + Live Physics Pill */}
        <div className="pointer-events-auto flex items-center gap-2 sm:gap-2.5 rounded-xl border border-white/10 bg-zinc-950/85 px-2.5 py-1.5 sm:px-3.5 sm:py-2 backdrop-blur-sm shadow-lg">
          <div className="flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-400">
            <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </div>
          <div className="leading-tight">
            <h1 className="text-xs sm:text-sm font-semibold tracking-tight text-zinc-100">
              2D Optik Laboratuvarı
            </h1>
            <p className="hidden sm:block text-[10px] text-zinc-400 font-mono">
              Snell &bull; TIR &bull; Cauchy &bull; {rayCount} ışın
            </p>
          </div>
        </div>

        {/* Preset Switcher */}
        <div className="pointer-events-auto order-3 sm:order-none flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-white/10 bg-zinc-950/85 p-1 backdrop-blur-sm shadow-lg">
          {PRESET_META.map((preset) => {
            const active = activePreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => loadPreset(preset.id)}
                title={preset.shortDesc}
                className={`shrink-0 whitespace-nowrap rounded-lg px-2 py-1 sm:px-2.5 sm:py-1.5 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-sky-500/20 text-sky-300 border border-sky-400/35"
                    : "text-zinc-400 hover:text-zinc-100 hover:bg-white/5 border border-transparent"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Utility Toggles */}
        <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 rounded-xl border border-white/10 bg-zinc-950/85 p-1 backdrop-blur-sm shadow-lg">
          <button
            type="button"
            onClick={() => setShowNormals((v) => !v)}
            className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 sm:px-2.5 text-xs font-medium transition-colors cursor-pointer ${
              showNormals
                ? "bg-amber-500/20 text-amber-300 border border-amber-400/35"
                : "text-zinc-400 hover:text-zinc-100 hover:bg-white/5 border border-transparent"
            }`}
            title="Yüzey normallerini ve kırılma açılarını göster"
          >
            <Eye className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Normaller</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGrid((v) => !v)}
            className={`flex items-center gap-1.5 rounded-lg px-2 py-1.5 sm:px-2.5 text-xs font-medium transition-colors cursor-pointer ${
              showGrid
                ? "bg-white/10 text-zinc-100 border border-white/15"
                : "text-zinc-400 hover:text-zinc-100 hover:bg-white/5 border border-transparent"
            }`}
            title="Izgara görünümünü aç/kapat"
          >
            <Grid className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Izgara</span>
          </button>

          <button
            type="button"
            onClick={clearScene}
            className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 sm:px-2.5 text-xs font-medium text-zinc-400 hover:text-rose-300 hover:bg-rose-500/15 border border-transparent transition-colors cursor-pointer"
            title="Sahneyi temizle"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Temizle</span>
          </button>
        </div>
      </header>

      {/* LEFT FLOATING TOOLBOX */}
      <aside className="pointer-events-none absolute left-2.5 bottom-3 sm:left-3 sm:top-20 sm:bottom-4 z-20 flex flex-col justify-end sm:justify-start">
        <div className="pointer-events-auto flex flex-col gap-2 rounded-2xl border border-white/10 bg-zinc-950/90 sm:bg-zinc-950/85 p-2 backdrop-blur-sm shadow-xl max-h-[55dvh] sm:max-h-full overflow-y-auto">
          <button
            type="button"
            onClick={() => setToolboxOpen((v) => !v)}
            className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-300 sm:text-zinc-400 hover:text-zinc-100 cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Plus className="h-3.5 w-3.5 text-sky-400" />
              <span>{toolboxOpen ? "Eleman Ekle" : "Ekle"}</span>
            </span>
          </button>

          {toolboxOpen && (
            <>
              <div className="px-1 pt-0.5 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                Işık Kaynakları
              </div>
              <div className="flex flex-col gap-1">
                <ToolButton
                  icon={<Zap className="h-3.5 w-3.5 text-rose-400" />}
                  label="Lazer Işını"
                  onClick={() => addLight("laser")}
                />
                <ToolButton
                  icon={<AlignJustify className="h-3.5 w-3.5 text-cyan-400" />}
                  label="Paralel Demet"
                  onClick={() => addLight("beam")}
                />
                <ToolButton
                  icon={<Sun className="h-3.5 w-3.5 text-amber-400" />}
                  label="Noktasal (360°)"
                  onClick={() => addLight("point")}
                />
              </div>

              <div className="my-0.5 h-px bg-white/10" />

              <div className="px-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                Optik Nesneler
              </div>
              <div className="flex flex-col gap-1">
                <ToolButton
                  icon={<Triangle className="h-3.5 w-3.5 text-sky-300" />}
                  label="Üçgen Prizma"
                  onClick={() => addObject("prism")}
                />
                <ToolButton
                  icon={
                    <Minus className="h-3.5 w-3.5 text-zinc-200 -rotate-45" />
                  }
                  label="Düz Ayna"
                  onClick={() => addObject("mirror")}
                />
                <ToolButton
                  icon={<Layers className="h-3.5 w-3.5 text-sky-300" />}
                  label="İnce Kenarlı"
                  onClick={() => addObject("convex-lens")}
                />
                <ToolButton
                  icon={<Layers className="h-3.5 w-3.5 text-indigo-300" />}
                  label="Kalın Kenarlı"
                  onClick={() => addObject("concave-lens")}
                />
                <ToolButton
                  icon={<Square className="h-3.5 w-3.5 text-sky-300" />}
                  label="Cam Blok"
                  onClick={() => addObject("block")}
                />
                <ToolButton
                  icon={<Circle className="h-3.5 w-3.5 text-sky-300" />}
                  label="Cam Küre"
                  onClick={() => addObject("circle")}
                />
              </div>
            </>
          )}
        </div>
      </aside>

      {/* RIGHT FLOATING INSPECTOR PANEL */}
      <aside className="pointer-events-none absolute left-2.5 right-2.5 bottom-3 sm:left-auto sm:right-3 sm:top-20 sm:bottom-auto z-30 sm:z-20 sm:w-[264px]">
        {selectedItem ? (
          <div className="pointer-events-auto max-h-[46dvh] sm:max-h-none overflow-y-auto rounded-2xl border border-white/10 bg-zinc-950/92 sm:bg-zinc-950/88 p-3.5 backdrop-blur-sm shadow-2xl space-y-3.5">
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <Sliders className="h-4 w-4 text-sky-400 shrink-0" />
                <span className="text-xs font-semibold text-zinc-100 truncate">
                  {ITEM_LABELS[selectedItem.type]}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="rounded-md p-1 text-zinc-400 hover:bg-white/10 hover:text-zinc-100 cursor-pointer"
                title="Seçimi kapat"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Light Source Controls */}
            {selectedItem.kind === "light" && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-zinc-400">
                    Işın Modu
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: "laser", label: "Tekil" },
                        { id: "beam", label: "Demet" },
                        { id: "point", label: "360°" },
                      ] as { id: LightSourceType; label: string }[]
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          updateItem(selectedItem.id, (it) =>
                            it.kind === "light" ? { ...it, type: m.id } : it
                          )
                        }
                        className={`rounded-lg py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                          selectedItem.type === m.id
                            ? "bg-sky-500/20 text-sky-300 border border-sky-400/40"
                            : "bg-white/5 text-zinc-400 hover:text-zinc-100 border border-transparent"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Color / White Spectrum selector */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-zinc-400">
                    Dalga Boyu / Renk
                  </label>
                  <div className="grid grid-cols-6 gap-1.5">
                    {COLOR_OPTIONS.map((c) => {
                      const active = selectedItem.colorMode === c.mode;
                      return (
                        <button
                          key={c.mode}
                          type="button"
                          title={c.label}
                          onClick={() =>
                            updateItem(selectedItem.id, (it) =>
                              it.kind === "light"
                                ? { ...it, colorMode: c.mode }
                                : it
                            )
                          }
                          className={`h-7 w-full rounded-lg border transition-transform cursor-pointer ${
                            active
                              ? "border-white scale-110"
                              : "border-white/15 opacity-75 hover:opacity-100"
                          }`}
                          style={{ background: c.swatch }}
                        />
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-zinc-500">
                    {selectedItem.colorMode === "white"
                      ? "Beyaz Spektrum: Prizmada 7 dalga boyuna ayrışır."
                      : `Monokromatik: ${
                          COLOR_OPTIONS.find(
                            (c) => c.mode === selectedItem.colorMode
                          )?.label
                        }`}
                  </p>
                </div>

                {/* Parallel beam count */}
                {selectedItem.type === "beam" && (
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-medium text-zinc-400">
                      Paralel Işın Sayısı
                    </label>
                    <div className="grid grid-cols-3 gap-1">
                      {([3, 5, 7] as const).map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() =>
                            updateItem(selectedItem.id, (it) =>
                              it.kind === "light"
                                ? { ...it, beamCount: cnt }
                                : it
                            )
                          }
                          className={`rounded-lg py-1 text-xs font-mono transition-colors cursor-pointer ${
                            selectedItem.beamCount === cnt
                              ? "bg-sky-500/20 text-sky-300 border border-sky-400/40"
                              : "bg-white/5 text-zinc-400 hover:text-zinc-100 border border-transparent"
                          }`}
                        >
                          {cnt}x
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Optical Object Controls (IOR) */}
            {selectedItem.kind === "object" && selectedItem.type !== "mirror" && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-medium text-zinc-400">
                    Kırılma İndisi (IOR)
                  </label>
                  <span className="rounded-md bg-sky-500/15 border border-sky-400/25 px-1.5 py-0.5 text-xs font-mono text-sky-300">
                    n = {selectedItem.ior.toFixed(2)}
                  </span>
                </div>

                <input
                  type="range"
                  min={1.0}
                  max={2.42}
                  step={0.01}
                  value={selectedItem.ior}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    updateItem(selectedItem.id, (it) =>
                      it.kind === "object" ? { ...it, ior: val } : it
                    );
                  }}
                  className="optics-slider w-full"
                />

                {/* Material Presets */}
                <div className="flex flex-wrap gap-1">
                  {IOR_PRESETS.map((mat) => {
                    const isClose = Math.abs(selectedItem.ior - mat.ior) < 0.015;
                    return (
                      <button
                        key={mat.label}
                        type="button"
                        onClick={() =>
                          updateItem(selectedItem.id, (it) =>
                            it.kind === "object" ? { ...it, ior: mat.ior } : it
                          )
                        }
                        className={`rounded-md px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer ${
                          isClose
                            ? "bg-sky-500/25 text-sky-200 border border-sky-400/40"
                            : "bg-white/5 text-zinc-400 hover:text-zinc-100 border border-white/5"
                        }`}
                      >
                        {mat.label} ({mat.ior.toFixed(2)})
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Rotation Slider */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="flex items-center gap-1 text-[11px] font-medium text-zinc-400">
                  <RotateCw className="h-3 w-3" />
                  Açı
                </label>
                <span className="text-xs font-mono text-zinc-300">
                  {radToDeg(selectedItem.angle)}&deg;
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                step={1}
                value={radToDeg(selectedItem.angle)}
                onChange={(e) => {
                  const rad = degToRad(parseFloat(e.target.value));
                  updateItem(selectedItem.id, (it) => ({ ...it, angle: rad }));
                }}
                className="optics-slider w-full"
              />
            </div>

            {/* Delete Selected Button */}
            <button
              type="button"
              onClick={deleteSelected}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/20 hover:border-rose-400/40 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Seçili Nesneyi Sil
            </button>
          </div>
        ) : (
          <div className="pointer-events-auto hidden sm:block rounded-2xl border border-white/10 bg-zinc-950/75 p-3.5 backdrop-blur-sm text-[11px] text-zinc-400 space-y-1.5">
            <p className="font-medium text-zinc-200">Kontrol İpuçları</p>
            <p>&bull; Nesneleri serbestçe sürükleyip konumlandırın.</p>
            <p>&bull; Tıklayıp mavi tutamaçtan döndürün (Shift: 15&deg;).</p>
            <p>&bull; Kırılma indisini değiştirerek kritik açıyı gözlemleyin.</p>
          </div>
        )}
      </aside>
    </div>
  );
}

// --- Sub-component for Toolbox Buttons ---

function ToolButton({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2 rounded-lg border border-transparent bg-white/[0.03] px-2.5 py-1.5 text-left text-xs text-zinc-300 hover:bg-white/[0.09] hover:border-white/10 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

// --- High-Performance Batched Additive Neon Ray Renderer (Zero shadowBlur) ---

function drawRaysFast(ctx: CanvasRenderingContext2D, segments: RaySegment[]) {
  if (segments.length === 0) return;

  // Group segments by color + quantized intensity bucket for minimal draw calls
  const groups = new Map<string, RaySegment[]>();
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    // Bucket intensity into 4 levels so similar-brightness rays batch into 1 path
    const bucket = Math.min(4, Math.max(1, Math.round(seg.intensity * 4)));
    const key = `${seg.color}|${bucket}`;
    let list = groups.get(key);
    if (!list) {
      list = [];
      groups.set(key, list);
    }
    list.push(seg);
  }

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";

  groups.forEach((list) => {
    const sample = list[0];
    const intensity = sample.intensity;
    const baseW = sample.width;

    // Build ONE combined path for all segments in this color+intensity group
    ctx.beginPath();
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
    }

    // Pass 1: Wide outer neon bloom (replaces expensive shadowBlur!)
    ctx.strokeStyle = sample.glowColor;
    ctx.globalAlpha = Math.min(0.16, intensity * 0.13);
    ctx.lineWidth = baseW * 6.0;
    ctx.stroke();

    // Pass 2: Mid soft glow halo
    ctx.globalAlpha = Math.min(0.32, intensity * 0.27);
    ctx.lineWidth = baseW * 2.6;
    ctx.stroke();

    // Pass 3: Razor-sharp bright laser core
    ctx.strokeStyle = sample.color;
    ctx.globalAlpha = Math.min(0.95, intensity * 0.9);
    ctx.lineWidth = baseW;
    ctx.stroke();
  });

  ctx.restore();
}

// --- Canvas Drawing Helpers ---

function drawOpticalObject(
  ctx: CanvasRenderingContext2D,
  obj: OpticalObject,
  isSelected: boolean,
  isHovered: boolean
) {
  ctx.save();
  ctx.translate(obj.x, obj.y);
  ctx.rotate(obj.angle);

  if (obj.type === "mirror") {
    const hh = obj.height / 2;
    ctx.beginPath();
    ctx.moveTo(-4, -hh);
    ctx.lineTo(-4, hh);
    ctx.strokeStyle = "rgba(113, 113, 122, 0.7)";
    ctx.lineWidth = 4;
    ctx.lineCap = "butt";
    ctx.stroke();

    ctx.beginPath();
    for (let y = -hh + 6; y <= hh - 4; y += 10) {
      ctx.moveTo(-5, y);
      ctx.lineTo(-10, y + 5);
    }
    ctx.strokeStyle = "rgba(161, 161, 170, 0.35)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Reflective front face (2-pass crisp sheen, no shadowBlur)
    ctx.beginPath();
    ctx.moveTo(0, -hh);
    ctx.lineTo(0, hh);
    ctx.strokeStyle = isSelected
      ? "rgba(56, 189, 248, 0.3)"
      : "rgba(224, 242, 254, 0.18)";
    ctx.lineWidth = 7;
    ctx.stroke();

    ctx.strokeStyle = isSelected ? "#7dd3fc" : "#e4e4e7";
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.restore();
    return;
  }

  ctx.beginPath();
  if (obj.type === "prism") {
    const [v0, v1, v2] = getPrismVerticesLocal(obj);
    ctx.moveTo(v0.x, v0.y);
    ctx.lineTo(v1.x, v1.y);
    ctx.lineTo(v2.x, v2.y);
    ctx.closePath();
  } else if (obj.type === "block") {
    ctx.rect(-obj.width / 2, -obj.height / 2, obj.width, obj.height);
  } else if (obj.type === "circle") {
    ctx.arc(0, 0, obj.radius, 0, Math.PI * 2);
  } else if (obj.type === "convex-lens") {
    const { h, R, cx } = getConvexLensParams(obj);
    const halfAngle = Math.asin(Math.min(1, h / R));
    ctx.arc(-cx, 0, R, -halfAngle, halfAngle, false);
    ctx.arc(cx, 0, R, Math.PI - halfAngle, Math.PI + halfAngle, false);
    ctx.closePath();
  } else if (obj.type === "concave-lens") {
    const { h, e, R, cx } = getConcaveLensParams(obj);
    const halfAngle = Math.asin(Math.min(1, h / R));
    ctx.moveTo(-e, -h);
    ctx.lineTo(e, -h);
    ctx.arc(cx, 0, R, Math.PI + halfAngle, Math.PI - halfAngle, true);
    ctx.lineTo(-e, h);
    ctx.arc(-cx, 0, R, halfAngle, -halfAngle, true);
    ctx.closePath();
  }

  const densityAlpha = Math.min(0.22, 0.04 + (obj.ior - 1) * 0.11);
  const grad = ctx.createLinearGradient(-50, -60, 50, 60);
  grad.addColorStop(0, `rgba(186, 230, 253, ${densityAlpha + 0.05})`);
  grad.addColorStop(0.5, `rgba(56, 189, 248, ${densityAlpha * 0.7})`);
  grad.addColorStop(1, `rgba(14, 165, 233, ${densityAlpha + 0.03})`);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = isSelected
    ? "rgba(125, 211, 252, 0.92)"
    : isHovered
      ? "rgba(186, 230, 253, 0.72)"
      : "rgba(186, 230, 253, 0.42)";
  ctx.lineWidth = isSelected ? 2 : 1.5;
  ctx.stroke();

  if (isSelected || isHovered) {
    ctx.rotate(-obj.angle);
    ctx.font = "500 10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(186, 230, 253, 0.85)";
    ctx.fillText(`n=${obj.ior.toFixed(2)}`, 0, 0);
  }

  ctx.restore();
}

function drawLightSource(
  ctx: CanvasRenderingContext2D,
  light: LightSource,
  isSelected: boolean,
  isHovered: boolean
) {
  ctx.save();
  ctx.translate(light.x, light.y);
  ctx.rotate(light.angle);

  const accent =
    light.colorMode === "white"
      ? "#ffffff"
      : MONO_COLORS[light.colorMode].color;

  if (light.type === "point") {
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fillStyle = "#18181b";
    ctx.fill();
    ctx.strokeStyle = isSelected ? "#38bdf8" : "rgba(255,255,255,0.35)";
    ctx.lineWidth = isSelected ? 2 : 1.5;
    ctx.stroke();

    // Soft additive core glow without shadowBlur
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.25;
    ctx.fill();

    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (light.type === "beam") {
    const span = (light.beamCount - 1) * light.beamSpacing + 22;
    const hh = span / 2;

    ctx.beginPath();
    ctx.roundRect(-14, -hh, 28, span, 6);
    ctx.fillStyle = "#18181b";
    ctx.fill();
    ctx.strokeStyle = isSelected
      ? "#38bdf8"
      : isHovered
        ? "rgba(255,255,255,0.45)"
        : "rgba(255,255,255,0.22)";
    ctx.lineWidth = isSelected ? 1.8 : 1.2;
    ctx.stroke();

    const half = (light.beamCount - 1) / 2;
    ctx.fillStyle = accent;
    for (let i = 0; i < light.beamCount; i++) {
      const y = (i - half) * light.beamSpacing;
      ctx.beginPath();
      ctx.arc(13, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    return;
  }

  // Single Laser Emitter Housing
  ctx.beginPath();
  ctx.roundRect(-18, -10, 34, 20, 5);
  ctx.fillStyle = "#18181b";
  ctx.fill();
  ctx.strokeStyle = isSelected
    ? "#38bdf8"
    : isHovered
      ? "rgba(255,255,255,0.45)"
      : "rgba(255,255,255,0.22)";
  ctx.lineWidth = isSelected ? 1.8 : 1.2;
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(-8, -2.5, 14, 5, 2.5);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(16, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawSelectionGizmo(ctx: CanvasRenderingContext2D, item: SceneItem) {
  const r = getItemBoundingRadius(item) + 10;
  const handle = getRotationHandlePos(item);

  ctx.save();

  ctx.beginPath();
  ctx.arc(item.x, item.y, r, 0, Math.PI * 2);
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = "rgba(56, 189, 248, 0.48)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const stalkStartX = item.x + Math.cos(item.angle) * r;
  const stalkStartY = item.y + Math.sin(item.angle) * r;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(stalkStartX, stalkStartY);
  ctx.lineTo(handle.x, handle.y);
  ctx.strokeStyle = "rgba(56, 189, 248, 0.7)";
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Outer halo ring (replaces shadowBlur)
  ctx.beginPath();
  ctx.arc(handle.x, handle.y, 10, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(56, 189, 248, 0.18)";
  ctx.fill();

  ctx.beginPath();
  ctx.arc(handle.x, handle.y, 7, 0, Math.PI * 2);
  ctx.fillStyle = "#09090b";
  ctx.fill();
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(handle.x, handle.y, 2.2, 0, Math.PI * 2);
  ctx.fillStyle = "#7dd3fc";
  ctx.fill();

  ctx.restore();
}

function drawHitMarkers(
  ctx: CanvasRenderingContext2D,
  markers: TraceResult["markers"]
) {
  ctx.save();
  ctx.font = "500 10px ui-monospace, SFMono-Regular, Menlo, monospace";

  for (let i = 0; i < markers.length; i++) {
    const m = markers[i];
    const len = 34;

    ctx.beginPath();
    ctx.setLineDash([3, 3]);
    ctx.moveTo(m.point.x - m.normal.x * len, m.point.y - m.normal.y * len);
    ctx.lineTo(m.point.x + m.normal.x * len, m.point.y + m.normal.y * len);
    ctx.strokeStyle = m.isTIR
      ? "rgba(251, 191, 36, 0.75)"
      : "rgba(228, 228, 231, 0.45)";
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(m.point.x, m.point.y, 2.8, 0, Math.PI * 2);
    ctx.fillStyle = m.isTIR ? "#fbbf24" : "#38bdf8";
    ctx.fill();

    const labelX = m.point.x + m.normal.x * (len + 8);
    const labelY = m.point.y + m.normal.y * (len + 8);
    const text = m.isTIR
      ? `TIR ${Math.round(m.incidentAngleDeg)}°`
      : m.isMirror
        ? `θ=${Math.round(m.incidentAngleDeg)}°`
        : `${Math.round(m.incidentAngleDeg)}°→${Math.round(
            m.refractedAngleDeg ?? 0
          )}°`;

    const metrics = ctx.measureText(text);
    const boxW = metrics.width + 8;
    const boxH = 15;

    ctx.fillStyle = "rgba(9, 9, 11, 0.85)";
    ctx.strokeStyle = m.isTIR
      ? "rgba(251, 191, 36, 0.45)"
      : "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(labelX - boxW / 2, labelY - boxH / 2, boxW, boxH, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = m.isTIR ? "#fcd34d" : "#e4e4e7";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, labelX, labelY + 0.5);
  }

  ctx.restore();
}
