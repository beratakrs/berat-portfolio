/* cs-lab Frontend Controller */

const SPEED_MAP = [
  { label: "0.25x", ms: 1400 },
  { label: "0.5x", ms: 900 },
  { label: "0.75x", ms: 650 },
  { label: "1.0x", ms: 450 },
  { label: "1.5x", ms: 300 },
  { label: "2.0x", ms: 200 },
  { label: "3.0x", ms: 120 },
  { label: "4.0x", ms: 65 },
];

const state = {
  module: "algorithms", // "algorithms" | "memory" | "recursion" | "ds" | "architecture" | "cpu"
  catalog: {
    algorithms: [],
    memoryScenarios: [],
    recursionAlgos: [],
    dataStructures: [],
    graphs: [],
    numberSystems: null,
    logicGates: [],
    alu: null,
    cpuPresets: [],
    cpuOpcodeRef: [],
    osLab: null,
    automata: [],
  },
  // Module 1: Algorithms
  algoId: "bubble_sort",
  algoLang: "c", // "c" | "python" | "pseudocode"
  algoSize: 10,
  algoTrace: null,
  algoStepIdx: 0,
  // Module 2: Memory
  memScenarioId: "c_pointer_basic",
  memStepIdx: 0,
  // Module 2B: Call Stack & Recursion
  recId: "factorial",
  recN: 4,
  recTrace: null,
  recStepIdx: 0,
  // Module 2C: Interactive Data Structures
  dsId: "linked_list",
  dsState: null,
  // Module 2D: Graphs & Trees
  graphId: "bfs",
  graphStart: "A",
  graphTrace: null,
  graphStepIdx: 0,
  // Module 3A: Number Systems & IEEE 754
  numMode: "ieee754", // "twos_complement" | "ieee754"
  twosByte: 42,
  floatInput: "0.1",
  floatU32: null,
  // Module 3: Logic Gates
  gateId: "AND",
  gateA: 1,
  gateB: 0,
  gateOut: 0,
  // Module 3B: Digital Logic & 4-Bit ALU
  aluMode: "half_adder", // "half_adder" | "full_adder" | "alu_4bit"
  haA: 1,
  haB: 1,
  faA: 1,
  faB: 1,
  faCin: 0,
  aluOp: "ADD",
  aluA: 5,
  aluB: 3,
  // Module 4: Brookshear Mini CPU
  cpuPresetId: "add_two_numbers",
  cpuTrace: null,
  cpuStepIdx: 0,
  cpuRamRange: 64,
  cpuInspectorTab: "program", // "program" | "editor" | "isa"
  cpuEditorError: "",
  cpuCustomCode: "",
  cpuCustomMem: "",
  // Module 5: Operating Systems Lab
  osMode: "cpu_scheduling", // "cpu_scheduling" | "page_replacement"
  osSchedAlgo: "fcfs", // "fcfs" | "sjf" | "rr"
  osQuantum: 2,
  osPagePolicy: "lru", // "fifo" | "lru"
  osFrameCount: 3,
  osRefInput: "7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3",
  osTrace: null,
  osStepIdx: 0,
  // Module 6: Automata (DFA / NFA)
  autoId: "dfa_ends_01",
  autoInput: "1001",
  autoTrace: null,
  autoStepIdx: 0,
  // Playback
  playing: false,
  timerId: null,
  speedIdx: 3, // 1.0x
  prevVars: {},
};

const dom = {
  moduleNav: document.getElementById("moduleNav"),
  subNavLabel: document.getElementById("subNavLabel"),
  subNavList: document.getElementById("subNavList"),
  stageTitle: document.getElementById("stageTitle"),
  stageSubtitle: document.getElementById("stageSubtitle"),
  stageBadges: document.getElementById("stageBadges"),

  viewAlgorithms: document.getElementById("viewAlgorithms"),
  viewMemory: document.getElementById("viewMemory"),
  viewRecursion: document.getElementById("viewRecursion"),
  viewDs: document.getElementById("viewDs"),
  viewGraphs: document.getElementById("viewGraphs"),
  viewNumSys: document.getElementById("viewNumSys"),
  viewArchitecture: document.getElementById("viewArchitecture"),
  viewAlu: document.getElementById("viewAlu"),
  viewCpu: document.getElementById("viewCpu"),
  viewOs: document.getElementById("viewOs"),
  viewAutomata: document.getElementById("viewAutomata"),

  algoLegend: document.getElementById("algoLegend"),
  algoStage: document.getElementById("algoStage"),
  customArrayInput: document.getElementById("customArrayInput"),
  btnApplyArray: document.getElementById("btnApplyArray"),

  memoryCanvas: document.getElementById("memoryCanvas"),
  memoryArrows: document.getElementById("memoryArrows"),
  stackSlots: document.getElementById("stackSlots"),
  heapSlots: document.getElementById("heapSlots"),

  recDepthPill: document.getElementById("recDepthPill"),
  recStackList: document.getElementById("recStackList"),
  recTreeSvg: document.getElementById("recTreeSvg"),
  recParamControl: document.getElementById("recParamControl"),
  recParamLabel: document.getElementById("recParamLabel"),
  recParamValue: document.getElementById("recParamValue"),
  recParamSlider: document.getElementById("recParamSlider"),

  dsValInput: document.getElementById("dsValInput"),
  dsOpButtons: document.getElementById("dsOpButtons"),
  btnDsReset: document.getElementById("btnDsReset"),
  dsStageLabel: document.getElementById("dsStageLabel"),
  dsStage: document.getElementById("dsStage"),
  graphHintLabel: document.getElementById("graphHintLabel"),
  graphSvg: document.getElementById("graphSvg"),
  graphFrontierLabel: document.getElementById("graphFrontierLabel"),
  graphFrontierItems: document.getElementById("graphFrontierItems"),
  numWorkspace: document.getElementById("numWorkspace"),

  gateWorkbench: document.getElementById("gateWorkbench"),
  btnLaunchCpu: document.getElementById("btnLaunchCpu"),
  aluWorkspace: document.getElementById("aluWorkspace"),
  osWorkspace: document.getElementById("osWorkspace"),
  autoWorkspace: document.getElementById("autoWorkspace"),

  cpuPipeline: document.getElementById("cpuPipeline"),
  cpuChipPC: document.getElementById("cpuChipPC"),
  cpuValPC: document.getElementById("cpuValPC"),
  cpuChipIR: document.getElementById("cpuChipIR"),
  cpuValIR: document.getElementById("cpuValIR"),
  cpuChipAsm: document.getElementById("cpuChipAsm"),
  cpuValAsm: document.getElementById("cpuValAsm"),
  cpuRegGrid: document.getElementById("cpuRegGrid"),
  cpuRamGrid: document.getElementById("cpuRamGrid"),
  cpuRamRange: document.getElementById("cpuRamRange"),

  controlDock: document.getElementById("controlDock"),
  controlsBar: document.getElementById("controlsBar"),
  algoControls: document.getElementById("algoControls"),
  sizeControl: document.getElementById("sizeControl"),
  speedControl: document.getElementById("speedControl"),
  narrationBar: document.getElementById("narrationBar"),
  stepCounter: document.getElementById("stepCounter"),
  narrationText: document.getElementById("narrationText"),

  btnReset: document.getElementById("btnReset"),
  btnPrev: document.getElementById("btnPrev"),
  btnPlay: document.getElementById("btnPlay"),
  playIcon: document.getElementById("playIcon"),
  playLabel: document.getElementById("playLabel"),
  btnNext: document.getElementById("btnNext"),
  btnRandomize: document.getElementById("btnRandomize"),

  targetControl: document.getElementById("targetControl"),
  targetInput: document.getElementById("targetInput"),
  btnApplyTarget: document.getElementById("btnApplyTarget"),
  sizeSlider: document.getElementById("sizeSlider"),
  sizeValue: document.getElementById("sizeValue"),
  speedSlider: document.getElementById("speedSlider"),
  speedValue: document.getElementById("speedValue"),

  codePanelTitle: document.getElementById("codePanelTitle"),
  langTabs: document.getElementById("langTabs"),
  cpuInspectorTabs: document.getElementById("cpuInspectorTabs"),
  singleLangBadge: document.getElementById("singleLangBadge"),
  codeContainer: document.getElementById("codeContainer"),
  varsPanelTitle: document.getElementById("varsPanelTitle"),
  statsInline: document.getElementById("statsInline"),
  varsGrid: document.getElementById("varsGrid"),
};

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

/* ---------------- PLAYBACK ---------------- */

function stopPlayback() {
  state.playing = false;
  if (state.timerId !== null) {
    clearTimeout(state.timerId);
    state.timerId = null;
  }
  updatePlayButton();
}

function updatePlayButton() {
  if (state.playing) {
    dom.btnPlay.classList.add("playing");
    dom.playLabel.textContent = "Duraklat";
    dom.playIcon.innerHTML = '<rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/>';
  } else {
    dom.btnPlay.classList.remove("playing");
    dom.playLabel.textContent = "Başlat";
    dom.playIcon.innerHTML = '<path d="M6 4l15 8-15 8V4z"/>';
  }
}

function getCurrentTotalSteps() {
  if (state.module === "algorithms") {
    return state.algoTrace ? state.algoTrace.steps.length : 0;
  }
  if (state.module === "memory") {
    const scenario = getActiveMemoryScenario();
    return scenario ? scenario.steps.length : 0;
  }
  if (state.module === "recursion") {
    return state.recTrace ? state.recTrace.steps.length : 0;
  }
  if (state.module === "graphs") {
    return state.graphTrace ? state.graphTrace.steps.length : 0;
  }
  if (state.module === "cpu") {
    return state.cpuTrace ? state.cpuTrace.steps.length : 0;
  }
  if (state.module === "os") {
    return state.osTrace ? state.osTrace.steps.length : 0;
  }
  if (state.module === "automata") {
    return state.autoTrace ? state.autoTrace.steps.length : 0;
  }
  return 0;
}

function getCurrentStepIdx() {
  if (state.module === "algorithms") return state.algoStepIdx;
  if (state.module === "memory") return state.memStepIdx;
  if (state.module === "recursion") return state.recStepIdx;
  if (state.module === "graphs") return state.graphStepIdx;
  if (state.module === "cpu") return state.cpuStepIdx;
  if (state.module === "os") return state.osStepIdx;
  if (state.module === "automata") return state.autoStepIdx;
  return 0;
}

function setCurrentStepIdx(idx) {
  const maxIdx = Math.max(0, getCurrentTotalSteps() - 1);
  const clamped = Math.max(0, Math.min(maxIdx, idx));
  if (state.module === "algorithms") {
    state.algoStepIdx = clamped;
    renderAlgorithmStep();
  } else if (state.module === "memory") {
    state.memStepIdx = clamped;
    renderMemoryStep();
  } else if (state.module === "recursion") {
    state.recStepIdx = clamped;
    renderRecursionStep();
  } else if (state.module === "graphs") {
    state.graphStepIdx = clamped;
    renderGraphStep();
  } else if (state.module === "cpu") {
    state.cpuStepIdx = clamped;
    renderCpuStep();
  } else if (state.module === "os") {
    state.osStepIdx = clamped;
    renderOsStep();
  } else if (state.module === "automata") {
    state.autoStepIdx = clamped;
    renderAutomatonStep();
  }
}

function togglePlayback() {
  if (state.module === "architecture" || state.module === "ds" || state.module === "alu" || state.module === "numsys") return;
  if (state.playing) {
    stopPlayback();
    return;
  }
  const total = getCurrentTotalSteps();
  if (total <= 1) return;
  if (getCurrentStepIdx() >= total - 1) {
    setCurrentStepIdx(0);
  }
  state.playing = true;
  updatePlayButton();
  scheduleNextTick();
}

function scheduleNextTick() {
  if (!state.playing) return;
  const baseMs = SPEED_MAP[state.speedIdx].ms;
  const delay =
    state.module === "memory"
      ? Math.max(700, baseMs * 2.2)
      : state.module === "cpu" || state.module === "recursion" || state.module === "graphs" || state.module === "os" || state.module === "automata"
        ? Math.max(220, baseMs * 1.45)
        : baseMs;

  state.timerId = setTimeout(() => {
    const idx = getCurrentStepIdx();
    const total = getCurrentTotalSteps();
    if (idx < total - 1) {
      setCurrentStepIdx(idx + 1);
      scheduleNextTick();
    } else {
      stopPlayback();
    }
  }, delay);
}

/* ---------------- NAVIGATION ---------------- */

function switchModule(moduleName) {
  stopPlayback();
  state.module = moduleName;
  state.prevVars = {};

  dom.moduleNav.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.module === moduleName);
  });

  dom.viewAlgorithms.classList.toggle("active", moduleName === "algorithms");
  dom.viewMemory.classList.toggle("active", moduleName === "memory");
  dom.viewRecursion.classList.toggle("active", moduleName === "recursion");
  dom.viewDs.classList.toggle("active", moduleName === "ds");
  dom.viewGraphs.classList.toggle("active", moduleName === "graphs");
  dom.viewNumSys.classList.toggle("active", moduleName === "numsys");
  dom.viewArchitecture.classList.toggle("active", moduleName === "architecture");
  dom.viewAlu.classList.toggle("active", moduleName === "alu");
  dom.viewCpu.classList.toggle("active", moduleName === "cpu");
  dom.viewOs.classList.toggle("active", moduleName === "os");
  dom.viewAutomata.classList.toggle("active", moduleName === "automata");

  renderSubNav();

  if (moduleName === "algorithms") {
    dom.controlsBar.style.display = "flex";
    dom.algoControls.style.display = "flex";
    dom.recParamControl.style.display = "none";
    dom.sizeControl.style.display = "flex";
    dom.btnRandomize.style.display = "inline-flex";
    dom.langTabs.style.display = "inline-flex";
    dom.cpuInspectorTabs.style.display = "none";
    dom.singleLangBadge.style.display = "none";
    dom.codePanelTitle.textContent = "KOD GÖRÜNÜMÜ";
    dom.varsPanelTitle.textContent = "DEĞİŞKEN TAKİBİ";
    if (!state.algoTrace) {
      loadAlgorithm(state.algoId);
    } else {
      renderAlgorithmHeader();
      renderAlgorithmCode();
      renderAlgorithmStep();
    }
  } else if (moduleName === "memory") {
    dom.controlsBar.style.display = "flex";
    dom.algoControls.style.display = "none";
    dom.recParamControl.style.display = "none";
    dom.btnRandomize.style.display = "none";
    dom.langTabs.style.display = "none";
    dom.cpuInspectorTabs.style.display = "none";
    dom.singleLangBadge.style.display = "inline-block";
    dom.codePanelTitle.textContent = "SENARYO KODU";
    dom.varsPanelTitle.textContent = "BELLEK ÖZETİ";
    renderMemoryScenario();
  } else if (moduleName === "recursion") {
    dom.controlsBar.style.display = "flex";
    dom.algoControls.style.display = "flex";
    dom.targetControl.style.display = "none";
    dom.sizeControl.style.display = "none";
    dom.recParamControl.style.display = "flex";
    dom.btnRandomize.style.display = "none";
    dom.langTabs.style.display = "inline-flex";
    dom.cpuInspectorTabs.style.display = "none";
    dom.singleLangBadge.style.display = "none";
    dom.codePanelTitle.textContent = "ÖZYİNELEME KODU";
    dom.varsPanelTitle.textContent = "STACK METRİKLERİ";
    if (!state.recTrace) {
      loadRecursion(state.recId);
    } else {
      syncRecursionParamControl();
      renderRecursionHeader();
      renderRecursionCode();
      renderRecursionStep();
    }
  } else if (moduleName === "ds") {
    dom.controlsBar.style.display = "none";
    dom.recParamControl.style.display = "none";
    dom.langTabs.style.display = "inline-flex";
    dom.cpuInspectorTabs.style.display = "none";
    dom.singleLangBadge.style.display = "none";
    dom.codePanelTitle.textContent = "İŞLEM KODU";
    dom.varsPanelTitle.textContent = "YAPI DURUMU";
    if (!state.dsState || state.dsState.ds_id !== state.dsId) {
      runDsOperation("init");
    } else {
      renderDsView();
    }
  } else if (moduleName === "graphs") {
    dom.controlsBar.style.display = "flex";
    dom.algoControls.style.display = "flex";
    dom.targetControl.style.display = "none";
    dom.sizeControl.style.display = "none";
    dom.recParamControl.style.display = "none";
    dom.btnRandomize.style.display = "none";
    dom.langTabs.style.display = "inline-flex";
    dom.cpuInspectorTabs.style.display = "none";
    dom.singleLangBadge.style.display = "none";
    dom.codePanelTitle.textContent = "GRAF ALGORİTMASI";
    dom.varsPanelTitle.textContent = "DURUM & KUYRUK";
    if (!state.graphTrace) {
      loadGraphAlgorithm(state.graphId, state.graphStart);
    } else {
      renderGraphHeader();
      renderGraphCode();
      renderGraphStep();
    }
  } else if (moduleName === "numsys") {
    dom.controlsBar.style.display = "none";
    dom.recParamControl.style.display = "none";
    dom.langTabs.style.display = "none";
    dom.cpuInspectorTabs.style.display = "none";
    dom.singleLangBadge.style.display = "inline-block";
    renderNumSysModule();
  } else if (moduleName === "architecture") {
    dom.controlsBar.style.display = "none";
    dom.recParamControl.style.display = "none";
    dom.langTabs.style.display = "none";
    dom.cpuInspectorTabs.style.display = "none";
    dom.singleLangBadge.style.display = "inline-block";
    dom.codePanelTitle.textContent = "DOĞRULUK TABLOSU";
    dom.varsPanelTitle.textContent = "SİNYAL DURUMU";
    renderLogicGate();
  } else if (moduleName === "alu") {
    dom.controlsBar.style.display = "none";
    dom.recParamControl.style.display = "none";
    dom.langTabs.style.display = "none";
    dom.cpuInspectorTabs.style.display = "none";
    dom.singleLangBadge.style.display = "inline-block";
    renderAluModule();
  } else if (moduleName === "cpu") {
    dom.controlsBar.style.display = "flex";
    dom.algoControls.style.display = "flex";
    dom.targetControl.style.display = "none";
    dom.sizeControl.style.display = "none";
    dom.recParamControl.style.display = "none";
    dom.btnRandomize.style.display = "none";
    dom.langTabs.style.display = "none";
    dom.cpuInspectorTabs.style.display = "inline-flex";
    dom.singleLangBadge.style.display = "none";
    dom.codePanelTitle.textContent = "MAKİNE KODU";
    dom.varsPanelTitle.textContent = "İŞLEMCİ DURUMU";
    if (!state.cpuTrace) {
      loadCpuPreset(state.cpuPresetId);
    } else {
      renderCpuHeader();
      renderCpuStep();
    }
  } else if (moduleName === "os") {
    dom.controlsBar.style.display = "flex";
    dom.algoControls.style.display = "flex";
    dom.targetControl.style.display = "none";
    dom.sizeControl.style.display = "none";
    dom.recParamControl.style.display = "none";
    dom.btnRandomize.style.display = "none";
    dom.langTabs.style.display = "none";
    dom.cpuInspectorTabs.style.display = "none";
    dom.singleLangBadge.style.display = "inline-block";
    dom.codePanelTitle.textContent = "OS ÖZET & FORMÜLLER";
    dom.varsPanelTitle.textContent = "CANLI METRİKLER";
    if (!state.osTrace) {
      loadOsSimulation();
    } else {
      renderOsHeader();
      renderOsStep();
    }
  } else if (moduleName === "automata") {
    dom.controlsBar.style.display = "flex";
    dom.algoControls.style.display = "flex";
    dom.targetControl.style.display = "none";
    dom.sizeControl.style.display = "none";
    dom.recParamControl.style.display = "none";
    dom.btnRandomize.style.display = "none";
    dom.langTabs.style.display = "none";
    dom.cpuInspectorTabs.style.display = "none";
    dom.singleLangBadge.style.display = "inline-block";
    dom.codePanelTitle.textContent = "GEÇİŞ TABLOSU δ(q, a)";
    dom.varsPanelTitle.textContent = "MAKİNE DURUMU";
    if (!state.autoTrace) {
      loadAutomaton(state.autoId, state.autoInput);
    } else {
      renderAutomatonHeader();
      renderAutomatonStep();
    }
  }
}

