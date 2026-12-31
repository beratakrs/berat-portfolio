/* Web bridge: shims window.pywebview.api client-side using Pyodide (WebAssembly Python).
   Works on any static/Next.js host (Netlify, Cloudflare, GitHub Pages, local dev) with zero backend. */
(function () {
  if (window.pywebview && window.pywebview.api) return;

  const PYODIDE_CDN = "https://cdn.jsdelivr.net/pyodide/v0.27.5/full/";

  const DISPATCHER_PY = `
import json
import sys

if "/" not in sys.path:
    sys.path.insert(0, "/")

from _cs_lab_engine import (
    ds_operate,
    evaluate_alu_4bit,
    evaluate_full_adder,
    evaluate_gate,
    evaluate_half_adder,
    get_algorithm_catalog,
    get_alu_catalog,
    get_automata_catalog,
    get_cpu_catalog,
    get_ds_catalog,
    get_graph_catalog,
    get_logic_gates_catalog,
    get_memory_scenarios,
    get_number_systems_catalog,
    get_os_catalog,
    get_recursion_catalog,
    inspect_byte_twos,
    inspect_ieee754_float,
    run_algorithm,
    run_automaton,
    run_cpu_program,
    run_cpu_scheduling,
    run_graph_algorithm,
    run_page_replacement,
    run_recursion,
)

def _get_bootstrap_data():
    return {
        "algorithms": get_algorithm_catalog(),
        "memory_scenarios": get_memory_scenarios(),
        "logic_gates": get_logic_gates_catalog(),
        "mini_cpu": get_cpu_catalog(),
        "recursion": get_recursion_catalog(),
        "data_structures": get_ds_catalog(),
        "alu": get_alu_catalog(),
        "number_systems": get_number_systems_catalog(),
        "graphs": get_graph_catalog(),
        "os_lab": get_os_catalog(),
        "automata": get_automata_catalog(),
    }

def _evaluate_gate(gate_id, a, b=0):
    return {"out": evaluate_gate(gate_id=gate_id, a=a, b=b)}

def _run_cpu_program(preset_id=None, instructions=None, initial_memory=None):
    try:
        return {
            "ok": True,
            "trace": run_cpu_program(
                preset_id=preset_id,
                instructions=instructions,
                initial_memory=initial_memory,
            ),
        }
    except ValueError as exc:
        return {"ok": False, "error": str(exc)}

def _run_algorithm(algo_id, size=10, array=None, target=None):
    return run_algorithm(algo_id=algo_id, array=array, size=size, target=target)

_METHODS = {
    "get_bootstrap_data": _get_bootstrap_data,
    "run_algorithm": _run_algorithm,
    "evaluate_gate": _evaluate_gate,
    "run_cpu_program": _run_cpu_program,
    "run_recursion": run_recursion,
    "ds_operate": ds_operate,
    "evaluate_half_adder": evaluate_half_adder,
    "evaluate_full_adder": evaluate_full_adder,
    "evaluate_alu_4bit": evaluate_alu_4bit,
    "inspect_byte_twos": inspect_byte_twos,
    "inspect_ieee754_float": inspect_ieee754_float,
    "run_graph_algorithm": run_graph_algorithm,
    "run_cpu_scheduling": run_cpu_scheduling,
    "run_page_replacement": run_page_replacement,
    "run_automaton": run_automaton,
}

def _cs_lab_dispatch_json(payload_json):
    payload = json.loads(payload_json)
    method = payload.get("method")
    args = payload.get("args") or []
    fn = _METHODS.get(method)
    if fn is None:
        raise KeyError(f"Unknown method: {method}")
    result = fn(*args)
    return json.dumps(result, ensure_ascii=False)
`;

  let pyodideReadyPromise = null;
  let badgeEl = null;

  function showLoadingBadge(text) {
    if (!document.body) return;
    if (!badgeEl) {
      badgeEl = document.createElement("div");
      badgeEl.style.cssText =
        "position:fixed;bottom:16px;right:16px;z-index:9999;padding:8px 14px;" +
        "border-radius:8px;background:#18181b;border:1px solid #3f3f46;color:#e4e4e7;" +
        "font:500 12px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,0.45);";
      document.body.appendChild(badgeEl);
    }
    badgeEl.textContent = text;
    badgeEl.style.display = "block";
  }

  function hideLoadingBadge() {
    if (badgeEl) badgeEl.style.display = "none";
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      if (typeof window.loadPyodide === "function") {
        resolve();
        return;
      }
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.onload = resolve;
      script.onerror = function () {
        reject(new Error("Pyodide script could not be loaded: " + src));
      };
      document.head.appendChild(script);
    });
  }

  async function initPyodide() {
    showLoadingBadge("Python motoru başlatılıyor...");
    try {
      const [bundleRes] = await Promise.all([
        fetch("engine-bundle.json"),
        loadScript(PYODIDE_CDN + "pyodide.js"),
      ]);
      if (!bundleRes.ok) {
        throw new Error("engine-bundle.json yüklenemedi (" + bundleRes.status + ")");
      }
      const files = await bundleRes.json();
      const pyodide = await window.loadPyodide({ indexURL: PYODIDE_CDN });

      pyodide.FS.mkdirTree("/_cs_lab_engine");
      Object.keys(files).forEach(function (filename) {
        pyodide.FS.writeFile("/_cs_lab_engine/" + filename, files[filename], {
          encoding: "utf8",
        });
      });

      pyodide.runPython(DISPATCHER_PY);
      hideLoadingBadge();
      return pyodide;
    } catch (err) {
      showLoadingBadge("Python motoru başlatılamadı: " + err.message);
      throw err;
    }
  }

  function getPyodide() {
    if (!pyodideReadyPromise) {
      pyodideReadyPromise = initPyodide().catch(function (err) {
        pyodideReadyPromise = null;
        throw err;
      });
    }
    return pyodideReadyPromise;
  }

  async function callApi(method, args) {
    const pyodide = await getPyodide();
    const dispatchFn = pyodide.globals.get("_cs_lab_dispatch_json");
    const responseJson = dispatchFn(JSON.stringify({ method: method, args: args }));
    return JSON.parse(responseJson);
  }

  const apiProxy = new Proxy(
    {},
    {
      get: function (_target, prop) {
        if (typeof prop !== "string") return undefined;
        return function () {
          const args = Array.prototype.slice.call(arguments);
          return callApi(prop, args);
        };
      },
    }
  );

  window.pywebview = { api: apiProxy };
})();
