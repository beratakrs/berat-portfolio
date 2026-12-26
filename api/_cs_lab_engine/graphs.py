"""Step-by-step Graph (BFS, DFS, Dijkstra) & BST Traversal engine with C/Python/Pseudocode mapping."""

from __future__ import annotations

import heapq
from collections import deque
from typing import Any


# Fixed clean layout for 7-node weighted undirected graph
GRAPH_NODES: list[dict[str, Any]] = [
    {"id": "A", "label": "A", "x": 95, "y": 170},
    {"id": "B", "label": "B", "x": 235, "y": 75},
    {"id": "C", "label": "C", "x": 235, "y": 265},
    {"id": "D", "label": "D", "x": 385, "y": 75},
    {"id": "E", "label": "E", "x": 385, "y": 175},
    {"id": "F", "label": "F", "x": 385, "y": 270},
    {"id": "G", "label": "G", "x": 540, "y": 170},
]

GRAPH_EDGES: list[dict[str, Any]] = [
    {"u": "A", "v": "B", "w": 2},
    {"u": "A", "v": "C", "w": 5},
    {"u": "B", "v": "C", "w": 2},
    {"u": "B", "v": "D", "w": 4},
    {"u": "B", "v": "E", "w": 6},
    {"u": "C", "v": "E", "w": 3},
    {"u": "C", "v": "F", "w": 7},
    {"u": "D", "v": "G", "w": 3},
    {"u": "E", "v": "D", "w": 1},
    {"u": "E", "v": "F", "w": 2},
    {"u": "E", "v": "G", "w": 6},
    {"u": "F", "v": "G", "w": 2},
]

# Fixed clean layout for 7-node Binary Search Tree
BST_NODES: list[dict[str, Any]] = [
    {"id": "50", "label": "50", "val": 50, "x": 320, "y": 55, "left": "25", "right": "75"},
    {"id": "25", "label": "25", "val": 25, "x": 185, "y": 150, "left": "12", "right": "37"},
    {"id": "75", "label": "75", "val": 75, "x": 455, "y": 150, "left": "62", "right": "88"},
    {"id": "12", "label": "12", "val": 12, "x": 115, "y": 250, "left": None, "right": None},
    {"id": "37", "label": "37", "val": 37, "x": 255, "y": 250, "left": None, "right": None},
    {"id": "62", "label": "62", "val": 62, "x": 385, "y": 250, "left": None, "right": None},
    {"id": "88", "label": "88", "val": 88, "x": 525, "y": 250, "left": None, "right": None},
]

BST_EDGES: list[dict[str, Any]] = [
    {"u": "50", "v": "25", "w": None},
    {"u": "50", "v": "75", "w": None},
    {"u": "25", "v": "12", "w": None},
    {"u": "25", "v": "37", "w": None},
    {"u": "75", "v": "62", "w": None},
    {"u": "75", "v": "88", "w": None},
]