function renderSubNav() {
  dom.subNavList.innerHTML = "";
  if (state.module === "algorithms") {
    dom.subNavLabel.textContent = "ALGORİTMALAR";
    state.catalog.algorithms.forEach((algo) => {
      const btn = document.createElement("button");
      btn.className = `sub-nav-item ${algo.id === state.algoId ? "active" : ""}`;
      btn.innerHTML = `
        <span class="sub-nav-title">${escapeHtml(algo.name)}</span>
        <span class="sub-nav-meta">${escapeHtml(algo.time_complexity)} · ${escapeHtml(algo.category.split(" ")[0])}</span>
      `;
      btn.addEventListener("click", () => {
        if (state.algoId !== algo.id) {
          loadAlgorithm(algo.id);
        }
      });
      dom.subNavList.appendChild(btn);
    });
  } else if (state.module === "memory") {
    dom.subNavLabel.textContent = "BELLEK SENARYOLARI";
    state.catalog.memoryScenarios.forEach((sc) => {
      const btn = document.createElement("button");
      btn.className = `sub-nav-item ${sc.id === state.memScenarioId ? "active" : ""}`;
      btn.innerHTML = `
        <span class="sub-nav-title">${escapeHtml(sc.title)}</span>
        <span class="sub-nav-meta">${escapeHtml(sc.badge)}</span>
      `;
      btn.addEventListener("click", () => {
        stopPlayback();
        state.memScenarioId = sc.id;
        state.memStepIdx = 0;
        state.prevVars = {};
        renderSubNav();
        renderMemoryScenario();
      });
      dom.subNavList.appendChild(btn);
    });
  } else if (state.module === "recursion") {
    dom.subNavLabel.textContent = "ÖZYİNELEME";
    state.catalog.recursionAlgos.forEach((rec) => {
      const btn = document.createElement("button");
      btn.className = `sub-nav-item ${rec.id === state.recId ? "active" : ""}`;
      btn.innerHTML = `
        <span class="sub-nav-title">${escapeHtml(rec.name)}</span>
        <span class="sub-nav-meta">${escapeHtml(rec.time_complexity)} · ${escapeHtml(rec.space_complexity)}</span>
      `;
      btn.addEventListener("click", () => {
        if (state.recId !== rec.id) {
          loadRecursion(rec.id);
        }
      });
      dom.subNavList.appendChild(btn);
    });
  } else if (state.module === "ds") {
    dom.subNavLabel.textContent = "VERİ YAPILARI";
    state.catalog.dataStructures.forEach((ds) => {
      const btn = document.createElement("button");
      btn.className = `sub-nav-item ${ds.id === state.dsId ? "active" : ""}`;
      btn.innerHTML = `
        <span class="sub-nav-title">${escapeHtml(ds.name)}</span>
        <span class="sub-nav-meta">${escapeHtml(ds.category)}</span>
      `;
      btn.addEventListener("click", () => {
        if (state.dsId !== ds.id) {
          state.dsId = ds.id;
          state.prevVars = {};
          renderSubNav();
          runDsOperation("init");
        }
      });
      dom.subNavList.appendChild(btn);
    });
  } else if (state.module === "graphs") {
    dom.subNavLabel.textContent = "GRAF & AĞAÇ";
    state.catalog.graphs.forEach((g) => {
      const btn = document.createElement("button");
      btn.className = `sub-nav-item ${g.id === state.graphId ? "active" : ""}`;
      btn.innerHTML = `
        <span class="sub-nav-title">${escapeHtml(g.name)}</span>
        <span class="sub-nav-meta">${escapeHtml(g.time_complexity)} · ${escapeHtml(g.category)}</span>
      `;
      btn.addEventListener("click", () => {
        if (state.graphId !== g.id) {
          loadGraphAlgorithm(g.id, state.graphStart);
        }
      });
      dom.subNavList.appendChild(btn);
    });
  } else if (state.module === "numsys") {
    dom.subNavLabel.textContent = "SAYI TEMSİLLERİ";
    (state.catalog.numberSystems?.modes || []).forEach((mode) => {
      const btn = document.createElement("button");
      btn.className = `sub-nav-item ${mode.id === state.numMode ? "active" : ""}`;
      btn.innerHTML = `
        <span class="sub-nav-title">${escapeHtml(mode.name)}</span>
        <span class="sub-nav-meta">${escapeHtml(mode.category)}</span>
      `;
      btn.addEventListener("click", () => {
        if (state.numMode !== mode.id) {
          state.numMode = mode.id;
          state.prevVars = {};
          renderSubNav();
          renderNumSysModule();
        }
      });
      dom.subNavList.appendChild(btn);
    });
  } else if (state.module === "architecture") {
    dom.subNavLabel.textContent = "MANTIK KAPILARI";
    state.catalog.logicGates.forEach((gate) => {
      const btn = document.createElement("button");
      btn.className = `sub-nav-item ${gate.id === state.gateId ? "active" : ""}`;
      btn.innerHTML = `
        <span class="sub-nav-title">${escapeHtml(gate.id)} Kapısı</span>
        <span class="sub-nav-meta">${escapeHtml(gate.symbol)}</span>
      `;
      btn.addEventListener("click", () => {
        state.gateId = gate.id;
        renderSubNav();
        renderLogicGate();
      });
      dom.subNavList.appendChild(btn);
    });
  } else if (state.module === "alu") {
    dom.subNavLabel.textContent = "DİJİTAL DEVRELER";
    (state.catalog.alu?.modes || []).forEach((mode) => {
      const btn = document.createElement("button");
      btn.className = `sub-nav-item ${mode.id === state.aluMode ? "active" : ""}`;
      btn.innerHTML = `
        <span class="sub-nav-title">${escapeHtml(mode.name)}</span>
        <span class="sub-nav-meta">${escapeHtml(mode.category)}</span>
      `;
      btn.addEventListener("click", () => {
        if (state.aluMode !== mode.id) {
          state.aluMode = mode.id;
          state.prevVars = {};
          renderSubNav();
          renderAluModule();
        }
      });
      dom.subNavList.appendChild(btn);
    });
  } else if (state.module === "cpu") {
    dom.subNavLabel.textContent = "CPU PROGRAMLARI";
    state.catalog.cpuPresets.forEach((preset) => {
      const btn = document.createElement("button");
      btn.className = `sub-nav-item ${preset.id === state.cpuPresetId ? "active" : ""}`;
      btn.innerHTML = `
        <span class="sub-nav-title">${escapeHtml(preset.name)}</span>
        <span class="sub-nav-meta">${escapeHtml(preset.category)} · ${preset.instructions.length} komut</span>
      `;
      btn.addEventListener("click", () => {
        loadCpuPreset(preset.id);
      });
      dom.subNavList.appendChild(btn);
    });
  } else if (state.module === "os") {
    dom.subNavLabel.textContent = "İŞLETİM SİSTEMLERİ";
    (state.catalog.osLab?.modes || []).forEach((mode) => {
      const btn = document.createElement("button");
      btn.className = `sub-nav-item ${mode.id === state.osMode ? "active" : ""}`;
      btn.innerHTML = `
        <span class="sub-nav-title">${escapeHtml(mode.name)}</span>
        <span class="sub-nav-meta">${escapeHtml(mode.category)}</span>
      `;
      btn.addEventListener("click", () => {
        if (state.osMode !== mode.id) {
          state.osMode = mode.id;
          state.osTrace = null;
          state.prevVars = {};
          renderSubNav();
          loadOsSimulation();
        }
      });
      dom.subNavList.appendChild(btn);
    });
  } else if (state.module === "automata") {
    dom.subNavLabel.textContent = "OTOMATA MAKİNELERİ";
    state.catalog.automata.forEach((m) => {
      const btn = document.createElement("button");
      btn.className = `sub-nav-item ${m.id === state.autoId ? "active" : ""}`;
      btn.innerHTML = `
        <span class="sub-nav-title">${escapeHtml(m.name)}</span>
        <span class="sub-nav-meta">${escapeHtml(m.kind)} · Σ={${m.alphabet.join(",")}}</span>
      `;
      btn.addEventListener("click", () => {
        if (state.autoId !== m.id) {
          state.autoId = m.id;
          state.autoInput = m.default_input;
          loadAutomaton(m.id, m.default_input);
        }
      });
      dom.subNavList.appendChild(btn);
    });
  }
}

/* ---------------- MODULE 1: ALGORITHMS ---------------- */

async function loadAlgorithm(algoId, customArray = null, customTarget = null) {
  stopPlayback();
  state.algoId = algoId;
  state.algoStepIdx = 0;
  state.prevVars = {};

  const trace = await window.pywebview.api.run_algorithm(
    algoId,
    state.algoSize,
    customArray,
    customTarget
  );
  state.algoTrace = trace;
  renderSubNav();
  renderAlgorithmHeader();
  renderAlgorithmCode();
  renderAlgorithmStep();
}

function renderAlgorithmHeader() {
  const algo = state.algoTrace.algorithm;
  dom.stageTitle.textContent = algo.name;
  dom.stageSubtitle.textContent = algo.description;

  const isBinary = algo.id === "binary_search";
  dom.targetControl.style.display = isBinary ? "flex" : "none";
  if (isBinary && state.algoTrace.target !== null) {
    dom.targetInput.value = state.algoTrace.target;
  }

  dom.stageBadges.innerHTML = `
    <span class="badge accent">Zaman: ${escapeHtml(algo.time_complexity)}</span>
    <span class="badge">Bellek: ${escapeHtml(algo.space_complexity)}</span>
    ${isBinary ? `<span class="badge">Hedef: ${escapeHtml(state.algoTrace.target)}</span>` : ""}
  `;

  if (isBinary) {
    dom.algoLegend.innerHTML = `
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-cyan)"></span>Orta (mid)</span>
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-green)"></span>Bulundu</span>
      <span class="legend-item"><span class="legend-swatch" style="background:#27272e;opacity:0.35"></span>Elenen Aralık</span>
    `;
  } else if (algo.id === "selection_sort") {
    dom.algoLegend.innerHTML = `
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-amber)"></span>Karşılaştırılan</span>
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-violet)"></span>En Küçük Aday (min)</span>
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-rose)"></span>Yer Değiştirme (Swap)</span>
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-green)"></span>Sıralandı</span>
    `;
  } else if (algo.id === "insertion_sort") {
    dom.algoLegend.innerHTML = `
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-cyan)"></span>Seçili (key)</span>
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-amber)"></span>Karşılaştırılan</span>
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-rose)"></span>Kaydırma (Shift)</span>
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-green)"></span>Sıralı Bölge</span>
    `;
  } else if (algo.id === "quick_sort") {
    dom.algoLegend.innerHTML = `
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-violet)"></span>Pivot</span>
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-amber)"></span>Karşılaştırılan</span>
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-rose)"></span>Yer Değiştirme (Swap)</span>
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-green)"></span>Sabitlendi</span>
    `;
  } else if (algo.id === "merge_sort") {
    dom.algoLegend.innerHTML = `
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-amber)"></span>Aktif Aralık / Karşılaştırma</span>
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-rose)"></span>Birleştirme Yazımı</span>
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-green)"></span>Birleştirildi</span>
    `;
  } else {
    dom.algoLegend.innerHTML = `
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-amber)"></span>Karşılaştırılan</span>
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-rose)"></span>Yer Değiştirme (Swap)</span>
      <span class="legend-item"><span class="legend-swatch" style="background:var(--accent-green)"></span>Sıralandı</span>
    `;
  }
}

