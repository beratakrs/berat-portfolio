/* run-lab masaüstü arayüz istemcisi (pywebview + Plotly.js + Birleşik GPX/FIT & Manuel CSV) */

const COLORS = {
  bgPanel: "#111116",
  bgPage: "#09090B",
  grid: "#1C1C24",
  border: "#22222C",
  text: "#F4F4F6",
  muted: "#8E8E98",
  orange: "#FC4C02",
  green: "#1DB954",
  red: "#FF3B5C",
  cyan: "#38BDF8",
  amber: "#F59E0B",
  violet: "#A78BFA",
};

const state = {
  settings: {
    sync_folder: "",
    max_hr: 190,
    target_hr_min: 140,
    target_hr_max: 150,
    riegel_k: 1.06,
    warmup_min: 3,
  },
  runs: [],
  activeKey: null,
  activeView: "detail", // "detail" | "trends" | "compare" | "plan"
  compareKeyA: null,
  compareKeyB: null,
  analysis: null,
  telemetryTab: "pace_hr",
  mapMode: "hr",
};

let settingsTimer = null;
let toastTimer = null;

function $(id) {
  return document.getElementById(id);
}

function showToast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 3500);
}

function formatPaceTick(val) {
  if (!Number.isFinite(val) || val <= 0) return "--:--";
  const totalSec = Math.round(val * 60);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function parseDurationPreview(str) {
  const m = /^\s*(\d+):([0-5]\d)(?::([0-5]\d))?\s*$/.exec(str || "");
  if (!m) return null;
  if (m[3] === undefined) return Number(m[1]) * 60 + Number(m[2]);
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

function applySettingsToInputs() {
  const s = state.settings;
  $("input-max-hr").value = s.max_hr;
  $("val-max-hr").textContent = `${s.max_hr} bpm`;
  $("input-hr-min").value = s.target_hr_min;
  $("input-hr-max").value = s.target_hr_max;
  $("val-hr-band").textContent = `${s.target_hr_min}–${s.target_hr_max}`;
  $("input-riegel-k").value = s.riegel_k;
  $("val-riegel-k").textContent = Number(s.riegel_k).toFixed(2);
  $("input-warmup").value = s.warmup_min;
  $("val-warmup").textContent = `${s.warmup_min} dk`;
}

function setMainView(viewName) {
  state.activeView = viewName;
  $("main-view-tabs").querySelectorAll(".seg-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.view === viewName);
  });

  $("empty-state").classList.add("hidden");
  $("dashboard-view").classList.add("hidden");
  $("manual-detail-view").classList.add("hidden");
  $("trends-view").classList.add("hidden");
  $("compare-view").classList.add("hidden");
  $("plan-view").classList.add("hidden");

  if (viewName === "trends") {
    $("trends-view").classList.remove("hidden");
    loadAndRenderTrends();
  } else if (viewName === "compare") {
    $("compare-view").classList.remove("hidden");
    populateCompareSelectors();
    loadAndRenderCompare();
  } else if (viewName === "plan") {
    $("plan-view").classList.remove("hidden");
    loadAndRenderPlan();
  } else {
    if (!state.runs.length) {
      $("empty-state").classList.remove("hidden");
    } else if (state.analysis) {
      renderActiveDetail(state.analysis);
    } else {
      loadAndRenderActiveRun();
    }
  }
}

function renderRunList(data) {
  state.runs = data.runs || [];
  $("run-count").textContent = String(state.runs.length);
  $("sync-folder-path").textContent = data.sync_folder || "";
  $("sync-folder-path").title = data.sync_folder || "";
  $("sync-status-label").textContent = data.is_onedrive
    ? "OneDrive İzleniyor"
    : "Klasör İzleniyor";

  const listEl = $("run-list");
  if (!state.runs.length) {
    listEl.innerHTML = `<div class="empty-list">Kayıt yok. + Manuel Koşu veya .gpx/.fit ekle.</div>`;
    state.activeKey = null;
    state.analysis = null;
    if (state.activeView === "detail") {
      $("dashboard-view").classList.add("hidden");
      $("manual-detail-view").classList.add("hidden");
      $("empty-state").classList.remove("hidden");
    }
    return;
  }

  $("empty-state").classList.add("hidden");

  if (!state.activeKey || !state.runs.some((r) => r.key === state.activeKey)) {
    state.activeKey = state.runs[0].key;
  }

  listEl.innerHTML = state.runs
    .map((r) => {
      const isActive = r.key === state.activeKey ? "active" : "";
      const badgeCls = r.source === "manual" ? "ext-badge ext-badge-manual" : "ext-badge";
      const safeKey = r.key.replace(/"/g, "&quot;");
      return `
        <div class="run-item ${isActive}" data-key="${safeKey}" role="button" tabindex="0">
          <div class="run-item-top">
            <span class="run-item-title">${r.title}</span>
            <span class="run-item-right">
              <span class="${badgeCls}">${r.badge}</span>
              <button class="run-del-btn" data-del-key="${safeKey}" title="Bu koşuyu sil">✕</button>
            </span>
          </div>
          <div class="run-item-meta">${r.meta_str}</div>
        </div>
      `;
    })
    .join("");

  listEl.querySelectorAll(".run-del-btn").forEach((delBtn) => {
    delBtn.addEventListener("click", async (ev) => {
      ev.stopPropagation();
      const delKey = delBtn.getAttribute("data-del-key");
      await performDeleteRun(delKey);
    });
  });

  listEl.querySelectorAll(".run-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-key");
      if (target) {
        state.activeKey = target;
        highlightActiveRun();
        if (state.activeView !== "detail") {
          state.activeView = "detail";
          $("main-view-tabs").querySelectorAll(".seg-btn").forEach((b) => {
            b.classList.toggle("active", b.dataset.view === "detail");
          });
          $("trends-view").classList.add("hidden");
          $("compare-view").classList.add("hidden");
          $("plan-view").classList.add("hidden");
        }
        loadAndRenderActiveRun();
      }
    });
  });
}

async function performDeleteRun(runKey) {
  if (!runKey) return;
  const res = await window.pywebview.api.delete_run(runKey);
  if (res && res.ok) {
    if (state.activeKey === runKey) {
      state.activeKey = null;
      state.analysis = null;
    }
    renderRunList(res);
    if (state.activeView === "trends") {
      await loadAndRenderTrends();
    } else if (state.activeView === "compare") {
      populateCompareSelectors();
      await loadAndRenderCompare();
    } else if (state.activeView === "plan") {
      await loadAndRenderPlan();
    } else if (state.activeKey) {
      await loadAndRenderActiveRun();
    }
    showToast("Koşu silindi.");
  } else {
    showToast(res?.error || "Koşu silinemedi.");
  }
}

function highlightActiveRun() {
  $("run-list").querySelectorAll(".run-item").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-key") === state.activeKey);
  });
}

async function loadAndRenderActiveRun() {
  if (!state.activeKey) return;
  const s = state.settings;
  const res = await window.pywebview.api.analyze_run(
    state.activeKey,
    s.max_hr,
    s.riegel_k,
    s.warmup_min
  );
  if (!res || !res.ok) {
    showToast(res?.error || "Koşu kaydı analiz edilemedi.");
    return;
  }
  state.analysis = res;
  if (state.activeView === "detail") {
    renderActiveDetail(res);
  }
}

function renderActiveDetail(data) {
  $("empty-state").classList.add("hidden");
  $("trends-view").classList.add("hidden");
  $("compare-view").classList.add("hidden");
  $("plan-view").classList.add("hidden");

  if (data.is_manual) {
    $("dashboard-view").classList.add("hidden");
    $("manual-detail-view").classList.remove("hidden");
    renderManualDetail(data);
  } else {
    $("manual-detail-view").classList.add("hidden");
    $("dashboard-view").classList.remove("hidden");
    renderFileDashboard(data);
  }
}

function buildRaceCardHtml(races, s) {
  if (!races || !races.length) {
    return `<div class="note-text">Tahmin için yeterli mesafe/süre verisi yok.</div>`;
  }

  const goalRow = (races || []).find((r) => String(r.race).includes("24K")) || races[0];
  const rowsHtml = races
    .map((r) => {
      const isGoal = String(r.race).includes("24K");
      return `
        <tr class="${isGoal ? "race-row-hm" : ""}">
          <td>${r.race}</td>
          <td>${r.predicted_time_str}</td>
          <td style="color:${isGoal ? COLORS.orange : COLORS.muted};">${r.target_pace_str}</td>
        </tr>
      `;
    })
    .join("");

  return `
    <div class="hm-hero">
      <div>
        <div style="font-size:0.7rem;text-transform:uppercase;letter-spacing:0.08em;color:${COLORS.muted};">
          Hedef Koşu · 24.0 km Tahmini
        </div>
        <div class="hm-time">${goalRow.predicted_time_str}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:0.7rem;color:${COLORS.muted};">Hedef 24K Temposu</div>
        <div class="hm-pace">${goalRow.target_pace_str}</div>
      </div>
    </div>
    <div class="table-wrap" style="max-height:none;">
      <table class="data-table">
        <thead>
          <tr>
            <th>Mesafe</th>
            <th>Tahmini Süre</th>
            <th>Hedef Tempo</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
    <div class="note-text">
      Bu tahmin mevcut koşunun temposundan (Riegel k=${Number(s.riegel_k).toFixed(2)}) hesaplanır.
      Hedefimiz <strong>24 km</strong> mesafede ortalama <strong>145 bpm</strong> nabız bandını (${s.target_hr_min}–${s.target_hr_max} bpm) korumak.
    </div>
  `;
}

