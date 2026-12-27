"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";

interface Scenario {
  id: string;
  label: string;
  subtitle: string;
  interestRate: number;
  inflationRate: number;
  tagColor: string;
}

interface BasketItem {
  id: string;
  name: string;
  unit: string;
  priceTRY: number;
  icon: React.ReactNode;
}

const SCENARIOS: Scenario[] = [
  {
    id: "yastik-alti",
    label: "Yastık Altı",
    subtitle: "%0 Faiz · %30 Enflasyon",
    interestRate: 0,
    inflationRate: 30,
    tagColor: "#C8553D",
  },
  {
    id: "kafa-kafaya",
    label: "Kafa Kafaya",
    subtitle: "%35 Faiz · %35 Enflasyon",
    interestRate: 35,
    inflationRate: 35,
    tagColor: "#C99A2E",
  },
  {
    id: "enflasyonu-yenen",
    label: "Enflasyonu Yenen",
    subtitle: "%45 Faiz · %30 Enflasyon",
    interestRate: 45,
    inflationRate: 30,
    tagColor: "#2D6A4F",
  },
  {
    id: "sakin-ekonomi",
    label: "Sakin Ekonomi",
    subtitle: "%8 Faiz · %3 Enflasyon",
    interestRate: 8,
    inflationRate: 3,
    tagColor: "#40916C",
  },
];

const BASKET_ITEMS: BasketItem[] = [
  {
    id: "kahve",
    name: "Nitelikli Kahve",
    unit: "fincan",
    priceTRY: 150,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
        <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
        <line x1="6" y1="2" x2="6" y2="4" />
        <line x1="10" y1="2" x2="10" y2="4" />
        <line x1="14" y1="2" x2="14" y2="4" />
      </svg>
    ),
  },
  {
    id: "sinema",
    name: "Sinema Bileti",
    unit: "bilet",
    priceTRY: 250,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
        <path d="M13 5v2" />
        <path d="M13 17v2" />
        <path d="M13 11v2" />
      </svg>
    ),
  },
  {
    id: "altin",
    name: "Gram Altın",
    unit: "gram",
    priceTRY: 3500,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 15h12l2 5H4l2-5Z" />
        <path d="M8.5 9h7l1.5 6H7l1.5-6Z" />
        <path d="M12 3v3" />
        <path d="M5 6l2 2" />
        <path d="M19 6l-2 2" />
      </svg>
    ),
  },
  {
    id: "market",
    name: "Aylık Market Sepeti",
    unit: "sepet",
    priceTRY: 12500,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="m5 11 4-7" />
        <path d="m19 11-4-7" />
        <path d="M2 11h20" />
        <path d="m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4" />
        <path d="m9 11 1 9" />
        <path d="m15 11-1 9" />
      </svg>
    ),
  },
];

const MAX_BUNDLES = 24;
const BUNDLE_STEP_Y = 8.5;
const BASE_Y = 258;
const STACK_CX = 100;

function formatTRY(value: number): string {
  if (!Number.isFinite(value)) return "0 ₺";
  return `${new Intl.NumberFormat("tr-TR", {
    maximumFractionDigits: 0,
  }).format(Math.round(value))} ₺`;
}

function formatCompactTRY(value: number): string {
  if (value >= 1_000_000_000) {
    return `${new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(
      value / 1_000_000_000
    )} Milyar ₺`;
  }
  if (value >= 10_000_000) {
    return `${new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(
      value / 1_000_000
    )} Milyon ₺`;
  }
  return formatTRY(value);
}

