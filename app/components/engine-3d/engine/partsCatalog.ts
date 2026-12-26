import {
  AspirationType,
  FuelType,
  InspectablePartId,
  PartInfoSpec,
  TurboTelemetryState,
} from "app/components/engine-3d/types/engine";

export const PART_INFO_CATALOG: Record<InspectablePartId, PartInfoSpec> = {
  crankshaft: {
    id: "crankshaft",
    title: "Krank Mili (Crankshaft)",
    category: "Alt Gövde & Güç İletimi",
    description:
      "Pistonların doğrusal yanma kuvvetini dönme momentine (tork) çevirir. Üzerindeki karşı ağırlıklar atalet kuvvetlerini dengelerken arka uçtaki volan dönüş sürekliliğini sağlar.",
  },
  piston_rod: {
    id: "piston_rod",
    title: "Piston & Biyel Kolu",
    category: "Slider-Crank Mekanizması",
    description:
      "Yanma odasındaki yüksek gaz basıncını karşılayıp biyel kolu üzerinden krank muylusuna iletir. Üzerindeki 3 sekman hem kompresyonu sızdırmaz kılar hem de silindir duvarındaki yağı sıyırır.",
  },
  camshaft_valves: {
    id: "camshaft_valves",
    title: "DOHC Eksantrik Mili & Supaplar",
    category: "Üst Kapak & Zamanlama",
    description:
      "Krank milinin tam yarı hızında (0.5x) dönerek yumurta profilli kam loblarıyla emme ve egzoz supaplarını milimetrik zamanlamayla açar; helezon yaylar supapları yuvasına geri kapatır.",
  },
  spark_plug: {
    id: "spark_plug",
    title: "Buji (Spark Plug)",
    category: "Otto Ateşleme Sistemi",
    description:
      "Sıkıştırma zamanının sonunda (ÜÖN yakını) elektrotları arasında yüksek gerilimli elektrik kıvılcımı çaktırarak sıkışmış hava-benzin karışımında alev cephesini başlatır.",
  },
  diesel_injector: {
    id: "diesel_injector",
    title: "Common-Rail Enjektör & Kızdırma Bujisi",
    category: "Dizel Enjeksiyon Sistemi",
    description:
      "Yüksek basınçla sıkıştırılıp kızgınlaşan havanın içine yakıtı çok delikli memeden mikron düzeyinde atomize ederek püskürtür; kızdırma bujisi soğuk çalışmada yanma odasını ön-ısıtır.",
  },
  carburetor: {
    id: "carburetor",
    title: "Karbüratör & Klasik Hava Filtresi",
    category: "Mekanik Yakıt Besleme",
    description:
      "Venturi boğazından hızla geçen havanın oluşturduğu vakumla yakıtı mekanik olarak emip nebülize eder; altındaki kelebek valf motora giren karışım miktarını kontrol eder.",
  },
  efi_manifold: {
    id: "efi_manifold",
    title: "EFI Emme Manifoldu & Yakıt Kütüğü",
    category: "Elektronik Yakıt Enjeksiyonu",
    description:
      "Basınçlı yakıt kütüğüne (fuel rail) bağlı elektronik enjektörler, her silindirin emme supabı açılırken emme portuna hassas dozajlı yakıt sisi püskürterek yüksek verim sağlar.",
  },
  exhaust_headers: {
    id: "exhaust_headers",
    title: "Egzoz Manifoldu (Headers)",
    category: "Atmosferik Egzoz Tahliyesi",
    description:
      "Yanma sonrası yüksek sıcaklıktaki egzoz gazlarını geri basınç oluşturmadan silindirlerden toplayıp tek bir kolektör hattına yönlendirerek silindirlerin rahat nefes almasını sağlar.",
  },
  turbocharger: {
    id: "turbocharger",
    title: "Turboşarj (Türbin & Kompresör)",
    category: "Aşırı Besleme Sistemi",
    description:
      "Egzoz gazının kinetik ve termal enerjisiyle sıcak türbin çarkını döndürür; aynı mil üzerindeki soğuk kompresör çarkı taze havayı sıkıştırarak silindirlere ekstra oksijen (boost) basar.",
  },
  intercooler: {
    id: "intercooler",
    title: "Intercooler & Basınç Boruları",
    category: "Hava Soğutma & Yoğunlaştırma",
    description:
      "Turboda sıkıştırılırken ısınan havayı emme manifolduna girmeden önce petekli kanallardan geçirerek soğutur; soğuyan havanın yoğunluğu artar ve vuruntu riski düşer.",
  },
  engine_block: {
    id: "engine_block",
    title: "Motor Bloğu & Silindir Gömlekleri",
    category: "Ana Taşıyıcı Gövde",
    description:
      "Honlanmış silindir gömleklerini, soğutma kanallarını ve krank ana yataklarını tek bir rijit döküm gövdede birleştirerek yüksek yanma basınçlarına ve termal yüklere dayanır.",
  },
};