/* --- MANUEL KOŞU DETAYI --- */
function renderManualDetail(data) {
  const { file, summary, races } = data;
  const s = state.settings;
  const hmRow = (races || []).find((r) => String(r.race).includes("24K"));

  $("m-run-title").textContent = file.title;
  $("m-run-meta").textContent = `${file.start_label} · Manuel CSV Kaydı (saniyelik telemetri yok)`;

  $("m-kpi-dist").textContent = Number(summary.total_distance_km).toFixed(2);
  $("m-kpi-duration").textContent = `Süre: ${summary.total_duration_str}`;
  $("m-kpi-pace").textContent = (summary.avg_pace_str || "--:--").replace(" /km", "");
  $("m-kpi-hm-pace").textContent = hmRow ? `Hedef 24K: ${hmRow.target_pace_str}` : "Hedef 24K: —";

  $("m-kpi-hr").textContent = summary.avg_hr ? `${Math.round(summary.avg_hr)} bpm` : "—";
  $("m-kpi-cad").textContent = summary.avg_cadence ? `${Math.round(summary.avg_cadence)} spm` : "—";
  $("m-kpi-gct").textContent = summary.gct_ms ? `Zemin Temas: ${summary.gct_ms} ms` : "Zemin Temas: —";
  $("m-kpi-hm-time").textContent = hmRow ? hmRow.predicted_time_str : "—";
  $("m-kpi-power").textContent = summary.avg_power ? `Güç: ${Math.round(summary.avg_power)} W` : "Güç: —";

  $("m-riegel-tag").textContent = `Riegel k=${Number(s.riegel_k).toFixed(2)}`;
  $("m-race-body").innerHTML = buildRaceCardHtml(races, s);

  const noteBlock = file.notes
    ? `<div class="note-quote">${file.notes}</div>`
    : `<div class="note-text" style="margin-top:0;margin-bottom:12px;">Bu kayıt için antrenman notu eklenmemiş.</div>`;

  let gctHint = "Zemin temas süresi (GCT) girilmemiş.";
  if (summary.gct_ms) {
    if (summary.gct_ms < 250) gctHint = "250 ms altı çok elastik ve verimli bir adım temasını gösterir.";
    else if (summary.gct_ms <= 300) gctHint = "250–300 ms aralığı aerobik koşular için dengeli bir temas süresidir.";
    else gctHint = "300 ms üzeri temas süresi genellikle yavaş toparlanma temposu veya düşük kadansla (145–160 spm) ilişkilidir.";
  }

  $("m-notes-body").innerHTML = `
    ${noteBlock}
    <div class="half-grid">
      <div class="half-box">
        <div class="half-title">Koşu Gücü</div>
        <div class="half-metric">${summary.avg_power ? `${summary.avg_power} W` : "—"}</div>
        <div class="half-detail">Ortalama mekanik çıktı</div>
      </div>
      <div class="half-box">
        <div class="half-title">Zemin Temas (GCT)</div>
        <div class="half-metric">${summary.gct_ms ? `${summary.gct_ms} ms` : "—"}</div>
        <div class="half-detail">Adım verimliliği</div>
      </div>
    </div>
    <div class="note-text">${gctHint}</div>
  `;

  renderManualCompareChart(summary, data.benchmarks || {});
}

function renderManualCompareChart(summary, bench) {
  const plotEl = $("chart-manual-compare");
  const categories = ["Mesafe (km)", "Nabız (bpm)", "Kadans (spm)"];
  const currentVals = [
    summary.total_distance_km || 0,
    summary.avg_hr || 0,
    summary.avg_cadence || 0,
  ];
  const avgVals = [
    bench.avg_distance_km || 0,
    bench.avg_hr || 0,
    bench.avg_cadence || 0,
  ];

  // Her metriği ortalamasına göre %100 tabanında normalize ederek tek grafikte kıyasla
  const currentPct = currentVals.map((v, i) => (avgVals[i] > 0 && v > 0 ? Math.round((v / avgVals[i]) * 100) : 0));
  const avgPct = avgVals.map((v) => (v > 0 ? 100 : 0));

  const currentLabels = [
    `${Number(summary.total_distance_km || 0).toFixed(2)} km`,
    summary.avg_hr ? `${Math.round(summary.avg_hr)} bpm` : "—",
    summary.avg_cadence ? `${Math.round(summary.avg_cadence)} spm` : "—",
  ];
  const avgLabels = [
    bench.avg_distance_km ? `${Number(bench.avg_distance_km).toFixed(2)} km` : "—",
    bench.avg_hr ? `${Math.round(bench.avg_hr)} bpm` : "—",
    bench.avg_cadence ? `${Math.round(bench.avg_cadence)} spm` : "—",
  ];

  Plotly.newPlot(plotEl, [
    {
      x: categories,
      y: avgPct,
      name: "Genel Ortalaman",
      type: "bar",
      marker: { color: "#2A2A38" },
      text: avgLabels,
      textposition: "outside",
      textfont: { size: 11, color: COLORS.muted },
      hovertemplate: "<b>%{x}</b><br>Ortalaman: %{text}<extra></extra>",
    },
    {
      x: categories,
      y: currentPct,
      name: "Bu Koşu",
      type: "bar",
      marker: { color: [COLORS.orange, COLORS.red, COLORS.green] },
      text: currentLabels,
      textposition: "outside",
      textfont: { size: 11, color: COLORS.text },
      hovertemplate: "<b>%{x}</b><br>Bu Koşu: %{text} (%{y}%)<extra></extra>",
    },
  ], {
    paper_bgcolor: COLORS.bgPanel,
    plot_bgcolor: COLORS.bgPanel,
    barmode: "group",
    bargap: 0.3,
    margin: { l: 24, r: 24, t: 26, b: 32 },
    legend: { orientation: "h", x: 0, y: 1.14, font: { color: COLORS.text, size: 11 } },
    xaxis: { tickfont: { size: 11, color: COLORS.text } },
    yaxis: { range: [0, Math.max(135, ...currentPct) + 15], showticklabels: false, gridcolor: COLORS.grid },
  }, { responsive: true, displayModeBar: false });
}

/* --- DOSYA (.GPX / .FIT) DETAYI --- */
function renderFileDashboard(data) {
  const { file, summary, splits, zones, drift, races } = data;
  const s = state.settings;

  $("run-title").textContent = file.title;
  $("run-source-badge").textContent = file.ext;
  $("run-meta").textContent = `${file.start_label} · ${file.points_count.toLocaleString("tr-TR")} veri noktası`;
  $("pill-cadence").textContent = summary.avg_cadence ? `Kadans: ${Math.round(summary.avg_cadence)} spm` : "Kadans: —";
  $("pill-power").textContent = summary.avg_power ? `Güç: ${Math.round(summary.avg_power)} W` : "Güç: —";
  $("pill-gct").textContent = summary.avg_gct_ms ? `GCT: ${Math.round(summary.avg_gct_ms)} ms` : "GCT: —";
  $("pill-stride").textContent = summary.avg_stride_m ? `Adım: ${Number(summary.avg_stride_m).toFixed(2)} m` : "Adım: —";
  $("pill-vo").textContent = summary.avg_vo_cm ? `Salınım: ${Number(summary.avg_vo_cm).toFixed(1)} cm` : "Salınım: —";
  $("pill-elev").textContent = `İrtifa: +${Math.round(summary.elevation_gain_m || 0)} m`;

  $("kpi-dist").textContent = Number(summary.total_distance_km).toFixed(2);
  $("kpi-duration").textContent = `Süre: ${summary.total_duration_str}`;
  $("kpi-pace").textContent = (summary.avg_pace_str || "--:--").replace(" /km", "");

  const hmRow = (races || []).find((r) => String(r.race).includes("24K"));
  $("kpi-hm-pace").textContent = hmRow ? `Hedef 24K: ${hmRow.target_pace_str}` : "Hedef 24K: —";
  $("kpi-hm-time").textContent = hmRow ? hmRow.predicted_time_str : "—";
  $("kpi-hm-sub").textContent = `k = ${Number(s.riegel_k).toFixed(2)} · 24 km hedef projeksiyon`;

  $("kpi-hr").textContent = summary.avg_hr ? `${Math.round(summary.avg_hr)} bpm` : "—";
  $("kpi-max-hr").textContent = summary.max_hr ? `Maks: ${Math.round(summary.max_hr)} bpm` : "Nabız verisi yok";

  const driftEl = $("kpi-drift");
  if (drift && drift.valid) {
    const sign = drift.decoupling_pct >= 0 ? "+" : "";
    const hrSign = drift.hr_drift_bpm >= 0 ? "+" : "";
    driftEl.textContent = `${sign}${drift.decoupling_pct.toFixed(1)}%`;
    driftEl.style.color = drift.status_color;
    $("kpi-drift-sub").textContent = `${drift.status} · ΔHR ${hrSign}${drift.hr_drift_bpm.toFixed(1)} bpm`;
  } else {
    driftEl.textContent = "—";
    driftEl.style.color = COLORS.muted;
    $("kpi-drift-sub").textContent = "Yetersiz veri";
  }

  renderTelemetryChart();
  renderMapChart();
  renderSplits(splits || []);
  renderZones(zones || []);
  renderDriftCard(drift);
  $("riegel-tag").textContent = `Riegel k=${Number(s.riegel_k).toFixed(2)}`;
  $("race-body").innerHTML = buildRaceCardHtml(races, s);
}