function renderAlgorithmCode() {
  const lines = state.algoTrace.algorithm.code[state.algoLang] || [];
  const step = state.algoTrace.steps[state.algoStepIdx];
  const activeLine = step?.lines?.[state.algoLang] ?? -1;

  dom.codeContainer.innerHTML = lines
    .map((line, idx) => {
      const lineNum = idx + 1;
      const isActive = lineNum === activeLine;
      return `<div class="code-line ${isActive ? "active" : ""}" data-line="${lineNum}">
        <span class="line-num">${lineNum}</span>
        <span>${escapeHtml(line)}</span>
      </div>`;
    })
    .join("");

  const activeEl = dom.codeContainer.querySelector(".code-line.active");
  if (activeEl) {
    activeEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
}

function renderAlgorithmStep() {
  const steps = state.algoTrace.steps;
  const step = steps[state.algoStepIdx];
  const arr = step.array;
  const hl = step.highlights || {};
  const maxVal = Math.max(...arr, 1);

  dom.algoStage.innerHTML = arr
    .map((val, idx) => {
      const classes = ["bar-col"];
      const tags = [];

      if (hl.found === idx) {
        classes.push("found");
        tags.push('<span class="ptr-tag found">✓</span>');
      } else if (hl.swapping?.includes(idx)) {
        classes.push("swapping");
      } else if (hl.comparing?.includes(idx)) {
        classes.push("comparing");
      } else if (hl.mid === idx || hl.key_idx === idx) {
        classes.push("mid");
      } else if (hl.min_idx === idx || hl.pivot === idx) {
        classes.push("min-idx");
      } else if (hl.sorted?.includes(idx)) {
        classes.push("sorted");
      }

      if (hl.eliminated?.includes(idx)) {
        classes.push("eliminated");
      }

      if (hl.min_idx === idx) tags.push('<span class="ptr-tag min">min</span>');
      if (hl.pivot === idx) tags.push('<span class="ptr-tag min">P</span>');
      if (hl.key_idx === idx) tags.push('<span class="ptr-tag">key</span>');
      if (hl.low === idx) tags.push('<span class="ptr-tag">L</span>');
      if (hl.mid === idx && hl.found !== idx) tags.push('<span class="ptr-tag">M</span>');
      if (hl.high === idx) tags.push('<span class="ptr-tag">H</span>');

      const pct = Math.max(12, Math.round((val / maxVal) * 78));
      return `
        <div class="${classes.join(" ")}">
          <span class="bar-val">${val}</span>
          <div class="bar-body" style="height: ${pct}%"></div>
          <span class="bar-index">[${idx}]</span>
          <div class="bar-pointers">${tags.join("")}</div>
        </div>
      `;
    })
    .join("");

  // Highlight active line
  const activeLine = step.lines?.[state.algoLang] ?? -1;
  dom.codeContainer.querySelectorAll(".code-line").forEach((el) => {
    const isAct = Number(el.dataset.line) === activeLine;
    el.classList.toggle("active", isAct);
    if (isAct) el.scrollIntoView({ block: "nearest" });
  });

  // Narration & step counter
  dom.stepCounter.textContent = `Adım ${state.algoStepIdx + 1} / ${steps.length}`;
  dom.narrationText.textContent = step.explanation;
  dom.narrationBar.className = `narration-bar phase-${step.phase || "init"}`;

  // Stats & variables
  const stats = step.stats || { comparisons: 0, swaps: 0 };
  dom.statsInline.innerHTML = `
    <span>Karşılaştırma: <strong>${stats.comparisons}</strong></span>
    ${state.algoId !== "binary_search" ? `<span>Swap: <strong>${stats.swaps}</strong></span>` : ""}
  `;
  renderVariables(step.variables || {});
  updateTransportDisabled();
}

/* ---------------- MODULE 2: MEMORY & POINTERS ---------------- */

function getActiveMemoryScenario() {
  return state.catalog.memoryScenarios.find((s) => s.id === state.memScenarioId);
}

function renderMemoryScenario() {
  const sc = getActiveMemoryScenario();
  if (!sc) return;

  dom.stageTitle.textContent = sc.title;
  dom.stageSubtitle.textContent = sc.summary;
  dom.stageBadges.innerHTML = `
    <span class="badge accent">${escapeHtml(sc.language)}</span>
    <span class="badge">${escapeHtml(sc.badge)}</span>
  `;
  dom.singleLangBadge.textContent = sc.language;

  dom.codeContainer.innerHTML = sc.code
    .map((line, idx) => `
      <div class="code-line" data-line="${idx + 1}">
        <span class="line-num">${idx + 1}</span>
        <span>${escapeHtml(line)}</span>
      </div>
    `)
    .join("");

  dom.statsInline.innerHTML = "";
  renderMemoryStep();
}

function renderMemoryCard(item) {
  const hl = item.highlight && item.highlight !== "none" ? item.highlight : "";
  const refBadge = item.refcount !== undefined
    ? `<span class="mem-refcount">refcount: ${item.refcount}</span>`
    : "";

  return `
    <div class="mem-card ${hl}" data-mem-id="${escapeHtml(item.id)}">
      <div class="mem-card-top">
        <span class="mem-name">${escapeHtml(item.name)}</span>
        <span class="mem-type">${escapeHtml(item.type)}</span>
      </div>
      <div class="mem-card-bottom">
        <span class="mem-addr">${escapeHtml(item.address)}</span>
        <span class="mem-val">${escapeHtml(item.value)}</span>
      </div>
      ${refBadge}
    </div>
  `;
}

function renderMemoryStep() {
  const sc = getActiveMemoryScenario();
  if (!sc) return;
  const step = sc.steps[state.memStepIdx];

  dom.stackSlots.innerHTML = step.stack.length
    ? step.stack.map(renderMemoryCard).join("")
    : '<div class="mem-empty">Stack çerçevesi boş</div>';

  dom.heapSlots.innerHTML = step.heap.length
    ? step.heap.map(renderMemoryCard).join("")
    : '<div class="mem-empty">Heap üzerinde ayrılmış nesne yok</div>';

  // Code highlight
  dom.codeContainer.querySelectorAll(".code-line").forEach((el) => {
    el.classList.toggle("active", Number(el.dataset.line) === step.line);
  });

  // Narration
  dom.stepCounter.textContent = `Adım ${state.memStepIdx + 1} / ${sc.steps.length}`;
  dom.narrationText.textContent = step.explanation;
  dom.narrationBar.className = "narration-bar";

  renderVariables(step.variables || {});
  updateTransportDisabled();

  requestAnimationFrame(() => drawMemoryArrows(step.pointers || []));
}

function drawMemoryArrows(pointers) {
  const svg = dom.memoryArrows;
  const containerRect = dom.memoryCanvas.getBoundingClientRect();
  svg.setAttribute("viewBox", `0 0 ${containerRect.width} ${containerRect.height}`);

  if (!pointers.length) {
    svg.innerHTML = "";
    return;
  }

  let defs = `
    <defs>
      <marker id="arrow-cyan" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8" />
      </marker>
      <marker id="arrow-muted" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#52525b" />
      </marker>
      <marker id="arrow-danger" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 0 1 L 10 5 L 0 9 z" fill="#f43f5e" />
      </marker>
    </defs>
  `;

  let paths = "";
  pointers.forEach((ptr) => {
    const fromEl = dom.memoryCanvas.querySelector(`[data-mem-id="${ptr.from}"]`);
    const toEl = dom.memoryCanvas.querySelector(`[data-mem-id="${ptr.to}"]`);
    if (!fromEl || !toEl) return;

    const fRect = fromEl.getBoundingClientRect();
    const tRect = toEl.getBoundingClientRect();

    const sameColumn = Math.abs(fRect.left - tRect.left) < 40;
    const stroke = ptr.danger ? "#f43f5e" : ptr.active ? "#38bdf8" : "#52525b";
    const marker = ptr.danger ? "url(#arrow-danger)" : ptr.active ? "url(#arrow-cyan)" : "url(#arrow-muted)";
    const dash = ptr.danger ? 'stroke-dasharray="5 4"' : "";

    let d = "";
    let labelX = 0;
    let labelY = 0;

    if (sameColumn) {
      // Curve smoothly on the right side of the Stack column
      const x1 = fRect.right - containerRect.left;
      const y1 = fRect.top + fRect.height / 2 - containerRect.top;
      const x2 = tRect.right - containerRect.left + 4;
      const y2 = tRect.top + tRect.height / 2 - containerRect.top;
      const bulge = 52;
      d = `M ${x1} ${y1} C ${x1 + bulge} ${y1}, ${x2 + bulge} ${y2}, ${x2} ${y2}`;
      labelX = x1 + bulge * 0.85;
      labelY = (y1 + y2) / 2;
    } else {
      // Cross-column Stack -> Heap smooth S-curve
      const x1 = fRect.right - containerRect.left;
      const y1 = fRect.top + fRect.height / 2 - containerRect.top;
      const x2 = tRect.left - containerRect.left - 4;
      const y2 = tRect.top + tRect.height / 2 - containerRect.top;
      const midX = (x1 + x2) / 2;
      d = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
      labelX = midX;
      labelY = (y1 + y2) / 2 - 10;
    }

    paths += `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${ptr.active ? 2.4 : 1.7}" ${dash} marker-end="${marker}" />`;

    if (ptr.label) {
      const textWidth = ptr.label.length * 6.5 + 14;
      paths += `
        <g transform="translate(${labelX - textWidth / 2}, ${labelY - 10})">
          <rect width="${textWidth}" height="20" rx="5" fill="#09090b" stroke="${stroke}" stroke-width="1" />
          <text x="${textWidth / 2}" y="13.5" text-anchor="middle" fill="${stroke}" font-family="JetBrains Mono, Consolas, monospace" font-size="10.5" font-weight="600">${escapeHtml(ptr.label)}</text>
        </g>
      `;
    }
  });

  svg.innerHTML = defs + paths;
}

/* ---------------- MODULE 2B: CALL STACK & RECURSION ---------------- */

function getActiveRecursionMeta() {
  return state.catalog.recursionAlgos.find((r) => r.id === state.recId);
}

function syncRecursionParamControl() {
  const meta = getActiveRecursionMeta();
  if (!meta) return;
  dom.recParamLabel.textContent = meta.param_label || "n";
  dom.recParamSlider.min = String(meta.min_n);
  dom.recParamSlider.max = String(meta.max_n);
  dom.recParamSlider.value = String(state.recN);
  dom.recParamValue.textContent = String(state.recN);
}

async function loadRecursion(algoId, customN = null) {
  stopPlayback();
  state.recId = algoId;
  const meta = getActiveRecursionMeta();
  if (!meta) return;

  const targetN = customN === null ? meta.default_n : Math.max(meta.min_n, Math.min(meta.max_n, customN));
  state.recN = targetN;
  syncRecursionParamControl();

  const trace = await window.pywebview.api.run_recursion(algoId, targetN);
  state.recTrace = trace;
  state.recStepIdx = 0;
  state.prevVars = {};

  renderSubNav();
  renderRecursionHeader();
  renderRecursionCode();
  renderRecursionStep();
}

function renderRecursionHeader() {
  const meta = getActiveRecursionMeta();
  if (!meta || !state.recTrace) return;
  dom.stageTitle.textContent = meta.name;
  dom.stageSubtitle.textContent = meta.description;
  dom.stageBadges.innerHTML = `
    <span class="badge accent">${escapeHtml(meta.time_complexity)}</span>
    <span class="badge">${escapeHtml(meta.space_complexity)}</span>
    <span class="badge">Sonuç: ${state.recTrace.result}</span>
  `;
}

function renderRecursionCode() {
  const meta = getActiveRecursionMeta();
  if (!meta) return;
  const lines = meta.code[state.algoLang] || [];
  dom.codeContainer.innerHTML = lines
    .map(
      (line, idx) => `
      <div class="code-line" data-line="${idx + 1}">
        <span class="line-num">${idx + 1}</span>
        <span class="code-text">${escapeHtml(line)}</span>
      </div>
    `
    )
    .join("");
  highlightRecursionCodeLine();
}

function highlightRecursionCodeLine() {
  if (!state.recTrace) return;
  const step = state.recTrace.steps[state.recStepIdx];
  const activeLine = step.lines ? step.lines[state.algoLang] : null;
  dom.codeContainer.querySelectorAll(".code-line").forEach((el) => {
    const isActive = Number(el.dataset.line) === activeLine;
    el.classList.toggle("active", isActive);
    if (isActive) {
      el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  });
}

function renderRecursionStep() {
  if (!state.recTrace) return;
  const steps = state.recTrace.steps;
  const step = steps[state.recStepIdx];

  // 1. Call Stack (LIFO: Top of stack first)
  const frames = step.frames || [];
  dom.recDepthPill.textContent = `Derinlik: ${frames.length} / Maks: ${step.max_depth}`;

  if (frames.length === 0) {
    dom.recStackList.innerHTML = `
      <div class="stack-empty-card">
        <span class="stack-empty-result">Sonuç = ${state.recTrace.result}</span>
        <span class="stack-empty-sub">Tüm Stack çerçeveleri başarıyla temizlendi (LIFO unwind tamamlandı).</span>
      </div>
    `;
  } else {
    const reversed = [...frames].reverse();
    dom.recStackList.innerHTML = reversed
      .map((frame, i) => {
        const isTop = i === 0;
        const statusLabel =
          frame.status === "returning"
            ? `DÖNÜYOR → ${frame.return_val}`
            : frame.status === "waiting"
              ? "ALT ÇAĞRI BEKLİYOR"
              : isTop
                ? "TOP · AKTİF"
                : "AKTİF";
        const localsHtml = Object.entries(frame.locals || {})
          .map(
            ([k, v]) => `<span class="frame-local-chip">${escapeHtml(k)} = <strong>${escapeHtml(v)}</strong></span>`
          )
          .join("");
        return `
          <div class="stack-frame-card status-${frame.status}">
            <div class="frame-top">
              <span class="frame-call">${escapeHtml(frame.call)}</span>
              <span class="frame-addr">${escapeHtml(frame.addr)}</span>
            </div>
            <div class="frame-meta-row">
              <span class="frame-status-badge ${frame.status}">${escapeHtml(statusLabel)}</span>
            </div>
            <div class="frame-locals">${localsHtml}</div>
          </div>
        `;
      })
      .join("");
  }

  // 2. Call Tree SVG
  renderRecursionTree(step.tree_nodes || [], step.active_node_id);

  // 3. Narration, Code & Variables
  dom.stepCounter.textContent = `Adım ${state.recStepIdx + 1} / ${steps.length}`;
  dom.narrationText.textContent = step.explanation;
  dom.narrationBar.className = `narration-bar phase-${step.phase}`;

  highlightRecursionCodeLine();
  dom.statsInline.innerHTML = `<span class="stat-chip">Çağrı: <strong>${step.total_calls}</strong></span>`;
  renderVariables(step.variables || {});
  updateTransportDisabled();
}

function renderRecursionTree(nodes, activeNodeId) {
  const svg = dom.recTreeSvg;
  if (!nodes.length) {
    svg.innerHTML = "";
    return;
  }

  // Build adjacency list
  const childrenMap = new Map();
  nodes.forEach((n) => childrenMap.set(n.id, []));
  let rootId = nodes[0].id;
  nodes.forEach((n) => {
    if (n.parent_id !== null && childrenMap.has(n.parent_id)) {
      childrenMap.get(n.parent_id).push(n.id);
    } else if (n.parent_id === null) {
      rootId = n.id;
    }
  });

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  // Compute leaf widths for tidy tree layout
  const leafWidth = new Map();
  function calcWidth(id) {
    const kids = childrenMap.get(id) || [];
    if (kids.length === 0) {
      leafWidth.set(id, 1);
      return 1;
    }
    const sum = kids.reduce((acc, cid) => acc + calcWidth(cid), 0);
    leafWidth.set(id, sum);
    return sum;
  }
  const totalLeaves = calcWidth(rootId);

  const nodeW = 78;
  const nodeH = 34;
  const xGap = 14;
  const yStep = 64;
  const padX = 24;
  const padY = 24;
  const unitW = nodeW + xGap;

  const pos = new Map();
  let maxDepth = 0;

  function assignPos(id, leftUnits, depth) {
    maxDepth = Math.max(maxDepth, depth);
    const w = leafWidth.get(id) || 1;
    const cx = padX + (leftUnits + w / 2) * unitW;
    const cy = padY + depth * yStep + nodeH / 2;
    pos.set(id, { cx, cy });

    let cursor = leftUnits;
    const kids = childrenMap.get(id) || [];
    kids.forEach((cid) => {
      assignPos(cid, cursor, depth + 1);
      cursor += leafWidth.get(cid) || 1;
    });
  }
  assignPos(rootId, 0, 0);

  const svgW = Math.max(360, padX * 2 + totalLeaves * unitW);
  const svgH = Math.max(200, padY * 2 + (maxDepth + 1) * yStep);
  svg.setAttribute("viewBox", `0 0 ${svgW} ${svgH}`);
  svg.setAttribute("width", String(svgW));
  svg.setAttribute("height", String(svgH));

  let edgesHtml = "";
  let nodesHtml = "";

  nodes.forEach((n) => {
    if (n.parent_id !== null && pos.has(n.parent_id) && pos.has(n.id)) {
      const p = pos.get(n.parent_id);
      const c = pos.get(n.id);
      const y1 = p.cy + nodeH / 2;
      const y2 = c.cy - nodeH / 2;
      const midY = (y1 + y2) / 2;
      const stroke = n.id === activeNodeId ? "#38bdf8" : n.status === "done" ? "#10b981" : "#3f3f46";
      edgesHtml += `<path d="M ${p.cx} ${y1} C ${p.cx} ${midY}, ${c.cx} ${midY}, ${c.cx} ${y2}" fill="none" stroke="${stroke}" stroke-width="${n.id === activeNodeId ? 2.2 : 1.5}"/>`;
    }
  });

  nodes.forEach((n) => {
    const { cx, cy } = pos.get(n.id);
    const isActive = n.id === activeNodeId;
    let fill = "#18181c";
    let stroke = "#3f3f46";
    let textColor = "#e4e4e7";

    if (n.status === "done") {
      fill = "rgba(16, 185, 129, 0.14)";
      stroke = "#10b981";
      textColor = "#d1fae5";
    } else if (n.status === "waiting") {
      fill = "rgba(245, 158, 11, 0.12)";
      stroke = "#f59e0b";
      textColor = "#fef3c7";
    }
    if (isActive) {
      fill = "rgba(56, 189, 248, 0.2)";
      stroke = "#38bdf8";
      textColor = "#ffffff";
    }

    const labelText = n.result !== null && n.result !== undefined ? `${n.label} = ${n.result}` : n.label;
    nodesHtml += `
      <g transform="translate(${cx - nodeW / 2}, ${cy - nodeH / 2})">
        <rect width="${nodeW}" height="${nodeH}" rx="8" fill="${fill}" stroke="${stroke}" stroke-width="${isActive ? 2.2 : 1.5}"/>
        <text x="${nodeW / 2}" y="${nodeH / 2 + 4}" text-anchor="middle" fill="${textColor}" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="700">${escapeHtml(labelText)}</text>
      </g>
    `;
  });

  svg.innerHTML = edgesHtml + nodesHtml;
}

/* ---------------- MODULE 2C: INTERACTIVE DATA STRUCTURES ---------------- */

function getActiveDsMeta() {
  return state.catalog.dataStructures.find((d) => d.id === state.dsId);
}

async function runDsOperation(op, explicitVal = null) {
  const currentNodes =
    op === "init" || op === "reset" || !state.dsState || state.dsState.ds_id !== state.dsId
      ? []
      : state.dsState.nodes.map((n) => ({ value: n.value, addr: n.addr }));

  const val = explicitVal !== null ? explicitVal : Number(dom.dsValInput.value);
  const safeVal = Number.isNaN(val) ? 0 : val;

  const res = await window.pywebview.api.ds_operate(state.dsId, op, currentNodes, safeVal);
  state.dsState = res;
  renderDsView();
}

function renderDsCode() {
  if (!state.dsState) return;
  const lines = (state.dsState.code && state.dsState.code[state.algoLang]) || [];
  const activeLine = state.dsState.active_lines ? state.dsState.active_lines[state.algoLang] : null;
  dom.codeContainer.innerHTML = lines
    .map(
      (line, idx) => `
      <div class="code-line ${idx + 1 === activeLine ? "active" : ""}" data-line="${idx + 1}">
        <span class="line-num">${idx + 1}</span>
        <span class="code-text">${escapeHtml(line)}</span>
      </div>
    `
    )
    .join("");
}

function renderDsView() {
  const meta = getActiveDsMeta();
  const ds = state.dsState;
  if (!meta || !ds) return;

  dom.stageTitle.textContent = meta.name;
  dom.stageSubtitle.textContent = meta.description;
  dom.stageBadges.innerHTML = `
    <span class="badge accent">${escapeHtml(meta.complexity)}</span>
    <span class="badge">${escapeHtml(meta.category)}</span>
  `;

  // Operation buttons
  dom.dsOpButtons.innerHTML = "";
  meta.operations.forEach((opDef) => {
    const btn = document.createElement("button");
    btn.className =
      opDef.variant === "primary"
        ? "primary-btn"
        : opDef.variant === "danger"
          ? "danger-btn"
          : "ghost-btn";
    btn.textContent = opDef.label;
    btn.addEventListener("click", () => runDsOperation(opDef.id));
    dom.dsOpButtons.appendChild(btn);
  });

  // Render visual stage
  const nodes = ds.nodes || [];
  if (state.dsId === "linked_list") {
    dom.dsStageLabel.textContent = "HEAP DÜĞÜM ZİNCİRİ (struct Node { int data; Node *next; })";
    if (nodes.length === 0) {
      dom.dsStage.innerHTML = `
        <div class="ll-chain">
          <span class="ds-ptr-badge">head</span>
          <span class="ll-arrow">→</span>
          <span class="ds-null-badge">NULL</span>
        </div>
      `;
    } else {
      const chainHtml = nodes
        .map(
          (n) => `
          <div class="ll-node hl-${n.highlight}">
            <div class="ll-node-addr">${escapeHtml(n.addr)}</div>
            <div class="ll-node-body">
              <div class="ll-cell">
                <span class="ll-cell-key">data</span>
                <span class="ll-cell-val">${n.value}</span>
              </div>
              <div class="ll-cell">
                <span class="ll-cell-key">next</span>
                <span class="ll-cell-ptr">${escapeHtml(n.next === "NULL" ? "NULL" : n.next.slice(-4))}</span>
              </div>
            </div>
          </div>
          <span class="ll-arrow">→</span>
        `
        )
        .join("");

      dom.dsStage.innerHTML = `
        <div class="ll-chain">
          <span class="ds-ptr-badge">head</span>
          <span class="ll-arrow">→</span>
          ${chainHtml}
          <span class="ds-null-badge">NULL</span>
        </div>
      `;
    }
  } else if (state.dsId === "stack") {
    dom.dsStageLabel.textContent = "YIĞIN (STACK · LIFO — TOP ÜSTTE)";
    const reversed = [...nodes].reverse();
    const itemsHtml =
      reversed.length === 0
        ? '<div class="ds-empty-msg">Yığın boş (top = -1)</div>'
        : reversed
            .map((n, revIdx) => {
              const idx = nodes.length - 1 - revIdx;
              const isTop = revIdx === 0;
              return `
                <div class="stack-item hl-${n.highlight}">
                  <span class="stack-item-meta">[${idx}] · ${escapeHtml(n.addr)}</span>
                  <span class="stack-item-val">${n.value}</span>
                  ${isTop ? '<span class="stack-top-tag">TOP</span>' : '<span class="stack-item-meta"></span>'}
                </div>
              `;
            })
            .join("");

    dom.dsStage.innerHTML = `
      <div class="stack-well-wrap">
        <div class="stack-well">${itemsHtml}</div>
      </div>
    `;
  } else if (state.dsId === "queue") {
    dom.dsStageLabel.textContent = "KUYRUK (QUEUE · FIFO — ÖNDEN ÇIKIŞ, ARKADAN GİRİŞ)";
    const itemsHtml =
      nodes.length === 0
        ? '<div class="ds-empty-msg">Kuyruk boş</div>'
        : nodes
            .map(
              (n, idx) => `
              <div class="queue-item hl-${n.highlight}">
                <span class="stack-item-meta">[${idx}]</span>
                <span class="stack-item-val">${n.value}</span>
                <span class="stack-item-meta">${escapeHtml(n.addr.slice(-4))}</span>
              </div>
            `
            )
            .join('<span class="ll-arrow">←</span>');

    dom.dsStage.innerHTML = `
      <div class="queue-wrap">
        <div class="queue-ends">
          <span class="ds-ptr-badge">← FRONT (Dequeue)</span>
          <span class="ds-ptr-badge">REAR (Enqueue) ←</span>
        </div>
        <div class="queue-track">${itemsHtml}</div>
      </div>
    `;
  }

  // Narration, Code & Variables
  dom.stepCounter.textContent = meta.id === "linked_list" ? "LIST" : meta.id.toUpperCase();
  dom.narrationText.textContent = ds.explanation;
  dom.narrationBar.className = `narration-bar phase-${ds.phase}`;

  renderDsCode();
  dom.statsInline.innerHTML = `<span class="stat-chip">Boyut: <strong>${nodes.length}</strong></span>`;
  renderVariables(ds.variables || {});
}

/* ---------------- MODULE 2D: GRAPHS & TREES ---------------- */

function getActiveGraphMeta() {
  return state.catalog.graphs.find((g) => g.id === state.graphId);
}

async function loadGraphAlgorithm(algoId, startNode = "A") {
  stopPlayback();
  state.graphId = algoId;
  state.graphStart = startNode || "A";
  state.graphStepIdx = 0;
  state.prevVars = {};

  const trace = await window.pywebview.api.run_graph_algorithm(algoId, state.graphStart);
  state.graphTrace = trace;
  renderSubNav();
  renderGraphHeader();
  renderGraphCode();
  renderGraphStep();
}

function renderGraphHeader() {
  const meta = getActiveGraphMeta();
  if (!meta || !state.graphTrace) return;
  dom.stageTitle.textContent = meta.name;
  dom.stageSubtitle.textContent = meta.description;
  dom.stageBadges.innerHTML = `
    <span class="badge accent">${escapeHtml(meta.time_complexity)}</span>
    <span class="badge">${escapeHtml(meta.space_complexity)}</span>
    ${meta.supports_start ? `<span class="badge">Başlangıç: ${escapeHtml(state.graphTrace.start)}</span>` : ""}
  `;
  dom.graphHintLabel.textContent = meta.supports_start
    ? "BAŞLANGIÇ DÜĞÜMÜNÜ DEĞİŞTİRMEK İÇİN BİR DÜĞÜME TIKLAYIN"
    : "İKİLİ ARAMA AĞACI (SOL < KÖK < SAĞ) — INORDER SIRALI ÇIKTI";
}

function renderGraphCode() {
  const meta = getActiveGraphMeta();
  if (!meta) return;
  const lines = meta.code[state.algoLang] || [];
  dom.codeContainer.innerHTML = lines
    .map(
      (line, idx) => `
      <div class="code-line" data-line="${idx + 1}">
        <span class="line-num">${idx + 1}</span>
        <span class="code-text">${escapeHtml(line)}</span>
      </div>
    `
    )
    .join("");
  highlightGraphCodeLine();
}

function highlightGraphCodeLine() {
  if (!state.graphTrace) return;
  const step = state.graphTrace.steps[state.graphStepIdx];
  const activeLine = step.lines ? step.lines[state.algoLang] : null;
  dom.codeContainer.querySelectorAll(".code-line").forEach((el) => {
    const isAct = Number(el.dataset.line) === activeLine;
    el.classList.toggle("active", isAct);
    if (isAct) el.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
}

function edgeKey(u, v) {
  return u < v ? `${u}-${v}` : `${v}-${u}`;
}

function renderGraphStep() {
  if (!state.graphTrace) return;
  const meta = getActiveGraphMeta();
  const tr = state.graphTrace;
  const steps = tr.steps;
  const step = steps[state.graphStepIdx];

  const nodePos = new Map(tr.nodes.map((n) => [n.id, n]));
  const visitedSet = new Set(step.visited || []);
  const treeEdgeSet = new Set(step.tree_edges || []);
  const frontierNodeIds = new Set(
    (step.frontier || []).map((f) => String(f).split(":")[0])
  );
  const orderMap = new Map((step.order || []).map((id, idx) => [id, idx + 1]));

  // Draw edges
  let edgesHtml = "";
  tr.edges.forEach((e) => {
    const a = nodePos.get(e.u);
    const b = nodePos.get(e.v);
    if (!a || !b) return;
    const ek = edgeKey(e.u, e.v);
    const isActive = step.active_edge === ek;
    const isTree = treeEdgeSet.has(ek);
    const stroke = isActive ? "#f59e0b" : isTree ? "#10b981" : "#32323a";
    const width = isActive ? 3.5 : isTree ? 2.6 : 1.6;

    edgesHtml += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"/>`;

    if (tr.weighted && e.w !== null && e.w !== undefined) {
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      edgesHtml += `
        <g transform="translate(${mx - 12}, ${my - 10})">
          <rect width="24" height="20" rx="5" fill="#111114" stroke="${isActive ? "#f59e0b" : isTree ? "#10b981" : "#32323a"}" stroke-width="1.2"/>
          <text x="12" y="14" text-anchor="middle" fill="${isActive ? "#f59e0b" : "#e4e4e7"}" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="700">${e.w}</text>
        </g>
      `;
    }
  });

  // Draw nodes
  let nodesHtml = "";
  tr.nodes.forEach((n) => {
    const isCur = step.current === n.id;
    const isVisited = visitedSet.has(n.id);
    const isFrontier = frontierNodeIds.has(n.id) && !isVisited;

    let fill = "#18181c";
    let stroke = "#52525b";
    let textColor = "#f4f4f5";

    if (isVisited) {
      fill = "rgba(16, 185, 129, 0.18)";
      stroke = "#10b981";
      textColor = "#d1fae5";
    } else if (isFrontier) {
      fill = "rgba(245, 158, 11, 0.16)";
      stroke = "#f59e0b";
      textColor = "#fef3c7";
    }
    if (isCur) {
      fill = "rgba(56, 189, 248, 0.24)";
      stroke = "#38bdf8";
      textColor = "#ffffff";
    }

    const distVal = step.distances ? step.distances[n.id] : null;
    const ord = orderMap.get(n.id);

    let subPill = "";
    if (distVal !== undefined && distVal !== null) {
      subPill = `
        <g transform="translate(${n.x - 18}, ${n.y + 26})">
          <rect width="36" height="17" rx="4" fill="#111114" stroke="${distVal === "∞" ? "#32323a" : "#38bdf8"}" stroke-width="1"/>
          <text x="18" y="12" text-anchor="middle" fill="${distVal === "∞" ? "#71717a" : "#38bdf8"}" font-family="JetBrains Mono, monospace" font-size="10" font-weight="700">d=${escapeHtml(distVal)}</text>
        </g>
      `;
    } else if (ord) {
      subPill = `
        <g transform="translate(${n.x + 14}, ${n.y - 28})">
          <rect width="22" height="16" rx="4" fill="#10b981"/>
          <text x="11" y="11.5" text-anchor="middle" fill="#04130d" font-family="JetBrains Mono, monospace" font-size="9.5" font-weight="800">#${ord}</text>
        </g>
      `;
    }

    nodesHtml += `
      <g class="${meta?.supports_start ? "graph-node-clickable" : ""}" data-gnode="${escapeHtml(n.id)}">
        <circle cx="${n.x}" cy="${n.y}" r="22" fill="${fill}" stroke="${stroke}" stroke-width="${isCur ? 2.8 : 2}"/>
        <text x="${n.x}" y="${n.y + 5}" text-anchor="middle" fill="${textColor}" font-family="JetBrains Mono, monospace" font-size="14" font-weight="700">${escapeHtml(n.label)}</text>
        ${subPill}
      </g>
    `;
  });

  dom.graphSvg.innerHTML = edgesHtml + nodesHtml;

  if (meta?.supports_start) {
    dom.graphSvg.querySelectorAll("[data-gnode]").forEach((el) => {
      el.addEventListener("click", () => {
        const nid = el.dataset.gnode;
        if (nid) loadGraphAlgorithm(state.graphId, nid);
      });
    });
  }

  // Frontier strip
  dom.graphFrontierLabel.textContent = (step.frontier_label || "KUYRUK").toUpperCase();
  const frontierItems = step.frontier || [];
  dom.graphFrontierItems.innerHTML =
    frontierItems.length === 0
      ? '<span class="num-stat-sub">BOŞ</span>'
      : frontierItems
          .map(
            (item) => `<span class="frontier-chip ${tr.is_tree ? "is-order" : ""}">${escapeHtml(item)}</span>`
          )
          .join("");

  // Narration, Code & Variables
  dom.stepCounter.textContent = `Adım ${state.graphStepIdx + 1} / ${steps.length}`;
  dom.narrationText.textContent = step.explanation;
  dom.narrationBar.className = `narration-bar phase-${step.phase}`;

  highlightGraphCodeLine();
  dom.statsInline.innerHTML = `<span class="stat-chip">Ziyaret: <strong>${(step.order || []).length}/${tr.nodes.length}</strong></span>`;
  renderVariables(step.variables || {});
  updateTransportDisabled();
}

/* ---------------- MODULE 3A: NUMBER SYSTEMS & IEEE 754 ---------------- */

function getActiveNumMode() {
  return (state.catalog.numberSystems?.modes || []).find((m) => m.id === state.numMode);
}

function renderNumSysModule() {
  const mode = getActiveNumMode();
  if (!mode) return;

  dom.stageTitle.textContent = mode.name;
  dom.stageSubtitle.textContent = mode.description;
  dom.stageBadges.innerHTML = `
    <span class="badge accent">${escapeHtml(mode.category)}</span>
    <span class="badge">Bilgisayar Mimarisi</span>
  `;

  if (state.numMode === "twos_complement") {
    renderTwosComplement();
  } else {
    renderIeee754();
  }
}

async function renderTwosComplement() {
  const res = await window.pywebview.api.inspect_byte_twos(state.twosByte);
  const presets = state.catalog.numberSystems?.twos_presets || [];

  dom.codePanelTitle.textContent = "DÖNÜŞÜM ADIMLARI";
  dom.varsPanelTitle.textContent = "8-BİT ÖZETİ";
  dom.singleLangBadge.textContent = res.hex;

  const weights = ["±128", "64", "32", "16", "8", "4", "2", "1"];
  const bitsHtml = res.bits
    .map((b, i) => {
      const bitPos = 7 - i;
      return `
        <button class="num-bit-btn ${b ? "bit-on" : ""} ${i === 0 ? "sign-bit" : ""}" data-twosbit="${bitPos}" title="b${bitPos} (${weights[i]})">
          <span class="num-bit-weight">b${bitPos} · ${weights[i]}</span>
          <span class="num-bit-val">${b}</span>
        </button>
      `;
    })
    .join("");

  dom.numWorkspace.innerHTML = `
    <div class="alu-toolbar">
      <div class="ds-input-group">
        <span class="ds-input-label">ONDALIK</span>
        <input type="number" id="twosDecInput" class="num-input ds-num-input" value="${res.signed}" min="-128" max="255" />
        <button class="mini-btn" id="btnApplyTwos">Uygula</button>
        <button class="mini-btn" id="btnNegateTwos" title="-x = ~x + 1">Negatifini Al (-x)</button>
      </div>
      <div class="alu-presets">
        ${presets
          .map(
            (p) => `<button class="alu-preset-btn" data-twos-byte="${p.byte}">${escapeHtml(p.label)}</button>`
          )
          .join("")}
      </div>
    </div>

    <div class="cpu-card">
      <div class="cpu-card-header">
        <span class="cpu-card-title">8-BİT BAYT ANAHTARLARI (b7 = İŞARET BİTİ)</span>
        <span class="cpu-card-title">0b${res.bin.slice(0, 4)}_${res.bin.slice(4)}</span>
      </div>
      <div class="num-bit8-grid">${bitsHtml}</div>
    </div>

    <div class="num-cards-4">
      <div class="num-stat-card">
        <span class="cpu-card-title">İŞARETSİZ (uint8_t)</span>
        <span class="num-stat-val">${res.unsigned}</span>
        <span class="num-stat-sub">0 .. 255</span>
      </div>
      <div class="num-stat-card">
        <span class="cpu-card-title">İŞARETLİ (int8_t)</span>
        <span class="num-stat-val" style="color: ${res.signed < 0 ? "var(--accent-rose)" : "var(--accent-green)"}">${res.signed >= 0 ? "+" : ""}${res.signed}</span>
        <span class="num-stat-sub">-128 .. +127</span>
      </div>
      <div class="num-stat-card">
        <span class="cpu-card-title">HEX / OCTAL</span>
        <span class="num-stat-val">${res.hex}</span>
        <span class="num-stat-sub">${res.oct}</span>
      </div>
      <div class="num-stat-card">
        <span class="cpu-card-title">ASCII</span>
        <span class="num-stat-val">${escapeHtml(res.ascii)}</span>
        <span class="num-stat-sub">char(${res.unsigned})</span>
      </div>
    </div>

    <div class="cpu-card">
      <span class="cpu-card-title">İKİYE TÜMLEYEN NEGASYON AKISI (-x = ~x + 1)</span>
      <div class="twos-flow-row">
        <div class="twos-step-box">
          <span class="num-stat-sub">1. Orijinal (x = ${res.signed})</span>
          <span class="twos-step-bits">${res.bin.slice(0, 4)} ${res.bin.slice(4)}</span>
        </div>
        <span class="ll-arrow">→</span>
        <div class="twos-step-box">
          <span class="num-stat-sub">2. Bitleri Tersle (~x)</span>
          <span class="twos-step-bits" style="color:var(--accent-amber)">${res.ones_comp_bin.slice(0, 4)} ${res.ones_comp_bin.slice(4)}</span>
        </div>
        <span class="ll-arrow">→</span>
        <div class="twos-step-box">
          <span class="num-stat-sub">3. +1 Ekle (-x = ${res.twos_comp_signed})</span>
          <span class="twos-step-bits" style="color:var(--accent-green)">${res.twos_comp_bin.slice(0, 4)} ${res.twos_comp_bin.slice(4)}</span>
        </div>
      </div>
    </div>
  `;

  dom.numWorkspace.querySelectorAll("[data-twosbit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const bit = Number(btn.dataset.twosbit);
      state.twosByte = (state.twosByte ^ (1 << bit)) & 0xff;
      renderTwosComplement();
    });
  });

  dom.numWorkspace.querySelectorAll("[data-twos-byte]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.twosByte = Number(btn.dataset.twosByte) & 0xff;
      renderTwosComplement();
    });
  });

  const applyDec = () => {
    const inp = document.getElementById("twosDecInput");
    const v = Number(inp?.value);
    if (!Number.isNaN(v)) {
      state.twosByte = v & 0xff;
      renderTwosComplement();
    }
  };
  document.getElementById("btnApplyTwos")?.addEventListener("click", applyDec);
  document.getElementById("twosDecInput")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") applyDec();
  });
  document.getElementById("btnNegateTwos")?.addEventListener("click", () => {
    state.twosByte = ((~state.twosByte) + 1) & 0xff;
    renderTwosComplement();
  });

  dom.codeContainer.innerHTML = `
    <div class="alu-breakdown-list">
      ${res.breakdown.map((line) => `<div class="alu-breakdown-item">${escapeHtml(line)}</div>`).join("")}
    </div>
  `;
  dom.stepCounter.textContent = "8-BIT";
  dom.narrationText.textContent = res.explanation;
  dom.narrationBar.className = "narration-bar phase-execute";
  dom.statsInline.innerHTML = "";
  renderVariables(res.variables);
}

