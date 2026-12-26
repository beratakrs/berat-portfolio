"""Step-by-step algorithm execution engine with multi-language line mapping."""

from __future__ import annotations

import random
from typing import Any


ALGORITHM_CODE: dict[str, dict[str, Any]] = {
    "bubble_sort": {
        "id": "bubble_sort",
        "name": "Bubble Sort",
        "category": "Sıralama (Sorting)",
        "time_complexity": "O(n²)",
        "space_complexity": "O(1)",
        "description": "Komşu elemanları karşılaştırır ve yanlış sıradaysa yer değiştirir. Her turda en büyük eleman sona kabarcık gibi yükselir.",
        "code": {
            "c": [
                "void bubble_sort(int arr[], int n) {",
                "    for (int i = 0; i < n - 1; i++) {",
                "        int swapped = 0;",
                "        for (int j = 0; j < n - i - 1; j++) {",
                "            if (arr[j] > arr[j + 1]) {",
                "                int tmp = arr[j]; arr[j] = arr[j + 1]; arr[j + 1] = tmp;",
                "                swapped = 1;",
                "            }",
                "        }",
                "        if (!swapped) break;",
                "    }",
                "}",
            ],
            "python": [
                "def bubble_sort(arr):",
                "    n = len(arr)",
                "    for i in range(n - 1):",
                "        swapped = False",
                "        for j in range(n - i - 1):",
                "            if arr[j] > arr[j + 1]:",
                "                arr[j], arr[j + 1] = arr[j + 1], arr[j]",
                "                swapped = True",
                "        if not swapped:",
                "            break",
            ],
            "pseudocode": [
                "PROCEDURE BubbleSort(A, n)",
                "    FOR i ← 0 TO n - 2 DO",
                "        swapped ← FALSE",
                "        FOR j ← 0 TO n - i - 2 DO",
                "            IF A[j] > A[j + 1] THEN",
                "                SWAP(A[j], A[j + 1])",
                "                swapped ← TRUE",
                "            END IF",
                "        END FOR",
                "        IF NOT swapped THEN BREAK",
                "    END FOR",
                "END PROCEDURE",
            ],
        },
    },
    "selection_sort": {
        "id": "selection_sort",
        "name": "Selection Sort",
        "category": "Sıralama (Sorting)",
        "time_complexity": "O(n²)",
        "space_complexity": "O(1)",
        "description": "Sıralanmamış bölgedeki en küçük elemanı bulur ve sıralanmamış bölgenin başına yerleştirir.",
        "code": {
            "c": [
                "void selection_sort(int arr[], int n) {",
                "    for (int i = 0; i < n - 1; i++) {",
                "        int min_idx = i;",
                "        for (int j = i + 1; j < n; j++) {",
                "            if (arr[j] < arr[min_idx]) {",
                "                min_idx = j;",
                "            }",
                "        }",
                "        if (min_idx != i) {",
                "            int tmp = arr[i]; arr[i] = arr[min_idx]; arr[min_idx] = tmp;",
                "        }",
                "    }",
                "}",
            ],
            "python": [
                "def selection_sort(arr):",
                "    n = len(arr)",
                "    for i in range(n - 1):",
                "        min_idx = i",
                "        for j in range(i + 1, n):",
                "            if arr[j] < arr[min_idx]:",
                "                min_idx = j",
                "        if min_idx != i:",
                "            arr[i], arr[min_idx] = arr[min_idx], arr[i]",
            ],
            "pseudocode": [
                "PROCEDURE SelectionSort(A, n)",
                "    FOR i ← 0 TO n - 2 DO",
                "        min_idx ← i",
                "        FOR j ← i + 1 TO n - 1 DO",
                "            IF A[j] < A[min_idx] THEN",
                "                min_idx ← j",
                "            END IF",
                "        END FOR",
                "        IF min_idx ≠ i THEN",
                "            SWAP(A[i], A[min_idx])",
                "        END IF",
                "    END FOR",
                "END PROCEDURE",
            ],
        },
    },
    "binary_search": {
        "id": "binary_search",
        "name": "Binary Search",
        "category": "Arama (Searching)",
        "time_complexity": "O(log n)",
        "space_complexity": "O(1)",
        "description": "Sıralı bir dizide arama aralığını her adımda yarıya bölerek hedef değeri logaritmik sürede bulur.",
        "code": {
            "c": [
                "int binary_search(int arr[], int n, int target) {",
                "    int low = 0, high = n - 1;",
                "    while (low <= high) {",
                "        int mid = low + (high - low) / 2;",
                "        if (arr[mid] == target) return mid;",
                "        else if (arr[mid] < target) low = mid + 1;",
                "        else high = mid - 1;",
                "    }",
                "    return -1;",
                "}",
            ],
            "python": [
                "def binary_search(arr, target):",
                "    low, high = 0, len(arr) - 1",
                "    while low <= high:",
                "        mid = low + (high - low) // 2",
                "        if arr[mid] == target:",
                "            return mid",
                "        elif arr[mid] < target:",
                "            low = mid + 1",
                "        else:",
                "            high = mid - 1",
                "    return -1",
            ],
            "pseudocode": [
                "FUNCTION BinarySearch(A, n, target)",
                "    low ← 0, high ← n - 1",
                "    WHILE low ≤ high DO",
                "        mid ← ⌊(low + high) / 2⌋",
                "        IF A[mid] = target THEN RETURN mid",
                "        ELSE IF A[mid] < target THEN low ← mid + 1",
                "        ELSE high ← mid - 1",
                "    END WHILE",
                "    RETURN -1",
                "END FUNCTION",
            ],
        },
    },
    "insertion_sort": {
        "id": "insertion_sort",
        "name": "Insertion Sort",
        "category": "Sıralama (Sorting)",
        "time_complexity": "O(n²)",
        "space_complexity": "O(1)",
        "description": "Her adımda sıradaki elemanı (key) alır ve sol taraftaki sıralı bölgede doğru konumuna kaydırarak yerleştirir. Neredeyse sıralı dizilerde O(n) çalışır.",
        "code": {
            "c": [
                "void insertion_sort(int arr[], int n) {",
                "    for (int i = 1; i < n; i++) {",
                "        int key = arr[i];",
                "        int j = i - 1;",
                "        while (j >= 0 && arr[j] > key) {",
                "            arr[j + 1] = arr[j];",
                "            j--;",
                "        }",
                "        arr[j + 1] = key;",
                "    }",
                "}",
            ],
            "python": [
                "def insertion_sort(arr):",
                "    for i in range(1, len(arr)):",
                "        key = arr[i]",
                "        j = i - 1",
                "        while j >= 0 and arr[j] > key:",
                "            arr[j + 1] = arr[j]",
                "            j -= 1",
                "        arr[j + 1] = key",
            ],
            "pseudocode": [
                "PROCEDURE InsertionSort(A, n)",
                "    FOR i ← 1 TO n - 1 DO",
                "        key ← A[i]; j ← i - 1",
                "        WHILE j ≥ 0 AND A[j] > key DO",
                "            A[j + 1] ← A[j]",
                "            j ← j - 1",
                "        END WHILE",
                "        A[j + 1] ← key",
                "    END FOR",
                "END PROCEDURE",
            ],
        },
    },
    "merge_sort": {
        "id": "merge_sort",
        "name": "Merge Sort",
        "category": "Sıralama (Sorting)",
        "time_complexity": "O(n log n)",
        "space_complexity": "O(n)",
        "description": "Böl ve Fethet (Divide & Conquer): Diziyi sürekli ikiye böler, tek elemanlı parçaları karşılaştırarak sıralı biçimde birleştirir (merge).",
        "code": {
            "c": [
                "void merge_sort(int arr[], int l, int r) {",
                "    if (l >= r) return;",
                "    int m = l + (r - l) / 2;",
                "    merge_sort(arr, l, m);",
                "    merge_sort(arr, m + 1, r);",
                "    merge(arr, l, m, r);",
                "}",
            ],
            "python": [
                "def merge_sort(arr, l, r):",
                "    if l >= r: return",
                "    m = (l + r) // 2",
                "    merge_sort(arr, l, m)",
                "    merge_sort(arr, m + 1, r)",
                "    merge(arr, l, m, r)",
            ],
            "pseudocode": [
                "PROCEDURE MergeSort(A, l, r)",
                "    IF l ≥ r THEN RETURN",
                "    m ← ⌊(l + r) / 2⌋",
                "    MergeSort(A, l, m)",
                "    MergeSort(A, m + 1, r)",
                "    Merge(A, l, m, r)",
                "END PROCEDURE",
            ],
        },
    },
    "quick_sort": {
        "id": "quick_sort",
        "name": "Quick Sort",
        "category": "Sıralama (Sorting)",
        "time_complexity": "O(n log n)",
        "space_complexity": "O(log n)",
        "description": "Bir pivot seçer, pivottan küçük elemanları sola, büyükleri sağa ayırır (partition) ve iki alt aralığı özyinelemeli sıralar.",
        "code": {
            "c": [
                "int partition(int arr[], int low, int high) {",
                "    int pivot = arr[high];",
                "    int i = low - 1;",
                "    for (int j = low; j < high; j++) {",
                "        if (arr[j] <= pivot) {",
                "            i++; swap(&arr[i], &arr[j]);",
                "        }",
                "    }",
                "    swap(&arr[i + 1], &arr[high]);",
                "    return i + 1;",
                "}",
            ],
            "python": [
                "def partition(arr, low, high):",
                "    pivot = arr[high]",
                "    i = low - 1",
                "    for j in range(low, high):",
                "        if arr[j] <= pivot:",
                "            i += 1",
                "            arr[i], arr[j] = arr[j], arr[i]",
                "    arr[i + 1], arr[high] = arr[high], arr[i + 1]",
                "    return i + 1",
            ],
            "pseudocode": [
                "FUNCTION Partition(A, low, high)",
                "    pivot ← A[high]; i ← low - 1",
                "    FOR j ← low TO high - 1 DO",
                "        IF A[j] ≤ pivot THEN",
                "            i ← i + 1; SWAP(A[i], A[j])",
                "        END IF",
                "    END FOR",
                "    SWAP(A[i + 1], A[high])",
                "    RETURN i + 1",
                "END FUNCTION",
            ],
        },
    },
}