function renderTelemetryChart() {
  if (!state.analysis || state.analysis.is_manual) return;
  const { series } = state.analysis;
  const s = state.settings;
  const plotEl = $("chart-telemetry");

  if (state.telemetryTab === "pace_hr") {
    const validPace = series.pace_min_km.filter((v) => v !== null && v > 2.5 && v < 12);
    const sortedPace = [...validPace].sort((a, b) => a - b);
    const pMin = sortedPace.length ? Math.max(2.5, sortedPace[Math.floor(sortedPace.length * 0.02)] - 0.3) : 4.0;
    const pMax = sortedPace.length ? Math.min(10.0, sortedPace[Math.floor(sortedPace.length * 0.98)] + 0.3) : 7.0;
    const tickVals = [0, 0.25, 0.5, 0.75, 1].map((t) => pMin + t * (pMax - pMin));
    const tickText = tickVals.map(formatPaceTick);

    const validHr = series.hr_bpm.filter((v) => v !== null);
    const hrMin = validHr.length ? Math.max(80, Math.min(...validHr) - 10) : 110;
    const hrMax = validHr.length ? Math.min(210, Math.max(...validHr) + 10) : 180;

    const traces = [
      {
        x: series.dist_km,
        y: series.pace_min_km,
        customdata: series.pace_str,
        name: "Tempo",
        type: "scatter",
        mode: "lines",
        line: { color: COLORS.cyan, width: 2.2 },
        fill: "tozeroy",
        fillcolor: "rgba(56, 189, 248, 0.06)",
        hovertemplate: "<b>%{x:.2f} km</b><br>Tempo: %{customdata}<extra></extra>",
      },
    ];
    if (validHr.length) {
      traces.push({
        x: series.dist_km,
        y: series.hr_bpm,
        name: "Nabız",
        type: "scatter",
        mode: "lines",
        yaxis: "y2",
        line: { color: COLORS.red, width: 2.2 },
        hovertemplate: "<b>%{x:.2f} km</b><br>Nabız: %{y:.0f} bpm<extra></extra>",
      });
    }

    const shapes = validHr.length
      ? [{
          type: "rect", xref: "paper", yref: "y2", x0: 0, x1: 1,
          y0: s.target_hr_min, y1: s.target_hr_max,
          fillcolor: "rgba(29, 185, 84, 0.11)", line: { width: 0 },
        }]
      : [];

    Plotly.newPlot(plotEl, traces, {
      paper_bgcolor: COLORS.bgPanel,
      plot_bgcolor: COLORS.bgPanel,
      margin: { l: 48, r: 48, t: 18, b: 36 },
      hovermode: "x unified",
      hoverlabel: { bgcolor: "#1A1A24", bordercolor: COLORS.border, font: { color: COLORS.text, size: 12 } },
      legend: { orientation: "h", x: 0, y: 1.09, font: { color: COLORS.text, size: 11 } },
      shapes,
      xaxis: { title: { text: "Mesafe (km)", font: { size: 11, color: COLORS.muted } }, gridcolor: COLORS.grid, tickfont: { size: 11, color: COLORS.muted }, zeroline: false },
      yaxis: { title: { text: "Tempo", font: { size: 11, color: COLORS.cyan } }, range: [pMax, pMin], tickvals: tickVals, ticktext: tickText, gridcolor: COLORS.grid, tickfont: { size: 11, color: COLORS.muted }, zeroline: false },
      yaxis2: { title: { text: "Nabız (bpm)", font: { size: 11, color: COLORS.red } }, overlaying: "y", side: "right", range: [hrMin, hrMax], showgrid: false, tickfont: { size: 11, color: COLORS.muted }, zeroline: false },
    }, { responsive: true, displayModeBar: false });
  } else if (state.telemetryTab === "power_cad") {
    const traces = [];
    if (series.power_w.some((v) => v !== null)) {
      traces.push({
        x: series.dist_km, y: series.power_w, name: "Koşu Gücü (W)", type: "scatter", mode: "lines",
        line: { color: COLORS.orange, width: 2.2 }, fill: "tozeroy", fillcolor: "rgba(252, 76, 2, 0.08)",
        hovertemplate: "<b>%{x:.2f} km</b><br>Güç: %{y:.0f} W<extra></extra>",
      });
    }
    if (series.cadence_spm.some((v) => v !== null)) {
      traces.push({
        x: series.dist_km, y: series.cadence_spm, name: "Kadans (spm)", type: "scatter", mode: "lines", yaxis: "y2",
        line: { color: COLORS.green, width: 2.0 },
        hovertemplate: "<b>%{x:.2f} km</b><br>Kadans: %{y:.0f} spm<extra></extra>",
      });
    }
    Plotly.newPlot(plotEl, traces, {
      paper_bgcolor: COLORS.bgPanel, plot_bgcolor: COLORS.bgPanel, margin: { l: 48, r: 48, t: 18, b: 36 },
      hovermode: "x unified",
      hoverlabel: { bgcolor: "#1A1A24", bordercolor: COLORS.border, font: { color: COLORS.text, size: 12 } },
      legend: { orientation: "h", x: 0, y: 1.09, font: { color: COLORS.text, size: 11 } },
      xaxis: { title: { text: "Mesafe (km)", font: { size: 11, color: COLORS.muted } }, gridcolor: COLORS.grid, tickfont: { size: 11, color: COLORS.muted } },
      yaxis: { title: { text: "Güç (W)", font: { size: 11, color: COLORS.orange } }, gridcolor: COLORS.grid, tickfont: { size: 11, color: COLORS.muted } },
      yaxis2: { title: { text: "Kadans (spm)", font: { size: 11, color: COLORS.green } }, overlaying: "y", side: "right", showgrid: false, tickfont: { size: 11, color: COLORS.muted } },
    }, { responsive: true, displayModeBar: false });
  } else {
    const traces = [];
    if ((series.gct_ms || []).some((v) => v !== null)) {
      traces.push({
        x: series.dist_km, y: series.gct_ms, name: "Zemin Temas (ms)", type: "scatter", mode: "lines",
        line: { color: COLORS.amber, width: 2.2 },
        hovertemplate: "<b>%{x:.2f} km</b><br>GCT: %{y:.0f} ms<extra></extra>",
      });
    }
    if ((series.stride_m || []).some((v) => v !== null)) {
      traces.push({
        x: series.dist_km, y: series.stride_m, name: "Adım Uzunluğu (m)", type: "scatter", mode: "lines", yaxis: "y2",
        line: { color: COLORS.cyan, width: 2.1 },
        hovertemplate: "<b>%{x:.2f} km</b><br>Adım: %{y:.2f} m<extra></extra>",
      });
    }
    if ((series.vo_cm || []).some((v) => v !== null)) {
      traces.push({
        x: series.dist_km, y: series.vo_cm, name: "Dikey Salınım (cm)", type: "scatter", mode: "lines", yaxis: "y2",
        line: { color: COLORS.violet, width: 1.8, dash: "dot" },
        hovertemplate: "<b>%{x:.2f} km</b><br>Salınım: %{y:.1f} cm<extra></extra>",
      });
    }
    Plotly.newPlot(plotEl, traces, {
      paper_bgcolor: COLORS.bgPanel, plot_bgcolor: COLORS.bgPanel, margin: { l: 48, r: 48, t: 18, b: 36 },
      hovermode: "x unified",
      hoverlabel: { bgcolor: "#1A1A24", bordercolor: COLORS.border, font: { color: COLORS.text, size: 12 } },
      legend: { orientation: "h", x: 0, y: 1.09, font: { color: COLORS.text, size: 11 } },
      xaxis: { title: { text: "Mesafe (km)", font: { size: 11, color: COLORS.muted } }, gridcolor: COLORS.grid, tickfont: { size: 11, color: COLORS.muted } },
      yaxis: { title: { text: "GCT (ms)", font: { size: 11, color: COLORS.amber } }, gridcolor: COLORS.grid, tickfont: { size: 11, color: COLORS.muted } },
      yaxis2: { title: { text: "Adım (m) / Salınım (cm)", font: { size: 11, color: COLORS.cyan } }, overlaying: "y", side: "right", showgrid: false, tickfont: { size: 11, color: COLORS.muted } },
    }, { responsive: true, displayModeBar: false });
  }
}

function renderMapChart() {
  if (!state.analysis || state.analysis.is_manual) return;
  const { route } = state.analysis;
  const plotEl = $("chart-map");

  if (!route || !route.lat || !route.lat.length) {
    Plotly.purge(plotEl);
    plotEl.innerHTML = `<div style="height:100%;display:grid;place-items:center;color:${COLORS.muted};font-size:0.84rem;">Bu dosyada GPS koordinatı yok.</div>`;
    return;
  }

  const latAvg = route.lat.reduce((a, b) => a + b, 0) / route.lat.length;
  const lonAvg = route.lon.reduce((a, b) => a + b, 0) / route.lon.length;
  const latSpan = Math.max(...route.lat) - Math.min(...route.lat);
  const lonSpan = Math.max(...route.lon) - Math.min(...route.lon);
  const zoom = Math.min(16, Math.max(10.5, 14.8 - Math.log2(Math.max(latSpan, lonSpan, 0.002) / 0.004)));

  const useHr = state.mapMode === "hr" && route.hr_bpm.some((v) => v !== null);
  const colorVals = useHr ? route.hr_bpm : route.pace_min_km;
  const colorscale = useHr
    ? [[0, "#38BDF8"], [0.5, "#1DB954"], [0.8, "#F59E0B"], [1, "#FF3B5C"]]
    : [[0, "#1DB954"], [0.5, "#38BDF8"], [1, "#FC4C02"]];

  Plotly.newPlot(plotEl, [
    {
      type: "scattermap", lat: route.lat, lon: route.lon, mode: "markers",
      marker: {
        size: 5, color: colorVals, colorscale, showscale: true,
        colorbar: {
          title: { text: useHr ? "bpm" : "dk/km", font: { size: 10, color: COLORS.muted } },
          thickness: 9, len: 0.55, tickfont: { size: 10, color: COLORS.muted },
          bgcolor: "rgba(17,17,22,0.75)", x: 0.98, xanchor: "right",
        },
      },
      hovertemplate: useHr ? "Nabız: %{marker.color:.0f} bpm<extra></extra>" : "Tempo: %{marker.color:.2f} dk/km<extra></extra>",
    },
    {
      type: "scattermap", lat: [route.lat[0]], lon: [route.lon[0]], mode: "markers",
      marker: { size: 10, color: COLORS.green }, hovertemplate: "<b>Başlangıç</b><extra></extra>",
    },
  ], {
    paper_bgcolor: COLORS.bgPanel, margin: { l: 0, r: 0, t: 0, b: 0 }, showlegend: false,
    map: { style: "carto-darkmatter", center: { lat: latAvg, lon: lonAvg }, zoom },
  }, { responsive: true, displayModeBar: false });
}

function renderSplits(splits) {
  const plotEl = $("chart-splits");
  const tbody = $("splits-tbody");
  if (!splits.length) {
    Plotly.purge(plotEl);
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:${COLORS.muted};">Split verisi yok.</td></tr>`;
    return;
  }

  const labels = splits.map((s) => `${s.km_label} km`);
  const barColors = splits.map((s) => (s.pace_delta_sec !== null && s.pace_delta_sec <= 0 ? COLORS.green : COLORS.orange));
  const paceVals = splits.map((s) => s.pace_min_km);
  const hrVals = splits.map((s) => s.avg_hr);
  const validHr = hrVals.filter((v) => v !== null);

  const traces = [{
    x: labels, y: paceVals, type: "bar", name: "Tempo",
    marker: { color: barColors, opacity: 0.88 },
    text: splits.map((s) => s.pace_str.replace(" /km", "")),
    textposition: "outside", textfont: { size: 10, color: COLORS.text },
    hovertemplate: "<b>%{x}</b><br>Tempo: %{text} /km<extra></extra>",
  }];

  if (validHr.length) {
    traces.push({
      x: labels, y: hrVals, type: "scatter", mode: "lines+markers", yaxis: "y2", name: "Ort. Nabız",
      line: { color: COLORS.red, width: 2.2 }, marker: { size: 6, color: COLORS.red },
      hovertemplate: "<b>%{x}</b><br>Ort. Nabız: %{y:.0f} bpm<extra></extra>",
    });
  }

  Plotly.newPlot(plotEl, traces, {
    paper_bgcolor: COLORS.bgPanel, plot_bgcolor: COLORS.bgPanel, margin: { l: 12, r: 42, t: 22, b: 28 },
    bargap: 0.34, legend: { orientation: "h", x: 0, y: 1.12, font: { color: COLORS.text, size: 11 } },
    xaxis: { tickfont: { size: 11, color: COLORS.muted } },
    yaxis: { range: [Math.max(2.5, Math.min(...paceVals) - 0.5), Math.max(...paceVals) + 0.8], showticklabels: false, gridcolor: COLORS.grid },
    yaxis2: {
      overlaying: "y", side: "right", showgrid: false,
      range: validHr.length ? [Math.max(80, Math.min(...validHr) - 15), Math.min(210, Math.max(...validHr) + 10)] : [100, 180],
      tickfont: { size: 10, color: COLORS.muted },
    },
  }, { responsive: true, displayModeBar: false });

  tbody.innerHTML = splits.map((s) => {
    const deltaStr = s.pace_delta_sec !== null ? `${s.pace_delta_sec > 0 ? "+" : ""}${Math.round(s.pace_delta_sec)} sn` : "—";
    const deltaCls = s.pace_delta_sec !== null ? (s.pace_delta_sec <= 0 ? "delta-fast" : "delta-slow") : "";
    const elevSign = s.elev_change_m > 0 ? "+" : "";
    return `
      <tr>
        <td><strong>${s.km_label}</strong></td>
        <td>${Number(s.distance_km).toFixed(2)} km</td>
        <td>${s.pace_str}</td>
        <td class="${deltaCls}">${deltaStr}</td>
        <td>${s.avg_hr !== null ? `${Math.round(s.avg_hr)} bpm` : "—"}</td>
        <td>${s.avg_cadence !== null ? `${Math.round(s.avg_cadence)} spm` : "—"}</td>
        <td>${s.avg_power !== null ? `${Math.round(s.avg_power)} W` : "—"}</td>
        <td>${elevSign}${Number(s.elev_change_m).toFixed(1)} m</td>
      </tr>
    `;
  }).join("");
}