async function renderIeee754(useU32 = false) {
  const res = useU32
    ? await window.pywebview.api.inspect_ieee754_float(null, state.floatU32)
    : await window.pywebview.api.inspect_ieee754_float(state.floatInput, null);

  if (!res.ok) {
    dom.narrationText.textContent = res.error || "Geçersiz sayı.";
    dom.narrationBar.className = "narration-bar phase-error";
    return;
  }

  const d = res.data;
  state.floatU32 = d.u32;
  const presets = state.catalog.numberSystems?.float_presets || [];

  dom.codePanelTitle.textContent = "IEEE 754 ÇÖZÜMLEME";
  dom.varsPanelTitle.textContent = "BELLEK & HASSASİYET";
  dom.singleLangBadge.textContent = d.hex;

  const signBitBtn = `<button class="ieee-bit bit-sign ${d.bits[0] ? "on" : ""}" data-fbit="31" title="Bit 31 (Sign)">${d.bits[0]}</button>`;
  const expBitBtns = d.bits
    .slice(1, 9)
    .map((b, i) => {
      const bitPos = 30 - i;
      return `<button class="ieee-bit bit-exp ${b ? "on" : ""}" data-fbit="${bitPos}" title="Bit ${bitPos} (Exponent)">${b}</button>`;
    })
    .join("");
  const mantBitBtns = d.bits
    .slice(9, 32)
    .map((b, i) => {
      const bitPos = 22 - i;
      return `<button class="ieee-bit bit-mant ${b ? "on" : ""}" data-fbit="${bitPos}" title="Bit ${bitPos} (Mantissa 2^-${i + 1})">${b}</button>`;
    })
    .join("");

  dom.numWorkspace.innerHTML = `
    <div class="alu-toolbar">
      <div class="ds-input-group">
        <span class="ds-input-label">FLOAT</span>
        <input type="text" id="floatValInput" class="text-input" style="width:140px" value="${escapeHtml(useU32 ? d.float_repr : state.floatInput)}" placeholder="örn: 0.1, -13.625" />
        <button class="mini-btn" id="btnApplyFloat">Kodla</button>
      </div>
      <div class="alu-presets">
        ${presets
          .map(
            (p) => `<button class="alu-preset-btn" data-float-preset="${escapeHtml(p.value)}">${escapeHtml(p.label)}</button>`
          )
          .join("")}
      </div>
    </div>

    <div class="cpu-card">
      <div class="cpu-card-header">
        <span class="cpu-card-title">32-BİT IEEE 754 SINGLE-PRECISION (BİTLERE TIKLAYIP DEĞİŞTİREBİLİRSİNİZ)</span>
        <span class="cpu-card-title">${d.hex}</span>
      </div>
      <div class="ieee-groups">
        <div class="ieee-group grp-sign">
          <div class="ieee-group-head"><span>SIGN (1)</span><span>${d.sign ? "-" : "+"}</span></div>
          <div class="ieee-bits-row">${signBitBtn}</div>
        </div>
        <div class="ieee-group grp-exp">
          <div class="ieee-group-head"><span>EXPONENT (8)</span><span>E=${d.exp_raw} (${d.exp_raw - 127})</span></div>
          <div class="ieee-bits-row">${expBitBtns}</div>
        </div>
        <div class="ieee-group grp-mant">
          <div class="ieee-group-head"><span>MANTISSA / FRACTION (23)</span><span>${d.category}</span></div>
          <div class="ieee-bits-row">${mantBitBtns}</div>
        </div>
      </div>
    </div>

    <div class="cpu-card">
      <span class="cpu-card-title">MATEMATİKSEL FORMÜL &amp; BELLEKTEKİ GERÇEK DEĞER</span>
      <div class="ieee-formula-box">
        <div class="ieee-formula-main">${escapeHtml(d.formula)}</div>
        <div class="ieee-exact-row">
          <span>Bellekte Saklanan Tam Değer: <span class="ieee-exact-val">${escapeHtml(d.exact_decimal)}</span></span>
          <span>Yuvarlama Hatası: <span class="ieee-err-val">${escapeHtml(d.rounding_error)}</span></span>
        </div>
      </div>
    </div>
  `;

  dom.numWorkspace.querySelectorAll("[data-fbit]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const bitPos = Number(btn.dataset.fbit);
      // Use unsigned right shift >>> 0 to keep 32-bit unsigned in JS
      state.floatU32 = ((state.floatU32 ^ (1 << bitPos)) >>> 0);
      renderIeee754(true);
    });
  });

  dom.numWorkspace.querySelectorAll("[data-float-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.floatInput = btn.dataset.floatPreset;
      renderIeee754(false);
    });
  });

  const applyFloat = () => {
    const inp = document.getElementById("floatValInput");
    if (inp) {
      state.floatInput = inp.value.trim();
      renderIeee754(false);
    }
  };
  document.getElementById("btnApplyFloat")?.addEventListener("click", applyFloat);
  document.getElementById("floatValInput")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") applyFloat();
  });

  dom.codeContainer.innerHTML = `
    <div class="alu-breakdown-list">
      ${d.breakdown.map((line) => `<div class="alu-breakdown-item">${escapeHtml(line)}</div>`).join("")}
    </div>
  `;
  dom.stepCounter.textContent = "FLOAT32";
  dom.narrationText.textContent = d.explanation;
  dom.narrationBar.className = "narration-bar phase-fetch";
  dom.statsInline.innerHTML = `<span class="stat-chip"><strong>${escapeHtml(d.hex)}</strong></span>`;
  renderVariables(d.variables);
}