def get_algorithm_catalog() -> list[dict[str, Any]]:
    """Return metadata and code templates for all supported algorithms."""
    return list(ALGORITHM_CODE.values())


def generate_array(algo_id: str, size: int = 10) -> tuple[list[int], int | None]:
    """Generate a sensible dataset for the requested algorithm."""
    clamped = max(5, min(20, int(size)))
    values = random.sample(range(8, 98), clamped)
    if algo_id == "binary_search":
        values.sort()
        if random.random() < 0.85:
            target = random.choice(values)
        else:
            missing = [v for v in range(10, 96) if v not in values]
            target = random.choice(missing) if missing else values[-1] + 5
        return values, target
    return values, None


def _bubble_sort_steps(initial: list[int]) -> list[dict[str, Any]]:
    arr = list(initial)
    n = len(arr)
    steps: list[dict[str, Any]] = []
    comparisons = 0
    swaps = 0
    sorted_indices: list[int] = []

    steps.append({
        "array": list(arr),
        "highlights": {"comparing": [], "swapping": [], "sorted": []},
        "lines": {"c": 1, "python": 1, "pseudocode": 1},
        "variables": {"n": n, "i": "-", "j": "-", "swapped": "-"},
        "stats": {"comparisons": 0, "swaps": 0},
        "explanation": f"Bubble Sort {n} elemanlı dizi üzerinde başlatılıyor.",
        "phase": "init",
    })

    for i in range(n - 1):
        swapped = False
        steps.append({
            "array": list(arr),
            "highlights": {"comparing": [], "swapping": [], "sorted": list(sorted_indices)},
            "lines": {"c": 3, "python": 4, "pseudocode": 3},
            "variables": {"n": n, "i": i, "j": "-", "swapped": False},
            "stats": {"comparisons": comparisons, "swaps": swaps},
            "explanation": f"Dış döngü turu i = {i}. Bu turda swapped = False olarak sıfırlandı.",
            "phase": "loop",
        })

        for j in range(n - i - 1):
            comparisons += 1
            steps.append({
                "array": list(arr),
                "highlights": {
                    "comparing": [j, j + 1],
                    "swapping": [],
                    "sorted": list(sorted_indices),
                },
                "lines": {"c": 5, "python": 6, "pseudocode": 5},
                "variables": {
                    "n": n,
                    "i": i,
                    "j": j,
                    "arr[j]": arr[j],
                    "arr[j+1]": arr[j + 1],
                    "swapped": swapped,
                },
                "stats": {"comparisons": comparisons, "swaps": swaps},
                "explanation": f"arr[{j}] ({arr[j]}) > arr[{j + 1}] ({arr[j + 1]}) koşulu kontrol ediliyor.",
                "phase": "compare",
            })

            if arr[j] > arr[j + 1]:
                arr[j], arr[j + 1] = arr[j + 1], arr[j]
                swaps += 1
                swapped = True
                steps.append({
                    "array": list(arr),
                    "highlights": {
                        "comparing": [],
                        "swapping": [j, j + 1],
                        "sorted": list(sorted_indices),
                    },
                    "lines": {"c": 6, "python": 7, "pseudocode": 6},
                    "variables": {
                        "n": n,
                        "i": i,
                        "j": j,
                        "arr[j]": arr[j],
                        "arr[j+1]": arr[j + 1],
                        "swapped": True,
                    },
                    "stats": {"comparisons": comparisons, "swaps": swaps},
                    "explanation": f"Yer değiştirme (Swap): {arr[j + 1]} ve {arr[j]} yer değiştirdi.",
                    "phase": "swap",
                })

        sorted_indices.append(n - 1 - i)
        if not swapped:
            sorted_indices = list(range(n))
            steps.append({
                "array": list(arr),
                "highlights": {"comparing": [], "swapping": [], "sorted": list(sorted_indices)},
                "lines": {"c": 10, "python": 10, "pseudocode": 10},
                "variables": {"n": n, "i": i, "j": "-", "swapped": False},
                "stats": {"comparisons": comparisons, "swaps": swaps},
                "explanation": "Bu turda hiç yer değiştirme yapılmadı! Dizi zaten sıralı, erken çıkış (break).",
                "phase": "done",
            })
            return steps

    sorted_indices = list(range(n))
    steps.append({
        "array": list(arr),
        "highlights": {"comparing": [], "swapping": [], "sorted": list(sorted_indices)},
        "lines": {"c": 12, "python": 10, "pseudocode": 12},
        "variables": {"n": n, "i": n - 2, "j": "-", "swapped": "-"},
        "stats": {"comparisons": comparisons, "swaps": swaps},
        "explanation": f"Sıralama tamamlandı! Toplam {comparisons} karşılaştırma, {swaps} yer değiştirme yapıldı.",
        "phase": "done",
    })
    return steps


