"""Number Systems (8-Bit Two's Complement) & IEEE 754 32-Bit Floating Point engine."""

from __future__ import annotations

import math
import struct
from decimal import Decimal
from typing import Any


NUM_MODES: list[dict[str, Any]] = [
    {
        "id": "twos_complement",
        "name": "8-Bit & İkiye Tümleyen",
        "category": "Tam Sayı Temsili",
        "description": "8-bitlik bir baytın İşaretsiz (0..255), İşaretli İkiye Tümleyen (-128..+127) ve Hex karşılıklarını; ayrıca -x = ~x + 1 dönüşümünü canlı inceleyin.",
    },
    {
        "id": "ieee754",
        "name": "IEEE 754 (32-Bit Float)",
        "category": "Kayan Noktalı Sayılar",
        "description": "C'deki float tipinin 32 bitlik [Sign | Exponent | Mantissa] yapısını, 0.1 gibi sayıların neden hassasiyet kaybı yaşadığını ve özel durumları (Inf/NaN) görün.",
    },
]

TWOS_PRESETS: list[dict[str, Any]] = [
    {"label": "42", "byte": 42},
    {"label": "-42", "byte": (-42) & 0xFF},
    {"label": "-1 (0xFF)", "byte": 0xFF},
    {"label": "-128 (MIN)", "byte": 0x80},
    {"label": "+127 (MAX)", "byte": 0x7F},
    {"label": "0", "byte": 0},
]

FLOAT_PRESETS: list[dict[str, Any]] = [
    {"label": "0.1 (Hassasiyet!)", "value": "0.1"},
    {"label": "-13.625 (Sınav)", "value": "-13.625"},
    {"label": "0.1 + 0.2", "value": "0.30000001192092896"},
    {"label": "3.1415927 (π)", "value": "3.1415927"},
    {"label": "-0.0", "value": "-0.0"},
    {"label": "Infinity", "value": "inf"},
    {"label": "NaN", "value": "nan"},
]


def get_number_systems_catalog() -> dict[str, Any]:
    """Return modes and presets for Number Systems & IEEE 754."""
    return {
        "modes": NUM_MODES,
        "twos_presets": TWOS_PRESETS,
        "float_presets": FLOAT_PRESETS,
    }


def inspect_byte_twos(value: int) -> dict[str, Any]:
    """Analyze an 8-bit integer in Unsigned, Signed Two's Complement, Hex, Octal, and Negation."""
    byte_val = int(value) & 0xFF
    signed_val = byte_val - 256 if byte_val >= 128 else byte_val
    bits = [(byte_val >> (7 - i)) & 1 for i in range(8)]
    bin_str = "".join(str(b) for b in bits)

    ones_comp = (~byte_val) & 0xFF
    twos_comp = (ones_comp + 1) & 0xFF
    twos_signed = twos_comp - 256 if twos_comp >= 128 else twos_comp

    # Weighted sum strings
    unsigned_terms = [str(1 << (7 - i)) for i, b in enumerate(bits) if b]
    signed_terms = [
        "-128" if i == 0 else f"+{1 << (7 - i)}"
        for i, b in enumerate(bits)
        if b
    ]
    unsigned_formula = " + ".join(unsigned_terms) if unsigned_terms else "0"
    signed_formula = " ".join(signed_terms).lstrip("+") if signed_terms else "0"

    ascii_char = chr(byte_val) if 32 <= byte_val <= 126 else "—"

    breakdown = [
        f"İkili (8-bit): {bin_str[:4]} {bin_str[4:]}",
        f"İşaretsiz (uint8_t): {unsigned_formula} = {byte_val}",
        f"İşaretli (int8_t): {signed_formula} = {signed_val}",
        f"1'e Tümleyen (~x): {ones_comp:08b} (0x{ones_comp:02X})",
        f"2'ye Tümleyen (-x = ~x + 1): {twos_comp:08b} = {twos_signed}",
    ]

    explanation = (
        f"0b{bin_str[:4]}_{bin_str[4:]} (0x{byte_val:02X}): "
        f"uint8_t olarak {byte_val}, int8_t (İkiye Tümleyen) olarak {signed_val} değerini temsil eder."
    )

    return {
        "byte": byte_val,
        "unsigned": byte_val,
        "signed": signed_val,
        "bits": bits,
        "bin": bin_str,
        "hex": f"0x{byte_val:02X}",
        "oct": f"0o{byte_val:03o}",
        "ascii": ascii_char,
        "ones_comp_bin": f"{ones_comp:08b}",
        "twos_comp_bin": f"{twos_comp:08b}",
        "twos_comp_signed": twos_signed,
        "unsigned_formula": unsigned_formula,
        "signed_formula": signed_formula,
        "breakdown": breakdown,
        "explanation": explanation,
        "variables": {
            "uint8_t (0..255)": str(byte_val),
            "int8_t (-128..+127)": str(signed_val),
            "Hex": f"0x{byte_val:02X}",
            "Octal": f"0o{byte_val:03o}",
            "ASCII": ascii_char,
            "-x (2'ye Tümleyen)": f"{twos_signed} (0x{twos_comp:02X})",
        },
    }