function formatCount(value: number, allowDecimal = false): string {
  if (allowDecimal && value < 100) {
    return new Intl.NumberFormat("tr-TR", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(value);
  }
  return new Intl.NumberFormat("tr-TR", {
    maximumFractionDigits: 0,
  }).format(Math.floor(value));
}

function formatMultiplier(value: number): string {
  return new Intl.NumberFormat("tr-TR", {
    minimumFractionDigits: value < 10 ? 1 : 0,
    maximumFractionDigits: value < 10 ? 1 : 0,
  }).format(value);
}

interface IsometricBundleProps {
  index: number;
  variant: "solid" | "ghost";
  isTopSolid?: boolean;
  ghostOpacity?: number;
}

/**
 * Tek bir izometrik / 2.5D banknot destesi SVG katmanı.
 * Harici 3D motoru olmadan 60 FPS saf SVG + CSS animasyonu ile çalışır.
 */
function IsometricBundle({
  index,
  variant,
  isTopSolid = false,
  ghostOpacity = 0.72,
}: IsometricBundleProps) {
  const y = BASE_Y - index * BUNDLE_STEP_Y;
  const h = 7.5;
  const cx = STACK_CX;

  // Üst yüzey paralelkenar köşeleri (izometrik 2.5D oran)
  const lx = cx - 64;
  const ly = y;
  const tx = cx - 10;
  const ty = y - 20;
  const rx = cx + 64;
  const ry = y - 4;
  const bx = cx + 10;
  const by = y + 16;

  const topPoints = `${lx},${ly} ${tx},${ty} ${rx},${ry} ${bx},${by}`;
  const leftEdgePoints = `${lx},${ly} ${bx},${by} ${bx},${by + h} ${lx},${ly + h}`;
  const rightEdgePoints = `${bx},${by} ${rx},${ry} ${rx},${ry + h} ${bx},${by + h}`;

  // Banknot destesi etrafındaki kâğıt kuşak (strap) koordinatları
  // Sol->Alt kenar (V2) boyunca 0.42..0.58 aralığı
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  const t1 = 0.41;
  const t2 = 0.59;

  const s1x = lerp(lx, bx, t1);
  const s1y = lerp(ly, by, t1);
  const s2x = lerp(lx, bx, t2);
  const s2y = lerp(ly, by, t2);
  const s3x = lerp(tx, rx, t2);
  const s3y = lerp(ty, ry, t2);
  const s4x = lerp(tx, rx, t1);
  const s4y = lerp(ty, ry, t1);

  const strapTopPoints = `${s1x},${s1y} ${s4x},${s4y} ${s3x},${s3y} ${s2x},${s2y}`;
  const strapSidePoints = `${s1x},${s1y} ${s2x},${s2y} ${s2x},${s2y + h} ${s1x},${s1y + h}`;

  // İç süsleme çerçevesi (üst yüzeye hafif içeriden oturan ince çizgi)
  const inset = 0.14;
  const ilx = cx + (lx - cx) * (1 - inset);
  const ily = y - 2 + (ly - (y - 2)) * (1 - inset);
  const itx = cx + (tx - cx) * (1 - inset);
  const ity = y - 2 + (ty - (y - 2)) * (1 - inset);
  const irx = cx + (rx - cx) * (1 - inset);
  const iry = y - 2 + (ry - (y - 2)) * (1 - inset);
  const ibx = cx + (bx - cx) * (1 - inset);
  const iby = y - 2 + (by - (y - 2)) * (1 - inset);
  const innerFramePoints = `${ilx},${ily} ${itx},${ity} ${irx},${iry} ${ibx},${iby}`;

  if (variant === "ghost") {
    return (
      <g
        className="animate-note-drop"
        style={{
          opacity: ghostOpacity,
          transition: "opacity 320ms ease",
        }}
      >
        <polygon
          points={leftEdgePoints}
          fill="#E07A5F"
          fillOpacity="0.13"
          stroke="#C8553D"
          strokeWidth="0.9"
          strokeDasharray="3.5 2.5"
        />
        <polygon
          points={rightEdgePoints}
          fill="#C8553D"
          fillOpacity="0.18"
          stroke="#C8553D"
          strokeWidth="0.9"
          strokeDasharray="3.5 2.5"
        />
        <polygon
          points={topPoints}
          fill="#E07A5F"
          fillOpacity="0.14"
          stroke="#C8553D"
          strokeWidth="1"
          strokeDasharray="4 3"
        />
        <polygon
          points={strapTopPoints}
          fill="#C8553D"
          fillOpacity="0.14"
        />
      </g>
    );
  }

  // Katmanlar arasında doğal kağıt para ton farkı
  const isAlt = index % 2 === 1;
  const topFill = isTopSolid ? "#52B788" : isAlt ? "#40916C" : "#469B74";
  const leftFill = isAlt ? "#2D6A4F" : "#285F47";
  const rightFill = isAlt ? "#1E4B37" : "#1B4332";

  return (
    <g className="animate-note-drop">
      {/* Sol-ön yan yüzey (banknot yaprak kenarları) */}
      <polygon
        points={leftEdgePoints}
        fill={leftFill}
        stroke="#1B4332"
        strokeWidth="0.6"
        strokeLinejoin="round"
      />
      {/* Yaprak katman dokusu */}
      <line
        x1={lx + 1}
        y1={ly + h * 0.5}
        x2={bx - 1}
        y2={by + h * 0.5}
        stroke="#95D5B2"
        strokeOpacity="0.28"
        strokeWidth="0.6"
      />

      {/* Sağ-ön yan yüzey (gölgeli derinlik) */}
      <polygon
        points={rightEdgePoints}
        fill={rightFill}
        stroke="#163829"
        strokeWidth="0.6"
        strokeLinejoin="round"
      />
      <line
        x1={bx + 1}
        y1={by + h * 0.5}
        x2={rx - 1}
        y2={ry + h * 0.5}
        stroke="#74C69D"
        strokeOpacity="0.2"
        strokeWidth="0.6"
      />

      {/* Üst yüzey */}
      <polygon
        points={topPoints}
        fill={topFill}
        stroke="#2D6A4F"
        strokeWidth="0.75"
        strokeLinejoin="round"
      />

      {/* İç banknot çerçevesi */}
      <polygon
        points={innerFramePoints}
        fill="none"
        stroke="#B7E4C7"
        strokeOpacity={isTopSolid ? "0.65" : "0.38"}
        strokeWidth="0.7"
      />

      {/* Kâğıt para kuşağı (sıcak krem + altın kenar) */}
      <polygon
        points={strapSidePoints}
        fill="#D9CCA6"
        stroke="#B0892A"
        strokeWidth="0.5"
      />
      <polygon
        points={strapTopPoints}
        fill="#F4EBD2"
        stroke="#C99A2E"
        strokeWidth="0.65"
      />

      {/* En üstteki sağlam banknotta ince ₺ amblemi */}
      {isTopSolid && (
        <text
          x={cx + 2}
          y={y - 1}
          textAnchor="middle"
          dominantBaseline="central"
          fill="#2D6A4F"
          fontSize="10"
          fontWeight="700"
          style={{
            fontFamily: "var(--font-serif), Georgia, serif",
            userSelect: "none",
          }}
        >
          ₺
        </text>
      )}
    </g>
  );
}

export default function CompoundVsInflationSim() {
  // Kullanıcı kontrolleri
  const [principal, setPrincipal] = useState<number>(100_000);
  const [years, setYears] = useState<number>(10);
  const [interestRate, setInterestRate] = useState<number>(30);
  const [inflationRate, setInflationRate] = useState<number>(40);

  // Zamanı oynat (Play / Pause) durumu
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playYear, setPlayYear] = useState<number>(10);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Aktif görüntülenen yıl (oynatılıyorsa playYear, değilse years)
  const activeYear = isPlaying ? playYear : years;

  // Oynatma döngüsü
  useEffect(() => {
    if (!isPlaying) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    const stepMs = years <= 10 ? 520 : years <= 20 ? 340 : 240;

    timerRef.current = setInterval(() => {
      setPlayYear((prev) => {
        if (prev >= years) {
          setIsPlaying(false);
          return years;
        }
        return prev + 1;
      });
    }, stepMs);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isPlaying, years]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      setPlayYear(1);
      setIsPlaying(true);
    }
  };

  const handleYearsChange = (newYears: number) => {
    if (isPlaying) setIsPlaying(false);
    setYears(newYears);
    setPlayYear(newYears);
  };

  const handleApplyScenario = (scenario: Scenario) => {
    setIsPlaying(false);
    setInterestRate(scenario.interestRate);
    setInflationRate(scenario.inflationRate);
    setPlayYear(years);
  };

  // Matematiksel hesaplamalar:
  // Nominal Değer: A = P * (1 + r)^t
  // Reel Değer (Alım Gücü): R = A / (1 + i)^t
  const calculations = useMemo(() => {
    const r = interestRate / 100;
    const i = inflationRate / 100;

    const nominal = principal * Math.pow(1 + r, activeYear);
    const real = nominal / Math.pow(1 + i, activeYear);
    const erodedAmount = Math.max(0, nominal - real);

    // Oynatma sırasında eksen ölçeğinin sabit kalması için hedef yıldaki maksimum değer
    const targetNominal = principal * Math.pow(1 + r, years);
    const targetReal = targetNominal / Math.pow(1 + i, years);
    const scaleMax = Math.max(targetNominal, targetReal, principal, 1);

    const nominalMultiplier = nominal / principal;
    const realChangePct = ((real - principal) / principal) * 100;
    const realShareOfNominalPct = nominal > 0 ? Math.min(100, (real / nominal) * 100) : 100;
    const erodedShareOfNominalPct = Math.max(0, 100 - realShareOfNominalPct);

    // Banknot destesi katman sayıları (ortak dikey ölçekte)
    const rawNominalBundles = (nominal / scaleMax) * MAX_BUNDLES;
    const rawRealBundles = (real / scaleMax) * MAX_BUNDLES;
    const rawPrincipalBundles = (principal / scaleMax) * MAX_BUNDLES;

    const nominalBundles = Math.max(1, Math.min(MAX_BUNDLES, Math.round(rawNominalBundles)));
    const realBundles =
      real <= 0
        ? 0
        : rawRealBundles < 0.75
        ? 1
        : Math.min(MAX_BUNDLES, Math.round(rawRealBundles));

    // Nominal > Reel ise hayalet banknotlar reel yığının üstünden nominal yüksekliğine kadar uzanır
    const ghostBundles =
      inflationRate > 0 && nominal > real
        ? Math.max(0, nominalBundles - realBundles)
        : 0;

    const isRealMicro = rawRealBundles > 0 && rawRealBundles < 0.75;
    const valuePerBundle = scaleMax / MAX_BUNDLES;

    return {
      nominal,
      real,
      erodedAmount,
      scaleMax,
      nominalMultiplier,
      realChangePct,
      realShareOfNominalPct,
      erodedShareOfNominalPct,
      nominalBundles,
      realBundles,
      ghostBundles,
      rawPrincipalBundles,
      isRealMicro,
      valuePerBundle,
    };
  }, [principal, interestRate, inflationRate, activeYear, years]);

  // Canlı hikâye / insan dili özet cümlesi
  const storySummary = useMemo(() => {
    const { nominalMultiplier, realChangePct, real } = calculations;
    const absRealPct = Math.abs(Math.round(realChangePct));
    const yrText = `${activeYear} yılda`;

    if (interestRate === 0 && inflationRate === 0) {
      return {
        tone: "neutral" as const,
        text: `Faiz ve enflasyon sıfır olduğunda paran ${activeYear} yıl boyunca hem sayısal olarak hem de gerçek alım gücü açısından başlangıçtaki ${formatTRY(principal)} değerini korur.`,
      };
    }

    if (interestRate === 0 && inflationRate > 0) {
      return {
        tone: "loss" as const,
        text: `Hesabındaki para ${activeYear} yıl boyunca ${formatTRY(principal)} olarak sabit kaldı, ama enflasyon yüzünden gerçek alım gücün %${absRealPct} eriyerek bugünkü ${formatTRY(real)} seviyesine düştü.`,
      };
    }

    if (Math.abs(realChangePct) < 0.8) {
      return {
        tone: "neutral" as const,
        text: `Hesabındaki para ${yrText} sayı olarak ${formatMultiplier(nominalMultiplier)} katına çıktı; ancak faiz enflasyonla başa baş gittiği için gerçek alım gücün neredeyse hiç değişmedi.`,
      };
    }

    if (realChangePct < 0) {
      return {
        tone: "loss" as const,
        text: `Hesabındaki para ${yrText} sayı olarak ${formatMultiplier(nominalMultiplier)} katına çıktı, ama enflasyon yüzünden gerçek alım gücün aslında %${absRealPct} eridi.`,
      };
    }

    return {
      tone: "gain" as const,
      text: `Hesabındaki para ${yrText} sayı olarak ${formatMultiplier(nominalMultiplier)} katına çıktı ve enflasyonu yenerek gerçek alım gücünü %${absRealPct} artırdı.`,
    };
  }, [calculations, activeYear, interestRate, inflationRate, principal]);

  // Başlangıç çizgisi Y koordinatı (SVG içinde)
  const principalLineY = useMemo(() => {
    const clamped = Math.max(0.5, Math.min(MAX_BUNDLES, calculations.rawPrincipalBundles));
    return BASE_Y - (clamped - 1) * BUNDLE_STEP_Y - 10;
  }, [calculations.rawPrincipalBundles]);

  const activeScenarioId = useMemo(() => {
    return (
      SCENARIOS.find(
        (s) => s.interestRate === interestRate && s.inflationRate === inflationRate
      )?.id ?? null
    );
  }, [interestRate, inflationRate]);

  return (
    <section
      aria-label="Bileşik Faiz ve Enflasyon İnteraktif Simülasyonu"
      className="mx-auto w-full max-w-6xl text-[#1C241E]"
    >
      {/* Component-scoped fallback styles so dropping this single file into any Next.js project works standalone */}
      <style>{`
        input[type="range"].sim-slider {
          -webkit-appearance: none;
          appearance: none;
          width: 100%;
          height: 6px;
          border-radius: 9999px;
          outline: none;
          cursor: pointer;
        }
        input[type="range"].sim-slider::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 20px;
          height: 20px;
          border-radius: 9999px;
          background: #FCFBF8;
          border: 2.5px solid currentColor;
          box-shadow: 0 2px 6px rgba(28, 36, 30, 0.16);
          transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
        input[type="range"].sim-slider::-webkit-slider-thumb:hover {
          transform: scale(1.12);
        }
        input[type="range"].sim-slider::-moz-range-thumb {
          width: 20px;
          height: 20px;
          border-radius: 9999px;
          background: #FCFBF8;
          border: 2.5px solid currentColor;
          box-shadow: 0 2px 6px rgba(28, 36, 30, 0.16);
          transition: transform 0.15s cubic-bezier(0.34, 1.56, 0.64, 1);
        }
      `}</style>

      {/* Editoryal Üst Başlık */}
      <header className="mb-4 border-b border-[#D8DDD6] pb-4 sm:mb-8 sm:pb-6">
        <div className="mb-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C99A2E] sm:mb-3 sm:gap-2.5 sm:text-xs">
          <span className="inline-block h-2 w-2 rounded-full bg-[#C99A2E]" />
          <span>İnteraktif Ekonomi Deneyi</span>
          <span className="hidden text-[#D8DDD6] sm:inline">•</span>
          <span className="hidden text-[#4A554D] sm:inline">Explorable Explanation</span>
        </div>

        <h1
          className="text-2xl font-semibold tracking-tight text-[#1C241E] sm:text-4xl lg:text-[2.65rem] lg:leading-[1.12]"
          style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
        >
          Bileşik Faiz <span className="italic font-normal text-[#C99A2E]">vs.</span> Enflasyon:{" "}
          <span className="block sm:inline">Paran Gerçekte Ne Kadar Eriyor?</span>
        </h1>

        <p className="mt-2 max-w-2xl text-xs leading-relaxed text-[#4A554D] sm:mt-3 sm:text-base">
          Banka hesabındaki rakamlar büyürken cüzdanındaki gerçek alım gücü aynı hızda büyümüyor.
          Aşağıdaki sürgüleri oynat veya zamanı başlat; kâğıt paraların yığılışını ve enflasyonun
          sessizce erittiği kısmı yan yana izle.
        </p>
      </header>

      {/* Hazır Senaryolar Şeridi */}
      <div className="mb-4 sm:mb-6">
        <div className="mb-2 flex items-center justify-between sm:mb-2.5">
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#4A554D]">
            Tek Tıkla Hazır Senaryolar
          </span>
          <span className="hidden text-xs text-[#6B776E] sm:inline">
            Gerçekçi senaryoları anında kıyasla
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:gap-2.5 lg:grid-cols-4">
          {SCENARIOS.map((scenario) => {
            const isActive = activeScenarioId === scenario.id;
            return (
              <button
                key={scenario.id}
                type="button"
                onClick={() => handleApplyScenario(scenario)}
                className={`group flex flex-col items-start rounded-xl border px-2.5 py-2 text-left transition-all duration-200 sm:px-3.5 sm:py-2.5 ${
                  isActive
                    ? "border-[#1C241E] bg-[#FCFBF8] shadow-sm ring-1 ring-[#1C241E]/10"
                    : "border-[#D8DDD6] bg-[#FCFBF8]/70 hover:border-[#2D6A4F]/50 hover:bg-[#FCFBF8]"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1.5 sm:gap-2">
                  <span className="text-xs font-semibold text-[#1C241E] sm:text-sm">
                    {scenario.label}
                  </span>
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: scenario.tagColor }}
                  />
                </div>
                <span className="mt-0.5 text-[11px] text-[#4A554D] sm:text-xs">
                  {scenario.subtitle}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Ana İki Sütunlu Grid: Sol Kontroller + Sağ Banknot Yığınları Sahnesi */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        {/* SOL PANEL: Minimalist Kontrol Paneli */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-[#D8DDD6] bg-[#FCFBF8] p-4 shadow-[0_6px_24px_rgba(28,36,30,0.04)] sm:gap-5 sm:p-6 lg:col-span-5">
          <div className="space-y-4 sm:space-y-6">
            <div className="flex items-center justify-between border-b border-[#E8ECE6] pb-3.5">
              <h2 className="text-sm font-semibold uppercase tracking-[0.1em] text-[#4A554D]">
                Parametreler
              </h2>
              <button
                type="button"
                onClick={handleTogglePlay}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-200 ${
                  isPlaying
                    ? "bg-[#C8553D] text-[#FCFBF8] shadow-sm hover:bg-[#B24731]"
                    : "bg-[#2D6A4F] text-[#FCFBF8] shadow-sm hover:bg-[#23553E]"
                }`}
              >
                {isPlaying ? (
                  <>
                    <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5">
                      <rect x="6" y="5" width="4" height="14" rx="1" />
                      <rect x="14" y="5" width="4" height="14" rx="1" />
                    </svg>
                    <span>Duraklat ({activeYear}/{years} Yıl)</span>
                  </>
                ) : (
                  <>
                    <svg viewBox="0 0 24 24" fill="currentColor" className="h-3.5 w-3.5">
                      <path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86a1 1 0 0 0-1.5.86Z" />
                    </svg>
                    <span>Zamanı Oynat</span>
                  </>
                )}
              </button>
            </div>

            {/* Slider 1: Başlangıç Parası */}
            <div>
              <div className="mb-2 flex items-baseline justify-between">
                <label htmlFor="principal-slider" className="text-sm font-medium text-[#1C241E]">
                  Başlangıç Parası
                </label>
                <span
                  className="text-base font-semibold tabular-nums text-[#1C241E]"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                >
                  {formatTRY(principal)}
                </span>
              </div>
              <input
                id="principal-slider"
                type="range"
                min={10_000}
                max={1_000_000}
                step={10_000}
                value={principal}
                onChange={(e) => setPrincipal(Number(e.target.value))}
                className="sim-slider text-[#1C241E]"
                style={{
                  background: `linear-gradient(to right, #1C241E ${
                    ((principal - 10_000) / (1_000_000 - 10_000)) * 100
                  }%, #E3E7E1 0%)`,
                }}
              />
              <div className="mt-1 flex justify-between text-[11px] text-[#6B776E]">
                <span>10.000 ₺</span>
                <span>1.000.000 ₺</span>
              </div>
            </div>

            {/* Slider 2: Süre (Yıl) */}
            <div>
              <div className="mb-2 flex items-baseline justify-between">
                <label htmlFor="years-slider" className="text-sm font-medium text-[#1C241E]">
                  Süre (Yıl)
                </label>
                <span
                  className="text-base font-semibold tabular-nums text-[#C99A2E]"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                >
                  {activeYear} Yıl
                </span>
              </div>
              <input
                id="years-slider"
                type="range"
                min={1}
                max={30}
                step={1}
                value={activeYear}
                onChange={(e) => handleYearsChange(Number(e.target.value))}
                className="sim-slider text-[#C99A2E]"
                style={{
                  background: `linear-gradient(to right, #C99A2E ${
                    ((activeYear - 1) / (30 - 1)) * 100
                  }%, #E3E7E1 0%)`,
                }}
              />
              <div className="mt-1 flex justify-between text-[11px] text-[#6B776E]">
                <span>1 Yıl</span>
                <span>15 Yıl</span>
                <span>30 Yıl</span>
              </div>
            </div>

            {/* Slider 3: Yıllık Bileşik Faiz */}
            <div>
              <div className="mb-2 flex items-baseline justify-between">
                <label htmlFor="interest-slider" className="text-sm font-medium text-[#1C241E]">
                  Yıllık Bileşik Faiz / Getiri
                </label>
                <span
                  className="rounded-md bg-[#2D6A4F]/10 px-2 py-0.5 text-sm font-semibold tabular-nums text-[#2D6A4F]"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                >
                  %{interestRate}
                </span>
              </div>
              <input
                id="interest-slider"
                type="range"
                min={0}
                max={60}
                step={1}
                value={interestRate}
                onChange={(e) => setInterestRate(Number(e.target.value))}
                className="sim-slider text-[#2D6A4F]"
                style={{
                  background: `linear-gradient(to right, #2D6A4F ${
                    (interestRate / 60) * 100
                  }%, #E3E7E1 0%)`,
                }}
              />
              <div className="mt-1 flex justify-between text-[11px] text-[#6B776E]">
                <span>%0</span>
                <span>%30</span>
                <span>%60</span>
              </div>
            </div>

            {/* Slider 4: Yıllık Enflasyon */}
            <div>
              <div className="mb-2 flex items-baseline justify-between">
                <label htmlFor="inflation-slider" className="text-sm font-medium text-[#1C241E]">
                  Yıllık Enflasyon Oranı
                </label>
                <span
                  className="rounded-md bg-[#C8553D]/10 px-2 py-0.5 text-sm font-semibold tabular-nums text-[#C8553D]"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                >
                  %{inflationRate}
                </span>
              </div>
              <input
                id="inflation-slider"
                type="range"
                min={0}
                max={60}
                step={1}
                value={inflationRate}
                onChange={(e) => setInflationRate(Number(e.target.value))}
                className="sim-slider text-[#C8553D]"
                style={{
                  background: `linear-gradient(to right, #C8553D ${
                    (inflationRate / 60) * 100
                  }%, #E3E7E1 0%)`,
                }}
              />
              <div className="mt-1 flex justify-between text-[11px] text-[#6B776E]">
                <span>%0</span>
                <span>%30</span>
                <span>%60</span>
              </div>
            </div>
          </div>

          {/* Canlı Hikâye / Özet Cümlesi */}
          <div
            className={`mt-2 rounded-xl border p-4 transition-colors duration-300 ${
              storySummary.tone === "loss"
                ? "border-[#E07A5F]/40 bg-[#C8553D]/[0.05]"
                : storySummary.tone === "gain"
                ? "border-[#52B788]/45 bg-[#2D6A4F]/[0.06]"
                : "border-[#C99A2E]/40 bg-[#C99A2E]/[0.07]"
            }`}
          >
            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#4A554D]">
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor:
                    storySummary.tone === "loss"
                      ? "#C8553D"
                      : storySummary.tone === "gain"
                      ? "#2D6A4F"
                      : "#C99A2E",
                }}
              />
              <span>Özet Hikâye</span>
            </div>
            <p
              className="text-[15px] leading-relaxed text-[#1C241E]"
              style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
            >
              {storySummary.text}
            </p>
          </div>
        </div>

        {/* SAĞ PANEL: İzometrik 2.5D Yeşil Kağıt Para Yığınları Sahnesi */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#D8DDD6] bg-[#FCFBF8] p-5 shadow-[0_6px_24px_rgba(28,36,30,0.04)] sm:p-6 lg:col-span-7">
          {/* Sahne Üst Bilgi Çubuğu */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E8ECE6] pb-3.5">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-[#EFF2EE] px-2.5 py-1 text-xs font-semibold text-[#1C241E]">
                {activeYear}. Yıl Sonu Görünümü
              </span>
              <span className="text-xs text-[#6B776E]">
                1 deste ≈ {formatCompactTRY(calculations.valuePerBundle)}
              </span>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-[#4A554D]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#40916C]" />
                Gerçek Banknot
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-[#C8553D] bg-[#E07A5F]/20" />
                Eriyen Kısım
              </span>
            </div>
          </div>

          {/* İki Yan Yana İzometrik Banknot Kulesi */}
          <div className="relative grid grid-cols-1 gap-6 py-2 sm:grid-cols-2 sm:gap-4">
            {/* SOL YIĞIN: Hesabındaki Para (Nominal) */}
            <div className="flex flex-col items-center rounded-xl border border-[#E8ECE6] bg-[#F5F3EE]/60 px-3 pt-4 pb-3">
              <div className="text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#4A554D]">
                  Hesabındaki Para (Nominal)
                </p>
                <p
                  className="mt-1 text-2xl font-bold tabular-nums text-[#2D6A4F] sm:text-[1.65rem]"
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                >
                  {formatCompactTRY(calculations.nominal)}
                </p>
                <p className="mt-0.5 text-xs text-[#5A675D]">
                  Başlangıca göre{" "}
                  <strong className="font-semibold text-[#2D6A4F]">
                    {formatMultiplier(calculations.nominalMultiplier)}×
                  </strong>{" "}
                  sayısal büyüme
                </p>
              </div>

              {/* İzometrik SVG Yığını */}
              <div className="relative mt-2 w-full max-w-[230px]">
                <svg
                  viewBox="0 0 200 296"
                  className="h-auto w-full overflow-visible"
                  role="img"
                  aria-label={`Nominal değer: ${formatTRY(calculations.nominal)}`}
                >
                  {/* Zemin platform gölgesi */}
                  <polygon
                    points={`${STACK_CX - 68},${BASE_Y + 9} ${STACK_CX - 10},${BASE_Y - 12} ${STACK_CX + 68},${BASE_Y + 5} ${STACK_CX + 10},${BASE_Y + 26}`}
                    fill="#1C241E"
                    fillOpacity="0.07"
                  />

                  {/* Başlangıç parası referans çizgisi */}
                  <line
                    x1="10"
                    y1={principalLineY}
                    x2="190"
                    y2={principalLineY}
                    stroke="#C99A2E"
                    strokeWidth="1.2"
                    strokeDasharray="4 3"
                    strokeOpacity="0.7"
                  />
                  <text
                    x="14"
                    y={principalLineY - 4}
                    fill="#A67C1E"
                    fontSize="8.5"
                    fontWeight="600"
                  >
                    Başlangıç ({formatCompactTRY(principal)})
                  </text>

                  {/* Yığılan Yeşil Banknot Desteleri */}
                  {Array.from({ length: calculations.nominalBundles }).map((_, idx) => (
                    <IsometricBundle
                      key={`nom-${idx}`}
                      index={idx}
                      variant="solid"
                      isTopSolid={idx === calculations.nominalBundles - 1}
                    />
                  ))}
                </svg>
              </div>
            </div>

            {/* SAĞ YIĞIN: Gerçek Alım Gücü (Reel) */}
            <div className="flex flex-col items-center rounded-xl border border-[#E8ECE6] bg-[#EFF2EE]/65 px-3 pt-4 pb-3">
              <div className="text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#4A554D]">
                  Gerçek Alım Gücü (Reel)
                </p>
                <p
                  className={`mt-1 text-2xl font-bold tabular-nums sm:text-[1.65rem] ${
                    calculations.realChangePct < -0.5
                      ? "text-[#C8553D]"
                      : "text-[#2D6A4F]"
                  }`}
                  style={{ fontFamily: "var(--font-mono), monospace" }}
                >
                  {formatCompactTRY(calculations.real)}
                </p>
                <p className="mt-0.5 text-xs text-[#5A675D]">
                  Bugünkü parayla{" "}
                  <strong
                    className={`font-semibold ${
                      calculations.realChangePct < -0.5
                        ? "text-[#C8553D]"
                        : calculations.realChangePct > 0.5
                        ? "text-[#2D6A4F]"
                        : "text-[#C99A2E]"
                    }`}
                  >
                    {calculations.realChangePct >= 0 ? "+" : ""}
                    %{Math.round(calculations.realChangePct)}
                  </strong>{" "}
                  reel fark
                </p>
              </div>

              {/* İzometrik SVG Yığını (Gerçek Yeşil + Üstünde Hayalet Eriyen Banknotlar) */}
              <div className="relative mt-2 w-full max-w-[230px]">
                <svg
                  viewBox="0 0 200 296"
                  className="h-auto w-full overflow-visible"
                  role="img"
                  aria-label={`Reel alım gücü: ${formatTRY(calculations.real)}, enflasyon kaybı: ${formatTRY(calculations.erodedAmount)}`}
                >
                  {/* Zemin platform gölgesi */}
                  <polygon
                    points={`${STACK_CX - 68},${BASE_Y + 9} ${STACK_CX - 10},${BASE_Y - 12} ${STACK_CX + 68},${BASE_Y + 5} ${STACK_CX + 10},${BASE_Y + 26}`}
                    fill="#1C241E"
                    fillOpacity="0.07"
                  />

                  {/* Başlangıç parası referans çizgisi */}
                  <line
                    x1="10"
                    y1={principalLineY}
                    x2="190"
                    y2={principalLineY}
                    stroke="#C99A2E"
                    strokeWidth="1.2"
                    strokeDasharray="4 3"
                    strokeOpacity="0.7"
                  />
                  <text
                    x="14"
                    y={principalLineY - 4}
                    fill="#A67C1E"
                    fontSize="8.5"
                    fontWeight="600"
                  >
                    Başlangıç
                  </text>

                  {/* Gerçekte kalan yeşil banknotlar */}
                  {Array.from({ length: calculations.realBundles }).map((_, idx) => (
                    <IsometricBundle
                      key={`real-${idx}`}
                      index={idx}
                      variant="solid"
                      isTopSolid={idx === calculations.realBundles - 1}
                    />
                  ))}

                  {/* Enflasyonun yediği yarı saydam kesik çizgili kırmızımsı hayalet banknotlar */}
                  {Array.from({ length: calculations.ghostBundles }).map((_, idx) => {
                    const stackIndex = calculations.realBundles + idx;
                    const progress =
                      calculations.ghostBundles > 1
                        ? idx / (calculations.ghostBundles - 1)
                        : 0;
                    const opacity = Math.max(0.32, 0.8 - progress * 0.42);
                    return (
                      <IsometricBundle
                        key={`ghost-${stackIndex}`}
                        index={stackIndex}
                        variant="ghost"
                        ghostOpacity={opacity}
                      />
                    );
                  })}

                  {/* Çok küçük kalan reel değer için ince uyarı etiketi */}
                  {calculations.isRealMicro && (
                    <text
                      x={STACK_CX}
                      y={BASE_Y + 34}
                      textAnchor="middle"
                      fill="#C8553D"
                      fontSize="9"
                      fontWeight="600"
                    >
                      Reel değer 1 destenin altında kaldı
                    </text>
                  )}
                </svg>
              </div>
            </div>
          </div>

          {/* Şık Oransal Karşılaştırma Çubuğu */}
          <div className="mt-4 rounded-xl border border-[#E8ECE6] bg-[#F5F3EE]/70 p-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[#1C241E]">
                Nominal Paranın Dağılımı ({activeYear}. Yıl)
              </span>
              <div className="flex items-center gap-3 tabular-nums">
                <span className="font-semibold text-[#2D6A4F]">
                  Alım Gücü: %{Math.round(calculations.realShareOfNominalPct)}
                </span>
                <span className="font-semibold text-[#C8553D]">
                  Enflasyon Kaybı: %{Math.round(calculations.erodedShareOfNominalPct)}
                </span>
              </div>
            </div>

            <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#E3E7E1]">
              <div
                className="h-full bg-gradient-to-r from-[#2D6A4F] to-[#52B788] transition-all duration-500 ease-out"
                style={{ width: `${calculations.realShareOfNominalPct}%` }}
              />
              <div
                className="h-full bg-gradient-to-r from-[#E07A5F] to-[#C8553D] transition-all duration-500 ease-out"
                style={{
                  width: `${calculations.erodedShareOfNominalPct}%`,
                  backgroundImage:
                    "repeating-linear-gradient(-45deg, rgba(255,255,255,0.22), rgba(255,255,255,0.22) 4px, transparent 4px, transparent 8px)",
                }}
              />
            </div>

            {calculations.erodedAmount > 0 && (
              <p className="mt-2 text-right text-[11px] text-[#5A675D]">
                Enflasyonun nominal hesaptan erittiği tutar:{" "}
                <strong className="font-semibold tabular-nums text-[#C8553D]">
                  −{formatCompactTRY(calculations.erodedAmount)}
                </strong>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* ALT BÖLÜM: Somut Alım Gücü Sepeti (Bugünkü Karşılığı) */}
      <div className="mt-6 rounded-2xl border border-[#D8DDD6] bg-[#FCFBF8] p-5 shadow-[0_6px_24px_rgba(28,36,30,0.04)] sm:p-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2 border-b border-[#E8ECE6] pb-3.5">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C99A2E]">
              Somut Alım Gücü Sepeti
            </span>
            <h2
              className="mt-0.5 text-xl font-semibold text-[#1C241E]"
              style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
            >
              Bugünkü Karşılığı: Bu Parayla Gerçekte Neler Alınabiliyor?
            </h2>
          </div>
          <p className="text-xs text-[#6B776E]">
            Başlangıçtaki {formatTRY(principal)} vs. {activeYear}. yıl sonu reel{" "}
            {formatTRY(calculations.real)}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {BASKET_ITEMS.map((item) => {
            const startQty = principal / item.priceTRY;
            const endQty = calculations.real / item.priceTRY;
            const diffQty = endQty - startQty;
            const isLoss = diffQty < -0.05;
            const isGain = diffQty > 0.05;
            const useDecimal = item.priceTRY >= 3000;
            const ratioPct = startQty > 0 ? Math.min(100, (endQty / Math.max(startQty, endQty)) * 100) : 0;
            const startRatioPct = startQty > 0 ? Math.min(100, (startQty / Math.max(startQty, endQty)) * 100) : 0;

            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-[#E8ECE6] bg-[#F5F3EE]/55 p-4 transition-colors hover:border-[#D8DDD6]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EFF2EE] text-[#2D6A4F]">
                      {item.icon}
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                        isLoss
                          ? "bg-[#C8553D]/12 text-[#C8553D]"
                          : isGain
                          ? "bg-[#2D6A4F]/12 text-[#2D6A4F]"
                          : "bg-[#C99A2E]/15 text-[#9C741A]"
                      }`}
                    >
                      {isGain ? "+" : isLoss ? "−" : ""}
                      {formatCount(Math.abs(diffQty), useDecimal)} {item.unit}
                    </span>
                  </div>

                  <h3 className="mt-3 text-sm font-semibold text-[#1C241E]">
                    {item.name}
                  </h3>
                  <p className="text-[11px] text-[#6B776E]">
                    Birim referans: {formatTRY(item.priceTRY)}
                  </p>
                </div>

                <div className="mt-4 space-y-2">
                  {/* Başlangıç */}
                  <div>
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-[#5A675D]">Başlangıçta</span>
                      <span
                        className="font-medium tabular-nums text-[#1C241E]"
                        style={{ fontFamily: "var(--font-mono), monospace" }}
                      >
                        {formatCount(startQty, useDecimal)} {item.unit}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#E3E7E1]">
                      <div
                        className="h-full rounded-full bg-[#9AA69C] transition-all duration-500"
                        style={{ width: `${startRatioPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Yıl Sonu (Reel) */}
                  <div>
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-medium text-[#1C241E]">
                        {activeYear}. Yıl (Reel)
                      </span>
                      <span
                        className={`font-semibold tabular-nums ${
                          isLoss ? "text-[#C8553D]" : "text-[#2D6A4F]"
                        }`}
                        style={{ fontFamily: "var(--font-mono), monospace" }}
                      >
                        {formatCount(endQty, useDecimal)} {item.unit}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#E3E7E1]">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isLoss ? "bg-[#C8553D]" : "bg-[#2D6A4F]"
                        }`}
                        style={{ width: `${ratioPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Matematiksel Şeffaflık Dipnotu */}
        <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E8ECE6] pt-3 text-[11px] text-[#6B776E]">
          <span>
            Formüller: Nominal <code className="rounded bg-[#EFF2EE] px-1 py-0.5 text-[#1C241E]">A = P × (1 + r)^t</code> · Reel{" "}
            <code className="rounded bg-[#EFF2EE] px-1 py-0.5 text-[#1C241E]">R = A / (1 + i)^t</code>
          </span>
          <span>Referans sepet fiyatları bugünkü sabit fiyatlarla hesaplanmıştır.</span>
        </footer>
      </div>
    </section>
  );
}