GRAPH_CATALOG: dict[str, dict[str, Any]] = {
    "bfs": {
        "id": "bfs",
        "name": "BFS (Genişlik Öncelikli)",
        "category": "Graf Arama",
        "time_complexity": "O(V + E)",
        "space_complexity": "O(V) Queue",
        "supports_start": True,
        "description": "Kuyruk (FIFO) kullanarak başlangıç düğümünden dalga dalga (seviye seviye) tüm komşuları keşfeder. Ağırlıksız graflarda en kısa yolu garanti eder.",
        "code": {
            "c": [
                "void bfs(Graph *g, int start) {",
                "    enqueue(&q, start); visited[start] = 1;",
                "    while (!is_empty(&q)) {",
                "        int u = dequeue(&q);",
                "        for (int v : adj[u]) {",
                "            if (!visited[v]) {",
                "                visited[v] = 1; enqueue(&q, v);",
                "            }",
                "        }",
                "    }",
                "}",
            ],
            "python": [
                "def bfs(adj, start):",
                "    q = deque([start]); visited = {start}",
                "    while q:",
                "        u = q.popleft()",
                "        for v in adj[u]:",
                "            if v not in visited:",
                "                visited.add(v); q.append(v)",
            ],
            "pseudocode": [
                "PROCEDURE BFS(G, start)",
                "    Enqueue(Q, start); visited[start] ← TRUE",
                "    WHILE Q ≠ ∅ DO",
                "        u ← Dequeue(Q)",
                "        FOR EACH v ∈ Adj[u] DO",
                "            IF NOT visited[v] THEN",
                "                visited[v] ← TRUE; Enqueue(Q, v)",
                "            END IF",
                "        END FOR",
                "    END WHILE",
                "END PROCEDURE",
            ],
        },
    },
    "dfs": {
        "id": "dfs",
        "name": "DFS (Derinlik Öncelikli)",
        "category": "Graf Arama",
        "time_complexity": "O(V + E)",
        "space_complexity": "O(V) Stack",
        "supports_start": True,
        "description": "Yığın (LIFO) mantığıyla gidebildiği kadar derine iner, çıkmaza ulaştığında geri sararak (backtrack) diğer dalları keşfeder.",
        "code": {
            "c": [
                "void dfs(Graph *g, int start) {",
                "    push(&st, start);",
                "    while (!is_empty(&st)) {",
                "        int u = pop(&st);",
                "        if (visited[u]) continue;",
                "        visited[u] = 1;",
                "        for (int v : adj[u]) {",
                "            if (!visited[v]) push(&st, v);",
                "        }",
                "    }",
                "}",
            ],
            "python": [
                "def dfs(adj, start):",
                "    stack = [start]; visited = set()",
                "    while stack:",
                "        u = stack.pop()",
                "        if u in visited: continue",
                "        visited.add(u)",
                "        for v in reversed(adj[u]):",
                "            if v not in visited: stack.append(v)",
            ],
            "pseudocode": [
                "PROCEDURE DFS(G, start)",
                "    Push(S, start)",
                "    WHILE S ≠ ∅ DO",
                "        u ← Pop(S)",
                "        IF visited[u] THEN CONTINUE",
                "        visited[u] ← TRUE",
                "        FOR EACH v ∈ Adj[u] DO",
                "            IF NOT visited[v] THEN Push(S, v)",
                "        END FOR",
                "    END WHILE",
                "END PROCEDURE",
            ],
        },
    },
    "dijkstra": {
        "id": "dijkstra",
        "name": "Dijkstra En Kısa Yol",
        "category": "Ağırlıklı Graf",
        "time_complexity": "O((V+E) log V)",
        "space_complexity": "O(V) Heap",
        "supports_start": True,
        "description": "Negatif olmayan ağırlıklı graflarda öncelik kuyruğu (Min-Heap) kullanarak başlangıçtan tüm düğümlere en kısa mesafeyi gevşetme (relaxation) ile bulur.",
        "code": {
            "c": [
                "void dijkstra(Graph *g, int start) {",
                "    dist[start] = 0; pq_push(0, start);",
                "    while (!pq_empty()) {",
                "        int u = pq_pop_min();",
                "        for (Edge e : adj[u]) {",
                "            if (dist[u] + e.w < dist[e.v]) {",
                "                dist[e.v] = dist[u] + e.w;",
                "                pq_push(dist[e.v], e.v);",
                "            }",
                "        }",
                "    }",
                "}",
            ],
            "python": [
                "def dijkstra(adj, start):",
                "    dist = {start: 0}; pq = [(0, start)]",
                "    while pq:",
                "        d, u = heapq.heappop(pq)",
                "        for v, w in adj[u]:",
                "            if d + w < dist[v]:",
                "                dist[v] = d + w",
                "                heapq.heappush(pq, (dist[v], v))",
            ],
            "pseudocode": [
                "PROCEDURE Dijkstra(G, start)",
                "    dist[start] ← 0; Push(PQ, (0, start))",
                "    WHILE PQ ≠ ∅ DO",
                "        (d, u) ← PopMin(PQ)",
                "        FOR EACH (v, w) ∈ Adj[u] DO",
                "            IF d + w < dist[v] THEN",
                "                dist[v] ← d + w; Push(PQ, (dist[v], v))",
                "            END IF",
                "        END FOR",
                "    END WHILE",
                "END PROCEDURE",
            ],
        },
    },
    "bst_inorder": {
        "id": "bst_inorder",
        "name": "BST Inorder Dolaşma",
        "category": "İkili Arama Ağacı",
        "time_complexity": "O(n)",
        "space_complexity": "O(h) Stack",
        "supports_start": False,
        "description": "İkili Arama Ağacında (Sol < Kök < Sağ) Inorder (Sol → Kök → Sağ) dolaşması tüm elemanları otomatik olarak küçükten büyüğe sıralı üretir.",
        "code": {
            "c": [
                "void inorder(Node *root) {",
                "    if (root == NULL) return;",
                "    inorder(root->left);",
                "    visit(root->val);",
                "    inorder(root->right);",
                "}",
            ],
            "python": [
                "def inorder(node):",
                "    if node is None: return",
                "    inorder(node.left)",
                "    visit(node.val)",
                "    inorder(node.right)",
            ],
            "pseudocode": [
                "PROCEDURE Inorder(node)",
                "    IF node = NULL THEN RETURN",
                "    Inorder(node.left)",
                "    VISIT(node.val)",
                "    Inorder(node.right)",
                "END PROCEDURE",
            ],
        },
    },
}


