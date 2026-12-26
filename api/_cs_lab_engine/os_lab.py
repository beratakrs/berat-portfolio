"""Operating Systems Lab engine: CPU Scheduling (FCFS, SJF, Round Robin) & Page Replacement (FIFO, LRU)."""

from __future__ import annotations

from collections import deque
from typing import Any


OS_MODES: list[dict[str, Any]] = [
    {
        "id": "cpu_scheduling",
        "name": "CPU Zamanlama (Scheduling)",
        "category": "FCFS · SJF · Round Robin",
        "description": "Süreçlerin (P1–P4) işlemci zamanını nasıl paylaştığını Gantt şeması, Hazır Kuyruğu ve Ortalama Bekleme Süresi ile adım adım izleyin.",
    },
    {
        "id": "page_replacement",
        "name": "Sayfalama (FIFO / LRU)",
        "category": "Sanal Bellek & Page Fault",
        "description": "Fiziksel RAM çerçeveleri dolduğunda hangi sayfanın çıkarılacağını (FIFO vs. LRU) ve Page Fault / Hit oranlarını karşılaştırın.",
    },
]

DEFAULT_PROCESSES: list[dict[str, Any]] = [
    {"pid": "P1", "arrival": 0, "burst": 5, "color": "#38bdf8"},
    {"pid": "P2", "arrival": 1, "burst": 3, "color": "#10b981"},
    {"pid": "P3", "arrival": 2, "burst": 6, "color": "#f59e0b"},
    {"pid": "P4", "arrival": 3, "burst": 2, "color": "#a855f7"},
]

DEFAULT_REF_STRING: list[int] = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3]


def get_os_catalog() -> dict[str, Any]:
    """Return OS Lab modes and default workloads."""
    return {
        "modes": OS_MODES,
        "default_processes": DEFAULT_PROCESSES,
        "default_ref_string": DEFAULT_REF_STRING,
    }


