"""Step-by-step Call Stack & Recursion trace engine with multi-language line mapping."""

from __future__ import annotations

from typing import Any


RECURSION_CATALOG: dict[str, dict[str, Any]] = {
    "factorial": {
        "id": "factorial",
        "name": "Faktöriyel (factorial)",
        "category": "Doğrusal Özyineleme",
        "time_complexity": "O(n)",
        "space_complexity": "O(n) Stack",
        "min_n": 1,
        "max_n": 6,
        "default_n": 4,
        "param_label": "n",
        "description": "Her çağrıda Stack'te yeni bir çerçeve (frame) açılır; taban durumuna (n <= 1) ulaşıldığında dönüş değerleri yukarı doğru çarpılarak geri sarılır (unwinding).",
        "code": {
            "c": [
                "int factorial(int n) {",
                "    if (n <= 1) {",
                "        return 1;",
                "    }",
                "    int sub = factorial(n - 1);",
                "    return n * sub;",
                "}",
            ],
            "python": [
                "def factorial(n):",
                "    if n <= 1:",
                "        return 1",
                "    sub = factorial(n - 1)",
                "    return n * sub",
            ],
            "pseudocode": [
                "FUNCTION Factorial(n)",
                "    IF n ≤ 1 THEN",
                "        RETURN 1",
                "    END IF",
                "    sub ← Factorial(n - 1)",
                "    RETURN n × sub",
                "END FUNCTION",
            ],
        },
    },
    "fibonacci": {
        "id": "fibonacci",
        "name": "Fibonacci (fib)",
        "category": "Dallanan Özyineleme",
        "time_complexity": "O(2ⁿ)",
        "space_complexity": "O(n) Stack",
        "min_n": 1,
        "max_n": 5,
        "default_n": 4,
        "param_label": "n",
        "description": "Her düğüm iki alt çağrı üretir (fib(n-1) ve fib(n-2)). Call Stack derinlik öncelikli (DFS) ilerlerken çağrı ağacında tekrarlanan alt problemleri görebilirsiniz.",
        "code": {
            "c": [
                "int fib(int n) {",
                "    if (n <= 1) {",
                "        return n;",
                "    }",
                "    int left = fib(n - 1);",
                "    int right = fib(n - 2);",
                "    return left + right;",
                "}",
            ],
            "python": [
                "def fib(n):",
                "    if n <= 1:",
                "        return n",
                "    left = fib(n - 1)",
                "    right = fib(n - 2)",
                "    return left + right",
            ],
            "pseudocode": [
                "FUNCTION Fib(n)",
                "    IF n ≤ 1 THEN",
                "        RETURN n",
                "    END IF",
                "    left ← Fib(n - 1)",
                "    right ← Fib(n - 2)",
                "    RETURN left + right",
                "END FUNCTION",
            ],
        },
    },
    "fast_power": {
        "id": "fast_power",
        "name": "Hızlı Üs Alma (power)",
        "category": "Böl ve Fethet",
        "time_complexity": "O(log n)",
        "space_complexity": "O(log n) Stack",
        "min_n": 0,
        "max_n": 8,
        "default_n": 5,
        "param_label": "üs (n)",
        "description": "2ⁿ değerini üssü her adımda yarıya bölerek hesaplar. Doğrusal özyinelemeye göre Call Stack derinliğinin nasıl logaritmik kaldığını gösterir.",
        "code": {
            "c": [
                "int power(int base, int n) {",
                "    if (n == 0) return 1;",
                "    int half = power(base, n / 2);",
                "    if (n % 2 == 0) {",
                "        return half * half;",
                "    }",
                "    return base * half * half;",
                "}",
            ],
            "python": [
                "def power(base, n):",
                "    if n == 0: return 1",
                "    half = power(base, n // 2)",
                "    if n % 2 == 0:",
                "        return half * half",
                "    return base * half * half",
            ],
            "pseudocode": [
                "FUNCTION Power(base, n)",
                "    IF n = 0 THEN RETURN 1",
                "    half ← Power(base, ⌊n / 2⌋)",
                "    IF n mod 2 = 0 THEN",
                "        RETURN half × half",
                "    END IF",
                "    RETURN base × half × half",
                "END FUNCTION",
            ],
        },
    },
}


def get_recursion_catalog() -> list[dict[str, Any]]:
    """Return metadata and code listings for all Call Stack & Recursion scenarios."""
    return list(RECURSION_CATALOG.values())


def _frame_addr(depth: int) -> str:
    # Realistic descending stack address (x86-64 grows downward)
    return f"0x{0x7FFD0100 - depth * 0x20:08X}"


