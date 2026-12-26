"""Core simulation engines for cs-lab."""

from .algorithms import get_algorithm_catalog, run_algorithm
from .memory import get_memory_scenarios
from .logic_gates import get_logic_gates_catalog, evaluate_gate
from .mini_cpu import get_cpu_catalog, run_cpu_program
from .recursion import get_recursion_catalog, run_recursion
from .data_structures import get_ds_catalog, ds_operate
from .alu import (
    evaluate_alu_4bit,
    evaluate_full_adder,
    evaluate_half_adder,
    get_alu_catalog,
)
from .number_systems import (
    get_number_systems_catalog,
    inspect_byte_twos,
    inspect_ieee754_float,
)
from .graphs import get_graph_catalog, run_graph_algorithm
from .os_lab import get_os_catalog, run_cpu_scheduling, run_page_replacement
from .automata import get_automata_catalog, run_automaton

__all__ = [
    "get_algorithm_catalog",
    "run_algorithm",
    "get_memory_scenarios",
    "get_logic_gates_catalog",
    "evaluate_gate",
    "get_cpu_catalog",
    "run_cpu_program",
    "get_recursion_catalog",
    "run_recursion",
    "get_ds_catalog",
    "ds_operate",
    "get_alu_catalog",
    "evaluate_half_adder",
    "evaluate_full_adder",
    "evaluate_alu_4bit",
    "get_number_systems_catalog",
    "inspect_byte_twos",
    "inspect_ieee754_float",
    "get_graph_catalog",
    "run_graph_algorithm",
    "get_os_catalog",
    "run_cpu_scheduling",
    "run_page_replacement",
    "get_automata_catalog",
    "run_automaton",
]
