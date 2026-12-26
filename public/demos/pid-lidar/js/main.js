/**
 * main.js — Uygulama Döngüsü, UI Bağlamaları, Mod B Algoritma Seçici & Hayalet Araç
 *
 * Sabit adımlı fizik (120 Hz) + 60 FPS akıcı Canvas/Grafik çizimi.
 * Mod B'de PID, Pure Pursuit ve Stanley algoritmaları anlık değiştirilebilir
 * ve Karşılaştırma Modu (Ghost Car) ile iki algoritma aynı parkurda yarıştırılabilir.
 */

(function (ns) {
  "use strict";

  const PHYSICS_DT = 1 / 120;

  const ALGO_NAMES = {
    pid: "PID",
    pure_pursuit: "Pure Pursuit",
    stanley: "Stanley",
    ros2: "Harici (ROS 2)",
  };

  const ALGO_FORMULAS = {
    pid: "δ = Kp·e + Ki·∫e·dt + Kd·de/dt   (RK4 Kinematik Bisiklet)",
    pure_pursuit: "δ = atan(2·L·sin(α) / Ld)   (Arka Aks Geometrik Takip)",
    stanley: "δ = ψ_e + atan2(k·e_fa, v + k_s)   (Ön Aks Cross-Track + Heading)",
    ros2: "Harici ROS 2 Kontrolü (/cmd_vel · WebSocket · 500ms Watchdog)",
  };

  const PRESETS = {
    longitudinal: {
      p_only: { kp: 1350, ki: 0, kd: 0, delay: 140, noise: 0.0, antiWindup: true },
      critically_damped: { kp: 480, ki: 45, kd: 110, delay: 20, noise: 0.05, antiWindup: true },
      overdamped: { kp: 160, ki: 8, kd: 220, delay: 20, noise: 0.05, antiWindup: true },
      windup: { kp: 120, ki: 280, kd: 5, delay: 40, noise: 0.0, antiWindup: false },
    },
    lateral: {
      p_only: { kp: 0.55, ki: 0, kd: 0, delay: 60, noise: 0.0, antiWindup: true },
      critically_damped: { kp: 0.32, ki: 0.04, kd: 0.28, delay: 10, noise: 0.02, antiWindup: true },
      overdamped: { kp: 0.14, ki: 0.01, kd: 0.42, delay: 10, noise: 0.02, antiWindup: true },
      windup: { kp: 0.18, ki: 0.85, kd: 0.04, delay: 30, noise: 0.0, antiWindup: false },
    },
  };

  const MODE_LIMITS = {
    longitudinal: {
      kp: { min: 0, max: 2000, step: 5 },
      ki: { min: 0, max: 400, step: 1 },
      kd: { min: 0, max: 350, step: 1 },
      setpoint: { min: 0, max: 40, step: 1, defaultVal: 25, unit: "m/s", label: "Hedef Hız", title: "Hedef Hız (Setpoint)" },
      mass: { min: 400, max: 3000, step: 50, defaultVal: 1200, unit: "kg", label: "Araç Kütlesi (m)" },
      drag: { min: 0, max: 150, step: 1, defaultVal: 45, unit: "N·s/m", label: "Sürtünme / Direnç (b)" },
      noise: { min: 0, max: 2.5, step: 0.05, unit: "m/s" },
    },
    lateral: {
      kp: { min: 0, max: 1.5, step: 0.01 },
      ki: { min: 0, max: 1.5, step: 0.01 },
      kd: { min: 0, max: 1.0, step: 0.01 },
      setpoint: { min: 4, max: 30, step: 1, defaultVal: 14, unit: "m/s", label: "İleri Hız (v)", title: "Robotaksi İleri Hızı" },
      mass: { min: 1.8, max: 4.0, step: 0.1, defaultVal: 2.7, unit: "m", label: "Dingil Mesafesi (L)" },
      drag: { min: 0, max: 40, step: 1, defaultVal: 4, unit: "sönüm", label: "Yanal Sönüm / Tutunma" },
      noise: { min: 0, max: 0.4, step: 0.01, unit: "m" },
    },
  };

  // Uygulama Durumu
  const state = {
    mode: "longitudinal",
    lateralAlgo: "pid",        // 'pid' | 'pure_pursuit' | 'stanley'
    compareMode: false,
    ghostAlgo: "stanley",      // 'pid' | 'pure_pursuit' | 'stanley'
    running: true,
    simTime: 0,
    setpoint: 25,
    noiseStd: 0.05,
    delayMs: 20,
    activePreset: "critically_damped",
    codeLang: "python",

    longitudinal: new ns.LongitudinalModel(),
    lateral: new ns.LateralBicycleModel(),
    ghostVehicle: new ns.LateralBicycleModel(),

    pid: new ns.PIDController({ outMin: -6500, outMax: 6500 }),
    ghostPid: new ns.PIDController({ kp: 0.32, ki: 0.04, kd: 0.28, outMin: -0.5236, outMax: 0.5236 }),
    purePursuit: new ns.PurePursuitController({ lookaheadDistance: 5.5, dynamicLookahead: false, kdd: 0.42, minLookahead: 2.0 }),
    stanley: new ns.StanleyController({ gain: 1.8, softening: 1.0 }),

    delayBuffer: new ns.DelayBuffer(20, PHYSICS_DT),
    ghostDelayBuffer: new ns.DelayBuffer(20, PHYSICS_DT),

    metrics: new ns.PerformanceMetrics(),
    lateralMetrics: new ns.LateralMetrics(),
    ghostMetrics: new ns.LateralMetrics(),
    lateralDebug: null,

    // 2D LiDAR, Engel Yöneticisi ve Güvenlik/Kaçınma Planlayıcısı
    obstacles: new ns.ObstacleManager(),
    lidar: new ns.LidarSensor({ enabled: true, fovDeg: 180, maxRange: 12, numRays: 90, noiseStd: 0.04 }),
    perception: new ns.PerceptionPlanner(),
    obstacleTool: "cone",          // 'cone' | 'car'
    desiredLateralSpeed: 14,

    // Birleşik Boylamsal + Yanal Kontrol (Viraja Göre Otomatik Hız)
    autoCurvatureSpeed: true,
    maxLatAccel: 3.5,              // m/s^2 (konforlu robotaksi yanal ivme sınırı)
    curveTargetSpeed: 14,

    // Özel Parkur & Waypoint Editörü
    waypointEditor: new ns.WaypointEditor(),

    // Senaryo Kaydı & Bag Replay Oynatıcı
    recorder: new ns.TelemetryRecorder(30),
    replay: new ns.ReplayPlayer(),

    // ROS 2 WebSocket Telemetri & Harici Kontrol Köprüsü
    rosBridge: new ns.RosBridgeClient({ url: "ws://127.0.0.1:8765", publishHz: 20 }),

    // Sanal CAN-Bus & DBC Hat İzleyici
    canBus: new ns.CanBusMonitor(),

    // Sensör Füzyonu (EKF) & Arıza Enjeksiyonu
    ekf: new ns.PoseEKF(),
    faults: new ns.FaultInjector(),

    // TEKNOFEST Yarışma Görev Objeleri & Otomatik Puan Kartı
    competition: new ns.CompetitionManager(),
    competitionTelemetry: null,

    // Frenet Lattice Yerel Yörünge Planlayıcı
    frenet: new ns.FrenetLatticePlanner(),

    // Çevrimiçi Sistem Tanılama (SysID)
    sysid: new ns.VehicleSysID(),

    // Sağ Panel Kokpit Alt-Sekmesi ('control' | 'perception' | 'track' | 'bus')
    sidebarTab: "control",
  };

  // DOM Elemanları
  const el = {
    tabModeA: document.getElementById("tab-mode-a"),
    tabModeB: document.getElementById("tab-mode-b"),
    tabModeC: document.getElementById("tab-mode-c"),
    tabModeD: document.getElementById("tab-mode-d"),
    simWorkspace: document.getElementById("sim-workspace"),
    canAnalyzerWorkspace: document.getElementById("can-analyzer-workspace"),
    parkingWorkspace: document.getElementById("parking-workspace"),
    lateralAlgoBar: document.getElementById("lateral-algo-bar"),
    chkCompareMode: document.getElementById("chk-compare-mode"),
    selectGhostAlgo: document.getElementById("select-ghost-algo"),

    canvasTitle: document.getElementById("canvas-title"),
    canvasFormula: document.getElementById("canvas-formula"),
    roadProfileBar: document.getElementById("road-profile-bar"),
    obstacleToolbar: document.getElementById("obstacle-toolbar"),
    btnObsSample: document.getElementById("btn-obs-sample"),
    btnObsClear: document.getElementById("btn-obs-clear"),
    simCanvas: document.getElementById("sim-canvas"),

    panelLidar: document.getElementById("panel-lidar"),
    chkLidarEnabled: document.getElementById("chk-lidar-enabled"),
    lidarMinDist: document.getElementById("lidar-min-dist"),
    lidarMinAngle: document.getElementById("lidar-min-angle"),
    lidarTtc: document.getElementById("lidar-ttc"),
    sliderAebDist: document.getElementById("slider-aeb-dist"),
    inputAebDist: document.getElementById("input-aeb-dist"),
    sliderLidarFov: document.getElementById("slider-lidar-fov"),
    inputLidarFov: document.getElementById("input-lidar-fov"),
    sliderLidarRange: document.getElementById("slider-lidar-range"),
    inputLidarRange: document.getElementById("input-lidar-range"),
    sliderLidarRays: document.getElementById("slider-lidar-rays"),
    inputLidarRays: document.getElementById("input-lidar-rays"),
    sliderLidarNoise: document.getElementById("slider-lidar-noise"),
    inputLidarNoise: document.getElementById("input-lidar-noise"),

    // Waypoint Parkur Editörü elemanları
    panelWaypointEditor: document.getElementById("panel-waypoint-editor"),
    wpCountBadge: document.getElementById("wp-count-badge"),
    chkEditTrack: document.getElementById("chk-edit-track"),
    chkClosedLoop: document.getElementById("chk-closed-loop"),
    chkLaneBounds: document.getElementById("chk-lane-bounds"),
    btnWpUndo: document.getElementById("btn-wp-undo"),
    btnWpClear: document.getElementById("btn-wp-clear"),
    btnWpDefault: document.getElementById("btn-wp-default"),
    btnWpExportJson: document.getElementById("btn-wp-export-json"),
    btnWpImportJson: document.getElementById("btn-wp-import-json"),
    inputWpImportJson: document.getElementById("input-wp-import-json"),
    btnWpExportCsv: document.getElementById("btn-wp-export-csv"),

    // Kayıt (REC) & Bag Replay elemanları
    recControls: document.getElementById("rec-controls"),
    btnRec: document.getElementById("btn-rec"),
    btnRecText: document.getElementById("btn-rec-text"),
    recBadge: document.getElementById("rec-badge"),
    selectRecHz: document.getElementById("select-rec-hz"),
    btnLoadBagTop: document.getElementById("btn-load-bag-top"),

    replayDock: document.getElementById("replay-dock"),
    repSumRmse: document.getElementById("rep-sum-rmse"),
    repSumMaxCte: document.getElementById("rep-sum-maxcte"),
    repSumMaxV: document.getElementById("rep-sum-maxv"),
    repSumDur: document.getElementById("rep-sum-dur"),
    repSumAeb: document.getElementById("rep-sum-aeb"),
    btnRepCsv: document.getElementById("btn-rep-csv"),
    btnRepSaveBag: document.getElementById("btn-rep-save-bag"),
    btnRepLoadBag: document.getElementById("btn-rep-load-bag"),
    btnRepExit: document.getElementById("btn-rep-exit"),
    inputBagFile: document.getElementById("input-bag-file"),

    btnRepPrev: document.getElementById("btn-rep-prev"),
    btnRepPlay: document.getElementById("btn-rep-play"),
    btnRepNext: document.getElementById("btn-rep-next"),
    repTimecode: document.getElementById("rep-timecode"),
    repFrameInfo: document.getElementById("rep-frame-info"),
    scrubberWrap: document.getElementById("scrubber-wrap"),
    scrubberFill: document.getElementById("scrubber-fill"),
    scrubberMarkers: document.getElementById("scrubber-markers"),
    scrubberThumb: document.getElementById("scrubber-thumb"),

    chartOutputCanvas: document.getElementById("chart-output"),
    chartPidCanvas: document.getElementById("chart-pid"),

    // ROS 2 Köprüsü (WebSocket) elemanları
    panelRosBridge: document.getElementById("panel-ros-bridge"),
    rosStatusPill: document.getElementById("ros-status-pill"),
    inputRosUrl: document.getElementById("input-ros-url"),
    btnRosConnect: document.getElementById("btn-ros-connect"),
    rosPingLabel: document.getElementById("ros-ping-label"),
    rosCmdV: document.getElementById("ros-cmd-v"),
    rosCmdSteer: document.getElementById("ros-cmd-steer"),
    rosWatchdogStat: document.getElementById("ros-watchdog-stat"),

    // CAN-Bus & DBC Monitor elemanları
    panelCanBus: document.getElementById("panel-can-bus"),
    canDecTitle: document.getElementById("can-dec-title"),
    canDecCs: document.getElementById("can-dec-cs"),
    canDecBody: document.getElementById("can-dec-body"),
    btnCanEstop: document.getElementById("btn-can-estop"),
    btnCanDbc: document.getElementById("btn-can-dbc"),
    btnCanLog: document.getElementById("btn-can-log"),

    // EKF & Arıza Enjeksiyonu elemanları
    panelEkfFaults: document.getElementById("panel-ekf-faults"),
    chkEkfEnabled: document.getElementById("chk-ekf-enabled"),
    ekfErrVal: document.getElementById("ekf-err-val"),
    ekfSigmaVal: document.getElementById("ekf-sigma-val"),
    faultDropVal: document.getElementById("fault-drop-val"),
    sliderGpsNoise: document.getElementById("slider-gps-noise"),
    inputGpsNoise: document.getElementById("input-gps-noise"),
    sliderImuDrift: document.getElementById("slider-imu-drift"),
    inputImuDrift: document.getElementById("input-imu-drift"),
    btnFaultGps: document.getElementById("btn-fault-gps"),
    btnFaultLidar: document.getElementById("btn-fault-lidar"),
    btnFaultSteer: document.getElementById("btn-fault-steer"),

    // TEKNOFEST Görev & Puan Kartı elemanları
    panelCompetition: document.getElementById("panel-competition"),
    compScorePill: document.getElementById("comp-score-pill"),
    compCollisions: document.getElementById("comp-collisions"),
    compLaneVio: document.getElementById("comp-lane-vio"),
    compTasks: document.getElementById("comp-tasks"),
    chkAutoMission: document.getElementById("chk-auto-mission"),
    btnCompLoad: document.getElementById("btn-comp-load"),
    btnCompLight: document.getElementById("btn-comp-light"),
    btnCompClear: document.getElementById("btn-comp-clear"),
    statusDot: document.getElementById("status-dot"),
    statusLabel: document.getElementById("status-label"),
    simClock: document.getElementById("sim-clock"),
    fpsBadge: document.getElementById("fps-badge"),
    sidebarSubtabs: document.getElementById("sidebar-subtabs"),
    panelSetpoint: document.getElementById("panel-setpoint"),
    panelPhysics: document.getElementById("panel-physics"),
    rowPhysicsMode: document.getElementById("row-physics-mode"),
    rowSurfaceMu: document.getElementById("row-surface-mu"),
    panelSysid: document.getElementById("panel-sysid"),
    sysidBehaviorBadge: document.getElementById("sysid-behavior-badge"),
    sysidLEst: document.getElementById("sysid-l-est"),
    sysidKus: document.getElementById("sysid-kus"),
    sysidBeta: document.getElementById("sysid-beta"),
    sysidSamples: document.getElementById("sysid-samples"),
    btnSysidApply: document.getElementById("btn-sysid-apply"),
    btnSysidReset: document.getElementById("btn-sysid-reset"),

    btnToggle: document.getElementById("btn-toggle"),
    btnToggleIcon: document.getElementById("btn-toggle-icon"),
    btnToggleText: document.getElementById("btn-toggle-text"),
    btnReset: document.getElementById("btn-reset"),
    btnDisturbance: document.getElementById("btn-disturbance"),
    btnDisturbanceText: document.getElementById("btn-disturbance-text"),

    metricLabel1: document.getElementById("metric-label-1"),
    metricLabel2: document.getElementById("metric-label-2"),
    metricLabel3: document.getElementById("metric-label-3"),
    metricLabel4: document.getElementById("metric-label-4"),
    metricVal1: document.getElementById("metric-val-1"),
    metricVal2: document.getElementById("metric-val-2"),
    metricVal3: document.getElementById("metric-val-3"),
    metricVal4: document.getElementById("metric-val-4"),

    compareRmseCard: document.getElementById("compare-rmse-card"),
    comparePrimaryName: document.getElementById("compare-primary-name"),
    comparePrimaryRmse: document.getElementById("compare-primary-rmse"),
    comparePrimaryMax: document.getElementById("compare-primary-max"),
    compareGhostName: document.getElementById("compare-ghost-name"),
    compareGhostRmse: document.getElementById("compare-ghost-rmse"),
    compareGhostMax: document.getElementById("compare-ghost-max"),
    compareWinnerBadge: document.getElementById("compare-winner-badge"),

    chart1Title: document.getElementById("chart-1-title"),
    chart2Title: document.getElementById("chart-2-title"),
    legErr: document.getElementById("leg-err"),
    legP: document.getElementById("leg-p"),
    legI: document.getElementById("leg-i"),
    legD: document.getElementById("leg-d"),

    panelPresets: document.getElementById("panel-presets"),
    panelPid: document.getElementById("panel-pid"),
    panelPurePursuit: document.getElementById("panel-pure-pursuit"),
    panelStanley: document.getElementById("panel-stanley"),

    chkAntiWindup: document.getElementById("chk-anti-windup"),
    sliderKp: document.getElementById("slider-kp"),
    inputKp: document.getElementById("input-kp"),
    sliderKi: document.getElementById("slider-ki"),
    inputKi: document.getElementById("input-ki"),
    sliderKd: document.getElementById("slider-kd"),
    inputKd: document.getElementById("input-kd"),

    // Pure Pursuit kontrolleri
    ppEffectiveLd: document.getElementById("pp-effective-ld"),
    rowPpLd: document.getElementById("row-pp-ld"),
    sliderPpLd: document.getElementById("slider-pp-ld"),
    inputPpLd: document.getElementById("input-pp-ld"),
    chkPpDynamic: document.getElementById("chk-pp-dynamic"),
    rowPpKdd: document.getElementById("row-pp-kdd"),
    sliderPpKdd: document.getElementById("slider-pp-kdd"),
    inputPpKdd: document.getElementById("input-pp-kdd"),
    rowPpLmin: document.getElementById("row-pp-lmin"),
    sliderPpLmin: document.getElementById("slider-pp-lmin"),
    inputPpLmin: document.getElementById("input-pp-lmin"),

    // Stanley kontrolleri
    sliderStK: document.getElementById("slider-st-k"),
    inputStK: document.getElementById("input-st-k"),
    sliderStKs: document.getElementById("slider-st-ks"),
    inputStKs: document.getElementById("input-st-ks"),

    // Setpoint & Fizik
    setpointSectionTitle: document.getElementById("setpoint-section-title"),
    setpointUnit: document.getElementById("setpoint-unit"),
    setpointLabel: document.getElementById("setpoint-label"),
    sliderSetpoint: document.getElementById("slider-setpoint"),
    inputSetpoint: document.getElementById("input-setpoint"),

    rowMaxSteer: document.getElementById("row-max-steer"),
    sliderMaxSteer: document.getElementById("slider-max-steer"),
    inputMaxSteer: document.getElementById("input-max-steer"),

    rowCurveSpeedToggle: document.getElementById("row-curve-speed-toggle"),
    chkCurveSpeed: document.getElementById("chk-curve-speed"),
    rowMaxLatAccel: document.getElementById("row-max-lat-accel"),
    sliderMaxLatAccel: document.getElementById("slider-max-lat-accel"),
    inputMaxLatAccel: document.getElementById("input-max-lat-accel"),

    rowSlewRate: document.getElementById("row-slew-rate"),
    sliderSlewRate: document.getElementById("slider-slew-rate"),
    inputSlewRate: document.getElementById("input-slew-rate"),

    rowDeadband: document.getElementById("row-deadband"),
    sliderDeadband: document.getElementById("slider-deadband"),
    inputDeadband: document.getElementById("input-deadband"),

    labelMass: document.getElementById("label-mass"),
    unitMass: document.getElementById("unit-mass"),
    sliderMass: document.getElementById("slider-mass"),
    inputMass: document.getElementById("input-mass"),

    labelDrag: document.getElementById("label-drag"),
    unitDrag: document.getElementById("unit-drag"),
    sliderDrag: document.getElementById("slider-drag"),
    inputDrag: document.getElementById("input-drag"),

    unitNoise: document.getElementById("unit-noise"),
    sliderNoise: document.getElementById("slider-noise"),
    inputNoise: document.getElementById("input-noise"),

    sliderDelay: document.getElementById("slider-delay"),
    inputDelay: document.getElementById("input-delay"),

    // Modal
    btnExportCode: document.getElementById("btn-export-code"),
    codeModal: document.getElementById("code-modal"),
    modalSubtitle: document.getElementById("modal-subtitle"),
    btnCloseModal: document.getElementById("btn-close-modal"),
    generatedCode: document.getElementById("generated-code"),
    btnCopyCode: document.getElementById("btn-copy-code"),
    copyFeedback: document.getElementById("copy-feedback"),
  };

  // Canvas & Grafikler
  const renderer = new ns.SimRenderer(document.getElementById("sim-canvas"));

  const outputChart = new ns.ScrollingChart(document.getElementById("chart-output"), {
    maxPoints: 360,
    unit: "m/s",
    series: [
      { key: "measured", color: "rgba(56, 189, 248, 0.35)", width: 1.1, visible: true },
      { key: "setpoint", color: "#e4e4e7", width: 1.5, dashed: true, visible: true },
      { key: "output", color: "#38bdf8", width: 2.0, visible: true },
    ],
  });

  const pidChart = new ns.ScrollingChart(document.getElementById("chart-pid"), {
    maxPoints: 360,
    unit: "N / hata",
    series: [
      { key: "error", color: "#ef4444", width: 1.6, visible: true },
      { key: "p", color: "#38bdf8", width: 1.6, visible: true },
      { key: "i", color: "#f59e0b", width: 1.6, visible: true },
      { key: "d", color: "#a855f7", width: 1.5, visible: true },
    ],
  });

  function bindSliderAndInput(slider, input, onChange) {
    slider.addEventListener("input", () => {
      const val = parseFloat(slider.value);
      input.value = val;
      onChange(val);
    });
    input.addEventListener("change", () => {
      let val = parseFloat(input.value);
      if (!Number.isFinite(val)) val = parseFloat(slider.value);
      const min = parseFloat(slider.min);
      const max = parseFloat(slider.max);
      val = Math.max(min, Math.min(max, val));
      input.value = val;
      slider.value = val;
      onChange(val);
    });
  }

  function setSliderConfig(slider, input, cfg, value) {
    slider.min = cfg.min;
    slider.max = cfg.max;
    slider.step = cfg.step;
    input.min = cfg.min;
    input.max = cfg.max;
    input.step = cfg.step;
    slider.value = value;
    input.value = value;
  }

  function clearPresetHighlight() {
    state.activePreset = null;
    document.querySelectorAll(".preset-btn").forEach((b) => b.classList.remove("active"));
  }

  function syncGhostParams() {
    state.ghostVehicle.wheelbase = state.lateral.wheelbase;
    state.ghostVehicle.speed = state.lateral.speed;
    state.ghostVehicle.maxSteer = state.lateral.maxSteer;
    state.ghostVehicle.steerSlewRateDeg = state.lateral.steerSlewRateDeg;
    state.ghostVehicle.steerDeadbandDeg = state.lateral.steerDeadbandDeg;
    state.ghostVehicle.lateralDamping = state.lateral.lateralDamping;
    state.ghostVehicle.roadProfile = state.lateral.roadProfile;
    state.ghostVehicle.setCustomPath(state.waypointEditor.path, state.waypointEditor.closedLoop);
    state.ghostPid.outMin = -state.lateral.maxSteer;
    state.ghostPid.outMax = state.lateral.maxSteer;
  }

  function syncCustomTrackToVehicles(realignStart = false) {
    const ed = state.waypointEditor;
    state.lateral.setCustomPath(ed.path, ed.closedLoop);
    state.ghostVehicle.setCustomPath(ed.path, ed.closedLoop);
    el.wpCountBadge.textContent = `${ed.waypoints.length} nokta`;
    if (realignStart && state.lateral.roadProfile === "custom") {
      resetSimulation();
    }
  }

  function updatePurePursuitLdBadge() {
    const eff = state.purePursuit.getEffectiveLookahead(state.lateral.speed);
    el.ppEffectiveLd.textContent = `Ld: ${eff.toFixed(1)} m`;
  }

  function setSidebarSubtab(tabKey) {
    state.sidebarTab = tabKey;
    document.querySelectorAll("#sidebar-subtabs .subtab-btn").forEach((b) => {
      const active = b.dataset.subtab === tabKey;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    updateLateralPanelsVisibility();
  }

  /**
   * Sağ panelde aktif moda, algoritmaya ve Kokpit Alt-Sekmesine göre kartları gösterir.
   */
  function updateLateralPanelsVisibility() {
    const isLat = state.mode === "lateral";
    const isPid = !isLat || state.lateralAlgo === "pid";
    const isPP = isLat && state.lateralAlgo === "pure_pursuit";
    const isSt = isLat && state.lateralAlgo === "stanley";

    el.sidebarSubtabs.classList.toggle("hidden", !isLat);

    const showCtrl = !isLat || state.sidebarTab === "control";
    const showPerc = isLat && state.sidebarTab === "perception";
    const showTrack = isLat && state.sidebarTab === "track";
    const showBus = isLat && state.sidebarTab === "bus";

    el.panelPresets.classList.toggle("hidden", !(isPid && showCtrl));
    el.panelPid.classList.toggle("hidden", !(isPid && showCtrl));
    el.panelPurePursuit.classList.toggle("hidden", !(isPP && showCtrl));
    el.panelStanley.classList.toggle("hidden", !(isSt && showCtrl));
    el.panelSetpoint.classList.toggle("hidden", !showCtrl);
    el.panelPhysics.classList.toggle("hidden", !showCtrl);

    el.panelLidar.classList.toggle("hidden", !showPerc);
    el.panelSysid.classList.toggle("hidden", !showPerc);
    el.panelEkfFaults.classList.toggle("hidden", !showPerc);

    el.panelCompetition.classList.toggle("hidden", !showTrack);
    el.panelWaypointEditor.classList.toggle("hidden", !showTrack);

    el.panelCanBus.classList.toggle("hidden", !showBus);
    el.panelRosBridge.classList.toggle("hidden", !showBus);

    el.obstacleToolbar.classList.toggle("hidden", !isLat);
    el.recControls.classList.toggle("hidden", !isLat);
    el.rowPhysicsMode.classList.toggle("hidden", !isLat);
    el.rowSurfaceMu.classList.toggle("hidden", !(isLat && state.lateral.physicsMode === "dynamic"));
    el.rowMaxSteer.classList.toggle("hidden", !isLat);
    el.rowSlewRate.classList.toggle("hidden", !isLat);
    el.rowDeadband.classList.toggle("hidden", !isLat);
    el.rowCurveSpeedToggle.classList.toggle("hidden", !isLat);
    el.rowMaxLatAccel.classList.toggle("hidden", !(isLat && state.autoCurvatureSpeed));

    el.compareRmseCard.classList.toggle("hidden", !(isLat && state.compareMode));
    el.selectGhostAlgo.classList.toggle("hidden", !state.compareMode);

    if (isLat) {
      el.canvasTitle.textContent = `2D Robotaksi Şerit Takibi — ${ALGO_NAMES[state.lateralAlgo]}`;
      el.canvasFormula.textContent = ALGO_FORMULAS[state.lateralAlgo];

      // Metrik başlıkları (Mod B)
      el.metricLabel1.textContent = "Maks. Cross-Track Error";
      el.metricLabel2.textContent = "Ortalama Sapma (RMSE)";
      el.metricLabel3.textContent = "Direksiyon Yumuşaklığı";
      el.metricLabel4.textContent = "Anlık Hata (CTE)";

      el.chart1Title.textContent = "Yörünge Takibi (Y Konumu vs Referans)";
      if (isPid) {
        el.chart2Title.textContent = "Hata (CTE) ve P / I / D Bileşenleri";
        el.legErr.textContent = "CTE";
        el.legP.textContent = "P";
        el.legI.textContent = "I";
        el.legD.textContent = "D";
        pidChart.setUnit("m / rad");
      } else {
        el.chart2Title.textContent = "CTE, Direksiyon (δ) & Konfor Telemetrisi";
        el.legErr.textContent = "CTE (m)";
        el.legP.textContent = "δ (rad)";
        el.legI.textContent = "δ̇ (°/s÷30)";
        el.legD.textContent = state.compareMode ? "Ghost CTE" : "ψ_e / α";
        pidChart.setUnit("m / rad");
      }
      updatePurePursuitLdBadge();
    } else {
      el.metricLabel1.textContent = "Aşma Yüzdesi (Overshoot)";
      el.metricLabel2.textContent = "Yükselme Süresi (Rise Time)";
      el.metricLabel3.textContent = "Oturma Süresi (Settling ±%2)";
      el.metricLabel4.textContent = "Kalıcı Durum Hatası (e_ss)";

      el.chart1Title.textContent = "Çıkış vs Hedef (Output / Setpoint)";
      el.chart2Title.textContent = "Hata ve P / I / D Bileşenleri";
      el.legErr.textContent = "Hata";
      el.legP.textContent = "P";
      el.legI.textContent = "I";
      el.legD.textContent = "D";
    }
  }

  function setLateralAlgorithm(algo) {
    state.lateralAlgo = algo;
    document.querySelectorAll("#algo-switcher .seg-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.algo === algo);
    });

    // Karşılaştırma modunda hayalet araç birincil ile aynı olmasın
    if (state.ghostAlgo === algo) {
      const alternatives = ["stanley", "pure_pursuit", "pid"].filter((a) => a !== algo);
      state.ghostAlgo = alternatives[0];
      el.selectGhostAlgo.value = state.ghostAlgo;
    }

    if (algo === "ros2") {
      setSidebarSubtab("bus");
    } else {
      updateLateralPanelsVisibility();
    }
    resetSimulation();
  }

  function applyPreset(presetKey, shouldReset = true) {
    const preset = PRESETS[state.mode][presetKey];
    if (!preset) return;

    state.activePreset = presetKey;
    document.querySelectorAll(".preset-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.preset === presetKey);
    });

    state.pid.kp = preset.kp;
    state.pid.ki = preset.ki;
    state.pid.kd = preset.kd;
    state.pid.antiWindup = preset.antiWindup;
    state.delayMs = preset.delay;
    state.noiseStd = preset.noise;
    state.delayBuffer.setDelay(state.delayMs);
    state.ghostDelayBuffer.setDelay(state.delayMs);

    el.sliderKp.value = preset.kp;
    el.inputKp.value = preset.kp;
    el.sliderKi.value = preset.ki;
    el.inputKi.value = preset.ki;
    el.sliderKd.value = preset.kd;
    el.inputKd.value = preset.kd;
    el.chkAntiWindup.checked = preset.antiWindup;

    el.sliderDelay.value = preset.delay;
    el.inputDelay.value = preset.delay;
    el.sliderNoise.value = preset.noise;
    el.inputNoise.value = preset.noise;

    if (shouldReset) resetSimulation();
  }

  function switchMode(newMode) {
    const isModC = newMode === "can_analyzer";
    const isModD = newMode === "parking";
    const isSim = !isModC && !isModD;

    el.tabModeA.classList.toggle("active", newMode === "longitudinal");
    el.tabModeA.setAttribute("aria-selected", String(newMode === "longitudinal"));
    el.tabModeB.classList.toggle("active", newMode === "lateral");
    el.tabModeB.setAttribute("aria-selected", String(newMode === "lateral"));
    el.tabModeC.classList.toggle("active", isModC);
    el.tabModeC.setAttribute("aria-selected", String(isModC));
    el.tabModeD.classList.toggle("active", isModD);
    el.tabModeD.setAttribute("aria-selected", String(isModD));

    el.simWorkspace.classList.toggle("hidden", !isSim);
    el.canAnalyzerWorkspace.classList.toggle("hidden", !isModC);
    el.parkingWorkspace.classList.toggle("hidden", !isModD);

    if (!isSim) {
      if (state.replay && state.replay.active) exitReplayMode();
      setRunning(false);
      if (isModC && typeof modCCharts !== "undefined") {
        requestAnimationFrame(() => modCCharts.renderAll());
      }
      if (isModD && typeof parkingRenderer !== "undefined") {
        requestAnimationFrame(() => parkingRenderer.render(parkingPlanner));
      }
      return;
    }

    if (newMode === "longitudinal" && state.replay && state.replay.active) {
      exitReplayMode();
    }
    state.mode = newMode;
    const isLong = newMode === "longitudinal";

    el.lateralAlgoBar.classList.toggle("hidden", isLong);
    el.roadProfileBar.classList.toggle("hidden", isLong);

    if (isLong) {
      el.canvasTitle.textContent = "1D Araç Dinamiği — Hız Sabitleme";
      el.canvasFormula.textContent = "m·dv/dt = F_motor − b·v − F_bozucu (RK4)";
      el.btnDisturbanceText.textContent = "Rüzgar / Eğim Uygula";
      state.pid.outMin = -state.longitudinal.maxForce;
      state.pid.outMax = state.longitudinal.maxForce;
      outputChart.setUnit("m/s");
      pidChart.setUnit("N (ölçekli)");
    } else {
      el.btnDisturbanceText.textContent = "Yanal Kayma Uygula";
      state.pid.outMin = -state.lateral.maxSteer;
      state.pid.outMax = state.lateral.maxSteer;
      outputChart.setUnit("m (y konumu)");
      pidChart.setUnit("m / rad");
    }

    const lim = MODE_LIMITS[newMode];
    const preset = PRESETS[newMode].critically_damped;

    setSliderConfig(el.sliderKp, el.inputKp, lim.kp, preset.kp);
    setSliderConfig(el.sliderKi, el.inputKi, lim.ki, preset.ki);
    setSliderConfig(el.sliderKd, el.inputKd, lim.kd, preset.kd);

    el.setpointSectionTitle.textContent = lim.setpoint.title;
    el.setpointUnit.textContent = lim.setpoint.unit;
    el.setpointLabel.textContent = lim.setpoint.label;
    state.setpoint = lim.setpoint.defaultVal;
    if (!isLong) {
      state.desiredLateralSpeed = lim.setpoint.defaultVal;
      state.lateral.speed = lim.setpoint.defaultVal;
    }
    setSliderConfig(el.sliderSetpoint, el.inputSetpoint, lim.setpoint, lim.setpoint.defaultVal);

    el.labelMass.textContent = lim.mass.label;
    el.unitMass.textContent = lim.mass.unit;
    setSliderConfig(el.sliderMass, el.inputMass, lim.mass, lim.mass.defaultVal);
    if (isLong) state.longitudinal.mass = lim.mass.defaultVal;
    else state.lateral.wheelbase = lim.mass.defaultVal;

    el.labelDrag.textContent = lim.drag.label;
    el.unitDrag.textContent = lim.drag.unit;
    setSliderConfig(el.sliderDrag, el.inputDrag, lim.drag, lim.drag.defaultVal);
    if (isLong) state.longitudinal.drag = lim.drag.defaultVal;
    else state.lateral.lateralDamping = lim.drag.defaultVal;

    el.unitNoise.textContent = lim.noise.unit;
    setSliderConfig(el.sliderNoise, el.inputNoise, lim.noise, preset.noise);

    syncGhostParams();
    updateLateralPanelsVisibility();
    applyPreset("critically_damped", true);
  }

  function resetSimulation() {
    state.simTime = 0;
    state.pid.reset();
    state.ghostPid.reset();
    state.purePursuit.reset();
    state.stanley.reset();
    state.delayBuffer.reset(0);
    state.ghostDelayBuffer.reset(0);

    state.longitudinal.reset();
    state.lateral.reset();
    state.lateral.speed = state.desiredLateralSpeed;
    state.perception.reset();
    state.canBus.reset();
    state.faults.reset();
    state.competition.resetScore();
    state.frenet.reset();
    state.sysid.reset();
    state.ekf.reset(state.lateral.x, state.lateral.y, state.lateral.psi);
    syncGhostParams();
    state.ghostVehicle.speed = state.desiredLateralSpeed;
    state.ghostVehicle.reset();
    state.lateralDebug = null;
    state.lidar.scan(state.lateral, state.obstacles.obstacles);

    outputChart.clear();
    pidChart.clear();

    state.metrics.reset(0, 0, state.setpoint);
    state.lateralMetrics.reset();
    state.ghostMetrics.reset();

    updateMetricsUI();
    el.simClock.textContent = "00.0s";
  }

  function setRunning(running) {
    state.running = running;
    el.statusDot.classList.toggle("paused", !running);
    el.statusLabel.textContent = running ? "Çalışıyor" : "Duraklatıldı";
    el.btnToggleIcon.textContent = running ? "⏸" : "▶";
    el.btnToggleText.textContent = running ? "Duraklat" : "Başlat";
  }

  function updateMetricsUI() {
    if (state.mode === "longitudinal") {
      const m = state.metrics.getSummary("m/s");
      el.metricVal1.textContent = m.overshoot;
      el.metricVal2.textContent = m.riseTime;
      el.metricVal3.textContent = m.settlingTime;
      el.metricVal4.textContent = m.sse;
    } else {
      const m = state.lateralMetrics.getSummary();
      el.metricVal1.textContent = m.maxCte;
      el.metricVal2.textContent = m.rmse;
      el.metricVal3.textContent = m.smoothness;
      el.metricVal4.textContent = m.currentCte;

      // LiDAR canlı telemetri göstergesi (En yakın engel mesafesi, açısı ve TTC)
      const l = state.lidar;
      el.lidarMinDist.classList.remove("danger", "warn");
      el.lidarTtc.classList.remove("danger", "warn");

      if (l.enabled && Number.isFinite(l.minDist)) {
        el.lidarMinDist.textContent = `${l.minDist.toFixed(2)} m`;
        const signA = l.minAngleDeg >= 0 ? "+" : "";
        el.lidarMinAngle.textContent = `${signA}${l.minAngleDeg.toFixed(0)}°`;

        if (l.minDist <= state.perception.aebDistance) {
          el.lidarMinDist.classList.add("danger");
        } else if (l.minDist <= state.perception.aebDistance * 1.8) {
          el.lidarMinDist.classList.add("warn");
        }

        if (Number.isFinite(l.ttc) && l.ttc < 99) {
          el.lidarTtc.textContent = `${l.ttc.toFixed(2)} s`;
          if (l.ttc <= 1.2) el.lidarTtc.classList.add("danger");
          else if (l.ttc <= 2.5) el.lidarTtc.classList.add("warn");
        } else {
          el.lidarTtc.textContent = "∞";
        }
      } else {
        el.lidarMinDist.textContent = "—";
        el.lidarMinAngle.textContent = "—";
        el.lidarTtc.textContent = "∞";
      }

      // ROS 2 Köprüsü canlı ping ve komut göstergesi
      const rb = state.rosBridge;
      el.rosPingLabel.textContent =
        rb.isConnected() && rb.pingMs !== null ? `Ping: ${rb.pingMs.toFixed(0)} ms` : "Ping: —";
      if (rb.hasReceivedCmd) {
        el.rosCmdV.textContent = `${rb.cmdTargetSpeed.toFixed(1)} m/s`;
        const deg = (rb.cmdSteerAngle * 180) / Math.PI;
        el.rosCmdSteer.textContent = `${deg >= 0 ? "+" : ""}${deg.toFixed(1)}°`;
      } else {
        el.rosCmdV.textContent = "—";
        el.rosCmdSteer.textContent = "—";
      }
      el.rosWatchdogStat.classList.remove("danger", "warn");
      if (state.lateralAlgo === "ros2") {
        if (rb.watchdogTriggered) {
          el.rosWatchdogStat.textContent = "DURDU";
          el.rosWatchdogStat.classList.add("danger");
        } else {
          el.rosWatchdogStat.textContent = "Aktif";
        }
      } else {
        el.rosWatchdogStat.textContent = rb.isConnected() ? "Yayın" : "Hazır";
      }

      // CAN-Bus & DBC Monitor canlı hex tablosu ve çözümlenmiş sinyal görünümü
      updateCanMonitorUI();

      // EKF & Arıza Enjeksiyonu canlı telemetrisi
      el.ekfErrVal.textContent = `${state.ekf.posError.toFixed(2)} m`;
      el.ekfErrVal.classList.toggle("danger", state.ekf.posError > 0.6);
      el.ekfErrVal.classList.toggle("warn", state.ekf.posError > 0.3 && state.ekf.posError <= 0.6);
      el.ekfSigmaVal.textContent = `${state.ekf.sigmaXY.toFixed(2)} m`;
      el.faultDropVal.textContent = `${state.faults.droppedCanPackets} pkt`;

      // Sistem Tanılama (SysID) canlı göstergeleri
      const sid = state.sysid.getRecommendation();
      el.sysidBehaviorBadge.textContent = sid.behavior;
      el.sysidLEst.textContent = sid.wheelbaseEst !== null ? `${sid.wheelbaseEst.toFixed(2)} m` : "—";
      el.sysidKus.textContent = `${sid.kusDegPerG >= 0 ? "+" : ""}${sid.kusDegPerG.toFixed(1)}°/g`;
      el.sysidBeta.textContent = `${state.lateral.slipAngleDeg.toFixed(1)}°`;
      el.sysidBeta.classList.toggle("warn", Math.abs(state.lateral.slipAngleDeg) > 4.0);
      el.sysidSamples.textContent = `${sid.samples} örn.`;

      // TEKNOFEST Puan Kartı güncellemesi
      const cs = state.competition.getSummary();
      el.compScorePill.textContent = `${cs.score} · ${cs.passed ? "GEÇTİ" : "KALDI"}`;
      el.compScorePill.className = `ros-status-pill ${cs.passed ? "connected" : "error"}`;
      el.compCollisions.textContent = String(cs.collisions);
      el.compCollisions.classList.toggle("danger", cs.collisions > 0);
      el.compLaneVio.textContent = `${cs.laneViolationSec.toFixed(1)}s`;
      el.compLaneVio.classList.toggle("warn", cs.laneViolationSec > 0.5);
      el.compTasks.textContent = `${cs.stopsCompleted} / ${cs.redLightViolations} ihlal`;

      if (state.compareMode) {
        const g = state.ghostMetrics.getSummary();
        el.comparePrimaryName.textContent = ALGO_NAMES[state.lateralAlgo];
        el.comparePrimaryRmse.textContent = m.rmse;
        el.comparePrimaryMax.textContent = m.maxCte;

        el.compareGhostName.textContent = ALGO_NAMES[state.ghostAlgo];
        el.compareGhostRmse.textContent = g.rmse;
        el.compareGhostMax.textContent = g.maxCte;

        el.compareWinnerBadge.classList.remove("win-primary", "win-ghost");
        if (state.simTime > 0.5) {
          if (m.rmseRaw <= g.rmseRaw) {
            el.compareWinnerBadge.textContent = `◀ ${ALGO_NAMES[state.lateralAlgo]}`;
            el.compareWinnerBadge.classList.add("win-primary");
          } else {
            el.compareWinnerBadge.textContent = `${ALGO_NAMES[state.ghostAlgo]} ▶`;
            el.compareWinnerBadge.classList.add("win-ghost");
          }
        } else {
          el.compareWinnerBadge.textContent = "VS";
        }
      }
    }
  }

  /**
   * Belirli bir yanal araç + algoritma için kontrol komutunu hesaplar.
   */
  function computeLateralControl(algo, vehicle, pidCtrl, noiseY, dt) {
    if (algo === "pure_pursuit") {
      return state.purePursuit.compute(vehicle, noiseY);
    }
    if (algo === "stanley") {
      return state.stanley.compute(vehicle, noiseY);
    }
    // Varsayılan: PID (özel 2D parkurda imzalı CTE üzerinden çalışır)
    if (vehicle.roadProfile === "custom") {
      const cte = vehicle.getCrossTrackError();
      const res = pidCtrl.compute(0, -cte + noiseY, dt);
      return { output: res.output, debug: null, pidRes: res };
    }
    const refY = vehicle.getReferenceY(vehicle.x);
    const measuredY = vehicle.y + noiseY;
    const res = pidCtrl.compute(refY, measuredY, dt);
    return { output: res.output, debug: null, pidRes: res };
  }

  function stepSimulation(dt) {
    state.simTime += dt;
    const noise = state.noiseStd > 0 ? ns.gaussianRandom() * state.noiseStd : 0;

    if (state.mode === "longitudinal") {
      const actual = state.longitudinal.v;
      const measured = actual + noise;
      const pidOut = state.pid.compute(state.setpoint, measured, dt);
      const delayedCmd = state.delayBuffer.push(pidOut.output);
      state.longitudinal.step(delayedCmd, dt);
      state.metrics.update(state.simTime, state.setpoint, state.longitudinal.v, "longitudinal");

      return {
        setpoint: state.setpoint,
        actual: state.longitudinal.v,
        measured,
        error: pidOut.error,
        p: pidOut.p / 100,
        i: pidOut.i / 100,
        d: pidOut.d / 100,
      };
    }

    // MOD B: 1) Arıza Enjeksiyonu & Sanal 2D LiDAR Taraması
    state.faults.step(dt);
    if (state.faults.lidarBlindTimer > 0) {
      // LiDAR körlüğü enjekte edildi: engelleri görmez
      state.lidar.scan(state.lateral, []);
    } else {
      state.lidar.scan(state.lateral, state.obstacles.obstacles);
    }

    let ctrl;
    if (state.lateralAlgo === "ros2") {
      // HARİCİ KONTROL (ROS 2): Dahili PID/PP/Stanley devre dışı, WebSocket komutu + 500ms Watchdog
      const ext = state.rosBridge.getExternalControl(state.lateral, dt);
      state.lateral.speed = ext.targetSpeed;
      state.lateral.lateralOffset = 0;
      state.perception.aebActive = false;
      state.perception.avoidanceActive = false;
      ctrl = { output: ext.steerAngle, debug: null };
    } else {
      // Viraja Göre Otomatik Hız Planlayıcısı (Mod A + B Birleşimi)
      let speedSetpoint = state.desiredLateralSpeed;
      if (state.autoCurvatureSpeed) {
        const previewDist = Math.max(6.0, state.lateral.speed * 0.9);
        const maxK = state.lateral.getLookaheadMaxCurvature(previewDist);
        if (maxK > 1e-4) {
          const safeCurveV = Math.sqrt(state.maxLatAccel / maxK);
          speedSetpoint = Math.max(3.0, Math.min(state.desiredLateralSpeed, safeCurveV));
        }
      }

      // TEKNOFEST Görev Objeleri (Trafik Işığı & Durak) ve Puanlama
      const mission = state.competition.step(state.lateral, state.obstacles.obstacles, dt);
      state.competitionTelemetry = mission.telemetry;
      if (mission.mustStop) {
        speedSetpoint = 0;
      } else if (mission.speedCap !== null) {
        speedSetpoint = Math.min(speedSetpoint, mission.speedCap);
      }

      state.curveTargetSpeed = speedSetpoint;

      let plan;
      if (state.perception.reactionMode === "frenet") {
        // Frenet Lattice Planlayıcısı: 7 aday minimum-jerk yörüngeden en güvenlisini seç
        const activeObs = state.faults.lidarBlindTimer > 0 ? [] : state.obstacles.obstacles;
        const fRes = state.frenet.plan(state.lateral, activeObs, speedSetpoint, dt);
        state.perception.aebActive = fRes.allBlocked;
        state.perception.avoidanceActive = Math.abs(fRes.lateralOffset) > 0.25;
        plan = {
          targetSpeed: fRes.targetSpeed,
          lateralOffset: fRes.lateralOffset,
          aebActive: fRes.allBlocked,
        };
      } else {
        state.frenet.candidates = [];
        state.frenet.bestPathPoints = [];
        plan = state.perception.update(state.lidar, state.lateral, speedSetpoint, dt);
      }

      // Yumuşak boylamsal hız takibi (AEB aktif değilken gerçekçi ivme/fren limitleriyle)
      if (plan.aebActive) {
        state.lateral.speed = plan.targetSpeed;
      } else {
        const diffV = plan.targetSpeed - state.lateral.speed;
        const rateLimit = diffV >= 0 ? 3.8 : 7.5; // Hızlanma 3.8 m/s^2, viraj freni 7.5 m/s^2
        state.lateral.speed += Math.sign(diffV) * Math.min(Math.abs(diffV), rateLimit * dt);
      }

      state.lateral.lateralOffset = plan.lateralOffset;
      ctrl = computeLateralControl(state.lateralAlgo, state.lateral, state.pid, noise, dt);
    }

    // MOD B: 2) Birincil Araç Fizik Adımı (CAN E-Stop aktifse aracı acil frenle)
    if (state.canBus.estopInjected) {
      state.lateral.speed = Math.max(0, state.lateral.speed - 18.0 * dt);
    }

    const refY = state.lateral.getReferenceY(state.lateral.x);
    const measuredY = state.lateral.y + noise;
    state.lateralDebug = ctrl.debug;

    const delayedSteer = state.delayBuffer.push(ctrl.output);
    // Direksiyon aktüatörü donma arızası aktifse mevcut açıda kilitle
    const appliedSteer =
      state.faults.steerFreezeTimer > 0 ? state.faults.frozenSteerAngle : delayedSteer;
    state.lateral.step(appliedSteer, dt);

    // 2D Sensör Füzyonu (EKF) ve Çevrimiçi Sistem Tanılama (SysID) güncellemesi
    state.ekf.update(state.lateral, dt);
    state.sysid.observe(state.lateral);

    const actualCte = state.lateral.getCrossTrackError();
    state.lateralMetrics.update(actualCte, state.lateral.steerRateDeg);

    // Sanal CAN-Bus çerçevelerini üret ve paket kaybı enjeksiyonunu uygula
    const emittedCan = state.canBus.update(state);
    if (emittedCan.length > 0 && state.rosBridge.isConnected()) {
      const forwarded = emittedCan.filter(() => !state.faults.shouldDropCanPacket());
      if (forwarded.length > 0) {
        state.rosBridge.publishCanFrames(forwarded);
      }
    } else if (emittedCan.length > 0 && state.faults.canDropRate > 0) {
      // Bağlı değilken de CAN paket kaybı sayacını test edebilmek için simüle et
      emittedCan.forEach(() => state.faults.shouldDropCanPacket());
    }

    // Bağlıysa telemetriyi ROS 2 WebSocket köprüsüne yayınla (10/20/50 Hz)
    state.rosBridge.publishTelemetryIfDue(state);

    // MOD B: Hayalet Araç (Karşılaştırma Modu açıksa)
    let ghostCte = 0;
    if (state.compareMode) {
      const gCtrl = computeLateralControl(state.ghostAlgo, state.ghostVehicle, state.ghostPid, noise, dt);
      const gDelayed = state.ghostDelayBuffer.push(gCtrl.output);
      state.ghostVehicle.step(gDelayed, dt);
      ghostCte = state.ghostVehicle.getCrossTrackError();
      state.ghostMetrics.update(ghostCte, state.ghostVehicle.steerRateDeg);
    }

    if (state.lateralAlgo === "pid" && ctrl.pidRes) {
      return {
        setpoint: refY,
        actual: state.lateral.y,
        measured: measuredY,
        error: actualCte,
        p: ctrl.pidRes.p,
        i: ctrl.pidRes.i,
        d: ctrl.pidRes.d,
      };
    }

    const angleMetric =
      ctrl.debug && ctrl.debug.algo === "stanley"
        ? ctrl.debug.headingError
        : ctrl.debug && ctrl.debug.algo === "pure_pursuit"
        ? ctrl.debug.alpha
        : 0;

    return {
      setpoint: refY,
      actual: state.lateral.y,
      measured: measuredY,
      error: actualCte,
      p: state.lateral.steerAngle,
      i: state.lateral.steerRateDeg / 30,
      d: state.compareMode ? ghostCte : angleMetric,
    };
  }

  // Kod Çıktısı Modalı
  function refreshModalCode() {
    const activeName =
      state.mode === "longitudinal" ? "Hız Sabitleme (PID)" : `Şerit Takibi — ${ALGO_NAMES[state.lateralAlgo]}`;
    el.modalSubtitle.textContent = `Aktif Mod: ${activeName} | Güncel simülatör parametreleri`;

    const params = {
      mode: state.mode,
      lateralAlgo: state.lateralAlgo,
      kp: state.pid.kp,
      ki: state.pid.ki,
      kd: state.pid.kd,
      outMin: state.pid.outMin,
      outMax: state.pid.outMax,
      antiWindup: state.pid.antiWindup,
      setpoint: state.setpoint,
      wheelbase: state.lateral.wheelbase,
      maxSteer: state.lateral.maxSteer,
      purePursuit: state.purePursuit,
      stanley: state.stanley,
      lidar: state.lidar,
      aebDistance: state.perception.aebDistance,
    };

    if (state.codeLang === "laserscan") {
      el.generatedCode.textContent = ns.generateLaserScanRos2Code(params);
    } else if (state.codeLang === "canbus") {
      el.generatedCode.textContent = ns.generateCanBusPythonCode(params);
    } else if (state.codeLang === "python") {
      el.generatedCode.textContent = ns.generatePythonRos2Code(params);
    } else {
      el.generatedCode.textContent = ns.generateCppCode(params);
    }
  }

  function openCodeModal() {
    refreshModalCode();
    el.copyFeedback.textContent = "";
    el.codeModal.classList.remove("hidden");
  }

  function closeCodeModal() {
    el.codeModal.classList.add("hidden");
  }

  // Olay Dinleyicileri
  el.tabModeA.addEventListener("click", () => switchMode("longitudinal"));
  el.tabModeB.addEventListener("click", () => switchMode("lateral"));
  el.tabModeC.addEventListener("click", () => switchMode("can_analyzer"));
  el.tabModeD.addEventListener("click", () => switchMode("parking"));

  // Kokpit Sağ Panel Alt-Sekmeleri
  document.querySelectorAll("#sidebar-subtabs .subtab-btn").forEach((btn) => {
    btn.addEventListener("click", () => setSidebarSubtab(btn.dataset.subtab));
  });

  // Algoritma Seçici
  document.querySelectorAll("#algo-switcher .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => setLateralAlgorithm(btn.dataset.algo));
  });

  // Karşılaştırma Modu (Ghost Car)
  el.chkCompareMode.addEventListener("change", () => {
    state.compareMode = el.chkCompareMode.checked;
    if (state.compareMode && state.ghostAlgo === state.lateralAlgo) {
      const alt = ["stanley", "pure_pursuit", "pid"].find((a) => a !== state.lateralAlgo);
      state.ghostAlgo = alt;
      el.selectGhostAlgo.value = alt;
    }
    updateLateralPanelsVisibility();
    resetSimulation();
  });

  el.selectGhostAlgo.addEventListener("change", () => {
    state.ghostAlgo = el.selectGhostAlgo.value;
    resetSimulation();
  });

  el.btnToggle.addEventListener("click", () => {
    if (!state.running && state.waypointEditor.editMode) {
      state.waypointEditor.editMode = false;
      el.chkEditTrack.checked = false;
      syncCustomTrackToVehicles(true);
    }
    setRunning(!state.running);
  });
  el.btnReset.addEventListener("click", resetSimulation);
  el.btnDisturbance.addEventListener("click", () => {
    if (state.mode === "longitudinal") {
      state.longitudinal.triggerDisturbance();
    } else {
      const dir = state.lateral.y >= 0 ? -1 : 1;
      state.lateral.triggerDisturbance(dir);
      if (state.compareMode) {
        state.ghostVehicle.triggerDisturbance(dir);
      }
    }
  });

  // Mod B Parkur Seçimi
  function selectRoadProfile(profile) {
    document
      .querySelectorAll("#road-profile-bar .pill-btn")
      .forEach((b) => b.classList.toggle("active", b.dataset.profile === profile));
    state.lateral.roadProfile = profile;
    state.ghostVehicle.roadProfile = profile;
    if (profile === "custom") {
      syncCustomTrackToVehicles(false);
      el.panelWaypointEditor.open = true;
      setSidebarSubtab("track");
    } else if (state.waypointEditor.editMode) {
      state.waypointEditor.editMode = false;
      el.chkEditTrack.checked = false;
    }
    resetSimulation();
  }

  document.querySelectorAll("#road-profile-bar .pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => selectRoadProfile(btn.dataset.profile));
  });

  // Ön Ayar Butonları
  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => applyPreset(btn.dataset.preset, true));
  });

  // PID Sürgüleri
  bindSliderAndInput(el.sliderKp, el.inputKp, (v) => {
    state.pid.kp = v;
    clearPresetHighlight();
  });
  bindSliderAndInput(el.sliderKi, el.inputKi, (v) => {
    state.pid.ki = v;
    clearPresetHighlight();
  });
  bindSliderAndInput(el.sliderKd, el.inputKd, (v) => {
    state.pid.kd = v;
    clearPresetHighlight();
  });
  el.chkAntiWindup.addEventListener("change", () => {
    state.pid.antiWindup = el.chkAntiWindup.checked;
    clearPresetHighlight();
  });

  // Pure Pursuit Sürgüleri
  bindSliderAndInput(el.sliderPpLd, el.inputPpLd, (v) => {
    state.purePursuit.lookaheadDistance = v;
    updatePurePursuitLdBadge();
  });
  el.chkPpDynamic.addEventListener("change", () => {
    const dyn = el.chkPpDynamic.checked;
    state.purePursuit.dynamicLookahead = dyn;
    el.rowPpLd.classList.toggle("hidden", dyn);
    el.rowPpKdd.classList.toggle("hidden", !dyn);
    el.rowPpLmin.classList.toggle("hidden", !dyn);
    updatePurePursuitLdBadge();
  });
  bindSliderAndInput(el.sliderPpKdd, el.inputPpKdd, (v) => {
    state.purePursuit.kdd = v;
    updatePurePursuitLdBadge();
  });
  bindSliderAndInput(el.sliderPpLmin, el.inputPpLmin, (v) => {
    state.purePursuit.minLookahead = v;
    updatePurePursuitLdBadge();
  });

  // Stanley Sürgüleri
  bindSliderAndInput(el.sliderStK, el.inputStK, (v) => {
    state.stanley.gain = v;
  });
  bindSliderAndInput(el.sliderStKs, el.inputStKs, (v) => {
    state.stanley.softening = v;
  });

  // Hedef / İleri Hız
  bindSliderAndInput(el.sliderSetpoint, el.inputSetpoint, (v) => {
    state.setpoint = v;
    if (state.mode === "lateral") {
      state.desiredLateralSpeed = v;
      if (!state.perception.aebActive) {
        state.lateral.speed = v;
      }
      state.ghostVehicle.speed = v;
      updatePurePursuitLdBadge();
    }
  });

  // LiDAR & Engel Algılama Kontrolleri
  el.chkLidarEnabled.addEventListener("change", () => {
    state.lidar.enabled = el.chkLidarEnabled.checked;
    if (!state.lidar.enabled) {
      state.perception.reset();
      state.lateral.lateralOffset = 0;
      state.lateral.speed = state.desiredLateralSpeed;
    }
    state.lidar.scan(state.lateral, state.obstacles.obstacles);
  });

  document.querySelectorAll("#reaction-mode-switcher .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll("#reaction-mode-switcher .seg-btn")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.perception.reactionMode = btn.dataset.reaction;
      if (state.perception.reactionMode !== "aeb") {
        state.perception.aebActive = false;
        state.lateral.speed = state.desiredLateralSpeed;
      }
      if (state.perception.reactionMode !== "avoidance") {
        state.perception.avoidanceActive = false;
        state.lateral.lateralOffset = 0;
      }
    });
  });

  bindSliderAndInput(el.sliderAebDist, el.inputAebDist, (v) => {
    state.perception.aebDistance = v;
  });
  bindSliderAndInput(el.sliderLidarFov, el.inputLidarFov, (v) => {
    state.lidar.fovDeg = v;
  });
  bindSliderAndInput(el.sliderLidarRange, el.inputLidarRange, (v) => {
    state.lidar.maxRange = v;
  });
  bindSliderAndInput(el.sliderLidarRays, el.inputLidarRays, (v) => {
    state.lidar.numRays = v;
  });
  bindSliderAndInput(el.sliderLidarNoise, el.inputLidarNoise, (v) => {
    state.lidar.noiseStd = v;
  });

  // İnteraktif Engel Araç Çubuğu
  document.querySelectorAll("#obstacle-toolbar [data-obstool]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll("#obstacle-toolbar [data-obstool]")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.obstacleTool = btn.dataset.obstool;
    });
  });

  el.btnObsSample.addEventListener("click", () => {
    state.obstacles.loadSampleScenario(state.lateral);
    state.lidar.scan(state.lateral, state.obstacles.obstacles);
  });

  el.btnObsClear.addEventListener("click", () => {
    state.obstacles.clear();
    state.perception.reset();
    state.lateral.lateralOffset = 0;
    state.lateral.speed = state.desiredLateralSpeed;
    state.lidar.scan(state.lateral, state.obstacles.obstacles);
  });

  // Dosya indirme yardımcısı (JSON / CSV)
  function downloadTextFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 500);
  }

  // Parkur Editörü (Waypoint) Kontrolleri
  el.chkEditTrack.addEventListener("change", () => {
    const enabled = el.chkEditTrack.checked;
    state.waypointEditor.editMode = enabled;
    if (enabled) {
      if (state.lateral.roadProfile !== "custom") {
        selectRoadProfile("custom");
      }
      setRunning(false);
    } else {
      syncCustomTrackToVehicles(true);
    }
  });

  el.chkClosedLoop.addEventListener("change", () => {
    state.waypointEditor.setClosedLoop(el.chkClosedLoop.checked);
    syncCustomTrackToVehicles(true);
  });

  el.chkLaneBounds.addEventListener("change", () => {
    state.waypointEditor.showLaneBounds = el.chkLaneBounds.checked;
  });

  el.btnWpUndo.addEventListener("click", () => {
    if (state.waypointEditor.undo()) {
      el.chkClosedLoop.checked = state.waypointEditor.closedLoop;
      syncCustomTrackToVehicles(true);
    }
  });

  el.btnWpClear.addEventListener("click", () => {
    state.waypointEditor.clear();
    syncCustomTrackToVehicles(true);
  });

  el.btnWpDefault.addEventListener("click", () => {
    state.waypointEditor.loadDefaultTrack();
    el.chkClosedLoop.checked = state.waypointEditor.closedLoop;
    syncCustomTrackToVehicles(true);
  });

  el.btnWpExportJson.addEventListener("click", () => {
    const json = state.waypointEditor.exportJSON(state.obstacles.obstacles);
    downloadTextFile("ozel_parkur.json", json, "application/json;charset=utf-8");
  });

  el.btnWpImportJson.addEventListener("click", () => {
    el.inputWpImportJson.value = "";
    el.inputWpImportJson.click();
  });

  el.inputWpImportJson.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const importedObstacles = state.waypointEditor.importJSON(String(reader.result));
        el.chkClosedLoop.checked = state.waypointEditor.closedLoop;
        state.obstacles.clear();
        for (const o of importedObstacles) {
          state.obstacles.addObstacle(o.x, o.y, o.type || "cone", o.heading || 0);
        }
        selectRoadProfile("custom");
        syncCustomTrackToVehicles(true);
      } catch (err) {
        alert("Parkur JSON yüklenemedi: " + err.message);
      }
    };
    reader.readAsText(file);
  });

  el.btnWpExportCsv.addEventListener("click", () => {
    const csv = state.waypointEditor.exportCSV(state.desiredLateralSpeed);
    downloadTextFile("parkur_waypoints.csv", csv, "text/csv;charset=utf-8");
  });

  // Tuval Fare Etkileşimi: Düzenleme Modunda Waypoint (Ekle/Sürükle/Sil), Normal Modda Engel
  el.simCanvas.addEventListener("mousedown", (e) => {
    if (state.mode !== "lateral") return;
    const rect = el.simCanvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const { wx, wy } = renderer.screenToWorldLateral(sx, sy, state.lateral, state);

    // 1. Düzenleme Modu (Edit Track) aktifse Waypoint düzenle
    if (state.lateral.roadProfile === "custom" && state.waypointEditor.editMode) {
      const ed = state.waypointEditor;
      if (e.button === 2 || (e.button === 0 && e.shiftKey)) {
        if (ed.removeWaypointAt(wx, wy, 1.5)) {
          syncCustomTrackToVehicles(true);
        }
      } else if (e.button === 0) {
        const hitIdx = ed.findWaypointAt(wx, wy, 1.5);
        if (hitIdx !== -1) {
          ed.beginDrag(hitIdx);
        } else {
          ed.addWaypoint(wx, wy);
          syncCustomTrackToVehicles(true);
        }
      }
      return;
    }

    // 2. Normal Modda Engel Ekle / Sil
    if (e.button === 2 || (e.button === 0 && e.shiftKey)) {
      state.obstacles.removeAt(wx, wy);
    } else if (e.button === 0) {
      const heading =
        state.obstacleTool === "car"
          ? state.lateral.roadProfile === "custom"
            ? state.lateral.findClosestPointOnPath(wx, wy).pathHeading
            : state.lateral.getReferenceHeading(wx)
          : 0;
      state.obstacles.addObstacle(wx, wy, state.obstacleTool, heading);
    }
    state.lidar.scan(state.lateral, state.obstacles.obstacles);
  });

  el.simCanvas.addEventListener("mousemove", (e) => {
    if (state.mode !== "lateral") return;
    if (!(state.lateral.roadProfile === "custom" && state.waypointEditor.editMode)) return;

    const rect = el.simCanvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const { wx, wy } = renderer.screenToWorldLateral(sx, sy, state.lateral, state);
    const ed = state.waypointEditor;

    if (ed.draggingIndex !== -1) {
      ed.moveDragged(wx, wy);
      syncCustomTrackToVehicles(true);
      el.simCanvas.style.cursor = "grabbing";
    } else {
      ed.hoverIndex = ed.findWaypointAt(wx, wy, 1.5);
      el.simCanvas.style.cursor = ed.hoverIndex !== -1 ? "grab" : "crosshair";
    }
  });

  window.addEventListener("mouseup", () => {
    if (state.waypointEditor.draggingIndex !== -1) {
      state.waypointEditor.endDrag();
      el.simCanvas.style.cursor = "default";
    }
  });

  el.simCanvas.addEventListener("contextmenu", (e) => {
    if (state.mode === "lateral") {
      e.preventDefault();
    }
  });

  // Maksimum Direksiyon Açısı (derece -> radyan)
  bindSliderAndInput(el.sliderMaxSteer, el.inputMaxSteer, (deg) => {
    const rad = (deg * Math.PI) / 180;
    state.lateral.maxSteer = rad;
    state.ghostVehicle.maxSteer = rad;
    if (state.mode === "lateral") {
      state.pid.outMin = -rad;
      state.pid.outMax = rad;
      state.ghostPid.outMin = -rad;
      state.ghostPid.outMax = rad;
    }
  });

  // Viraja Göre Otomatik Hız & Direksiyon Aktüatör Kısıtları (Slew Rate / Deadband)
  el.chkCurveSpeed.addEventListener("change", () => {
    state.autoCurvatureSpeed = el.chkCurveSpeed.checked;
    el.rowMaxLatAccel.classList.toggle("hidden", !state.autoCurvatureSpeed);
  });

  bindSliderAndInput(el.sliderMaxLatAccel, el.inputMaxLatAccel, (v) => {
    state.maxLatAccel = v;
  });

  bindSliderAndInput(el.sliderSlewRate, el.inputSlewRate, (degPerSec) => {
    state.lateral.steerSlewRateDeg = degPerSec;
    state.ghostVehicle.steerSlewRateDeg = degPerSec;
  });

  bindSliderAndInput(el.sliderDeadband, el.inputDeadband, (deg) => {
    state.lateral.steerDeadbandDeg = deg;
    state.ghostVehicle.steerDeadbandDeg = deg;
  });

  bindSliderAndInput(el.sliderMass, el.inputMass, (v) => {
    if (state.mode === "longitudinal") state.longitudinal.mass = v;
    else {
      state.lateral.wheelbase = v;
      state.ghostVehicle.wheelbase = v;
    }
  });

  bindSliderAndInput(el.sliderDrag, el.inputDrag, (v) => {
    if (state.mode === "longitudinal") state.longitudinal.drag = v;
    else {
      state.lateral.lateralDamping = v;
      state.ghostVehicle.lateralDamping = v;
    }
  });

  bindSliderAndInput(el.sliderNoise, el.inputNoise, (v) => {
    state.noiseStd = v;
  });

  bindSliderAndInput(el.sliderDelay, el.inputDelay, (v) => {
    state.delayMs = v;
    state.delayBuffer.setDelay(v);
    state.ghostDelayBuffer.setDelay(v);
  });

  // Grafik Seri Aç/Kapat Düğmeleri
  document.querySelectorAll("#legend-pid .legend-toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const active = btn.classList.toggle("active");
      pidChart.setSeriesVisible(btn.dataset.series, active);
    });
  });

  // Kod Modalı Olayları
  el.btnExportCode.addEventListener("click", openCodeModal);
  el.btnCloseModal.addEventListener("click", closeCodeModal);
  el.codeModal.addEventListener("click", (e) => {
    if (e.target === el.codeModal) closeCodeModal();
  });

  document.querySelectorAll(".code-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".code-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      state.codeLang = tab.dataset.lang;
      el.copyFeedback.textContent = "";
      refreshModalCode();
    });
  });

  el.btnCopyCode.addEventListener("click", async () => {
    const code = el.generatedCode.textContent;
    try {
      await navigator.clipboard.writeText(code);
      el.copyFeedback.textContent = "✓ Panoya kopyalandı";
    } catch {
      const ta = document.createElement("textarea");
      ta.value = code;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      el.copyFeedback.textContent = "✓ Panoya kopyalandı";
    }
  });

  // Klavye Kısayolları
  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
    // Mod D Manuel Test (W/A/S/D) aktifse tuşları park aracına yönlendir
    if (!el.parkingWorkspace.classList.contains("hidden")) {
      const k = e.key.toLowerCase();
      if (k === "w" || k === "a" || k === "s" || k === "d") {
        parkingPlanner._manualKeys[k] = true;
        if (parkingPlanner.controlMode === "manual" && !parkingPlanner.running) {
          parkingPlanner.running = true;
          updateParkStartBtn();
        }
        return;
      }
    }
    if (e.code === "Space") {
      e.preventDefault();
      setRunning(!state.running);
    } else if (e.key === "r" || e.key === "R") {
      resetSimulation();
    } else if (e.key === "d" || e.key === "D") {
      el.btnDisturbance.click();
    } else if (e.key === "Escape") {
      closeCodeModal();
    }
  });

  // =========================================================================
  // ROS 2 Köprüsü (WebSocket) UI Bağlamaları
  // =========================================================================
  const ROS_STATUS_TEXT = {
    disconnected: "Kopuk",
    connecting: "Bekleniyor",
    connected: "Bağlı",
    error: "Hata",
  };

  function updateRosStatusUI(status) {
    el.rosStatusPill.className = `ros-status-pill ${status}`;
    el.rosStatusPill.textContent = ROS_STATUS_TEXT[status] || status;
    const isConn = status === "connected" || status === "connecting";
    el.btnRosConnect.textContent = isConn ? "Kes" : "Bağlan";
    el.btnRosConnect.classList.toggle("btn-primary", !isConn);
    el.btnRosConnect.classList.toggle("btn-warn", isConn);
  }

  state.rosBridge.onStatusChange = (status) => updateRosStatusUI(status);
  state.rosBridge.onCanRx = (id, data) => {
    state.canBus.ingestExternalFrame(id, data, state.simTime);
  };

  // =========================================================================
  // CAN-Bus & DBC Monitor UI Güncelleme ve Etkileşimleri
  // =========================================================================
  function updateCanMonitorUI() {
    const ids = [257, 258, 513]; // 0x101, 0x102, 0x201
    for (const id of ids) {
      const entry = state.canBus.latestFrames[id];
      if (!entry) continue;
      const hexEl = document.getElementById(`can-hex-${id}`);
      const hzEl = document.getElementById(`can-hz-${id}`);
      if (hexEl) hexEl.textContent = entry.frame.hex;
      if (hzEl) hzEl.textContent = `${entry.hz.toFixed(0)} Hz · #${entry.frame.alive}`;
    }

    const sel = state.canBus.latestFrames[state.canBus.selectedId];
    if (sel && sel.decoded) {
      el.canDecTitle.textContent = `${sel.frame.idHex} · ${sel.decoded.name}`;
      el.canDecCs.textContent = sel.decoded.checksumOk ? "XOR OK" : "XOR ERR";
      el.canDecCs.className = `can-cs ${sel.decoded.checksumOk ? "ok" : "err"}`;
      const lines = Object.entries(sel.decoded.signals).map(
        ([k, val]) => `${k.padEnd(20, " ")}: ${val === null ? "—" : val}`
      );
      el.canDecBody.textContent = lines.join("\n");
    }
  }

  document.querySelectorAll("#can-frame-list .can-row").forEach((row) => {
    row.addEventListener("click", () => {
      document
        .querySelectorAll("#can-frame-list .can-row")
        .forEach((r) => r.classList.remove("active"));
      row.classList.add("active");
      state.canBus.selectedId = parseInt(row.dataset.canid, 10);
      updateCanMonitorUI();
    });
  });

  el.btnCanEstop.addEventListener("click", () => {
    state.canBus.estopInjected = !state.canBus.estopInjected;
    el.btnCanEstop.classList.toggle("btn-estop-active", state.canBus.estopInjected);
    el.btnCanEstop.textContent = state.canBus.estopInjected ? "🛑 E-Stop AÇIK" : "🛑 E-Stop";
  });

  el.btnCanDbc.addEventListener("click", () => {
    const dbc = ns.CanDbcCodec.generateDbcFile();
    downloadTextFile("otonom_arac_vcu.dbc", dbc, "text/plain;charset=utf-8");
  });

  el.btnCanLog.addEventListener("click", () => {
    const log = state.canBus.exportCandumpLog();
    downloadTextFile("vcan0_surus.candump", log, "text/plain;charset=utf-8");
  });

  // =========================================================================
  // EKF & Arıza Enjeksiyonu UI Bağlamaları
  // =========================================================================
  el.chkEkfEnabled.addEventListener("change", () => {
    state.ekf.enabled = el.chkEkfEnabled.checked;
    if (state.ekf.enabled) {
      state.ekf.reset(state.lateral.x, state.lateral.y, state.lateral.psi);
    }
  });

  bindSliderAndInput(el.sliderGpsNoise, el.inputGpsNoise, (v) => {
    state.ekf.gpsNoiseStd = v;
  });

  bindSliderAndInput(el.sliderImuDrift, el.inputImuDrift, (v) => {
    state.ekf.imuDriftDegS = v;
  });

  document.querySelectorAll("#can-drop-switcher .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll("#can-drop-switcher .seg-btn")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.faults.canDropRate = parseFloat(btn.dataset.drop);
    });
  });

  el.btnFaultGps.addEventListener("click", () => {
    state.faults.triggerGpsJump(state.ekf, 0.8);
  });

  el.btnFaultLidar.addEventListener("click", () => {
    state.faults.triggerLidarBlind(1.5);
  });

  el.btnFaultSteer.addEventListener("click", () => {
    state.faults.triggerSteerFreeze(state.lateral.steerAngle, 1.2);
  });

  // =========================================================================
  // TEKNOFEST Yarışma Görevleri & Puan Kartı Bağlamaları
  // =========================================================================
  el.chkAutoMission.addEventListener("change", () => {
    state.competition.autoMissionControl = el.chkAutoMission.checked;
  });

  el.btnCompLoad.addEventListener("click", () => {
    state.competition.loadTeknofestScenario(state.lateral, state.obstacles);
    state.lidar.scan(state.lateral, state.obstacles.obstacles);
    updateMetricsUI();
  });

  el.btnCompLight.addEventListener("click", () => {
    state.competition.toggleLights();
  });

  el.btnCompClear.addEventListener("click", () => {
    state.competition.clear();
    updateMetricsUI();
  });

  // =========================================================================
  // Dinamik Pacejka Fizik Modeli, Zemin Tutunması (μ) & SysID Bağlamaları
  // =========================================================================
  document.querySelectorAll("#physics-mode-switcher .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll("#physics-mode-switcher .seg-btn")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.lateral.physicsMode = btn.dataset.physmode;
      state.ghostVehicle.physicsMode = btn.dataset.physmode;
      updateLateralPanelsVisibility();
      resetSimulation();
    });
  });

  document.querySelectorAll("#surface-mu-switcher .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll("#surface-mu-switcher .seg-btn")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const mu = parseFloat(btn.dataset.mu);
      state.lateral.surfaceMu = mu;
      state.ghostVehicle.surfaceMu = mu;
    });
  });

  el.btnSysidApply.addEventListener("click", () => {
    const rec = state.sysid.getRecommendation();
    if (rec.wheelbaseEst !== null) {
      const lRounded = Number(rec.wheelbaseEst.toFixed(2));
      state.lateral.wheelbase = lRounded;
      state.ghostVehicle.wheelbase = lRounded;
      el.sliderMass.value = lRounded;
      el.inputMass.value = lRounded;
    }
    state.stanley.gain = rec.recStanleyK;
    el.sliderStK.value = rec.recStanleyK;
    el.inputStK.value = rec.recStanleyK;
    state.purePursuit.kdd = rec.recPpKdd;
    el.sliderPpKdd.value = rec.recPpKdd;
    el.inputPpKdd.value = rec.recPpKdd;
  });

  el.btnSysidReset.addEventListener("click", () => {
    state.sysid.reset();
    updateMetricsUI();
  });

  el.btnRosConnect.addEventListener("click", () => {
    if (state.rosBridge.status === "connected" || state.rosBridge.status === "connecting") {
      state.rosBridge.disconnect();
    } else {
      state.rosBridge.connect(el.inputRosUrl.value);
    }
  });

  document.querySelectorAll("#ros-hz-switcher .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll("#ros-hz-switcher .seg-btn")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.rosBridge.setPublishHz(parseInt(btn.dataset.roshz, 10));
    });
  });

  // =========================================================================
  // Bag Replay Yardımcı Fonksiyonları (Yükle, UI Senkronize Et, Canlıya Dön)
  // =========================================================================
  function enterReplayMode(bag) {
    if (!bag || !bag.frames || bag.frames.length === 0) return;

    // Canlı kaydı durdur, Mod B'ye geç
    state.recorder.isRecording = false;
    el.btnRec.classList.remove("recording");
    el.btnRecText.textContent = "REC";
    el.recBadge.classList.add("hidden");

    if (state.mode !== "lateral") {
      switchMode("lateral");
    }

    // Üst veriden parkur, engeller ve LiDAR konfigürasyonunu geri yükle
    const meta = bag.metadata || {};
    if (meta.roadProfile) {
      state.lateral.roadProfile = meta.roadProfile;
      state.ghostVehicle.roadProfile = meta.roadProfile;
      document
        .querySelectorAll("#road-profile-bar .pill-btn")
        .forEach((b) => b.classList.toggle("active", b.dataset.profile === meta.roadProfile));
    }
    if (meta.roadProfile === "custom" && Array.isArray(meta.customWaypoints) && meta.customWaypoints.length >= 2) {
      state.waypointEditor.waypoints = meta.customWaypoints.map((p) => ({ x: p.x, y: p.y }));
      state.waypointEditor.closedLoop = Boolean(meta.customClosedLoop);
      state.waypointEditor.rebuild();
      el.chkClosedLoop.checked = state.waypointEditor.closedLoop;
      syncCustomTrackToVehicles(false);
    }
    if (Array.isArray(meta.obstacles)) {
      state.obstacles.clear();
      for (const o of meta.obstacles) {
        state.obstacles.addObstacle(o.x, o.y, o.type || "cone", o.heading || 0);
      }
    }
    if (meta.lidarConfig) {
      state.lidar.enabled = meta.lidarConfig.enabled ?? true;
      state.lidar.fovDeg = meta.lidarConfig.fovDeg ?? 180;
      state.lidar.maxRange = meta.lidarConfig.maxRange ?? 12;
      state.lidar.numRays = meta.lidarConfig.numRays ?? 90;
      state.perception.aebDistance = meta.lidarConfig.aebDistance ?? 3.5;
    }

    state.waypointEditor.editMode = false;
    el.chkEditTrack.checked = false;
    setRunning(false);

    state.replay.load(bag);
    el.replayDock.classList.remove("hidden");
    document.body.classList.add("replay-active");
    el.statusLabel.textContent = "Replay Modu";

    // Hızlı analiz özet satırını doldur
    const s = state.replay.summary;
    el.repSumRmse.textContent = `${s.rmse.toFixed(3)} m`;
    el.repSumMaxCte.textContent = `${s.maxCte.toFixed(2)} m`;
    el.repSumMaxV.textContent = `${s.maxSpeed.toFixed(1)} m/s`;
    el.repSumDur.textContent = ns.formatTime(s.duration);
    el.repSumAeb.textContent = String(s.aebCount);

    // Olay işaretleyicilerini (AEB = kırmızı, CTE = turuncu) zaman çubuğuna yerleştir
    el.scrubberMarkers.innerHTML = "";
    for (const ev of state.replay.events) {
      const dot = document.createElement("span");
      dot.className = `event-marker ${ev.type}`;
      dot.style.left = `${(ev.frac * 100).toFixed(2)}%`;
      el.scrubberMarkers.appendChild(dot);
    }

    // Grafikleri tüm kayıt verisiyle Replay moduna geçir
    const outSamples = state.replay.frames.map((f) => ({
      setpoint: f.ref_y ?? 0,
      output: f.y ?? 0,
      measured: f.measured_y ?? f.y ?? 0,
    }));
    const pidSamples = state.replay.frames.map((f) => ({
      error: f.cross_track_error ?? 0,
      p: f.pid_terms ? f.pid_terms.p : f.steer_angle ?? 0,
      i: f.pid_terms ? f.pid_terms.i : (f.steer_rate_deg || 0) / 30,
      d: f.pid_terms ? f.pid_terms.d : f.heading_error ?? 0,
    }));
    outputChart.setReplayMode(outSamples, 0);
    pidChart.setReplayMode(pidSamples, 0);

    syncReplayFrameUI();
  }

  function exitReplayMode() {
    if (!state.replay.active) return;
    state.replay.close();
    el.replayDock.classList.add("hidden");
    document.body.classList.remove("replay-active");
    outputChart.clearReplayMode();
    pidChart.clearReplayMode();
    resetSimulation();
    setRunning(true);
  }

  function syncReplayFrameUI() {
    if (!state.replay.active) return;
    const f = state.replay.applyFrameToState(state);
    if (!f) return;

    const total = state.replay.frames.length;
    const idx = state.replay.currentIndex;
    const frac = total > 1 ? idx / (total - 1) : 0;

    el.scrubberFill.style.width = `${(frac * 100).toFixed(2)}%`;
    el.scrubberThumb.style.left = `${(frac * 100).toFixed(2)}%`;
    el.repTimecode.textContent = `${ns.formatTime(f.timestamp)} / ${ns.formatTime(state.replay.summary.duration)}`;
    el.repFrameInfo.textContent = `${idx + 1} / ${total}`;
    el.btnRepPlay.textContent = state.replay.playing ? "⏸" : "▶";
    el.simClock.textContent = `${f.timestamp.toFixed(1).padStart(4, "0")}s`;

    // Metrik kartlarını o kareye göre güncelle
    const signCte = f.cross_track_error >= 0 ? "+" : "";
    el.metricVal1.textContent = `${state.replay.summary.maxCte.toFixed(2)} m`;
    el.metricVal2.textContent = `${state.replay.summary.rmse.toFixed(3)} m`;
    el.metricVal3.textContent = `${(f.steer_rate_deg || 0).toFixed(1)} °/s`;
    el.metricVal4.textContent = `${signCte}${f.cross_track_error.toFixed(2)} m`;

    // LiDAR göstergesini o kareye göre güncelle
    el.lidarMinDist.classList.remove("danger", "warn");
    el.lidarTtc.classList.remove("danger", "warn");
    if (f.min_obstacle_dist !== null && f.min_obstacle_dist !== undefined) {
      el.lidarMinDist.textContent = `${f.min_obstacle_dist.toFixed(2)} m`;
      const sA = (f.min_obstacle_angle || 0) >= 0 ? "+" : "";
      el.lidarMinAngle.textContent = `${sA}${(f.min_obstacle_angle || 0).toFixed(0)}°`;
      if (f.aeb_active) el.lidarMinDist.classList.add("danger");
      el.lidarTtc.textContent = f.ttc !== null && f.ttc !== undefined ? `${f.ttc.toFixed(2)} s` : "∞";
    } else {
      el.lidarMinDist.textContent = "—";
      el.lidarMinAngle.textContent = "—";
      el.lidarTtc.textContent = "∞";
    }

    outputChart.setReplayCursor(idx);
    pidChart.setReplayCursor(idx);
  }

  // Kayıt (REC) & Bag Replay Olay Dinleyicileri
  el.selectRecHz.addEventListener("change", () => {
    state.recorder.setSampleHz(parseInt(el.selectRecHz.value, 10));
  });

  el.btnRec.addEventListener("click", () => {
    if (state.replay.active) {
      exitReplayMode();
    }
    if (!state.recorder.isRecording) {
      state.recorder.setSampleHz(parseInt(el.selectRecHz.value, 10));
      state.recorder.start(state);
      el.btnRec.classList.add("recording");
      el.btnRecText.textContent = "Durdur";
      el.recBadge.classList.remove("hidden");
      el.recBadge.textContent = "00:00.0 · 0 kare";
      if (!state.running) setRunning(true);
    } else {
      const bag = state.recorder.stop();
      el.btnRec.classList.remove("recording");
      el.btnRecText.textContent = "REC";
      el.recBadge.classList.add("hidden");
      if (bag.frames.length > 1) {
        enterReplayMode(bag);
      }
    }
  });

  function triggerBagFilePicker() {
    el.inputBagFile.value = "";
    el.inputBagFile.click();
  }

  el.btnLoadBagTop.addEventListener("click", triggerBagFilePicker);
  el.btnRepLoadBag.addEventListener("click", triggerBagFilePicker);

  el.inputBagFile.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const bag = ns.TelemetryRecorder.importBagJSON(String(reader.result));
        enterReplayMode(bag);
      } catch (err) {
        alert("Sim-Bag JSON yüklenemedi: " + err.message);
      }
    };
    reader.readAsText(file);
  });

  el.btnRepExit.addEventListener("click", exitReplayMode);
  el.btnRepPlay.addEventListener("click", () => {
    state.replay.togglePlay();
    syncReplayFrameUI();
  });
  el.btnRepPrev.addEventListener("click", () => {
    state.replay.stepFrame(-1);
    syncReplayFrameUI();
  });
  el.btnRepNext.addEventListener("click", () => {
    state.replay.stepFrame(1);
    syncReplayFrameUI();
  });

  document.querySelectorAll("#replay-speed-switcher .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll("#replay-speed-switcher .seg-btn")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.replay.setSpeed(parseFloat(btn.dataset.speed));
    });
  });

  el.btnRepCsv.addEventListener("click", () => {
    if (!state.replay.active) return;
    const csv = ns.TelemetryRecorder.exportCSV(state.replay.frames);
    downloadTextFile("surus_telemetri.csv", csv, "text/csv;charset=utf-8");
  });

  el.btnRepSaveBag.addEventListener("click", () => {
    if (!state.replay.active) return;
    const json = ns.TelemetryRecorder.exportBagJSON(state.replay.metadata, state.replay.frames);
    downloadTextFile("senaryo_sim_bag.json", json, "application/json;charset=utf-8");
  });

  // Scrubber sürükleme (fareyle anlık zaman çizelgesi gezintisi)
  let scrubbing = false;
  function scrubFromClientX(clientX) {
    const rect = el.scrubberWrap.getBoundingClientRect();
    const frac = (clientX - rect.left) / Math.max(1, rect.width);
    state.replay.playing = false;
    state.replay.seekFraction(frac);
    syncReplayFrameUI();
  }

  el.scrubberWrap.addEventListener("mousedown", (e) => {
    if (!state.replay.active) return;
    scrubbing = true;
    scrubFromClientX(e.clientX);
  });
  window.addEventListener("mousemove", (e) => {
    if (scrubbing && state.replay.active) {
      scrubFromClientX(e.clientX);
    }
  });
  window.addEventListener("mouseup", () => {
    scrubbing = false;
  });

  // Grafiklere tıklayarak doğrudan o ana atlama (Playback Cursor Sync)
  [
    { canvas: el.chartOutputCanvas, chart: outputChart },
    { canvas: el.chartPidCanvas, chart: pidChart },
  ].forEach(({ canvas, chart }) => {
    canvas.addEventListener("mousedown", (e) => {
      if (!state.replay.active) return;
      const frac = chart.getFractionFromClientX(e.clientX);
      state.replay.playing = false;
      state.replay.seekFraction(frac);
      syncReplayFrameUI();
    });
  });

  // =========================================================================
  // Ana 60 FPS Animasyon ve Sabit Adımlı Fizik / Replay Döngüsü
  // =========================================================================
  let lastFrameTime = performance.now();
  let accumulator = 0;
  let uiFrameCounter = 0;
  let fpsFrameCount = 0;
  let fpsLastCheck = performance.now();

  function loop(now) {
    const frameDt = Math.min(0.05, (now - lastFrameTime) / 1000);
    lastFrameTime = now;

    // Canlı FPS ölçümü (her 500 ms'de bir DOM güncellemesi — sıfır yük)
    fpsFrameCount++;
    if (now - fpsLastCheck >= 500) {
      const fps = Math.round((fpsFrameCount * 1000) / (now - fpsLastCheck));
      if (el.fpsBadge) {
        el.fpsBadge.textContent = `${fps} FPS`;
        el.fpsBadge.style.color = fps >= 50 ? "#22c55e" : fps >= 30 ? "#f59e0b" : "#ef4444";
      }
      fpsFrameCount = 0;
      fpsLastCheck = now;
    }

    // MOD C açıkken gereksiz 60 FPS simülasyon çizimi yapma (CPU/GPU tasarrufu)
    if (!el.canAnalyzerWorkspace.classList.contains("hidden")) {
      requestAnimationFrame(loop);
      return;
    }

    // MOD D: Otonom Park 60 FPS Döngüsü
    if (!el.parkingWorkspace.classList.contains("hidden")) {
      if (parkingPlanner.running) {
        let pAcc = frameDt;
        while (pAcc >= PHYSICS_DT) {
          parkingPlanner.step(PHYSICS_DT);
          pAcc -= PHYSICS_DT;
        }
      }
      parkingRenderer.render(parkingPlanner);
      updateParkingUI();
      requestAnimationFrame(loop);
      return;
    }

    if (state.replay.active) {
      // REPLAY MODU: Canlı fizik çalıştırılmaz; zaman çizelgesi imlecine göre oynatılır
      if (state.replay.playing) {
        state.replay.advance(frameDt);
      }
      syncReplayFrameUI();
    } else if (state.running) {
      // CANLI SİMÜLASYON MODU
      accumulator += frameDt;
      let latestSample = null;
      while (accumulator >= PHYSICS_DT) {
        latestSample = stepSimulation(PHYSICS_DT);
        if (state.recorder.isRecording) {
          state.recorder.captureIfDue(state, latestSample);
        }
        accumulator -= PHYSICS_DT;
      }

      if (latestSample) {
        outputChart.push({
          setpoint: latestSample.setpoint,
          output: latestSample.actual,
          measured: latestSample.measured,
        });
        pidChart.push({
          error: latestSample.error,
          p: latestSample.p,
          i: latestSample.i,
          d: latestSample.d,
        });
      }

      uiFrameCounter++;
      if (uiFrameCounter % 4 === 0) {
        el.simClock.textContent = `${state.simTime.toFixed(1).padStart(4, "0")}s`;
        updateMetricsUI();
        if (state.recorder.isRecording) {
          el.recBadge.textContent = `${ns.formatTime(state.recorder.getDuration())} · ${state.recorder.recordedFrames.length} kare`;
        }
        emitJarvisTelemetry();
      }
    }

    renderer.render(state);
    outputChart.render();
    pidChart.render();

    requestAnimationFrame(loop);
  }

  // =========================================================================
  // JARVIS 3D HOLOGRAM TELEMETRİ & KOMUT KÖPRÜSÜ (Yalnızca iframe içinde aktif)
  // =========================================================================
  function emitJarvisTelemetry() {
    if (window.parent === window) return;
    try {
      const lat = state.lateral || {};
      const lon = state.longitudinal || {};
      const l = state.lidar || {};
      const rawRays = Array.isArray(l.rays) ? l.rays : [];
      const maxR = Math.max(1, Number(l.maxRange || 12));
      const sampledRays = [];
      if (rawRays.length > 0) {
        const stride = Math.max(1, Math.floor(rawRays.length / 18));
        for (let i = 0; i < rawRays.length && sampledRays.length < 18; i += stride) {
          const d = Number(rawRays[i]?.dist ?? rawRays[i]?.distance ?? maxR);
          sampledRays.push(Math.max(0.05, Math.min(1, d / maxR)));
        }
      }
      window.parent.postMessage(
        {
          type: "JARVIS_OTONOM_TELEMETRY",
          mode: state.mode,
          algo: state.lateralAlgo || "pid",
          running: Boolean(state.running),
          speed: Number(state.mode === "lateral" ? (lat.speed ?? 0) : (lon.velocity ?? lon.speed ?? 0)),
          steerRad: Number(lat.steerAngle ?? lat.steeringAngle ?? lat.delta ?? 0),
          heading: Number(lat.heading ?? lat.yaw ?? 0),
          lidarEnabled: Boolean(l.enabled),
          lidarMinDist: Number.isFinite(l.minDist) ? Number(l.minDist) : 99,
          lidarMinAngleDeg: Number(l.minAngleDeg || 0),
          lidarRays: sampledRays,
        },
        "*"
      );
    } catch (_e) {}
  }

  window.addEventListener("message", (ev) => {
    const msg = ev && ev.data;
    if (!msg || msg.type !== "JARVIS_OTONOM_CMD") return;
    if (msg.action === "toggle_run" && el.btnToggle) el.btnToggle.click();
    else if (msg.action === "reset" && el.btnReset) el.btnReset.click();
    else if (msg.action === "switch_lateral") switchMode("lateral");
    else if (msg.action === "switch_longitudinal") switchMode("longitudinal");
  });

  // =========================================================================
  // MOD C: CAN-Bus Log Parser & Telemetri Görselleştirici
  // =========================================================================
  const modCParser = new ns.CanLogParser();
  let modCParsed = null;
  let modCAnomalies = [];

  const modCCharts = new ns.SyncedChartGroup({
    speed: document.getElementById("modc-chart-speed"),
    steer: document.getElementById("modc-chart-steer"),
    brake: document.getElementById("modc-chart-brake"),
    cte: document.getElementById("modc-chart-cte"),
  });

  const modCEl = {
    totalMsgs: document.getElementById("modc-total-msgs"),
    duration: document.getElementById("modc-duration"),
    uniqueIds: document.getElementById("modc-unique-ids"),
    anomalyCount: document.getElementById("modc-anomaly-count"),
    anomalyList: document.getElementById("modc-anomaly-list"),
    dropzone: document.getElementById("modc-dropzone"),
    fileInput: document.getElementById("modc-file-input"),
    btnSample: document.getElementById("btn-modc-sample"),
    btnFromSim: document.getElementById("btn-modc-from-sim"),
    btnExportCsv: document.getElementById("btn-modc-export-csv"),
    sourceStatus: document.getElementById("modc-source-status"),
    btnReparse: document.getElementById("btn-modc-reparse"),
  };

  function syncDbcInputsFromParser() {
    const m = modCParser.signalMap;
    for (const key of ["speed", "steer", "brake", "cte"]) {
      const cfg = m[key];
      const idStr = "0x" + cfg.id.toString(16).toUpperCase().padStart(3, "0");
      document.getElementById(`map-${key}-id`).value = idStr;
      document.getElementById(`map-${key}-byte`).value = cfg.startByte;
      document.getElementById(`map-${key}-scale`).value = cfg.scale;
      const byteEnd = cfg.length > 1 ? `${cfg.startByte}-${cfg.startByte + cfg.length - 1}` : `${cfg.startByte}`;
      const tag = document.getElementById(`modc-tag-${key}`);
      if (tag) tag.textContent = `${idStr} · Byte ${byteEnd}`;
    }
  }

  function readDbcInputsIntoParser() {
    const m = modCParser.signalMap;
    for (const key of ["speed", "steer", "brake", "cte"]) {
      const idRaw = document.getElementById(`map-${key}-id`).value.trim();
      const parsedId = parseInt(idRaw, 16);
      if (Number.isFinite(parsedId)) m[key].id = parsedId;
      const b = parseInt(document.getElementById(`map-${key}-byte`).value, 10);
      if (Number.isFinite(b)) m[key].startByte = Math.max(0, Math.min(7, b));
      const sc = parseFloat(document.getElementById(`map-${key}-scale`).value);
      if (Number.isFinite(sc) && sc > 0) m[key].scale = sc;
    }
    syncDbcInputsFromParser();
  }

  function renderModCResults(parsed, sourceLabel) {
    modCParsed = parsed;
    modCAnomalies = ns.TelemetryAnalyzer.analyze(parsed, modCParser.signalMap);

    modCEl.totalMsgs.textContent = parsed.totalMessages.toLocaleString("tr-TR");
    modCEl.duration.textContent = `${parsed.duration.toFixed(1)} s`;
    modCEl.uniqueIds.textContent = String(parsed.uniqueCanIds);
    modCEl.anomalyCount.textContent = String(modCAnomalies.length);
    modCEl.anomalyCount.style.color = modCAnomalies.length > 0 ? "#ef4444" : "#22c55e";
    modCEl.sourceStatus.textContent = `Kaynak: ${sourceLabel}`;

    modCCharts.setData(parsed, modCAnomalies, modCParser.signalMap);

    // Anomali listesini oluştur
    modCEl.anomalyList.innerHTML = "";
    if (modCAnomalies.length === 0) {
      modCEl.anomalyList.innerHTML =
        '<div class="anomaly-empty">✓ Anomali (sıçrama veya veri kopması) tespit edilmedi.</div>';
    } else {
      for (const an of modCAnomalies) {
        const btn = document.createElement("button");
        btn.className = "anomaly-item";
        btn.innerHTML = `
          <span class="anomaly-badge ${an.type === "DROP" ? "drop" : ""}">${an.type}</span>
          <span class="anomaly-time">t = ${an.t.toFixed(2)}s</span>
          <span class="anomaly-detail"><strong>${an.signalLabel}</strong> — ${an.detail}</span>
        `;
        btn.addEventListener("click", () => modCCharts.focusTime(an.t));
        modCEl.anomalyList.appendChild(btn);
      }
    }
  }

  function handleModCFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result);
        const isCsv = file.name.toLowerCase().endsWith(".csv");
        readDbcInputsIntoParser();
        const parsed = isCsv ? modCParser.parseCsvText(text) : modCParser.parseCandumpText(text);
        renderModCResults(parsed, file.name);
      } catch (err) {
        alert("Log dosyası ayrıştırılamadı: " + err.message);
      }
    };
    reader.readAsText(file);
  }

  modCEl.dropzone.addEventListener("click", () => {
    modCEl.fileInput.value = "";
    modCEl.fileInput.click();
  });
  modCEl.fileInput.addEventListener("change", (e) => {
    handleModCFile(e.target.files && e.target.files[0]);
  });
  modCEl.dropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    modCEl.dropzone.classList.add("dragover");
  });
  modCEl.dropzone.addEventListener("dragleave", () => {
    modCEl.dropzone.classList.remove("dragover");
  });
  modCEl.dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    modCEl.dropzone.classList.remove("dragover");
    handleModCFile(e.dataTransfer.files && e.dataTransfer.files[0]);
  });

  modCEl.btnSample.addEventListener("click", () => {
    modCParser.applyPresetMap("classic");
    syncDbcInputsFromParser();
    document
      .querySelectorAll("#modc-dbc-preset .seg-btn")
      .forEach((b) => b.classList.toggle("active", b.dataset.dbc === "classic"));
    const sampleText = ns.CanLogParser.generateSampleCandump();
    const parsed = modCParser.parseCandumpText(sampleText);
    renderModCResults(parsed, "Örnek CAN-Bus Logu (14s · 3 Anomali)");
  });

  modCEl.btnFromSim.addEventListener("click", () => {
    const frames =
      state.recorder.recordedFrames.length > 1
        ? state.recorder.recordedFrames
        : state.replay.frames.length > 1
        ? state.replay.frames
        : null;

    if (frames) {
      const parsed = modCParser.fromRecordedFrames(frames);
      renderModCResults(parsed, `Mod B Kayıt (${frames.length} kare)`);
      return;
    }

    if (state.canBus.logBuffer.length > 5) {
      modCParser.applyPresetMap("simulator");
      syncDbcInputsFromParser();
      document
        .querySelectorAll("#modc-dbc-preset .seg-btn")
        .forEach((b) => b.classList.toggle("active", b.dataset.dbc === "simulator"));
      const parsed = modCParser.parseCandumpText(state.canBus.exportCandumpLog());
      renderModCResults(parsed, `Mod B Canlı CAN Hattı (${state.canBus.logBuffer.length} mesaj)`);
      return;
    }

    alert("Aktarılacak Mod B kaydı bulunamadı. Önce Mod B'de kısa bir sürüş yapın veya REC ile kaydedin.");
  });

  modCEl.btnExportCsv.addEventListener("click", () => {
    if (!modCParsed || modCParsed.totalMessages === 0) {
      alert("Dışa aktarılacak analiz edilmiş veri yok.");
      return;
    }
    const csv = ns.TelemetryAnalyzer.exportCleanCSV(modCParsed);
    downloadTextFile("can_temiz_telemetri.csv", csv, "text/csv;charset=utf-8");
  });

  document.querySelectorAll("#modc-dbc-preset .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll("#modc-dbc-preset .seg-btn")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      modCParser.applyPresetMap(btn.dataset.dbc);
      syncDbcInputsFromParser();
      if (modCParser.rawFrames.length > 0) {
        renderModCResults(modCParser.decodeRawFrames(), "Yeniden Ayrıştırıldı");
      }
    });
  });

  modCEl.btnReparse.addEventListener("click", () => {
    readDbcInputsIntoParser();
    if (modCParser.rawFrames.length > 0) {
      renderModCResults(modCParser.decodeRawFrames(), "Özel DBC Eşleştirme");
    }
  });

  window.addEventListener("resize", () => {
    if (!el.canAnalyzerWorkspace.classList.contains("hidden")) {
      modCCharts.renderAll();
    }
  });

  // =========================================================================
  // MOD D: Otonom Park Etme (Paralel & 90° Dikey) UI Bağlamaları
  // =========================================================================
  const parkingPlanner = new ns.ParkingPlanner();
  const parkingRenderer = new ns.ParkingRenderer(document.getElementById("parking-canvas"));

  const parkEl = {
    canvasTitle: document.getElementById("park-canvas-title"),
    btnStart: document.getElementById("btn-park-start"),
    btnReset: document.getElementById("btn-park-reset"),
    btnRandom: document.getElementById("btn-park-random"),
    rowLen: document.getElementById("row-park-length"),
    sliderLen: document.getElementById("slider-park-len"),
    inputLen: document.getElementById("input-park-len"),
    sliderWid: document.getElementById("slider-park-wid"),
    inputWid: document.getElementById("input-park-wid"),
    sliderSteer: document.getElementById("slider-park-steer"),
    inputSteer: document.getElementById("input-park-steer"),
    collisionPill: document.getElementById("park-collision-pill"),
    mTime: document.getElementById("park-m-time"),
    mAngle: document.getElementById("park-m-angle"),
    mCenter: document.getElementById("park-m-center"),
    mBumper: document.getElementById("park-m-bumper"),
    manualHint: document.getElementById("park-manual-hint"),
  };

  function updateParkStartBtn() {
    parkEl.btnStart.textContent = parkingPlanner.running
      ? "⏸ Duraklat"
      : parkingPlanner.controlMode === "manual"
      ? "▶ Manuel Sürüşü Başlat"
      : "▶ Otonom Parkı Başlat";
  }

  function updateParkingUI() {
    const order = ["SCANNING", "ALIGNING", "ARC1", "ARC2", "ADJUST", "PARKED"];
    const curIdx = order.indexOf(parkingPlanner.state);
    document.querySelectorAll("#parking-state-bar .pstate-step").forEach((elStep) => {
      const idx = order.indexOf(elStep.dataset.pstate);
      elStep.classList.toggle("active", idx === curIdx);
      elStep.classList.toggle("done", idx < curIdx || parkingPlanner.state === "PARKED");
    });

    const m = parkingPlanner.getMetrics();
    parkEl.mTime.textContent = `${m.elapsedSec.toFixed(1)} s`;
    parkEl.mAngle.textContent = `${m.angleErrorDeg.toFixed(1)}°`;
    parkEl.mCenter.textContent = `${Math.round(m.centerErrorCm)} cm`;
    parkEl.mBumper.textContent = Number.isFinite(m.minBumperDist)
      ? `${m.minBumperDist.toFixed(2)} m`
      : "—";

    parkEl.collisionPill.classList.remove("connected", "error", "collision-blink");
    if (m.collisionOccurred) {
      parkEl.collisionPill.textContent = "⚠ SÜRTME UYARISI";
      parkEl.collisionPill.classList.add("error", "collision-blink");
    } else if (parkingPlanner.state === "PARKED") {
      parkEl.collisionPill.textContent = "✓ TEMİZ PARK";
      parkEl.collisionPill.classList.add("connected");
    } else {
      parkEl.collisionPill.textContent = "Temiz";
      parkEl.collisionPill.classList.add("connected");
    }
  }

  parkEl.btnStart.addEventListener("click", () => {
    if (parkingPlanner.state === "PARKED") {
      parkingPlanner.reset(false);
    }
    parkingPlanner.running = !parkingPlanner.running;
    updateParkStartBtn();
  });

  parkEl.btnReset.addEventListener("click", () => {
    parkingPlanner.running = false;
    parkingPlanner.reset(false);
    updateParkStartBtn();
    updateParkingUI();
  });

  parkEl.btnRandom.addEventListener("click", () => {
    parkingPlanner.running = false;
    parkingPlanner.reset(true);
    parkEl.sliderLen.value = parkingPlanner.slotLength;
    parkEl.inputLen.value = parkingPlanner.slotLength;
    parkEl.sliderWid.value = parkingPlanner.slotWidth;
    parkEl.inputWid.value = parkingPlanner.slotWidth;
    updateParkStartBtn();
    updateParkingUI();
  });

  document.querySelectorAll("#park-scenario-switcher .seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll("#park-scenario-switcher .seg-btn")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      parkingPlanner.scenario = btn.dataset.scenario;
      const isParallel = parkingPlanner.scenario === "parallel";
      parkEl.rowLen.classList.toggle("hidden", !isParallel);
      parkEl.canvasTitle.textContent = isParallel
        ? "Otonom Paralel Park — İki Daire Yayı (S-Eğrisi)"
        : "Otonom Dikey Park (90°) — Çeyrek Daire + Geri Giriş";
      parkingPlanner.running = false;
      parkingPlanner.reset(false);
      updateParkStartBtn();
      updateParkingUI();
    });
  });

  document.querySelectorAll("#park-ctrl-mode-bar .pill-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document
        .querySelectorAll("#park-ctrl-mode-bar .pill-btn")
        .forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      parkingPlanner.controlMode = btn.dataset.parkctrl;
      parkEl.manualHint.classList.toggle("hidden", parkingPlanner.controlMode !== "manual");
      parkingPlanner.running = parkingPlanner.controlMode === "manual";
      parkingPlanner.reset(false);
      updateParkStartBtn();
      updateParkingUI();
    });
  });

  bindSliderAndInput(parkEl.sliderLen, parkEl.inputLen, (v) => {
    parkingPlanner.slotLength = v;
    parkingPlanner.running = false;
    parkingPlanner.reset(false);
    updateParkStartBtn();
  });

  bindSliderAndInput(parkEl.sliderWid, parkEl.inputWid, (v) => {
    parkingPlanner.slotWidth = v;
    parkingPlanner.running = false;
    parkingPlanner.reset(false);
    updateParkStartBtn();
  });

  bindSliderAndInput(parkEl.sliderSteer, parkEl.inputSteer, (v) => {
    parkingPlanner.maxSteerDeg = v;
    parkingPlanner.running = false;
    parkingPlanner.reset(false);
    updateParkStartBtn();
  });

  window.addEventListener("keyup", (e) => {
    const k = e.key.toLowerCase();
    if (k === "w" || k === "a" || k === "s" || k === "d") {
      parkingPlanner._manualKeys[k] = false;
    }
  });

  // =========================================================================
  // Aşama 3: AI Telemetri & PID Analiz Asistanı Modal Bağlamaları
  // =========================================================================
  const aiEl = {
    btnOpen: document.getElementById("btn-ai-advisor"),
    modal: document.getElementById("ai-modal"),
    btnClose: document.getElementById("btn-close-ai-modal"),
    subtitle: document.getElementById("ai-modal-subtitle"),
    chips: document.getElementById("ai-chips"),
    findings: document.getElementById("ai-findings"),
    patchBox: document.getElementById("ai-patch-box"),
    patchSummary: document.getElementById("ai-patch-summary"),
    btnApplyPatch: document.getElementById("btn-ai-apply-patch"),
    btnRefresh: document.getElementById("btn-ai-refresh"),
    btnCopyMd: document.getElementById("btn-ai-copy-md"),
    feedback: document.getElementById("ai-feedback"),
    inputKey: document.getElementById("input-gemini-key"),
    btnGemini: document.getElementById("btn-ai-gemini"),
    geminiOutput: document.getElementById("ai-gemini-output"),
  };

  let latestAiReport = null;

  function getActiveTabKey() {
    if (!el.canAnalyzerWorkspace.classList.contains("hidden")) return "can_analyzer";
    if (!el.parkingWorkspace.classList.contains("hidden")) return "parking";
    return state.mode;
  }

  function runAiAnalysis() {
    latestAiReport = ns.TelemetryAIAdvisor.analyze({
      activeTab: getActiveTabKey(),
      state,
      modCParsed,
      modCAnomalies,
      parkingPlanner,
    });

    aiEl.subtitle.textContent = latestAiReport.modeTitle;
    aiEl.feedback.textContent = "";

    aiEl.chips.innerHTML = latestAiReport.chips
      .map((c) => `<span class="ai-chip">${c}</span>`)
      .join("");

    aiEl.findings.innerHTML = latestAiReport.findings
      .map((f) => {
        const cls =
          f.level === "KRİTİK"
            ? "lvl-kritik"
            : f.level === "UYARI"
            ? "lvl-uyari"
            : f.level === "İYİ"
            ? "lvl-iyi"
            : "";
        return `
          <div class="ai-finding-card ${cls}">
            <div class="ai-finding-head">
              <span class="tag tag-p">${f.level}</span>
              <span>${f.title}</span>
            </div>
            <p>${f.detail}</p>
          </div>
        `;
      })
      .join("");

    if (latestAiReport.patch) {
      aiEl.patchBox.classList.remove("hidden");
      aiEl.patchSummary.textContent = Object.entries(latestAiReport.patch.values)
        .map(([k, v]) => `${k} → ${v}`)
        .join("  ·  ");
    } else {
      aiEl.patchBox.classList.add("hidden");
    }
  }

  aiEl.btnOpen.addEventListener("click", () => {
    runAiAnalysis();
    aiEl.modal.classList.remove("hidden");
  });

  aiEl.btnClose.addEventListener("click", () => aiEl.modal.classList.add("hidden"));
  aiEl.modal.addEventListener("click", (e) => {
    if (e.target === aiEl.modal) aiEl.modal.classList.add("hidden");
  });
  aiEl.btnRefresh.addEventListener("click", runAiAnalysis);

  aiEl.btnApplyPatch.addEventListener("click", () => {
    if (!latestAiReport || !latestAiReport.patch) return;
    const vals = latestAiReport.patch.values;
    if (vals.kp !== undefined) {
      state.pid.kp = vals.kp;
      el.sliderKp.value = vals.kp;
      el.inputKp.value = vals.kp;
    }
    if (vals.ki !== undefined) {
      state.pid.ki = vals.ki;
      el.sliderKi.value = vals.ki;
      el.inputKi.value = vals.ki;
    }
    if (vals.kd !== undefined) {
      state.pid.kd = vals.kd;
      el.sliderKd.value = vals.kd;
      el.inputKd.value = vals.kd;
    }
    if (vals.antiWindup !== undefined) {
      state.pid.antiWindup = vals.antiWindup;
      el.chkAntiWindup.checked = vals.antiWindup;
    }
    if (vals.ppLd !== undefined) {
      state.purePursuit.lookaheadDistance = vals.ppLd;
      el.sliderPpLd.value = vals.ppLd;
      el.inputPpLd.value = vals.ppLd;
      updatePurePursuitLdBadge();
    }
    if (vals.stanleyK !== undefined) {
      state.stanley.gain = vals.stanleyK;
      el.sliderStK.value = vals.stanleyK;
      el.inputStK.value = vals.stanleyK;
    }
    if (vals.stanleyKs !== undefined) {
      state.stanley.softening = vals.stanleyKs;
      el.sliderStKs.value = vals.stanleyKs;
      el.inputStKs.value = vals.stanleyKs;
    }
    if (vals.maxLatAccel !== undefined) {
      state.maxLatAccel = vals.maxLatAccel;
      el.sliderMaxLatAccel.value = vals.maxLatAccel;
      el.inputMaxLatAccel.value = vals.maxLatAccel;
    }
    clearPresetHighlight();
    resetSimulation();
    aiEl.feedback.textContent = "✓ Önerilen ayarlar uygulandı ve simülasyon yenilendi";
  });

  aiEl.btnCopyMd.addEventListener("click", async () => {
    if (!latestAiReport) return;
    const md = ns.TelemetryAIAdvisor.toMarkdown(latestAiReport);
    try {
      await navigator.clipboard.writeText(md);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = md;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    aiEl.feedback.textContent = "✓ Markdown raporu panoya kopyalandı";
  });

  aiEl.btnGemini.addEventListener("click", async () => {
    const key = aiEl.inputKey.value.trim();
    if (!key) {
      aiEl.feedback.textContent = "Lütfen önce Gemini API anahtarınızı girin.";
      return;
    }
    if (!latestAiReport) runAiAnalysis();
    aiEl.btnGemini.disabled = true;
    aiEl.btnGemini.textContent = "Analiz ediliyor...";
    aiEl.geminiOutput.classList.remove("hidden");
    aiEl.geminiOutput.textContent = "Gemini 2.5 Flash telemetriyi inceliyor...";
    try {
      const text = await ns.TelemetryAIAdvisor.askGemini(key, latestAiReport);
      aiEl.geminiOutput.textContent = text;
    } catch (err) {
      aiEl.geminiOutput.textContent = "Hata: " + err.message;
    } finally {
      aiEl.btnGemini.disabled = false;
      aiEl.btnGemini.textContent = "Gemini'ye Sor";
    }
  });

  // Başlatma
  switchMode("longitudinal");
  emitJarvisTelemetry();
  requestAnimationFrame(loop);
})(window.PIDSim);
