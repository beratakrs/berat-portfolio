"""Combinational Digital Logic (Half Adder, Full Adder) & 4-Bit Ripple-Carry ALU engine."""

from __future__ import annotations

from typing import Any


ALU_MODES: list[dict[str, Any]] = [
    {
        "id": "half_adder",
        "name": "Half Adder (Yarım Toplayıcı)",
        "category": "1-Bit Toplama",
        "description": "İki 1-bitlik girişi (A, B) toplar. XOR kapısı Toplam (Sum), AND kapısı Elde (Carry) bitini üretir.",
    },
    {
        "id": "full_adder",
        "name": "Full Adder (Tam Toplayıcı)",
        "category": "1-Bit + Elde Girişi",
        "description": "Önceki basamaktan gelen elde bitini (Cin) de hesaba katarak 3 biti toplar. Çok bitli işlemci toplayıcılarının yapı taşıdır.",
    },
    {
        "id": "alu_4bit",
        "name": "4-Bit Ripple-Carry ALU",
        "category": "Aritmetik & Mantık Birimi",
        "description": "4 adet Full Adder zinciri ve mantık kapılarıyla ADD, SUB (İkiye Tümleyen), AND, OR, XOR işlemlerini ve Z/N/C/V işlemci bayraklarını hesaplar.",
    },
]

ALU_PRESETS: list[dict[str, Any]] = [
    {"label": "5 + 3 = 8", "op": "ADD", "a": 5, "b": 3},
    {"label": "7 + 2 (Overflow!)", "op": "ADD", "a": 7, "b": 2},
    {"label": "6 - 6 (Zero)", "op": "SUB", "a": 6, "b": 6},
    {"label": "3 - 5 (Negatif)", "op": "SUB", "a": 3, "b": 5},
    {"label": "10 & 12 (AND)", "op": "AND", "a": 10, "b": 12},
    {"label": "10 ^ 15 (XOR)", "op": "XOR", "a": 10, "b": 15},
]


def _to_signed4(val: int) -> int:
    v = val & 0xF
    return v - 16 if v >= 8 else v


def _bits4(val: int) -> list[int]:
    """Return [b3, b2, b1, b0] (MSB first)."""
    v = val & 0xF
    return [(v >> 3) & 1, (v >> 2) & 1, (v >> 1) & 1, v & 1]


def _bin4(val: int) -> str:
    return f"{val & 0xF:04b}"


def get_alu_catalog() -> dict[str, Any]:
    """Return ALU module modes, presets, and truth tables."""
    ha_table = [
        {"a": a, "b": b, "sum": a ^ b, "carry": a & b}
        for a in (0, 1)
        for b in (0, 1)
    ]
    fa_table = [
        {
            "a": a,
            "b": b,
            "cin": cin,
            "sum": a ^ b ^ cin,
            "cout": (a & b) | (cin & (a ^ b)),
        }
        for a in (0, 1)
        for b in (0, 1)
        for cin in (0, 1)
    ]
    return {
        "modes": ALU_MODES,
        "presets": ALU_PRESETS,
        "half_adder_table": ha_table,
        "full_adder_table": fa_table,
    }


def evaluate_half_adder(a: int, b: int) -> dict[str, Any]:
    a_b = 1 if a else 0
    b_b = 1 if b else 0
    s = a_b ^ b_b
    c = a_b & b_b
    total = (c << 1) | s
    return {
        "a": a_b,
        "b": b_b,
        "sum": s,
        "carry": c,
        "decimal": total,
        "explanation": f"Half Adder: {a_b} + {b_b} = {c}{s}₂ ({total}₁₀) → Sum (A ⊕ B) = {s}, Carry (A ∧ B) = {c}.",
        "variables": {
            "Giriş A": str(a_b),
            "Giriş B": str(b_b),
            "Sum (A ⊕ B)": str(s),
            "Carry (A ∧ B)": str(c),
            "İkili Sonuç": f"{c}{s}₂ ({total})",
        },
    }


def evaluate_full_adder(a: int, b: int, cin: int) -> dict[str, Any]:
    a_b = 1 if a else 0
    b_b = 1 if b else 0
    c_in = 1 if cin else 0

    xor1 = a_b ^ b_b
    and1 = a_b & b_b
    and2 = xor1 & c_in
    s = xor1 ^ c_in
    cout = and1 | and2
    total = (cout << 1) | s

    return {
        "a": a_b,
        "b": b_b,
        "cin": c_in,
        "xor1": xor1,
        "and1": and1,
        "and2": and2,
        "sum": s,
        "cout": cout,
        "decimal": total,
        "explanation": (
            f"Full Adder: {a_b} + {b_b} + Cin({c_in}) = {cout}{s}₂ ({total}₁₀) → "
            f"Ara XOR = {xor1}, Sum = {s}, Cout = {cout}."
        ),
        "variables": {
            "Girişler (A, B, Cin)": f"{a_b}, {b_b}, {c_in}",
            "A ⊕ B": str(xor1),
            "Sum": str(s),
            "Cout": str(cout),
            "Toplam": f"{cout}{s}₂ ({total})",
        },
    }