def _selection_sort_steps(initial: list[int]) -> list[dict[str, Any]]:
    arr = list(initial)
    n = len(arr)
    steps: list[dict[str, Any]] = []
    comparisons = 0
    swaps = 0
    sorted_indices: list[int] = []

    steps.append({
        "array": list(arr),
        "highlights": {"comparing": [], "swapping": [], "sorted": [], "min_idx": None},
        "lines": {"c": 1, "python": 1, "pseudocode": 1},
        "variables": {"n": n, "i": "-", "j": "-", "min_idx": "-"},
        "stats": {"comparisons": 0, "swaps": 0},
        "explanation": f"Selection Sort {n} elemanlı dizi üzerinde başlatılıyor.",
        "phase": "init",
    })

    for i in range(n - 1):
        min_idx = i
        steps.append({
            "array": list(arr),
            "highlights": {
                "comparing": [],
                "swapping": [],
                "sorted": list(sorted_indices),
                "min_idx": min_idx,
            },
            "lines": {"c": 3, "python": 4, "pseudocode": 3},
            "variables": {"n": n, "i": i, "j": "-", "min_idx": min_idx, "arr[min_idx]": arr[min_idx]},
            "stats": {"comparisons": comparisons, "swaps": swaps},
            "explanation": f"i = {i} için en küçük aday min_idx = {min_idx} (değer: {arr[min_idx]}) seçildi.",
            "phase": "loop",
        })

        for j in range(i + 1, n):
            comparisons += 1
            steps.append({
                "array": list(arr),
                "highlights": {
                    "comparing": [j, min_idx],
                    "swapping": [],
                    "sorted": list(sorted_indices),
                    "min_idx": min_idx,
                },
                "lines": {"c": 5, "python": 6, "pseudocode": 5},
                "variables": {
                    "n": n,
                    "i": i,
                    "j": j,
                    "min_idx": min_idx,
                    "arr[j]": arr[j],
                    "arr[min_idx]": arr[min_idx],
                },
                "stats": {"comparisons": comparisons, "swaps": swaps},
                "explanation": f"arr[{j}] ({arr[j]}) < arr[{min_idx}] ({arr[min_idx]}) kontrol ediliyor.",
                "phase": "compare",
            })

            if arr[j] < arr[min_idx]:
                min_idx = j
                steps.append({
                    "array": list(arr),
                    "highlights": {
                        "comparing": [],
                        "swapping": [],
                        "sorted": list(sorted_indices),
                        "min_idx": min_idx,
                    },
                    "lines": {"c": 6, "python": 7, "pseudocode": 6},
                    "variables": {
                        "n": n,
                        "i": i,
                        "j": j,
                        "min_idx": min_idx,
                        "arr[min_idx]": arr[min_idx],
                    },
                    "stats": {"comparisons": comparisons, "swaps": swaps},
                    "explanation": f"Yeni en küçük eleman bulundu! min_idx = {min_idx} (değer: {arr[min_idx]}).",
                    "phase": "select",
                })

        if min_idx != i:
            arr[i], arr[min_idx] = arr[min_idx], arr[i]
            swaps += 1
            steps.append({
                "array": list(arr),
                "highlights": {
                    "comparing": [],
                    "swapping": [i, min_idx],
                    "sorted": list(sorted_indices),
                    "min_idx": i,
                },
                "lines": {"c": 10, "python": 9, "pseudocode": 10},
                "variables": {"n": n, "i": i, "j": "-", "min_idx": min_idx},
                "stats": {"comparisons": comparisons, "swaps": swaps},
                "explanation": f"En küçük değer ({arr[i]}) ile arr[{i}] yer değiştiriliyor.",
                "phase": "swap",
            })

        sorted_indices.append(i)

    sorted_indices = list(range(n))
    steps.append({
        "array": list(arr),
        "highlights": {"comparing": [], "swapping": [], "sorted": list(sorted_indices), "min_idx": None},
        "lines": {"c": 13, "python": 9, "pseudocode": 13},
        "variables": {"n": n, "i": n - 2, "j": "-", "min_idx": "-"},
        "stats": {"comparisons": comparisons, "swaps": swaps},
        "explanation": f"Sıralama tamamlandı! Toplam {comparisons} karşılaştırma, {swaps} yer değiştirme yapıldı.",
        "phase": "done",
    })
    return steps


