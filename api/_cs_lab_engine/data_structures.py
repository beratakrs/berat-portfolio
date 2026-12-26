"""Interactive Data Structures engine (Linked List, Stack, Queue) with C/Python/Pseudocode mapping."""

from __future__ import annotations

from typing import Any

MAX_NODES = 8


DS_CATALOG: dict[str, dict[str, Any]] = {
    "linked_list": {
        "id": "linked_list",
        "name": "Bağlı Liste (Linked List)",
        "category": "Heap & Pointer",
        "complexity": "Ekleme O(1) / Arama O(n)",
        "description": "Her düğüm Heap üzerinde bağımsız bir adreste yaşar ve bir sonraki düğümün adresini (next pointer) tutar.",
        "initial_values": [14, 27, 42],
        "operations": [
            {"id": "push_front", "label": "Başa Ekle", "needs_value": True, "variant": "primary"},
            {"id": "append", "label": "Sona Ekle", "needs_value": True, "variant": "ghost"},
            {"id": "pop_front", "label": "Baştan Sil", "needs_value": False, "variant": "danger"},
            {"id": "search", "label": "Ara", "needs_value": True, "variant": "ghost"},
        ],
    },
    "stack": {
        "id": "stack",
        "name": "Yığın (Stack — LIFO)",
        "category": "Son Giren İlk Çıkar",
        "complexity": "Push / Pop / Peek: O(1)",
        "description": "Elemanlar yalnızca en üstten (TOP) eklenir ve çıkarılır. Fonksiyon çağrıları (Call Stack) ve geri alma (Undo) mekanizmalarının temelidir.",
        "initial_values": [10, 25, 40],
        "operations": [
            {"id": "push", "label": "Push", "needs_value": True, "variant": "primary"},
            {"id": "pop", "label": "Pop", "needs_value": False, "variant": "danger"},
            {"id": "peek", "label": "Peek", "needs_value": False, "variant": "ghost"},
        ],
    },
    "queue": {
        "id": "queue",
        "name": "Kuyruk (Queue — FIFO)",
        "category": "İlk Giren İlk Çıkar",
        "complexity": "Enqueue / Dequeue: O(1)",
        "description": "Yeni elemanlar arkadan (REAR) girer, önden (FRONT) çıkar. İşletim sistemi görev kuyrukları ve BFS algoritmasının temelidir.",
        "initial_values": [8, 19, 33],
        "operations": [
            {"id": "enqueue", "label": "Enqueue", "needs_value": True, "variant": "primary"},
            {"id": "dequeue", "label": "Dequeue", "needs_value": False, "variant": "danger"},
            {"id": "peek", "label": "Peek", "needs_value": False, "variant": "ghost"},
        ],
    },
}