function renderZones(zones) {
  $("zones-maxhr-tag").textContent = `Maks ${state.settings.max_hr} bpm`;
  const container = $("zones-container");
  if (!zones.length) {
    container.innerHTML = `<div class="note-text">Bu dosyada kalp atış hızı verisi bulunamadı.</div>`;
    return;
  }
  container.innerHTML = zones.map((z) => {
    const width = z.pct > 0 ? Math.max(1.5, z.pct) : 0;
    return `
      <div>
        <div class="zone-header">
          <span><strong style="color:${z.color};">${z.zone}</strong> · ${z.label} <span style="color:${COLORS.muted};">(${z.bpm_range})</span></span>
          <span><strong>${z.time_str}</strong> <span style="color:${COLORS.muted};">(${Number(z.pct).toFixed(1)}%)</span></span>
        </div>
        <div class="zone-bar-bg"><div class="zone-bar-fill" style="width:${width}%;background:${z.color};"></div></div>
      </div>
    `;
  }).join("");
}

function renderDriftCard(drift) {
  const badge = $("drift-badge");
  const body = $("drift-body");
  if (!drift || !drift.valid) {
    badge.textContent = "Veri Yok";
    badge.style.background = "#22222C";
    badge.style.color = COLORS.muted;
    body.innerHTML = `<div class="note-text">${drift?.reason || "Hesaplanamadı."}</div>`;
    return;
  }
  badge.textContent = drift.status;
  badge.style.background = `${drift.status_color}22`;
  badge.style.color = drift.status_color;
  badge.style.border = `1px solid ${drift.status_color}55`;
  const sign = drift.decoupling_pct >= 0 ? "+" : "";
  body.innerHTML = `
    <div class="drift-big" style="color:${drift.status_color};">${sign}${Number(drift.decoupling_pct).toFixed(2)}%</div>
    <div class="half-grid">
      <div class="half-box">
        <div class="half-title">1. Yarı</div>
        <div class="half-metric">${drift.first_half_pace_str}</div>
        <div class="half-detail">Nabız: ${drift.first_half_hr} bpm · EF: ${drift.ef_first}</div>
      </div>
      <div class="half-box">
        <div class="half-title">2. Yarı</div>
        <div class="half-metric">${drift.second_half_pace_str}</div>
        <div class="half-detail">Nabız: ${drift.second_half_hr} bpm · EF: ${drift.ef_second}</div>
      </div>
    </div>
    <div class="note-text">
      ${drift.interpretation}<br/>
      <span style="font-size:0.72rem;color:#6E6E78;">* İlk ${Math.round((drift.warmup_excluded_sec || 0) / 60)} dk ısınma hariç tutuldu. EF = m/dk ÷ nabız.</span>
    </div>
  `;
}