/**
 * Computes realistic steady-state target boost pressure, turbo shaft RPM,
 * and exhaust turbine thermal glow from engine RPM, aspiration, and fuel type.
 */
export function computeTargetTurboTelemetry(
  rpm: number,
  aspiration: AspirationType,
  fuelType: FuelType,
  currentSpoolNorm: number
): TurboTelemetryState {
  const maxRpm = fuelType === "diesel" ? 5000 : 8000;

  if (aspiration === "na") {
    // Naturally aspirated manifold gauge pressure: slight vacuum at idle (-0.58 bar) -> near 0.00 bar at WOT/high RPM
    const loadNorm = rpm <= 0 ? 0 : Math.min(1, rpm / maxRpm);
    const vacBar = rpm <= 0 ? 0 : -0.55 * (1 - Math.pow(loadNorm, 0.72)) - 0.02;
    return {
      boostBar: Number(vacBar.toFixed(2)),
      boostPsi: Number((vacBar * 14.5038).toFixed(1)),
      turboRpm: 0,
      turbineHeatNorm: Math.pow(loadNorm, 1.8) * 0.35,
      spoolNorm: 0,
    };
  }

  // TURBOCHARGED:
  if (rpm <= 0) {
    return {
      boostBar: 0,
      boostPsi: 0,
      turboRpm: Math.round(currentSpoolNorm * 155000),
      turbineHeatNorm: currentSpoolNorm * 0.3,
      spoolNorm: currentSpoolNorm,
    };
  }

  // Diesel VGT turbos spool much earlier (~1350 RPM) and run higher peak boost (1.65 bar);
  // Gasoline turbos spool around ~2000 RPM up to 1.45 bar peak boost with wastegate regulation.
  const peakBoostBar = fuelType === "diesel" ? 1.65 : 1.45;
  const spoolThresholdRpm = fuelType === "diesel" ? 1150 : 1850;
  const fullBoostRpm = fuelType === "diesel" ? 2650 : 4400;

  let gaugeBar: number;
  if (rpm < spoolThresholdRpm) {
    // Light vacuum transitioning to atmospheric (0.0 bar) at spool threshold
    const t = rpm / spoolThresholdRpm;
    gaugeBar = -0.45 * (1 - t);
  } else {
    const boostBuild = Math.min(
      1,
      (rpm - spoolThresholdRpm) / (fullBoostRpm - spoolThresholdRpm)
    );
    // Smooth wastegate-clamped S-curve
    const curve = boostBuild * boostBuild * (3 - 2 * boostBuild);
    gaugeBar = peakBoostBar * curve * (0.45 + 0.55 * currentSpoolNorm);
  }

  const rpmNorm = Math.min(1, rpm / maxRpm);
  const turboRpm = Math.round(14000 + currentSpoolNorm * (fuelType === "diesel" ? 148000 : 168000));
  // Exhaust turbine incandescent glow intensifies at mid-to-high RPM under boost
  const turbineHeatNorm = Math.min(
    1,
    Math.pow(rpmNorm, 1.35) * 0.72 + Math.max(0, gaugeBar / peakBoostBar) * 0.38
  );

  return {
    boostBar: Number(gaugeBar.toFixed(2)),
    boostPsi: Number((gaugeBar * 14.5038).toFixed(1)),
    turboRpm,
    turbineHeatNorm,
    spoolNorm: currentSpoolNorm,
  };
}