def _decode_ieee754_uint32(u32: int, input_str: str | None = None) -> dict[str, Any]:
    u32 &= 0xFFFFFFFF
    packed = struct.pack(">I", u32)
    f32 = struct.unpack(">f", packed)[0]

    sign = (u32 >> 31) & 1
    exp_raw = (u32 >> 23) & 0xFF
    mant_raw = u32 & 0x7FFFFF

    bits = [(u32 >> (31 - i)) & 1 for i in range(32)]
    sign_str = str(sign)
    exp_str = f"{exp_raw:08b}"
    mant_str = f"{mant_raw:023b}"
    hex_str = f"0x{u32:08X}"

    sign_factor = -1 if sign else 1
    exp_unbiased = exp_raw - 127
    mant_fraction = mant_raw / (1 << 23)

    if exp_raw == 0xFF:
        if mant_raw == 0:
            category = "Infinity (Sonsuz)"
            exact_str = "-Infinity" if sign else "+Infinity"
            formula = f"{'-' if sign else '+'}∞  (E = 255, M = 0)"
            explanation = f"Özel durum: Exponent tümüyle 1 (255) ve Mantissa 0 → {exact_str}."
        else:
            category = "NaN (Not a Number)"
            exact_str = "NaN"
            formula = "NaN  (E = 255, M ≠ 0)"
            explanation = "Özel durum: Exponent 255 ve Mantissa sıfırdan farklı → NaN (Tanımsız sayı)."
    elif exp_raw == 0:
        if mant_raw == 0:
            category = "Sıfır (Zero)"
            exact_str = "-0.0" if sign else "+0.0"
            formula = f"(-1)^{sign} × 0 = {exact_str}"
            explanation = f"IEEE 754'te sıfırın işareti vardır: Sign={sign}, E=0, M=0 → {exact_str}."
        else:
            category = "Subnormal (Denormalized)"
            dec_exact = Decimal.from_float(f32)
            exact_str = format(dec_exact, "f")
            if len(exact_str) > 36:
                exact_str = f"{f32:.10e}"
            formula = f"(-1)^{sign} × (0 + {mant_fraction:.7f}) × 2^(-126)"
            explanation = f"Subnormal sayı (E=0, M≠0): Gizli 1 biti yoktur, çok küçük sayılar (2⁻¹²⁶ altı) temsil edilir."
    else:
        category = "Normal (Normalized)"
        dec_exact = Decimal.from_float(f32)
        exact_str = format(dec_exact, "f")
        if len(exact_str) > 34:
            exact_str = exact_str[:34] + "…"
        formula = f"(-1)^{sign} × (1 + {mant_fraction:.7f}) × 2^({exp_raw} - 127)"
        explanation = (
            f"Normal Float: Sign={sign} ({'+' if sign == 0 else '-'}), "
            f"Üs = {exp_raw} - 127 = {exp_unbiased}, Anlamlı = 1.{mant_str[:8]}… → {f32!r}."
        )

    # Rounding error if user entered a decimal string
    error_str = "0"
    if input_str is not None and not math.isnan(f32) and not math.isinf(f32):
        try:
            dec_in = Decimal(input_str.strip())
            dec_stored = Decimal.from_float(f32)
            diff = abs(dec_in - dec_stored)
            error_str = "0 (Tam Temsil)" if diff == 0 else f"{diff:.3E}"
        except Exception:
            error_str = "—"

    breakdown = [
        f"Kategori: {category}",
        f"Sign (1 bit): {sign_str} → ({'+' if sign == 0 else '-'}1)",
        f"Exponent (8 bit): {exp_str}₂ = {exp_raw} (Bias 127 → 2^{exp_unbiased if exp_raw not in (0, 255) else (-126 if exp_raw == 0 else 'Özel')})",
        f"Mantissa (23 bit): {mant_str}₂ (Kesir ≈ {mant_fraction:.8f})",
        f"Bellekteki Tam Değer: {exact_str}",
        f"C Karşılığı (uint32_t): {hex_str}",
    ]

    return {
        "u32": u32,
        "hex": hex_str,
        "bits": bits,
        "sign": sign,
        "exp_raw": exp_raw,
        "exp_unbiased": exp_unbiased,
        "mant_raw": mant_raw,
        "sign_str": sign_str,
        "exp_str": exp_str,
        "mant_str": mant_str,
        "category": category,
        "formula": formula,
        "float_repr": "NaN" if math.isnan(f32) else ("-Infinity" if (math.isinf(f32) and sign) else ("+Infinity" if math.isinf(f32) else f"{f32:.8g}")),
        "exact_decimal": exact_str,
        "rounding_error": error_str,
        "breakdown": breakdown,
        "explanation": explanation,
        "variables": {
            "Durum": category,
            "32-Bit Hex": hex_str,
            "Sign / Üs": f"{'+' if sign == 0 else '-'} / 2^{exp_unbiased}" if exp_raw not in (0, 255) else f"{'+' if sign == 0 else '-'} / E={exp_raw}",
            "Mantissa (Kesir)": f"{mant_fraction:.6f}",
            "Saklanan Değer": exact_str if len(exact_str) <= 22 else exact_str[:22] + "…",
            "Yuvarlama Hatası": error_str,
        },
    }