/* --- BİRLEŞİK İLERLEME & TRENDLER (LABORATUVAR) --- */
function formatHMS(totalSec) {
  const sec = Math.round(totalSec);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${m}:${String(s).padStart(2, "0")}`;
}

function renderHmStrategyTable() {
  const tbody = $("hm-strategy-tbody");
  if (!tbody) return;
  const targetMin = Number($("hm-target-select").value || 155);
  const mode = $("hm-pacing-select").value || "negative";
  const totalSec = targetMin * 60;
  const basePaceSec = totalSec / 24.0;

  // Segmentler: 0-5K, 5-10K, 10-15K, 15-20K, 20-24K
  const segments = [
    { label: "5 km", km: 5.0, factor: mode === "negative" ? 1.022 : 1.0 },
    { label: "10 km", km: 5.0, factor: mode === "negative" ? 1.010 : 1.0 },
    { label: "15 km", km: 5.0, factor: mode === "negative" ? 0.996 : 1.0 },
    { label: "20 km", km: 5.0, factor: mode === "negative" ? 0.982 : 1.0 },
    { label: "24 km (Finiş)", km: 4.0, factor: mode === "negative" ? 0.968 : 1.0 },
  ];

  // Toplam sürenin tam hedefe oturması için normalize et
  const rawSum = segments.reduce((acc, seg) => acc + seg.km * basePaceSec * seg.factor, 0);
  const scale = totalSec / rawSum;

  let cumSec = 0;
  tbody.innerHTML = segments.map((seg, idx) => {
    const segPaceSec = basePaceSec * seg.factor * scale;
    cumSec += segPaceSec * seg.km;
    const isLast = idx === segments.length - 1;
    return `
      <tr class="${isLast ? "race-row-hm" : ""}">
        <td><strong>${seg.label}</strong></td>
        <td style="color:${isLast ? COLORS.orange : COLORS.cyan};">${formatPaceTick(segPaceSec / 60)} /km</td>
        <td><strong>${formatHMS(cumSec)}</strong></td>
      </tr>
    `;
  }).join("");
}

async function loadAndRenderTrends() {
  const res = await window.pywebview.api.get_trends();
  if (!res) return;
  const { totals, aerobic_summary, weekly, records, entries } = res;
  const s = state.settings;

  $("t-kpi-count").textContent = String(totals.total_runs);
  $("t-kpi-sources").textContent = `${totals.file_count} GPX/FIT · ${totals.manual_count} Manuel`;
  $("t-kpi-dist").textContent = Number(totals.total_distance_km).toFixed(2);
  $("t-kpi-dur").textContent = `Toplam süre: ${totals.total_duration_str}`;
  $("t-kpi-pace").textContent = (totals.avg_pace_str || "--:--").replace(" /km", "");
  $("t-kpi-hr").textContent = totals.avg_hr ? `${Math.round(totals.avg_hr)} bpm` : "—";
  $("t-kpi-cad").textContent = totals.avg_cadence ? `Ort. Kadans: ${Math.round(totals.avg_cadence)} spm` : "Ort. Kadans: —";
  $("t-kpi-band").textContent = totals.band_compliance_pct !== null ? `%${totals.band_compliance_pct}` : "—";
  $("t-kpi-band-sub").textContent = `${s.target_hr_min}–${s.target_hr_max} bpm hedef bandı`;

  const dates = entries.map((e) => e.date);
  const badges = entries.map((e) => e.badge);
  const baseLayout = {
    paper_bgcolor: COLORS.bgPanel,
    plot_bgcolor: COLORS.bgPanel,
    margin: { l: 46, r: 42, t: 16, b: 34 },
    hoverlabel: { bgcolor: "#1A1A24", bordercolor: COLORS.border, font: { color: COLORS.text, size: 12 } },
    xaxis: { type: "category", tickfont: { size: 11, color: COLORS.muted }, gridcolor: COLORS.grid },
  };

  // 1. Haftalık Hacim (km)
  Plotly.newPlot("chart-trend-weekly", [{
    x: (weekly || []).map((w) => w.label),
    y: (weekly || []).map((w) => w.distance_km),
    customdata: (weekly || []).map((w) => w.runs),
    type: "bar",
    marker: { color: COLORS.orange, opacity: 0.9 },
    text: (weekly || []).map((w) => `${w.distance_km.toFixed(1)} km`),
    textposition: "outside",
    textfont: { size: 10, color: COLORS.text },
    hovertemplate: "<b>%{x}</b><br>Hacim: %{y:.2f} km (%{customdata} koşu)<extra></extra>",
  }], {
    ...baseLayout,
    margin: { l: 42, r: 16, t: 22, b: 34 },
    bargap: 0.42,
    yaxis: { gridcolor: COLORS.grid, tickfont: { size: 11, color: COLORS.muted }, title: { text: "km", font: { size: 10, color: COLORS.muted } } },
  }, { responsive: true, displayModeBar: false });

  // 2. Aerobik Verimlilik Scatter (X = Tempo, Y = Nabız)
  const scatterPts = entries.filter((e) => e.avg_pace_min_km && e.avg_hr);
  const scPace = scatterPts.map((e) => e.avg_pace_min_km);
  const scHr = scatterPts.map((e) => e.avg_hr);
  const scPMin = scPace.length ? Math.max(2.5, Math.min(...scPace) - 0.5) : 4.5;
  const scPMax = scPace.length ? Math.min(13.0, Math.max(...scPace) + 0.5) : 8.5;
  const scTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => scPMin + t * (scPMax - scPMin));
  const scHrMin = scHr.length ? Math.max(95, Math.min(...scHr, s.target_hr_min) - 10) : 120;
  const scHrMax = scHr.length ? Math.min(205, Math.max(...scHr, s.target_hr_max) + 10) : 180;

  Plotly.newPlot("chart-trend-scatter", [{
    x: scPace,
    y: scHr,
    text: scatterPts.map((e) => `${e.date} (${e.badge})<br>${e.distance_km} km · ${e.avg_pace_str}<br>EF: ${e.ef ?? "—"}`),
    type: "scatter",
    mode: "markers+text",
    textposition: "top center",
    textfont: { size: 9, color: COLORS.muted },
    marker: {
      size: scatterPts.map((e) => Math.max(10, Math.min(24, e.distance_km * 2.2))),
      color: scatterPts.map((e) => (e.source === "manual" ? COLORS.violet : COLORS.cyan)),
      line: { width: 1.5, color: "#09090B" },
    },
    hovertemplate: "%{text}<extra></extra>",
  }], {
    paper_bgcolor: COLORS.bgPanel,
    plot_bgcolor: COLORS.bgPanel,
    margin: { l: 46, r: 16, t: 16, b: 36 },
    hoverlabel: { bgcolor: "#1A1A24", bordercolor: COLORS.border, font: { color: COLORS.text, size: 12 } },
    shapes: [{
      type: "rect", xref: "paper", yref: "y", x0: 0, x1: 1,
      y0: s.target_hr_min, y1: s.target_hr_max,
      fillcolor: "rgba(29, 185, 84, 0.11)", line: { width: 0 },
    }],
    xaxis: {
      title: { text: "Tempo (dk/km)", font: { size: 10, color: COLORS.muted } },
      range: [scPMin, scPMax],
      tickvals: scTicks,
      ticktext: scTicks.map(formatPaceTick),
      gridcolor: COLORS.grid,
      tickfont: { size: 10, color: COLORS.muted },
    },
    yaxis: {
      title: { text: "Nabız (bpm)", font: { size: 10, color: COLORS.muted } },
      range: [scHrMin, scHrMax],
      gridcolor: COLORS.grid,
      tickfont: { size: 10, color: COLORS.muted },
    },
  }, { responsive: true, displayModeBar: false });

  // 3. Mesafe & Tempo Birleşik Trend
  const paceVals = entries.map((e) => e.avg_pace_min_km).filter((v) => v !== null);
  const pMin = paceVals.length ? Math.max(2.5, Math.min(...paceVals) - 0.5) : 4.0;
  const pMax = paceVals.length ? Math.min(14.0, Math.max(...paceVals) + 0.5) : 9.0;
  const pTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => pMin + t * (pMax - pMin));

  Plotly.newPlot("chart-trend-dist", [
    {
      x: dates,
      y: entries.map((e) => e.distance_km),
      customdata: badges,
      name: "Mesafe (km)",
      type: "bar",
      marker: { color: entries.map((e) => (e.source === "manual" ? COLORS.violet : COLORS.orange)), opacity: 0.75 },
      hovertemplate: "<b>%{x}</b> (%{customdata})<br>Mesafe: %{y:.2f} km<extra></extra>",
    },
    {
      x: dates,
      y: entries.map((e) => e.avg_pace_min_km),
      customdata: entries.map((e) => e.avg_pace_str),
      name: "Tempo",
      type: "scatter",
      mode: "lines+markers",
      yaxis: "y2",
      line: { color: COLORS.cyan, width: 2.3 },
      marker: { size: 7, color: COLORS.cyan },
      hovertemplate: "<b>%{x}</b><br>Tempo: %{customdata}<extra></extra>",
    },
  ], {
    ...baseLayout,
    bargap: 0.45,
    legend: { orientation: "h", x: 0, y: 1.13, font: { color: COLORS.text, size: 11 } },
    yaxis: { gridcolor: COLORS.grid, tickfont: { size: 10, color: COLORS.muted }, title: { text: "km", font: { size: 10, color: COLORS.muted } } },
    yaxis2: {
      overlaying: "y", side: "right", showgrid: false,
      range: [pMax, pMin], tickvals: pTicks, ticktext: pTicks.map(formatPaceTick),
      tickfont: { size: 10, color: COLORS.cyan },
    },
  }, { responsive: true, displayModeBar: false });

  // 4. Nabız & Kadans Birleşik Trend
  const hrVals = entries.map((e) => e.avg_hr).filter((v) => v !== null);
  const hrMin = hrVals.length ? Math.max(90, Math.min(...hrVals, s.target_hr_min) - 10) : 120;
  const hrMax = hrVals.length ? Math.min(205, Math.max(...hrVals, s.target_hr_max) + 10) : 180;

  Plotly.newPlot("chart-trend-hr", [
    {
      x: dates,
      y: entries.map((e) => e.avg_hr),
      name: "Ort. Nabız (bpm)",
      type: "scatter",
      mode: "lines+markers",
      line: { color: COLORS.red, width: 2.3 },
      marker: { size: 7, color: COLORS.red },
      hovertemplate: "<b>%{x}</b><br>Nabız: %{y:.0f} bpm<extra></extra>",
    },
    {
      x: dates,
      y: entries.map((e) => e.cadence),
      name: "Kadans (spm)",
      type: "scatter",
      mode: "lines+markers",
      yaxis: "y2",
      line: { color: COLORS.green, width: 2.1, dash: "dot" },
      marker: { size: 7, color: COLORS.green },
      hovertemplate: "<b>%{x}</b><br>Kadans: %{y:.0f} spm<extra></extra>",
    },
  ], {
    ...baseLayout,
    legend: { orientation: "h", x: 0, y: 1.13, font: { color: COLORS.text, size: 11 } },
    shapes: [{
      type: "rect", xref: "paper", yref: "y", x0: 0, x1: 1,
      y0: s.target_hr_min, y1: s.target_hr_max,
      fillcolor: "rgba(29, 185, 84, 0.11)", line: { width: 0 },
    }],
    yaxis: { range: [hrMin, hrMax], gridcolor: COLORS.grid, tickfont: { size: 10, color: COLORS.red } },
    yaxis2: { overlaying: "y", side: "right", showgrid: false, tickfont: { size: 10, color: COLORS.green } },
  }, { responsive: true, displayModeBar: false });

  // 5. 145 bpm Aerobik Verimlilik (EF & Eşdeğer Tempo) Takibi
  const efEntries = entries.filter((e) => e.ef !== null && e.pace_at_target_hr !== null);
  const efTag = $("aerobic-145-tag");
  if (efTag && aerobic_summary) {
    const deltaPart = aerobic_summary.ef_delta_pct !== null
      ? ` · Değişim: ${aerobic_summary.ef_delta_pct >= 0 ? "+" : ""}${aerobic_summary.ef_delta_pct}%`
      : "";
    efTag.textContent = aerobic_summary.latest_ef
      ? `Son EF: ${Number(aerobic_summary.latest_ef).toFixed(3)} · ${aerobic_summary.target_hr_center} bpm Eşdeğer: ${aerobic_summary.latest_eq_pace_str}${deltaPart}`
      : "Nabız ve tempo verisi olan koşular eklendikçe oluşur";
  }

  const eqPaceVals = efEntries.map((e) => e.pace_at_target_hr);
  const eqPMin = eqPaceVals.length ? Math.max(3.0, Math.min(...eqPaceVals) - 0.4) : 5.0;
  const eqPMax = eqPaceVals.length ? Math.min(13.0, Math.max(...eqPaceVals) + 0.4) : 9.0;
  const eqTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => eqPMin + t * (eqPMax - eqPMin));

  Plotly.newPlot("chart-trend-ef145", [
    {
      x: efEntries.map((e) => e.date),
      y: efEntries.map((e) => e.ef),
      name: "Aerobik Verimlilik (EF ↑ iyi)",
      type: "scatter",
      mode: "lines+markers",
      line: { color: COLORS.green, width: 2.4 },
      marker: {
        size: efEntries.map((e) => (e.in_target_band ? 11 : 7)),
        color: efEntries.map((e) => (e.in_target_band ? COLORS.green : "#64748B")),
        line: { width: 1.5, color: "#09090B" },
      },
      customdata: efEntries.map((e) => `${Math.round(e.avg_hr)} bpm${e.in_target_band ? " · Hedef Bant" : ""}`),
      hovertemplate: "<b>%{x}</b> (%{customdata})<br>EF: %{y:.3f}<extra></extra>",
    },
    {
      x: efEntries.map((e) => e.date),
      y: efEntries.map((e) => e.pace_at_target_hr),
      customdata: efEntries.map((e) => e.pace_at_target_hr_str),
      name: `${aerobic_summary ? aerobic_summary.target_hr_center : 145} bpm Eşdeğer Tempo`,
      type: "scatter",
      mode: "lines+markers",
      yaxis: "y2",
      line: { color: COLORS.cyan, width: 2.0, dash: "dot" },
      marker: { size: 6, color: COLORS.cyan },
      hovertemplate: "<b>%{x}</b><br>Eşdeğer Tempo: %{customdata}<extra></extra>",
    },
  ], {
    ...baseLayout,
    legend: { orientation: "h", x: 0, y: 1.13, font: { color: COLORS.text, size: 11 } },
    yaxis: { gridcolor: COLORS.grid, tickfont: { size: 10, color: COLORS.green }, title: { text: "EF (m/dk ÷ bpm)", font: { size: 10, color: COLORS.green } } },
    yaxis2: {
      overlaying: "y", side: "right", showgrid: false,
      range: [eqPMax, eqPMin], tickvals: eqTicks, ticktext: eqTicks.map(formatPaceTick),
      tickfont: { size: 10, color: COLORS.cyan },
    },
  }, { responsive: true, displayModeBar: false });

  // Kişisel Rekorlar (PR) tablosu
  const prBody = $("pr-tbody");
  if (!records || !records.length) {
    prBody.innerHTML = `<tr><td colspan="3" style="text-align:center;color:${COLORS.muted};">Henüz kayıt yok.</td></tr>`;
  } else {
    prBody.innerHTML = records.map((rec) => `
      <tr>
        <td><strong>${rec.metric}</strong></td>
        <td style="color:${COLORS.orange};font-weight:700;">${rec.value}</td>
        <td style="color:${COLORS.muted};">${rec.detail}</td>
      </tr>
    `).join("");
  }

  // 21.1K Yarış Split Strateji Tablosu
  renderHmStrategyTable();

  // Birleşik Tablo (en yeni üstte)
  const tbody = $("trends-tbody");
  if (!entries.length) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;color:${COLORS.muted};">Henüz kayıt yok.</td></tr>`;
    return;
  }

  tbody.innerHTML = [...entries].reverse().map((e) => {
    const badgeCls = e.source === "manual" ? "ext-badge ext-badge-manual" : "ext-badge";
    return `
      <tr class="clickable-row" data-key="${e.key.replace(/"/g, "&quot;")}">
        <td><strong>${e.date}</strong></td>
        <td><span class="${badgeCls}">${e.badge}</span></td>
        <td>${Number(e.distance_km).toFixed(2)} km</td>
        <td>${e.duration_str}</td>
        <td>${e.avg_pace_str}</td>
        <td>${e.avg_hr !== null ? `${Math.round(e.avg_hr)} bpm` : "—"}</td>
        <td>${e.cadence !== null ? `${Math.round(e.cadence)} spm` : "—"}</td>
        <td>${e.ef !== null ? Number(e.ef).toFixed(3) : "—"}</td>
      </tr>
    `;
  }).join("");

  tbody.querySelectorAll("tr.clickable-row").forEach((tr) => {
    tr.addEventListener("click", () => {
      state.activeKey = tr.getAttribute("data-key");
      highlightActiveRun();
      setMainView("detail");
      loadAndRenderActiveRun();
    });
  });
}