OP_CODE: dict[str, dict[str, Any]] = {
    "linked_list:init": {
        "c": [
            "typedef struct Node {",
            "    int data;",
            "    struct Node *next;",
            "} Node;",
            "Node *head = init_list();",
        ],
        "python": [
            "class Node:",
            "    def __init__(self, data, next=None):",
            "        self.data = data",
            "        self.next = next",
            "head = init_list()",
        ],
        "pseudocode": [
            "RECORD Node { data, next }",
            "head ← InitList([14, 27, 42])",
        ],
        "active": {"c": 5, "python": 5, "pseudocode": 2},
    },
    "linked_list:push_front": {
        "c": [
            "Node *n = malloc(sizeof(Node));",
            "n->data = val;",
            "n->next = head;",
            "head = n; // O(1)",
        ],
        "python": [
            "new_node = Node(val)",
            "new_node.next = head",
            "head = new_node  # O(1)",
        ],
        "pseudocode": [
            "n ← AllocateNode(val)",
            "n.next ← head",
            "head ← n",
        ],
        "active": {"c": 4, "python": 3, "pseudocode": 3},
    },
    "linked_list:append": {
        "c": [
            "Node *n = malloc(sizeof(Node));",
            "n->data = val; n->next = NULL;",
            "Node *cur = head;",
            "while (cur->next != NULL) cur = cur->next;",
            "cur->next = n; // O(n)",
        ],
        "python": [
            "new_node = Node(val, None)",
            "cur = head",
            "while cur.next is not None:",
            "    cur = cur.next",
            "cur.next = new_node  # O(n)",
        ],
        "pseudocode": [
            "n ← AllocateNode(val, NULL)",
            "cur ← head",
            "WHILE cur.next ≠ NULL DO cur ← cur.next",
            "cur.next ← n",
        ],
        "active": {"c": 5, "python": 5, "pseudocode": 4},
    },
    "linked_list:pop_front": {
        "c": [
            "if (head == NULL) return;",
            "Node *tmp = head;",
            "head = head->next;",
            "free(tmp); // Bellek iade edilir",
        ],
        "python": [
            "if head is None: return",
            "removed = head.data",
            "head = head.next  # GC eski düğümü temizler",
        ],
        "pseudocode": [
            "IF head = NULL THEN RETURN",
            "tmp ← head",
            "head ← head.next",
            "FREE(tmp)",
        ],
        "active": {"c": 4, "python": 3, "pseudocode": 4},
    },
    "linked_list:search": {
        "c": [
            "Node *cur = head;",
            "while (cur != NULL) {",
            "    if (cur->data == target) return cur;",
            "    cur = cur->next;",
            "}",
            "return NULL;",
        ],
        "python": [
            "cur = head",
            "while cur is not None:",
            "    if cur.data == target: return cur",
            "    cur = cur.next",
            "return None",
        ],
        "pseudocode": [
            "cur ← head",
            "WHILE cur ≠ NULL DO",
            "    IF cur.data = target THEN RETURN cur",
            "    cur ← cur.next",
            "RETURN NULL",
        ],
        "active": {"c": 3, "python": 3, "pseudocode": 3},
    },
    "stack:init": {
        "c": [
            "int stack[MAX];",
            "int top = -1;",
            "// LIFO: Son giren ilk çıkar",
        ],
        "python": [
            "stack = [10, 25, 40]",
            "# LIFO: list.append() ve list.pop() O(1)",
        ],
        "pseudocode": [
            "stack ← [10, 25, 40]",
            "top ← len(stack) - 1",
        ],
        "active": {"c": 2, "python": 1, "pseudocode": 2},
    },
    "stack:push": {
        "c": [
            "if (top == MAX - 1) return OVERFLOW;",
            "stack[++top] = val; // O(1)",
        ],
        "python": [
            "stack.append(val)  # O(1) amortize",
        ],
        "pseudocode": [
            "top ← top + 1",
            "stack[top] ← val",
        ],
        "active": {"c": 2, "python": 1, "pseudocode": 2},
    },
    "stack:pop": {
        "c": [
            "if (top == -1) return UNDERFLOW;",
            "int val = stack[top--]; // O(1)",
        ],
        "python": [
            "if not stack: raise IndexError()",
            "val = stack.pop()  # O(1)",
        ],
        "pseudocode": [
            "IF top < 0 THEN ERROR Underflow",
            "val ← stack[top]; top ← top - 1",
        ],
        "active": {"c": 2, "python": 2, "pseudocode": 2},
    },
    "stack:peek": {
        "c": [
            "if (top == -1) return EMPTY;",
            "return stack[top]; // Silmeden oku O(1)",
        ],
        "python": [
            "return stack[-1]  # En üstteki eleman O(1)",
        ],
        "pseudocode": [
            "RETURN stack[top]",
        ],
        "active": {"c": 2, "python": 1, "pseudocode": 1},
    },
    "queue:init": {
        "c": [
            "int queue[MAX];",
            "int front = 0, rear = 2;",
            "// FIFO: İlk giren ilk çıkar",
        ],
        "python": [
            "from collections import deque",
            "q = deque([8, 19, 33])  # O(1) append/popleft",
        ],
        "pseudocode": [
            "queue ← [8, 19, 33]",
            "front ← 0; rear ← len(queue) - 1",
        ],
        "active": {"c": 2, "python": 2, "pseudocode": 2},
    },
    "queue:enqueue": {
        "c": [
            "Node *n = malloc(sizeof(Node));",
            "n->data = val; n->next = NULL;",
            "rear->next = n; rear = n; // O(1)",
        ],
        "python": [
            "q.append(val)  # Arkadan (REAR) ekle O(1)",
        ],
        "pseudocode": [
            "rear ← rear + 1",
            "queue[rear] ← val",
        ],
        "active": {"c": 3, "python": 1, "pseudocode": 2},
    },
    "queue:dequeue": {
        "c": [
            "if (front == NULL) return EMPTY;",
            "Node *tmp = front; front = front->next;",
            "free(tmp); // Önden (FRONT) çıkar O(1)",
        ],
        "python": [
            "val = q.popleft()  # Önden (FRONT) çıkar O(1)",
        ],
        "pseudocode": [
            "val ← queue[front]",
            "front ← front + 1",
        ],
        "active": {"c": 3, "python": 1, "pseudocode": 2},
    },
    "queue:peek": {
        "c": [
            "if (front == NULL) return EMPTY;",
            "return front->data; // O(1)",
        ],
        "python": [
            "return q[0]  # Sıradaki ilk eleman O(1)",
        ],
        "pseudocode": [
            "RETURN queue[front]",
        ],
        "active": {"c": 2, "python": 1, "pseudocode": 1},
    },
}


