"use client";

import React, { useState } from "react";
import {
  Activity,
  BarChart3,
  Box,
  Camera,
  ChevronDown,
  ChevronUp,
  Cog,
  Droplets,
  Expand,
  Eye,
  EyeOff,
  Flame,
  Gauge,
  Info,
  Layers,
  Pause,
  Pin,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Thermometer,
  Timer,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from "lucide-react";
import {
  AspirationType,
  BlockViewMode,
  CylinderKinematicState,
  CylinderSpec,
  EngineConfiguration,
  EngineLayoutId,
  FuelSystemType,
  FuelType,
  GearPosition,
  InspectablePartId,
  SlowMotionFactor,
  StrokePhase,
} from "app/components/engine-3d/types/engine";
import { ENGINE_CONFIGS, ENGINE_LAYOUT_ORDER } from "app/components/engine-3d/engine/configs";
import { FUEL_PROFILES, STROKE_PHASE_LABELS } from "app/components/engine-3d/engine/kinematics";
import { PART_INFO_CATALOG } from "app/components/engine-3d/engine/partsCatalog";
import { GEAR_ORDER } from "app/components/engine-3d/engine/thermalAndDrivetrain";
import { TelemetrySnapshot } from "app/components/engine-3d/components/engine/EngineAssembly";
import { CameraPreset } from "app/components/engine-3d/components/engine/EngineScene";
import { DynoTelemetryCard } from "app/components/engine-3d/components/ui/DynoTelemetryCard";

interface ControlPanelProps {
  layoutId: EngineLayoutId;
  onSelectLayout: (id: EngineLayoutId) => void;
  fuelType: FuelType;
  onSelectFuelType: (fuel: FuelType) => void;
  aspiration: AspirationType;
  onSelectAspiration: (asp: AspirationType) => void;
  fuelSystem: FuelSystemType;
  onSelectFuelSystem: (fs: FuelSystemType) => void;
  rpm: number;
  onChangeRpm: (rpm: number) => void;
  throttlePct: number;
  onChangeThrottle: (pct: number) => void;
  gear: GearPosition;
  onSelectGear: (gear: GearPosition) => void;
  onToggleStopResume: () => void;
  slowMotion: SlowMotionFactor;
  onChangeSlowMotion: (factor: SlowMotionFactor) => void;
  viewMode: BlockViewMode;
  onChangeViewMode: (mode: BlockViewMode) => void;
  explodedView: boolean;
  onToggleExplodedView: () => void;
  thermalView: boolean;
  onToggleThermalView: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  cameraPreset: CameraPreset;
  onSelectCameraPreset: (preset: CameraPreset) => void;
  activePartId: InspectablePartId | null;
  isPartPinned: boolean;
  onQuickSelectPart: (partId: InspectablePartId) => void;
  onClearPinnedPart: () => void;
  telemetry: TelemetrySnapshot | null;
}

const SLOW_MOTION_OPTIONS: { label: string; value: SlowMotionFactor }[] = [
  { label: "0.05x", value: 0.05 },
  { label: "0.2x", value: 0.2 },
  { label: "1x", value: 1 },
];

const VIEW_MODE_OPTIONS: {
  id: BlockViewMode;
  label: string;
  short: string;
  icon: React.ReactNode;
}[] = [
  { id: "hidden", label: "Gövdeyi Gizle", short: "Gizle", icon: <EyeOff className="h-3.5 w-3.5" /> },
  { id: "cutaway", label: "Kesit Modu", short: "Kesit", icon: <Layers className="h-3.5 w-3.5" /> },
  { id: "solid", label: "Katı Mod", short: "Katı", icon: <Box className="h-3.5 w-3.5" /> },
];

const STROKE_LEGEND_ORDER: StrokePhase[] = ["intake", "compression", "power", "exhaust"];

const CylinderLiveCell = React.memo(function CylinderLiveCell({
  cyl,
  st,
  fuelType,
  compact,
}: {
  cyl: CylinderSpec;
  st: CylinderKinematicState | undefined;
  fuelType: FuelType;
  compact: boolean;
}) {
  const phase = st?.strokePhase ?? "intake";
  const phaseInfo = STROKE_PHASE_LABELS[phase];
  const strokeNorm = st?.normalizedStroke ?? 0.5;
  const sparkOn = fuelType === "gasoline" && (st?.sparkIntensity ?? 0) > 0.1;
  const dieselInjOn = fuelType === "diesel" && (st?.injectionIntensity ?? 0) > 0.1;
  const flameOn = (st?.ignitionIntensity ?? 0) > 0.18;

  const gasCss = st
    ? `rgba(${Math.round(st.gasColorR * 255)}, ${Math.round(st.gasColorG * 255)}, ${Math.round(
        st.gasColorB * 255
      )}, ${Math.min(0.92, st.gasOpacity + 0.22)})`
    : "rgba(56, 189, 248, 0.25)";

  const chamberFreePct = Math.max(10, Math.round((1 - strokeNorm) * 76 + 10));

  return (
    <div
      className={`relative flex flex-col justify-between rounded-xl border px-2 py-1 transition-colors duration-75 ${
        flameOn
          ? "border-[#E76F51] bg-[#1B263B]/90 shadow-[0_0_10px_rgba(231,111,81,0.32)]"
          : "border-[#415A77]/75 bg-[#1B263B]/70"
      }`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="font-mono text-[10px] font-bold text-[#E0E1DD]">
          S{cyl.cylinderNumber}
        </span>
        <span
          className="rounded px-1 py-0.5 text-[8px] font-bold tracking-tight"
          style={{
            color: phaseInfo.color,
            backgroundColor: phaseInfo.bgBadge,
          }}
        >
          {phaseInfo.tr.split(" ")[0]}
        </span>
      </div>

      <div className="mt-1 flex items-center gap-1.5">
        <div
          className={`relative w-5 shrink-0 overflow-hidden rounded-md border border-[#415A77]/80 bg-[#121a29] ${
            compact ? "h-7" : "h-8"
          }`}
        >
          <div className="absolute top-0 left-0 right-0 z-20 flex justify-between px-0.5">
            <span
              className={`h-1 w-1.5 rounded-b-sm ${
                (st?.intakeValveLift ?? 0) > 0.08
                  ? "translate-y-0.5 bg-[#38BDF8]"
                  : "bg-[#415A77]/60"
              }`}
            />
            <span
              className={`h-1 w-1.5 rounded-b-sm ${
                (st?.exhaustValveLift ?? 0) > 0.08
                  ? "translate-y-0.5 bg-[#E76F51]"
                  : "bg-[#415A77]/60"
              }`}
            />
          </div>

          {sparkOn && (
            <div className="absolute top-0.5 left-1/2 z-30 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-white shadow-[0_0_8px_#38BDF8]" />
          )}
          {dieselInjOn && (
            <div className="absolute top-0.5 left-1/2 z-30 h-1.5 w-2 -translate-x-1/2 rounded-b-full bg-[#FBBF24] shadow-[0_0_8px_#EA580C]" />
          )}

          <div
            className="w-full transition-none"
            style={{
              height: `${chamberFreePct}%`,
              backgroundColor: gasCss,
            }}
          />

          <div className="h-2 w-full border-t border-[#E9C46A]/80 bg-gradient-to-b from-[#cfd8e3] to-[#7c8c9e]" />
        </div>

        <div className="min-w-0 flex-1 space-y-0.5 font-mono text-[8.5px] text-[#E0E1DD]/65">
          <div className="flex items-center justify-between">
            <span>{Math.round(st?.cycleDeltaDeg ?? 0)}°</span>
            {sparkOn ? (
              <span className="font-bold text-[#7DD3FC]">⚡ARK</span>
            ) : dieselInjOn ? (
              <span className="font-bold text-[#FDBA74]">🔥ENJ</span>
            ) : (st?.intakeValveLift ?? 0) > 0.06 ? (
              <span className="text-[#38BDF8]">EM↑</span>
            ) : (st?.exhaustValveLift ?? 0) > 0.06 ? (
              <span className="text-[#94A3B8]">EG↑</span>
            ) : (
              <span className="text-[#E0E1DD]/40">KAP</span>
            )}
          </div>
          <div className="h-1 w-full overflow-hidden rounded-full bg-[#24344D]">
            <div
              className="h-full rounded-full transition-none"
              style={{
                width: `${Math.round(((st?.cycleDeltaDeg ?? 0) / 720) * 100)}%`,
                backgroundColor: phaseInfo.color,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
});

export function ControlPanel({
  layoutId,
  onSelectLayout,
  fuelType,
  onSelectFuelType,
  aspiration,
  onSelectAspiration,
  fuelSystem,
  onSelectFuelSystem,
  rpm,
  onChangeRpm,
  throttlePct,
  onChangeThrottle,
  gear,
  onSelectGear,
  onToggleStopResume,
  slowMotion,
  onChangeSlowMotion,
  viewMode,
  onChangeViewMode,
  explodedView,
  onToggleExplodedView,
  thermalView,
  onToggleThermalView,
  soundEnabled,
  onToggleSound,
  cameraPreset,
  onSelectCameraPreset,
  activePartId,
  isPartPinned,
  onQuickSelectPart,
  onClearPinnedPart,
  telemetry,
}: ControlPanelProps) {
  const [controlsDesktopOpen, setControlsDesktopOpen] = useState(true);
  const [dynoExpanded, setDynoExpanded] = useState(true);
  const [cycleExpanded, setCycleExpanded] = useState(false);
  const [isPedalPressed, setIsPedalPressed] = useState(false);

  const [mobileDrawer, setMobileDrawer] = useState<"none" | "controls" | "telemetry" | "view">("none");

  const config: EngineConfiguration = ENGINE_CONFIGS[layoutId];
  const fuelProfile = FUEL_PROFILES[fuelType];
  const maxRpm = fuelProfile.maxRpm;
  const isRedline = rpm >= maxRpm * 0.86;
  const isVEngine = config.vAngleDeg > 0;
  const effectiveFuelSystem: FuelSystemType = fuelType === "diesel" ? "efi" : fuelSystem;

  const rpmPresets =
    fuelType === "gasoline"
      ? [
          { label: "0", value: 0 },
          { label: "Rölanti", value: 850 },
          { label: "3000", value: 3000 },
          { label: "5500", value: 5500 },
          { label: "8000", value: 8000 },
        ]
      : [
          { label: "0", value: 0 },
          { label: "Rölanti", value: 750 },
          { label: "2000", value: 2000 },
          { label: "3500", value: 3500 },
          { label: "5000", value: 5000 },
        ];

  const turbo = telemetry?.turbo ?? {
    boostBar: 0,
    boostPsi: 0,
    turboRpm: 0,
    turbineHeatNorm: 0,
    spoolNorm: 0,
  };

  const speedKmh = telemetry?.drivetrain?.speedKmh ?? 0;
  const peakSurfaceTempC = telemetry?.drivetrain?.peakSurfaceTempC ?? 180;
  const thermalMarkerPct = Math.max(
    2,
    Math.min(98, Math.round(((peakSurfaceTempC - 80) / (950 - 80)) * 100))
  );

  const activePartInfo = activePartId ? PART_INFO_CATALOG[activePartId] : null;

  const cameraButtons: { id: CameraPreset; label: string }[] = [
    { id: "overview", label: "Genel Görünüm" },
    { id: "pistons", label: "İç Kesit (Pistonlar)" },
    { id: "valvetrain", label: "Üstten (Eksantrik & Supap)" },
    ...(aspiration === "turbo"
      ? [{ id: "turbo" as CameraPreset, label: "Turbo Detay" }]
      : []),
  ];

  const quickPartButtons: { id: InspectablePartId; label: string }[] = [
    { id: "piston_rod", label: "Piston" },
    { id: "crankshaft", label: "Krank" },
    { id: "camshaft_valves", label: "Eksantrik" },
    fuelType === "gasoline"
      ? { id: "spark_plug", label: "Buji" }
      : { id: "diesel_injector", label: "Enjektör" },
    effectiveFuelSystem === "carburetor"
      ? { id: "carburetor", label: "Karbüratör" }
      : { id: "efi_manifold", label: "EFI" },
    aspiration === "turbo"
      ? { id: "turbocharger", label: "Turbo" }
      : { id: "exhaust_headers", label: "Headers" },
  ];

  const handlePressGasPedal = () => {
    setIsPedalPressed(true);
    onChangeThrottle(100);
  };

  const handleReleaseGasPedal = () => {
    if (!isPedalPressed) return;
    setIsPedalPressed(false);
    onChangeThrottle(0);
  };

  const renderControlsBody = () => (
    <div className="space-y-2.5 p-3.5 pt-2.5">
      {/* Mobile-only Engine Layout Switcher */}
      <div className="lg:hidden">
        <span className="mb-1 block text-[10.5px] font-semibold tracking-wider text-[#E0E1DD]/85 uppercase">
          Motor Dizilimi
        </span>
        <div className="grid grid-cols-5 gap-1">
          {ENGINE_LAYOUT_ORDER.map((id) => {
            const item = ENGINE_CONFIGS[id];
            const active = id === layoutId;
            return (
              <button
                key={`mob-lay-${id}`}
                type="button"
                onClick={() => onSelectLayout(id)}
                className={`cursor-pointer rounded-lg border py-1.5 text-[10px] font-bold transition-all ${
                  active
                    ? "border-[#E9C46A] bg-[#E9C46A] text-[#1B263B]"
                    : "border-[#415A77]/70 bg-[#1B263B]/60 text-[#E0E1DD]/80"
                }`}
              >
                {item.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. FUEL TYPE */}
      <div>
        <div className="mb-1 flex items-center justify-between text-[10.5px] font-semibold tracking-wider text-[#E0E1DD]/85 uppercase">
          <span>1. Motor Tipi</span>
          <span className="font-mono text-[10px] text-[#E9C46A]">
            {fuelProfile.compressionRatio}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onSelectFuelType("gasoline")}
            className={`cursor-pointer rounded-xl border px-2.5 py-1.5 text-left transition-all ${
              fuelType === "gasoline"
                ? "border-[#38BDF8] bg-[#38BDF8]/18 text-[#E0E1DD]"
                : "border-[#415A77]/70 bg-[#1B263B]/50 text-[#E0E1DD]/70 hover:border-[#415A77]"
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <Zap
                className={`h-3.5 w-3.5 ${
                  fuelType === "gasoline" ? "text-[#38BDF8]" : "text-[#E0E1DD]/50"
                }`}
              />
              <span>Benzinli</span>
            </div>
            <span className="block text-[9.5px] text-[#E0E1DD]/65">Otto • 8000 RPM</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectFuelType("diesel")}
            className={`cursor-pointer rounded-xl border px-2.5 py-1.5 text-left transition-all ${
              fuelType === "diesel"
                ? "border-[#E9C46A] bg-[#E9C46A]/20 text-[#E0E1DD]"
                : "border-[#415A77]/70 bg-[#1B263B]/50 text-[#E0E1DD]/70 hover:border-[#415A77]"
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <Droplets
                className={`h-3.5 w-3.5 ${
                  fuelType === "diesel" ? "text-[#E9C46A]" : "text-[#E0E1DD]/50"
                }`}
              />
              <span>Dizel</span>
            </div>
            <span className="block text-[9.5px] text-[#E0E1DD]/65">
              Basınç/Isı • 5000 RPM
            </span>
          </button>
        </div>
      </div>

      {/* 2. ASPIRATION */}
      <div>
        <div className="mb-1 flex items-center justify-between text-[10.5px] font-semibold tracking-wider text-[#E0E1DD]/85 uppercase">
          <span>2. Aşırı Besleme</span>
          <span className="font-mono text-[10px] text-[#E76F51]">
            {aspiration === "turbo" ? "Turbo + FMIC" : "Atmosferik"}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onSelectAspiration("na")}
            className={`cursor-pointer rounded-xl border px-2.5 py-1.5 text-left transition-all ${
              aspiration === "na"
                ? "border-[#E9C46A] bg-[#E9C46A]/18 text-[#E0E1DD]"
                : "border-[#415A77]/70 bg-[#1B263B]/50 text-[#E0E1DD]/70 hover:border-[#415A77]"
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <Wind
                className={`h-3.5 w-3.5 ${
                  aspiration === "na" ? "text-[#E9C46A]" : "text-[#E0E1DD]/50"
                }`}
              />
              <span>Atmosferik</span>
            </div>
            <span className="block text-[9.5px] text-[#E0E1DD]/65">Headers & NA</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectAspiration("turbo")}
            className={`cursor-pointer rounded-xl border px-2.5 py-1.5 text-left transition-all ${
              aspiration === "turbo"
                ? "border-[#E76F51] bg-[#E76F51]/22 text-[#E0E1DD]"
                : "border-[#415A77]/70 bg-[#1B263B]/50 text-[#E0E1DD]/70 hover:border-[#415A77]"
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <Flame
                className={`h-3.5 w-3.5 ${
                  aspiration === "turbo" ? "text-[#E76F51]" : "text-[#E0E1DD]/50"
                }`}
              />
              <span>Turboşarjlı</span>
            </div>
            <span className="block text-[9.5px] text-[#E0E1DD]/65">
              Türbin & Intercooler
            </span>
          </button>
        </div>
      </div>

      {/* 3. FUEL SYSTEM */}
      <div>
        <div className="mb-1 flex items-center justify-between text-[10.5px] font-semibold tracking-wider text-[#E0E1DD]/85 uppercase">
          <span>3. Yakıt Sistemi</span>
          {fuelType === "diesel" && (
            <span className="text-[9.5px] font-normal text-[#E9C46A]">
              Common-Rail Aktif
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={fuelType === "diesel"}
            onClick={() => onSelectFuelSystem("carburetor")}
            className={`rounded-xl border px-2.5 py-1.5 text-left transition-all ${
              fuelType === "diesel"
                ? "cursor-not-allowed border-[#415A77]/35 bg-[#1B263B]/30 text-[#E0E1DD]/35"
                : effectiveFuelSystem === "carburetor"
                  ? "cursor-pointer border-[#E9C46A] bg-[#E9C46A]/20 text-[#E0E1DD]"
                  : "cursor-pointer border-[#415A77]/70 bg-[#1B263B]/50 text-[#E0E1DD]/70 hover:border-[#415A77]"
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <Sparkles className="h-3.5 w-3.5 text-[#E9C46A]" />
              <span>Karbüratör</span>
            </div>
            <span className="block text-[9.5px] opacity-75">Klasik Filtre</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectFuelSystem("efi")}
            className={`cursor-pointer rounded-xl border px-2.5 py-1.5 text-left transition-all ${
              effectiveFuelSystem === "efi"
                ? "border-[#38BDF8] bg-[#38BDF8]/18 text-[#E0E1DD]"
                : "border-[#415A77]/70 bg-[#1B263B]/50 text-[#E0E1DD]/70 hover:border-[#415A77]"
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <Droplets className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>{fuelType === "diesel" ? "Common-Rail" : "EFI Enjeksiyon"}</span>
            </div>
            <span className="block text-[9.5px] text-[#E0E1DD]/65">
              {fuelType === "diesel" ? "Doğrudan Püskürtme" : "Yakıt Kütüğü"}
            </span>
          </button>
        </div>
      </div>

      <div className="h-px bg-[#415A77]/60" />

      {/* 4. SÜRÜŞ TESTİ: GAZ PEDALI (%0-%100), VİTES (N, 1-6) & TURBO LAG */}
      <div className="rounded-xl border border-[#415A77]/80 bg-[#1B263B]/60 p-2.5">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-[10.5px] font-bold tracking-wider text-[#E9C46A] uppercase">
            Sürüş Testi (Gaz & Vites)
          </span>
          <span className="font-mono text-[10.5px] font-bold text-[#38BDF8]">
            {speedKmh} km/s
          </span>
        </div>

        {/* Gear Selector (N, 1..6) */}
        <div className="mb-2 grid grid-cols-7 gap-1">
          {GEAR_ORDER.map((g) => {
            const active = gear === g;
            return (
              <button
                key={`gear-${g}`}
                type="button"
                onClick={() => onSelectGear(g)}
                className={`cursor-pointer rounded-lg border py-1 font-mono text-[11px] font-bold transition-all ${
                  active
                    ? g === "N"
                      ? "border-[#E76F51] bg-[#E76F51] text-[#1B263B]"
                      : "border-[#E9C46A] bg-[#E9C46A] text-[#1B263B] shadow-[0_0_8px_rgba(233,196,106,0.35)]"
                    : "border-[#415A77]/70 bg-[#24344D]/70 text-[#E0E1DD]/80 hover:border-[#E9C46A]/60"
                }`}
              >
                {g}
              </button>
            );
          })}
        </div>

        {/* Throttle Slider (%0-%100) + Hold-to-Floor "GAZ VER" Pedal Button */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-semibold text-[#E0E1DD]/80">
              Gaz Pedalı (Throttle)
            </span>
            <span className="font-mono font-bold text-[#E76F51]">
              %{throttlePct}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={throttlePct}
              onChange={(e) => onChangeThrottle(Number(e.target.value))}
              className="engine-slider w-full"
              aria-label="Gaz Pedalı Yüzdesi"
            />
            <button
              type="button"
              onPointerDown={handlePressGasPedal}
              onPointerUp={handleReleaseGasPedal}
              onPointerLeave={handleReleaseGasPedal}
              onPointerCancel={handleReleaseGasPedal}
              title="Basılı tutarak %100 tam gaz verin; bıraktığınızda gaz kesilir (Turbo modda Blow-Off çalışır)"
              className={`shrink-0 cursor-pointer select-none rounded-lg border px-2.5 py-1 text-[10px] font-bold tracking-wide transition-all ${
                isPedalPressed
                  ? "scale-95 border-[#E76F51] bg-[#E76F51] text-[#1B263B] shadow-[0_0_12px_rgba(231,111,81,0.65)]"
                  : "border-[#E76F51]/75 bg-[#E76F51]/20 text-[#E76F51] hover:bg-[#E76F51]/30"
              }`}
            >
              GAZ VER
            </button>
          </div>
        </div>
      </div>

      {/* 5. MANUAL RPM SLIDER (Synced Bi-Directionally with Drivetrain) */}
      <div>
        <div className="mb-1 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-[10.5px] font-semibold tracking-wider text-[#E0E1DD]/85 uppercase">
            <Gauge className="h-3.5 w-3.5 text-[#E9C46A]" />
            <span>Manuel Devir (0 – {maxRpm})</span>
          </div>
          <div className="flex items-baseline gap-1">
            <span
              className={`font-mono text-base font-bold tracking-tight ${
                isRedline
                  ? "text-[#E76F51]"
                  : rpm === 0
                    ? "text-[#E0E1DD]/50"
                    : "text-[#E9C46A]"
              }`}
            >
              {rpm.toLocaleString("tr-TR")}
            </span>
            <span className="text-[10px] font-semibold text-[#E0E1DD]/60">RPM</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleStopResume}
            className={`flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-all ${
              rpm > 0
                ? "border-[#E76F51]/70 bg-[#E76F51]/20 text-[#E76F51]"
                : "border-[#E9C46A]/70 bg-[#E9C46A]/20 text-[#E9C46A]"
            }`}
          >
            {rpm > 0 ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>

          <input
            type="range"
            min={0}
            max={maxRpm}
            step={50}
            value={rpm}
            onChange={(e) => onChangeRpm(Number(e.target.value))}
            className="engine-slider w-full"
            aria-label="Motor Devri (RPM)"
          />
        </div>

        <div className="mt-1.5 flex items-center justify-between gap-1">
          {rpmPresets.map((preset) => {
            const isSelected = Math.abs(rpm - preset.value) < 35;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChangeRpm(preset.value)}
                className={`flex-1 cursor-pointer rounded-lg border py-0.5 text-[10px] font-medium transition-all ${
                  isSelected
                    ? "border-[#E9C46A] bg-[#E9C46A] font-semibold text-[#1B263B]"
                    : "border-[#415A77]/70 bg-[#1B263B]/55 text-[#E0E1DD]/75 hover:text-[#E0E1DD]"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 6. SLOW MOTION & VIEW MODE */}
      <div className="grid grid-cols-2 gap-2 pt-0.5">
        <div>
          <span className="mb-1 flex items-center gap-1 text-[10px] font-semibold tracking-wider text-[#E0E1DD]/80 uppercase">
            <Timer className="h-3 w-3 text-[#E9C46A]" />
            Ağır Çekim
          </span>
          <div className="grid grid-cols-3 gap-1">
            {SLOW_MOTION_OPTIONS.map((opt) => {
              const active = slowMotion === opt.value;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => onChangeSlowMotion(opt.value)}
                  className={`cursor-pointer rounded-lg border py-1 font-mono text-[10px] font-bold transition-all ${
                    active
                      ? "border-[#E9C46A] bg-[#E9C46A]/20 text-[#E9C46A]"
                      : "border-[#415A77]/70 bg-[#1B263B]/50 text-[#E0E1DD]/70"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="mb-1 flex items-center gap-1 text-[10px] font-semibold tracking-wider text-[#E0E1DD]/80 uppercase">
            <Eye className="h-3 w-3 text-[#E76F51]" />
            Gövde Modu
          </span>
          <div className="grid grid-cols-3 gap-1">
            {VIEW_MODE_OPTIONS.map((mode) => {
              const active = viewMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => onChangeViewMode(mode.id)}
                  title={mode.label}
                  className={`flex cursor-pointer items-center justify-center rounded-lg border py-1 text-[10px] font-semibold transition-all ${
                    active
                      ? "border-[#E76F51] bg-[#E76F51]/25 text-[#E0E1DD]"
                      : "border-[#415A77]/70 bg-[#1B263B]/50 text-[#E0E1DD]/70"
                  }`}
                >
                  {mode.short}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 7. EXPLODED VIEW & THERMAL HEAT-MAP TOGGLES */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={onToggleExplodedView}
          className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 py-1.5 text-[10.5px] font-semibold transition-all ${
            explodedView
              ? "border-[#E9C46A] bg-[#E9C46A]/22 text-[#E9C46A] shadow-[0_0_12px_rgba(233,196,106,0.22)]"
              : "border-[#415A77]/75 bg-[#1B263B]/55 text-[#E0E1DD]/80 hover:border-[#E9C46A]/55"
          }`}
        >
          <Expand className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Patlatılmış</span>
        </button>

        <button
          type="button"
          onClick={onToggleThermalView}
          className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2 py-1.5 text-[10.5px] font-semibold transition-all ${
            thermalView
              ? "border-[#E76F51] bg-gradient-to-r from-[#38BDF8]/25 via-[#E9C46A]/25 to-[#E76F51]/35 text-[#E0E1DD] shadow-[0_0_14px_rgba(231,111,81,0.32)]"
              : "border-[#415A77]/75 bg-[#1B263B]/55 text-[#E0E1DD]/80 hover:border-[#E76F51]/55"
          }`}
        >
          <Thermometer
            className={`h-3.5 w-3.5 shrink-0 ${
              thermalView ? "text-[#E76F51]" : "text-[#E0E1DD]/70"
            }`}
          />
          <span className="truncate">Termal Görünüm</span>
        </button>
      </div>
    </div>
  );

  const renderCycleCard = () => (
    <div className="rounded-2xl border border-[#415A77] bg-[#24344D]/82 shadow-2xl backdrop-blur-md">
      <button
        type="button"
        onClick={() => setCycleExpanded((v) => !v)}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2 text-left transition-colors hover:bg-[#1B263B]/40"
      >
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-[#E9C46A]" />
          <div>
            <span className="block text-[11px] font-bold tracking-wider text-[#E0E1DD] uppercase">
              Ateşleme Sırası & 4-Zaman Şeması
            </span>
            <span className="font-mono text-[10px] text-[#E0E1DD]/70">
              Sıra: <strong className="text-[#E9C46A]">{config.firingOrder.join("-")}</strong> •{" "}
              Krank: {Math.round(telemetry?.crankAngleDeg720 ?? 0)}° / 720°
            </span>
          </div>
        </div>
        <span className="rounded-lg border border-[#415A77]/80 bg-[#1B263B]/70 p-1 text-[#E0E1DD]/80">
          {cycleExpanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </span>
      </button>

      {cycleExpanded && (
        <div className="space-y-2 border-t border-[#415A77]/60 px-3.5 pt-2 pb-3">
          <div className="grid grid-cols-4 gap-1">
            {STROKE_LEGEND_ORDER.map((phaseKey) => {
              const info = STROKE_PHASE_LABELS[phaseKey];
              const activeCount =
                telemetry?.cylinders.filter((c) => c.strokePhase === phaseKey).length ?? 0;
              return (
                <div
                  key={phaseKey}
                  className="flex items-center justify-between rounded-lg border border-[#415A77]/60 bg-[#1B263B]/65 px-1.5 py-0.5"
                >
                  <div className="flex items-center gap-1">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: info.color }}
                    />
                    <span className="text-[9px] font-semibold text-[#E0E1DD]/90">
                      {info.tr.split(" ")[0]}
                    </span>
                  </div>
                  <span
                    className="font-mono text-[9.5px] font-bold"
                    style={{ color: info.color }}
                  >
                    {activeCount}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#415A77]/65 bg-[#1B263B]/55 px-2 py-1.5">
            {config.firingOrder.map((cylNum, idx) => {
              const st = telemetry?.cylinders.find((c) => c.cylinderNumber === cylNum);
              const phase = st?.strokePhase ?? "intake";
              const info = STROKE_PHASE_LABELS[phase];
              const isFiringBurst = (st?.ignitionIntensity ?? 0) > 0.25;
              return (
                <React.Fragment key={`fo-chain-${cylNum}`}>
                  <div
                    className={`flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10.5px] font-bold ${
                      isFiringBurst ? "scale-105" : ""
                    }`}
                    style={{
                      borderColor: info.color,
                      backgroundColor: isFiringBurst ? info.color : info.bgBadge,
                      color: isFiringBurst ? "#1B263B" : "#E0E1DD",
                    }}
                  >
                    <span>{cylNum}</span>
                    <span
                      className="text-[8px] font-semibold"
                      style={{ color: isFiringBurst ? "#1B263B" : info.color }}
                    >
                      {info.tr.split(" ")[0]}
                    </span>
                  </div>
                  {idx < config.firingOrder.length - 1 && (
                    <span className="text-[9px] text-[#E0E1DD]/35">→</span>
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {isVEngine ? (
            <div className="space-y-1">
              <div
                className={`grid gap-1 ${
                  config.cylinderCount === 8 ? "grid-cols-4" : "grid-cols-3"
                }`}
              >
                {config.cylinders
                  .filter((c) => c.bank === "left")
                  .sort((a, b) => a.cylinderNumber - b.cylinderNumber)
                  .map((cyl) => (
                    <CylinderLiveCell
                      key={`schem-cyl-${cyl.cylinderNumber}`}
                      cyl={cyl}
                      st={telemetry?.cylinders.find(
                        (s) => s.cylinderNumber === cyl.cylinderNumber
                      )}
                      fuelType={fuelType}
                      compact
                    />
                  ))}
              </div>
              <div
                className={`grid gap-1 ${
                  config.cylinderCount === 8 ? "grid-cols-4" : "grid-cols-3"
                }`}
              >
                {config.cylinders
                  .filter((c) => c.bank === "right")
                  .sort((a, b) => a.cylinderNumber - b.cylinderNumber)
                  .map((cyl) => (
                    <CylinderLiveCell
                      key={`schem-cyl-${cyl.cylinderNumber}`}
                      cyl={cyl}
                      st={telemetry?.cylinders.find(
                        (s) => s.cylinderNumber === cyl.cylinderNumber
                      )}
                      fuelType={fuelType}
                      compact
                    />
                  ))}
              </div>
            </div>
          ) : (
            <div
              className={`grid gap-1 ${
                config.cylinderCount === 3
                  ? "grid-cols-3"
                  : config.cylinderCount === 4
                    ? "grid-cols-2 sm:grid-cols-4"
                    : "grid-cols-3"
              }`}
            >
              {config.cylinders
                .slice()
                .sort((a, b) => a.cylinderNumber - b.cylinderNumber)
                .map((cyl) => (
                  <CylinderLiveCell
                    key={`schem-cyl-${cyl.cylinderNumber}`}
                    cyl={cyl}
                    st={telemetry?.cylinders.find(
                      (s) => s.cylinderNumber === cyl.cylinderNumber
                    )}
                    fuelType={fuelType}
                    compact={config.cylinderCount >= 6}
                  />
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-2 sm:p-4">
      {/* MOBILE COMPACT TOP BAR (< lg) */}
      <div className="flex items-center justify-between gap-2 lg:hidden">
        <div className="pointer-events-auto flex min-w-0 items-center gap-2 rounded-xl border border-[#415A77] bg-[#24344D]/85 px-2.5 py-1.5 shadow-xl backdrop-blur-md">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[#E9C46A]/40 bg-[#1B263B]/90 text-[#E9C46A]">
            <Cog
              className="h-3.5 w-3.5"
              style={{ animation: rpm > 0 ? "spin 4s linear infinite" : "none" }}
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#E0E1DD]">
              <span>{config.shortLabel}</span>
              <span className="text-[#415A77]">•</span>
              <span className="font-mono text-[#E9C46A]">{rpm} RPM</span>
              <span className="text-[#415A77]">•</span>
              <span className="font-mono text-[#38BDF8]">
                {gear === "N" ? "N" : `${gear}.V`}
              </span>
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? "Motor Sesini Kapat" : "Motor Sesini Aç"}
            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border shadow-xl backdrop-blur-md transition-all ${
              soundEnabled
                ? "border-[#E9C46A] bg-[#E9C46A]/22 text-[#E9C46A]"
                : "border-[#415A77] bg-[#24344D]/85 text-[#E0E1DD]/75"
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-[#E9C46A]" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={onToggleThermalView}
            title="Kızılötesi Termal Görünüm"
            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border shadow-xl backdrop-blur-md transition-all ${
              thermalView
                ? "border-[#E76F51] bg-[#E76F51]/28 text-[#E0E1DD]"
                : "border-[#415A77] bg-[#24344D]/85 text-[#E0E1DD]/75"
            }`}
          >
            <Thermometer className="h-4 w-4 text-[#E76F51]" />
          </button>
        </div>
      </div>

      {/* DESKTOP TOP BAR (>= lg, untouched) */}
      <div className="hidden flex-wrap items-start justify-between gap-2 lg:flex">
        <div className="flex flex-wrap items-center gap-2">
          <div className="pointer-events-auto rounded-2xl border border-[#415A77] bg-[#24344D]/82 px-3.5 py-2 shadow-2xl backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#E9C46A]/40 bg-[#1B263B]/90 text-[#E9C46A]">
                <Cog
                  className="h-4 w-4"
                  style={{
                    animation: rpm > 0 ? "spin 4s linear infinite" : "none",
                  }}
                />
              </div>
              <div>
                <div className="flex items-center gap-1.5">
                  <h1 className="text-xs font-bold tracking-wide text-[#E0E1DD] sm:text-sm">
                    3D İÇTEN YANMALI MOTOR SİMÜLATÖRÜ
                  </h1>
                  <span className="rounded-md border border-[#E9C46A]/50 bg-[#E9C46A]/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-[#E9C46A]">
                    PRO
                  </span>
                </div>
                <p className="text-[10.5px] text-[#E0E1DD]/75">
                  {config.shortLabel} •{" "}
                  <span className="text-[#E9C46A]">
                    {aspiration === "turbo" ? "Turbo Intercooler" : "Atmosferik"}
                  </span>{" "}
                  •{" "}
                  <span className="text-[#38BDF8]">
                    {gear === "N" ? "Boş (N)" : `${gear}. Vites • ${speedKmh} km/s`}
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* Web Audio API Sound Toggle (Muted by default) */}
          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? "Motor Sesini Kapat" : "Gerçek Zamanlı Motor Sesini Aç"}
            className={`pointer-events-auto flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3 py-2.5 text-xs font-bold shadow-2xl backdrop-blur-md transition-all ${
              soundEnabled
                ? "border-[#E9C46A] bg-[#E9C46A]/22 text-[#E9C46A] shadow-[0_0_16px_rgba(233,196,106,0.28)]"
                : "border-[#415A77] bg-[#24344D]/82 text-[#E0E1DD]/80 hover:border-[#E9C46A]/60 hover:text-[#E0E1DD]"
            }`}
          >
            {soundEnabled ? (
              <Volume2 className="h-4 w-4 text-[#E9C46A]" />
            ) : (
              <VolumeX className="h-4 w-4 text-[#E0E1DD]/60" />
            )}
            <span>{soundEnabled ? "Motor Sesi Açık" : "Motor Sesi"}</span>
          </button>
        </div>

        {/* Desktop Engine Layout Switcher */}
        <div className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-[#415A77] bg-[#24344D]/82 p-1.5 shadow-2xl backdrop-blur-md">
          {ENGINE_LAYOUT_ORDER.map((id) => {
            const item = ENGINE_CONFIGS[id];
            const active = id === layoutId;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectLayout(id)}
                className={`cursor-pointer rounded-xl px-2.5 py-1.5 text-xs font-semibold transition-all duration-150 ${
                  active
                    ? "border border-[#E9C46A] bg-[#E9C46A] text-[#1B263B] shadow-[0_0_15px_rgba(233,196,106,0.35)]"
                    : "border border-transparent bg-[#1B263B]/50 text-[#E0E1DD]/85 hover:border-[#415A77] hover:bg-[#1B263B]/90"
                }`}
              >
                <span className="block">{item.shortLabel}</span>
                <span
                  className={`block text-[9.5px] font-normal ${
                    active ? "text-[#1B263B]/80" : "text-[#E0E1DD]/55"
                  }`}
                >
                  {item.cylinderCount} Silindir
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* INFRARED THERMAL COLOR SCALE LEGEND (Shown gracefully when Termal Görünüm is active!) */}
      {thermalView && (
        <div className="pointer-events-auto mx-auto mt-1.5 w-full max-w-xs rounded-2xl border border-[#E76F51]/60 bg-[#1B263B]/88 px-3.5 py-2 shadow-2xl backdrop-blur-md sm:max-w-sm">
          <div className="mb-1 flex items-center justify-between text-[10px]">
            <span className="flex items-center gap-1 font-bold tracking-wider text-[#E0E1DD] uppercase">
              <Thermometer className="h-3.5 w-3.5 text-[#E76F51]" />
              Kızılötesi Termal Skala
            </span>
            <span className="font-mono font-bold text-[#E9C46A]">
              Zirve: ~{peakSurfaceTempC}°C
            </span>
          </div>
          <div
            className="relative h-2.5 w-full rounded-full border border-[#415A77]/80"
            style={{
              background:
                "linear-gradient(90deg, #1c2994 0%, #0ab2e0 18%, #14c77a 36%, #e0d11f 54%, #fa730f 74%, #f02414 90%, #fff0e3 100%)",
            }}
          >
            {/* Live Peak Temperature Marker Needle */}
            <div
              className="absolute -top-0.5 -bottom-0.5 w-1.5 -translate-x-1/2 rounded-full border border-[#1B263B] bg-white shadow-[0_0_6px_#ffffff]"
              style={{ left: `${thermalMarkerPct}%` }}
            />
          </div>
          <div className="mt-1 flex justify-between font-mono text-[9px] text-[#E0E1DD]/70">
            <span>80°C (Emme/FMIC)</span>
            <span>380°C (Blok)</span>
            <span>950°C (Egzoz/Türbin)</span>
          </div>
        </div>
      )}

      {/* MOBILE BOTTOM SHEET BACKDROP & DRAWER (< lg) */}
      {mobileDrawer !== "none" && (
        <>
          <div
            onClick={() => setMobileDrawer("none")}
            className="pointer-events-auto fixed inset-0 z-20 bg-black/45 backdrop-blur-[1px] lg:hidden"
          />
          <div className="pointer-events-auto fixed inset-x-2 bottom-16 z-30 max-h-[64dvh] overflow-y-auto rounded-2xl border border-[#415A77] bg-[#24344D]/96 shadow-2xl backdrop-blur-md lg:hidden">
            <div className="sticky top-0 z-20 flex flex-col border-b border-[#415A77]/70 bg-[#24344D]/98 px-3.5 pb-2 pt-2">
              <div className="mx-auto mb-1.5 h-1 w-10 rounded-full bg-[#415A77]" />
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold tracking-wider text-[#E9C46A] uppercase">
                  {mobileDrawer === "controls"
                    ? "Motor & Sürüş Kontrolleri"
                    : mobileDrawer === "telemetry"
                      ? "Canlı Dyno & 4-Zaman"
                      : "Kamera Açıları & Parça İnceleme"}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileDrawer("none")}
                  className="cursor-pointer rounded-lg border border-[#415A77] bg-[#1B263B]/80 p-1 text-[#E0E1DD]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {mobileDrawer === "controls" ? (
              renderControlsBody()
            ) : mobileDrawer === "telemetry" ? (
              <div className="space-y-2.5 p-2.5">
                <DynoTelemetryCard
                  config={config}
                  fuelType={fuelType}
                  aspiration={aspiration}
                  fuelSystem={fuelSystem}
                  rpm={rpm}
                  gear={gear}
                  speedKmh={speedKmh}
                  turbo={turbo}
                  isExpanded={dynoExpanded}
                  onToggleExpand={() => setDynoExpanded((v) => !v)}
                />
                {renderCycleCard()}
              </div>
            ) : (
              <div className="space-y-3 p-3.5">
                <div>
                  <span className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-semibold tracking-wider text-[#E0E1DD]/85 uppercase">
                    <Camera className="h-3.5 w-3.5 text-[#E9C46A]" />
                    Kamera Açıları
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {cameraButtons.map((cam) => (
                      <button
                        key={`mob-cam-${cam.id}`}
                        type="button"
                        onClick={() => {
                          onSelectCameraPreset(cam.id);
                          setMobileDrawer("none");
                        }}
                        className={`cursor-pointer rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition-all ${
                          cameraPreset === cam.id
                            ? "border-[#E9C46A] bg-[#E9C46A] text-[#1B263B]"
                            : "border-[#415A77]/70 bg-[#1B263B]/60 text-[#E0E1DD]/85"
                        }`}
                      >
                        {cam.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-semibold tracking-wider text-[#E0E1DD]/85 uppercase">
                    <Info className="h-3.5 w-3.5 text-[#E9C46A]" />
                    Parça İnceleme
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {quickPartButtons.map((btn) => (
                      <button
                        key={`mob-part-${btn.id}`}
                        type="button"
                        onClick={() => {
                          onQuickSelectPart(btn.id);
                          setMobileDrawer("none");
                        }}
                        className={`cursor-pointer rounded-xl border px-2 py-2 text-center text-[11px] font-semibold transition-all ${
                          activePartId === btn.id
                            ? "border-[#E9C46A] bg-[#E9C46A]/25 text-[#E9C46A]"
                            : "border-[#415A77]/70 bg-[#1B263B]/60 text-[#E0E1DD]/85"
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* DESKTOP SIDE PANELS (>= lg, untouched) */}
      <div className="my-auto hidden justify-between gap-3 py-2 lg:flex lg:items-end">
        {/* Left Collapsible Control Panel */}
        <div className="pointer-events-auto w-full max-w-[340px] overflow-hidden rounded-2xl border border-[#415A77] bg-[#24344D]/82 shadow-2xl backdrop-blur-md">
          <button
            type="button"
            onClick={() => setControlsDesktopOpen((v) => !v)}
            className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2 text-left transition-colors hover:bg-[#1B263B]/40"
          >
            <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[#E0E1DD] uppercase">
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#E9C46A]" />
              <span>Motor & Sürüş Kontrolleri</span>
            </span>
            <span className="flex items-center gap-1.5">
              {!controlsDesktopOpen && (
                <span className="font-mono text-[10px] text-[#E9C46A]">
                  {rpm} RPM • {speedKmh} km/s
                </span>
              )}
              <span className="rounded-lg border border-[#415A77]/80 bg-[#1B263B]/70 p-1 text-[#E0E1DD]/80">
                {controlsDesktopOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </span>
            </span>
          </button>

          {controlsDesktopOpen && (
            <div className="max-h-[72vh] overflow-y-auto border-t border-[#415A77]/60">
              {renderControlsBody()}
            </div>
          )}
        </div>

        {/* Right Collapsible Engineering Stack */}
        <div className="pointer-events-auto w-full max-w-[430px] space-y-2">
          <DynoTelemetryCard
            config={config}
            fuelType={fuelType}
            aspiration={aspiration}
            fuelSystem={fuelSystem}
            rpm={rpm}
            gear={gear}
            speedKmh={speedKmh}
            turbo={turbo}
            isExpanded={dynoExpanded}
            onToggleExpand={() => setDynoExpanded((v) => !v)}
          />
          {renderCycleCard()}
        </div>
      </div>

      {/* MOBILE BOTTOM STACK: Active Part Card (only when selected) + Slim Action Dock (< lg) */}
      <div className="flex flex-col gap-2 lg:hidden">
        {activePartInfo && mobileDrawer === "none" && (
          <div className="pointer-events-auto w-full rounded-xl border border-[#E9C46A]/65 bg-[#24344D]/92 px-3 py-2 shadow-2xl backdrop-blur-md">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#E9C46A]">
                    <Info className="h-3.5 w-3.5" />
                    {activePartInfo.title}
                  </span>
                  <span className="rounded border border-[#415A77] bg-[#1B263B]/85 px-1.5 py-0.5 text-[9px] font-medium text-[#E0E1DD]/75">
                    {activePartInfo.category}
                  </span>
                </div>
                <p className="text-[11px] leading-snug text-[#E0E1DD]/90">
                  {activePartInfo.description}
                </p>
              </div>
              <button
                type="button"
                onClick={onClearPinnedPart}
                title="Kapat"
                className="shrink-0 cursor-pointer rounded-lg border border-[#415A77] bg-[#1B263B]/70 p-1 text-[#E0E1DD]/70"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <div className="pointer-events-auto relative z-30 flex items-center gap-1.5 rounded-2xl border border-[#415A77] bg-[#24344D]/90 p-1.5 shadow-2xl backdrop-blur-md">
          <button
            type="button"
            onClick={onToggleStopResume}
            title={rpm > 0 ? "Motoru Durdur" : "Motoru Çalıştır"}
            className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border transition-all ${
              rpm > 0
                ? "border-[#E76F51]/70 bg-[#E76F51]/20 text-[#E76F51]"
                : "border-[#E9C46A]/70 bg-[#E9C46A]/20 text-[#E9C46A]"
            }`}
          >
            {rpm > 0 ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() =>
              setMobileDrawer((cur) => (cur === "controls" ? "none" : "controls"))
            }
            className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition-all ${
              mobileDrawer === "controls"
                ? "border-[#E9C46A] bg-[#E9C46A] text-[#1B263B]"
                : "border-[#415A77]/70 bg-[#1B263B]/65 text-[#E0E1DD]"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>Kontroller</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setMobileDrawer((cur) => (cur === "telemetry" ? "none" : "telemetry"))
            }
            className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition-all ${
              mobileDrawer === "telemetry"
                ? "border-[#E76F51] bg-[#E76F51] text-[#1B263B]"
                : "border-[#415A77]/70 bg-[#1B263B]/65 text-[#E0E1DD]"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>Dyno</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setMobileDrawer((cur) => (cur === "view" ? "none" : "view"))
            }
            className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition-all ${
              mobileDrawer === "view"
                ? "border-[#38BDF8] bg-[#38BDF8] text-[#1B263B]"
                : "border-[#415A77]/70 bg-[#1B263B]/65 text-[#E0E1DD]"
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            <span>Görünüm</span>
          </button>
        </div>
      </div>

      {/* DESKTOP BOTTOM BAR: Smooth-Lerp Camera Presets + Interactive Part Info Card (>= lg, untouched) */}
      <div className="hidden flex-wrap items-end justify-between gap-2 lg:flex">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-xl border border-[#415A77] bg-[#24344D]/85 px-2.5 py-1.5 text-xs shadow-xl backdrop-blur-md">
          <Camera className="mr-0.5 h-3.5 w-3.5 text-[#E9C46A]" />
          {cameraButtons.map((cam) => (
            <button
              key={cam.id}
              type="button"
              onClick={() => onSelectCameraPreset(cam.id)}
              className={`cursor-pointer rounded-lg px-2 py-1 text-[10.5px] font-semibold transition-all sm:px-2.5 ${
                cameraPreset === cam.id
                  ? "bg-[#E9C46A] text-[#1B263B] shadow-[0_0_10px_rgba(233,196,106,0.35)]"
                  : "text-[#E0E1DD]/80 hover:bg-[#1B263B]/75 hover:text-[#E0E1DD]"
              }`}
            >
              {cam.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => onSelectCameraPreset("overview")}
            title="Genel Görünüme Dön"
            className="ml-0.5 cursor-pointer rounded-lg border border-[#415A77] p-1 text-[#E0E1DD]/75 hover:border-[#E9C46A] hover:text-[#E9C46A]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="pointer-events-auto w-full max-w-lg rounded-2xl border border-[#E9C46A]/65 bg-[#24344D]/88 px-3.5 py-2 shadow-2xl backdrop-blur-md">
          {activePartInfo ? (
            <div className="flex items-start justify-between gap-2.5">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#E9C46A]">
                    <Info className="h-3.5 w-3.5" />
                    {activePartInfo.title}
                  </span>
                  <span className="rounded border border-[#415A77] bg-[#1B263B]/85 px-1.5 py-0.5 text-[9px] font-medium text-[#E0E1DD]/75">
                    {activePartInfo.category}
                  </span>
                  {isPartPinned && (
                    <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold text-[#E76F51]">
                      <Pin className="h-2.5 w-2.5" />
                      Sabitlendi
                    </span>
                  )}
                </div>
                <p className="text-[11px] leading-snug text-[#E0E1DD]/90">
                  {activePartInfo.description}
                </p>
              </div>
              {isPartPinned && (
                <button
                  type="button"
                  onClick={onClearPinnedPart}
                  title="Kapat"
                  className="shrink-0 cursor-pointer rounded-lg border border-[#415A77] bg-[#1B263B]/70 p-1 text-[#E0E1DD]/70 hover:border-[#E9C46A] hover:text-[#E9C46A]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="flex items-center gap-1 text-[10.5px] text-[#E0E1DD]/75">
                <Info className="h-3.5 w-3.5 text-[#E9C46A]" />
                <span>Parçaları incele:</span>
              </span>
              <div className="flex flex-wrap items-center gap-1">
                {quickPartButtons.map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    onClick={() => onQuickSelectPart(btn.id)}
                    className="cursor-pointer rounded-md border border-[#415A77] bg-[#1B263B]/70 px-2 py-0.5 text-[10px] font-medium text-[#E0E1DD]/85 transition-colors hover:border-[#E9C46A] hover:text-[#E9C46A]"
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