/* --- İKİ KOŞU KARŞILAŞTIRMA (A vs B) --- */
function populateCompareSelectors() {
  const selA = $("compare-select-a");
  const selB = $("compare-select-b");
  if (!selA || !selB) return;

  if (state.runs.length < 2) {
    $("compare-empty").classList.remove("hidden");
    $("compare-content").classList.add("hidden");
    selA.innerHTML = "";
    selB.innerHTML = "";
    return;
  }

  $("compare-empty").classList.add("hidden");
  $("compare-content").classList.remove("hidden");

  const optsHtml = state.runs
    .map((r) => {
      const safeKey = r.key.replace(/"/g, "&quot;");
      return `<option value="${safeKey}">${r.date_iso} · ${r.title} (${r.badge})</option>`;
    })
    .join("");

  selA.innerHTML = optsHtml;
  selB.innerHTML = optsHtml;

  const validKeys = new Set(state.runs.map((r) => r.key));
  if (!state.compareKeyB || !validKeys.has(state.compareKeyB)) {
    state.compareKeyB = state.runs[0].key; // En yeni
  }
  if (!state.compareKeyA || !validKeys.has(state.compareKeyA) || state.compareKeyA === state.compareKeyB) {
    state.compareKeyA = state.runs.find((r) => r.key !== state.compareKeyB)?.key || state.runs[1].key;
  }

  selA.value = state.compareKeyA;
  selB.value = state.compareKeyB;
}

async function loadAndRenderCompare() {
  if (state.runs.length < 2 || !state.compareKeyA || !state.compareKeyB) return;
  const res = await window.pywebview.api.compare_runs(
    state.compareKeyA,
    state.compareKeyB,
    state.settings.warmup_min
  );
  if (!res || !res.ok) {
    showToast(res?.error || "Koşular karşılaştırılamadı.");
    return;
  }

  const { run_a: a, run_b: b, deltas: d, split_comparison: splits } = res;
  const s = state.settings;

  // 1. KPI Fark Kartları
  const setDeltaCard = (elId, text, color) => {
    const el = $(elId);
    el.textContent = text;
    el.style.color = color || COLORS.text;
  };

  if (d.distance_km !== null) {
    const sign = d.distance_km > 0 ? "+" : "";
    setDeltaCard("c-kpi-dist", `${sign}${d.distance_km.toFixed(2)} km`, d.distance_km >= 0 ? COLORS.green : COLORS.orange);
  } else {
    setDeltaCard("c-kpi-dist", "—", COLORS.muted);
  }
  $("c-kpi-dist-sub").textContent = `A: ${a.distance_km.toFixed(2)} km → B: ${b.distance_km.toFixed(2)} km`;

  if (d.pace_sec !== null) {
    const sign = d.pace_sec > 0 ? "+" : "";
    // Negatif saniye = B daha hızlı = yeşil
    setDeltaCard("c-kpi-pace", `${sign}${Math.round(d.pace_sec)} sn/km`, d.pace_sec <= 0 ? COLORS.green : COLORS.orange);
  } else {
    setDeltaCard("c-kpi-pace", "—", COLORS.muted);
  }
  $("c-kpi-pace-sub").textContent = `A: ${a.avg_pace_str} → B: ${b.avg_pace_str}`;

  if (d.hr_bpm !== null) {
    const sign = d.hr_bpm > 0 ? "+" : "";
    // Negatif bpm = daha düşük nabız = yeşil
    setDeltaCard("c-kpi-hr", `${sign}${d.hr_bpm.toFixed(1)} bpm`, d.hr_bpm <= 0 ? COLORS.green : COLORS.red);
  } else {
    setDeltaCard("c-kpi-hr", "—", COLORS.muted);
  }
  $("c-kpi-hr-sub").textContent = `A: ${a.avg_hr ? Math.round(a.avg_hr) : "—"} → B: ${b.avg_hr ? Math.round(b.avg_hr) : "—"} bpm`;

  if (d.ef !== null) {
    const sign = d.ef > 0 ? "+" : "";
    // Pozitif EF = daha verimli = yeşil
    setDeltaCard("c-kpi-ef", `${sign}${d.ef.toFixed(3)}`, d.ef >= 0 ? COLORS.green : COLORS.orange);
  } else {
    setDeltaCard("c-kpi-ef", "—", COLORS.muted);
  }
  $("c-kpi-ef-sub").textContent = `A: ${a.ef ?? "—"} → B: ${b.ef ?? "—"}`;

  if (d.decoupling_pct !== null) {
    const sign = d.decoupling_pct > 0 ? "+" : "";
    setDeltaCard("c-kpi-drift", `${sign}${d.decoupling_pct.toFixed(2)}%`, d.decoupling_pct <= 0 ? COLORS.green : COLORS.orange);
    $("c-kpi-drift-sub").textContent = `A: ${a.drift.decoupling_pct.toFixed(1)}% → B: ${b.drift.decoupling_pct.toFixed(1)}%`;
  } else {
    setDeltaCard("c-kpi-drift", "—", COLORS.muted);
    $("c-kpi-drift-sub").textContent = "Sadece GPX/FIT çiftlerinde";
  }

  // 2. Üst Üste Tempo Eğrisi
  const paceEl = $("chart-compare-pace");
  const hrEl = $("chart-compare-hr");
  const baseLayout = {
    paper_bgcolor: COLORS.bgPanel,
    plot_bgcolor: COLORS.bgPanel,
    margin: { l: 48, r: 16, t: 18, b: 36 },
    hovermode: "x unified",
    hoverlabel: { bgcolor: "#1A1A24", bordercolor: COLORS.border, font: { color: COLORS.text, size: 12 } },
    legend: { orientation: "h", x: 0, y: 1.13, font: { color: COLORS.text, size: 11 } },
    xaxis: { title: { text: "Mesafe (km)", font: { size: 10, color: COLORS.muted } }, gridcolor: COLORS.grid, tickfont: { size: 10, color: COLORS.muted } },
  };

  if (a.series || b.series) {
    const paceTraces = [];
    const hrTraces = [];
    const allPaces = [];
    const allHrs = [];

    if (a.series) {
      paceTraces.push({
        x: a.series.dist_km, y: a.series.pace_min_km, customdata: a.series.pace_str,
        name: `A (${a.date})`, type: "scatter", mode: "lines",
        line: { color: COLORS.cyan, width: 2.0, dash: "dot" },
        hovertemplate: "<b>A %{x:.2f} km</b>: %{customdata}<extra></extra>",
      });
      allPaces.push(...a.series.pace_min_km.filter((v) => v !== null && v > 2.5 && v < 12));
      if (a.series.hr_bpm.some((v) => v !== null)) {
        hrTraces.push({
          x: a.series.dist_km, y: a.series.hr_bpm,
          name: `A (${a.date})`, type: "scatter", mode: "lines",
          line: { color: COLORS.cyan, width: 2.0, dash: "dot" },
          hovertemplate: "<b>A %{x:.2f} km</b>: %{y:.0f} bpm<extra></extra>",
        });
        allHrs.push(...a.series.hr_bpm.filter((v) => v !== null));
      }
    }
    if (b.series) {
      paceTraces.push({
        x: b.series.dist_km, y: b.series.pace_min_km, customdata: b.series.pace_str,
        name: `B (${b.date})`, type: "scatter", mode: "lines",
        line: { color: COLORS.orange, width: 2.5 },
        hovertemplate: "<b>B %{x:.2f} km</b>: %{customdata}<extra></extra>",
      });
      allPaces.push(...b.series.pace_min_km.filter((v) => v !== null && v > 2.5 && v < 12));
      if (b.series.hr_bpm.some((v) => v !== null)) {
        hrTraces.push({
          x: b.series.dist_km, y: b.series.hr_bpm,
          name: `B (${b.date})`, type: "scatter", mode: "lines",
          line: { color: COLORS.orange, width: 2.5 },
          hovertemplate: "<b>B %{x:.2f} km</b>: %{y:.0f} bpm<extra></extra>",
        });
        allHrs.push(...b.series.hr_bpm.filter((v) => v !== null));
      }
    }

    const sortedP = [...allPaces].sort((x, y) => x - y);
    const pMin = sortedP.length ? Math.max(2.5, sortedP[Math.floor(sortedP.length * 0.02)] - 0.3) : 4.5;
    const pMax = sortedP.length ? Math.min(11.0, sortedP[Math.floor(sortedP.length * 0.98)] + 0.3) : 8.5;
    const pTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => pMin + t * (pMax - pMin));

    Plotly.newPlot(paceEl, paceTraces, {
      ...baseLayout,
      yaxis: { range: [pMax, pMin], tickvals: pTicks, ticktext: pTicks.map(formatPaceTick), gridcolor: COLORS.grid, tickfont: { size: 10, color: COLORS.muted } },
    }, { responsive: true, displayModeBar: false });

    const hMin = allHrs.length ? Math.max(85, Math.min(...allHrs, s.target_hr_min) - 8) : 115;
    const hMax = allHrs.length ? Math.min(205, Math.max(...allHrs, s.target_hr_max) + 8) : 180;

    Plotly.newPlot(hrEl, hrTraces, {
      ...baseLayout,
      shapes: [{
        type: "rect", xref: "paper", yref: "y", x0: 0, x1: 1,
        y0: s.target_hr_min, y1: s.target_hr_max,
        fillcolor: "rgba(29, 185, 84, 0.11)", line: { width: 0 },
      }],
      yaxis: { range: [hMin, hMax], gridcolor: COLORS.grid, tickfont: { size: 10, color: COLORS.muted }, title: { text: "bpm", font: { size: 10, color: COLORS.muted } } },
    }, { responsive: true, displayModeBar: false });
  } else {
    Plotly.purge(paceEl);
    Plotly.purge(hrEl);
    paceEl.innerHTML = `<div style="height:100%;display:grid;place-items:center;color:${COLORS.muted};font-size:0.82rem;">Saniyelik tempo eğrisi için en az bir GPX/FIT koşusu seçin.</div>`;
    hrEl.innerHTML = `<div style="height:100%;display:grid;place-items:center;color:${COLORS.muted};font-size:0.82rem;">Saniyelik nabız eğrisi için en az bir GPX/FIT koşusu seçin.</div>`;
  }

  // 3. Kilometre Bazlı Split Fark Tablosu
  const tbody = $("compare-splits-tbody");
  if (!splits || !splits.length) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:${COLORS.muted};">Kilometre split karşılaştırması için GPX/FIT koşuları seçin.</td></tr>`;
    return;
  }

  tbody.innerHTML = splits.map((sp) => {
    const pDelta = sp.pace_delta_sec !== null
      ? `${sp.pace_delta_sec > 0 ? "+" : ""}${Math.round(sp.pace_delta_sec)} sn`
      : "—";
    const pCls = sp.pace_delta_sec !== null ? (sp.pace_delta_sec <= 0 ? "delta-fast" : "delta-slow") : "";
    const hDelta = sp.hr_delta_bpm !== null
      ? `${sp.hr_delta_bpm > 0 ? "+" : ""}${Math.round(sp.hr_delta_bpm)} bpm`
      : "—";
    const hCls = sp.hr_delta_bpm !== null ? (sp.hr_delta_bpm <= 0 ? "delta-fast" : "delta-slow") : "";
    return `
      <tr>
        <td><strong>KM ${sp.km_index}</strong></td>
        <td style="color:${COLORS.cyan};">${sp.a_pace_str}</td>
        <td style="color:${COLORS.orange};">${sp.b_pace_str}</td>
        <td class="${pCls}">${pDelta}</td>
        <td>${sp.a_hr !== null ? `${sp.a_hr} bpm` : "—"}</td>
        <td>${sp.b_hr !== null ? `${sp.b_hr} bpm` : "—"}</td>
        <td class="${hCls}">${hDelta}</td>
      </tr>
    `;
  }).join("");
}