def _binary_search_steps(initial: list[int], target: int) -> list[dict[str, Any]]:
    arr = sorted(initial)
    n = len(arr)
    steps: list[dict[str, Any]] = []
    comparisons = 0
    low = 0
    high = n - 1

    def eliminated_indices(lo: int, hi: int) -> list[int]:
        return [idx for idx in range(n) if idx < lo or idx > hi]

    steps.append({
        "array": list(arr),
        "highlights": {
            "low": low,
            "high": high,
            "mid": None,
            "found": None,
            "eliminated": [],
        },
        "lines": {"c": 2, "python": 2, "pseudocode": 2},
        "variables": {"n": n, "target": target, "low": low, "high": high, "mid": "-"},
        "stats": {"comparisons": 0, "swaps": 0},
        "explanation": f"Sıralı dizide target = {target} aranıyor. Başlangıç aralığı: [{low}, {high}].",
        "phase": "init",
    })

    while low <= high:
        mid = low + (high - low) // 2
        steps.append({
            "array": list(arr),
            "highlights": {
                "low": low,
                "high": high,
                "mid": mid,
                "found": None,
                "eliminated": eliminated_indices(low, high),
            },
            "lines": {"c": 4, "python": 4, "pseudocode": 4},
            "variables": {
                "target": target,
                "low": low,
                "high": high,
                "mid": mid,
                "arr[mid]": arr[mid],
            },
            "stats": {"comparisons": comparisons, "swaps": 0},
            "explanation": f"Orta indeks hesaplandı: mid = {mid}, arr[mid] = {arr[mid]}.",
            "phase": "compare",
        })

        comparisons += 1
        if arr[mid] == target:
            steps.append({
                "array": list(arr),
                "highlights": {
                    "low": low,
                    "high": high,
                    "mid": mid,
                    "found": mid,
                    "eliminated": eliminated_indices(low, high),
                },
                "lines": {"c": 5, "python": 6, "pseudocode": 5},
                "variables": {
                    "target": target,
                    "low": low,
                    "high": high,
                    "mid": mid,
                    "arr[mid]": arr[mid],
                },
                "stats": {"comparisons": comparisons, "swaps": 0},
                "explanation": f"Hedef bulundu! arr[{mid}] == {target}. {comparisons} karşılaştırmada sonuca ulaşıldı.",
                "phase": "found",
            })
            return steps
        elif arr[mid] < target:
            old_low = low
            low = mid + 1
            steps.append({
                "array": list(arr),
                "highlights": {
                    "low": low,
                    "high": high,
                    "mid": mid,
                    "found": None,
                    "eliminated": eliminated_indices(low, high),
                },
                "lines": {"c": 6, "python": 8, "pseudocode": 6},
                "variables": {
                    "target": target,
                    "low": low,
                    "high": high,
                    "mid": mid,
                    "arr[mid]": arr[mid],
                },
                "stats": {"comparisons": comparisons, "swaps": 0},
                "explanation": f"arr[{mid}] ({arr[mid]}) < {target}. Sol yarı [{old_low}..{mid}] elendi, low = {low}.",
                "phase": "narrow",
            })
        else:
            old_high = high
            high = mid - 1
            steps.append({
                "array": list(arr),
                "highlights": {
                    "low": low,
                    "high": high,
                    "mid": mid,
                    "found": None,
                    "eliminated": eliminated_indices(low, high),
                },
                "lines": {"c": 7, "python": 10, "pseudocode": 7},
                "variables": {
                    "target": target,
                    "low": low,
                    "high": high,
                    "mid": mid,
                    "arr[mid]": arr[mid],
                },
                "stats": {"comparisons": comparisons, "swaps": 0},
                "explanation": f"arr[{mid}] ({arr[mid]}) > {target}. Sağ yarı [{mid}..{old_high}] elendi, high = {high}.",
                "phase": "narrow",
            })

    steps.append({
        "array": list(arr),
        "highlights": {
            "low": low,
            "high": high,
            "mid": None,
            "found": None,
            "eliminated": list(range(n)),
        },
        "lines": {"c": 9, "python": 11, "pseudocode": 9},
        "variables": {"target": target, "low": low, "high": high, "mid": "-"},
        "stats": {"comparisons": comparisons, "swaps": 0},
        "explanation": f"low ({low}) > high ({high}). Hedef {target} dizide bulunamadı (-1 döndürüldü).",
        "phase": "not_found",
    })
    return steps