def _next_addr(existing: list[dict[str, Any]]) -> str:
    used = {item.get("addr", "") for item in existing}
    base = 0x55A010
    for step in range(64):
        cand = f"0x{base + step * 0x18:06X}"
        if cand not in used:
            return cand
    return f"0x{base + len(existing) * 0x18:06X}"


def _build_initial_nodes(ds_id: str) -> list[dict[str, Any]]:
    meta = DS_CATALOG[ds_id]
    nodes: list[dict[str, Any]] = []
    for v in meta["initial_values"]:
        nodes.append({"value": v, "addr": _next_addr(nodes), "highlight": "none"})
    return nodes


def _attach_pointers(nodes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for i, node in enumerate(nodes):
        next_addr = nodes[i + 1]["addr"] if i + 1 < len(nodes) else "NULL"
        out.append({
            "value": int(node["value"]),
            "addr": str(node["addr"]),
            "next": next_addr,
            "highlight": node.get("highlight", "none"),
        })
    return out


def get_ds_catalog() -> list[dict[str, Any]]:
    """Return metadata for all interactive data structures."""
    return list(DS_CATALOG.values())


def ds_operate(
    ds_id: str,
    op: str = "init",
    items: list[dict[str, Any]] | None = None,
    value: int | None = None,
) -> dict[str, Any]:
    """Execute a data structure operation and return updated nodes, code, and narration."""
    if ds_id not in DS_CATALOG:
        raise ValueError(f"Bilinmeyen veri yapısı: {ds_id}")

    # Normalize current items
    nodes: list[dict[str, Any]] = [
        {"value": int(it["value"]), "addr": str(it["addr"]), "highlight": "none"}
        for it in (items or [])
    ]

    val = 0 if value is None else int(value)
    explanation = ""
    phase = "done"
    last_op_label = op.upper()
    code_key = f"{ds_id}:{op}"

    if op == "init" or op == "reset":
        nodes = _build_initial_nodes(ds_id)
        code_key = f"{ds_id}:init"
        phase = "init"
        explanation = f"{DS_CATALOG[ds_id]['name']} başlangıç elemanlarıyla ({len(nodes)} düğüm) hazırlandı."
    elif ds_id == "linked_list":
        if op == "push_front":
            if len(nodes) >= MAX_NODES:
                return _pack(ds_id, nodes, code_key, "error", f"Maksimum düğüm sınırına ({MAX_NODES}) ulaşıldı.", last_op_label)
            new_addr = _next_addr(nodes)
            old_head = nodes[0]["addr"] if nodes else "NULL"
            nodes.insert(0, {"value": val, "addr": new_addr, "highlight": "created"})
            phase = "created"
            explanation = f"PUSH FRONT O(1): malloc() ile {new_addr} adresinde düğüm ({val}) oluşturuldu; next → {old_head}, head → {new_addr}."
        elif op == "append":
            if len(nodes) >= MAX_NODES:
                return _pack(ds_id, nodes, code_key, "error", f"Maksimum düğüm sınırına ({MAX_NODES}) ulaşıldı.", last_op_label)
            new_addr = _next_addr(nodes)
            for n in nodes:
                n["highlight"] = "visited"
            nodes.append({"value": val, "addr": new_addr, "highlight": "created"})
            phase = "created"
            explanation = f"APPEND O(n): {len(nodes) - 1} düğüm gezildi; son düğümün next işaretçisi yeni {new_addr} ({val}) düğümüne bağlandı."
        elif op == "pop_front":
            if not nodes:
                return _pack(ds_id, nodes, code_key, "error", "Liste boş (head == NULL), silinecek düğüm yok.", last_op_label)
            removed = nodes.pop(0)
            if nodes:
                nodes[0]["highlight"] = "active"
            phase = "deleted"
            new_head = nodes[0]["addr"] if nodes else "NULL"
            explanation = f"POP FRONT O(1): {removed['addr']} ({removed['value']}) düğümü free() edildi; yeni head → {new_head}."
        elif op == "search":
            found_idx = -1
            for idx, n in enumerate(nodes):
                if n["value"] == val:
                    n["highlight"] = "found"
                    found_idx = idx
                    break
                n["highlight"] = "visited"
            if found_idx >= 0:
                phase = "found"
                explanation = f"SEARCH O(n): {val} değeri {found_idx + 1}. adımda {nodes[found_idx]['addr']} adresinde bulundu!"
            else:
                phase = "not_found"
                explanation = f"SEARCH O(n): {len(nodes)} düğüm tarandı, {val} listede bulunamadı (return NULL)."
        else:
            raise ValueError(f"Desteklenmeyen Linked List işlemi: {op}")

    elif ds_id == "stack":
        if op == "push":
            if len(nodes) >= MAX_NODES:
                return _pack(ds_id, nodes, code_key, "error", f"Stack Overflow! Maksimum kapasite ({MAX_NODES}) doldu.", last_op_label)
            new_addr = _next_addr(nodes)
            nodes.append({"value": val, "addr": new_addr, "highlight": "created"})
            phase = "created"
            explanation = f"PUSH O(1): {val} değeri Stack'in en üstüne (TOP, indeks {len(nodes) - 1}) eklendi."
        elif op == "pop":
            if not nodes:
                return _pack(ds_id, nodes, code_key, "error", "Stack Underflow! Yığın boş, Pop yapılamaz.", last_op_label)
            removed = nodes.pop()
            if nodes:
                nodes[-1]["highlight"] = "active"
            phase = "deleted"
            explanation = f"POP O(1): En üstteki {removed['value']} değeri çıkarıldı. Yeni TOP indeksi: {len(nodes) - 1}."
        elif op == "peek":
            if not nodes:
                return _pack(ds_id, nodes, code_key, "error", "Yığın boş, Peek yapılacak eleman yok.", last_op_label)
            nodes[-1]["highlight"] = "found"
            phase = "found"
            explanation = f"PEEK O(1): Yığının en üstündeki (TOP) eleman = {nodes[-1]['value']} (silinmeden okundu)."
        else:
            raise ValueError(f"Desteklenmeyen Stack işlemi: {op}")

    elif ds_id == "queue":
        if op == "enqueue":
            if len(nodes) >= MAX_NODES:
                return _pack(ds_id, nodes, code_key, "error", f"Kuyruk dolu! Maksimum kapasite ({MAX_NODES}) aşıldı.", last_op_label)
            new_addr = _next_addr(nodes)
            nodes.append({"value": val, "addr": new_addr, "highlight": "created"})
            phase = "created"
            explanation = f"ENQUEUE O(1): {val} değeri kuyruğun arkasına (REAR, {new_addr}) eklendi."
        elif op == "dequeue":
            if not nodes:
                return _pack(ds_id, nodes, code_key, "error", "Kuyruk boş, Dequeue yapılacak eleman yok.", last_op_label)
            removed = nodes.pop(0)
            if nodes:
                nodes[0]["highlight"] = "active"
            phase = "deleted"
            explanation = f"DEQUEUE O(1): Kuyruğun önündeki (FRONT) {removed['value']} değeri çıkarıldı."
        elif op == "peek":
            if not nodes:
                return _pack(ds_id, nodes, code_key, "error", "Kuyruk boş, Peek yapılacak eleman yok.", last_op_label)
            nodes[0]["highlight"] = "found"
            phase = "found"
            explanation = f"PEEK O(1): Kuyruğun önündeki (FRONT) ilk eleman = {nodes[0]['value']}."
        else:
            raise ValueError(f"Desteklenmeyen Queue işlemi: {op}")

    return _pack(ds_id, nodes, code_key, phase, explanation, last_op_label)


def _pack(
    ds_id: str,
    nodes: list[dict[str, Any]],
    code_key: str,
    phase: str,
    explanation: str,
    last_op: str,
) -> dict[str, Any]:
    attached = _attach_pointers(nodes)
    code_entry = OP_CODE.get(code_key, OP_CODE[f"{ds_id}:init"])

    variables: dict[str, str] = {
        "Eleman Sayısı": f"{len(attached)} / {MAX_NODES}",
        "Son İşlem": last_op,
    }
    if ds_id == "linked_list":
        variables["head"] = attached[0]["addr"] if attached else "NULL"
        variables["tail"] = attached[-1]["addr"] if attached else "NULL"
    elif ds_id == "stack":
        variables["TOP İndeksi"] = str(len(attached) - 1)
        variables["TOP Değer"] = str(attached[-1]["value"]) if attached else "EMPTY"
    elif ds_id == "queue":
        variables["FRONT"] = str(attached[0]["value"]) if attached else "EMPTY"
        variables["REAR"] = str(attached[-1]["value"]) if attached else "EMPTY"

    return {
        "ds_id": ds_id,
        "phase": phase,
        "nodes": attached,
        "explanation": explanation,
        "code": {
            "c": code_entry["c"],
            "python": code_entry["python"],
            "pseudocode": code_entry["pseudocode"],
        },
        "active_lines": code_entry["active"],
        "variables": variables,
    }