/* ---------------- MODULE 3: LOGIC GATES ---------------- */

function getActiveGate() {
  return state.catalog.logicGates.find((g) => g.id === state.gateId);
}

async function renderLogicGate() {
  const gate = getActiveGate();
  if (!gate) return;

  const res = await window.pywebview.api.evaluate_gate(gate.id, state.gateA, state.gateB);
  state.gateOut = res.out;

  dom.stageTitle.textContent = gate.name;
  dom.stageSubtitle.textContent = gate.description;
  dom.stageBadges.innerHTML = `
    <span class="badge accent">${escapeHtml(gate.symbol)}</span>
    <span class="badge">Dijital Mantık</span>
  `;
  dom.singleLangBadge.textContent = gate.symbol;

  const wireA = state.gateA ? "#10b981" : "#3f3f46";
  const wireB = state.gateB ? "#10b981" : "#3f3f46";
  const wireOut = state.gateOut ? "#10b981" : "#3f3f46";

  const isSingle = gate.inputs === 1;
  const gateShape = buildGateSvgShape(gate.id);

  dom.gateWorkbench.innerHTML = `
    <svg class="gate-svg" viewBox="0 0 560 220" role="img" aria-label="${escapeHtml(gate.name)}">
      <!-- Input Wires -->
      ${
        isSingle
          ? `<line x1="110" y1="110" x2="215" y2="110" stroke="${wireA}" stroke-width="4" stroke-linecap="round"/>`
          : `
            <line x1="110" y1="75" x2="215" y2="75" stroke="${wireA}" stroke-width="4" stroke-linecap="round"/>
            <line x1="110" y1="145" x2="215" y2="145" stroke="${wireB}" stroke-width="4" stroke-linecap="round"/>
          `
      }
      <!-- Output Wire -->
      <line x1="345" y1="110" x2="445" y2="110" stroke="${wireOut}" stroke-width="4" stroke-linecap="round"/>

      <!-- Input A Switch -->
      <g class="bit-switch" data-input="A" transform="translate(36, ${isSingle ? 86 : 51})">
        <rect width="74" height="48" rx="10" fill="${state.gateA ? "rgba(16,185,129,0.16)" : "#18181c"}" stroke="${wireA}" stroke-width="2"/>
        <text x="20" y="29" fill="#a1a1aa" font-family="JetBrains Mono, monospace" font-size="13" font-weight="600">A</text>
        <text x="50" y="30" text-anchor="middle" fill="${state.gateA ? "#10b981" : "#f4f4f5"}" font-family="JetBrains Mono, monospace" font-size="18" font-weight="700">${state.gateA}</text>
      </g>

      <!-- Input B Switch -->
      ${
        isSingle
          ? ""
          : `
          <g class="bit-switch" data-input="B" transform="translate(36, 121)">
            <rect width="74" height="48" rx="10" fill="${state.gateB ? "rgba(16,185,129,0.16)" : "#18181c"}" stroke="${wireB}" stroke-width="2"/>
            <text x="20" y="29" fill="#a1a1aa" font-family="JetBrains Mono, monospace" font-size="13" font-weight="600">B</text>
            <text x="50" y="30" text-anchor="middle" fill="${state.gateB ? "#10b981" : "#f4f4f5"}" font-family="JetBrains Mono, monospace" font-size="18" font-weight="700">${state.gateB}</text>
          </g>
        `
      }

      <!-- Gate Symbol -->
      <g transform="translate(210, 50)">
        ${gateShape}
        <text x="64" y="65" text-anchor="middle" fill="#f4f4f5" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700">${escapeHtml(gate.id)}</text>
      </g>

      <!-- Output Indicator -->
      <g transform="translate(445, 82)">
        <rect width="84" height="56" rx="12" fill="${state.gateOut ? "rgba(16,185,129,0.2)" : "#18181c"}" stroke="${wireOut}" stroke-width="2.2"/>
        <text x="42" y="21" text-anchor="middle" fill="#a1a1aa" font-family="JetBrains Mono, monospace" font-size="10" font-weight="600">OUT</text>
        <text x="42" y="44" text-anchor="middle" fill="${state.gateOut ? "#10b981" : "#71717a"}" font-family="JetBrains Mono, monospace" font-size="20" font-weight="700">${state.gateOut}</text>
      </g>
    </svg>
    <div class="gate-hint">Giriş bitlerini değiştirmek için <strong>A</strong> veya <strong>B</strong> anahtarlarına tıklayın.</div>
  `;

  dom.gateWorkbench.querySelectorAll(".bit-switch").forEach((el) => {
    el.addEventListener("click", () => {
      if (el.dataset.input === "A") state.gateA = state.gateA ? 0 : 1;
      if (el.dataset.input === "B") state.gateB = state.gateB ? 0 : 1;
      renderLogicGate();
    });
  });

  // Truth table in inspector
  const rowsHtml = gate.truth_table
    .map((row) => {
      const isActive = isSingle
        ? row.a === state.gateA
        : row.a === state.gateA && row.b === state.gateB;
      return `
        <tr class="${isActive ? "active-row" : ""}">
          <td>${row.a}</td>
          ${isSingle ? "" : `<td>${row.b}</td>`}
          <td>${row.out}</td>
        </tr>
      `;
    })
    .join("");

  dom.codeContainer.innerHTML = `
    <div class="truth-table-wrap">
      <table class="truth-table">
        <thead>
          <tr>
            <th>A</th>
            ${isSingle ? "" : "<th>B</th>"}
            <th>OUT (${escapeHtml(gate.id)})</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div class="gate-code-box">
        <div class="gate-code-row"><span>Boolean:</span><strong>${escapeHtml(gate.symbol)}</strong></div>
        <div class="gate-code-row"><span>C Karşılığı:</span><strong>${escapeHtml(gate.c_expr)}</strong></div>
        <div class="gate-code-row"><span>Python:</span><strong>${escapeHtml(gate.py_expr)}</strong></div>
      </div>
    </div>
  `;

  // Narration & Signal status
  dom.stepCounter.textContent = gate.id;
  dom.narrationText.textContent = isSingle
    ? `A = ${state.gateA} → ${gate.id}(${state.gateA}) = ${state.gateOut}`
    : `A = ${state.gateA}, B = ${state.gateB} → ${gate.id}(${state.gateA}, ${state.gateB}) = ${state.gateOut}`;
  dom.narrationBar.className = "narration-bar";

  dom.statsInline.innerHTML = "";
  const vars = isSingle
    ? { "Giriş A": `${state.gateA} (${state.gateA ? "HIGH" : "LOW"})`, "Çıkış OUT": `${state.gateOut} (${state.gateOut ? "HIGH" : "LOW"})` }
    : {
        "Giriş A": `${state.gateA} (${state.gateA ? "HIGH" : "LOW"})`,
        "Giriş B": `${state.gateB} (${state.gateB ? "HIGH" : "LOW"})`,
        "Çıkış OUT": `${state.gateOut} (${state.gateOut ? "HIGH" : "LOW"})`,
        "İfade": gate.symbol,
      };
  renderVariables(vars);
}

function buildGateSvgShape(gateId) {
  const fill = "#18181c";
  const stroke = "#52525b";
  if (gateId === "AND") {
    return `<path d="M 8 10 L 68 10 A 50 50 0 0 1 68 110 L 8 110 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.2"/>`;
  }
  if (gateId === "NAND") {
    return `
      <path d="M 8 10 L 64 10 A 50 50 0 0 1 64 110 L 8 110 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.2"/>
      <circle cx="122" cy="60" r="7" fill="${fill}" stroke="#38bdf8" stroke-width="2.2"/>
    `;
  }
  if (gateId === "OR") {
    return `<path d="M 6 10 Q 32 60 6 110 L 58 110 Q 102 110 124 60 Q 102 10 58 10 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.2"/>`;
  }
  if (gateId === "NOR") {
    return `
      <path d="M 6 10 Q 32 60 6 110 L 54 110 Q 94 110 114 60 Q 94 10 54 10 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.2"/>
      <circle cx="123" cy="60" r="7" fill="${fill}" stroke="#38bdf8" stroke-width="2.2"/>
    `;
  }
  if (gateId === "XOR") {
    return `
      <path d="M -4 10 Q 22 60 -4 110" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M 10 10 Q 36 60 10 110 L 58 110 Q 102 110 124 60 Q 102 10 58 10 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.2"/>
    `;
  }
  // NOT
  return `
    <path d="M 14 14 L 112 60 L 14 106 Z" fill="${fill}" stroke="${stroke}" stroke-width="2.2"/>
    <circle cx="122" cy="60" r="7" fill="${fill}" stroke="#38bdf8" stroke-width="2.2"/>
  `;
}

/* ---------------- MODULE 3B: DIGITAL LOGIC & 4-BIT ALU ---------------- */

function getActiveAluMode() {
  return (state.catalog.alu?.modes || []).find((m) => m.id === state.aluMode);
}

function renderAluModule() {
  const mode = getActiveAluMode();
  if (!mode) return;

  dom.stageTitle.textContent = mode.name;
  dom.stageSubtitle.textContent = mode.description;
  dom.stageBadges.innerHTML = `
    <span class="badge accent">${escapeHtml(mode.category)}</span>
    <span class="badge">Sayısal Tasarım</span>
  `;

  if (state.aluMode === "half_adder") {
    renderHalfAdder();
  } else if (state.aluMode === "full_adder") {
    renderFullAdder();
  } else {
    renderAlu4Bit();
  }
}

async function renderHalfAdder() {
  const res = await window.pywebview.api.evaluate_half_adder(state.haA, state.haB);
  const wA = res.a ? "#10b981" : "#3f3f46";
  const wB = res.b ? "#10b981" : "#3f3f46";
  const wS = res.sum ? "#10b981" : "#3f3f46";
  const wC = res.carry ? "#f59e0b" : "#3f3f46";

  dom.codePanelTitle.textContent = "DOĞRULUK TABLOSU";
  dom.varsPanelTitle.textContent = "SİNYAL ÖZETİ";
  dom.singleLangBadge.textContent = "Half Adder";

  dom.aluWorkspace.innerHTML = `
    <div class="alu-circuit-card">
      <svg class="alu-svg" viewBox="0 0 600 230" role="img" aria-label="Half Adder">
        <!-- Wires A -->
        <path d="M 104 65 L 250 65 M 160 65 L 160 155 L 250 155" fill="none" stroke="${wA}" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="160" cy="65" r="4.5" fill="${wA}"/>
        <!-- Wires B -->
        <path d="M 104 180 L 195 180 L 195 95 L 250 95 M 195 180 L 250 180" fill="none" stroke="${wB}" stroke-width="3.5" stroke-linecap="round"/>
        <circle cx="195" cy="180" r="4.5" fill="${wB}"/>
        <!-- Outputs -->
        <line x1="355" y1="80" x2="465" y2="80" stroke="${wS}" stroke-width="3.5" stroke-linecap="round"/>
        <line x1="355" y1="168" x2="465" y2="168" stroke="${wC}" stroke-width="3.5" stroke-linecap="round"/>

        <!-- Switch A -->
        <g class="bit-switch" data-ha="A" transform="translate(30, 41)">
          <rect width="74" height="48" rx="10" fill="${res.a ? "rgba(16,185,129,0.16)" : "#18181c"}" stroke="${wA}" stroke-width="2"/>
          <text x="18" y="29" fill="#a1a1aa" font-family="JetBrains Mono, monospace" font-size="13" font-weight="600">A</text>
          <text x="50" y="30" text-anchor="middle" fill="${res.a ? "#10b981" : "#f4f4f5"}" font-family="JetBrains Mono, monospace" font-size="18" font-weight="700">${res.a}</text>
        </g>

        <!-- Switch B -->
        <g class="bit-switch" data-ha="B" transform="translate(30, 156)">
          <rect width="74" height="48" rx="10" fill="${res.b ? "rgba(16,185,129,0.16)" : "#18181c"}" stroke="${wB}" stroke-width="2"/>
          <text x="18" y="29" fill="#a1a1aa" font-family="JetBrains Mono, monospace" font-size="13" font-weight="600">B</text>
          <text x="50" y="30" text-anchor="middle" fill="${res.b ? "#10b981" : "#f4f4f5"}" font-family="JetBrains Mono, monospace" font-size="18" font-weight="700">${res.b}</text>
        </g>

        <!-- XOR Gate -->
        <g transform="translate(245, 45)">
          <rect width="110" height="70" rx="12" fill="#18181c" stroke="${res.sum ? "#10b981" : "#52525b"}" stroke-width="2"/>
          <text x="55" y="32" text-anchor="middle" fill="#f4f4f5" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700">XOR</text>
          <text x="55" y="51" text-anchor="middle" fill="#a1a1aa" font-family="JetBrains Mono, monospace" font-size="10">A ⊕ B</text>
        </g>

        <!-- AND Gate -->
        <g transform="translate(245, 133)">
          <rect width="110" height="70" rx="12" fill="#18181c" stroke="${res.carry ? "#f59e0b" : "#52525b"}" stroke-width="2"/>
          <text x="55" y="32" text-anchor="middle" fill="#f4f4f5" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700">AND</text>
          <text x="55" y="51" text-anchor="middle" fill="#a1a1aa" font-family="JetBrains Mono, monospace" font-size="10">A ∧ B</text>
        </g>

        <!-- SUM Output -->
        <g transform="translate(465, 52)">
          <rect width="102" height="56" rx="10" fill="${res.sum ? "rgba(16,185,129,0.2)" : "#18181c"}" stroke="${wS}" stroke-width="2"/>
          <text x="51" y="21" text-anchor="middle" fill="#a1a1aa" font-family="JetBrains Mono, monospace" font-size="10" font-weight="600">SUM (S)</text>
          <text x="51" y="44" text-anchor="middle" fill="${res.sum ? "#10b981" : "#71717a"}" font-family="JetBrains Mono, monospace" font-size="20" font-weight="700">${res.sum}</text>
        </g>

        <!-- CARRY Output -->
        <g transform="translate(465, 140)">
          <rect width="102" height="56" rx="10" fill="${res.carry ? "rgba(245,158,11,0.2)" : "#18181c"}" stroke="${wC}" stroke-width="2"/>
          <text x="51" y="21" text-anchor="middle" fill="#a1a1aa" font-family="JetBrains Mono, monospace" font-size="10" font-weight="600">CARRY (C)</text>
          <text x="51" y="44" text-anchor="middle" fill="${res.carry ? "#f59e0b" : "#71717a"}" font-family="JetBrains Mono, monospace" font-size="20" font-weight="700">${res.carry}</text>
        </g>
      </svg>
      <div class="gate-hint">Giriş bitlerini değiştirmek için <strong>A</strong> veya <strong>B</strong> kutularına tıklayın.</div>
    </div>
  `;

  dom.aluWorkspace.querySelectorAll("[data-ha]").forEach((el) => {
    el.addEventListener("click", () => {
      if (el.dataset.ha === "A") state.haA = state.haA ? 0 : 1;
      if (el.dataset.ha === "B") state.haB = state.haB ? 0 : 1;
      renderHalfAdder();
    });
  });

  // Inspector truth table
  const rows = (state.catalog.alu?.half_adder_table || [])
    .map(
      (r) => `
      <tr class="${r.a === res.a && r.b === res.b ? "active-row" : ""}">
        <td>${r.a}</td><td>${r.b}</td><td>${r.sum}</td><td>${r.carry}</td>
      </tr>
    `
    )
    .join("");

  dom.codeContainer.innerHTML = `
    <div class="truth-table-wrap">
      <table class="truth-table">
        <thead><tr><th>A</th><th>B</th><th>SUM</th><th>CARRY</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="gate-code-box">
        <div class="gate-code-row"><span>Sum:</span><strong>A ⊕ B</strong></div>
        <div class="gate-code-row"><span>Carry:</span><strong>A ∧ B</strong></div>
      </div>
    </div>
  `;

  dom.stepCounter.textContent = "HA";
  dom.narrationText.textContent = res.explanation;
  dom.narrationBar.className = "narration-bar";
  dom.statsInline.innerHTML = "";
  renderVariables(res.variables);
}