def _insertion_sort_steps(initial: list[int]) -> list[dict[str, Any]]:
    arr = list(initial)
    n = len(arr)
    steps: list[dict[str, Any]] = []
    comparisons = 0
    swaps = 0

    steps.append({
        "array": list(arr),
        "highlights": {"comparing": [], "swapping": [], "sorted": [0], "key_idx": None},
        "lines": {"c": 1, "python": 1, "pseudocode": 1},
        "variables": {"n": n, "i": "-", "j": "-", "key": "-"},
        "stats": {"comparisons": 0, "swaps": 0},
        "explanation": f"Insertion Sort başlatıldı. İlk eleman [{arr[0]}] tek başına sıralı kabul edilir.",
        "phase": "init",
    })

    for i in range(1, n):
        key = arr[i]
        j = i - 1
        steps.append({
            "array": list(arr),
            "highlights": {"comparing": [], "swapping": [], "sorted": list(range(i)), "key_idx": i},
            "lines": {"c": 3, "python": 3, "pseudocode": 3},
            "variables": {"n": n, "i": i, "j": j, "key": key},
            "stats": {"comparisons": comparisons, "swaps": swaps},
            "explanation": f"key = arr[{i}] ({key}) seçildi. Sol taraftaki sıralı [0..{i - 1}] aralığında uygun yeri aranıyor.",
            "phase": "init",
        })

        while j >= 0:
            comparisons += 1
            steps.append({
                "array": list(arr),
                "highlights": {"comparing": [j, j + 1], "swapping": [], "sorted": list(range(i)), "key_idx": j + 1},
                "lines": {"c": 5, "python": 5, "pseudocode": 4},
                "variables": {"n": n, "i": i, "j": j, "key": key, "arr[j]": arr[j]},
                "stats": {"comparisons": comparisons, "swaps": swaps},
                "explanation": f"Karşılaştırma: arr[{j}] ({arr[j]}) > key ({key}) mi?",
                "phase": "compare",
            })
            if arr[j] > key:
                arr[j + 1] = arr[j]
                swaps += 1
                steps.append({
                    "array": list(arr),
                    "highlights": {"comparing": [], "swapping": [j, j + 1], "sorted": list(range(i)), "key_idx": j},
                    "lines": {"c": 6, "python": 6, "pseudocode": 5},
                    "variables": {"n": n, "i": i, "j": j, "key": key},
                    "stats": {"comparisons": comparisons, "swaps": swaps},
                    "explanation": f"Kaydırma (Shift): arr[{j}] ({arr[j]}) sağa, indeks {j + 1} konumuna kaydırıldı.",
                    "phase": "swap",
                })
                j -= 1
            else:
                break

        arr[j + 1] = key
        steps.append({
            "array": list(arr),
            "highlights": {"comparing": [], "swapping": [], "sorted": list(range(i + 1)), "key_idx": j + 1},
            "lines": {"c": 9, "python": 8, "pseudocode": 8},
            "variables": {"n": n, "i": i, "j": j, "key": key},
            "stats": {"comparisons": comparisons, "swaps": swaps},
            "explanation": f"Yerleştirme: key ({key}) doğru konumu olan arr[{j + 1}] hücresine yazıldı.",
            "phase": "sorted",
        })

    steps.append({
        "array": list(arr),
        "highlights": {"comparing": [], "swapping": [], "sorted": list(range(n)), "key_idx": None},
        "lines": {"c": 11, "python": 8, "pseudocode": 10},
        "variables": {"n": n, "i": n - 1, "j": "-", "key": "-"},
        "stats": {"comparisons": comparisons, "swaps": swaps},
        "explanation": f"Sıralama tamamlandı! Toplam {comparisons} karşılaştırma ve {swaps} kaydırma yapıldı.",
        "phase": "done",
    })
    return steps