def _clone_frames(frames: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [
        {
            **f,
            "locals": dict(f["locals"]),
        }
        for f in frames
    ]


def _clone_tree(nodes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [dict(node) for node in nodes]


def _trace_factorial(n: int) -> dict[str, Any]:
    steps: list[dict[str, Any]] = []
    frames: list[dict[str, Any]] = []
    tree_nodes: list[dict[str, Any]] = []
    node_counter = 0
    max_depth = 0
    total_calls = 0

    def snap(phase: str, lines: dict[str, int], explanation: str, active_node_id: int | None = None) -> None:
        top = frames[-1] if frames else None
        variables: dict[str, str] = {
            "Stack Derinliği": str(len(frames)),
            "Maks. Derinlik": str(max_depth),
            "Toplam Çağrı": str(total_calls),
        }
        if top:
            variables["Aktif Çerçeve"] = f"{top['call']} ({top['addr']})"
            for k, v in top["locals"].items():
                variables[k] = str(v)
        steps.append({
            "phase": phase,
            "lines": lines,
            "explanation": explanation,
            "frames": _clone_frames(frames),
            "tree_nodes": _clone_tree(tree_nodes),
            "active_node_id": active_node_id,
            "max_depth": max_depth,
            "total_calls": total_calls,
            "variables": variables,
        })

    def solve(k: int, parent_id: int | None, depth: int) -> int:
        nonlocal node_counter, max_depth, total_calls
        node_counter += 1
        total_calls += 1
        nid = node_counter
        max_depth = max(max_depth, depth + 1)

        if frames:
            frames[-1]["status"] = "waiting"

        node = {
            "id": nid,
            "parent_id": parent_id,
            "label": f"fact({k})",
            "status": "active",
            "result": None,
            "depth": depth,
        }
        tree_nodes.append(node)

        frame = {
            "id": nid,
            "call": f"factorial({k})",
            "addr": _frame_addr(depth),
            "status": "active",
            "locals": {"n": k, "sub": "—"},
            "return_val": None,
        }
        frames.append(frame)

        snap(
            phase="push",
            lines={"c": 1, "python": 1, "pseudocode": 1},
            active_node_id=nid,
            explanation=f"PUSH: factorial({k}) için Stack'te {frame['addr']} adresinde yeni çerçeve açıldı.",
        )

        if k <= 1:
            snap(
                phase="base",
                lines={"c": 2, "python": 2, "pseudocode": 2},
                active_node_id=nid,
                explanation=f"Taban durumu (n = {k} ≤ 1) sağlandı! Özyineleme burada sonlanıyor.",
            )
            frame["status"] = "returning"
            frame["return_val"] = 1
            node["status"] = "done"
            node["result"] = 1
            snap(
                phase="return",
                lines={"c": 3, "python": 3, "pseudocode": 3},
                active_node_id=nid,
                explanation=f"POP: factorial({k}) = 1 döndürülüyor ve çerçeve Stack'ten siliniyor.",
            )
            frames.pop()
            if frames:
                frames[-1]["status"] = "active"
            return 1

        snap(
            phase="call",
            lines={"c": 5, "python": 4, "pseudocode": 5},
            active_node_id=nid,
            explanation=f"factorial({k}) devam etmek için factorial({k - 1}) çağrısının sonucunu bekliyor.",
        )
        node["status"] = "waiting"

        sub = solve(k - 1, nid, depth + 1)

        node["status"] = "active"
        frame["locals"]["sub"] = sub
        res = k * sub
        frame["status"] = "returning"
        frame["return_val"] = res
        node["status"] = "done"
        node["result"] = res

        snap(
            phase="return",
            lines={"c": 6, "python": 5, "pseudocode": 6},
            active_node_id=nid,
            explanation=f"UNWIND & POP: sub = {sub} alındı → {k} × {sub} = {res} döndürülüyor.",
        )
        frames.pop()
        if frames:
            frames[-1]["status"] = "active"
        return res

    final_val = solve(n, None, 0)
    snap(
        phase="done",
        lines={"c": 7, "python": 5, "pseudocode": 7},
        explanation=f"Tamamlandı! factorial({n}) = {final_val}. Tüm Stack çerçeveleri temizlendi.",
    )
    return {
        "algo_id": "factorial",
        "n": n,
        "result": final_val,
        "max_depth": max_depth,
        "total_calls": total_calls,
        "steps": steps,
    }


def _trace_fibonacci(n: int) -> dict[str, Any]:
    steps: list[dict[str, Any]] = []
    frames: list[dict[str, Any]] = []
    tree_nodes: list[dict[str, Any]] = []
    node_counter = 0
    max_depth = 0
    total_calls = 0

    def snap(phase: str, lines: dict[str, int], explanation: str, active_node_id: int | None = None) -> None:
        top = frames[-1] if frames else None
        variables: dict[str, str] = {
            "Stack Derinliği": str(len(frames)),
            "Maks. Derinlik": str(max_depth),
            "Toplam Çağrı": str(total_calls),
        }
        if top:
            variables["Aktif Çerçeve"] = f"{top['call']} ({top['addr']})"
            for k, v in top["locals"].items():
                variables[k] = str(v)
        steps.append({
            "phase": phase,
            "lines": lines,
            "explanation": explanation,
            "frames": _clone_frames(frames),
            "tree_nodes": _clone_tree(tree_nodes),
            "active_node_id": active_node_id,
            "max_depth": max_depth,
            "total_calls": total_calls,
            "variables": variables,
        })

    def solve(k: int, parent_id: int | None, depth: int) -> int:
        nonlocal node_counter, max_depth, total_calls
        node_counter += 1
        total_calls += 1
        nid = node_counter
        max_depth = max(max_depth, depth + 1)

        if frames:
            frames[-1]["status"] = "waiting"

        node = {
            "id": nid,
            "parent_id": parent_id,
            "label": f"fib({k})",
            "status": "active",
            "result": None,
            "depth": depth,
        }
        tree_nodes.append(node)

        frame = {
            "id": nid,
            "call": f"fib({k})",
            "addr": _frame_addr(depth),
            "status": "active",
            "locals": {"n": k, "left": "—", "right": "—"},
            "return_val": None,
        }
        frames.append(frame)

        snap(
            phase="push",
            lines={"c": 1, "python": 1, "pseudocode": 1},
            active_node_id=nid,
            explanation=f"PUSH: fib({k}) çerçevesi Stack'te {frame['addr']} adresinde açıldı.",
        )

        if k <= 1:
            frame["status"] = "returning"
            frame["return_val"] = k
            node["status"] = "done"
            node["result"] = k
            snap(
                phase="base",
                lines={"c": 3, "python": 3, "pseudocode": 3},
                active_node_id=nid,
                explanation=f"Taban durumu: fib({k}) = {k} döndürülüyor ve çerçeve Stack'ten siliniyor.",
            )
            frames.pop()
            if frames:
                frames[-1]["status"] = "active"
            return k

        # Left branch: fib(k - 1)
        snap(
            phase="call",
            lines={"c": 5, "python": 4, "pseudocode": 5},
            active_node_id=nid,
            explanation=f"fib({k}) sol dalı çağırıyor: left = fib({k - 1}).",
        )
        node["status"] = "waiting"
        left_val = solve(k - 1, nid, depth + 1)

        node["status"] = "active"
        frame["locals"]["left"] = left_val

        # Right branch: fib(k - 2)
        snap(
            phase="call",
            lines={"c": 6, "python": 5, "pseudocode": 6},
            active_node_id=nid,
            explanation=f"left = {left_val} alındı. Şimdi fib({k}) sağ dalı çağırıyor: right = fib({k - 2}).",
        )
        node["status"] = "waiting"
        right_val = solve(k - 2, nid, depth + 1)

        node["status"] = "active"
        frame["locals"]["right"] = right_val
        res = left_val + right_val
        frame["status"] = "returning"
        frame["return_val"] = res
        node["status"] = "done"
        node["result"] = res

        snap(
            phase="return",
            lines={"c": 7, "python": 6, "pseudocode": 7},
            active_node_id=nid,
            explanation=f"UNWIND & POP: fib({k}) = {left_val} + {right_val} = {res} döndürülüyor.",
        )
        frames.pop()
        if frames:
            frames[-1]["status"] = "active"
        return res

    final_val = solve(n, None, 0)
    snap(
        phase="done",
        lines={"c": 8, "python": 6, "pseudocode": 8},
        explanation=f"Tamamlandı! fib({n}) = {final_val} (Toplam {total_calls} çağrı, maks. Stack derinliği {max_depth}).",
    )
    return {
        "algo_id": "fibonacci",
        "n": n,
        "result": final_val,
        "max_depth": max_depth,
        "total_calls": total_calls,
        "steps": steps,
    }


def _trace_fast_power(n: int, base: int = 2) -> dict[str, Any]:
    steps: list[dict[str, Any]] = []
    frames: list[dict[str, Any]] = []
    tree_nodes: list[dict[str, Any]] = []
    node_counter = 0
    max_depth = 0
    total_calls = 0

    def snap(phase: str, lines: dict[str, int], explanation: str, active_node_id: int | None = None) -> None:
        top = frames[-1] if frames else None
        variables: dict[str, str] = {
            "Stack Derinliği": str(len(frames)),
            "Maks. Derinlik": str(max_depth),
            "Toplam Çağrı": str(total_calls),
        }
        if top:
            variables["Aktif Çerçeve"] = f"{top['call']} ({top['addr']})"
            for k, v in top["locals"].items():
                variables[k] = str(v)
        steps.append({
            "phase": phase,
            "lines": lines,
            "explanation": explanation,
            "frames": _clone_frames(frames),
            "tree_nodes": _clone_tree(tree_nodes),
            "active_node_id": active_node_id,
            "max_depth": max_depth,
            "total_calls": total_calls,
            "variables": variables,
        })

    def solve(exp: int, parent_id: int | None, depth: int) -> int:
        nonlocal node_counter, max_depth, total_calls
        node_counter += 1
        total_calls += 1
        nid = node_counter
        max_depth = max(max_depth, depth + 1)

        if frames:
            frames[-1]["status"] = "waiting"

        node = {
            "id": nid,
            "parent_id": parent_id,
            "label": f"pow(2,{exp})",
            "status": "active",
            "result": None,
            "depth": depth,
        }
        tree_nodes.append(node)

        frame = {
            "id": nid,
            "call": f"power({base}, {exp})",
            "addr": _frame_addr(depth),
            "status": "active",
            "locals": {"base": base, "n": exp, "half": "—"},
            "return_val": None,
        }
        frames.append(frame)

        snap(
            phase="push",
            lines={"c": 1, "python": 1, "pseudocode": 1},
            active_node_id=nid,
            explanation=f"PUSH: power({base}, {exp}) için Stack'te {frame['addr']} adresinde çerçeve açıldı.",
        )

        if exp == 0:
            frame["status"] = "returning"
            frame["return_val"] = 1
            node["status"] = "done"
            node["result"] = 1
            snap(
                phase="base",
                lines={"c": 2, "python": 2, "pseudocode": 2},
                active_node_id=nid,
                explanation=f"Taban durumu (n = 0): {base}⁰ = 1 döndürülüyor ve çerçeve siliniyor.",
            )
            frames.pop()
            if frames:
                frames[-1]["status"] = "active"
            return 1

        snap(
            phase="call",
            lines={"c": 3, "python": 3, "pseudocode": 3},
            active_node_id=nid,
            explanation=f"Üs yarıya bölünüyor: power({base}, {exp // 2}) çağrılıyor.",
        )
        node["status"] = "waiting"
        half = solve(exp // 2, nid, depth + 1)

        node["status"] = "active"
        frame["locals"]["half"] = half

        if exp % 2 == 0:
            res = half * half
            frame["status"] = "returning"
            frame["return_val"] = res
            node["status"] = "done"
            node["result"] = res
            snap(
                phase="return",
                lines={"c": 5, "python": 5, "pseudocode": 5},
                active_node_id=nid,
                explanation=f"n = {exp} çift → half × half = {half} × {half} = {res} döndürülüyor.",
            )
        else:
            res = base * half * half
            frame["status"] = "returning"
            frame["return_val"] = res
            node["status"] = "done"
            node["result"] = res
            snap(
                phase="return",
                lines={"c": 7, "python": 6, "pseudocode": 7},
                active_node_id=nid,
                explanation=f"n = {exp} tek → {base} × {half} × {half} = {res} döndürülüyor.",
            )

        frames.pop()
        if frames:
            frames[-1]["status"] = "active"
        return res

    final_val = solve(n, None, 0)
    snap(
        phase="done",
        lines={"c": 8, "python": 6, "pseudocode": 8},
        explanation=f"Tamamlandı! {base}^{n} = {final_val} (Sadece {total_calls} çağrı, O(log n) Stack derinliği!).",
    )
    return {
        "algo_id": "fast_power",
        "n": n,
        "result": final_val,
        "max_depth": max_depth,
        "total_calls": total_calls,
        "steps": steps,
    }


def run_recursion(algo_id: str, n: int | None = None) -> dict[str, Any]:
    """Generate a full Call Stack & Call Tree trace for the requested recursive algorithm."""
    meta = RECURSION_CATALOG.get(algo_id)
    if not meta:
        raise ValueError(f"Bilinmeyen özyineleme algoritması: {algo_id}")

    val = meta["default_n"] if n is None else int(n)
    val = max(meta["min_n"], min(meta["max_n"], val))

    if algo_id == "factorial":
        return _trace_factorial(val)
    if algo_id == "fibonacci":
        return _trace_fibonacci(val)
    if algo_id == "fast_power":
        return _trace_fast_power(val)
    raise ValueError(f"Desteklenmeyen algoritma: {algo_id}")