/* --- 24 KM YOL HARİTASI & ACWR ANTRENMAN YÜKÜ --- */
async function loadAndRenderPlan() {
  const res = await window.pywebview.api.get_plan_and_load();
  if (!res) return;
  const { load, roadmap } = res;

  // ACWR Durum Rozeti & Öneri Bandı
  const badge = $("acwr-status-badge");
  badge.textContent = load.status || "—";
  badge.style.background = `${load.status_color}22`;
  badge.style.color = load.status_color;
  badge.style.border = `1px solid ${load.status_color}55`;

  const banner = $("acwr-advice-banner");
  banner.textContent = load.advice || "";
  banner.style.borderLeftColor = load.status_color || COLORS.green;

  // KPI Kartları
  const acwrEl = $("p-kpi-acwr");
  acwrEl.textContent = load.current_acwr !== null ? Number(load.current_acwr).toFixed(2) : "—";
  acwrEl.style.color = load.status_color || COLORS.text;
  $("p-kpi-loads").textContent = `${load.acute_load} / ${load.chronic_load}`;
  $("p-kpi-7d").textContent = Number(load.last_7d_km || 0).toFixed(1);
  if (load.weekly_ramp_pct !== null) {
    const sign = load.weekly_ramp_pct > 0 ? "+" : "";
    $("p-kpi-ramp").textContent = `Önceki 7g: ${load.prev_7d_km} km (${sign}${load.weekly_ramp_pct}%)`;
  } else {
    $("p-kpi-ramp").textContent = `Önceki 7g: ${load.prev_7d_km} km`;
  }

  $("p-kpi-prog").textContent = `%${roadmap.progress_pct}`;
  $("p-kpi-longest").textContent = `En uzun koşu: ${roadmap.longest_km} km / ${roadmap.goal_km} km`;
  if (roadmap.current_stage) {
    $("p-kpi-next").textContent = `${roadmap.current_stage.target_long_km} km`;
    $("p-kpi-next-sub").textContent = `${roadmap.current_stage.title} · ${roadmap.hr_band}`;
  }

  // Grafikler
  const ser = load.series || [];
  const dates = ser.map((d) => d.date);
  const baseLayout = {
    paper_bgcolor: COLORS.bgPanel,
    plot_bgcolor: COLORS.bgPanel,
    margin: { l: 44, r: 16, t: 16, b: 34 },
    hovermode: "x unified",
    hoverlabel: { bgcolor: "#1A1A24", bordercolor: COLORS.border, font: { color: COLORS.text, size: 12 } },
    xaxis: { gridcolor: COLORS.grid, tickfont: { size: 10, color: COLORS.muted } },
  };

  // 1. ACWR Grafiği
  const acwrVals = ser.map((d) => d.acwr).filter((v) => v !== null);
  const acwrMax = acwrVals.length ? Math.max(1.75, Math.max(...acwrVals) + 0.2) : 1.8;

  Plotly.newPlot("chart-plan-acwr", [{
    x: dates,
    y: ser.map((d) => d.acwr),
    name: "ACWR (7g / 28g)",
    type: "scatter",
    mode: "lines",
    line: { color: COLORS.cyan, width: 2.4 },
    hovertemplate: "<b>%{x}</b><br>ACWR: %{y:.2f}<extra></extra>",
  }], {
    ...baseLayout,
    shapes: [
      {
        type: "rect", xref: "paper", yref: "y", x0: 0, x1: 1, y0: 0.8, y1: 1.3,
        fillcolor: "rgba(29, 185, 84, 0.12)", line: { width: 0 },
      },
      {
        type: "line", xref: "paper", yref: "y", x0: 0, x1: 1, y0: 1.5, y1: 1.5,
        line: { color: COLORS.red, width: 1.3, dash: "dash" },
      },
    ],
    yaxis: { range: [0, acwrMax], gridcolor: COLORS.grid, tickfont: { size: 10, color: COLORS.muted }, title: { text: "ACWR", font: { size: 10, color: COLORS.muted } } },
  }, { responsive: true, displayModeBar: false });

  // 2. Günlük TRIMP + Akut & Kronik Yük
  Plotly.newPlot("chart-plan-trimp", [
    {
      x: dates, y: ser.map((d) => d.trimp), name: "Günlük TRIMP", type: "bar",
      marker: { color: "#2A2A38", opacity: 0.85 },
      hovertemplate: "<b>%{x}</b><br>Günlük TRIMP: %{y:.1f}<extra></extra>",
    },
    {
      x: dates, y: ser.map((d) => d.acute), name: "Akut (7g Ort.)", type: "scatter", mode: "lines",
      line: { color: COLORS.orange, width: 2.3 },
      hovertemplate: "Akut (7g): %{y:.1f}<extra></extra>",
    },
    {
      x: dates, y: ser.map((d) => d.chronic), name: "Kronik (28g Ort.)", type: "scatter", mode: "lines",
      line: { color: COLORS.cyan, width: 2.0 },
      hovertemplate: "Kronik (28g): %{y:.1f}<extra></extra>",
    },
  ], {
    ...baseLayout,
    legend: { orientation: "h", x: 0, y: 1.13, font: { color: COLORS.text, size: 11 } },
    yaxis: { gridcolor: COLORS.grid, tickfont: { size: 10, color: COLORS.muted }, title: { text: "TRIMP", font: { size: 10, color: COLORS.muted } } },
  }, { responsive: true, displayModeBar: false });

  // 3. 24 km Yol Haritası Kartları
  $("roadmap-progress-tag").textContent = `${roadmap.completed_stages} / ${roadmap.total_stages} aşama tamamlandı · En uzun: ${roadmap.longest_km} km`;
  $("roadmap-progress-fill").style.width = `${roadmap.progress_pct}%`;

  const grid = $("roadmap-grid");
  grid.innerHTML = (roadmap.stages || []).map((st) => {
    const cls = [
      "stage-card",
      st.status === "done" ? "stage-done" : st.status === "current" ? "stage-current" : "",
      st.is_deload ? "stage-deload" : "",
    ].join(" ");
    const pillCls = st.status === "done" ? "stage-pill-done" : st.status === "current" ? "stage-pill-current" : "stage-pill-upcoming";
    const pillText = st.status === "done" ? "✓ Tamam" : st.status === "current" ? "● Sırada" : "Planlı";
    const doneNote = st.completed_date ? `Tamamlandı: ${st.completed_date} (${st.completed_km} km)` : `Önerilen haftalık: ~${st.weekly_volume_km} km`;
    return `
      <div class="${cls}">
        <div class="stage-top">
          <span class="stage-num">Aşama ${st.stage}</span>
          <span class="stage-pill ${pillCls}">${pillText}</span>
        </div>
        <div class="stage-km">${st.target_long_km} km</div>
        <div class="stage-title">${st.title}</div>
        <div class="stage-meta">${doneNote}</div>
        <div class="stage-focus">${st.focus}</div>
      </div>
    `;
  }).join("");
}

/* --- MANUEL MODAL --- */
function openManualModal() {
  $("manual-run-form").reset();
  $("f-date").value = new Date().toISOString().slice(0, 10);
  $("f-pace-preview").textContent = "--:-- /km";
  $("form-error").classList.add("hidden");
  $("manual-modal").classList.remove("hidden");
  $("f-dist").focus();
}

function closeManualModal() {
  $("manual-modal").classList.add("hidden");
}

function updateLivePacePreview() {
  const dist = parseFloat($("f-dist").value);
  const durSec = parseDurationPreview($("f-duration").value);
  if (dist > 0 && durSec > 0) {
    const paceMinKm = (durSec / 60) / dist;
    $("f-pace-preview").textContent = `${formatPaceTick(paceMinKm)} /km`;
  } else {
    $("f-pace-preview").textContent = "--:-- /km";
  }
}

function scheduleSettingsSave() {
  clearTimeout(settingsTimer);
  settingsTimer = setTimeout(async () => {
    await window.pywebview.api.save_settings(state.settings);
    if (state.activeView === "trends") {
      loadAndRenderTrends();
    } else if (state.activeView === "compare") {
      loadAndRenderCompare();
    } else if (state.activeView === "plan") {
      loadAndRenderPlan();
    } else {
      loadAndRenderActiveRun();
    }
  }, 180);
}