def _merge_sort_steps(initial: list[int]) -> list[dict[str, Any]]:
    arr = list(initial)
    n = len(arr)
    steps: list[dict[str, Any]] = []
    comparisons = 0
    writes = 0

    steps.append({
        "array": list(arr),
        "highlights": {"comparing": [], "swapping": [], "sorted": []},
        "lines": {"c": 1, "python": 1, "pseudocode": 1},
        "variables": {"n": n, "l": 0, "m": "-", "r": n - 1},
        "stats": {"comparisons": 0, "swaps": 0},
        "explanation": f"Merge Sort başlatıldı ({n} eleman). Dizi özyinelemeli olarak ikiye bölünüp birleştirilecek.",
        "phase": "init",
    })

    def sort_range(l: int, r: int) -> None:
        nonlocal comparisons, writes
        if l >= r:
            return
        m = (l + r) // 2
        steps.append({
            "array": list(arr),
            "highlights": {"comparing": list(range(l, r + 1)), "swapping": [], "sorted": [], "low": l, "mid": m, "high": r},
            "lines": {"c": 3, "python": 3, "pseudocode": 3},
            "variables": {"l": l, "m": m, "r": r, "aralık": f"[{l}..{m}] | [{m + 1}..{r}]"},
            "stats": {"comparisons": comparisons, "swaps": writes},
            "explanation": f"Böl (Divide): [{l}..{r}] aralığı [{l}..{m}] ve [{m + 1}..{r}] olarak ikiye ayrıldı.",
            "phase": "narrow",
        })
        sort_range(l, m)
        sort_range(m + 1, r)

        # Merge step
        left_part = arr[l : m + 1]
        right_part = arr[m + 1 : r + 1]
        i = j = 0
        k = l

        while i < len(left_part) and j < len(right_part):
            comparisons += 1
            steps.append({
                "array": list(arr),
                "highlights": {"comparing": [l + i, m + 1 + j], "swapping": [], "sorted": [], "low": l, "high": r},
                "lines": {"c": 6, "python": 6, "pseudocode": 6},
                "variables": {"l": l, "m": m, "r": r, "sol": left_part[i], "sağ": right_part[j]},
                "stats": {"comparisons": comparisons, "swaps": writes},
                "explanation": f"Birleştirme (Merge): Sol ({left_part[i]}) ile Sağ ({right_part[j]}) karşılaştırılıyor.",
                "phase": "compare",
            })
            if left_part[i] <= right_part[j]:
                arr[k] = left_part[i]
                i += 1
            else:
                arr[k] = right_part[j]
                j += 1
            writes += 1
            steps.append({
                "array": list(arr),
                "highlights": {"comparing": [], "swapping": [k], "sorted": list(range(l, k + 1)), "low": l, "high": r},
                "lines": {"c": 6, "python": 6, "pseudocode": 6},
                "variables": {"l": l, "m": m, "r": r, "k": k, "arr[k]": arr[k]},
                "stats": {"comparisons": comparisons, "swaps": writes},
                "explanation": f"arr[{k}] = {arr[k]} yazıldı ([{l}..{r}] aralığı birleştiriliyor).",
                "phase": "swap",
            })
            k += 1

        while i < len(left_part):
            arr[k] = left_part[i]
            writes += 1
            steps.append({
                "array": list(arr),
                "highlights": {"comparing": [], "swapping": [k], "sorted": list(range(l, k + 1)), "low": l, "high": r},
                "lines": {"c": 6, "python": 6, "pseudocode": 6},
                "variables": {"l": l, "m": m, "r": r, "k": k, "arr[k]": arr[k]},
                "stats": {"comparisons": comparisons, "swaps": writes},
                "explanation": f"Kalan sol eleman arr[{k}] = {arr[k]} kopyalandı.",
                "phase": "swap",
            })
            i += 1
            k += 1

        while j < len(right_part):
            arr[k] = right_part[j]
            writes += 1
            steps.append({
                "array": list(arr),
                "highlights": {"comparing": [], "swapping": [k], "sorted": list(range(l, k + 1)), "low": l, "high": r},
                "lines": {"c": 6, "python": 6, "pseudocode": 6},
                "variables": {"l": l, "m": m, "r": r, "k": k, "arr[k]": arr[k]},
                "stats": {"comparisons": comparisons, "swaps": writes},
                "explanation": f"Kalan sağ eleman arr[{k}] = {arr[k]} kopyalandı.",
                "phase": "swap",
            })
            j += 1
            k += 1

    sort_range(0, n - 1)

    steps.append({
        "array": list(arr),
        "highlights": {"comparing": [], "swapping": [], "sorted": list(range(n))},
        "lines": {"c": 7, "python": 6, "pseudocode": 7},
        "variables": {"n": n, "l": 0, "r": n - 1},
        "stats": {"comparisons": comparisons, "swaps": writes},
        "explanation": f"Merge Sort tamamlandı! Toplam {comparisons} karşılaştırma ve {writes} yazma işlemi yapıldı.",
        "phase": "done",
    })
    return steps