def _build_adj() -> dict[str, list[tuple[str, int]]]:
    adj: dict[str, list[tuple[str, int]]] = {n["id"]: [] for n in GRAPH_NODES}
    for e in GRAPH_EDGES:
        adj[e["u"]].append((e["v"], e["w"]))
        adj[e["v"]].append((e["u"], e["w"]))
    for k in adj:
        adj[k].sort(key=lambda x: x[0])
    return adj


def _edge_key(u: str, v: str) -> str:
    return f"{u}-{v}" if u < v else f"{v}-{u}"


def get_graph_catalog() -> list[dict[str, Any]]:
    """Return metadata and code listings for all Graph & BST algorithms."""
    return list(GRAPH_CATALOG.values())


def _trace_bfs(start: str) -> dict[str, Any]:
    adj = _build_adj()
    steps: list[dict[str, Any]] = []
    q: deque[str] = deque([start])
    visited: set[str] = {start}
    settled: set[str] = set()
    order: list[str] = []
    tree_edges: set[str] = set()

    def snap(phase: str, lines: dict[str, int], explanation: str, current: str | None = None, active_edge: str | None = None) -> None:
        steps.append({
            "phase": phase,
            "lines": lines,
            "explanation": explanation,
            "current": current,
            "visited": sorted(settled),
            "frontier": list(q),
            "frontier_label": "Kuyruk (Queue — FIFO)",
            "active_edge": active_edge,
            "tree_edges": sorted(tree_edges),
            "distances": {},
            "order": list(order),
            "variables": {
                "Başlangıç": start,
                "Aktif Düğüm": current or "—",
                "Kuyruk": ", ".join(q) if q else "BOŞ",
                "Ziyaret Sırası": " → ".join(order) if order else "—",
            },
        })

    snap(
        "init",
        {"c": 2, "python": 2, "pseudocode": 2},
        f"BFS başlatıldı: {start} düğümü kuyruğa (Queue) eklendi ve ziyaret edildi olarak işaretlendi.",
        current=start,
    )

    while q:
        u = q.popleft()
        settled.add(u)
        order.append(u)
        snap(
            "visit",
            {"c": 4, "python": 4, "pseudocode": 4},
            f"Dequeue: Kuyruğun önünden {u} çıkarıldı (#{len(order)}). Komşuları inceleniyor.",
            current=u,
        )
        for v, _ in adj[u]:
            ek = _edge_key(u, v)
            if v not in visited:
                visited.add(v)
                q.append(v)
                tree_edges.add(ek)
                snap(
                    "discover",
                    {"c": 7, "python": 7, "pseudocode": 7},
                    f"Keşif: {u} → {v} komşusu ilk kez görüldü ve kuyruğa eklendi.",
                    current=u,
                    active_edge=ek,
                )

    snap(
        "done",
        {"c": 11, "python": 7, "pseudocode": 11},
        f"BFS tamamlandı! Ziyaret sırası: {' → '.join(order)}.",
    )

    return {
        "algo_id": "bfs",
        "start": start,
        "is_tree": False,
        "weighted": False,
        "nodes": GRAPH_NODES,
        "edges": GRAPH_EDGES,
        "steps": steps,
    }


