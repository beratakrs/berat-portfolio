"""Step-by-step memory model (Stack / Heap / Pointer) scenarios for C and Python."""

from __future__ import annotations

from typing import Any


MEMORY_SCENARIOS: list[dict[str, Any]] = [
    {
        "id": "c_pointer_basic",
        "title": "C: Pointer & Dereference",
        "language": "C",
        "badge": "Stack & Pointer",
        "summary": "Bir değişkenin bellek adresini pointer'a atama (&) ve işaretçi üzerinden dolaylı değer değiştirme (*p = 20).",
        "code": [
            "int main() {",
            "    int x = 10;",
            "    int *p = &x;",
            "    *p = 20;",
            "    int y = *p + 5;",
            "    return 0;",
            "}",
        ],
        "steps": [
            {
                "line": 1,
                "explanation": "main() fonksiyonu için Stack üzerinde yeni bir çerçeve (Stack Frame) oluşturuldu.",
                "stack": [],
                "heap": [],
                "pointers": [],
                "variables": {"frame": "main()"},
            },
            {
                "line": 2,
                "explanation": "Stack'te 0x7FFD0010 adresinde 4 byte yer ayrıldı ve x = 10 yazıldı.",
                "stack": [
                    {
                        "id": "stack_x",
                        "name": "x",
                        "type": "int",
                        "address": "0x7FFD0010",
                        "value": "10",
                        "highlight": "created",
                    }
                ],
                "heap": [],
                "pointers": [],
                "variables": {"x": "10", "&x": "0x7FFD0010"},
            },
            {
                "line": 3,
                "explanation": "Pointer p (0x7FFD0014) oluşturuldu ve değeri olarak x'in adresi (0x7FFD0010) atandı. p artık x'i işaret ediyor.",
                "stack": [
                    {
                        "id": "stack_x",
                        "name": "x",
                        "type": "int",
                        "address": "0x7FFD0010",
                        "value": "10",
                        "highlight": "target",
                    },
                    {
                        "id": "stack_p",
                        "name": "p",
                        "type": "int *",
                        "address": "0x7FFD0014",
                        "value": "0x7FFD0010",
                        "highlight": "created",
                    },
                ],
                "heap": [],
                "pointers": [
                    {"from": "stack_p", "to": "stack_x", "label": "p → &x", "active": True}
                ],
                "variables": {"x": "10", "p": "0x7FFD0010", "*p": "10"},
            },
            {
                "line": 4,
                "explanation": "*p = 20 (Dereference): p'nin gösterdiği 0x7FFD0010 adresine gidildi ve x'in değeri doğrudan 20 olarak güncellendi!",
                "stack": [
                    {
                        "id": "stack_x",
                        "name": "x",
                        "type": "int",
                        "address": "0x7FFD0010",
                        "value": "20",
                        "highlight": "mutated",
                    },
                    {
                        "id": "stack_p",
                        "name": "p",
                        "type": "int *",
                        "address": "0x7FFD0014",
                        "value": "0x7FFD0010",
                        "highlight": "active",
                    },
                ],
                "heap": [],
                "pointers": [
                    {"from": "stack_p", "to": "stack_x", "label": "*p = 20", "active": True}
                ],
                "variables": {"x": "20", "p": "0x7FFD0010", "*p": "20"},
            },
            {
                "line": 5,
                "explanation": "*p okundu (20), 5 eklendi ve Stack'te yeni y değişkenine (0x7FFD001C) 25 yazıldı.",
                "stack": [
                    {
                        "id": "stack_x",
                        "name": "x",
                        "type": "int",
                        "address": "0x7FFD0010",
                        "value": "20",
                        "highlight": "none",
                    },
                    {
                        "id": "stack_p",
                        "name": "p",
                        "type": "int *",
                        "address": "0x7FFD0014",
                        "value": "0x7FFD0010",
                        "highlight": "none",
                    },
                    {
                        "id": "stack_y",
                        "name": "y",
                        "type": "int",
                        "address": "0x7FFD001C",
                        "value": "25",
                        "highlight": "created",
                    },
                ],
                "heap": [],
                "pointers": [
                    {"from": "stack_p", "to": "stack_x", "label": "p → &x", "active": False}
                ],
                "variables": {"x": "20", "p": "0x7FFD0010", "*p": "20", "y": "25"},
            },
            {
                "line": 6,
                "explanation": "main() tamamlandı. Stack çerçevesi temizlenir (x, p, y otomatik serbest bırakılır).",
                "stack": [
                    {
                        "id": "stack_x",
                        "name": "x",
                        "type": "int",
                        "address": "0x7FFD0010",
                        "value": "20",
                        "highlight": "none",
                    },
                    {
                        "id": "stack_p",
                        "name": "p",
                        "type": "int *",
                        "address": "0x7FFD0014",
                        "value": "0x7FFD0010",
                        "highlight": "none",
                    },
                    {
                        "id": "stack_y",
                        "name": "y",
                        "type": "int",
                        "address": "0x7FFD001C",
                        "value": "25",
                        "highlight": "none",
                    },
                ],
                "heap": [],
                "pointers": [
                    {"from": "stack_p", "to": "stack_x", "label": "p → &x", "active": False}
                ],
                "variables": {"return": "0"},
            },
        ],
    },
    {
        "id": "python_list_ref_vs_copy",
        "title": "Python: Liste Referansı vs. Kopya",
        "language": "Python",
        "badge": "Reference & Heap",
        "summary": "Python'da b = a ifadesi listeyi kopyalamaz, aynı Heap nesnesine yeni bir referans bağlar. a.copy() ise yeni nesne üretir.",
        "code": [
            "a = [10, 20]",
            "b = a",
            "c = a.copy()",
            "b.append(30)",
            "print(a, b, c)",
        ],
        "steps": [
            {
                "line": 1,
                "explanation": "Heap'te [10, 20] listesi oluşturuldu (id: 0x10A0). Stack'teki 'a' ismi bu nesneye bağlandı.",
                "stack": [
                    {
                        "id": "py_a",
                        "name": "a",
                        "type": "ref",
                        "address": "frame:0",
                        "value": "→ 0x10A0",
                        "highlight": "created",
                    }
                ],
                "heap": [
                    {
                        "id": "heap_list1",
                        "name": "list",
                        "type": "PyListObject",
                        "address": "0x10A0",
                        "value": "[10, 20]",
                        "refcount": 1,
                        "highlight": "created",
                    }
                ],
                "pointers": [
                    {"from": "py_a", "to": "heap_list1", "label": "ref", "active": True}
                ],
                "variables": {"id(a)": "0x10A0", "a": "[10, 20]"},
            },
            {
                "line": 2,
                "explanation": "b = a: Yeni liste oluşturulmadı! 'b' de aynı 0x10A0 adresine bağlandı (Aliasing). Refcount = 2.",
                "stack": [
                    {
                        "id": "py_a",
                        "name": "a",
                        "type": "ref",
                        "address": "frame:0",
                        "value": "→ 0x10A0",
                        "highlight": "none",
                    },
                    {
                        "id": "py_b",
                        "name": "b",
                        "type": "ref",
                        "address": "frame:1",
                        "value": "→ 0x10A0",
                        "highlight": "created",
                    },
                ],
                "heap": [
                    {
                        "id": "heap_list1",
                        "name": "list",
                        "type": "PyListObject",
                        "address": "0x10A0",
                        "value": "[10, 20]",
                        "refcount": 2,
                        "highlight": "target",
                    }
                ],
                "pointers": [
                    {"from": "py_a", "to": "heap_list1", "label": "ref", "active": False},
                    {"from": "py_b", "to": "heap_list1", "label": "alias", "active": True},
                ],
                "variables": {"a is b": "True", "id(a)": "0x10A0", "id(b)": "0x10A0"},
            },
            {
                "line": 3,
                "explanation": "c = a.copy(): Heap'te 0x10E0 adresinde bağımsız yeni bir liste kopyası oluşturuldu.",
                "stack": [
                    {
                        "id": "py_a",
                        "name": "a",
                        "type": "ref",
                        "address": "frame:0",
                        "value": "→ 0x10A0",
                        "highlight": "none",
                    },
                    {
                        "id": "py_b",
                        "name": "b",
                        "type": "ref",
                        "address": "frame:1",
                        "value": "→ 0x10A0",
                        "highlight": "none",
                    },
                    {
                        "id": "py_c",
                        "name": "c",
                        "type": "ref",
                        "address": "frame:2",
                        "value": "→ 0x10E0",
                        "highlight": "created",
                    },
                ],
                "heap": [
                    {
                        "id": "heap_list1",
                        "name": "list",
                        "type": "PyListObject",
                        "address": "0x10A0",
                        "value": "[10, 20]",
                        "refcount": 2,
                        "highlight": "none",
                    },
                    {
                        "id": "heap_list2",
                        "name": "list (copy)",
                        "type": "PyListObject",
                        "address": "0x10E0",
                        "value": "[10, 20]",
                        "refcount": 1,
                        "highlight": "created",
                    },
                ],
                "pointers": [
                    {"from": "py_a", "to": "heap_list1", "label": "ref", "active": False},
                    {"from": "py_b", "to": "heap_list1", "label": "alias", "active": False},
                    {"from": "py_c", "to": "heap_list2", "label": "copy", "active": True},
                ],
                "variables": {"a is b": "True", "a is c": "False", "a == c": "True"},
            },
            {
                "line": 4,
                "explanation": "b.append(30): 0x10A0 nesnesi yerinde (in-place) değişti! Hem a hem b [10, 20, 30] görür; c etkilenmez.",
                "stack": [
                    {
                        "id": "py_a",
                        "name": "a",
                        "type": "ref",
                        "address": "frame:0",
                        "value": "→ 0x10A0",
                        "highlight": "active",
                    },
                    {
                        "id": "py_b",
                        "name": "b",
                        "type": "ref",
                        "address": "frame:1",
                        "value": "→ 0x10A0",
                        "highlight": "active",
                    },
                    {
                        "id": "py_c",
                        "name": "c",
                        "type": "ref",
                        "address": "frame:2",
                        "value": "→ 0x10E0",
                        "highlight": "none",
                    },
                ],
                "heap": [
                    {
                        "id": "heap_list1",
                        "name": "list",
                        "type": "PyListObject",
                        "address": "0x10A0",
                        "value": "[10, 20, 30]",
                        "refcount": 2,
                        "highlight": "mutated",
                    },
                    {
                        "id": "heap_list2",
                        "name": "list (copy)",
                        "type": "PyListObject",
                        "address": "0x10E0",
                        "value": "[10, 20]",
                        "refcount": 1,
                        "highlight": "none",
                    },
                ],
                "pointers": [
                    {"from": "py_a", "to": "heap_list1", "label": "etkilendi!", "active": True},
                    {"from": "py_b", "to": "heap_list1", "label": "append(30)", "active": True},
                    {"from": "py_c", "to": "heap_list2", "label": "bağımsız", "active": False},
                ],
                "variables": {"a": "[10, 20, 30]", "b": "[10, 20, 30]", "c": "[10, 20]"},
            },
            {
                "line": 5,
                "explanation": "Çıktı: [10, 20, 30] [10, 20, 30] [10, 20]. Referans paylaşımı ile kopya arasındaki fark netleşti.",
                "stack": [
                    {
                        "id": "py_a",
                        "name": "a",
                        "type": "ref",
                        "address": "frame:0",
                        "value": "→ 0x10A0",
                        "highlight": "none",
                    },
                    {
                        "id": "py_b",
                        "name": "b",
                        "type": "ref",
                        "address": "frame:1",
                        "value": "→ 0x10A0",
                        "highlight": "none",
                    },
                    {
                        "id": "py_c",
                        "name": "c",
                        "type": "ref",
                        "address": "frame:2",
                        "value": "→ 0x10E0",
                        "highlight": "none",
                    },
                ],
                "heap": [
                    {
                        "id": "heap_list1",
                        "name": "list",
                        "type": "PyListObject",
                        "address": "0x10A0",
                        "value": "[10, 20, 30]",
                        "refcount": 2,
                        "highlight": "none",
                    },
                    {
                        "id": "heap_list2",
                        "name": "list (copy)",
                        "type": "PyListObject",
                        "address": "0x10E0",
                        "value": "[10, 20]",
                        "refcount": 1,
                        "highlight": "none",
                    },
                ],
                "pointers": [
                    {"from": "py_a", "to": "heap_list1", "label": "ref", "active": False},
                    {"from": "py_b", "to": "heap_list1", "label": "alias", "active": False},
                    {"from": "py_c", "to": "heap_list2", "label": "copy", "active": False},
                ],
                "variables": {"stdout": "[10, 20, 30] [10, 20, 30] [10, 20]"},
            },
        ],
    },
    {
        "id": "c_malloc_heap",
        "title": "C: Dynamic Memory (malloc / free)",
        "language": "C",
        "badge": "Stack → Heap",
        "summary": "Heap üzerinde dinamik bellek ayırma, değer yazma, free() ile serbest bırakma ve dangling pointer'ı NULL ile önleme.",
        "code": [
            "int *ptr = (int *)malloc(sizeof(int));",
            "*ptr = 42;",
            "free(ptr);",
            "ptr = NULL;",
        ],
        "steps": [
            {
                "line": 1,
                "explanation": "malloc() Heap'te 0x55A00040 adresinde 4 byte ayırdı (başlangıçta çöp veri). Stack'teki ptr bu adresi tutuyor.",
                "stack": [
                    {
                        "id": "c_ptr",
                        "name": "ptr",
                        "type": "int *",
                        "address": "0x7FFD0020",
                        "value": "0x55A00040",
                        "highlight": "created",
                    }
                ],
                "heap": [
                    {
                        "id": "c_heap_int",
                        "name": "malloc(4B)",
                        "type": "int",
                        "address": "0x55A00040",
                        "value": "?? (garbage)",
                        "highlight": "created",
                    }
                ],
                "pointers": [
                    {"from": "c_ptr", "to": "c_heap_int", "label": "heap ptr", "active": True}
                ],
                "variables": {"ptr": "0x55A00040", "*ptr": "uninitialized"},
            },
            {
                "line": 2,
                "explanation": "*ptr = 42: Heap'teki 0x55A00040 bloğuna 42 değeri yazıldı.",
                "stack": [
                    {
                        "id": "c_ptr",
                        "name": "ptr",
                        "type": "int *",
                        "address": "0x7FFD0020",
                        "value": "0x55A00040",
                        "highlight": "active",
                    }
                ],
                "heap": [
                    {
                        "id": "c_heap_int",
                        "name": "malloc(4B)",
                        "type": "int",
                        "address": "0x55A00040",
                        "value": "42",
                        "highlight": "mutated",
                    }
                ],
                "pointers": [
                    {"from": "c_ptr", "to": "c_heap_int", "label": "*ptr = 42", "active": True}
                ],
                "variables": {"ptr": "0x55A00040", "*ptr": "42"},
            },
            {
                "line": 3,
                "explanation": "free(ptr): Heap bloğu işletim sistemine iade edildi. Dikkat: ptr hâlâ eski adresi tutuyor (Dangling Pointer)!",
                "stack": [
                    {
                        "id": "c_ptr",
                        "name": "ptr",
                        "type": "int *",
                        "address": "0x7FFD0020",
                        "value": "0x55A00040",
                        "highlight": "danger",
                    }
                ],
                "heap": [
                    {
                        "id": "c_heap_int",
                        "name": "FREED",
                        "type": "deallocated",
                        "address": "0x55A00040",
                        "value": "(serbest)",
                        "highlight": "freed",
                    }
                ],
                "pointers": [
                    {"from": "c_ptr", "to": "c_heap_int", "label": "dangling!", "active": True, "danger": True}
                ],
                "variables": {"ptr": "0x55A00040 (dangling!)", "status": "use-after-free riski"},
            },
            {
                "line": 4,
                "explanation": "ptr = NULL: İşaretçi güvenli şekilde sıfırlandı (0x0). Artık yanlışlıkla serbest bellek okunamaz.",
                "stack": [
                    {
                        "id": "c_ptr",
                        "name": "ptr",
                        "type": "int *",
                        "address": "0x7FFD0020",
                        "value": "NULL (0x0)",
                        "highlight": "created",
                    }
                ],
                "heap": [
                    {
                        "id": "c_heap_int",
                        "name": "FREED",
                        "type": "deallocated",
                        "address": "0x55A00040",
                        "value": "(serbest)",
                        "highlight": "freed",
                    }
                ],
                "pointers": [],
                "variables": {"ptr": "NULL", "status": "güvenli"},
            },
        ],
    },
]


def get_memory_scenarios() -> list[dict[str, Any]]:
    """Return all predefined Stack/Heap/Pointer memory visualization scenarios."""
    return MEMORY_SCENARIOS
