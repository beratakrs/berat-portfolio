"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  LBMSolver,
  type ProbeData,
  type TelemetryData,
  type VisualizationMode,
} from "./lbmSolver";
import {
  AERO_PART_CATALOG,
  VEHICLE_PRESETS,
  getAeroPartPolygons,
  getDefaultPartPlacement,
  getPartHitRadius,
  getVehicleGeometry,
  rasterizePolygonsToMask,
  type AeroPartType,
  type PlacedAeroPart,
  type VehiclePresetId,
  type WheelSpec,
} from "./presets";

type ToolMode = "move" | "draw" | "erase";

interface TelemetrySample {
  cd: number;
  cl: number;
}

const GRID_NX = 240;
const GRID_NY = 120;
const PARTICLE_COUNT = 820;
const HISTORY_LENGTH = 80;

export interface WindTunnelSimulatorProps {
  className?: string;
}

export default function WindTunnelSimulator({
  className = "",
}: WindTunnelSimulatorProps) {
  // UI State
  const [vizMode, setVizMode] = useState<VisualizationMode>("smoke");
  const [activeVehicle, setActiveVehicle] = useState<VehiclePresetId>("sedan");
  const [placedParts, setPlacedParts] = useState<PlacedAeroPart[]>([]);
  const [selectedPartId, setSelectedPartId] = useState<string | null>(null);
  const [toolMode, setToolMode] = useState<ToolMode>("move");
  const [brushSize, setBrushSize] = useState<number>(3);
  const [windSpeedKmh, setWindSpeedKmh] = useState<number>(160);
  const [viscosity, setViscosity] = useState<number>(0.014);
  const [fluidDensity, setFluidDensity] = useState<number>(1.225);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [showParticles, setShowParticles] = useState<boolean>(true);
  const [fps, setFps] = useState<number>(60);
  const [telemetry, setTelemetry] = useState<TelemetryData>({
    cd: 0,
    cl: 0,
    ldRatio: 0,
    dragForceN: 0,
    liftForceN: 0,
    downforceKg: 0,
    reynolds: 0,
    maxSpeedKmh: 0,
    windSpeedKmh: 160,
    solidCells: 0,
    frontalHeightCells: 0,
    isDownforce: false,
  });
  const [history, setHistory] = useState<TelemetrySample[]>([]);
  const [mobileControlsOpen, setMobileControlsOpen] = useState<boolean>(false);

  // Mutable simulation & canvas refs (zero React re-renders inside 60 FPS loop)
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const imageDataRef = useRef<ImageData | null>(null);
  const solverRef = useRef<LBMSolver | null>(null);
  const wheelAngleRef = useRef<number>(0);

  // Freehand user-drawn obstacle mask (preserved independently of presets/parts)
  const freehandMaskRef = useRef<Uint8Array>(new Uint8Array(GRID_NX * GRID_NY));

  // Streamline tracer particles (flat typed arrays for zero GC overhead)
  const particlesRef = useRef<{
    x: Float32Array;
    y: Float32Array;
    px: Float32Array;
    py: Float32Array;
    age: Float32Array;
    maxAge: Float32Array;
  } | null>(null);

  // Live mirrors of React state for RAF loop
  const vizModeRef = useRef<VisualizationMode>(vizMode);
  const isPausedRef = useRef<boolean>(isPaused);
  const showParticlesRef = useRef<boolean>(showParticles);
  const activeVehicleRef = useRef<VehiclePresetId>(activeVehicle);
  const placedPartsRef = useRef<PlacedAeroPart[]>(placedParts);
  const selectedPartIdRef = useRef<string | null>(selectedPartId);
  const toolModeRef = useRef<ToolMode>(toolMode);
  const brushSizeRef = useRef<number>(brushSize);

  // Pointer interaction state
  const pointerStateRef = useRef<{
    isDown: boolean;
    draggingPartId: string | null;
    dragOffsetX: number;
    dragOffsetY: number;
    lastGridX: number;
    lastGridY: number;
    hoverGridX: number;
    hoverGridY: number;
    isHovering: boolean;
  }>({
    isDown: false,
    draggingPartId: null,
    dragOffsetX: 0,
    dragOffsetY: 0,
    lastGridX: -1,
    lastGridY: -1,
    hoverGridX: -1,
    hoverGridY: -1,
    isHovering: false,
  });

  // Sync refs with React state
  useEffect(() => {
    vizModeRef.current = vizMode;
  }, [vizMode]);
  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);
  useEffect(() => {
    showParticlesRef.current = showParticles;
  }, [showParticles]);
  useEffect(() => {
    activeVehicleRef.current = activeVehicle;
    const solver = solverRef.current;
    if (solver) {
      const meta = VEHICLE_PRESETS.find((v) => v.id === activeVehicle);
      solver.referenceAreaM2 = meta?.referenceAreaM2 ?? 1.0;
      solver.characteristicLengthM = meta?.lengthM ?? 2.0;
    }
  }, [activeVehicle]);
  useEffect(() => {
    placedPartsRef.current = placedParts;
  }, [placedParts]);
  useEffect(() => {
    selectedPartIdRef.current = selectedPartId;
  }, [selectedPartId]);
  useEffect(() => {
    toolModeRef.current = toolMode;
  }, [toolMode]);
  useEffect(() => {
    brushSizeRef.current = brushSize;
  }, [brushSize]);

  // Sync solver physics parameters
  useEffect(() => {
    if (solverRef.current) {
      solverRef.current.windSpeedKmh = windSpeedKmh;
    }
  }, [windSpeedKmh]);

  useEffect(() => {
    if (solverRef.current) {
      solverRef.current.viscosity = viscosity;
    }
  }, [viscosity]);

  useEffect(() => {
    if (solverRef.current) {
      solverRef.current.fluidDensity = fluidDensity;
    }
  }, [fluidDensity]);

  /** Rebuild composite solid mask from active vehicle + placed parts + freehand mask */
  const rebuildSolidMask = useCallback(
    (vehicle: VehiclePresetId, parts: PlacedAeroPart[]) => {
      const solver = solverRef.current;
      if (!solver) return;

      const combined = new Uint8Array(GRID_NX * GRID_NY);
      combined.set(freehandMaskRef.current);

      if (vehicle !== "none") {
        const geom = getVehicleGeometry(vehicle, GRID_NX, GRID_NY);
        rasterizePolygonsToMask(geom.solidPolygons, combined, GRID_NX, GRID_NY);
      }

      for (const part of parts) {
        const polys = getAeroPartPolygons(part);
        rasterizePolygonsToMask(polys, combined, GRID_NX, GRID_NY);
      }

      solver.setSolidMask(combined);
    },
    []
  );

  useEffect(() => {
    rebuildSolidMask(activeVehicle, placedParts);
  }, [activeVehicle, placedParts, rebuildSolidMask]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (e.code === "Space") {
        e.preventDefault();
        setIsPaused((prev) => !prev);
        return;
      }

      const selId = selectedPartIdRef.current;
      if (!selId) return;

      if (
        e.key === "ArrowUp" ||
        e.key === "ArrowRight" ||
        e.key === "ArrowDown" ||
        e.key === "ArrowLeft"
      ) {
        const part = placedPartsRef.current.find((p) => p.id === selId);
        if (!part || part.type === "cylinder") return;
        e.preventDefault();
        const delta = e.key === "ArrowUp" || e.key === "ArrowRight" ? 2 : -2;
        setPlacedParts((prev) =>
          prev.map((p) =>
            p.id === selId
              ? { ...p, angleDeg: Math.max(-30, Math.min(30, p.angleDeg + delta)) }
              : p
          )
        );
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        setPlacedParts((prev) => prev.filter((p) => p.id !== selId));
        setSelectedPartId(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  /** Render realistic multi-spoke or F1 slick wheel on high-DPI canvas */
  const drawWheel = (
    ctx: CanvasRenderingContext2D,
    w: WheelSpec,
    scaleX: number,
    scaleY: number,
    rotAngle: number
  ) => {
    const cx = w.cx * scaleX;
    const cy = w.cy * scaleY;
    const r = w.r * Math.min(scaleX, scaleY);

    ctx.save();
    ctx.translate(cx, cy);

    // Outer wheel well shadow halo
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.12, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
    ctx.fill();

    // Rubber tire body
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    const tireGrad = ctx.createRadialGradient(0, -r * 0.2, r * 0.4, 0, 0, r);
    tireGrad.addColorStop(0, "#1c1c21");
    tireGrad.addColorStop(0.75, "#111114");
    tireGrad.addColorStop(1, "#09090b");
    ctx.fillStyle = tireGrad;
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
    ctx.lineWidth = 1.1;
    ctx.stroke();

    if (w.style === "f1") {
      // Pirelli soft-compound red/sky sidewall accent stripe
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(239, 68, 68, 0.85)";
      ctx.lineWidth = Math.max(1.2, r * 0.08);
      ctx.stroke();

      // Modern F1 aero wheel cover
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2);
      ctx.fillStyle = "#18181b";
      ctx.fill();
      ctx.strokeStyle = "rgba(228, 228, 231, 0.35)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Rotating aero vanes
      ctx.rotate(rotAngle);
      ctx.strokeStyle = "rgba(161, 161, 170, 0.35)";
      ctx.lineWidth = 1;
      for (let s = 0; s < 6; s++) {
        const a = (s * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.18, Math.sin(a) * r * 0.18);
        ctx.lineTo(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56);
        ctx.stroke();
      }

      // Center lock nut
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.14, 0, Math.PI * 2);
      ctx.fillStyle = "#38bdf8";
      ctx.fill();
    } else {
      // Sport / SUV alloy rim + brake rotor + brake caliper
      const rimR = r * (w.style === "suv" ? 0.62 : 0.68);

      // Inner dark barrel
      ctx.beginPath();
      ctx.arc(0, 0, rimR, 0, Math.PI * 2);
      ctx.fillStyle = "#0c0c0f";
      ctx.fill();

      // Metallic vented brake rotor
      ctx.beginPath();
      ctx.arc(0, 0, rimR * 0.78, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(161, 161, 170, 0.16)";
      ctx.fill();
      ctx.strokeStyle = "rgba(212, 212, 216, 0.25)";
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Fixed performance brake caliper (non-rotating!)
      if (w.caliperColor) {
        ctx.beginPath();
        ctx.arc(0, 0, rimR * 0.68, -0.55, 0.55);
        ctx.strokeStyle = w.caliperColor;
        ctx.lineWidth = Math.max(2, rimR * 0.22);
        ctx.lineCap = "round";
        ctx.stroke();
      }

      // Rotating 5-twin-spoke machined alloy rim
      ctx.rotate(rotAngle);
      const spokes = w.style === "suv" ? 6 : 5;
      ctx.strokeStyle = "rgba(228, 228, 231, 0.68)";
      ctx.lineWidth = Math.max(1.1, rimR * 0.11);
      ctx.lineCap = "round";
      for (let s = 0; s < spokes; s++) {
        const a = (s * Math.PI * 2) / spokes;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * rimR * 0.18, Math.sin(a) * rimR * 0.18);
        ctx.lineTo(Math.cos(a) * rimR * 0.94, Math.sin(a) * rimR * 0.94);
        ctx.stroke();
      }

      // Outer rim lip
      ctx.beginPath();
      ctx.arc(0, 0, rimR, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(244, 244, 245, 0.55)";
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Hub cap
      ctx.beginPath();
      ctx.arc(0, 0, rimR * 0.18, 0, Math.PI * 2);
      ctx.fillStyle = "#d4d4d8";
      ctx.fill();
    }

    ctx.restore();
  };

  // Main initialization, ResizeObserver & 60 FPS simulation + render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const solver = new LBMSolver(GRID_NX, GRID_NY);
    solver.windSpeedKmh = windSpeedKmh;
    solver.viscosity = viscosity;
    solver.fluidDensity = fluidDensity;
    const initMeta = VEHICLE_PRESETS.find((v) => v.id === activeVehicleRef.current);
    solver.referenceAreaM2 = initMeta?.referenceAreaM2 ?? 2.22;
    solver.characteristicLengthM = initMeta?.lengthM ?? 4.85;
    solverRef.current = solver;

    const offscreen = document.createElement("canvas");
    offscreen.width = GRID_NX;
    offscreen.height = GRID_NY;
    const offCtx = offscreen.getContext("2d");
    if (!offCtx) return;
    offscreenCanvasRef.current = offscreen;
    imageDataRef.current = offCtx.createImageData(GRID_NX, GRID_NY);

    // Initialize streamline particles
    const px = new Float32Array(PARTICLE_COUNT);
    const py = new Float32Array(PARTICLE_COUNT);
    const prevX = new Float32Array(PARTICLE_COUNT);
    const prevY = new Float32Array(PARTICLE_COUNT);
    const age = new Float32Array(PARTICLE_COUNT);
    const maxAge = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const rx = Math.random() * (GRID_NX - 4) + 2;
      const ry = Math.random() * (GRID_NY - 6) + 3;
      px[i] = rx;
      py[i] = ry;
      prevX[i] = rx;
      prevY[i] = ry;
      age[i] = Math.random() * 140;
      maxAge[i] = 95 + Math.random() * 115;
    }
    particlesRef.current = { x: px, y: py, px: prevX, py: prevY, age, maxAge };

    rebuildSolidMask(activeVehicleRef.current, placedPartsRef.current);

    let displayWidth = container.clientWidth || 840;
    let displayHeight = Math.max(320, Math.round(displayWidth * 0.5));

    const updateCanvasSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      displayWidth = Math.max(300, Math.floor(rect.width));
      displayHeight = Math.max(240, Math.floor(rect.height));
      canvas.width = Math.floor(displayWidth * dpr);
      canvas.height = Math.floor(displayHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    updateCanvasSize();
    const resizeObserver = new ResizeObserver(updateCanvasSize);
    resizeObserver.observe(container);

    let rafId = 0;
    let frameCount = 0;
    let lastFpsTime = performance.now();
    let lastTelemetryTime = performance.now();

    const respawnParticle = (i: number) => {
      const rx = 1.5 + Math.random() * 4.5;
      const ry = 3 + Math.random() * (GRID_NY - 6);
      px[i] = rx;
      py[i] = ry;
      prevX[i] = rx;
      prevY[i] = ry;
      age[i] = 0;
      maxAge[i] = 95 + Math.random() * 115;
    };

    const drawLoop = (now: number) => {
      rafId = requestAnimationFrame(drawLoop);

      // 1. Advance physics
      if (!isPausedRef.current) {
        solver.step(5);

        const u0 = solver.getLatticeVelocity();
        wheelAngleRef.current += u0 * 2.2;

        const advectScale = u0 > 0.002 ? 7.8 : 0;
        if (advectScale > 0) {
          for (let i = 0; i < PARTICLE_COUNT; i++) {
            const x0 = px[i];
            const y0 = py[i];
            prevX[i] = x0;
            prevY[i] = y0;

            const [u1, v1] = solver.sampleVelocity(x0, y0);
            const mx = x0 + u1 * advectScale * 0.5;
            const my = y0 + v1 * advectScale * 0.5;
            const [u2, v2] = solver.sampleVelocity(mx, my);

            const nxPos = x0 + u2 * advectScale;
            const nyPos = y0 + v2 * advectScale;
            age[i] += 1;

            const gx = nxPos | 0;
            const gy = nyPos | 0;
            const outOfBounds =
              nxPos >= GRID_NX - 2 ||
              nxPos < 1 ||
              nyPos <= 1 ||
              nyPos >= GRID_NY - 2;
            const hitSolid =
              !outOfBounds && solver.solid[gy * GRID_NX + gx] === 1;

            if (outOfBounds || hitSolid || age[i] >= maxAge[i]) {
              respawnParticle(i);
            } else {
              px[i] = nxPos;
              py[i] = nyPos;
            }
          }
        }
      }

      // 2. Render fluid scalar/vector field to offscreen ImageData
      const imgData = imageDataRef.current;
      if (imgData) {
        solver.renderToImageData(imgData.data, vizModeRef.current);
        offCtx.putImageData(imgData, 0, 0);
      }

      // 3. Smooth bilinear upscale to high-DPI display canvas
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(offscreen, 0, 0, displayWidth, displayHeight);

      const scaleX = displayWidth / GRID_NX;
      const scaleY = displayHeight / GRID_NY;

      // 4. Subtle wind-tunnel telemetry grid & rolling-road floor belt
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.032)";
      ctx.lineWidth = 1;
      for (let gx = 24; gx < GRID_NX; gx += 24) {
        const sx = gx * scaleX;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, displayHeight);
        ctx.stroke();
      }
      for (let gy = 24; gy < GRID_NY; gy += 24) {
        const sy = gy * scaleY;
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.lineTo(displayWidth, sy);
        ctx.stroke();
      }

      if (
        activeVehicleRef.current !== "none" &&
        activeVehicleRef.current !== "teardrop"
      ) {
        const groundY = 116 * scaleY;
        ctx.strokeStyle = "rgba(56, 189, 248, 0.22)";
        ctx.setLineDash([10, 10]);
        ctx.lineDashOffset = -(wheelAngleRef.current * 14);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, groundY);
        ctx.lineTo(displayWidth, groundY);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();

      // 5. Glowing streamline tracer particles
      if (showParticlesRef.current && solver.getLatticeVelocity() > 0.002) {
        ctx.save();
        ctx.lineCap = "round";
        const mode = vizModeRef.current;
        const u0 = Math.max(0.02, solver.getLatticeVelocity());

        for (let i = 0; i < PARTICLE_COUNT; i++) {
          const x0 = prevX[i];
          const y0 = prevY[i];
          const x1 = px[i];
          const y1 = py[i];
          const dx = x1 - x0;
          const dy = y1 - y0;
          const segLen = Math.hypot(dx, dy);
          if (segLen < 0.02 || segLen > 14) continue;

          const lifeRatio = age[i] / maxAge[i];
          const fade = Math.sin(lifeRatio * Math.PI);
          const idx = (y1 | 0) * GRID_NX + (x1 | 0);
          const localSpd = idx >= 0 && idx < solver.size ? solver.speed[idx] : u0;
          const spdNorm = Math.min(1.6, localSpd / u0);

          if (mode === "smoke") {
            const alpha = fade * (0.32 + 0.52 * Math.min(1, spdNorm));
            ctx.strokeStyle =
              spdNorm > 1.18
                ? `rgba(224, 242, 254, ${alpha.toFixed(2)})`
                : `rgba(56, 189, 248, ${alpha.toFixed(2)})`;
            ctx.lineWidth = 1.3;
          } else {
            const alpha = fade * 0.26;
            ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
            ctx.lineWidth = 1.0;
          }

          ctx.beginPath();
          ctx.moveTo(x0 * scaleX, y0 * scaleY);
          ctx.lineTo((x1 + dx * 0.6) * scaleX, (y1 + dy * 0.6) * scaleY);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 6. Studio-Grade High-DPI Automotive Vector Rendering
      ctx.save();
      if (activeVehicleRef.current !== "none") {
        const geom = getVehicleGeometry(activeVehicleRef.current, GRID_NX, GRID_NY);

        // Main sculpted body polygons
        for (const poly of geom.solidPolygons) {
          if (poly.length < 3) continue;
          ctx.beginPath();
          ctx.moveTo(poly[0].x * scaleX, poly[0].y * scaleY);
          for (let k = 1; k < poly.length; k++) {
            ctx.lineTo(poly[k].x * scaleX, poly[k].y * scaleY);
          }
          ctx.closePath();

          const grad = ctx.createLinearGradient(0, 62 * scaleY, 0, 114 * scaleY);
          grad.addColorStop(0, "#3f3f46"); // Sleek studio top reflection
          grad.addColorStop(0.28, "#27272a"); // Satin gunmetal
          grad.addColorStop(0.68, "#18181b"); // Deep anthracite
          grad.addColorStop(1, "#09090b"); // Lower shadow
          ctx.fillStyle = grad;
          ctx.fill();

          // Crisp rim-lit silhouette contour
          ctx.strokeStyle = "rgba(244, 244, 245, 0.62)";
          ctx.lineWidth = 1.35;
          ctx.stroke();
        }

        // Dark aerodynamic vents / sidepod undercut / rear diffuser
        if (geom.darkAccents) {
          for (const poly of geom.darkAccents) {
            if (poly.length < 3) continue;
            ctx.beginPath();
            ctx.moveTo(poly[0].x * scaleX, poly[0].y * scaleY);
            for (let k = 1; k < poly.length; k++) {
              ctx.lineTo(poly[k].x * scaleX, poly[k].y * scaleY);
            }
            ctx.closePath();
            ctx.fillStyle = "rgba(9, 9, 11, 0.72)";
            ctx.fill();
            ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
            ctx.lineWidth = 0.9;
            ctx.stroke();
          }
        }

        // Tinted greenhouse glass panels with sky sheen
        if (geom.glassPolygons) {
          for (const poly of geom.glassPolygons) {
            if (poly.length < 3) continue;
            ctx.beginPath();
            ctx.moveTo(poly[0].x * scaleX, poly[0].y * scaleY);
            for (let k = 1; k < poly.length; k++) {
              ctx.lineTo(poly[k].x * scaleX, poly[k].y * scaleY);
            }
            ctx.closePath();
            const glassGrad = ctx.createLinearGradient(
              0,
              68 * scaleY,
              0,
              90 * scaleY
            );
            glassGrad.addColorStop(0, "rgba(125, 211, 252, 0.28)");
            glassGrad.addColorStop(0.55, "rgba(15, 23, 42, 0.78)");
            glassGrad.addColorStop(1, "rgba(9, 9, 11, 0.9)");
            ctx.fillStyle = glassGrad;
            ctx.fill();
            ctx.strokeStyle = "rgba(186, 230, 253, 0.35)";
            ctx.lineWidth = 0.9;
            ctx.stroke();
          }
        }

        // F1 Driver helmet inside Halo cockpit
        if (geom.helmet) {
          const hx = geom.helmet.cx * scaleX;
          const hy = geom.helmet.cy * scaleY;
          const hr = geom.helmet.r * Math.min(scaleX, scaleY);
          ctx.beginPath();
          ctx.arc(hx, hy, hr, 0, Math.PI * 2);
          ctx.fillStyle = "#e4e4e7";
          ctx.fill();
          // Tinted visor
          ctx.beginPath();
          ctx.arc(hx - hr * 0.28, hy - hr * 0.1, hr * 0.62, -0.6, 0.7);
          ctx.strokeStyle = "#0ea5e9";
          ctx.lineWidth = Math.max(1.5, hr * 0.38);
          ctx.stroke();
        }

        // Sculpted body character lines & livery accents
        if (geom.bodyLines) {
          for (const line of geom.bodyLines) {
            if (line.points.length < 2) continue;
            ctx.beginPath();
            ctx.moveTo(line.points[0].x * scaleX, line.points[0].y * scaleY);
            for (let k = 1; k < line.points.length; k++) {
              ctx.lineTo(line.points[k].x * scaleX, line.points[k].y * scaleY);
            }
            ctx.strokeStyle = line.color;
            ctx.lineWidth = line.width;
            ctx.lineCap = "round";
            ctx.stroke();
          }
        }

        // Glowing LED headlights, taillights & FIA rain light
        if (geom.lights) {
          for (const light of geom.lights) {
            if (light.points.length < 2) continue;
            ctx.save();
            ctx.shadowColor = light.glow;
            ctx.shadowBlur = 10;
            ctx.strokeStyle = light.color;
            ctx.lineWidth = light.width;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(light.points[0].x * scaleX, light.points[0].y * scaleY);
            for (let k = 1; k < light.points.length; k++) {
              ctx.lineTo(light.points[k].x * scaleX, light.points[k].y * scaleY);
            }
            ctx.stroke();
            ctx.restore();
          }
        }

        // Realistic multi-spoke / F1 slick wheels
        if (geom.wheels) {
          for (const w of geom.wheels) {
            drawWheel(ctx, w, scaleX, scaleY, wheelAngleRef.current);
          }
        }
      }

      // Render placed modular aero parts + selection ring
      for (const part of placedPartsRef.current) {
        const isSelected = part.id === selectedPartIdRef.current;
        const polys = getAeroPartPolygons(part);

        for (const poly of polys) {
          if (poly.length < 3) continue;
          ctx.beginPath();
          ctx.moveTo(poly[0].x * scaleX, poly[0].y * scaleY);
          for (let k = 1; k < poly.length; k++) {
            ctx.lineTo(poly[k].x * scaleX, poly[k].y * scaleY);
          }
          ctx.closePath();

          const partGrad = ctx.createLinearGradient(
            (part.x - 15) * scaleX,
            (part.y - 12) * scaleY,
            (part.x + 15) * scaleX,
            (part.y + 12) * scaleY
          );
          partGrad.addColorStop(0, isSelected ? "#334155" : "#3f3f46");
          partGrad.addColorStop(1, "#18181b");
          ctx.fillStyle = partGrad;
          ctx.fill();
          ctx.strokeStyle = isSelected
            ? "#38bdf8"
            : "rgba(244, 244, 245, 0.72)";
          ctx.lineWidth = isSelected ? 1.9 : 1.35;
          ctx.stroke();
        }

        if (isSelected) {
          const cx = part.x * scaleX;
          const cy = part.y * scaleY;
          const r = getPartHitRadius(part) * Math.min(scaleX, scaleY) + 6;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.setLineDash([]);

          if (part.type !== "cylinder") {
            const label = `${part.angleDeg > 0 ? "+" : ""}${part.angleDeg}°`;
            ctx.font = "600 11px ui-monospace, SFMono-Regular, monospace";
            const tw = ctx.measureText(label).width;
            ctx.fillStyle = "rgba(9, 9, 11, 0.85)";
            ctx.beginPath();
            ctx.roundRect(cx - tw / 2 - 6, cy - r - 22, tw + 12, 18, 6);
            ctx.fill();
            ctx.strokeStyle = "rgba(56, 189, 248, 0.5)";
            ctx.lineWidth = 1;
            ctx.stroke();
            ctx.fillStyle = "#7dd3fc";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(label, cx, cy - r - 13);
          }
        }
      }

      // 7. Interactive Cursor: Brush Preview OR Live Pitot-Static Flow Probe
      const pState = pointerStateRef.current;
      if (pState.isHovering) {
        const bx = pState.hoverGridX * scaleX;
        const by = pState.hoverGridY * scaleY;

        if (toolModeRef.current === "draw" || toolModeRef.current === "erase") {
          const br = brushSizeRef.current * Math.min(scaleX, scaleY);
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.strokeStyle =
            toolModeRef.current === "draw"
              ? "rgba(56, 189, 248, 0.85)"
              : "rgba(244, 63, 94, 0.85)";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else if (!pState.draggingPartId) {
          // Live Pitot-Static Probe readout at pointer position
          const probe: ProbeData = solver.probeAt(
            pState.hoverGridX,
            pState.hoverGridY
          );
          if (!probe.isSolid && solver.getLatticeVelocity() > 0.004) {
            ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(bx - 6, by);
            ctx.lineTo(bx + 6, by);
            ctx.moveTo(bx, by - 6);
            ctx.lineTo(bx, by + 6);
            ctx.stroke();

            const line1 = `${Math.round(probe.speedKmh)} km/s  Cp ${
              probe.cp >= 0 ? "+" : ""
            }${probe.cp.toFixed(2)}`;
            const line2 = `ΔP ${probe.deltaPa >= 0 ? "+" : ""}${Math.round(
              probe.deltaPa
            )} Pa`;

            ctx.font = "500 10px ui-monospace, SFMono-Regular, monospace";
            const boxW = Math.max(ctx.measureText(line1).width, ctx.measureText(line2).width) + 14;
            const boxH = 30;
            const tx = bx + 12 + boxW > displayWidth ? bx - boxW - 12 : bx + 12;
            const ty = by - boxH - 8 < 6 ? by + 12 : by - boxH - 8;

            ctx.fillStyle = "rgba(9, 9, 11, 0.84)";
            ctx.beginPath();
            ctx.roundRect(tx, ty, boxW, boxH, 7);
            ctx.fill();
            ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.textAlign = "left";
            ctx.textBaseline = "top";
            ctx.fillStyle = "#e4e4e7";
            ctx.fillText(line1, tx + 7, ty + 5);
            ctx.fillStyle = probe.cp >= 0 ? "#fb923c" : "#38bdf8";
            ctx.fillText(line2, tx + 7, ty + 17);
          }
        }
      }
      ctx.restore();

      // 8. Update FPS & Telemetry React HUD at ~10 Hz
      frameCount++;
      if (now - lastFpsTime >= 500) {
        setFps(Math.round((frameCount * 1000) / (now - lastFpsTime)));
        frameCount = 0;
        lastFpsTime = now;
      }

      if (now - lastTelemetryTime >= 110) {
        const snap = solver.getTelemetry();
        setTelemetry(snap);
        if (!isPausedRef.current) {
          setHistory((prev) => {
            const next = [...prev, { cd: snap.cd, cl: snap.cl }];
            return next.length > HISTORY_LENGTH
              ? next.slice(next.length - HISTORY_LENGTH)
              : next;
          });
        }
        lastTelemetryTime = now;
      }
    };

    rafId = requestAnimationFrame(drawLoop);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clientToGrid = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { gx: 0, gy: 0 };
    const rect = canvas.getBoundingClientRect();
    const gx = ((e.clientX - rect.left) / rect.width) * GRID_NX;
    const gy = ((e.clientY - rect.top) / rect.height) * GRID_NY;
    return {
      gx: Math.max(0, Math.min(GRID_NX - 1, gx)),
      gy: Math.max(0, Math.min(GRID_NY - 1, gy)),
    };
  };

  const stampFreehandStroke = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    value: 0 | 1
  ) => {
    const mask = freehandMaskRef.current;
    const radius = brushSizeRef.current;
    const r2 = radius * radius;
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(dist * 1.5));

    for (let s = 0; s <= steps; s++) {
      const cx = x0 + ((x1 - x0) * s) / steps;
      const cy = y0 + ((y1 - y0) * s) / steps;
      const minX = Math.max(4, Math.floor(cx - radius));
      const maxX = Math.min(GRID_NX - 5, Math.ceil(cx + radius));
      const minY = Math.max(3, Math.floor(cy - radius));
      const maxY = Math.min(GRID_NY - 4, Math.ceil(cy + radius));

      for (let y = minY; y <= maxY; y++) {
        const dy = y - cy;
        const row = y * GRID_NX;
        for (let x = minX; x <= maxX; x++) {
          const dx = x - cx;
          if (dx * dx + dy * dy <= r2) {
            mask[row + x] = value;
          }
        }
      }
    }

    rebuildSolidMask(activeVehicleRef.current, placedPartsRef.current);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const { gx, gy } = clientToGrid(e);
    const pState = pointerStateRef.current;
    pState.isDown = true;
    pState.lastGridX = gx;
    pState.lastGridY = gy;
    pState.hoverGridX = gx;
    pState.hoverGridY = gy;

    if (toolMode === "move") {
      const parts = placedPartsRef.current;
      let hit: PlacedAeroPart | null = null;
      for (let i = parts.length - 1; i >= 0; i--) {
        const part = parts[i];
        const r = getPartHitRadius(part);
        if (Math.hypot(gx - part.x, gy - part.y) <= r) {
          hit = part;
          break;
        }
      }

      if (hit) {
        setSelectedPartId(hit.id);
        pState.draggingPartId = hit.id;
        pState.dragOffsetX = gx - hit.x;
        pState.dragOffsetY = gy - hit.y;
      } else {
        setSelectedPartId(null);
        pState.draggingPartId = null;
      }
    } else if (toolMode === "draw") {
      stampFreehandStroke(gx, gy, gx, gy, 1);
    } else if (toolMode === "erase") {
      stampFreehandStroke(gx, gy, gx, gy, 0);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { gx, gy } = clientToGrid(e);
    const pState = pointerStateRef.current;
    pState.hoverGridX = gx;
    pState.hoverGridY = gy;
    pState.isHovering = true;

    if (!pState.isDown) return;

    if (toolMode === "move" && pState.draggingPartId) {
      const targetId = pState.draggingPartId;
      const nxPos = Math.max(12, Math.min(GRID_NX - 12, gx - pState.dragOffsetX));
      const nyPos = Math.max(10, Math.min(GRID_NY - 10, gy - pState.dragOffsetY));
      setPlacedParts((prev) =>
        prev.map((p) => (p.id === targetId ? { ...p, x: nxPos, y: nyPos } : p))
      );
    } else if (toolMode === "draw") {
      stampFreehandStroke(pState.lastGridX, pState.lastGridY, gx, gy, 1);
      pState.lastGridX = gx;
      pState.lastGridY = gy;
    } else if (toolMode === "erase") {
      stampFreehandStroke(pState.lastGridX, pState.lastGridY, gx, gy, 0);
      pState.lastGridX = gx;
      pState.lastGridY = gy;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    pointerStateRef.current.isDown = false;
    pointerStateRef.current.draggingPartId = null;
  };

  const handlePointerLeave = () => {
    pointerStateRef.current.isHovering = false;
  };

  const handleSelectVehicle = (presetId: VehiclePresetId) => {
    freehandMaskRef.current.fill(0);
    setActiveVehicle(presetId);
    setPlacedParts([]);
    setSelectedPartId(null);
    setToolMode("move");
    setHistory([]);
    solverRef.current?.resetFlow();
  };

  const handleAddAeroPart = (type: AeroPartType) => {
    const meta = AERO_PART_CATALOG.find((m) => m.type === type);
    if (!meta) return;

    let targetVehicle = activeVehicle;
    if (type === "cylinder" || type === "airfoil") {
      targetVehicle = "none";
      setActiveVehicle("none");
      freehandMaskRef.current.fill(0);
    }

    const pos = getDefaultPartPlacement(type, targetVehicle, GRID_NX, GRID_NY);
    const newPart: PlacedAeroPart = {
      id: `${type}-${Date.now()}`,
      type,
      label: meta.name,
      x: pos.x,
      y: pos.y,
      angleDeg: meta.defaultAngle,
      flipped: meta.defaultFlipped,
      scale: 1,
    };

    setPlacedParts((prev) =>
      type === "cylinder" || type === "airfoil" ? [newPart] : [...prev, newPart]
    );
    setSelectedPartId(newPart.id);
    setToolMode("move");
  };

  const handleClearTunnel = () => {
    freehandMaskRef.current.fill(0);
    setActiveVehicle("none");
    setPlacedParts([]);
    setSelectedPartId(null);
    setHistory([]);
    solverRef.current?.clearObstacles();
    solverRef.current?.resetFlow();
  };

  const handleResetFlow = () => {
    setHistory([]);
    solverRef.current?.resetFlow();
  };

  const selectedPart = placedParts.find((p) => p.id === selectedPartId) ?? null;
  const selectedPartMeta = selectedPart
    ? AERO_PART_CATALOG.find((m) => m.type === selectedPart.type) ?? null
    : null;

  const formatReynolds = (re: number) => {
    if (re >= 1_000_000) return `${(re / 1_000_000).toFixed(2)}M`;
    if (re >= 1_000) return `${Math.round(re / 1_000)}k`;
    return `${Math.round(re)}`;
  };

  const buildSparkline = (values: number[], minVal: number, maxVal: number) => {
    if (values.length < 2) return "";
    const w = 160;
    const h = 36;
    const span = Math.max(0.01, maxVal - minVal);
    return values
      .map((v, idx) => {
        const x = (idx / (HISTORY_LENGTH - 1)) * w;
        const norm = Math.max(0, Math.min(1, (v - minVal) / span));
        const y = h - norm * (h - 4) - 2;
        return `${idx === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  };

  const cdPath = buildSparkline(
    history.map((h) => h.cd),
    0,
    2.0
  );
  const clPath = buildSparkline(
    history.map((h) => h.cl),
    -2.2,
    2.2
  );

  return (
    <div className={`w-full pb-16 lg:pb-0 text-zinc-100 select-none ${className}`}>
      {/* Top Glass Header Bar */}
      <div className="mb-2.5 sm:mb-3 flex flex-wrap items-center justify-between gap-2 sm:gap-3 rounded-2xl border border-white/[0.08] bg-zinc-950/75 px-2.5 py-2 sm:px-4 sm:py-3 backdrop-blur-xl">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <div className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl border border-sky-400/25 bg-sky-500/10 text-sky-400 shadow-[0_0_20px_rgba(56,189,248,0.18)]">
            <svg
              className="h-4 w-4 sm:h-5 sm:w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2" />
              <path d="M9.6 4.6A2 2 0 1 1 11 8H2" />
              <path d="M12.6 19.4A2 2 0 1 0 14 16H2" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xs font-semibold tracking-tight text-zinc-100 sm:text-base">
                2D Otomotiv Aerodinamiği &amp; Rüzgar Tüneli
              </h1>
              <span className="hidden rounded-full border border-sky-400/20 bg-sky-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-sky-300 sm:inline-block">
                RLBM + LES
              </span>
            </div>
            <p className="hidden text-xs text-zinc-400 sm:block">
              Regularized D2Q9 Lattice Boltzmann, Zou-He sınırları &amp; Pitot probu ({GRID_NX}×{GRID_NY})
            </p>
          </div>
        </div>

        {/* Visualization Mode Segmented Control */}
        <div className="flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-white/[0.08] bg-zinc-900/80 p-1">
          {(
            [
              { id: "smoke", label: "Duman / Akım" },
              { id: "velocity", label: "Hız Haritası" },
              { id: "pressure", label: "Basınç (Cp) & Girdap" },
            ] as const
          ).map((mode) => {
            const active = vizMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setVizMode(mode.id)}
                className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-medium transition-all ${
                  active
                    ? "bg-zinc-100 text-zinc-950 shadow-sm"
                    : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        {/* Playback & Reset Controls */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            title="Duraklat / Devam Et (Space)"
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all ${
              isPaused
                ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                : "border-white/[0.08] bg-white/[0.04] text-zinc-200 hover:bg-white/[0.09]"
            }`}
          >
            {isPaused ? (
              <>
                <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24">
                  <polygon points="6,4 20,12 6,20" />
                </svg>
                Devam Et
              </>
            ) : (
              <>
                <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24">
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </svg>
                Duraklat
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleResetFlow}
            className="rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-zinc-300 transition-colors hover:bg-white/[0.09] hover:text-white"
          >
            Akışı Sıfırla
          </button>

          <button
            type="button"
            onClick={handleClearTunnel}
            className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/20"
          >
            Tüneli Temizle
          </button>
        </div>
      </div>

      {/* Main Workspace Grid */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left/Main Column */}
        <div className="flex flex-col gap-3 lg:col-span-9">
          <div className="relative overflow-hidden rounded-2xl border border-white/[0.09] bg-[#09090b] shadow-[0_0_50px_rgba(0,0,0,0.65)]">
            <div
              ref={containerRef}
              className="relative aspect-[2/1] min-h-[280px] w-full"
            >
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onPointerLeave={handlePointerLeave}
                className={`block h-full w-full touch-none ${
                  toolMode === "move"
                    ? "cursor-crosshair"
                    : "cursor-crosshair"
                }`}
              />

              {/* Top-Left Live Aerodynamic Telemetry HUD */}
              <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-3 rounded-xl border border-white/[0.1] bg-zinc-950/75 px-3 py-2 backdrop-blur-md">
                  <div>
                    <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                      Sürtünme (C<sub>d</sub>)
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono text-base font-semibold text-amber-400">
                        {telemetry.solidCells > 0
                          ? telemetry.cd.toFixed(3)
                          : "0.000"}
                      </span>
                      <span className="hidden font-mono text-[10px] text-zinc-400 sm:inline">
                        {Math.round(telemetry.dragForceN)} N
                      </span>
                    </div>
                  </div>
                  <div className="h-7 w-px bg-white/10" />
                  <div>
                    <div className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                      <span>
                        {telemetry.isDownforce ? "Yere Basma" : "Kaldırma"} (C
                        <sub>l</sub>)
                      </span>
                      {telemetry.solidCells > 0 && (
                        <span
                          className={`rounded px-1 py-0.2 text-[9px] font-semibold ${
                            telemetry.isDownforce
                              ? "bg-sky-500/20 text-sky-300"
                              : "bg-violet-500/20 text-violet-300"
                          }`}
                        >
                          {telemetry.isDownforce ? "DOWNFORCE" : "LIFT"}
                        </span>
                      )}
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span
                        className={`font-mono text-base font-semibold ${
                          telemetry.isDownforce
                            ? "text-sky-400"
                            : "text-violet-400"
                        }`}
                      >
                        {telemetry.solidCells > 0
                          ? `${telemetry.cl > 0 ? "+" : ""}${telemetry.cl.toFixed(3)}`
                          : "0.000"}
                      </span>
                      <span className="hidden font-mono text-[10px] text-zinc-400 sm:inline">
                        {telemetry.downforceKg >= 0 ? "+" : ""}
                        {Math.round(telemetry.downforceKg)} kg
                      </span>
                    </div>
                  </div>
                  <div className="hidden h-7 w-px bg-white/10 md:block" />
                  <div className="hidden md:block">
                    <div className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
                      Verim (|L/D|)
                    </div>
                    <div className="font-mono text-sm font-semibold text-zinc-200">
                      {telemetry.solidCells > 0
                        ? telemetry.ldRatio.toFixed(2)
                        : "0.00"}
                    </div>
                  </div>
                </div>
              </div>

              {/* Top-Right Status Badge */}
              <div className="pointer-events-none absolute right-3 top-3 flex items-center gap-2">
                <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.08] bg-zinc-950/75 px-3 py-1.5 font-mono text-[11px] text-zinc-300 backdrop-blur-md">
                  <span className="flex items-center gap-1.5">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isPaused
                          ? "bg-amber-400"
                          : "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                      }`}
                    />
                    {fps} FPS
                  </span>
                  <span className="text-zinc-600">|</span>
                  <span className="text-sky-300">{windSpeedKmh} km/s</span>
                  <span className="hidden text-zinc-600 sm:inline">|</span>
                  <span className="hidden text-zinc-400 sm:inline">
                    Re {formatReynolds(telemetry.reynolds)}
                  </span>
                </div>
              </div>

              {/* Bottom-Left Color Scale Legend */}
              <div className="pointer-events-none absolute bottom-3 left-3 hidden items-center gap-2 rounded-xl border border-white/[0.08] bg-zinc-950/75 px-3 py-1.5 backdrop-blur-md sm:flex">
                {vizMode === "smoke" && (
                  <>
                    <span className="text-[10px] font-medium text-zinc-400">
                      Akış:
                    </span>
                    <div className="h-2 w-24 rounded-full bg-gradient-to-r from-zinc-900 via-sky-500 to-sky-100" />
                    <span className="text-[10px] text-zinc-400">
                      Laminar → Türbülans
                    </span>
                  </>
                )}
                {vizMode === "velocity" && (
                  <>
                    <span className="text-[10px] font-medium text-zinc-400">
                      0 km/s
                    </span>
                    <div className="h-2 w-28 rounded-full bg-gradient-to-r from-[#090c1c] via-[#06b6d4] via-50% via-[#22c55e] to-[#ef4444]" />
                    <span className="text-[10px] font-medium text-zinc-300">
                      {Math.round(telemetry.maxSpeedKmh)} km/s
                    </span>
                  </>
                )}
                {vizMode === "pressure" && (
                  <>
                    <span className="text-[10px] font-medium text-violet-300">
                      Cp −1.2 (Vakum)
                    </span>
                    <div className="h-2 w-28 rounded-full bg-gradient-to-r from-[#7c3aed] via-[#0c0d12] to-[#ef4444]" />
                    <span className="text-[10px] font-medium text-rose-300">
                      Cp +1.0 (Durma)
                    </span>
                  </>
                )}
              </div>

              {/* Bottom-Right Live Cd/Cl Sparkline */}
              <div className="pointer-events-none absolute bottom-3 right-3 hidden rounded-xl border border-white/[0.08] bg-zinc-950/75 px-2.5 py-2 backdrop-blur-md md:block">
                <div className="mb-1 flex items-center justify-between gap-4 text-[10px]">
                  <span className="font-medium text-zinc-400">
                    Canlı Telemetri
                  </span>
                  <div className="flex items-center gap-2 font-mono">
                    <span className="text-amber-400">● Cd</span>
                    <span className="text-sky-400">● Cl</span>
                  </div>
                </div>
                <svg width="160" height="36" className="overflow-visible">
                  <line
                    x1="0"
                    y1="18"
                    x2="160"
                    y2="18"
                    stroke="rgba(255,255,255,0.08)"
                    strokeDasharray="2,2"
                  />
                  {cdPath && (
                    <path
                      d={cdPath}
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  )}
                  {clPath && (
                    <path
                      d={clPath}
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  )}
                </svg>
              </div>
            </div>
          </div>

          {/* Interactive Tool Ribbon & Selected Part Inspector */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-zinc-950/75 px-4 py-3 backdrop-blur-xl">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-xl border border-white/[0.08] bg-zinc-900/80 p-1">
                {(
                  [
                    { id: "move", label: "Taşı / Prob" },
                    { id: "draw", label: "Serbest Çiz" },
                    { id: "erase", label: "Silgi" },
                  ] as const
                ).map((tool) => (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => setToolMode(tool.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all ${
                      toolMode === tool.id
                        ? tool.id === "erase"
                          ? "bg-rose-500/25 text-rose-200 ring-1 ring-rose-500/40"
                          : "bg-sky-500/20 text-sky-200 ring-1 ring-sky-500/40"
                        : "text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
                    }`}
                  >
                    {tool.label}
                  </button>
                ))}
              </div>

              {(toolMode === "draw" || toolMode === "erase") && (
                <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-zinc-900/60 px-3 py-1.5">
                  <span className="text-[11px] text-zinc-400">Fırça</span>
                  <input
                    type="range"
                    min={1}
                    max={8}
                    step={1}
                    value={brushSize}
                    onChange={(e) => setBrushSize(Number(e.target.value))}
                    className="wt-slider w-20"
                  />
                  <span className="w-5 text-right font-mono text-[11px] text-zinc-300">
                    {brushSize}
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowParticles((v) => !v)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                  showParticles
                    ? "border-sky-400/25 bg-sky-500/10 text-sky-300"
                    : "border-white/[0.08] bg-white/[0.03] text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Akım Çizgileri: {showParticles ? "Açık" : "Kapalı"}
              </button>
            </div>

            {selectedPart && selectedPartMeta ? (
              <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-sky-400/25 bg-sky-500/[0.07] px-3 py-1.5">
                <span className="text-xs font-medium text-sky-200">
                  {selectedPart.label}
                </span>

                {selectedPartMeta.supportsAngle && (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-zinc-400">
                      Hücum Açısı (↑/↓)
                    </span>
                    <input
                      type="range"
                      min={-30}
                      max={30}
                      step={1}
                      value={selectedPart.angleDeg}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setPlacedParts((prev) =>
                          prev.map((p) =>
                            p.id === selectedPart.id
                              ? { ...p, angleDeg: val }
                              : p
                          )
                        );
                      }}
                      className="wt-slider w-24"
                    />
                    <span className="w-9 text-right font-mono text-xs font-semibold text-sky-300">
                      {selectedPart.angleDeg > 0 ? "+" : ""}
                      {selectedPart.angleDeg}°
                    </span>
                  </div>
                )}

                {selectedPartMeta.supportsFlip && (
                  <button
                    type="button"
                    onClick={() =>
                      setPlacedParts((prev) =>
                        prev.map((p) =>
                          p.id === selectedPart.id
                            ? { ...p, flipped: !p.flipped }
                            : p
                        )
                      )
                    }
                    className="rounded-lg border border-white/10 bg-white/[0.06] px-2 py-1 text-[11px] font-medium text-zinc-200 hover:bg-white/[0.12]"
                  >
                    Ters Çevir ({selectedPart.flipped ? "Downforce" : "Lift"})
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setPlacedParts((prev) =>
                      prev.filter((p) => p.id !== selectedPart.id)
                    );
                    setSelectedPartId(null);
                  }}
                  className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-2 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20"
                >
                  Kaldır
                </button>
              </div>
            ) : (
              <div className="text-[11px] text-zinc-500">
                İpucu: Fareyi tünelde gezdirerek anlık Pitot probuyla yerel hız ve Cp basıncını ölçebilirsiniz.
              </div>
            )}
          </div>
        </div>

        {/* Right Column (Desktop inline, Mobile slide-up drawer) */}
        {mobileControlsOpen && (
          <div
            onClick={() => setMobileControlsOpen(false)}
            className="fixed inset-0 z-30 bg-black/55 backdrop-blur-[2px] lg:hidden"
          />
        )}
        <div
          className={`${
            mobileControlsOpen
              ? "fixed inset-x-2 bottom-16 z-40 flex max-h-[64dvh] flex-col gap-3 overflow-y-auto rounded-2xl border border-sky-400/30 bg-zinc-950/96 p-3 shadow-2xl backdrop-blur-xl"
              : "hidden"
          } lg:static lg:z-auto lg:col-span-3 lg:flex lg:max-h-none lg:flex-col lg:gap-3 lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none`}
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-2 lg:hidden">
            <span className="text-xs font-bold uppercase tracking-wider text-sky-300">
              Tünel &amp; Araç Ayarları
            </span>
            <button
              type="button"
              onClick={() => setMobileControlsOpen(false)}
              className="rounded-lg border border-white/15 bg-white/5 px-2 py-0.5 text-xs text-zinc-200"
            >
              ✕
            </button>
          </div>
          {/* Physics Sliders Card */}
          <div className="rounded-2xl border border-white/[0.08] bg-zinc-950/75 p-4 backdrop-blur-xl">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Akışkan &amp; Tünel Ayarları
            </h2>

            <div className="space-y-3.5">
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-zinc-300">Rüzgar Hızı</span>
                  <span className="font-mono font-semibold text-sky-400">
                    {windSpeedKmh} km/s
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={300}
                  step={5}
                  value={windSpeedKmh}
                  onChange={(e) => setWindSpeedKmh(Number(e.target.value))}
                  className="wt-slider w-full"
                />
                <div className="mt-0.5 flex justify-between font-mono text-[10px] text-zinc-500">
                  <span>0</span>
                  <span>150</span>
                  <span>300 km/s</span>
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-zinc-300">Viskozite (ν)</span>
                  <span className="font-mono text-zinc-300">
                    {viscosity.toFixed(3)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0.005}
                  max={0.05}
                  step={0.001}
                  value={viscosity}
                  onChange={(e) => setViscosity(Number(e.target.value))}
                  className="wt-slider w-full"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-zinc-300">Hava Yoğunluğu (ρ)</span>
                  <span className="font-mono text-zinc-300">
                    {fluidDensity.toFixed(2)} kg/m³
                  </span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={2.0}
                  step={0.05}
                  value={fluidDensity}
                  onChange={(e) => setFluidDensity(Number(e.target.value))}
                  className="wt-slider w-full"
                />
              </div>
            </div>
          </div>

          {/* Vehicle Presets Card */}
          <div className="rounded-2xl border border-white/[0.08] bg-zinc-950/75 p-4 backdrop-blur-xl">
            <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Araç Profilleri
            </h2>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
              {VEHICLE_PRESETS.map((preset) => {
                const isActive = activeVehicle === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectVehicle(preset.id)}
                    className={`group flex items-center justify-between rounded-xl border px-3 py-2 text-left transition-all ${
                      isActive
                        ? "border-sky-400/40 bg-sky-500/12 text-white shadow-[0_0_16px_rgba(56,189,248,0.12)]"
                        : "border-white/[0.06] bg-white/[0.02] text-zinc-300 hover:border-white/[0.14] hover:bg-white/[0.05]"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium">
                        {preset.name}
                      </div>
                      <div className="truncate text-[10px] text-zinc-500">
                        {preset.subtitle}
                      </div>
                    </div>
                    <span
                      className={`ml-2 shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10px] ${
                        isActive
                          ? "bg-sky-400/20 text-sky-300"
                          : "bg-white/[0.05] text-zinc-400"
                      }`}
                    >
                      {preset.tag}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Modular Aero Parts Card */}
          <div className="rounded-2xl border border-white/[0.08] bg-zinc-950/75 p-4 backdrop-blur-xl">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Hazır Test Parçaları
              </h2>
              {placedParts.length > 0 && (
                <span className="font-mono text-[10px] text-sky-400">
                  {placedParts.length} aktif
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {AERO_PART_CATALOG.map((part) => (
                <button
                  key={part.type}
                  type="button"
                  onClick={() => handleAddAeroPart(part.type)}
                  className="flex flex-col items-start rounded-xl border border-white/[0.06] bg-white/[0.025] p-2.5 text-left transition-all hover:border-sky-400/35 hover:bg-sky-500/[0.08]"
                >
                  <span className="text-xs font-medium text-zinc-200">
                    + {part.name}
                  </span>
                  <span className="mt-0.5 text-[10px] leading-tight text-zinc-500">
                    {part.subtitle}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Floating Controls Trigger (< lg) */}
      <button
        type="button"
        onClick={() => setMobileControlsOpen((v) => !v)}
        className={`fixed right-3 bottom-3 z-50 inline-flex items-center gap-1.5 rounded-full border px-4 py-2.5 text-xs font-bold shadow-2xl backdrop-blur-md transition-all lg:hidden ${
          mobileControlsOpen
            ? "border-sky-400 bg-sky-400 text-zinc-950"
            : "border-sky-400/45 bg-zinc-950/92 text-zinc-100"
        }`}
      >
        <span>{mobileControlsOpen ? "✕" : "⚙"}</span>
        <span>{mobileControlsOpen ? "Kapat" : "Tünel Ayarları"}</span>
      </button>
    </div>
  );
}
