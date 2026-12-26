"""Automata & Formal Languages engine: Step-by-step DFA and NFA simulator."""

from __future__ import annotations

from typing import Any


AUTOMATA_MACHINES: dict[str, dict[str, Any]] = {
    "dfa_ends_01": {
        "id": "dfa_ends_01",
        "name": "DFA: '01' ile Bitenler",
        "kind": "DFA",
        "alphabet": ["0", "1"],
        "start": "q0",
        "accept": ["q2"],
        "default_input": "1001",
        "examples": ["1001", "010", "001", "11"],
        "description": "Son iki karakteri '01' olan tüm ikili dizgileri kabul eden deterministik sonlu durum makinesi (DFA).",
        "states": [
            {"id": "q0", "x": 130, "y": 155, "note": "Başlangıç"},
            {"id": "q1", "x": 320, "y": 155, "note": "Son: 0"},
            {"id": "q2", "x": 510, "y": 155, "note": "Son: 01 (Kabul)"},
        ],
        "transitions": {
            "q0": {"0": ["q1"], "1": ["q0"]},
            "q1": {"0": ["q1"], "1": ["q2"]},
            "q2": {"0": ["q1"], "1": ["q0"]},
        },
        "edges": [
            {"from": "q0", "to": "q0", "label": "1", "type": "loop"},
            {"from": "q0", "to": "q1", "label": "0", "type": "line"},
            {"from": "q1", "to": "q1", "label": "0", "type": "loop"},
            {"from": "q1", "to": "q2", "label": "1", "type": "curve_up"},
            {"from": "q2", "to": "q1", "label": "0", "type": "curve_down"},
            {"from": "q2", "to": "q0", "label": "1", "type": "arc_bottom"},
        ],
    },
    "dfa_div3": {
        "id": "dfa_div3",
        "name": "DFA: 3'e Bölünen İkili Sayılar",
        "kind": "DFA",
        "alphabet": ["0", "1"],
        "start": "q0",
        "accept": ["q0"],
        "default_input": "110",
        "examples": ["110", "1001", "101", "1111"],
        "description": "İkili tabandaki bir sayının 3 ile bölümünden kalanı (mod 3) sadece 3 durumla takip eder. Kalan 0 (q0) ise sayı 3'e tam bölünür.",
        "states": [
            {"id": "q0", "x": 130, "y": 155, "note": "mod 3 = 0"},
            {"id": "q1", "x": 320, "y": 155, "note": "mod 3 = 1"},
            {"id": "q2", "x": 510, "y": 155, "note": "mod 3 = 2"},
        ],
        "transitions": {
            "q0": {"0": ["q0"], "1": ["q1"]},
            "q1": {"0": ["q2"], "1": ["q0"]},
            "q2": {"0": ["q1"], "1": ["q2"]},
        },
        "edges": [
            {"from": "q0", "to": "q0", "label": "0", "type": "loop"},
            {"from": "q0", "to": "q1", "label": "1", "type": "curve_up"},
            {"from": "q1", "to": "q0", "label": "1", "type": "curve_down"},
            {"from": "q1", "to": "q2", "label": "0", "type": "curve_up"},
            {"from": "q2", "to": "q1", "label": "0", "type": "curve_down"},
            {"from": "q2", "to": "q2", "label": "1", "type": "loop"},
        ],
    },
    "nfa_contains_101": {
        "id": "nfa_contains_101",
        "name": "NFA: '101' İçeren Dizgiler",
        "kind": "NFA",
        "alphabet": ["0", "1"],
        "start": "q0",
        "accept": ["q3"],
        "default_input": "01011",
        "examples": ["01011", "1101", "1001", "0100"],
        "description": "Deterministik olmayan (NFA) makine: Aynı anda birden fazla durumda (paralel dallanma) bulunabilir; en az bir dal q3'e ulaşırsa dizgi KABUL edilir.",
        "states": [
            {"id": "q0", "x": 95, "y": 155, "note": "Başlangıç"},
            {"id": "q1", "x": 245, "y": 155, "note": "1 görüldü"},
            {"id": "q2", "x": 395, "y": 155, "note": "10 görüldü"},
            {"id": "q3", "x": 545, "y": 155, "note": "101 (Kabul)"},
        ],
        "transitions": {
            "q0": {"0": ["q0"], "1": ["q0", "q1"]},
            "q1": {"0": ["q2"], "1": []},
            "q2": {"0": [], "1": ["q3"]},
            "q3": {"0": ["q3"], "1": ["q3"]},
        },
        "edges": [
            {"from": "q0", "to": "q0", "label": "0,1", "type": "loop"},
            {"from": "q0", "to": "q1", "label": "1", "type": "line"},
            {"from": "q1", "to": "q2", "label": "0", "type": "line"},
            {"from": "q2", "to": "q3", "label": "1", "type": "line"},
            {"from": "q3", "to": "q3", "label": "0,1", "type": "loop"},
        ],
    },
}