def evaluate_alu_4bit(op: str, a: int, b: int) -> dict[str, Any]:
    """Evaluate 4-bit Ripple-Carry ALU for ADD, SUB, AND, OR, XOR with Z, N, C, V flags."""
    op_u = op.upper()
    a_val = int(a) & 0xF
    b_val = int(b) & 0xF
    a_bits = _bits4(a_val)  # [b3, b2, b1, b0]
    b_bits = _bits4(b_val)

    is_sub = op_u == "SUB"
    is_arith = op_u in ("ADD", "SUB")

    # For SUB: A - B = A + (~B) + 1 (Two's Complement)
    b_eff_val = (~b_val & 0xF) if is_sub else b_val
    b_eff_bits = _bits4(b_eff_val)

    cin = 1 if is_sub else 0
    carries = [0, 0, 0, 0, 0]  # carries[0] = C0, ..., carries[4] = C4 (Cout)
    carries[0] = cin
    slices_lsb: list[dict[str, Any]] = []
    res_val = 0

    for bit_idx in range(4):
        ai = (a_val >> bit_idx) & 1
        bi_orig = (b_val >> bit_idx) & 1
        bi_eff = (b_eff_val >> bit_idx) & 1
        c_in = carries[bit_idx]

        if is_arith:
            out_bit = ai ^ bi_eff ^ c_in
            c_out = (ai & bi_eff) | (c_in & (ai ^ bi_eff))
        elif op_u == "AND":
            out_bit = ai & bi_orig
            c_out = 0
        elif op_u == "OR":
            out_bit = ai | bi_orig
            c_out = 0
        elif op_u == "XOR":
            out_bit = ai ^ bi_orig
            c_out = 0
        else:
            raise ValueError(f"Bilinmeyen ALU işlemi: {op}")

        carries[bit_idx + 1] = c_out
        if out_bit:
            res_val |= 1 << bit_idx

        slices_lsb.append({
            "bit": bit_idx,
            "a": ai,
            "b_orig": bi_orig,
            "b_eff": bi_eff,
            "cin": c_in,
            "out": out_bit,
            "cout": c_out,
        })

    # Flags
    flag_z = 1 if res_val == 0 else 0
    flag_n = (res_val >> 3) & 1
    flag_c = carries[4] if is_arith else 0
    flag_v = (carries[3] ^ carries[4]) if is_arith else 0

    a_signed = _to_signed4(a_val)
    b_signed = _to_signed4(b_val)
    res_signed = _to_signed4(res_val)

    # Human-readable breakdown & explanation
    breakdown: list[str] = []
    if is_sub:
        breakdown.append(f"İkiye Tümleyen (SUB): ~B = ~{_bin4(b_val)} = {_bin4(b_eff_val)}, Cin = 1")
    for sl in slices_lsb:
        if is_arith:
            breakdown.append(
                f"Bit {sl['bit']}: A({sl['a']}) + B'({sl['b_eff']}) + C{sl['bit']}({sl['cin']}) "
                f"→ Out={sl['out']}, C{sl['bit'] + 1}={sl['cout']}"
            )
        else:
            sym = "&" if op_u == "AND" else "|" if op_u == "OR" else "^"
            breakdown.append(
                f"Bit {sl['bit']}: {sl['a']} {sym} {sl['b_orig']} = {sl['out']}"
            )

    if op_u == "ADD":
        expr_unsigned = f"{a_val} + {b_val} = {res_val} (Carry={flag_c})"
        expr_signed = f"({a_signed}) + ({b_signed}) = {res_signed}" + (" [OVERFLOW!]" if flag_v else "")
        explanation = f"4-Bit ADD: {_bin4(a_val)} + {_bin4(b_val)} = {_bin4(res_val)} → İşaretsiz: {expr_unsigned} | İşaretli: {expr_signed}."
    elif op_u == "SUB":
        expr_signed = f"({a_signed}) - ({b_signed}) = {res_signed}" + (" [OVERFLOW!]" if flag_v else "")
        explanation = f"4-Bit SUB (A + ~B + 1): {_bin4(a_val)} + {_bin4(b_eff_val)} + 1 = {_bin4(res_val)} → İşaretli: {expr_signed}."
    else:
        sym = "&" if op_u == "AND" else "|" if op_u == "OR" else "^"
        explanation = f"4-Bit {op_u}: {_bin4(a_val)} {sym} {_bin4(b_val)} = {_bin4(res_val)} ({res_val}₁₀)."

    variables: dict[str, str] = {
        "A (Bin / Dec)": f"{_bin4(a_val)} ({a_val}u / {a_signed}s)",
        "B (Bin / Dec)": f"{_bin4(b_val)} ({b_val}u / {b_signed}s)",
        "Sonuç (Bin)": f"{_bin4(res_val)} (0x{res_val:X})",
        "İşaretsiz (0..15)": str(res_val),
        "İşaretli (-8..+7)": str(res_signed),
        "Bayraklar": f"Z={flag_z} N={flag_n} C={flag_c} V={flag_v}",
    }

    return {
        "op": op_u,
        "is_arith": is_arith,
        "is_sub": is_sub,
        "a": a_val,
        "b": b_val,
        "b_eff": b_eff_val,
        "a_bits": a_bits,
        "b_bits": b_bits,
        "b_eff_bits": b_eff_bits,
        "result": res_val,
        "result_bits": _bits4(res_val),
        "a_signed": a_signed,
        "b_signed": b_signed,
        "result_signed": res_signed,
        "carries": carries,
        "slices": list(reversed(slices_lsb)),  # MSB (Bit 3) -> LSB (Bit 0) for visual left-to-right display
        "flags": {
            "Z": flag_z,
            "N": flag_n,
            "C": flag_c,
            "V": flag_v,
        },
        "breakdown": breakdown,
        "explanation": explanation,
        "variables": variables,
    }