def inspect_ieee754_float(value_str: str | None = None, u32: int | None = None) -> dict[str, Any]:
    """Encode a decimal string into IEEE 754 float32 or decode a 32-bit unsigned integer."""
    if u32 is not None:
        return {"ok": True, "data": _decode_ieee754_uint32(int(u32))}

    raw = (value_str or "0.1").strip().lower()
    if raw in ("nan", "+nan", "-nan"):
        return {"ok": True, "data": _decode_ieee754_uint32(0x7FC00000)}
    if raw in ("inf", "+inf", "infinity", "+infinity"):
        return {"ok": True, "data": _decode_ieee754_uint32(0x7F800000)}
    if raw in ("-inf", "-infinity"):
        return {"ok": True, "data": _decode_ieee754_uint32(0xFF800000)}

    try:
        fval = float(raw)
    except ValueError:
        return {"ok": False, "error": f"Geçersiz ondalık sayı: '{value_str}'"}

    try:
        packed = struct.pack(">f", fval)
    except OverflowError:
        packed = struct.pack(">I", 0xFF800000 if fval < 0 else 0x7F800000)

    encoded_u32 = struct.unpack(">I", packed)[0]
    return {"ok": True, "data": _decode_ieee754_uint32(encoded_u32, input_str=raw)}