async function renderFullAdder() {
  const res = await window.pywebview.api.evaluate_full_adder(state.faA, state.faB, state.faCin);
  const wA = res.a ? "#10b981" : "#3f3f46";
  const wB = res.b ? "#10b981" : "#3f3f46";
  const wCin = res.cin ? "#38bdf8" : "#3f3f46";
  const wX1 = res.xor1 ? "#10b981" : "#3f3f46";
  const wA1 = res.and1 ? "#f59e0b" : "#3f3f46";
  const wA2 = res.and2 ? "#f59e0b" : "#3f3f46";
  const wSum = res.sum ? "#10b981" : "#3f3f46";
  const wCout = res.cout ? "#f59e0b" : "#3f3f46";

  dom.codePanelTitle.textContent = "DOĞRULUK TABLOSU";
  dom.varsPanelTitle.textContent = "ARA SİNYALLER";
  dom.singleLangBadge.textContent = "Full Adder";

  dom.aluWorkspace.innerHTML = `
    <div class="alu-circuit-card">
      <svg class="alu-svg" viewBox="0 0 680 270" role="img" aria-label="Full Adder">
        <!-- Input A & B to XOR1 and AND1 -->
        <path d="M 96 55 L 180 55 M 132 55 L 132 195 L 180 195" fill="none" stroke="${wA}" stroke-width="3" stroke-linecap="round"/>
        <circle cx="132" cy="55" r="4" fill="${wA}"/>
        <path d="M 96 115 L 152 115 L 152 80 L 180 80 M 152 115 L 152 220 L 180 220" fill="none" stroke="${wB}" stroke-width="3" stroke-linecap="round"/>
        <circle cx="152" cy="115" r="4" fill="${wB}"/>
        <!-- Cin to XOR2 and AND2 -->
        <path d="M 96 235 L 315 235 L 315 155 L 345 155 M 315 155 L 315 92 L 345 92" fill="none" stroke="${wCin}" stroke-width="3" stroke-linecap="round"/>
        <circle cx="315" cy="155" r="4" fill="${wCin}"/>

        <!-- XOR1 out to XOR2 and AND2 -->
        <path d="M 275 68 L 345 68 M 300 68 L 300 132 L 345 132" fill="none" stroke="${wX1}" stroke-width="3" stroke-linecap="round"/>
        <circle cx="300" cy="68" r="4" fill="${wX1}"/>

        <!-- AND1 & AND2 to OR -->
        <path d="M 275 208 L 465 208" fill="none" stroke="${wA1}" stroke-width="3" stroke-linecap="round"/>
        <path d="M 435 144 L 450 144 L 450 185 L 465 185" fill="none" stroke="${wA2}" stroke-width="3" stroke-linecap="round"/>

        <!-- Final Outputs -->
        <line x1="435" y1="80" x2="560" y2="80" stroke="${wSum}" stroke-width="3.5" stroke-linecap="round"/>
        <line x1="540" y1="196" x2="560" y2="196" stroke="${wCout}" stroke-width="3.5" stroke-linecap="round"/>

        <!-- Switches -->
        <g class="bit-switch" data-fa="A" transform="translate(22, 33)">
          <rect width="74" height="44" rx="8" fill="${res.a ? "rgba(16,185,129,0.16)" : "#18181c"}" stroke="${wA}" stroke-width="2"/>
          <text x="16" y="27" fill="#a1a1aa" font-family="JetBrains Mono, monospace" font-size="12" font-weight="600">A</text>
          <text x="50" y="28" text-anchor="middle" fill="${res.a ? "#10b981" : "#f4f4f5"}" font-family="JetBrains Mono, monospace" font-size="16" font-weight="700">${res.a}</text>
        </g>
        <g class="bit-switch" data-fa="B" transform="translate(22, 93)">
          <rect width="74" height="44" rx="8" fill="${res.b ? "rgba(16,185,129,0.16)" : "#18181c"}" stroke="${wB}" stroke-width="2"/>
          <text x="16" y="27" fill="#a1a1aa" font-family="JetBrains Mono, monospace" font-size="12" font-weight="600">B</text>
          <text x="50" y="28" text-anchor="middle" fill="${res.b ? "#10b981" : "#f4f4f5"}" font-family="JetBrains Mono, monospace" font-size="16" font-weight="700">${res.b}</text>
        </g>
        <g class="bit-switch" data-fa="Cin" transform="translate(22, 213)">
          <rect width="74" height="44" rx="8" fill="${res.cin ? "rgba(56,189,248,0.16)" : "#18181c"}" stroke="${wCin}" stroke-width="2"/>
          <text x="12" y="27" fill="#a1a1aa" font-family="JetBrains Mono, monospace" font-size="11" font-weight="600">Cin</text>
          <text x="54" y="28" text-anchor="middle" fill="${res.cin ? "#38bdf8" : "#f4f4f5"}" font-family="JetBrains Mono, monospace" font-size="16" font-weight="700">${res.cin}</text>
        </g>

        <!-- Stage 1 Gates -->
        <g transform="translate(180, 42)">
          <rect width="95" height="52" rx="9" fill="#18181c" stroke="${wX1}" stroke-width="1.8"/>
          <text x="47" y="24" text-anchor="middle" fill="#f4f4f5" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700">XOR 1</text>
          <text x="47" y="40" text-anchor="middle" fill="#a1a1aa" font-family="JetBrains Mono, monospace" font-size="10">out=${res.xor1}</text>
        </g>
        <g transform="translate(180, 182)">
          <rect width="95" height="52" rx="9" fill="#18181c" stroke="${wA1}" stroke-width="1.8"/>
          <text x="47" y="24" text-anchor="middle" fill="#f4f4f5" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700">AND 1</text>
          <text x="47" y="40" text-anchor="middle" fill="#a1a1aa" font-family="JetBrains Mono, monospace" font-size="10">out=${res.and1}</text>
        </g>

        <!-- Stage 2 Gates -->
        <g transform="translate(345, 54)">
          <rect width="90" height="52" rx="9" fill="#18181c" stroke="${wSum}" stroke-width="1.8"/>
          <text x="45" y="24" text-anchor="middle" fill="#f4f4f5" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700">XOR 2</text>
          <text x="45" y="40" text-anchor="middle" fill="#a1a1aa" font-family="JetBrains Mono, monospace" font-size="10">Sum=${res.sum}</text>
        </g>
        <g transform="translate(345, 118)">
          <rect width="90" height="52" rx="9" fill="#18181c" stroke="${wA2}" stroke-width="1.8"/>
          <text x="45" y="24" text-anchor="middle" fill="#f4f4f5" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700">AND 2</text>
          <text x="45" y="40" text-anchor="middle" fill="#a1a1aa" font-family="JetBrains Mono, monospace" font-size="10">out=${res.and2}</text>
        </g>

        <!-- Stage 3 OR Gate -->
        <g transform="translate(465, 170)">
          <rect width="75" height="52" rx="9" fill="#18181c" stroke="${wCout}" stroke-width="1.8"/>
          <text x="37" y="24" text-anchor="middle" fill="#f4f4f5" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700">OR</text>
          <text x="37" y="40" text-anchor="middle" fill="#a1a1aa" font-family="JetBrains Mono, monospace" font-size="10">C=${res.cout}</text>
        </g>

        <!-- Final Outputs -->
        <g transform="translate(560, 52)">
          <rect width="98" height="56" rx="10" fill="${res.sum ? "rgba(16,185,129,0.2)" : "#18181c"}" stroke="${wSum}" stroke-width="2"/>
          <text x="49" y="21" text-anchor="middle" fill="#a1a1aa" font-family="JetBrains Mono, monospace" font-size="10" font-weight="600">SUM</text>
          <text x="49" y="44" text-anchor="middle" fill="${res.sum ? "#10b981" : "#71717a"}" font-family="JetBrains Mono, monospace" font-size="20" font-weight="700">${res.sum}</text>
        </g>
        <g transform="translate(560, 168)">
          <rect width="98" height="56" rx="10" fill="${res.cout ? "rgba(245,158,11,0.2)" : "#18181c"}" stroke="${wCout}" stroke-width="2"/>
          <text x="49" y="21" text-anchor="middle" fill="#a1a1aa" font-family="JetBrains Mono, monospace" font-size="10" font-weight="600">COUT</text>
          <text x="49" y="44" text-anchor="middle" fill="${res.cout ? "#f59e0b" : "#71717a"}" font-family="JetBrains Mono, monospace" font-size="20" font-weight="700">${res.cout}</text>
        </g>
      </svg>
      <div class="gate-hint">Sinyallerin iki katmanlı toplayıcıdan geçişini görmek için <strong>A</strong>, <strong>B</strong> veya <strong>Cin</strong> anahtarlarına tıklayın.</div>
    </div>
  `;

  dom.aluWorkspace.querySelectorAll("[data-fa]").forEach((el) => {
    el.addEventListener("click", () => {
      if (el.dataset.fa === "A") state.faA = state.faA ? 0 : 1;
      if (el.dataset.fa === "B") state.faB = state.faB ? 0 : 1;
      if (el.dataset.fa === "Cin") state.faCin = state.faCin ? 0 : 1;
      renderFullAdder();
    });
  });

  const rows = (state.catalog.alu?.full_adder_table || [])
    .map(
      (r) => `
      <tr class="${r.a === res.a && r.b === res.b && r.cin === res.cin ? "active-row" : ""}">
        <td>${r.a}</td><td>${r.b}</td><td>${r.cin}</td><td>${r.sum}</td><td>${r.cout}</td>
      </tr>
    `
    )
    .join("");

  dom.codeContainer.innerHTML = `
    <div class="truth-table-wrap">
      <table class="truth-table">
        <thead><tr><th>A</th><th>B</th><th>Cin</th><th>SUM</th><th>Cout</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <div class="gate-code-box">
        <div class="gate-code-row"><span>Sum:</span><strong>A ⊕ B ⊕ Cin</strong></div>
        <div class="gate-code-row"><span>Cout:</span><strong>(A∧B) ∨ (Cin∧(A⊕B))</strong></div>
      </div>
    </div>
  `;

  dom.stepCounter.textContent = "FA";
  dom.narrationText.textContent = res.explanation;
  dom.narrationBar.className = "narration-bar";
  dom.statsInline.innerHTML = "";
  renderVariables(res.variables);
}

async function renderAlu4Bit() {
  const res = await window.pywebview.api.evaluate_alu_4bit(state.aluOp, state.aluA, state.aluB);
  const ops = ["ADD", "SUB", "AND", "OR", "XOR"];
  const presets = state.catalog.alu?.presets || [];

  dom.codePanelTitle.textContent = "BİT DÜZEYİ HESAP";
  dom.varsPanelTitle.textContent = "ALU & BAYRAKLAR";
  dom.singleLangBadge.textContent = `4-Bit ${res.op}`;

  const renderBitButtons = (regName, bits) =>
    bits
      .map((b, i) => {
        const bitPos = 3 - i;
        return `
          <button class="alu-bit-btn ${b ? "bit-on" : ""}" data-alureg="${regName}" data-bit="${bitPos}">
            <span class="alu-bit-label">${regName}${bitPos}</span>
            <span class="alu-bit-val">${b}</span>
          </button>
        `;
      })
      .join("");

  // Build Ripple-Carry Slice Diagram (MSB Bit 3 on left -> LSB Bit 0 on right)
  let slicesHtml = `
    <div class="alu-carry-link ${res.flags.C ? "carry-on" : ""}" title="Final Carry Out (C4)">
      <span>C4</span>
      <span class="alu-carry-badge">${res.carries[4]}</span>
      <span>←</span>
    </div>
  `;

  res.slices.forEach((sl, idx) => {
    slicesHtml += `
      <div class="alu-slice ${sl.out ? "out-on" : ""}">
        <div class="alu-slice-head">
          <span>BIT ${sl.bit}${sl.bit === 3 ? " (MSB)" : sl.bit === 0 ? " (LSB)" : ""}</span>
          <span>${res.is_arith ? "FA" : res.op}</span>
        </div>
        <div class="alu-slice-inputs">
          <span>A=${sl.a}</span>
          <span>${res.is_sub ? `~B=${sl.b_eff}` : `B=${sl.b_orig}`}</span>
          ${res.is_arith ? `<span>Cin=${sl.cin}</span>` : ""}
        </div>
        <div class="alu-slice-out">${sl.out}</div>
      </div>
    `;
    const carryIdx = sl.bit;
    const carryVal = res.carries[carryIdx];
    const carryLabel = carryIdx === 0 ? (res.is_sub ? "C0=1" : "C0") : `C${carryIdx}`;
    slicesHtml += `
      <div class="alu-carry-link ${carryVal && res.is_arith ? "carry-on" : ""}">
        <span>${carryLabel}</span>
        <span class="alu-carry-badge">${res.is_arith ? carryVal : "—"}</span>
        <span>${idx < 3 ? "←" : "in"}</span>
      </div>
    `;
  });

  const binResult = res.result_bits.join("");

  dom.aluWorkspace.innerHTML = `
    <div class="alu-toolbar">
      <div class="segmented" id="aluOpTabs">
        ${ops.map((o) => `<button class="seg-btn ${o === state.aluOp ? "active" : ""}" data-aluop="${o}">${o}</button>`).join("")}
      </div>
      <div class="alu-presets">
        ${presets
          .map(
            (p, idx) =>
              `<button class="alu-preset-btn" data-preset-idx="${idx}">${escapeHtml(p.label)}</button>`
          )
          .join("")}
      </div>
    </div>

    <div class="alu-inputs-grid">
      <div class="alu-input-card">
        <div class="alu-input-head">
          <span class="alu-input-title">GİRİŞ A (4-BIT)</span>
          <span class="alu-input-dec">${res.a}u / ${res.a_signed >= 0 ? "+" : ""}${res.a_signed}s (0x${res.a.toString(16).toUpperCase()})</span>
        </div>
        <div class="alu-bit-row">${renderBitButtons("A", res.a_bits)}</div>
      </div>
      <div class="alu-input-card">
        <div class="alu-input-head">
          <span class="alu-input-title">GİRİŞ B (4-BIT)${res.is_sub ? " · SUB → ~B + 1" : ""}</span>
          <span class="alu-input-dec">${res.b}u / ${res.b_signed >= 0 ? "+" : ""}${res.b_signed}s (0x${res.b.toString(16).toUpperCase()})</span>
        </div>
        <div class="alu-bit-row">${renderBitButtons("B", res.b_bits)}</div>
      </div>
    </div>

    <div class="alu-slices-card">
      <div class="cpu-card-header">
        <span class="cpu-card-title">4-BİT RİPPLE-CARRY ZİNCİRİ (MSB ← LSB)</span>
        <span class="cpu-card-title">${res.is_sub ? "A + (~B) + 1 (İKİYE TÜMLEYEN)" : `İŞLEM: A ${res.op} B`}</span>
      </div>
      <div class="alu-slices-row">${slicesHtml}</div>
    </div>

    <div class="alu-result-bar">
      <div class="alu-result-card">
        <span class="cpu-card-title">ALU ÇIKIŞI (RESULT)</span>
        <div class="alu-result-main">
          <span class="alu-result-bin">${binResult}</span>
          <span class="alu-result-nums">
            0x${res.result.toString(16).toUpperCase()} · <strong>${res.result}u</strong> · <strong>${res.result_signed >= 0 ? "+" : ""}${res.result_signed}s</strong>
          </span>
        </div>
      </div>
      <div class="alu-flags-card">
        <span class="cpu-card-title">İŞLEMCİ BAYRAKLARI (STATUS FLAGS)</span>
        <div class="alu-flags-grid">
          <div class="alu-flag ${res.flags.Z ? "flag-on" : ""}" title="Zero Flag: Sonuç 0000 ise 1">
            <span class="alu-flag-name">Z (Zero)</span>
            <span class="alu-flag-val">${res.flags.Z}</span>
          </div>
          <div class="alu-flag ${res.flags.N ? "flag-on" : ""}" title="Negative Flag: İşaret biti (MSB) 1 ise 1">
            <span class="alu-flag-name">N (Neg)</span>
            <span class="alu-flag-val">${res.flags.N}</span>
          </div>
          <div class="alu-flag ${res.flags.C ? "flag-on" : ""}" title="Carry Flag: Son basamaktan elde çıkarsa 1">
            <span class="alu-flag-name">C (Carry)</span>
            <span class="alu-flag-val">${res.flags.C}</span>
          </div>
          <div class="alu-flag ${res.flags.V ? "flag-warn" : ""}" title="Signed Overflow Flag: C3 ⊕ C4 == 1">
            <span class="alu-flag-name">V (Ovfl)</span>
            <span class="alu-flag-val">${res.flags.V}</span>
          </div>
        </div>
      </div>
    </div>
  `;

  dom.aluWorkspace.querySelectorAll("[data-aluop]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.aluOp = btn.dataset.aluop;
      renderAlu4Bit();
    });
  });

  dom.aluWorkspace.querySelectorAll("[data-alureg]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const bit = Number(btn.dataset.bit);
      if (btn.dataset.alureg === "A") state.aluA ^= 1 << bit;
      if (btn.dataset.alureg === "B") state.aluB ^= 1 << bit;
      renderAlu4Bit();
    });
  });

  dom.aluWorkspace.querySelectorAll("[data-preset-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = presets[Number(btn.dataset.presetIdx)];
      if (p) {
        state.aluOp = p.op;
        state.aluA = p.a;
        state.aluB = p.b;
        renderAlu4Bit();
      }
    });
  });

  // Inspector breakdown
  dom.codeContainer.innerHTML = `
    <div class="alu-breakdown-list">
      ${res.breakdown.map((line) => `<div class="alu-breakdown-item">${escapeHtml(line)}</div>`).join("")}
      <div class="alu-breakdown-item">Overflow Kuralı: V = C3 (${res.carries[3]}) ⊕ C4 (${res.carries[4]}) = ${res.flags.V}</div>
    </div>
  `;

  dom.stepCounter.textContent = `ALU · ${res.op}`;
  dom.narrationText.textContent = res.explanation;
  dom.narrationBar.className = `narration-bar ${res.flags.V ? "phase-error" : "phase-execute"}`;
  dom.statsInline.innerHTML = res.flags.V ? `<span class="stat-chip"><strong>OVERFLOW</strong></span>` : "";
  renderVariables(res.variables);
}

/* ---------------- MODULE 4: BROOKSHEAR MINI CPU ---------------- */

function hex2(n) {
  return (n & 0xff).toString(16).toUpperCase().padStart(2, "0");
}

function hex4(n) {
  return (n & 0xffff).toString(16).toUpperCase().padStart(4, "0");
}

async function loadCpuPreset(presetId) {
  stopPlayback();
  state.cpuPresetId = presetId;
  state.cpuEditorError = "";
  const res = await window.pywebview.api.run_cpu_program(presetId, null, null);
  if (!res.ok) {
    state.cpuEditorError = res.error || "Program yüklenemedi.";
    return;
  }
  state.cpuTrace = res.trace;
  state.cpuStepIdx = 0;
  state.prevVars = {};
  state.cpuCustomCode = res.trace.raw_instructions.join("\n");
  state.cpuCustomMem = Object.entries(res.trace.initial_memory || {})
    .map(([addr, val]) => `${addr}: ${val}`)
    .join("\n");
  if (state.cpuInspectorTab === "editor") {
    state.cpuInspectorTab = "program";
    syncCpuInspectorTabs();
  }
  renderSubNav();
  renderCpuHeader();
  renderCpuStep();
}

async function runCustomCpuProgram(codeText, memText) {
  stopPlayback();
  state.cpuCustomCode = codeText;
  state.cpuCustomMem = memText;
  state.cpuEditorError = "";

  const instructions = codeText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const initialMemory = {};
  const memLines = memText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (const line of memLines) {
    const parts = line.split(/[:=]/);
    if (parts.length !== 2) {
      state.cpuEditorError = `Geçersiz bellek satırı: "${line}". Örnek format: 20: 05`;
      renderCpuInspector();
      return;
    }
    initialMemory[parts[0].trim()] = parts[1].trim();
  }

  const res = await window.pywebview.api.run_cpu_program(null, instructions, initialMemory);
  if (!res.ok) {
    state.cpuEditorError = res.error || "Program çalıştırılamadı.";
    renderCpuInspector();
    return;
  }

  state.cpuPresetId = "__custom__";
  state.cpuTrace = res.trace;
  state.cpuStepIdx = 0;
  state.prevVars = {};
  state.cpuInspectorTab = "program";
  syncCpuInspectorTabs();
  renderSubNav();
  renderCpuHeader();
  renderCpuStep();
}

function syncCpuInspectorTabs() {
  dom.cpuInspectorTabs.querySelectorAll(".seg-btn").forEach((b) => {
    b.classList.toggle("active", b.dataset.cputab === state.cpuInspectorTab);
  });
}

function renderCpuHeader() {
  if (!state.cpuTrace) return;
  dom.stageTitle.textContent = state.cpuTrace.name;
  dom.stageSubtitle.textContent = state.cpuTrace.description;
  dom.stageBadges.innerHTML = `
    <span class="badge accent">Brookshear 8-bit ISA</span>
    <span class="badge">${state.cpuTrace.program_lines.length} Komut</span>
    <span class="badge">${state.cpuTrace.total_cycles} Döngü</span>
  `;
}

