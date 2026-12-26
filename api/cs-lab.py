"""Vercel Python Serverless Function exposing the cs-lab simulation engine."""

from __future__ import annotations

import json
import sys
from http.server import BaseHTTPRequestHandler
from pathlib import Path
from typing import Any

# Ensure api/ directory is on sys.path so _cs_lab_engine can be imported
API_DIR = Path(__file__).resolve().parent
if str(API_DIR) not in sys.path:
    sys.path.insert(0, str(API_DIR))

from _cs_lab_engine import (  # noqa: E402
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


def _get_bootstrap_data() -> dict[str, Any]:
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


def _evaluate_gate(gate_id: str, a: int, b: int = 0) -> dict[str, int]:
    return {"out": evaluate_gate(gate_id=gate_id, a=a, b=b)}


def _run_cpu_program(
    preset_id: str | None = None,
    instructions: list[str] | None = None,
    initial_memory: dict[str, str] | None = None,
) -> dict[str, Any]:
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


def _run_algorithm(
    algo_id: str,
    size: int = 10,
    array: list[int] | None = None,
    target: int | None = None,
) -> dict[str, Any]:
    return run_algorithm(algo_id=algo_id, array=array, size=size, target=target)


METHODS = {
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


def dispatch(method: str, args: list[Any] | None = None) -> Any:
    fn = METHODS.get(method)
    if fn is None:
        raise KeyError(f"Unknown method: {method}")
    call_args = args if isinstance(args, list) else []
    return fn(*call_args)


class handler(BaseHTTPRequestHandler):
    def _send_json(self, status: int, payload: Any) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        self._send_json(200, {"ok": True, "service": "cs-lab"})

    def do_POST(self) -> None:
        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length) if length > 0 else b"{}"
            data = json.loads(raw.decode("utf-8"))
            method = data.get("method")
            args = data.get("args", [])
            if not isinstance(method, str):
                self._send_json(400, {"error": "Missing method name"})
                return
            result = dispatch(method, args)
            self._send_json(200, result)
        except KeyError as exc:
            self._send_json(404, {"error": str(exc)})
        except Exception as exc:  # noqa: BLE001
            self._send_json(500, {"error": str(exc)})