def run_cpu_scheduling(algo: str = "fcfs", quantum: int = 2) -> dict[str, Any]:
    """Simulate FCFS, SJF (non-preemptive), or Round Robin and return step-by-step trace."""
    algo_l = algo.lower()
    q = max(1, min(6, int(quantum)))
    procs = [
        {
            **p,
            "remaining": p["burst"],
            "start": None,
            "finish": None,
            "waiting": 0,
            "turnaround": 0,
            "status": "future",
        }
        for p in DEFAULT_PROCESSES
    ]

    steps: list[dict[str, Any]] = []
    gantt: list[dict[str, Any]] = []
    t = 0
    done_count = 0
    n = len(procs)

    def snap(phase: str, explanation: str, running_pid: str | None = None, ready_pids: list[str] | None = None) -> None:
        finished = [p for p in procs if p["finish"] is not None]
        avg_wait = sum(p["waiting"] for p in finished) / len(finished) if finished else 0.0
        avg_turn = sum(p["turnaround"] for p in finished) / len(finished) if finished else 0.0

        steps.append({
            "phase": phase,
            "time": t,
            "running": running_pid,
            "ready_queue": list(ready_pids or []),
            "gantt": [dict(g) for g in gantt],
            "processes": [dict(p) for p in procs],
            "avg_wait": round(avg_wait, 2),
            "avg_turnaround": round(avg_turn, 2),
            "explanation": explanation,
            "variables": {
                "Algoritma": algo_l.upper() + (f" (q={q})" if algo_l == "rr" else ""),
                "Zaman (t)": str(t),
                "Çalışan": running_pid or "BOŞTA",
                "Hazır Kuyruğu": ", ".join(ready_pids or []) or "BOŞ",
                "Ort. Bekleme": f"{avg_wait:.2f}",
                "Ort. Dönüş": f"{avg_turn:.2f}",
            },
        })

    snap(
        "init",
        f"{algo_l.upper()} zamanlayıcı hazırlandı ({n} süreç" + (f", Quantum = {q}" if algo_l == "rr" else "") + ").",
    )

    if algo_l in ("fcfs", "sjf"):
        while done_count < n:
            for p in procs:
                if p["finish"] is None and p["arrival"] <= t:
                    p["status"] = "ready"
            ready = [p for p in procs if p["finish"] is None and p["arrival"] <= t]
            if not ready:
                t += 1
                continue

            if algo_l == "fcfs":
                ready.sort(key=lambda p: (p["arrival"], p["pid"]))
            else:
                ready.sort(key=lambda p: (p["burst"], p["arrival"], p["pid"]))

            cur = ready[0]
            other_ready = [p["pid"] for p in ready[1:]]
            cur["status"] = "running"
            if cur["start"] is None:
                cur["start"] = t
            start_t = t
            t += cur["remaining"]
            cur["remaining"] = 0
            cur["finish"] = t
            cur["turnaround"] = cur["finish"] - cur["arrival"]
            cur["waiting"] = cur["turnaround"] - cur["burst"]
            cur["status"] = "done"
            done_count += 1

            gantt.append({
                "pid": cur["pid"],
                "start": start_t,
                "end": t,
                "color": cur["color"],
            })

            for p in procs:
                if p["finish"] is None and p["arrival"] <= t:
                    p["status"] = "ready"

            reason = "en erken gelen süreç" if algo_l == "fcfs" else f"en kısa çalışma süreli ({cur['burst']} br) süreç"
            snap(
                "execute",
                f"t={start_t}→{t}: {cur['pid']} ({reason}) çalıştı ve tamamlandı. Bekleme = {cur['waiting']}, Dönüş = {cur['turnaround']}.",
                running_pid=cur["pid"],
                ready_pids=other_ready,
            )

    elif algo_l == "rr":
        rq: deque[dict[str, Any]] = deque()
        enqueued: set[str] = set()

        def admit(up_to_t: int) -> None:
            for p in sorted(procs, key=lambda x: (x["arrival"], x["pid"])):
                if p["pid"] not in enqueued and p["arrival"] <= up_to_t:
                    p["status"] = "ready"
                    rq.append(p)
                    enqueued.add(p["pid"])

        admit(t)
        while done_count < n:
            if not rq:
                t += 1
                admit(t)
                continue

            cur = rq.popleft()
            cur["status"] = "running"
            if cur["start"] is None:
                cur["start"] = t
            run_for = min(q, cur["remaining"])
            start_t = t
            t += run_for
            cur["remaining"] -= run_for

            gantt.append({
                "pid": cur["pid"],
                "start": start_t,
                "end": t,
                "color": cur["color"],
            })

            admit(t)

            if cur["remaining"] == 0:
                cur["finish"] = t
                cur["turnaround"] = cur["finish"] - cur["arrival"]
                cur["waiting"] = cur["turnaround"] - cur["burst"]
                cur["status"] = "done"
                done_count += 1
                msg = f"t={start_t}→{t}: {cur['pid']} son {run_for} br çalıştı ve BİTTİ (Bekleme={cur['waiting']})."
            else:
                cur["status"] = "ready"
                rq.append(cur)
                msg = f"t={start_t}→{t}: {cur['pid']} quantum ({run_for} br) kullandı, kalan={cur['remaining']} → kuyruğun sonuna alındı."

            snap(
                "execute",
                msg,
                running_pid=cur["pid"],
                ready_pids=[p["pid"] for p in rq],
            )
    else:
        raise ValueError(f"Bilinmeyen zamanlama algoritması: {algo}")

    avg_w = round(sum(p["waiting"] for p in procs) / n, 2)
    avg_t = round(sum(p["turnaround"] for p in procs) / n, 2)
    snap(
        "done",
        f"Tamamlandı! Ortalama Bekleme Süresi = {avg_w}, Ortalama Dönüş Süresi = {avg_t}.",
    )

    return {
        "algo": algo_l,
        "quantum": q,
        "total_time": t,
        "avg_wait": avg_w,
        "avg_turnaround": avg_t,
        "steps": steps,
    }


