/**
 * ai_advisor.js — AI Telemetri & PID Analiz Asistanı
 *
 * İki katmanlı akıllı mühendislik danışmanı:
 *  1) Anında Çevrimdışı Uzman Kontrol Motoru (API anahtarı gerektirmez):
 *     Mod A (PID Basamak Yanıtı), Mod B (Şerit Takibi / Pacejka / SysID / EKF),
 *     Mod C (CAN-Bus Log Anomalileri) ve Mod D (Otonom Park) verilerini analiz eder,
 *     bulguları önceliklendirir ve tek tıkla uygulanabilir parametre önerileri üretir.
 *  2) Opsiyonel Gemini API Derin Analiz (gemini-2.5-flash):
 *     Kullanıcı kendi API anahtarını girerse canlı telemetriyi Gemini'ye gönderip
 *     ayrıntılı TEKNOFEST mühendislik raporu alır.
 */

window.PIDSim = window.PIDSim || {};

(function (ns) {
  "use strict";

  class TelemetryAIAdvisor {
    /**
     * Aktif modun canlı durumunu inceleyip yapılandırılmış analiz raporu döndürür.
     */
    static analyze(context) {
      const { activeTab } = context;
      if (activeTab === "can_analyzer") return TelemetryAIAdvisor._analyzeModC(context);
      if (activeTab === "parking") return TelemetryAIAdvisor._analyzeModD(context);
      if (activeTab === "longitudinal") return TelemetryAIAdvisor._analyzeModA(context);
      return TelemetryAIAdvisor._analyzeModB(context);
    }

    static _analyzeModA(ctx) {
      const { state } = ctx;
      const m = state.metrics;
      const pid = state.pid;
      const findings = [];
      const patch = {};

      const os = m.peakOvershoot || 0;
      const sse = Math.abs(m.steadyStateError || 0);

      if (!pid.antiWindup && pid.ki > 80) {
        findings.push({
          level: "KRİTİK",
          title: "Integral Windup Riski",
          detail: "Anti-Windup kapalı ve Ki yüksek. Aktüatör doyumunda büyük aşma (overshoot) oluşur.",
        });
        patch.antiWindup = true;
      }

      if (os > 12) {
        findings.push({
          level: "UYARI",
          title: `Yüksek Aşma (Overshoot: %${os.toFixed(1)})`,
          detail: "Sistem hedef hızı fazla aşıyor. Sönümü artırmak için Kd yükseltilmeli ve Kp hafif düşürülmeli.",
        });
        patch.kp = Math.round(pid.kp * 0.82);
        patch.kd = Math.round(Math.max(40, pid.kd * 1.35));
      } else if (os < 2 && m.t90 !== null && m.t10 !== null && m.t90 - m.t10 > 8.0) {
        findings.push({
          level: "ÖNERİ",
          title: `Yavaş Yükselme (${(m.t90 - m.t10).toFixed(1)} s)`,
          detail: "Sistem aşırı sönümlü (overdamped). Tepkiyi hızlandırmak için Kp artırılabilir.",
        });
        patch.kp = Math.round(Math.min(1800, pid.kp * 1.35));
        patch.kd = Math.round(pid.kd * 0.85);
      }

      if (sse > 0.35 && state.simTime > 4.0) {
        findings.push({
          level: "UYARI",
          title: `Kalıcı Durum Hatası (${sse.toFixed(2)} m/s)`,
          detail: "Sürtünme/rüzgar direncini sıfırlamak için İntegral (Ki) kazancı yetersiz.",
        });
        patch.ki = Math.round(Math.max(25, pid.ki * 1.4));
      }

      if (state.noiseStd > 0.3 && pid.kd > 120) {
        findings.push({
          level: "ÖNERİ",
          title: "Yüksek Sensör Gürültüsünde Türev (D) Hassasiyeti",
          detail: `Gürültü σ=${state.noiseStd.toFixed(2)} m/s iken yüksek Kd aktüatörde titreşim yaratır.`,
        });
        patch.kd = Math.round(pid.kd * 0.7);
      }

      if (findings.length === 0) {
        findings.push({
          level: "İYİ",
          title: "Boylamsal Kontrol Dengeli",
          detail: `Aşma %${os.toFixed(1)}, kalıcı hata ${sse.toFixed(2)} m/s ile kritik sönümlü bölgede çalışıyor.`,
        });
      }

      return {
        modeTitle: "Mod A — Hız Sabitleme (PID)",
        chips: [
          `Kp: ${pid.kp}`,
          `Ki: ${pid.ki}`,
          `Kd: ${pid.kd}`,
          `Overshoot: %${os.toFixed(1)}`,
          `e_ss: ${sse.toFixed(2)} m/s`,
        ],
        findings,
        patch: Object.keys(patch).length > 0 ? { target: "modA", values: patch } : null,
      };
    }

    static _analyzeModB(ctx) {
      const { state } = ctx;
      const m = state.lateralMetrics.getSummary();
      const sid = state.sysid.getRecommendation();
      const comp = state.competition.getSummary();
      const findings = [];
      const patch = {};

      if (m.rmseRaw > 0.45) {
        findings.push({
          level: "UYARI",
          title: `Yüksek Yörünge Sapması (RMSE: ${m.rmse})`,
          detail:
            state.lateralAlgo === "pure_pursuit"
              ? "Pure Pursuit ileri bakış mesafesi (Ld) viraj için fazla uzun olabilir (köşe kesme). Ld azaltılmalı."
              : state.lateralAlgo === "stanley"
              ? "Stanley kazancı (k) yükseltilerek çapraz iz hatası daha hızlı kapatılabilir."
              : "PID oransal (Kp) ve türev (Kd) kazançları viraj takibi için artırılmalı.",
        });
        if (state.lateralAlgo === "pure_pursuit") {
          patch.ppLd = Number(Math.max(2.5, state.purePursuit.lookaheadDistance * 0.78).toFixed(1));
        } else if (state.lateralAlgo === "stanley") {
          patch.stanleyK = Number(Math.min(4.5, state.stanley.gain * 1.25).toFixed(2));
        } else if (state.lateralAlgo === "pid") {
          patch.kp = Number(Math.min(1.2, state.pid.kp * 1.25).toFixed(2));
          patch.kd = Number(Math.min(0.8, state.pid.kd * 1.15).toFixed(2));
        }
      }

      if (state.lateralMetrics.avgSteerRate > 45) {
        findings.push({
          level: "UYARI",
          title: `Direksiyon Salınımı / Düşük Konfor (${m.smoothness})`,
          detail: "Direksiyon çok hızlı salınıyor. Gerçek araçta aktüatör ısınmasına ve konfor kaybına yol açar.",
        });
        if (state.lateralAlgo === "stanley") {
          patch.stanleyKs = Number(Math.min(4.0, state.stanley.softening + 0.6).toFixed(1));
        } else if (state.lateralAlgo === "pure_pursuit") {
          patch.ppLd = Number(Math.min(12.0, state.purePursuit.lookaheadDistance + 1.2).toFixed(1));
        } else if (state.lateralAlgo === "pid") {
          patch.kd = Number(Math.min(0.9, state.pid.kd * 1.3).toFixed(2));
        }
      }

      if (state.lateral.physicsMode === "dynamic" && Math.abs(state.lateral.slipAngleDeg) > 4.0) {
        findings.push({
          level: "KRİTİK",
          title: `Zemin Tutunma Kaybı / Drift (β: ${state.lateral.slipAngleDeg.toFixed(1)}°)`,
          detail: `μ=${state.lateral.surfaceMu} zeminde viraj hızı yüksek. Maks. yanal ivme (a_lat) sınırı düşürülmeli.`,
        });
        patch.maxLatAccel = Number(Math.max(1.8, state.lateral.surfaceMu * 3.2).toFixed(1));
      }

      if (state.ekf.posError > 0.45) {
        findings.push({
          level: "UYARI",
          title: `Yüksek EKF Lokalizasyon Hatası (${state.ekf.posError.toFixed(2)} m)`,
          detail: "GPS gürültüsü veya IMU drift nedeniyle konum tahmini sapıyor. GNSS/odometri kalibrasyonu önerilir.",
        });
      }

      if (comp.collisions > 0) {
        findings.push({
          level: "KRİTİK",
          title: `TEKNOFEST Parkur Çarpışması (${comp.collisions} kez)`,
          detail: "Engel çarpışmasını önlemek için LiDAR tepki modunu 'Frenet' veya 'AEB' olarak etkinleştirin.",
        });
      }

      if (findings.length === 0) {
        findings.push({
          level: "İYİ",
          title: "Yanal Takip ve Güvenlik İdeal",
          detail: `RMSE ${m.rmse}, direksiyon yumuşaklığı ${m.smoothness} ve SysID karakteri '${sid.behavior}' ile kararlı sürüş sağlanıyor.`,
        });
      }

      return {
        modeTitle: `Mod B — Şerit Takibi (${state.lateralAlgo.toUpperCase()})`,
        chips: [
          `RMSE: ${m.rmse}`,
          `Maks CTE: ${m.maxCte}`,
          `Konfor: ${m.smoothness}`,
          `SysID: ${sid.behavior}`,
          `Puan: ${comp.score}/100`,
        ],
        findings,
        patch: Object.keys(patch).length > 0 ? { target: "modB", values: patch } : null,
      };
    }

    static _analyzeModC(ctx) {
      const { modCParsed, modCAnomalies } = ctx;
      const findings = [];

      if (!modCParsed || modCParsed.totalMessages === 0) {
        return {
          modeTitle: "Mod C — CAN-Bus Log Analizi",
          chips: ["Veri Yok"],
          findings: [
            {
              level: "ÖNERİ",
              title: "Önce Bir CAN Logu Yükleyin",
              detail: "Mod C'de örnek CAN-Bus logunu yükleyin veya Mod B'den sürüş verisi aktarın.",
            },
          ],
          patch: null,
        };
      }

      const drops = modCAnomalies.filter((a) => a.type === "DROP");
      const spikes = modCAnomalies.filter((a) => a.type === "SPIKE");

      if (drops.length > 0) {
        findings.push({
          level: "KRİTİK",
          title: `${drops.length} Adet CAN Veri Kopması / Gecikmesi (DROP)`,
          detail: `İlk kopma t=${drops[0].t.toFixed(2)}s (${drops[0].signalLabel}: ${drops[0].detail}). CAN kablo sonlandırması (120Ω) ve ROS 2 Watchdog süresi (≤350 ms) kontrol edilmeli.`,
        });
      }

      if (spikes.length > 0) {
        findings.push({
          level: "UYARI",
          title: `${spikes.length} Adet Sensör Sıçraması (SPIKE)`,
          detail: `Örnek: t=${spikes[0].t.toFixed(2)}s (${spikes[0].signalLabel} — ${spikes[0].detail}). Sensör verisine medyan filtre veya türev sınırlayıcı eklenmesi önerilir.`,
        });
      }

      if (findings.length === 0) {
        findings.push({
          level: "İYİ",
          title: "CAN-Bus Hattı Temiz",
          detail: `${modCParsed.totalMessages} mesaj boyunca (${modCParsed.duration.toFixed(1)} s) paket kaybı veya sensör sıçraması tespit edilmedi.`,
        });
      }

      return {
        modeTitle: "Mod C — CAN-Bus Log Teşhisi",
        chips: [
          `Mesaj: ${modCParsed.totalMessages}`,
          `Süre: ${modCParsed.duration.toFixed(1)} s`,
          `CAN ID: ${modCParsed.uniqueCanIds}`,
          `Anomali: ${modCAnomalies.length}`,
        ],
        findings,
        patch: null,
      };
    }

    static _analyzeModD(ctx) {
      const { parkingPlanner } = ctx;
      const m = parkingPlanner.getMetrics();
      const findings = [];

      if (m.collisionOccurred) {
        findings.push({
          level: "KRİTİK",
          title: "Park Sırasında Sürtme / Çarpışma Tespit Edildi",
          detail: "Park boşluğunu artırmayı veya maksimum direksiyon açısını (max_steer) yükseltmeyi deneyin.",
        });
      }
      if (parkingPlanner.state === "PARKED") {
        findings.push({
          level: m.centerErrorCm < 20 && m.angleErrorDeg < 2 ? "İYİ" : "ÖNERİ",
          title: `Park Tamamlandı (${m.elapsedSec.toFixed(1)} s)`,
          detail: `Açı sapması ${m.angleErrorDeg.toFixed(1)}°, merkezleme hatası ${Math.round(m.centerErrorCm)} cm.`,
        });
      } else {
        findings.push({
          level: "ÖNERİ",
          title: `Aktif Aşama: ${parkingPlanner.state}`,
          detail: "Tam değerlendirme için otonom veya manuel park manevrasını tamamlayın.",
        });
      }

      return {
        modeTitle: `Mod D — Otonom Park (${parkingPlanner.scenario === "parallel" ? "Paralel" : "90° Dikey"})`,
        chips: [
          `Durum: ${parkingPlanner.state}`,
          `Süre: ${m.elapsedSec.toFixed(1)} s`,
          `Açı: ${m.angleErrorDeg.toFixed(1)}°`,
          `Merkez: ${Math.round(m.centerErrorCm)} cm`,
        ],
        findings,
        patch: null,
      };
    }

    /**
     * Raporu TEKNOFEST teknik dokümanına yapıştırılabilir Markdown metnine dönüştürür.
     */
    static toMarkdown(report) {
      const lines = [
        `## ${report.modeTitle} — Telemetri Analiz Raporu`,
        `**Özet:** ${report.chips.join(" | ")}`,
        "",
        "### Tespitler ve Öneriler",
      ];
      for (const f of report.findings) {
        lines.push(`- **[${f.level}] ${f.title}:** ${f.detail}`);
      }
      if (report.patch) {
        lines.push("", "### Önerilen Parametre Güncellemeleri");
        for (const [k, v] of Object.entries(report.patch.values)) {
          lines.push(`- \`${k}\` → \`${v}\``);
        }
      }
      return lines.join("\n") + "\n";
    }

    /**
     * Opsiyonel: Kullanıcının kendi Gemini API anahtarıyla gemini-2.5-flash üzerinden derin analiz.
     */
    static async askGemini(apiKey, report) {
      const prompt =
        "Sen kıdemli bir otonom araç (TEKNOFEST Robotaksi) ve kontrol sistemleri mühendisisin. " +
        "Aşağıdaki canlı simülatör/CAN-Bus telemetri özetini kısa, somut ve aksiyon alınabilir 3-4 maddelik Türkçe mühendislik tavsiyesiyle yorumla:\n\n" +
        TelemetryAIAdvisor.toMarkdown(report);

      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey.trim()
      )}`;

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      });

      if (!res.ok) {
        throw new Error(`Gemini API hatası (HTTP ${res.status})`);
      }
      const json = await res.json();
      const text =
        json &&
        json.candidates &&
        json.candidates[0] &&
        json.candidates[0].content &&
        json.candidates[0].content.parts &&
        json.candidates[0].content.parts[0] &&
        json.candidates[0].content.parts[0].text;
      return text || "Yanıt alınamadı.";
    }
  }

  ns.TelemetryAIAdvisor = TelemetryAIAdvisor;
})(window.PIDSim);
