"use client";

import React, { useMemo } from "react";
import {
  ChevronDown,
  ChevronUp,
  Flame,
  Fuel,
  Gauge,
  Thermometer,
  TrendingUp,
} from "lucide-react";
import {
  AspirationType,
  EngineConfiguration,
  FuelSystemType,
  FuelType,
  GearPosition,
  TurboTelemetryState,
} from "app/components/engine-3d/types/engine";
import {
  buildDynoCurve,
  computeLivePerformanceMetrics,
} from "app/components/engine-3d/engine/performance";

interface DynoTelemetryCardProps {
  config: EngineConfiguration;
  fuelType: FuelType;
  aspiration: AspirationType;
  fuelSystem: FuelSystemType;
  rpm: number;
  gear: GearPosition;
  speedKmh: number;
  turbo: TurboTelemetryState;
  isExpanded: boolean;
  onToggleExpand: () => void;
}

export const DynoTelemetryCard = React.memo(function DynoTelemetryCard({
  config,
  fuelType,
  aspiration,
  fuelSystem,
  rpm,
  gear,
  speedKmh,
  turbo,
  isExpanded,
  onToggleExpand,
}: DynoTelemetryCardProps) {
  // Memoize static Dyno curve points — only recalculates when engine hardware variant changes!
  const dyno = useMemo(
    () => buildDynoCurve(config, fuelType, aspiration, fuelSystem),
    [config, fuelType, aspiration, fuelSystem]
  );

  const live = useMemo(
    () =>
      computeLivePerformanceMetrics(
        config,
        fuelType,
        aspiration,
        fuelSystem,
        rpm,
        turbo.boostBar
      ),
    [config, fuelType, aspiration, fuelSystem, rpm, turbo.boostBar]
  );

  // SVG chart dimensions & coordinate projection
  const W = 360;
  const H = 128;
  const padL = 30;
  const padR = 12;
  const padT = 14;
  const padB = 20;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const yMax = Math.max(dyno.peakTorqueNm, dyno.peakPowerHp, 100) * 1.12;

  const { torquePath, powerPath, torqueArea, powerArea } = useMemo(() => {
    const toX = (r: number) =>
      padL + ((r - dyno.minRpm) / (dyno.maxRpm - dyno.minRpm)) * innerW;
    const toY = (val: number) => padT + innerH - (val / yMax) * innerH;

    const tPts = dyno.points.map((pt) => `${toX(pt.rpm).toFixed(1)},${toY(pt.torqueNm).toFixed(1)}`);
    const pPts = dyno.points.map((pt) => `${toX(pt.rpm).toFixed(1)},${toY(pt.powerHp).toFixed(1)}`);

    const tLine = `M ${tPts.join(" L ")}`;
    const pLine = `M ${pPts.join(" L ")}`;
    const baseY = (padT + innerH).toFixed(1);
    const firstX = toX(dyno.minRpm).toFixed(1);
    const lastX = toX(dyno.maxRpm).toFixed(1);

    return {
      torquePath: tLine,
      powerPath: pLine,
      torqueArea: `${tLine} L ${lastX},${baseY} L ${firstX},${baseY} Z`,
      powerArea: `${pLine} L ${lastX},${baseY} L ${firstX},${baseY} Z`,
    };
  }, [dyno, innerH, innerW, yMax]);

  const clampedRpm = Math.max(dyno.minRpm, Math.min(dyno.maxRpm, rpm));
  const curX = padL + ((clampedRpm - dyno.minRpm) / (dyno.maxRpm - dyno.minRpm)) * innerW;
  const curTorqueY = padT + innerH - (live.torqueNm / yMax) * innerH;
  const curPowerY = padT + innerH - (live.powerHp / yMax) * innerH;

  return (
    <div className="rounded-2xl border border-[#415A77] bg-[#24344D]/82 shadow-2xl backdrop-blur-md">
      {/* Collapsible Header Bar (Shows Compact Live Summary When Collapsed!) */}
      <button
        type="button"
        onClick={onToggleExpand}
        className="flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-[#1B263B]/40"
      >
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-[#E9C46A]" />
          <div>
            <span className="block text-[11px] font-bold tracking-wider text-[#E0E1DD] uppercase">
              Canlı Telemetri & Dyno
            </span>
            {!isExpanded && (
              <span className="font-mono text-[10px] text-[#E0E1DD]/70">
                <strong className="text-[#E76F51]">{live.powerHp} HP</strong> •{" "}
                <strong className="text-[#E9C46A]">{live.torqueNm} Nm</strong> •{" "}
                <strong className="text-[#38BDF8]">{speedKmh} km/s</strong> ({gear === "N" ? "N" : `${gear}.V`})
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <span className="hidden rounded border border-[#415A77] bg-[#1B263B]/75 px-1.5 py-0.5 font-mono text-[9.5px] text-[#E9C46A] sm:inline">
            Max {dyno.peakPowerHp} HP / {dyno.peakTorqueNm} Nm
          </span>
          <span className="rounded-lg border border-[#415A77]/80 bg-[#1B263B]/70 p-1 text-[#E0E1DD]/80">
            {isExpanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </span>
        </div>
      </button>

      {/* Expandable Body */}
      {isExpanded && (
        <div className="space-y-2.5 border-t border-[#415A77]/60 px-3.5 pt-2.5 pb-3">
          {/* Top Metric Tiles (2x2 spacious grid so values and units never crowd or overflow) */}
          <div className="grid grid-cols-2 gap-1.5">
            <div className="min-w-0 rounded-xl border border-[#E76F51]/45 bg-[#1B263B]/70 px-2.5 py-1.5">
              <span className="flex items-center gap-1 truncate text-[10px] text-[#E0E1DD]/65">
                <Flame className="h-3 w-3 shrink-0 text-[#E76F51]" />
                <span>Güç (HP)</span>
              </span>
              <div className="mt-0.5 flex items-baseline gap-1">
                <span className="font-mono text-base font-bold text-[#E76F51]">
                  {live.powerHp}
                </span>
                <span className="text-[10px] text-[#E0E1DD]/55">HP</span>
              </div>
            </div>

            <div className="min-w-0 rounded-xl border border-[#E9C46A]/45 bg-[#1B263B]/70 px-2.5 py-1.5">
              <span className="flex items-center gap-1 truncate text-[10px] text-[#E0E1DD]/65">
                <Gauge className="h-3 w-3 shrink-0 text-[#E9C46A]" />
                <span>Tork (Nm)</span>
              </span>
              <div className="mt-0.5 flex items-baseline gap-1">
                <span className="font-mono text-base font-bold text-[#E9C46A]">
                  {live.torqueNm}
                </span>
                <span className="text-[10px] text-[#E0E1DD]/55">Nm</span>
              </div>
            </div>

            <div className="min-w-0 rounded-xl border border-[#415A77]/75 bg-[#1B263B]/70 px-2.5 py-1.5">
              <span className="flex items-center gap-1 truncate text-[10px] text-[#E0E1DD]/65">
                <Thermometer className="h-3 w-3 shrink-0 text-[#FB923C]" />
                <span>Silindir Isısı</span>
              </span>
              <div className="mt-0.5 flex items-baseline gap-1">
                <span
                  className={`font-mono text-base font-bold ${
                    live.cylinderTempC > 780 ? "text-[#E76F51]" : "text-[#E0E1DD]"
                  }`}
                >
                  {live.cylinderTempC}
                </span>
                <span className="text-[10px] text-[#E0E1DD]/55">°C</span>
              </div>
            </div>

            <div className="min-w-0 rounded-xl border border-[#415A77]/75 bg-[#1B263B]/70 px-2.5 py-1.5">
              <span className="flex items-center gap-1 truncate text-[10px] text-[#E0E1DD]/65">
                <Fuel className="h-3 w-3 shrink-0 text-[#38BDF8]" />
                <span>Tüketim / Verim</span>
              </span>
              <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-1.5">
                <span className="whitespace-nowrap font-mono text-sm font-bold text-[#38BDF8]">
                  %{live.thermalEfficiencyPct}
                </span>
                <span className="whitespace-nowrap font-mono text-[10.5px] text-[#E0E1DD]/80">
                  {live.fuelFlowLph} L/sa
                </span>
              </div>
            </div>
          </div>

          {/* Speed, Gear, Efficiency & Optional Turbo Boost Strip */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-lg border border-[#415A77]/60 bg-[#1B263B]/55 px-2.5 py-1.5 text-[10px]">
            <span className="font-mono text-[#E0E1DD]/85">
              Hız:{" "}
              <strong className="text-[#38BDF8]">{speedKmh} km/s</strong>{" "}
              <span className="text-[#E0E1DD]/60">
                ({gear === "N" ? "Boş - N" : `${gear}. Vites`})
              </span>{" "}
              • ~{live.estimatedLPer100Km} L/100km
            </span>
            {aspiration === "turbo" ? (
              <span className="whitespace-nowrap font-mono font-bold text-[#E76F51]">
                Boost:{" "}
                {turbo.boostBar >= 0
                  ? `+${turbo.boostBar.toFixed(2)}`
                  : turbo.boostBar.toFixed(2)}{" "}
                Bar
              </span>
            ) : (
              <span className="text-[#E9C46A]">{live.efficiencyProfileLabel}</span>
            )}
          </div>

          {/* SVG DYNO GRAPH (Torque Nm & Horsepower HP with Live Sliding RPM Cursor!) */}
          <div className="rounded-xl border border-[#415A77]/75 bg-[#162033]/90 p-2">
            <div className="mb-1 flex items-center justify-between text-[9.5px]">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1 font-semibold text-[#E9C46A]">
                  <span className="h-2 w-2 rounded-full bg-[#E9C46A]" />
                  Tork ({dyno.peakTorqueNm} Nm @ {dyno.peakTorqueRpm})
                </span>
                <span className="flex items-center gap-1 font-semibold text-[#E76F51]">
                  <span className="h-2 w-2 rounded-full bg-[#E76F51]" />
                  Güç ({dyno.peakPowerHp} HP @ {dyno.peakPowerRpm})
                </span>
              </div>
              <span className="font-mono text-[#E0E1DD]/65">{rpm} RPM</span>
            </div>

            <svg
              viewBox={`0 0 ${W} ${H}`}
              className="h-28 w-full overflow-visible"
              role="img"
              aria-label="Motor Dyno Tork ve Beygir Gücü Eğrisi"
            >
              <defs>
                <linearGradient id="torqueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E9C46A" stopOpacity="0.24" />
                  <stop offset="100%" stopColor="#E9C46A" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id="powerFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#E76F51" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#E76F51" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Horizontal Grid Lines & Y-Axis Scale Labels */}
              {[0.25, 0.5, 0.75, 1].map((frac) => {
                const y = padT + innerH * (1 - frac);
                const val = Math.round(yMax * frac);
                return (
                  <g key={`gy-${frac}`}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={W - padR}
                      y2={y}
                      stroke="#415A77"
                      strokeOpacity={0.35}
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padL - 4}
                      y={y + 3}
                      textAnchor="end"
                      fill="#94A3B8"
                      fontSize="8"
                      fontFamily="monospace"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* X-Axis RPM Labels */}
              {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                const rVal = Math.round(
                  (dyno.minRpm + (dyno.maxRpm - dyno.minRpm) * frac) / 100
                ) * 100;
                const x = padL + innerW * frac;
                return (
                  <g key={`gx-${frac}`}>
                    <line
                      x1={x}
                      y1={padT}
                      x2={x}
                      y2={padT + innerH}
                      stroke="#415A77"
                      strokeOpacity={0.22}
                    />
                    <text
                      x={x}
                      y={H - 4}
                      textAnchor="middle"
                      fill="#94A3B8"
                      fontSize="8"
                      fontFamily="monospace"
                    >
                      {(rVal / 1000).toFixed(1)}k
                    </text>
                  </g>
                );
              })}

              {/* Gradient Area Fills */}
              <path d={torqueArea} fill="url(#torqueFill)" />
              <path d={powerArea} fill="url(#powerFill)" />

              {/* Torque (Nm) & Horsepower (HP) Curves */}
              <path
                d={torquePath}
                fill="none"
                stroke="#E9C46A"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={powerPath}
                fill="none"
                stroke="#E76F51"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Live Sliding RPM Crosshair & Glowing Points */}
              {rpm > 0 && (
                <g>
                  <line
                    x1={curX}
                    y1={padT}
                    x2={curX}
                    y2={padT + innerH}
                    stroke="#E0E1DD"
                    strokeOpacity={0.6}
                    strokeWidth="1.2"
                    strokeDasharray="2 2"
                  />
                  {/* Live Torque Dot */}
                  <circle
                    cx={curX}
                    cy={curTorqueY}
                    r="4.2"
                    fill="#E9C46A"
                    stroke="#1B263B"
                    strokeWidth="1.5"
                  />
                  {/* Live Power Dot */}
                  <circle
                    cx={curX}
                    cy={curPowerY}
                    r="4.2"
                    fill="#E76F51"
                    stroke="#1B263B"
                    strokeWidth="1.5"
                  />
                </g>
              )}
            </svg>
          </div>
        </div>
      )}
    </div>
  );
});