def _trace_dfs(start: str) -> dict[str, Any]:
    adj = _build_adj()
    steps: list[dict[str, Any]] = []
    stack: list[tuple[str, str | None]] = [(start, None)]
    visited: set[str] = set()
    order: list[str] = []
    tree_edges: set[str] = set()

    def snap(phase: str, lines: dict[str, int], explanation: str, current: str | None = None, active_edge: str | None = None) -> None:
        stack_labels = [item[0] for item in stack]
        steps.append({
            "phase": phase,
            "lines": lines,
            "explanation": explanation,
            "current": current,
            "visited": sorted(visited),
            "frontier": stack_labels,
            "frontier_label": "Yığın (Stack — LIFO)",
            "active_edge": active_edge,
            "tree_edges": sorted(tree_edges),
            "distances": {},
            "order": list(order),
            "variables": {
                "Başlangıç": start,
                "Aktif Düğüm": current or "—",
                "Yığın (Stack)": ", ".join(stack_labels) if stack_labels else "BOŞ",
                "Ziyaret Sırası": " → ".join(order) if order else "—",
            },
        })

    snap(
        "init",
        {"c": 2, "python": 2, "pseudocode": 2},
        f"DFS başlatıldı: {start} düğümü yığına (Stack) itildi.",
        current=start,
    )

    while stack:
        u, parent = stack.pop()
        if u in visited:
            continue
        visited.add(u)
        order.append(u)
        ek = _edge_key(parent, u) if parent else None
        if ek:
            tree_edges.add(ek)
        snap(
            "visit",
            {"c": 6, "python": 6, "pseudocode": 6},
            f"Pop & Ziyaret: {u} yığından alındı ve ziyaret edildi (#{len(order)}).",
            current=u,
            active_edge=ek,
        )
        unvisited_neighbors = [v for v, _ in reversed(adj[u]) if v not in visited]
        if unvisited_neighbors:
            for v in unvisited_neighbors:
                stack.append((v, u))
            snap(
                "discover",
                {"c": 8, "python": 8, "pseudocode": 8},
                f"{u} düğümünün ziyaret edilmemiş komşuları ({', '.join(reversed(unvisited_neighbors))}) yığına eklendi.",
                current=u,
            )

    snap(
        "done",
        {"c": 11, "python": 8, "pseudocode": 11},
        f"DFS tamamlandı! Ziyaret sırası: {' → '.join(order)}.",
    )

    return {
        "algo_id": "dfs",
        "start": start,
        "is_tree": False,
        "weighted": False,
        "nodes": GRAPH_NODES,
        "edges": GRAPH_EDGES,
        "steps": steps,
    }


def _trace_dijkstra(start: str) -> dict[str, Any]:
    adj = _build_adj()
    steps: list[dict[str, Any]] = []
    INF = 9999
    dist: dict[str, int] = {n["id"]: INF for n in GRAPH_NODES}
    parent: dict[str, str | None] = {n["id"]: None for n in GRAPH_NODES}
    dist[start] = 0
    pq: list[tuple[int, str]] = [(0, start)]
    settled: set[str] = set()
    order: list[str] = []

    def current_tree_edges() -> list[str]:
        edges = []
        for node_id, p in parent.items():
            if p is not None:
                edges.append(_edge_key(p, node_id))
        return sorted(edges)

    def dist_display() -> dict[str, str]:
        return {k: ("∞" if v >= INF else str(v)) for k, v in dist.items()}

    def snap(phase: str, lines: dict[str, int], explanation: str, current: str | None = None, active_edge: str | None = None) -> None:
        pq_sorted = [f"{n}:{d}" for d, n in sorted(pq) if n not in settled]
        steps.append({
            "phase": phase,
            "lines": lines,
            "explanation": explanation,
            "current": current,
            "visited": sorted(settled),
            "frontier": pq_sorted,
            "frontier_label": "Öncelik Kuyruğu (Min-Heap)",
            "active_edge": active_edge,
            "tree_edges": current_tree_edges(),
            "distances": dist_display(),
            "order": list(order),
            "variables": {
                "Başlangıç": start,
                "Aktif Düğüm": f"{current} (d={dist[current]})" if current else "—",
                "Min-Heap": ", ".join(pq_sorted) if pq_sorted else "BOŞ",
                "Kesinleşenler": ", ".join(order) if order else "—",
            },
        })

    snap(
        "init",
        {"c": 2, "python": 2, "pseudocode": 2},
        f"Dijkstra başlatıldı: dist[{start}] = 0, diğer tüm düğümler ∞ olarak ayarlandı.",
        current=start,
    )

    while pq:
        d, u = heapq.heappop(pq)
        if u in settled:
            continue
        settled.add(u)
        order.append(u)
        snap(
            "visit",
            {"c": 4, "python": 4, "pseudocode": 4},
            f"PopMin: En küçük mesafeli {u} (dist = {d}) seçildi ve en kısa yolu kesinleşti.",
            current=u,
        )
        for v, w in adj[u]:
            if v in settled:
                continue
            ek = _edge_key(u, v)
            cand = d + w
            if cand < dist[v]:
                old_str = "∞" if dist[v] >= INF else str(dist[v])
                dist[v] = cand
                parent[v] = u
                heapq.heappush(pq, (cand, v))
                snap(
                    "relax",
                    {"c": 7, "python": 7, "pseudocode": 7},
                    f"Gevşetme (Relax): {u} → {v} (ağırlık {w}): {d} + {w} = {cand} < {old_str} → dist[{v}] = {cand} güncellendi!",
                    current=u,
                    active_edge=ek,
                )

    summary = ", ".join(f"{k}={v}" for k, v in dist_display().items())
    snap(
        "done",
        {"c": 12, "python": 8, "pseudocode": 11},
        f"Dijkstra tamamlandı! {start} düğümünden en kısa mesafeler: {summary}.",
    )

    return {
        "algo_id": "dijkstra",
        "start": start,
        "is_tree": False,
        "weighted": True,
        "nodes": GRAPH_NODES,
        "edges": GRAPH_EDGES,
        "steps": steps,
    }


