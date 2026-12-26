/* run-lab Web Demo Bridge — 100% client-side synthetic telemetry + local GPX/Manual analyzer
   Zero personal data; user-uploaded GPX files never leave the browser. */
(function () {
  if (window.pywebview && window.pywebview.api) return;

  const HR_ZONE_SPECS = [
    ["Zone 1", "Toparlanma", 0.0, 0.6, "#64748B"],
    ["Zone 2", "Aerobik Taban", 0.6, 0.7, "#38BDF8"],
    ["Zone 3", "Aerobik Tempo", 0.7, 0.8, "#1DB954"],
    ["Zone 4", "Laktat Eşiği", 0.8, 0.9, "#F59E0B"],
    ["Zone 5", "VO2 Max", 0.9, 1.5, "#FF3B5C"],
  ];

  const RACE_DISTANCES_KM = [
    ["5K", 5.0],
    ["10K", 10.0],
    ["Yarı Maraton (21.1K)", 21.0975],
    ["Hedef Koşu (24K)", 24.0],
    ["Maraton (42.2K)", 42.195],
  ];

  const state = {
    settings: {
      sync_folder: "Tarayıcı Web Demosu (Örnek Sentetik Veri)",
      max_hr: 190,
      target_hr_min: 140,
      target_hr_max: 150,
      riegel_k: 1.06,
      warmup_min: 3,
    },
    fileRuns: [],
    manualRuns: [],
  };

  function round(v, n) {
    if (v === null || v === undefined || !Number.isFinite(v)) return null;
    const p = Math.pow(10, n || 0);
    return Math.round(v * p) / p;
  }

  function formatDuration(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
    const total = Math.round(seconds);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  function formatPace(minPerKm) {
    if (!Number.isFinite(minPerKm) || minPerKm <= 0) return "--:-- /km";
    const totalSec = Math.round(minPerKm * 60);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${String(s).padStart(2, "0")} /km`;
  }

  function daysAgoISO(daysAgo) {
    const d = new Date();
    d.setHours(8, 30, 0, 0);
    d.setDate(d.getDate() - daysAgo);
    return d.toISOString().slice(0, 10);
  }

  function formatDateTR(iso) {
    const parts = (iso || "").split("-");
    if (parts.length !== 3) return iso;
    return `${parts[2]}.${parts[1]}.${parts[0]}`;
  }

  function getISOWeek(iso) {
    const d = new Date(`${iso}T12:00:00Z`);
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
    return { year: d.getUTCFullYear(), week: weekNo };
  }

  /* Deterministic PRNG so demo runs are consistent on every load */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Generate realistic synthetic running telemetry on a generic park oval */
  function generateSyntheticRun(cfg) {
    const rand = mulberry32(cfg.seed);
    const totalDistM = cfg.distanceKm * 1000;
    const stepSec = 4;
    const estTotalSec = Math.round(cfg.distanceKm * cfg.basePaceMinKm * 60);
    const nPts = Math.max(120, Math.floor(estTotalSec / stepSec));

    // Generic synthetic coordinates (neutral park oval)
    const centerLat = 38.4237;
    const centerLon = 27.1428;
    const radiusLat = 0.0042;
    const radiusLon = 0.0056;
    const laps = Math.max(1.5, cfg.distanceKm / 2.2);

    const points = [];
    let distM = 0;
    let elevM = 14;

    for (let i = 0; i < nPts; i++) {
      const frac = i / (nPts - 1);
      const elapsedSec = i * stepSec;

      // Subtle warmup -> steady -> slight drift or interval waves
      let paceFactor = 1.0;
      if (frac < 0.08) paceFactor = 1.05 - frac * 0.6;
      if (cfg.isInterval) {
        const wave = Math.sin(frac * Math.PI * 12);
        paceFactor += wave > 0.25 ? -0.11 : 0.07;
      } else {
        paceFactor += Math.sin(frac * Math.PI * 4) * 0.02 + (rand() - 0.5) * 0.025;
      }

      const paceMinKm = Math.max(3.6, Math.min(7.5, cfg.basePaceMinKm * paceFactor));
      const speedMps = 1000 / (paceMinKm * 60);

      if (i > 0) {
        distM += speedMps * stepSec;
      }

      const hrWarmup = frac < 0.06 ? -14 * (1 - frac / 0.06) : 0;
      const hrDrift = frac * cfg.driftBpm;
      const hrWave = cfg.isInterval ? Math.sin(frac * Math.PI * 12) * 10 : Math.sin(frac * Math.PI * 5) * 2.5;
      const hrBpm = Math.max(
        110,
        Math.min(188, cfg.baseHr + hrWarmup + hrDrift + hrWave + (rand() - 0.5) * 2.2)
      );

      const cadenceSpm = Math.max(158, Math.min(194, cfg.baseCadence + (cfg.basePaceMinKm - paceMinKm) * 8 + (rand() - 0.5) * 2));
      const powerW = Math.max(180, Math.min(390, cfg.basePower + (speedMps - 3.0) * 55 + (rand() - 0.5) * 8));
      const gctMs = Math.max(195, Math.min(290, 255 - (speedMps - 2.8) * 28 + (rand() - 0.5) * 5));
      const strideM = (speedMps * 60) / (cadenceSpm || 172);
      const voCm = Math.max(6.5, Math.min(11.5, 9.2 - (cadenceSpm - 170) * 0.06 + (rand() - 0.5) * 0.3));

      const angle = frac * laps * Math.PI * 2;
      const lat = centerLat + Math.sin(angle) * radiusLat * (1 + 0.08 * Math.sin(angle * 2));
      const lon = centerLon + Math.cos(angle) * radiusLon;
      elevM = 14 + Math.sin(angle * 2) * 4.5 + Math.cos(angle) * 2.2;

      points.push({
        elapsed_sec: elapsedSec,
        distance_m: distM,
        speed_mps: speedMps,
        pace_min_km: paceMinKm,
        hr_bpm: hrBpm,
        cadence_spm: cadenceSpm,
        power_w: powerW,
        gct_ms: gctMs,
        stride_m: strideM,
        vo_cm: voCm,
        elevation_m: elevM,
        lat,
        lon,
      });
    }

    // Scale distance cleanly to exact target km
    const scale = totalDistM / Math.max(1, distM);
    for (const pt of points) {
      pt.distance_m *= scale;
      pt.speed_mps *= scale;
      pt.pace_min_km = 1000 / (pt.speed_mps * 60);
    }

    const dateIso = daysAgoISO(cfg.daysAgo);
    return {
      key: `file:${cfg.id}`,
      source: "file",
      badge: cfg.badge || "GPX",
      title: cfg.title,
      date_iso: dateIso,
      start_label: `${formatDateTR(dateIso)} · 07:30 · Demo Veri`,
      size_kb: Math.round(points.length * 0.14),
      points,
    };
  }

  function seedDemoRuns() {
    state.fileRuns = [
      generateSyntheticRun({
        id: "demo_12k_uzun",
        title: "Demo · 12 km Aerobik Uzun Koşu",
        distanceKm: 12.1,
        basePaceMinKm: 5.38,
        baseHr: 144,
        driftBpm: 5.5,
        baseCadence: 173,
        basePower: 258,
        daysAgo: 3,
        seed: 101,
        badge: "GPX",
      }),
      generateSyntheticRun({
        id: "demo_10k_tempo",
        title: "Demo · 10 km Tempo Koşusu",
        distanceKm: 10.05,
        basePaceMinKm: 4.95,
        baseHr: 155,
        driftBpm: 7.0,
        baseCadence: 178,
        basePower: 286,
        daysAgo: 8,
        seed: 202,
        badge: "FIT",
      }),
      generateSyntheticRun({
        id: "demo_8k_z2",
        title: "Demo · 8 km Zone 2 Taban",
        distanceKm: 8.2,
        basePaceMinKm: 5.55,
        baseHr: 141,
        driftBpm: 3.2,
        baseCadence: 171,
        basePower: 244,
        daysAgo: 13,
        seed: 303,
        badge: "GPX",
      }),
      generateSyntheticRun({
        id: "demo_6k_interval",
        title: "Demo · 6.4 km İnterval (6x400m)",
        distanceKm: 6.4,
        basePaceMinKm: 4.78,
        baseHr: 160,
        driftBpm: 8.5,
        baseCadence: 182,
        basePower: 302,
        daysAgo: 18,
        seed: 404,
        isInterval: true,
        badge: "FIT",
      }),
      generateSyntheticRun({
        id: "demo_8k_baslangic",
        title: "Demo · 8 km Başlangıç Testi",
        distanceKm: 8.05,
        basePaceMinKm: 5.72,
        baseHr: 147,
        driftBpm: 6.8,
        baseCadence: 169,
        basePower: 238,
        daysAgo: 24,
        seed: 505,
        badge: "GPX",
      }),
    ];
  }

  /* Analytics helpers matching src/analytics.py */
  function mean(arr) {
    const valid = arr.filter((v) => Number.isFinite(v));
    if (!valid.length) return null;
    return valid.reduce((a, b) => a + b, 0) / valid.length;
  }

  function computeSummary(pts) {
    const last = pts[pts.length - 1];
    const totalDistKm = last.distance_m / 1000;
    const totalSec = last.elapsed_sec;
    const avgPace = totalDistKm > 0 ? totalSec / 60 / totalDistKm : null;

    let elevGain = 0;
    for (let i = 1; i < pts.length; i++) {
      const d = (pts[i].elevation_m || 0) - (pts[i - 1].elevation_m || 0);
      if (d > 0.35) elevGain += d;
    }

    const hrs = pts.map((p) => p.hr_bpm).filter(Number.isFinite);
    return {
      total_distance_km: totalDistKm,
      total_duration_sec: totalSec,
      total_duration_str: formatDuration(totalSec),
      avg_pace_min_km: avgPace,
      avg_pace_str: formatPace(avgPace),
      avg_hr: mean(hrs),
      max_hr: hrs.length ? Math.max(...hrs) : null,
      avg_cadence: mean(pts.map((p) => p.cadence_spm)),
      avg_power: mean(pts.map((p) => p.power_w)),
      avg_gct_ms: mean(pts.map((p) => p.gct_ms)),
      avg_stride_m: mean(pts.map((p) => p.stride_m)),
      avg_vo_cm: mean(pts.map((p) => p.vo_cm)),
      elevation_gain_m: round(elevGain, 0),
    };
  }

  function computeKmSplits(pts) {
    const last = pts[pts.length - 1];
    const totalKm = last.distance_m / 1000;
    const overallPace = totalKm > 0 ? last.elapsed_sec / 60 / totalKm : null;
    const buckets = new Map();
    for (const p of pts) {
      const b = Math.floor(p.distance_m / 1000) + 1;
      if (!buckets.has(b)) buckets.set(b, []);
      buckets.get(b).push(p);
    }
    const keys = Array.from(buckets.keys()).sort((a, b) => a - b);
    const rows = [];
    let prevDist = 0;
    let prevSec = 0;

    keys.forEach((b, idx) => {
      const seg = buckets.get(b);
      const endDist = seg[seg.length - 1].distance_m;
      const endSec = seg[seg.length - 1].elapsed_sec;
      const segKm = (endDist - prevDist) / 1000;
      const segSec = endSec - prevSec;
      if (idx === keys.length - 1 && segKm < 0.15) return;
      if (segKm <= 0 || segSec <= 0) return;

      const pace = segSec / 60 / segKm;
      const elevDelta =
        seg.length >= 2 ? (seg[seg.length - 1].elevation_m || 0) - (seg[0].elevation_m || 0) : 0;

      rows.push({
        km_index: b,
        km_label: segKm >= 0.95 ? String(b) : (endDist / 1000).toFixed(2),
        distance_km: round(segKm, 2),
        split_sec: segSec,
        split_time_str: formatDuration(segSec),
        pace_min_km: pace,
        pace_str: formatPace(pace),
        avg_hr: mean(seg.map((p) => p.hr_bpm)),
        avg_cadence: mean(seg.map((p) => p.cadence_spm)),
        avg_power: mean(seg.map((p) => p.power_w)),
        elev_change_m: round(elevDelta, 1),
        pace_delta_sec: overallPace ? round((pace - overallPace) * 60, 1) : null,
      });
      prevDist = endDist;
      prevSec = endSec;
    });
    return rows;
  }

  function computeHrZones(pts, maxHr) {
    const secs = [0, 0, 0, 0, 0];
    let total = 0;
    for (let i = 0; i < pts.length; i++) {
      const hr = pts[i].hr_bpm;
      if (!Number.isFinite(hr)) continue;
      const dt = i === 0 ? 1 : Math.min(10, Math.max(0, pts[i].elapsed_sec - pts[i - 1].elapsed_sec));
      total += dt;
      for (let z = 0; z < HR_ZONE_SPECS.length; z++) {
        const low = Math.round(maxHr * HR_ZONE_SPECS[z][2]);
        const high = Math.round(maxHr * HR_ZONE_SPECS[z][3]);
        const match =
          z === 0 ? hr < high : z === HR_ZONE_SPECS.length - 1 ? hr >= low : hr >= low && hr < high;
        if (match) {
          secs[z] += dt;
          break;
        }
      }
    }
    if (total <= 0) return [];
    return HR_ZONE_SPECS.map((spec, z) => {
      const low = Math.round(maxHr * spec[2]);
      const high = Math.round(maxHr * spec[3]);
      const range =
        z === 0 ? `< ${high} bpm` : z === HR_ZONE_SPECS.length - 1 ? `≥ ${low} bpm` : `${low}–${high - 1} bpm`;
      return {
        zone: spec[0],
        label: spec[1],
        bpm_range: range,
        seconds: secs[z],
        time_str: formatDuration(secs[z]),
        pct: round((secs[z] / total) * 100, 1),
        color: spec[4],
      };
    });
  }

  function computeCardiacDrift(pts, warmupSec) {
    const totalSec = pts[pts.length - 1].elapsed_sec;
    const effWarmup = Math.min(warmupSec, totalSec * 0.15);
    const steady = pts.filter((p) => p.elapsed_sec >= effWarmup && Number.isFinite(p.hr_bpm) && p.hr_bpm > 60 && p.speed_mps > 0.8);
    if (steady.length < 20) {
      return { valid: false, reason: "Yeterli nabız/hız verisi yok." };
    }
    const midDist = (steady[0].distance_m + steady[steady.length - 1].distance_m) / 2;
    const first = steady.filter((p) => p.distance_m <= midDist);
    const second = steady.filter((p) => p.distance_m > midDist);
    const v1 = mean(first.map((p) => p.speed_mps));
    const v2 = mean(second.map((p) => p.speed_mps));
    const hr1 = mean(first.map((p) => p.hr_bpm));
    const hr2 = mean(second.map((p) => p.hr_bpm));
    const ef1 = (v1 * 60) / hr1;
    const ef2 = (v2 * 60) / hr2;
    const dec = ((ef1 - ef2) / ef1) * 100;
    const p1 = 1000 / (v1 * 60);
    const p2 = 1000 / (v2 * 60);

    let status = "Yüksek Kayma";
    let color = "#FF3B5C";
    let interp = "Kardiyak kayma %8 üzerinde; başlangıç temposu aerobik eşiğe göre yüksek olabilir.";
    if (dec < 3.5) {
      status = "Mükemmel";
      color = "#1DB954";
      interp = "Aerobik ayrışma %3.5 altında. Kardiyovasküler verimlilik bu tempoda oldukça stabil.";
    } else if (dec < 5.0) {
      status = "İyi";
      color = "#38BDF8";
      interp = "Ayrışma %5 eşiğinin altında. Dayanıklılık tabanı bu mesafeyi rahatça taşıyor.";
    } else if (dec < 8.0) {
      status = "Orta Kayma";
      color = "#F59E0B";
      interp = "İkinci yarıda belirgin nabız kayması (%5–8) var; hidrasyon ve aerobik hacimle düşürülebilir.";
    }

    return {
      valid: true,
      warmup_excluded_sec: Math.round(effWarmup),
      first_half_pace_min_km: p1,
      first_half_pace_str: formatPace(p1),
      second_half_pace_min_km: p2,
      second_half_pace_str: formatPace(p2),
      first_half_hr: round(hr1, 1),
      second_half_hr: round(hr2, 1),
      hr_drift_bpm: round(hr2 - hr1, 1),
      ef_first: round(ef1, 3),
      ef_second: round(ef2, 3),
      decoupling_pct: round(dec, 2),
      status,
      status_color: color,
      interpretation: interp,
    };
  }

  function predictRaces(distKm, durSec, k) {
    if (!distKm || !durSec) return [];
    return RACE_DISTANCES_KM.map(([race, targetKm]) => {
      const predSec = durSec * Math.pow(targetKm / distKm, k);
      const pace = predSec / 60 / targetKm;
      return {
        race,
        distance_km: targetKm,
        predicted_sec: predSec,
        predicted_time_str: formatDuration(predSec),
        target_pace_min_km: pace,
        target_pace_str: formatPace(pace),
      };
    });
  }

  function computeTrimp(durSec, avgHr, maxHr) {
    if (!durSec || durSec <= 0) return 0;
    const restHr = 55;
    const span = Math.max(40, maxHr - restHr);
    const hrr =
      Number.isFinite(avgHr) && avgHr > restHr
        ? Math.max(0.25, Math.min(1.05, (avgHr - restHr) / span))
        : 0.65;
    return round((durSec / 60) * hrr * 0.64 * Math.exp(1.92 * hrr), 1);
  }

  function buildAllEntries() {
    const { max_hr, target_hr_min, target_hr_max } = state.settings;
    const targetCenter = Math.round((target_hr_min + target_hr_max) / 2);
    const entries = [];

    for (const run of state.fileRuns) {
      const s = computeSummary(run.points);
      entries.push({
        key: run.key,
        date: run.date_iso,
        title: run.title,
        source: "file",
        badge: run.badge,
        distance_km: round(s.total_distance_km, 2),
        duration_sec: s.total_duration_sec,
        duration_str: s.total_duration_str,
        avg_pace_min_km: s.avg_pace_min_km,
        avg_pace_str: s.avg_pace_str,
        avg_hr: s.avg_hr,
        cadence: s.avg_cadence,
        power: s.avg_power,
        gct_ms: s.avg_gct_ms,
        stride_m: s.avg_stride_m,
        vo_cm: s.avg_vo_cm,
      });
    }

    for (const r of state.manualRuns) {
      entries.push({
        key: `manual:${r.id}`,
        date: r.date,
        title: r.notes || `${r.distance_km.toFixed(2)} km Koşu`,
        source: "manual",
        badge: "Manuel",
        distance_km: r.distance_km,
        duration_sec: r.duration_sec,
        duration_str: r.duration,
        avg_pace_min_km: r.avg_pace_min_km,
        avg_pace_str: r.avg_pace.replace("/km", " /km"),
        avg_hr: r.avg_hr,
        cadence: r.cadence,
        power: r.power,
        gct_ms: r.gct_ms,
      });
    }

    entries.sort((a, b) => (a.date + a.key).localeCompare(b.date + b.key));

    for (const e of entries) {
      if (Number.isFinite(e.avg_pace_min_km) && Number.isFinite(e.avg_hr) && e.avg_pace_min_km > 0 && e.avg_hr > 0) {
        const ef = 1000 / e.avg_pace_min_km / e.avg_hr;
        e.ef = round(ef, 3);
        const eqPace = 1000 / (ef * targetCenter);
        e.pace_at_target_hr = round(eqPace, 3);
        e.pace_at_target_hr_str = formatPace(eqPace);
        e.in_target_band = e.avg_hr >= target_hr_min && e.avg_hr <= target_hr_max;
      } else {
        e.ef = null;
        e.pace_at_target_hr = null;
        e.pace_at_target_hr_str = "--:-- /km";
        e.in_target_band = false;
      }
      e.trimp = computeTrimp(e.duration_sec, e.avg_hr, max_hr);
    }
    return entries;
  }

  /* Client-side GPX parser so visitors can drop their own .gpx privately */
  function parseGpxText(xmlText, fileName) {
    const doc = new DOMParser().parseFromString(xmlText, "application/xml");
    const trkpts = Array.from(doc.getElementsByTagName("trkpt"));
    if (trkpts.length < 5) throw new Error("GPX dosyasında yeterli GPS noktası bulunamadı.");

    function haversine(lat1, lon1, lat2, lon2) {
      const R = 6371000;
      const toRad = (d) => (d * Math.PI) / 180;
      const dLat = toRad(lat2 - lat1);
      const dLon = toRad(lon2 - lon1);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
      return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    let firstTs = null;
    let totalDist = 0;
    let prevLat = null;
    let prevLon = null;
    let prevTs = null;
    const points = [];

    for (const el of trkpts) {
      const lat = parseFloat(el.getAttribute("lat"));
      const lon = parseFloat(el.getAttribute("lon"));
      const eleEl = el.getElementsByTagName("ele")[0];
      const timeEl = el.getElementsByTagName("time")[0];
      const ts = timeEl ? Date.parse(timeEl.textContent) / 1000 : null;
      if (firstTs === null && Number.isFinite(ts)) firstTs = ts;

      let dt = 1;
      let dd = 0;
      if (prevLat !== null && Number.isFinite(lat) && Number.isFinite(lon)) {
        dd = haversine(prevLat, prevLon, lat, lon);
        totalDist += dd;
      }
      if (prevTs !== null && Number.isFinite(ts)) {
        dt = Math.max(0.5, ts - prevTs);
      }

      const speed = dt > 0 && dd > 0 ? Math.min(8, Math.max(0.8, dd / dt)) : 2.8;
      const hrMatch = el.innerHTML.match(/<[^>]*hr[^>]*>(\d+(?:\.\d+)?)<\//i);
      const cadMatch = el.innerHTML.match(/<[^>]*cad[^>]*>(\d+(?:\.\d+)?)<\//i);

      points.push({
        elapsed_sec: Number.isFinite(ts) && firstTs !== null ? ts - firstTs : points.length * 2,
        distance_m: totalDist,
        speed_mps: speed,
        pace_min_km: 1000 / (speed * 60),
        hr_bpm: hrMatch ? parseFloat(hrMatch[1]) : null,
        cadence_spm: cadMatch ? parseFloat(cadMatch[1]) * (parseFloat(cadMatch[1]) < 110 ? 2 : 1) : null,
        power_w: null,
        gct_ms: null,
        stride_m: null,
        vo_cm: null,
        elevation_m: eleEl ? parseFloat(eleEl.textContent) : 0,
        lat,
        lon,
      });

      prevLat = lat;
      prevLon = lon;
      prevTs = ts;
    }

    const dateIso = firstTs ? new Date(firstTs * 1000).toISOString().slice(0, 10) : daysAgoISO(0);
    const stem = fileName.replace(/\.gpx$/i, "").replace(/[_-]+/g, " ");
    return {
      key: `file:upload_${Date.now()}`,
      source: "file",
      badge: "GPX",
      title: stem,
      date_iso: dateIso,
      start_label: `${formatDateTR(dateIso)} · Tarayıcıdan Yüklendi`,
      size_kb: Math.round(xmlText.length / 1024),
      points,
    };
  }

  function parseDurationStr(str) {
    const m = /^\s*(\d+):([0-5]\d)(?::([0-5]\d))?\s*$/.exec(str || "");
    if (!m) return null;
    if (m[3] === undefined) return Number(m[1]) * 60 + Number(m[2]);
    return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  }

  /* Exposed pywebview.api */
  const api = {
    async get_initial_tab() {
      return "detail";
    },
    async get_settings() {
      return { ...state.settings };
    },
    async save_settings(updates) {
      Object.assign(state.settings, updates || {});
      return { ...state.settings };
    },
    async list_runs() {
      const items = [];
      for (const r of state.fileRuns) {
        items.push({
          key: r.key,
          source: "file",
          badge: r.badge,
          path: r.key,
          id: null,
          title: r.title,
          date_iso: r.date_iso,
          sort_ts: Date.parse(`${r.date_iso}T08:00:00Z`) / 1000,
          meta_str: `${formatDateTR(r.date_iso)} · ${r.size_kb} KB`,
        });
      }
      for (const r of state.manualRuns) {
        const hrPart = r.avg_hr ? ` · ${r.avg_hr} bpm` : "";
        items.push({
          key: `manual:${r.id}`,
          source: "manual",
          badge: "Manuel",
          path: null,
          id: r.id,
          title: `${r.distance_km.toFixed(2)} km Koşu (${r.avg_pace})`,
          date_iso: r.date,
          sort_ts: Date.parse(`${r.date}T08:00:00Z`) / 1000,
          meta_str: `${formatDateTR(r.date)} · ${r.duration}${hrPart}`,
        });
      }
      items.sort((a, b) => (b.date_iso + b.sort_ts).localeCompare(a.date_iso + a.sort_ts));
      return {
        sync_folder: state.settings.sync_folder,
        is_onedrive: false,
        manual_csv: "tarayici-oturumu",
        runs: items,
      };
    },
    async analyze_run(runKey, maxHr, riegelK, warmupMin) {
      if (runKey.startsWith("manual:")) {
        const id = runKey.slice(7);
        const rec = state.manualRuns.find((r) => r.id === id);
        if (!rec) return { ok: false, error: "Kayıt bulunamadı." };
        const trends = await api.get_trends();
        return {
          ok: true,
          is_manual: true,
          file: {
            key: runKey,
            id: rec.id,
            title: `${rec.distance_km.toFixed(2)} km Manuel Koşu`,
            ext: "Manuel",
            start_label: formatDateTR(rec.date),
            date_iso: rec.date,
            notes: rec.notes || "",
            gct_ms: rec.gct_ms,
          },
          summary: {
            total_distance_km: rec.distance_km,
            total_duration_sec: rec.duration_sec,
            total_duration_str: rec.duration,
            avg_pace_min_km: rec.avg_pace_min_km,
            avg_pace_str: rec.avg_pace.replace("/km", " /km"),
            avg_hr: rec.avg_hr,
            max_hr: null,
            avg_cadence: rec.cadence,
            avg_power: rec.power,
            gct_ms: rec.gct_ms,
            elevation_gain_m: null,
          },
          benchmarks: {
            avg_distance_km: trends.totals.avg_distance_km,
            avg_pace_min_km: trends.totals.avg_pace_min_km,
            avg_hr: trends.totals.avg_hr,
            avg_cadence: trends.totals.avg_cadence,
          },
          races: predictRaces(rec.distance_km, rec.duration_sec, Number(riegelK || 1.06)),
        };
      }

      const run = state.fileRuns.find((r) => r.key === runKey);
      if (!run) return { ok: false, error: "Koşu kaydı bulunamadı." };
      const pts = run.points;
      const summary = computeSummary(pts);
      const splits = computeKmSplits(pts);
      const zones = computeHrZones(pts, Number(maxHr || 190));
      const drift = computeCardiacDrift(pts, Number(warmupMin || 3) * 60);
      const races = predictRaces(summary.total_distance_km, summary.total_duration_sec, Number(riegelK || 1.06));

      return {
        ok: true,
        is_manual: false,
        file: {
          key: run.key,
          path: run.key,
          name: `${run.title}.${run.badge.toLowerCase()}`,
          title: run.title,
          ext: run.badge,
          points_count: pts.length,
          start_label: run.start_label,
        },
        summary,
        splits,
        zones,
        drift,
        races,
        series: {
          dist_km: pts.map((p) => round(p.distance_m / 1000, 3)),
          pace_min_km: pts.map((p) => round(p.pace_min_km, 3)),
          pace_str: pts.map((p) => formatPace(p.pace_min_km)),
          hr_bpm: pts.map((p) => round(p.hr_bpm, 1)),
          cadence_spm: pts.map((p) => round(p.cadence_spm, 1)),
          power_w: pts.map((p) => round(p.power_w, 1)),
          gct_ms: pts.map((p) => round(p.gct_ms, 1)),
          stride_m: pts.map((p) => round(p.stride_m, 2)),
          vo_cm: pts.map((p) => round(p.vo_cm, 1)),
        },
        route: {
          lat: pts.map((p) => round(p.lat, 6)),
          lon: pts.map((p) => round(p.lon, 6)),
          hr_bpm: pts.map((p) => round(p.hr_bpm, 1)),
          pace_min_km: pts.map((p) => round(p.pace_min_km, 3)),
        },
      };
    },
    async get_trends() {
      const entries = buildAllEntries();
      const totalDist = entries.reduce((s, e) => s + (e.distance_km || 0), 0);
      const totalSec = entries.reduce((s, e) => s + (e.duration_sec || 0), 0);
      const avgPace = totalDist > 0 ? totalSec / 60 / totalDist : null;
      const hrs = entries.map((e) => e.avg_hr).filter(Number.isFinite);
      const cads = entries.map((e) => e.cadence).filter(Number.isFinite);

      const { target_hr_min, target_hr_max } = state.settings;
      const inBand = hrs.filter((h) => h >= target_hr_min && h <= target_hr_max);
      const efEntries = entries.filter((e) => Number.isFinite(e.ef));
      let efDelta = null;
      if (efEntries.length >= 2 && efEntries[0].ef > 0) {
        efDelta = round(((efEntries[efEntries.length - 1].ef - efEntries[0].ef) / efEntries[0].ef) * 100, 1);
      }

      const weeklyMap = new Map();
      for (const e of entries) {
        const { year, week } = getISOWeek(e.date);
        const wk = `${year}-W${String(week).padStart(2, "0")}`;
        if (!weeklyMap.has(wk)) {
          weeklyMap.set(wk, { week_key: wk, label: `H${String(week).padStart(2, "0")}`, distance_km: 0, runs: 0 });
        }
        const row = weeklyMap.get(wk);
        row.distance_km = round(row.distance_km + (e.distance_km || 0), 2);
        row.runs += 1;
      }

      const records = [];
      if (entries.length) {
        const longest = entries.reduce((a, b) => (b.distance_km > a.distance_km ? b : a));
        records.push({
          metric: "En Uzun Koşu (Hedef: 24 km)",
          value: `${longest.distance_km.toFixed(2)} km`,
          detail: `${longest.date} · ${longest.avg_pace_str} (%${Math.min(100, Math.round((longest.distance_km / 24) * 100))})`,
        });
        const fastest = entries.reduce((a, b) => (b.avg_pace_min_km < a.avg_pace_min_km ? b : a));
        records.push({
          metric: "En Hızlı Ort. Tempo",
          value: fastest.avg_pace_str,
          detail: `${fastest.date} · ${fastest.distance_km.toFixed(2)} km`,
        });
        if (efEntries.length) {
          const bestEf = efEntries.reduce((a, b) => (b.ef > a.ef ? b : a));
          records.push({
            metric: "En İyi Aerobik Verimlilik (EF)",
            value: bestEf.ef.toFixed(3),
            detail: `${bestEf.date} · ${bestEf.avg_pace_str} @ ${Math.round(bestEf.avg_hr)} bpm`,
          });
        }
      }

      return {
        totals: {
          total_runs: entries.length,
          file_count: entries.filter((e) => e.source === "file").length,
          manual_count: entries.filter((e) => e.source === "manual").length,
          total_distance_km: round(totalDist, 2),
          avg_distance_km: entries.length ? round(totalDist / entries.length, 2) : null,
          total_duration_str: formatDuration(totalSec),
          avg_pace_min_km: avgPace,
          avg_pace_str: formatPace(avgPace),
          avg_hr: hrs.length ? round(mean(hrs), 1) : null,
          avg_cadence: cads.length ? round(mean(cads), 1) : null,
          band_compliance_pct: hrs.length ? round((inBand.length / hrs.length) * 100, 1) : null,
        },
        aerobic_summary: {
          target_hr_center: Math.round((target_hr_min + target_hr_max) / 2),
          band_label: `${target_hr_min}–${target_hr_max} bpm`,
          in_band_count: inBand.length,
          latest_ef: efEntries.length ? efEntries[efEntries.length - 1].ef : null,
          best_ef: efEntries.length ? Math.max(...efEntries.map((e) => e.ef)) : null,
          ef_delta_pct: efDelta,
          latest_eq_pace_str: efEntries.length ? efEntries[efEntries.length - 1].pace_at_target_hr_str : "--:-- /km",
        },
        weekly: Array.from(weeklyMap.values()).sort((a, b) => a.week_key.localeCompare(b.week_key)),
        records,
        entries,
      };
    },
    async compare_runs(keyA, keyB, warmupMin) {
      async function loadOne(k) {
        const res = await api.analyze_run(k, state.settings.max_hr, state.settings.riegel_k, warmupMin || 3);
        if (!res.ok) return null;
        const s = res.summary;
        const targetCenter = Math.round((state.settings.target_hr_min + state.settings.target_hr_max) / 2);
        const ef = s.avg_pace_min_km && s.avg_hr ? round(1000 / s.avg_pace_min_km / s.avg_hr, 3) : null;
        return {
          key: k,
          is_manual: res.is_manual,
          title: res.file.title,
          date: res.file.date_iso || res.file.start_label.slice(0, 10),
          badge: res.file.ext,
          distance_km: round(s.total_distance_km, 2),
          duration_sec: s.total_duration_sec,
          duration_str: s.total_duration_str,
          avg_pace_min_km: s.avg_pace_min_km,
          avg_pace_str: s.avg_pace_str,
          avg_hr: s.avg_hr,
          avg_cadence: s.avg_cadence,
          avg_power: s.avg_power,
          ef,
          pace_at_target_hr_str: ef ? formatPace(1000 / (ef * targetCenter)) : "--:-- /km",
          drift: res.drift || null,
          splits: res.splits || [],
          series: res.series || null,
        };
      }
      const runA = await loadOne(keyA);
      const runB = await loadOne(keyB);
      if (!runA || !runB) return { ok: false, error: "Karşılaştırılacak koşular yüklenemedi." };

      const diff = (b, a, mult, n) => (Number.isFinite(a) && Number.isFinite(b) ? round((b - a) * mult, n) : null);
      const mapA = new Map((runA.splits || []).map((s) => [s.km_index, s]));
      const mapB = new Map((runB.splits || []).map((s) => [s.km_index, s]));
      const kms = Array.from(new Set([...mapA.keys(), ...mapB.keys()])).sort((a, b) => a - b);

      return {
        ok: true,
        run_a: runA,
        run_b: runB,
        deltas: {
          distance_km: diff(runB.distance_km, runA.distance_km, 1, 2),
          pace_sec: diff(runB.avg_pace_min_km, runA.avg_pace_min_km, 60, 1),
          hr_bpm: diff(runB.avg_hr, runA.avg_hr, 1, 1),
          ef: diff(runB.ef, runA.ef, 1, 3),
          power_w: diff(runB.avg_power, runA.avg_power, 1, 1),
          cadence_spm: diff(runB.avg_cadence, runA.avg_cadence, 1, 1),
          decoupling_pct: diff(
            runB.drift?.valid ? runB.drift.decoupling_pct : null,
            runA.drift?.valid ? runA.drift.decoupling_pct : null,
            1,
            2
          ),
        },
        split_comparison: kms.map((km) => {
          const sa = mapA.get(km);
          const sb = mapB.get(km);
          return {
            km_index: km,
            a_pace_str: sa ? sa.pace_str : "—",
            b_pace_str: sb ? sb.pace_str : "—",
            pace_delta_sec: diff(sb?.pace_min_km, sa?.pace_min_km, 60, 1),
            a_hr: sa && Number.isFinite(sa.avg_hr) ? Math.round(sa.avg_hr) : null,
            b_hr: sb && Number.isFinite(sb.avg_hr) ? Math.round(sb.avg_hr) : null,
            hr_delta_bpm: diff(sb?.avg_hr, sa?.avg_hr, 1, 1),
          };
        }),
      };
    },
    async get_plan_and_load() {
      const entries = buildAllEntries();
      const { target_hr_min, target_hr_max } = state.settings;
      const hrBand = `${target_hr_min}–${target_hr_max} bpm`;

      // Daily TRIMP & ACWR series for last 28 days
      const trimpByDay = new Map();
      const kmByDay = new Map();
      for (const e of entries) {
        trimpByDay.set(e.date, (trimpByDay.get(e.date) || 0) + (e.trimp || 0));
        kmByDay.set(e.date, (kmByDay.get(e.date) || 0) + (e.distance_km || 0));
      }

      const days = [];
      for (let i = 27; i >= 0; i--) days.push(daysAgoISO(i));
      const trimps = days.map((d) => trimpByDay.get(d) || 0);
      const kms = days.map((d) => kmByDay.get(d) || 0);

      const series = days.map((d, i) => {
        const acuteSlice = trimps.slice(Math.max(0, i - 6), i + 1);
        const chronicSlice = trimps.slice(0, i + 1);
        const acute = acuteSlice.reduce((a, b) => a + b, 0) / acuteSlice.length;
        const chronic = chronicSlice.reduce((a, b) => a + b, 0) / chronicSlice.length;
        return {
          date: d,
          trimp: round(trimps[i], 1),
          km: round(kms[i], 2),
          acute: round(acute, 1),
          chronic: round(chronic, 1),
          acwr: chronic > 0.5 ? round(acute / chronic, 2) : null,
        };
      });

      const last = series[series.length - 1];
      const last7 = round(kms.slice(-7).reduce((a, b) => a + b, 0), 2);
      const prev7 = round(kms.slice(-14, -7).reduce((a, b) => a + b, 0), 2);
      const acwr = last?.acwr ?? 1.05;
      let status = "Optimal Bölge";
      let statusColor = "#1DB954";
      let advice = "ACWR ideal gelişim bandında (0.80–1.30). Sakatlık riski düşük, 24 km hedefine doğru kademeli artışa uygun.";
      if (acwr < 0.8) {
        status = "Düşük Yük / Toparlanma";
        statusColor = "#38BDF8";
        advice = "Son 7 günlük yük kronik ortalamanın altında; toparlanma veya hacim artışı için güvenli alan.";
      } else if (acwr > 1.5) {
        status = "Yüksek Risk · Aşırı Yük";
        statusColor = "#FF3B5C";
        advice = "ACWR 1.50 eşiğinin üzerinde! Bu hafta uzun koşu artışı yapmadan toparlanma önerilir.";
      } else if (acwr > 1.3) {
        status = "Dikkat · Hızlı Artış";
        statusColor = "#F59E0B";
        advice = "Son hafta yükün kronik tabanın %30–50 üzerine çıktı; birkaç gün kolay koşularla dengele.";
      }

      const template = [
        [1, "Taban Oturtma", 8.0, 18.0, false, `8 km'yi ${hrBand} bandında rahat bitir (Pa:Hr < %5).`],
        [2, "İlk Çift Hane", 10.0, 21.0, false, `10 km uzun koşu · ilk 5 km kontrollü, nabız ${hrBand}.`],
        [3, "Aerobik Genişleme", 12.0, 24.0, false, "12 km · 45. dk sonrası su/elektrolit pratiğine başla."],
        [4, "Toparlanma (Deload)", 9.0, 17.0, true, "Hacmi %25 düşür; tendon ve eklem adaptasyonunu pekiştir."],
        [5, "Dayanıklılık Bloğu I", 14.0, 27.0, false, `14 km · son 3 km'de nabız kaymasını (${hrBand}) izle.`],
        [6, "Dayanıklılık Bloğu II", 16.0, 30.0, false, "16 km · 1 saat üzeri enerji jeli/karbonhidrat testi yap."],
        [7, "Yarı Maraton Eşiği", 18.0, 33.0, false, "18 km · negatif split dene, ortalama ~145 bpm hedefle."],
        [8, "Toparlanma (Deload)", 12.0, 22.0, true, "Yorgunluğu at; kolay koşular ve mobilite odaklı hafta."],
        [9, "20K Kilometre Taşı", 20.0, 36.0, false, "20 km · yarış günü ayakkabı ve beslenme provası."],
        [10, "Zirve Uzun Koşu", 22.0, 38.0, false, `22 km · 24 km'nin %92'si, ${hrBand} kontrolünü koru.`],
        [11, "Taper / Dinlenme", 14.0, 24.0, true, "Hacmi %35 azalt; bacakları 24 km gününe tazele."],
        [12, "24 km Hedef Koşu", 24.0, 32.0, false, `HEDEF: 24.0 km @ ortalama ~145 bpm (${hrBand})!`],
      ];

      const longestKm = entries.length ? Math.max(...entries.map((e) => e.distance_km || 0)) : 0;
      const doneMap = new Map();
      for (const [st, , targetKm, , isDeload] of template) {
        if (!isDeload) {
          const hit = entries.filter((e) => (e.distance_km || 0) >= targetKm * 0.95);
          doneMap.set(st, hit.length ? hit[hit.length - 1] : null);
        }
      }

      let foundCurrent = false;
      const stages = template.map(([st, title, targetKm, weeklyKm, isDeload, focus], idx) => {
        const matched = !isDeload ? doneMap.get(st) : null;
        let completed = Boolean(matched);
        if (isDeload) {
          const nextBuild = template.slice(idx + 1).find((row) => !row[4]);
          completed = Boolean(nextBuild && doneMap.get(nextBuild[0]));
        }
        let stStatus = "upcoming";
        if (completed) stStatus = "done";
        else if (!foundCurrent) {
          stStatus = "current";
          foundCurrent = true;
        }
        return {
          stage: st,
          title,
          target_long_km: targetKm,
          weekly_volume_km: weeklyKm,
          is_deload: isDeload,
          focus,
          status: stStatus,
          completed_date: matched ? matched.date : null,
          completed_km: matched ? matched.distance_km : null,
        };
      });

      return {
        load: {
          valid: true,
          current_acwr: acwr,
          acute_load: last?.acute ?? 0,
          chronic_load: last?.chronic ?? 0,
          last_7d_km: last7,
          prev_7d_km: prev7,
          weekly_ramp_pct: prev7 >= 1 ? round(((last7 - prev7) / prev7) * 100, 1) : null,
          status,
          status_color: statusColor,
          advice,
          series,
        },
        roadmap: {
          goal_km: 24.0,
          goal_hr_bpm: Math.round((target_hr_min + target_hr_max) / 2),
          hr_band: hrBand,
          longest_km: round(longestKm, 2),
          progress_pct: Math.min(100, Math.round((longestKm / 24) * 100)),
          completed_stages: stages.filter((s) => s.status === "done").length,
          total_stages: stages.length,
          current_stage: stages.find((s) => s.status === "current") || stages[stages.length - 1],
          stages,
        },
      };
    },
    async add_manual_run(payload) {
      const dist = parseFloat(payload.distance_km);
      const sec = parseDurationStr(payload.duration);
      if (!Number.isFinite(dist) || dist <= 0 || !sec) {
        return { ok: false, error: "Geçerli mesafe ve süre (MM:SS) girin." };
      }
      const paceMin = sec / 60 / dist;
      const id = String(Date.now());
      state.manualRuns.push({
        id,
        date: payload.date || daysAgoISO(0),
        distance_km: round(dist, 2),
        duration_sec: sec,
        duration: formatDuration(sec),
        avg_pace_min_km: paceMin,
        avg_pace: formatPace(paceMin).replace(" /km", "/km"),
        avg_hr: payload.avg_hr ? parseFloat(payload.avg_hr) : null,
        cadence: payload.cadence ? parseFloat(payload.cadence) : null,
        power: payload.power ? parseFloat(payload.power) : null,
        gct_ms: payload.gct_ms ? parseFloat(payload.gct_ms) : null,
        notes: payload.notes || "",
      });
      return { ok: true, key: `manual:${id}` };
    },
    async delete_run(runKey) {
      if (runKey.startsWith("manual:")) {
        const id = runKey.slice(7);
        state.manualRuns = state.manualRuns.filter((r) => r.id !== id);
        return { ok: true };
      }
      state.fileRuns = state.fileRuns.filter((r) => r.key !== runKey);
      return { ok: true };
    },
    async import_run_file() {
      return new Promise((resolve) => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = ".gpx";
        input.onchange = async () => {
          const file = input.files && input.files[0];
          if (!file) return resolve({ ok: false, cancelled: true });
          try {
            const text = await file.text();
            const parsed = parseGpxText(text, file.name);
            state.fileRuns.unshift(parsed);
            resolve({ ok: true, key: parsed.key, name: file.name });
          } catch (err) {
            resolve({ ok: false, error: String(err.message || err) });
          }
        };
        input.click();
      });
    },
    async select_sync_folder() {
      return { ok: false, error: "Klasör senkronizasyonu masaüstü (Windows) sürümünde aktiftir. Web demoda kendi .gpx dosyanızı '+ GPX/FIT' ile yükleyebilirsiniz." };
    },
    async open_sync_folder() {
      return { ok: false };
    },
    async import_csv_file() {
      return { ok: false, error: "Toplu CSV içe aktarma masaüstü sürümünde aktiftir; burada '+ Manuel Koşu' veya '+ GPX/FIT' kullanabilirsiniz." };
    },
    async import_apple_health() {
      return { ok: false, error: "Apple Sağlık (.zip) toplu aktarımı yerel masaüstü sürümünde aktiftir. Web demoda kendi .gpx dosyanızı tarayıcıda analiz edebilirsiniz." };
    },
  };

  seedDemoRuns();
  window.pywebview = { api };
  window.addEventListener("DOMContentLoaded", () => {
    window.dispatchEvent(new Event("pywebviewready"));
  });
})();