def _quick_sort_steps(initial: list[int]) -> list[dict[str, Any]]:
    arr = list(initial)
    n = len(arr)
    steps: list[dict[str, Any]] = []
    sorted_set: set[int] = set()
    comparisons = 0
    swaps = 0

    steps.append({
        "array": list(arr),
        "highlights": {"comparing": [], "swapping": [], "sorted": [], "pivot": None},
        "lines": {"c": 1, "python": 1, "pseudocode": 1},
        "variables": {"n": n, "low": 0, "high": n - 1, "pivot": "-"},
        "stats": {"comparisons": 0, "swaps": 0},
        "explanation": f"Quick Sort başlatıldı ({n} eleman). Her alt aralıkta son eleman pivot seçilerek bölümleme (partition) yapılacak.",
        "phase": "init",
    })

    def qsort(low: int, high: int) -> None:
        nonlocal comparisons, swaps
        if low >= high:
            if 0 <= low < n:
                sorted_set.add(low)
            return

        pivot = arr[high]
        i = low - 1
        steps.append({
            "array": list(arr),
            "highlights": {"comparing": [], "swapping": [], "sorted": sorted(sorted_set), "pivot": high, "low": low, "high": high},
            "lines": {"c": 2, "python": 2, "pseudocode": 2},
            "variables": {"low": low, "high": high, "pivot": pivot, "i": i},
            "stats": {"comparisons": comparisons, "swaps": swaps},
            "explanation": f"Partition [{low}..{high}]: Pivot = arr[{high}] ({pivot}) seçildi.",
            "phase": "narrow",
        })

        for j in range(low, high):
            comparisons += 1
            steps.append({
                "array": list(arr),
                "highlights": {"comparing": [j, high], "swapping": [], "sorted": sorted(sorted_set), "pivot": high, "low": low, "high": high},
                "lines": {"c": 5, "python": 5, "pseudocode": 4},
                "variables": {"low": low, "high": high, "pivot": pivot, "i": i, "j": j, "arr[j]": arr[j]},
                "stats": {"comparisons": comparisons, "swaps": swaps},
                "explanation": f"Karşılaştırma: arr[{j}] ({arr[j]}) ≤ pivot ({pivot}) mi?",
                "phase": "compare",
            })
            if arr[j] <= pivot:
                i += 1
                if i != j:
                    arr[i], arr[j] = arr[j], arr[i]
                    swaps += 1
                    steps.append({
                        "array": list(arr),
                        "highlights": {"comparing": [], "swapping": [i, j], "sorted": sorted(sorted_set), "pivot": high, "low": low, "high": high},
                        "lines": {"c": 6, "python": 7, "pseudocode": 5},
                        "variables": {"low": low, "high": high, "pivot": pivot, "i": i, "j": j},
                        "stats": {"comparisons": comparisons, "swaps": swaps},
                        "explanation": f"Swap: arr[{i}] ↔ arr[{j}] yer değiştirildi (pivottan küçükler sol tarafa alındı).",
                        "phase": "swap",
                    })

        p_idx = i + 1
        if p_idx != high:
            arr[p_idx], arr[high] = arr[high], arr[p_idx]
            swaps += 1
        sorted_set.add(p_idx)
        steps.append({
            "array": list(arr),
            "highlights": {"comparing": [], "swapping": [p_idx, high] if p_idx != high else [], "sorted": sorted(sorted_set), "pivot": p_idx},
            "lines": {"c": 9, "python": 8, "pseudocode": 8},
            "variables": {"low": low, "high": high, "pivot": pivot, "pivot_idx": p_idx},
            "stats": {"comparisons": comparisons, "swaps": swaps},
            "explanation": f"Pivot ({pivot}) kesin konumu olan arr[{p_idx}] indeksine yerleşti!",
            "phase": "sorted",
        })

        qsort(low, p_idx - 1)
        qsort(p_idx + 1, high)

    qsort(0, n - 1)

    steps.append({
        "array": list(arr),
        "highlights": {"comparing": [], "swapping": [], "sorted": list(range(n)), "pivot": None},
        "lines": {"c": 10, "python": 9, "pseudocode": 9},
        "variables": {"n": n, "low": 0, "high": n - 1},
        "stats": {"comparisons": comparisons, "swaps": swaps},
        "explanation": f"Quick Sort tamamlandı! Toplam {comparisons} karşılaştırma ve {swaps} swap yapıldı.",
        "phase": "done",
    })
    return steps