def _trace_bst_inorder() -> dict[str, Any]:
    node_map = {n["id"]: n for n in BST_NODES}
    steps: list[dict[str, Any]] = []
    visited: set[str] = set()
    order: list[str] = []
    tree_edges: set[str] = set()

    def snap(phase: str, lines: dict[str, int], explanation: str, current: str | None = None, active_edge: str | None = None) -> None:
        steps.append({
            "phase": phase,
            "lines": lines,
            "explanation": explanation,
            "current": current,
            "visited": sorted(visited),
            "frontier": list(order),
            "frontier_label": "Inorder Çıktı (Sıralı)",
            "active_edge": active_edge,
            "tree_edges": sorted(tree_edges),
            "distances": {},
            "order": list(order),
            "variables": {
                "Aktif Düğüm": current or "—",
                "Ziyaret Sayısı": f"{len(order)} / {len(BST_NODES)}",
                "Sıralı Çıktı": ", ".join(order) if order else "—",
            },
        })

    snap(
        "init",
        {"c": 1, "python": 1, "pseudocode": 1},
        "BST Inorder (Sol → Kök → Sağ) dolaşması kök düğüm 50'den başlatıldı.",
        current="50",
    )

    def walk(nid: str | None, parent_id: str | None = None) -> None:
        if nid is None:
            return
        node = node_map[nid]
        if parent_id:
            ek = _edge_key(parent_id, nid)
            tree_edges.add(ek)
            snap(
                "discover",
                {"c": 3 if node["val"] < node_map[parent_id]["val"] else 5, "python": 3 if node["val"] < node_map[parent_id]["val"] else 5, "pseudocode": 3 if node["val"] < node_map[parent_id]["val"] else 5},
                f"{parent_id} düğümünden {'sol' if node['val'] < node_map[parent_id]['val'] else 'sağ'} alt düğüm {nid}'ye inildi.",
                current=nid,
                active_edge=ek,
            )
        walk(node["left"], nid)
        visited.add(nid)
        order.append(nid)
        snap(
            "visit",
            {"c": 4, "python": 4, "pseudocode": 4},
            f"VISIT: {nid} düğümü ziyaret edildi (#{len(order)}). Çıktı: [{', '.join(order)}].",
            current=nid,
        )
        walk(node["right"], nid)

    walk("50")

    snap(
        "done",
        {"c": 6, "python": 5, "pseudocode": 6},
        f"BST Inorder tamamlandı! Sıralı çıktı: {' → '.join(order)}.",
    )

    return {
        "algo_id": "bst_inorder",
        "start": "50",
        "is_tree": True,
        "weighted": False,
        "nodes": BST_NODES,
        "edges": BST_EDGES,
        "steps": steps,
    }


def run_graph_algorithm(algo_id: str, start: str = "A") -> dict[str, Any]:
    """Run a Graph or BST traversal algorithm and return a full step-by-step trace."""
    if algo_id not in GRAPH_CATALOG:
        raise ValueError(f"Bilinmeyen graf algoritması: {algo_id}")

    valid_starts = {n["id"] for n in GRAPH_NODES}
    start_node = start.upper() if start and start.upper() in valid_starts else "A"

    if algo_id == "bfs":
        return _trace_bfs(start_node)
    if algo_id == "dfs":
        return _trace_dfs(start_node)
    if algo_id == "dijkstra":
        return _trace_dijkstra(start_node)
    if algo_id == "bst_inorder":
        return _trace_bst_inorder()
    raise ValueError(f"Desteklenmeyen algoritma: {algo_id}")