function renderCpuStep() {
  if (!state.cpuTrace) return;
  const steps = state.cpuTrace.steps;
  const step = steps[state.cpuStepIdx];

  // Pipeline pills
  const phase = step.phase;
  dom.cpuPipeline.querySelectorAll(".pipe-step").forEach((pill) => {
    pill.className = "pipe-step";
    const p = pill.dataset.phase;
    if (phase === "fetch" && p === "fetch") pill.classList.add("active-fetch");
    else if (phase === "decode" && p === "decode") pill.classList.add("active-decode");
    else if (phase === "execute" && p === "execute") pill.classList.add("active-execute");
    else if (phase === "jump" && p === "execute") pill.classList.add("active-jump");
    else if (phase === "halt" && p === "execute") pill.classList.add("active-halt");
  });

  // Control Unit chips (PC, IR, Decoded ASM)
  dom.cpuValPC.textContent = `0x${hex2(step.pc)}`;
  dom.cpuValIR.textContent = `0x${hex4(step.ir)}`;
  dom.cpuValAsm.textContent = step.decoded ? step.decoded.asm : phase === "fetch" ? "Çözümleniyor..." : "—";

  dom.cpuChipPC.className = "cu-chip";
  if (step.pc_changed) {
    dom.cpuChipPC.classList.add(phase === "jump" ? "highlight-violet" : "highlight-cyan");
  }
  dom.cpuChipIR.className = "cu-chip";
  if (step.ir_changed) {
    dom.cpuChipIR.classList.add("highlight-cyan");
  } else if (phase === "decode") {
    dom.cpuChipIR.classList.add("highlight-amber");
  }

  // Registers (R0 - RF)
  const readRegs = new Set(step.read_regs || []);
  const writeRegs = new Set(step.write_regs || []);
  dom.cpuRegGrid.innerHTML = step.registers
    .map((val, idx) => {
      const cls = ["cpu-reg-cell"];
      if (val !== 0) cls.push("nonzero");
      if (writeRegs.has(idx)) cls.push("reg-write");
      else if (readRegs.has(idx)) cls.push("reg-read");
      const rName = `R${idx.toString(16).toUpperCase()}`;
      return `
        <div class="${cls.join(" ")}" title="${rName}: 0x${hex2(val)} (${val} dec, ${val.toString(2).padStart(8, "0")} bin)">
          <div class="cpu-reg-head">
            <span class="cpu-reg-id">${rName}</span>
            <span class="cpu-reg-dec">${val}</span>
          </div>
          <span class="cpu-reg-hex">0x${hex2(val)}</span>
        </div>
      `;
    })
    .join("");

  // RAM Hex Grid
  const readMem = new Set(step.read_mem || []);
  const writeMem = new Set(step.write_mem || []);
  const totalBytes = state.cpuRamRange;
  const rows = totalBytes / 16;

  let ramHtml = '<div class="ram-col-head"></div>';
  for (let c = 0; c < 16; c++) {
    ramHtml += `<div class="ram-col-head">+${c.toString(16).toUpperCase()}</div>`;
  }

  for (let r = 0; r < rows; r++) {
    const rowBase = r * 16;
    ramHtml += `<div class="ram-row-head">${hex2(rowBase)}</div>`;
    for (let c = 0; c < 16; c++) {
      const addr = rowBase + c;
      const val = step.memory[addr];
      const cls = ["ram-cell"];
      if (val !== 0) cls.push("nonzero");
      if (addr === step.pc || addr === step.pc + 1) cls.push("ram-pc");

      if (writeMem.has(addr)) {
        cls.push("ram-write");
      } else if (readMem.has(addr)) {
        cls.push(phase === "fetch" ? "ram-fetch" : "ram-read");
      }

      ramHtml += `<div class="${cls.join(" ")}" title="RAM[0x${hex2(addr)}] = 0x${hex2(val)} (${val})">${hex2(val)}</div>`;
    }
  }
  dom.cpuRamGrid.innerHTML = ramHtml;

  // Narration & Transport
  dom.stepCounter.textContent = `Adım ${state.cpuStepIdx + 1} / ${steps.length}`;
  dom.narrationText.textContent = step.explanation;
  dom.narrationBar.className = `narration-bar phase-${phase}`;

  // Inspector
  renderCpuInspector();
  dom.statsInline.innerHTML = `<span class="stat-chip">Döngü: <strong>${step.cycle}</strong></span>`;
  renderVariables(step.variables || {});
  updateTransportDisabled();
}

function renderCpuInspector() {
  if (!state.cpuTrace) return;
  const step = state.cpuTrace.steps[state.cpuStepIdx];

  if (state.cpuInspectorTab === "program") {
    const activeAddrHex = step.active_addr !== null && step.active_addr !== undefined ? hex2(step.active_addr) : null;
    const phaseClass =
      step.phase === "execute"
        ? "active active-execute"
        : step.phase === "decode"
          ? "active active-decode"
          : step.phase === "jump"
            ? "active active-jump"
            : step.phase === "halt"
              ? "active active-halt"
              : "active";

    dom.codeContainer.innerHTML = state.cpuTrace.program_lines
      .map((line) => {
        const isActive = activeAddrHex === line.addr;
        return `
          <div class="cpu-prog-line ${isActive ? phaseClass : ""}">
            <span class="cpu-prog-addr">${line.addr}:</span>
            <span class="cpu-prog-hex">${line.hex}</span>
            <span class="cpu-prog-asm">${escapeHtml(line.asm)}</span>
          </div>
        `;
      })
      .join("");
  } else if (state.cpuInspectorTab === "editor") {
    dom.codeContainer.innerHTML = `
      <div class="cpu-editor-wrap">
        <label class="cpu-editor-label">
          <span>Makine Kodu (Her satıra 4 hex karakter)</span>
          <small>Örn: 2105 (LOADI R1, 5) · Noktalı virgül (;) ile yorum eklenebilir</small>
          <textarea id="cpuCodeInput" class="cpu-textarea" rows="7" spellcheck="false">${escapeHtml(state.cpuCustomCode)}</textarea>
        </label>
        <label class="cpu-editor-label">
          <span>Başlangıç RAM Değerleri (İsteğe bağlı)</span>
          <small>Format: ADRES: DEĞER (örn: 20: 05)</small>
          <textarea id="cpuMemInput" class="cpu-textarea" rows="3" spellcheck="false">${escapeHtml(state.cpuCustomMem)}</textarea>
        </label>
        ${state.cpuEditorError ? `<div class="cpu-editor-error">${escapeHtml(state.cpuEditorError)}</div>` : ""}
        <div class="cpu-editor-actions">
          <button class="primary-btn" id="btnRunCustomCpu">Belleğe Yükle &amp; Çalıştır</button>
        </div>
      </div>
    `;
    const runBtn = document.getElementById("btnRunCustomCpu");
    if (runBtn) {
      runBtn.addEventListener("click", () => {
        const codeEl = document.getElementById("cpuCodeInput");
        const memEl = document.getElementById("cpuMemInput");
        runCustomCpuProgram(codeEl ? codeEl.value : "", memEl ? memEl.value : "");
      });
    }
  } else if (state.cpuInspectorTab === "isa") {
    dom.codeContainer.innerHTML = `
      <div class="cpu-isa-list">
        ${state.catalog.cpuOpcodeRef
          .map(
            (op) => `
            <div class="cpu-isa-row">
              <span class="isa-op">${escapeHtml(op.opcode)}</span>
              <span class="isa-mnem">${escapeHtml(op.mnemonic)}</span>
              <span class="isa-desc">${escapeHtml(op.desc)}</span>
            </div>
          `
          )
          .join("")}
      </div>
    `;
  }
}

/* ---------------- MODULE 5: OPERATING SYSTEMS LAB ---------------- */

function getActiveOsMode() {
  return (state.catalog.osLab?.modes || []).find((m) => m.id === state.osMode);
}

async function loadOsSimulation() {
  stopPlayback();
  state.osStepIdx = 0;
  state.prevVars = {};

  if (state.osMode === "cpu_scheduling") {
    state.osTrace = await window.pywebview.api.run_cpu_scheduling(state.osSchedAlgo, state.osQuantum);
  } else {
    const refs = (state.osRefInput || "")
      .split(/[\s,;]+/)
      .filter(Boolean)
      .map(Number)
      .filter((n) => !Number.isNaN(n) && n >= 0 && n <= 99);
    state.osTrace = await window.pywebview.api.run_page_replacement(
      state.osPagePolicy,
      state.osFrameCount,
      refs.length >= 2 ? refs : null
    );
  }
  renderOsHeader();
  renderOsStep();
}

function renderOsHeader() {
  const mode = getActiveOsMode();
  if (!mode || !state.osTrace) return;
  dom.stageTitle.textContent = mode.name;
  dom.stageSubtitle.textContent = mode.description;

  if (state.osMode === "cpu_scheduling") {
    dom.singleLangBadge.textContent = state.osSchedAlgo.toUpperCase();
    dom.stageBadges.innerHTML = `
      <span class="badge accent">${state.osSchedAlgo.toUpperCase()}${state.osSchedAlgo === "rr" ? ` (q=${state.osQuantum})` : ""}</span>
      <span class="badge">Ort. Bekleme: ${state.osTrace.avg_wait}</span>
      <span class="badge">Ort. Dönüş: ${state.osTrace.avg_turnaround}</span>
    `;
  } else {
    dom.singleLangBadge.textContent = state.osPagePolicy.toUpperCase();
    dom.stageBadges.innerHTML = `
      <span class="badge accent">${state.osPagePolicy.toUpperCase()} · ${state.osFrameCount} Çerçeve</span>
      <span class="badge">Fault: ${state.osTrace.faults}</span>
      <span class="badge">Hit: %${state.osTrace.hit_rate}</span>
    `;
  }
}

function renderOsStep() {
  if (!state.osTrace) return;
  if (state.osMode === "cpu_scheduling") {
    renderOsSchedulingStep();
  } else {
    renderOsPagingStep();
  }
}

function renderOsSchedulingStep() {
  const steps = state.osTrace.steps;
  const step = steps[state.osStepIdx];
  const totalT = Math.max(1, state.osTrace.total_time);

  const ganttHtml =
    step.gantt.length === 0
      ? '<span class="ds-empty-msg">Başlat veya İleri tuşuna basarak zamanlayıcıyı çalıştırın...</span>'
      : step.gantt
          .map((g) => {
            const dur = g.end - g.start;
            const flexW = Math.max(1, dur);
            return `
              <div class="gantt-block" style="flex:${flexW}; background:${g.color};">
                <span>${escapeHtml(g.pid)}</span>
                <span class="gantt-time">${g.start}–${g.end}</span>
              </div>
            `;
          })
          .join("");

  const rowsHtml = step.processes
    .map(
      (p) => `
      <tr>
        <td><span class="os-pid-dot" style="background:${p.color}"></span><strong>${escapeHtml(p.pid)}</strong></td>
        <td>${p.arrival}</td>
        <td>${p.burst}</td>
        <td>${p.remaining}</td>
        <td>${p.finish !== null ? p.waiting : "—"}</td>
        <td>${p.finish !== null ? p.turnaround : "—"}</td>
        <td><span class="os-state-pill ${p.status}">${escapeHtml(p.status)}</span></td>
      </tr>
    `
    )
    .join("");

  dom.osWorkspace.innerHTML = `
    <div class="alu-toolbar">
      <div class="segmented">
        <button class="seg-btn ${state.osSchedAlgo === "fcfs" ? "active" : ""}" data-osalgo="fcfs">FCFS</button>
        <button class="seg-btn ${state.osSchedAlgo === "sjf" ? "active" : ""}" data-osalgo="sjf">SJF</button>
        <button class="seg-btn ${state.osSchedAlgo === "rr" ? "active" : ""}" data-osalgo="rr">Round Robin</button>
      </div>
      ${
        state.osSchedAlgo === "rr"
          ? `<div class="ds-input-group">
               <span class="ds-input-label">QUANTUM (q): <strong>${state.osQuantum}</strong></span>
               <input type="range" id="osQuantumSlider" min="1" max="4" value="${state.osQuantum}" />
             </div>`
          : `<span class="num-stat-sub">Toplam Süre: ${totalT} birim · t = ${step.time}</span>`
      }
    </div>

    <div class="cpu-card">
      <div class="cpu-card-header">
        <span class="cpu-card-title">GANTT ŞEMASI (CPU ZAMAN ÇİZELGESİ)</span>
        <span class="cpu-card-title">ZAMAN t = ${step.time}</span>
      </div>
      <div class="gantt-track">${ganttHtml}</div>
    </div>

    <div class="cpu-card">
      <span class="cpu-card-title">SÜREÇ TABLOSU (PROCESS CONTROL BLOCK)</span>
      <table class="os-table">
        <thead>
          <tr><th>PID</th><th>Varış</th><th>Süre</th><th>Kalan</th><th>Bekleme</th><th>Dönüş</th><th>Durum</th></tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
  `;

  dom.osWorkspace.querySelectorAll("[data-osalgo]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.osSchedAlgo = btn.dataset.osalgo;
      loadOsSimulation();
    });
  });
  document.getElementById("osQuantumSlider")?.addEventListener("change", (e) => {
    state.osQuantum = Number(e.target.value);
    loadOsSimulation();
  });

  // Inspector summary
  dom.codeContainer.innerHTML = `
    <div class="alu-breakdown-list">
      <div class="alu-breakdown-item"><strong>Dönüş Süresi (Turnaround)</strong> = Bitiş - Varış</div>
      <div class="alu-breakdown-item"><strong>Bekleme Süresi (Waiting)</strong> = Dönüş - Burst</div>
      <div class="alu-breakdown-item"><strong>FCFS:</strong> İlk gelen ilk çalışır (Konvoy etkisi riski).</div>
      <div class="alu-breakdown-item"><strong>SJF:</strong> En kısa iş önce (Minimum ortalama bekleme).</div>
      <div class="alu-breakdown-item"><strong>Round Robin:</strong> Her sürece eşit Quantum dilimi (Adil paylaşım).</div>
    </div>
  `;

  dom.stepCounter.textContent = `Adım ${state.osStepIdx + 1} / ${steps.length}`;
  dom.narrationText.textContent = step.explanation;
  dom.narrationBar.className = `narration-bar phase-${step.phase}`;
  dom.statsInline.innerHTML = `<span class="stat-chip">t = <strong>${step.time}</strong></span>`;
  renderVariables(step.variables || {});
  updateTransportDisabled();
}

function renderOsPagingStep() {
  const tr = state.osTrace;
  const steps = tr.steps;
  const step = steps[state.osStepIdx];

  const ribbonHtml = tr.ref_string
    .map((page, idx) => {
      const cls = ["ref-cell"];
      let tag = "";
      if (idx === step.ref_idx) cls.push("current");
      if (idx < step.history.length) {
        const res = step.history[idx];
        cls.push(res === "hit" ? "past-hit" : "past-fault");
        tag = res === "hit" ? "HIT" : "FLT";
      }
      return `
        <div class="${cls.join(" ")}">
          <span class="ref-num">${page}</span>
          <span class="ref-tag">${tag}</span>
        </div>
      `;
    })
    .join("");

  const framesHtml = step.frames
    .map((pg, idx) => {
      const isAct = step.active_frame === idx;
      const cls = ["ram-frame-card"];
      if (isAct && step.phase === "found") cls.push("frame-hit");
      if (isAct && step.phase === "error") cls.push("frame-fault");
      return `
        <div class="${cls.join(" ")}">
          <span class="cpu-card-title">RAM FRAME ${idx}</span>
          <span class="ram-frame-val">${pg === null ? "—" : pg}</span>
          <span class="num-stat-sub">${pg === null ? "Boş" : isAct ? (step.phase === "found" ? "HIT!" : "Yüklendi") : "Bellekte"}</span>
        </div>
      `;
    })
    .join("");

  dom.osWorkspace.innerHTML = `
    <div class="alu-toolbar">
      <div class="segmented">
        <button class="seg-btn ${state.osPagePolicy === "fifo" ? "active" : ""}" data-ospol="fifo">FIFO</button>
        <button class="seg-btn ${state.osPagePolicy === "lru" ? "active" : ""}" data-ospol="lru">LRU</button>
      </div>
      <div class="ds-input-group">
        <span class="ds-input-label">ÇERÇEVE: <strong>${state.osFrameCount}</strong></span>
        <input type="range" id="osFrameSlider" min="2" max="4" value="${state.osFrameCount}" />
      </div>
      <div class="custom-array-box">
        <input type="text" id="osRefInput" class="text-input" value="${escapeHtml(state.osRefInput)}" placeholder="7, 0, 1, 2, 0, 3..." />
        <button class="mini-btn" id="btnApplyOsRef">Uygula</button>
      </div>
    </div>

    <div class="cpu-card">
      <div class="cpu-card-header">
        <span class="cpu-card-title">SAYFA REFERANS DİZİSİ (REFERENCE STRING)</span>
        <span class="cpu-card-title">FAULT: ${step.faults} · HIT: ${step.hits} (%${step.hit_rate})</span>
      </div>
      <div class="ref-ribbon">${ribbonHtml}</div>
    </div>

    <div class="cpu-card">
      <span class="cpu-card-title">FİZİKSEL RAM ÇERÇEVELERİ (${tr.frame_count} FRAME)</span>
      <div class="ram-frames-grid">${framesHtml}</div>
    </div>
  `;

  dom.osWorkspace.querySelectorAll("[data-ospol]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.osPagePolicy = btn.dataset.ospol;
      loadOsSimulation();
    });
  });
  document.getElementById("osFrameSlider")?.addEventListener("change", (e) => {
    state.osFrameCount = Number(e.target.value);
    loadOsSimulation();
  });
  const applyRef = () => {
    const inp = document.getElementById("osRefInput");
    if (inp) {
      state.osRefInput = inp.value.trim();
      loadOsSimulation();
    }
  };
  document.getElementById("btnApplyOsRef")?.addEventListener("click", applyRef);
  document.getElementById("osRefInput")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") applyRef();
  });

  dom.codeContainer.innerHTML = `
    <div class="alu-breakdown-list">
      <div class="alu-breakdown-item"><strong>Page Hit:</strong> İstenen sayfa RAM'de mevcut (hızlı erişim).</div>
      <div class="alu-breakdown-item"><strong>Page Fault:</strong> Sayfa RAM'de yok; diskten yüklenir, doluysa bir çerçeve çıkarılır.</div>
      <div class="alu-breakdown-item"><strong>FIFO:</strong> Belleğe ilk giren sayfa ilk çıkar (Belady Anomalisi görülebilir).</div>
      <div class="alu-breakdown-item"><strong>LRU:</strong> En uzun süredir kullanılmayan sayfa çıkarılır (Zamansal yerellik).</div>
    </div>
  `;

  dom.stepCounter.textContent = `Adım ${state.osStepIdx + 1} / ${steps.length}`;
  dom.narrationText.textContent = step.explanation;
  dom.narrationBar.className = `narration-bar phase-${step.phase}`;
  dom.statsInline.innerHTML = `<span class="stat-chip">Hit: <strong>%${step.hit_rate}</strong></span>`;
  renderVariables(step.variables || {});
  updateTransportDisabled();
}

/* ---------------- MODULE 6: AUTOMATA (DFA / NFA) ---------------- */