def run_algorithm(
    algo_id: str,
    array: list[int] | None = None,
    size: int = 10,
    target: int | None = None,
) -> dict[str, Any]:
    """Run an algorithm and return its full step trace and metadata."""
    if algo_id not in ALGORITHM_CODE:
        raise ValueError(f"Unknown algorithm: {algo_id}")

    if array is None or len(array) == 0:
        data, auto_target = generate_array(algo_id, size)
        if target is None:
            target = auto_target
    else:
        data = [int(x) for x in array][:20]
        if algo_id == "binary_search":
            data.sort()
            if target is None:
                target = data[len(data) // 2]

    if algo_id == "bubble_sort":
        steps = _bubble_sort_steps(data)
    elif algo_id == "selection_sort":
        steps = _selection_sort_steps(data)
    elif algo_id == "insertion_sort":
        steps = _insertion_sort_steps(data)
    elif algo_id == "merge_sort":
        steps = _merge_sort_steps(data)
    elif algo_id == "quick_sort":
        steps = _quick_sort_steps(data)
    elif algo_id == "binary_search":
        assert target is not None
        steps = _binary_search_steps(data, int(target))
    else:
        raise ValueError(f"Unsupported algorithm: {algo_id}")

    return {
        "algorithm": ALGORITHM_CODE[algo_id],
        "initial_array": data,
        "target": target,
        "steps": steps,
    }
