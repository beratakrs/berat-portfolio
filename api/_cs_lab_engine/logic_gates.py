"""Digital logic gate simulator and truth table generator (Phase 1 Architecture)."""

from __future__ import annotations

from typing import Any


LOGIC_GATES: dict[str, dict[str, Any]] = {
    "AND": {
        "id": "AND",
        "name": "AND Kapısı",
        "symbol": "A ∧ B",
        "c_expr": "a & b",
        "py_expr": "a & b",
        "inputs": 2,
        "description": "Yalnızca her iki giriş de 1 (HIGH) olduğunda çıkış 1 olur.",
    },
    "OR": {
        "id": "OR",
        "name": "OR Kapısı",
        "symbol": "A ∨ B",
        "c_expr": "a | b",
        "py_expr": "a | b",
        "inputs": 2,
        "description": "Girişlerden en az biri 1 (HIGH) olduğunda çıkış 1 olur.",
    },
    "XOR": {
        "id": "XOR",
        "name": "XOR (Özel Veya) Kapısı",
        "symbol": "A ⊕ B",
        "c_expr": "a ^ b",
        "py_expr": "a ^ b",
        "inputs": 2,
        "description": "Girişler birbirinden farklı olduğunda çıkış 1 olur. İkili toplama (Half Adder) temelidir.",
    },
    "NAND": {
        "id": "NAND",
        "name": "NAND Kapısı",
        "symbol": "¬(A ∧ B)",
        "c_expr": "!(a & b)",
        "py_expr": "int(not (a & b))",
        "inputs": 2,
        "description": "Evrensel kapıdır: tüm diğer mantık kapıları yalnızca NAND ile inşa edilebilir.",
    },
    "NOR": {
        "id": "NOR",
        "name": "NOR Kapısı",
        "symbol": "¬(A ∨ B)",
        "c_expr": "!(a | b)",
        "py_expr": "int(not (a | b))",
        "inputs": 2,
        "description": "Yalnızca her iki giriş de 0 (LOW) olduğunda çıkış 1 olur.",
    },
    "NOT": {
        "id": "NOT",
        "name": "NOT (Inverter) Kapısı",
        "symbol": "¬A",
        "c_expr": "!a",
        "py_expr": "int(not a)",
        "inputs": 1,
        "description": "Giriş sinyalini tersine çevirir (0 → 1, 1 → 0).",
    },
}


def evaluate_gate(gate_id: str, a: int, b: int = 0) -> int:
    """Evaluate a digital logic gate for binary inputs a and b (0 or 1)."""
    a_bit = 1 if a else 0
    b_bit = 1 if b else 0
    gate = gate_id.upper()

    if gate == "AND":
        return a_bit & b_bit
    if gate == "OR":
        return a_bit | b_bit
    if gate == "XOR":
        return a_bit ^ b_bit
    if gate == "NAND":
        return 0 if (a_bit & b_bit) else 1
    if gate == "NOR":
        return 0 if (a_bit | b_bit) else 1
    if gate == "NOT":
        return 0 if a_bit else 1
    raise ValueError(f"Unknown logic gate: {gate_id}")


def get_logic_gates_catalog() -> list[dict[str, Any]]:
    """Return logic gate metadata along with precomputed truth tables."""
    catalog: list[dict[str, Any]] = []
    for gate_id, meta in LOGIC_GATES.items():
        if meta["inputs"] == 1:
            rows = [{"a": a, "b": None, "out": evaluate_gate(gate_id, a)} for a in (0, 1)]
        else:
            rows = [
                {"a": a, "b": b, "out": evaluate_gate(gate_id, a, b)}
                for a in (0, 1)
                for b in (0, 1)
            ]
        catalog.append({**meta, "truth_table": rows})
    return catalog