def run_page_replacement(
    policy: str = "lru",
    frame_count: int = 3,
    ref_string: list[int] | None = None,
) -> dict[str, Any]:
    """Simulate FIFO or LRU Page Replacement and return step-by-step RAM frame trace."""
    pol = policy.lower()
    if pol not in ("fifo", "lru"):
        raise ValueError(f"Bilinmeyen sayfalama politikası: {policy}")

    num_frames = max(2, min(4, int(frame_count)))
    refs = [int(x) for x in (ref_string if ref_string else DEFAULT_REF_STRING)][:20]

    frames: list[int | None] = [None] * num_frames
    fifo_order: deque[int] = deque()  # frame indices in load order
    last_used: dict[int, int] = {}  # frame index -> step index

    faults = 0
    hits = 0
    history: list[str] = []  # "hit" | "fault" per processed ref
    steps: list[dict[str, Any]] = []

    def snap(
        phase: str,
        ref_idx: int,
        explanation: str,
        active_frame: int | None = None,
        evicted: int | None = None,
    ) -> None:
        total_done = hits + faults
        hit_rate = round((hits / total_done) * 100, 1) if total_done > 0 else 0.0
        steps.append({
            "phase": phase,
            "ref_idx": ref_idx,
            "current_page": refs[ref_idx] if 0 <= ref_idx < len(refs) else None,
            "frames": list(frames),
            "active_frame": active_frame,
            "evicted": evicted,
            "history": list(history),
            "faults": faults,
            "hits": hits,
            "hit_rate": hit_rate,
            "explanation": explanation,
            "variables": {
                "Politika": pol.upper(),
                "Çerçeve Sayısı": str(num_frames),
                "Page Fault": str(faults),
                "Page Hit": str(hits),
                "Hit Oranı": f"%{hit_rate}",
                "Çıkarılan Sayfa": str(evicted) if evicted is not None else "—",
            },
        })

    snap(
        "init",
        -1,
        f"{pol.upper()} Sayfalama başlatıldı ({num_frames} RAM çerçevesi, {len(refs)} sayfa isteği).",
    )

    for idx, page in enumerate(refs):
        if page in frames:
            f_idx = frames.index(page)
            hits += 1
            history.append("hit")
            last_used[f_idx] = idx
            snap(
                "found",
                idx,
                f"PAGE HIT! Sayfa {page} zaten Frame {f_idx} içinde bulunuyor (disk erişimi gerekmedi).",
                active_frame=f_idx,
            )
        else:
            faults += 1
            history.append("fault")
            evicted_page: int | None = None
            if None in frames:
                f_idx = frames.index(None)
                frames[f_idx] = page
                fifo_order.append(f_idx)
                last_used[f_idx] = idx
                msg = f"PAGE FAULT! Sayfa {page} boş olan Frame {f_idx} çerçevesine yüklendi."
            else:
                if pol == "fifo":
                    f_idx = fifo_order.popleft()
                    evicted_page = frames[f_idx]
                    frames[f_idx] = page
                    fifo_order.append(f_idx)
                    msg = f"PAGE FAULT (FIFO)! En eski yüklenen Sayfa {evicted_page} (Frame {f_idx}) çıkarıldı → Sayfa {page} yüklendi."
                else:
                    # LRU: frame index with smallest last_used timestamp
                    f_idx = min(range(num_frames), key=lambda i: last_used.get(i, -1))
                    evicted_page = frames[f_idx]
                    frames[f_idx] = page
                    last_used[f_idx] = idx
                    msg = f"PAGE FAULT (LRU)! En uzun süredir kullanılmayan Sayfa {evicted_page} (Frame {f_idx}) çıkarıldı → Sayfa {page} yüklendi."

            snap(
                "error",
                idx,
                msg,
                active_frame=f_idx,
                evicted=evicted_page,
            )

    hit_rate = round((hits / len(refs)) * 100, 1) if refs else 0.0
    snap(
        "done",
        len(refs) - 1,
        f"Tamamlandı! Toplam {faults} Page Fault, {hits} Page Hit (Hit Oranı: %{hit_rate}).",
    )

    return {
        "policy": pol,
        "frame_count": num_frames,
        "ref_string": refs,
        "faults": faults,
        "hits": hits,
        "hit_rate": hit_rate,
        "steps": steps,
    }