async function loadAutomaton(machineId, inputStr = null) {
  stopPlayback();
  state.autoId = machineId;
  const res = await window.pywebview.api.run_automaton(machineId, inputStr);
  if (!res.ok) {
    dom.narrationText.textContent = res.error || "Geçersiz girdi.";
    dom.narrationBar.className = "narration-bar phase-error";
    return;
  }
  state.autoTrace = res.trace;
  state.autoInput = res.trace.input_str;
  state.autoStepIdx = 0;
  state.prevVars = {};
  renderSubNav();
  renderAutomatonHeader();
  renderAutomatonStep();
}

function renderAutomatonHeader() {
  if (!state.autoTrace) return;
  const m = state.autoTrace.machine;
  dom.stageTitle.textContent = m.name;
  dom.stageSubtitle.textContent = m.description;
  dom.singleLangBadge.textContent = m.kind;
  dom.stageBadges.innerHTML = `
    <span class="badge accent">${escapeHtml(m.kind)}</span>
    <span class="badge">Kabul: {${m.accept.join(", ")}}</span>
    <span class="badge">Girdi: "${escapeHtml(state.autoTrace.input_str || "ε")}"</span>
  `;
}

function renderAutomatonStep() {
  if (!state.autoTrace) return;
  const tr = state.autoTrace;
  const m = tr.machine;
  const steps = tr.steps;
  const step = steps[state.autoStepIdx];

  const activeSet = new Set(step.active_states || []);
  const acceptSet = new Set(m.accept || []);
  const firedSet = new Set(step.fired_edges || []);
  const stateMap = new Map(m.states.map((s) => [s.id, s]));

  // Tape HTML
  const chars = tr.input_str.split("");
  const tapeHtml =
    chars.length === 0
      ? '<span class="tape-cell head">ε</span>'
      : chars
          .map((ch, idx) => {
            const cls = ["tape-cell"];
            if (idx === step.pos && step.accepted === null) cls.push("head");
            else if (idx <= step.pos) cls.push("read");
            return `<span class="${cls.join(" ")}">${escapeHtml(ch)}</span>`;
          })
          .join("");

  const verdictHtml =
    step.accepted === null
      ? '<span class="auto-verdict">ÇALIŞIYOR...</span>'
      : step.accepted
        ? '<span class="auto-verdict accept">✓ KABUL (ACCEPT)</span>'
        : '<span class="auto-verdict reject">✕ RED (REJECT)</span>';

  // SVG Diagram
  const R = 26;
  let edgesSvg = "";
  m.edges.forEach((e) => {
    const a = stateMap.get(e.from);
    const b = stateMap.get(e.to);
    if (!a || !b) return;
    const isFired = firedSet.has(`${e.from}->${e.to}`);
    const stroke = isFired ? "#f59e0b" : "#52525b";
    const width = isFired ? 3 : 1.8;
    const marker = isFired ? "url(#autoArrowHot)" : "url(#autoArrow)";

    if (e.type === "loop") {
      const pathD = `M ${a.x - 12} ${a.y - R} C ${a.x - 32} ${a.y - 76}, ${a.x + 32} ${a.y - 76}, ${a.x + 12} ${a.y - R}`;
      edgesSvg += `<path d="${pathD}" fill="none" stroke="${stroke}" stroke-width="${width}" marker-end="${marker}"/>`;
      edgesSvg += `<text x="${a.x}" y="${a.y - 68}" text-anchor="middle" fill="${isFired ? "#f59e0b" : "#a1a1aa"}" font-family="JetBrains Mono, monospace" font-size="11.5" font-weight="700">${escapeHtml(e.label)}</text>`;
    } else if (e.type === "line") {
      const dx = b.x - a.x;
      const dir = dx >= 0 ? 1 : -1;
      const x1 = a.x + dir * R;
      const x2 = b.x - dir * (R + 4);
      edgesSvg += `<line x1="${x1}" y1="${a.y}" x2="${x2}" y2="${b.y}" stroke="${stroke}" stroke-width="${width}" marker-end="${marker}"/>`;
      edgesSvg += `<text x="${(x1 + x2) / 2}" y="${a.y - 10}" text-anchor="middle" fill="${isFired ? "#f59e0b" : "#e4e4e7"}" font-family="JetBrains Mono, monospace" font-size="11.5" font-weight="700">${escapeHtml(e.label)}</text>`;
    } else if (e.type === "curve_up") {
      const x1 = a.x + 18;
      const y1 = a.y - 18;
      const x2 = b.x - 20;
      const y2 = b.y - 20;
      const cx = (a.x + b.x) / 2;
      const cy = a.y - 58;
      edgesSvg += `<path d="M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}" fill="none" stroke="${stroke}" stroke-width="${width}" marker-end="${marker}"/>`;
      edgesSvg += `<text x="${cx}" y="${cy + 14}" text-anchor="middle" fill="${isFired ? "#f59e0b" : "#e4e4e7"}" font-family="JetBrains Mono, monospace" font-size="11.5" font-weight="700">${escapeHtml(e.label)}</text>`;
    } else if (e.type === "curve_down") {
      const x1 = a.x - 18;
      const y1 = a.y + 18;
      const x2 = b.x + 20;
      const y2 = b.y + 20;
      const cx = (a.x + b.x) / 2;
      const cy = a.y + 58;
      edgesSvg += `<path d="M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}" fill="none" stroke="${stroke}" stroke-width="${width}" marker-end="${marker}"/>`;
      edgesSvg += `<text x="${cx}" y="${cy - 4}" text-anchor="middle" fill="${isFired ? "#f59e0b" : "#e4e4e7"}" font-family="JetBrains Mono, monospace" font-size="11.5" font-weight="700">${escapeHtml(e.label)}</text>`;
    } else if (e.type === "arc_bottom") {
      const x1 = a.x - 8;
      const y1 = a.y + R;
      const x2 = b.x + 10;
      const y2 = b.y + R + 3;
      const cx = (a.x + b.x) / 2;
      const cy = a.y + 112;
      edgesSvg += `<path d="M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}" fill="none" stroke="${stroke}" stroke-width="${width}" marker-end="${marker}"/>`;
      edgesSvg += `<text x="${cx}" y="${cy - 10}" text-anchor="middle" fill="${isFired ? "#f59e0b" : "#e4e4e7"}" font-family="JetBrains Mono, monospace" font-size="11.5" font-weight="700">${escapeHtml(e.label)}</text>`;
    }
  });

  // Start arrow
  const startSt = stateMap.get(m.start);
  let startArrowSvg = "";
  if (startSt) {
    startArrowSvg = `<line x1="${startSt.x - 62}" y1="${startSt.y}" x2="${startSt.x - R - 4}" y2="${startSt.y}" stroke="#38bdf8" stroke-width="2.2" marker-end="url(#autoArrowStart)"/>`;
  }

  let statesSvg = "";
  m.states.forEach((s) => {
    const isAct = activeSet.has(s.id);
    const isAcc = acceptSet.has(s.id);
    let fill = "#18181c";
    let stroke = "#52525b";
    let textColor = "#f4f4f5";

    if (isAct) {
      if (step.accepted === true && isAcc) {
        fill = "rgba(16, 185, 129, 0.24)";
        stroke = "#10b981";
      } else if (step.accepted === false) {
        fill = "rgba(244, 63, 94, 0.22)";
        stroke = "#f43f5e";
      } else {
        fill = "rgba(56, 189, 248, 0.22)";
        stroke = "#38bdf8";
      }
      textColor = "#ffffff";
    } else if (isAcc) {
      stroke = "#10b981";
    }

    statesSvg += `
      <g>
        <circle cx="${s.x}" cy="${s.y}" r="${R}" fill="${fill}" stroke="${stroke}" stroke-width="${isAct ? 2.8 : 2}"/>
        ${isAcc ? `<circle cx="${s.x}" cy="${s.y}" r="${R - 5}" fill="none" stroke="${stroke}" stroke-width="1.5"/>` : ""}
        <text x="${s.x}" y="${s.y + 5}" text-anchor="middle" fill="${textColor}" font-family="JetBrains Mono, monospace" font-size="13.5" font-weight="700">${escapeHtml(s.id)}</text>
        <text x="${s.x}" y="${s.y + R + 16}" text-anchor="middle" fill="#71717a" font-family="Inter, sans-serif" font-size="10">${escapeHtml(s.note)}</text>
      </g>
    `;
  });

  dom.autoWorkspace.innerHTML = `
    <div class="alu-toolbar">
      <div class="ds-input-group">
        <span class="ds-input-label">GİRDİ (0/1)</span>
        <input type="text" id="autoStrInput" class="text-input" style="width:140px" value="${escapeHtml(state.autoInput)}" placeholder="örn: 1001" />
        <button class="mini-btn" id="btnRunAuto">Çalıştır</button>
      </div>
      <div class="alu-presets">
        ${m.examples
          .map((ex) => `<button class="alu-preset-btn" data-auto-ex="${escapeHtml(ex)}">"${escapeHtml(ex)}"</button>`)
          .join("")}
      </div>
    </div>

    <div class="auto-tape-card">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
        <span class="cpu-card-title">GİRDİ BANDI</span>
        <div class="auto-tape">${tapeHtml}</div>
      </div>
      ${verdictHtml}
    </div>

    <div class="auto-svg-card">
      <span class="cpu-card-title">DURUM DİYAGRAMI (ÇİFT DAİRE = KABUL DURUMU)</span>
      <svg class="auto-svg" viewBox="0 0 640 285">
        <defs>
          <marker id="autoArrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M 0 1 L 7 4 L 0 7 Z" fill="#52525b"/>
          </marker>
          <marker id="autoArrowHot" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M 0 1 L 7 4 L 0 7 Z" fill="#f59e0b"/>
          </marker>
          <marker id="autoArrowStart" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M 0 1 L 7 4 L 0 7 Z" fill="#38bdf8"/>
          </marker>
        </defs>
        ${startArrowSvg}
        ${edgesSvg}
        ${statesSvg}
      </svg>
    </div>
  `;

  const triggerRun = () => {
    const inp = document.getElementById("autoStrInput");
    if (inp) loadAutomaton(state.autoId, inp.value.trim());
  };
  document.getElementById("btnRunAuto")?.addEventListener("click", triggerRun);
  document.getElementById("autoStrInput")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") triggerRun();
  });
  dom.autoWorkspace.querySelectorAll("[data-auto-ex]").forEach((btn) => {
    btn.addEventListener("click", () => loadAutomaton(state.autoId, btn.dataset.autoEx));
  });

  // Transition table in right inspector
  const rowsHtml = m.states
    .map((s) => {
      const trs = m.transitions[s.id] || {};
      const t0 = (trs["0"] || []).join(", ") || "∅";
      const t1 = (trs["1"] || []).join(", ") || "∅";
      const isAct = activeSet.has(s.id);
      const prefix = `${s.id === m.start ? "→" : ""}${acceptSet.has(s.id) ? "*" : ""}`;
      return `
        <tr class="${isAct ? "active-row" : ""}">
          <td>${prefix}${escapeHtml(s.id)}</td>
          <td>${escapeHtml(t0)}</td>
          <td>${escapeHtml(t1)}</td>
        </tr>
      `;
    })
    .join("");

  dom.codeContainer.innerHTML = `
    <div class="truth-table-wrap">
      <table class="truth-table">
        <thead><tr><th>Durum</th><th>δ(q, 0)</th><th>δ(q, 1)</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      <div class="gate-code-box">
        <div class="gate-code-row"><span>→</span><strong>Başlangıç Durumu</strong></div>
        <div class="gate-code-row"><span>*</span><strong>Kabul Durumu (Accept)</strong></div>
      </div>
    </div>
  `;

  dom.stepCounter.textContent = `Adım ${state.autoStepIdx + 1} / ${steps.length}`;
  dom.narrationText.textContent = step.explanation;
  dom.narrationBar.className = `narration-bar phase-${step.phase}`;
  dom.statsInline.innerHTML = `<span class="stat-chip">${escapeHtml(m.kind)}</span>`;
  renderVariables(step.variables || {});
  updateTransportDisabled();
}

/* ---------------- SHARED INSPECTOR HELPERS ---------------- */

function renderVariables(varsObj) {
  const entries = Object.entries(varsObj);
  dom.varsGrid.innerHTML = entries
    .map(([key, val]) => {
      const strVal = String(val);
      const changed = state.prevVars[key] !== undefined && state.prevVars[key] !== strVal;
      return `
        <div class="var-card ${changed ? "changed" : ""}">
          <span class="var-key">${escapeHtml(key)}</span>
          <span class="var-val">${escapeHtml(strVal)}</span>
        </div>
      `;
    })
    .join("");
  state.prevVars = Object.fromEntries(entries.map(([k, v]) => [k, String(v)]));
}

function updateTransportDisabled() {
  const idx = getCurrentStepIdx();
  const total = getCurrentTotalSteps();
  dom.btnPrev.disabled = idx <= 0;
  dom.btnNext.disabled = idx >= total - 1;
}

/* ---------------- EVENT BINDINGS ---------------- */

function bindEvents() {
  dom.moduleNav.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => switchModule(btn.dataset.module));
  });

  dom.langTabs.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.algoLang = btn.dataset.lang;
      dom.langTabs.querySelectorAll(".seg-btn").forEach((b) => {
        b.classList.toggle("active", b === btn);
      });
      if (state.module === "algorithms" && state.algoTrace) renderAlgorithmCode();
      if (state.module === "recursion" && state.recTrace) renderRecursionCode();
      if (state.module === "ds" && state.dsState) renderDsCode();
      if (state.module === "graphs" && state.graphTrace) renderGraphCode();
    });
  });

  if (dom.btnDsReset) {
    dom.btnDsReset.addEventListener("click", () => runDsOperation("reset"));
  }
  if (dom.dsValInput) {
    dom.dsValInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && state.module === "ds") {
        const meta = getActiveDsMeta();
        if (meta && meta.operations.length > 0) {
          runDsOperation(meta.operations[0].id);
        }
      }
    });
  }

  dom.recParamSlider.addEventListener("input", (e) => {
    state.recN = Number(e.target.value);
    dom.recParamValue.textContent = String(state.recN);
  });
  dom.recParamSlider.addEventListener("change", () => {
    if (state.module === "recursion") {
      loadRecursion(state.recId, state.recN);
    }
  });

  dom.cpuInspectorTabs.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.cpuInspectorTab = btn.dataset.cputab;
      syncCpuInspectorTabs();
      renderCpuInspector();
    });
  });

  dom.cpuRamRange.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.cpuRamRange = Number(btn.dataset.range);
      dom.cpuRamRange.querySelectorAll(".seg-btn").forEach((b) => {
        b.classList.toggle("active", b === btn);
      });
      renderCpuStep();
    });
  });

  if (dom.btnLaunchCpu) {
    dom.btnLaunchCpu.addEventListener("click", () => switchModule("cpu"));
    dom.btnLaunchCpu.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        switchModule("cpu");
      }
    });
  }

  dom.btnPlay.addEventListener("click", togglePlayback);
  dom.btnPrev.addEventListener("click", () => {
    stopPlayback();
    setCurrentStepIdx(getCurrentStepIdx() - 1);
  });
  dom.btnNext.addEventListener("click", () => {
    stopPlayback();
    setCurrentStepIdx(getCurrentStepIdx() + 1);
  });
  dom.btnReset.addEventListener("click", () => {
    stopPlayback();
    setCurrentStepIdx(0);
  });
  dom.btnRandomize.addEventListener("click", () => {
    if (state.module === "algorithms") {
      loadAlgorithm(state.algoId);
    }
  });

  dom.sizeSlider.addEventListener("input", (e) => {
    state.algoSize = Number(e.target.value);
    dom.sizeValue.textContent = String(state.algoSize);
  });
  dom.sizeSlider.addEventListener("change", () => {
    if (state.module === "algorithms") {
      loadAlgorithm(state.algoId);
    }
  });

  dom.speedSlider.addEventListener("input", (e) => {
    state.speedIdx = Number(e.target.value) - 1;
    dom.speedValue.textContent = SPEED_MAP[state.speedIdx].label;
  });

  dom.btnApplyTarget.addEventListener("click", () => {
    const val = Number(dom.targetInput.value);
    if (!Number.isNaN(val) && state.algoTrace) {
      loadAlgorithm("binary_search", state.algoTrace.initial_array, val);
    }
  });

  function applyCustomArray() {
    const raw = (dom.customArrayInput.value || "").trim();
    const nums = raw
      .split(/[\s,;]+/)
      .filter(Boolean)
      .map(Number)
      .filter((n) => !Number.isNaN(n) && Number.isFinite(n) && n >= 1 && n <= 999);

    if (nums.length < 2 || nums.length > 20) {
      dom.customArrayInput.classList.add("input-error");
      dom.narrationText.textContent = "Özel dizi için 1–999 arasında en az 2, en fazla 20 sayı girin (örn: 42, 7, 19, 3, 28).";
      return;
    }
    dom.customArrayInput.classList.remove("input-error");
    state.algoSize = Math.max(5, Math.min(16, nums.length));
    dom.sizeSlider.value = String(state.algoSize);
    dom.sizeValue.textContent = String(nums.length);
    loadAlgorithm(state.algoId, nums);
  }

  if (dom.btnApplyArray) {
    dom.btnApplyArray.addEventListener("click", applyCustomArray);
  }
  if (dom.customArrayInput) {
    dom.customArrayInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        applyCustomArray();
      }
    });
  }

  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
    if (state.module === "architecture" || state.module === "ds" || state.module === "alu" || state.module === "numsys") return;
    if (e.code === "Space") {
      e.preventDefault();
      togglePlayback();
    } else if (e.code === "ArrowRight") {
      e.preventDefault();
      stopPlayback();
      setCurrentStepIdx(getCurrentStepIdx() + 1);
    } else if (e.code === "ArrowLeft") {
      e.preventDefault();
      stopPlayback();
      setCurrentStepIdx(getCurrentStepIdx() - 1);
    } else if (e.key === "r" || e.key === "R") {
      stopPlayback();
      setCurrentStepIdx(0);
    }
  });

  window.addEventListener("resize", () => {
    if (state.module === "memory") {
      const sc = getActiveMemoryScenario();
      if (sc) drawMemoryArrows(sc.steps[state.memStepIdx].pointers || []);
    }
  });
}

/* ---------------- BOOTSTRAP ---------------- */

async function bootstrap() {
  bindEvents();
  const data = await window.pywebview.api.get_bootstrap_data();
  state.catalog.algorithms = data.algorithms;
  state.catalog.memoryScenarios = data.memory_scenarios;
  state.catalog.recursionAlgos = data.recursion;
  state.catalog.dataStructures = data.data_structures;
  state.catalog.graphs = data.graphs;
  state.catalog.numberSystems = data.number_systems;
  state.catalog.logicGates = data.logic_gates;
  state.catalog.alu = data.alu;
  state.catalog.cpuPresets = data.mini_cpu.presets;
  state.catalog.cpuOpcodeRef = data.mini_cpu.opcode_ref;
  state.catalog.osLab = data.os_lab;
  state.catalog.automata = data.automata;
  switchModule("algorithms");
}

if (window.pywebview && window.pywebview.api) {
  bootstrap();
} else {
  window.addEventListener("pywebviewready", bootstrap);
}