def get_automata_catalog() -> list[dict[str, Any]]:
    """Return metadata for all DFA/NFA machines."""
    return [
        {
            "id": m["id"],
            "name": m["name"],
            "kind": m["kind"],
            "alphabet": m["alphabet"],
            "default_input": m["default_input"],
            "examples": m["examples"],
            "description": m["description"],
        }
        for m in AUTOMATA_MACHINES.values()
    ]


def run_automaton(machine_id: str, input_str: str | None = None) -> dict[str, Any]:
    """Simulate a DFA or NFA on an input binary string and return step-by-step trace."""
    machine = AUTOMATA_MACHINES.get(machine_id)
    if not machine:
        raise ValueError(f"Bilinmeyen otomata makinesi: {machine_id}")

    raw = machine["default_input"] if input_str is None else str(input_str).strip()
    alphabet = set(machine["alphabet"])
    for ch in raw:
        if ch not in alphabet:
            return {
                "ok": False,
                "error": f"Geçersiz sembol '{ch}'. Bu makine yalnızca {sorted(alphabet)} alfabesini kabul eder.",
            }
    if len(raw) > 16:
        raw = raw[:16]

    accept_set = set(machine["accept"])
    transitions = machine["transitions"]
    active_states: list[str] = [machine["start"]]
    steps: list[dict[str, Any]] = []

    def snap(
        phase: str,
        pos: int,
        symbol: str | None,
        fired_edges: list[str],
        explanation: str,
        accepted: bool | None = None,
    ) -> None:
        state_str = "{" + ", ".join(active_states) + "}" if active_states else "∅ (Ölü)"
        res_label = "—" if accepted is None else ("KABUL (ACCEPT)" if accepted else "RED (REJECT)")
        steps.append({
            "phase": phase,
            "pos": pos,
            "symbol": symbol,
            "active_states": list(active_states),
            "fired_edges": list(fired_edges),
            "accepted": accepted,
            "explanation": explanation,
            "variables": {
                "Makine Tipi": machine["kind"],
                "Aktif Durum(lar)": state_str,
                "Okunan Sembol": symbol if symbol is not None else "—",
                "Kalan Girdi": raw[pos + 1 :] if pos >= 0 else (raw or "ε (Boş)"),
                "Sonuç": res_label,
            },
        })

    snap(
        "init",
        -1,
        None,
        [],
        f"{machine['kind']} başlangıç durumu {machine['start']} üzerinde hazır. Girdi: '{raw or 'ε'}'.",
    )

    for idx, ch in enumerate(raw):
        next_states: list[str] = []
        fired: list[str] = []
        for st in active_states:
            targets = transitions.get(st, {}).get(ch, [])
            for tgt in targets:
                fired.append(f"{st}->{tgt}")
                if tgt not in next_states:
                    next_states.append(tgt)

        prev_str = "{" + ", ".join(active_states) + "}"
        active_states = next_states
        next_str = "{" + ", ".join(active_states) + "}" if active_states else "∅"

        snap(
            "execute",
            idx,
            ch,
            fired,
            f"Sembol '{ch}' okundu: δ({prev_str}, '{ch}') → {next_str}.",
        )

    is_accepted = any(st in accept_set for st in active_states)
    final_states_str = "{" + ", ".join(active_states) + "}" if active_states else "∅"
    if is_accepted:
        final_msg = f"KABUL (ACCEPT)! Girdi bitti ve {final_states_str} kabul durumu ({', '.join(machine['accept'])}) içeriyor."
    else:
        final_msg = f"RED (REJECT)! Girdi bitti ancak {final_states_str} kabul durumu ({', '.join(machine['accept'])}) içermiyor."

    snap(
        "found" if is_accepted else "error",
        len(raw) - 1,
        None,
        [],
        final_msg,
        accepted=is_accepted,
    )

    return {
        "ok": True,
        "trace": {
            "machine": machine,
            "input_str": raw,
            "accepted": is_accepted,
            "steps": steps,
        },
    }