function wireEvents() {
  // Ana görünüm sekmeleri
  $("main-view-tabs").querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => setMainView(btn.dataset.view));
  });

  // Telemetri & Harita sekmeleri
  $("telemetry-tabs").querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      $("telemetry-tabs").querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.telemetryTab = btn.dataset.tab;
      renderTelemetryChart();
    });
  });

  $("map-tabs").querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      $("map-tabs").querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.mapMode = btn.dataset.mode;
      renderMapChart();
    });
  });

  // Klasör & Dosya butonları
  $("btn-refresh").addEventListener("click", async () => {
    const data = await window.pywebview.api.list_runs();
    renderRunList(data);
    if (state.activeView === "trends") await loadAndRenderTrends();
    else if (state.activeKey) await loadAndRenderActiveRun();
    showToast("Koşu günlüğü yenilendi.");
  });

  $("btn-select-folder").addEventListener("click", async () => {
    const res = await window.pywebview.api.select_sync_folder();
    if (res && res.changed) {
      state.settings.sync_folder = res.sync_folder;
      renderRunList(res);
      if (state.activeView === "trends") await loadAndRenderTrends();
      else if (state.activeKey) await loadAndRenderActiveRun();
      showToast("Senkron klasörü güncellendi.");
    }
  });

  $("btn-import-file").addEventListener("click", async () => {
    const res = await window.pywebview.api.import_run_file();
    if (res && res.imported) {
      state.activeKey = res.imported_key || null;
      renderRunList(res);
      setMainView("detail");
      await loadAndRenderActiveRun();
      showToast("Koşu dosyası eklendi ve analiz edildi.");
    }
  });

  $("btn-open-folder").addEventListener("click", () => {
    window.pywebview.api.open_sync_folder();
  });

  // Manuel koşu modalı & CSV içe aktar
  $("btn-open-manual-modal").addEventListener("click", openManualModal);
  $("btn-close-modal").addEventListener("click", closeManualModal);
  $("btn-cancel-modal").addEventListener("click", closeManualModal);
  $("manual-modal").addEventListener("click", (e) => {
    if (e.target === $("manual-modal")) closeManualModal();
  });
  $("f-dist").addEventListener("input", updateLivePacePreview);
  $("f-duration").addEventListener("input", updateLivePacePreview);

  $("manual-run-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = $("form-error");
    errEl.classList.add("hidden");

    const payload = {
      date: $("f-date").value,
      distance_km: $("f-dist").value,
      duration: $("f-duration").value,
      avg_hr: $("f-hr").value,
      cadence: $("f-cad").value,
      power: $("f-power").value,
      gct_ms: $("f-gct").value,
      notes: $("f-notes").value,
    };

    const res = await window.pywebview.api.add_manual_run(payload);
    if (!res || !res.ok) {
      errEl.textContent = res?.error || "Kayıt doğrulanamadı.";
      errEl.classList.remove("hidden");
      return;
    }

    closeManualModal();
    state.activeKey = res.new_key;
    renderRunList(res);
    if (state.activeView === "trends") {
      await loadAndRenderTrends();
    } else {
      await loadAndRenderActiveRun();
    }
    showToast("Manuel koşu kaydedildi.");
  });

  $("btn-import-csv").addEventListener("click", async () => {
    const res = await window.pywebview.api.import_csv_file();
    if (!res) return;
    if (res.error) {
      showToast(res.error);
      return;
    }
    if (res.imported) {
      renderRunList(res);
      if (state.activeView === "trends") await loadAndRenderTrends();
      else if (state.activeKey) await loadAndRenderActiveRun();
      showToast(`CSV içe aktarıldı: ${res.added} eklendi, ${res.skipped} atlandı.`);
    }
  });

  $("btn-import-apple").addEventListener("click", async () => {
    showToast("Apple Sağlık arşivi taranıyor...");
    const res = await window.pywebview.api.import_apple_health();
    if (!res) return;
    if (res.error) {
      showToast(res.error);
      return;
    }
    if (res.imported) {
      if (res.newest_key) state.activeKey = res.newest_key;
      renderRunList(res);
      if (res.newest_key) {
        setMainView("detail");
        await loadAndRenderActiveRun();
      } else if (state.activeView === "trends") {
        await loadAndRenderTrends();
      }
      showToast(
        `Apple Sağlık aktarıldı: ${res.gpx_added} haritalı GPX, ${res.manual_added} iç mekan koşusu eklendi.`
      );
    }
  });

  $("hm-target-select").addEventListener("change", renderHmStrategyTable);
  $("hm-pacing-select").addEventListener("change", renderHmStrategyTable);

  // Karşılaştırma (A vs B) seçicileri
  $("compare-select-a").addEventListener("change", (e) => {
    state.compareKeyA = e.target.value;
    loadAndRenderCompare();
  });
  $("compare-select-b").addEventListener("change", (e) => {
    state.compareKeyB = e.target.value;
    loadAndRenderCompare();
  });
  $("btn-swap-compare").addEventListener("click", () => {
    const tmp = state.compareKeyA;
    state.compareKeyA = state.compareKeyB;
    state.compareKeyB = tmp;
    $("compare-select-a").value = state.compareKeyA;
    $("compare-select-b").value = state.compareKeyB;
    loadAndRenderCompare();
  });

  $("btn-delete-manual").addEventListener("click", async () => {
    if (!state.analysis || !state.analysis.is_manual) return;
    await performDeleteRun(state.analysis.file.key);
  });

  $("btn-delete-file-run").addEventListener("click", async () => {
    if (!state.analysis || state.analysis.is_manual) return;
    await performDeleteRun(state.analysis.file.key);
  });

  // Ayar kontrolleri
  $("input-max-hr").addEventListener("input", (e) => {
    state.settings.max_hr = Number(e.target.value);
    $("val-max-hr").textContent = `${state.settings.max_hr} bpm`;
    scheduleSettingsSave();
  });
  $("input-hr-min").addEventListener("change", (e) => {
    state.settings.target_hr_min = Number(e.target.value);
    $("val-hr-band").textContent = `${state.settings.target_hr_min}–${state.settings.target_hr_max}`;
    scheduleSettingsSave();
  });
  $("input-hr-max").addEventListener("change", (e) => {
    state.settings.target_hr_max = Number(e.target.value);
    $("val-hr-band").textContent = `${state.settings.target_hr_min}–${state.settings.target_hr_max}`;
    scheduleSettingsSave();
  });
  $("input-riegel-k").addEventListener("input", (e) => {
    state.settings.riegel_k = Number(e.target.value);
    $("val-riegel-k").textContent = state.settings.riegel_k.toFixed(2);
    scheduleSettingsSave();
  });
  $("input-warmup").addEventListener("input", (e) => {
    state.settings.warmup_min = Number(e.target.value);
    $("val-warmup").textContent = `${state.settings.warmup_min} dk`;
    scheduleSettingsSave();
  });
}

const TAB_ORDER = ["detail", "trends", "compare", "plan"];
const TAB_LABELS = {
  detail: "Koşu Detayı",
  trends: "İlerleme & Trendler",
  compare: "Karşılaştır (A vs B)",
  plan: "24 km Plan & Yük",
};

function selectRunByOffset(delta) {
  if (!state.runs.length) return;
  const idx = state.runs.findIndex((r) => r.key === state.activeKey);
  const nextIdx = idx < 0
    ? 0
    : (idx + delta + state.runs.length) % state.runs.length;
  state.activeKey = state.runs[nextIdx].key;
  highlightActiveRun();
  setMainView("detail");
  loadAndRenderActiveRun();
  showToast(`Koşu: ${state.runs[nextIdx].date_iso} · ${state.runs[nextIdx].title}`);
}

window.onJarvisCommand = function (cmd) {
  if (!cmd || !cmd.action) return;
  const action = cmd.action;
  const params = cmd.params || {};
  const mainEl = document.querySelector(".main-content");

  if (action === "set_tab" && TAB_ORDER.includes(params.tab)) {
    setMainView(params.tab);
    showToast(`Jarvis → ${TAB_LABELS[params.tab]}`);
    return;
  }
  if (action === "next_tab" || action === "prev_tab") {
    const curIdx = TAB_ORDER.indexOf(state.activeView);
    const step = action === "next_tab" ? 1 : -1;
    const nextTab = TAB_ORDER[(curIdx + step + TAB_ORDER.length) % TAB_ORDER.length];
    setMainView(nextTab);
    showToast(`Jarvis → ${TAB_LABELS[nextTab]}`);
    return;
  }
  if (action === "next_run") {
    selectRunByOffset(1);
    return;
  }
  if (action === "prev_run") {
    selectRunByOffset(-1);
    return;
  }
  if ((action === "scroll_down" || action === "scroll_up") && mainEl) {
    const amount = Number(params.amount) || 360;
    mainEl.scrollBy({ top: action === "scroll_down" ? amount : -amount, behavior: "smooth" });
  }
};

document.addEventListener("keydown", (e) => {
  const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : "";
  if (tag === "input" || tag === "textarea" || tag === "select") return;

  if (e.key === "Escape") {
    closeManualModal();
    return;
  }
  if (e.key === "1") { setMainView("detail"); return; }
  if (e.key === "2") { setMainView("trends"); return; }
  if (e.key === "3") { setMainView("compare"); return; }
  if (e.key === "4") { setMainView("plan"); return; }
  if (e.key === "ArrowRight") { window.onJarvisCommand({ action: "next_tab" }); return; }
  if (e.key === "ArrowLeft") { window.onJarvisCommand({ action: "prev_tab" }); return; }
  if (e.key === "j" || e.key === "J") { selectRunByOffset(1); return; }
  if (e.key === "k" || e.key === "K") { selectRunByOffset(-1); return; }
});

window.onSyncFolderChanged = async function (info) {
  const data = await window.pywebview.api.list_runs();
  renderRunList(data);
  if (info && info.added_count > 0) {
    showToast(`Yeni koşu algılandı: ${info.newest || "OneDrive senkron"}`);
    if (info.newest_key) {
      state.activeKey = info.newest_key;
      highlightActiveRun();
      if (state.activeView === "trends") await loadAndRenderTrends();
      else if (state.activeView === "compare") { populateCompareSelectors(); await loadAndRenderCompare(); }
      else if (state.activeView === "plan") await loadAndRenderPlan();
      else await loadAndRenderActiveRun();
    }
  }
};

async function init() {
  wireEvents();
  const settings = await window.pywebview.api.get_settings();
  state.settings = { ...state.settings, ...settings };
  applySettingsToInputs();

  const data = await window.pywebview.api.list_runs();
  renderRunList(data);

  const initialTab = await window.pywebview.api.get_initial_tab();
  if (initialTab && initialTab !== "detail" && TAB_ORDER.includes(initialTab)) {
    setMainView(initialTab);
  } else if (state.activeKey) {
    await loadAndRenderActiveRun();
  }
}

window.addEventListener("pywebviewready", init);
