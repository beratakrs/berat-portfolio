"""Brookshear-style Mini CPU simulator with step-by-step Fetch-Decode-Execute trace."""

from __future__ import annotations

from typing import Any

MEM_SIZE = 256
NUM_REGISTERS = 16
MAX_CYCLES = 64

OPCODE_REF: list[dict[str, str]] = [
    {"opcode": "1RXY", "mnemonic": "LOAD", "desc": "R ← MEM[XY] (Bellekten register'a yükle)"},
    {"opcode": "2RXY", "mnemonic": "LOADI", "desc": "R ← 0xXY (Sabit değeri register'a yükle)"},
    {"opcode": "3RXY", "mnemonic": "STORE", "desc": "MEM[XY] ← R (Register'ı belleğe yaz)"},
    {"opcode": "40RS", "mnemonic": "MOVE", "desc": "S ← R (Register kopyala)"},
    {"opcode": "5RST", "mnemonic": "ADD", "desc": "R ← S + T (8-bit ikiye tümleyen toplama)"},
    {"opcode": "7RST", "mnemonic": "OR", "desc": "R ← S | T (Bitwise OR)"},
    {"opcode": "8RST", "mnemonic": "AND", "desc": "R ← S & T (Bitwise AND)"},
    {"opcode": "9RST", "mnemonic": "XOR", "desc": "R ← S ^ T (Bitwise XOR)"},
    {"opcode": "AR0X", "mnemonic": "ROT", "desc": "R ← R >>> X (Sağa X bit döndür)"},
    {"opcode": "BRXY", "mnemonic": "JUMP", "desc": "R == R0 ise PC ← XY (Koşullu dallanma)"},
    {"opcode": "C000", "mnemonic": "HALT", "desc": "Programı durdur"},
]


CPU_PRESETS: list[dict[str, Any]] = [
    {
        "id": "add_two_numbers",
        "name": "İki Sayıyı Topla",
        "category": "Temel Aritmetik",
        "description": "RAM'deki 0x20 (5) ve 0x21 (7) adreslerinden iki sayıyı register'lara yükler, ALU'da toplar ve sonucu 0x22 adresine yazar.",
        "instructions": [
            "1120",  # 00: LOAD R1, [0x20]
            "1221",  # 02: LOAD R2, [0x21]
            "5312",  # 04: ADD R3, R1, R2
            "3322",  # 06: STORE R3, [0x22]
            "C000",  # 08: HALT
        ],
        "initial_memory": {
            "20": "05",
            "21": "07",
        },
        "watch_addresses": ["20", "21", "22"],
    },
    {
        "id": "loop_counter",
        "name": "Döngülü Sayaç (0 → 4)",
        "category": "Kontrol Akışı (JUMP)",
        "description": "R1 sayacını her turda 1 artırır, 0x20 adresine kaydeder ve R1 == R0 (4) olduğunda döngüden çıkar.",
        "instructions": [
            "2004",  # 00: LOADI R0, 0x04 (hedef limit = 4)
            "2100",  # 02: LOADI R1, 0x00 (sayaç = 0)
            "2201",  # 04: LOADI R2, 0x01 (artış = 1)
            "3120",  # 06: STORE R1, [0x20]
            "B10E",  # 08: JUMP 0x0E if R1 == R0
            "5112",  # 0A: ADD R1, R1, R2
            "B006",  # 0C: JUMP 0x06 (R0 == R0 → koşulsuz zıpla)
            "C000",  # 0E: HALT
        ],
        "initial_memory": {},
        "watch_addresses": ["20"],
    },
    {
        "id": "bitwise_alu",
        "name": "Bitwise ALU (AND / XOR / ROT)",
        "category": "Mantık İşlemleri",
        "description": "Register üzerinde bit maskeleme (AND), bit tersleme (XOR) ve sağa döndürme (ROTATE) işlemlerini uygular.",
        "instructions": [
            "21AC",  # 00: LOADI R1, 0xAC (10101100)
            "220F",  # 02: LOADI R2, 0x0F (maske: alt 4 bit)
            "8312",  # 04: AND R3, R1, R2 → 0x0C
            "9412",  # 06: XOR R4, R1, R2 → 0xA3
            "A302",  # 08: ROT R3, 2 → 0x03
            "3320",  # 0A: STORE R3, [0x20]
            "3421",  # 0C: STORE R4, [0x21]
            "C000",  # 0E: HALT
        ],
        "initial_memory": {},
        "watch_addresses": ["20", "21"],
    },
    {
        "id": "ram_swap",
        "name": "Bellekte Değer Takası (Swap)",
        "category": "Bellek Yönetimi",
        "description": "RAM'de 0x20 (0xAA) ve 0x21 (0x55) adreslerindeki değerleri register'lar aracılığıyla yer değiştirir.",
        "instructions": [
            "1120",  # 00: LOAD R1, [0x20]
            "1221",  # 02: LOAD R2, [0x21]
            "3220",  # 04: STORE R2, [0x20]
            "3121",  # 06: STORE R1, [0x21]
            "C000",  # 08: HALT
        ],
        "initial_memory": {
            "20": "AA",
            "21": "55",
        },
        "watch_addresses": ["20", "21"],
    },
]


def _hex2(val: int) -> str:
    return f"{val & 0xFF:02X}"


def _hex4(val: int) -> str:
    return f"{val & 0xFFFF:04X}"


def _bin8(val: int) -> str:
    return f"{val & 0xFF:08b}"


def _ror8(val: int, shift: int) -> int:
    s = shift % 8
    v = val & 0xFF
    return ((v >> s) | ((v << (8 - s)) & 0xFF)) & 0xFF


def decode_instruction(ir: int) -> dict[str, Any]:
    """Decode a 16-bit Brookshear instruction into structured metadata."""
    op = (ir >> 12) & 0xF
    r = (ir >> 8) & 0xF
    s = (ir >> 4) & 0xF
    t = ir & 0xF
    xy = ir & 0xFF
    hex_code = _hex4(ir)

    if op == 0x1:
        return {
            "opcode": "1",
            "mnemonic": "LOAD",
            "asm": f"LOAD  R{r:X}, [0x{xy:02X}]",
            "detail": f"RAM[0x{xy:02X}] adresindeki değeri R{r:X} register'ına yükle.",
            "read_regs": [],
            "write_regs": [r],
            "read_mem": [xy],
            "write_mem": [],
            "hex": hex_code,
        }
    if op == 0x2:
        return {
            "opcode": "2",
            "mnemonic": "LOADI",
            "asm": f"LOADI R{r:X}, 0x{xy:02X}",
            "detail": f"Sabit 0x{xy:02X} ({xy}) değerini doğrudan R{r:X} register'ına yaz.",
            "read_regs": [],
            "write_regs": [r],
            "read_mem": [],
            "write_mem": [],
            "hex": hex_code,
        }
    if op == 0x3:
        return {
            "opcode": "3",
            "mnemonic": "STORE",
            "asm": f"STORE R{r:X}, [0x{xy:02X}]",
            "detail": f"R{r:X} register'ındaki değeri RAM[0x{xy:02X}] adresine yaz.",
            "read_regs": [r],
            "write_regs": [],
            "read_mem": [],
            "write_mem": [xy],
            "hex": hex_code,
        }
    if op == 0x4:
        return {
            "opcode": "4",
            "mnemonic": "MOVE",
            "asm": f"MOVE  R{s:X} → R{t:X}",
            "detail": f"R{s:X} register'ının değerini R{t:X} register'ına kopyala.",
            "read_regs": [s],
            "write_regs": [t],
            "read_mem": [],
            "write_mem": [],
            "hex": hex_code,
        }
    if op == 0x5:
        return {
            "opcode": "5",
            "mnemonic": "ADD",
            "asm": f"ADD   R{r:X}, R{s:X}, R{t:X}",
            "detail": f"R{s:X} + R{t:X} toplamını hesapla ve sonucu R{r:X} register'ına yaz.",
            "read_regs": [s, t],
            "write_regs": [r],
            "read_mem": [],
            "write_mem": [],
            "hex": hex_code,
        }
    if op == 0x7:
        return {
            "opcode": "7",
            "mnemonic": "OR",
            "asm": f"OR    R{r:X}, R{s:X}, R{t:X}",
            "detail": f"R{s:X} | R{t:X} (Bitwise OR) sonucunu R{r:X} register'ına yaz.",
            "read_regs": [s, t],
            "write_regs": [r],
            "read_mem": [],
            "write_mem": [],
            "hex": hex_code,
        }
    if op == 0x8:
        return {
            "opcode": "8",
            "mnemonic": "AND",
            "asm": f"AND   R{r:X}, R{s:X}, R{t:X}",
            "detail": f"R{s:X} & R{t:X} (Bitwise AND) sonucunu R{r:X} register'ına yaz.",
            "read_regs": [s, t],
            "write_regs": [r],
            "read_mem": [],
            "write_mem": [],
            "hex": hex_code,
        }
    if op == 0x9:
        return {
            "opcode": "9",
            "mnemonic": "XOR",
            "asm": f"XOR   R{r:X}, R{s:X}, R{t:X}",
            "detail": f"R{s:X} ^ R{t:X} (Bitwise XOR) sonucunu R{r:X} register'ına yaz.",
            "read_regs": [s, t],
            "write_regs": [r],
            "read_mem": [],
            "write_mem": [],
            "hex": hex_code,
        }
    if op == 0xA:
        return {
            "opcode": "A",
            "mnemonic": "ROT",
            "asm": f"ROT   R{r:X}, {t}",
            "detail": f"R{r:X} register'ındaki bitleri sağa doğru {t} bit döndür.",
            "read_regs": [r],
            "write_regs": [r],
            "read_mem": [],
            "write_mem": [],
            "hex": hex_code,
        }
    if op == 0xB:
        return {
            "opcode": "B",
            "mnemonic": "JUMP",
            "asm": f"JUMP  0x{xy:02X} if R{r:X}==R0",
            "detail": f"Eğer R{r:X} == R0 ise Program Counter (PC) değerini 0x{xy:02X} yap.",
            "read_regs": [r, 0],
            "write_regs": [],
            "read_mem": [],
            "write_mem": [],
            "hex": hex_code,
        }
    if op == 0xC:
        return {
            "opcode": "C",
            "mnemonic": "HALT",
            "asm": "HALT",
            "detail": "İşlemciyi durdur (program sonu).",
            "read_regs": [],
            "write_regs": [],
            "read_mem": [],
            "write_mem": [],
            "hex": hex_code,
        }

    return {
        "opcode": f"{op:X}",
        "mnemonic": "NOP",
        "asm": f"NOP   ({hex_code})",
        "detail": f"Tanımsız / boş komut ({hex_code}), işlem yapılmadan geçilir.",
        "read_regs": [],
        "write_regs": [],
        "read_mem": [],
        "write_mem": [],
        "hex": hex_code,
    }


def _parse_hex_instructions(instructions: list[str]) -> list[int]:
    parsed: list[int] = []
    for idx, raw in enumerate(instructions):
        # Allow inline comments starting with ; or #
        clean = raw.split(";")[0].split("#")[0].strip().replace("0x", "").replace("0X", "").replace(" ", "")
        if not clean:
            continue
        if len(clean) != 4:
            raise ValueError(f"Satır {idx + 1}: Komut 4 hex karakter olmalıdır (gelen: '{raw.strip()}').")
        try:
            val = int(clean, 16)
        except ValueError as exc:
            raise ValueError(f"Satır {idx + 1}: Geçersiz hex değer '{raw.strip()}'.") from exc
        parsed.append(val)
    if not parsed:
        raise ValueError("En az bir geçerli 4 haneli hex komut girilmelidir.")
    if len(parsed) * 2 > MEM_SIZE:
        raise ValueError(f"Program bellek sınırını ({MEM_SIZE} byte) aşıyor.")
    return parsed


def _parse_initial_memory(initial_memory: dict[str, str] | None) -> dict[int, int]:
    result: dict[int, int] = {}
    if not initial_memory:
        return result
    for raw_addr, raw_val in initial_memory.items():
        addr_str = str(raw_addr).strip().replace("0x", "").replace("0X", "")
        val_str = str(raw_val).strip().replace("0x", "").replace("0X", "")
        if not addr_str or not val_str:
            continue
        try:
            addr = int(addr_str, 16)
            val = int(val_str, 16)
        except ValueError as exc:
            raise ValueError(f"Geçersiz bellek tanımı: {raw_addr}={raw_val}") from exc
        if not (0 <= addr < MEM_SIZE):
            raise ValueError(f"Bellek adresi 0x00–0xFF aralığında olmalıdır: {raw_addr}")
        result[addr] = val & 0xFF
    return result


def get_cpu_catalog() -> dict[str, Any]:
    """Return built-in Mini CPU presets and the Brookshear ISA reference."""
    presets_out: list[dict[str, Any]] = []
    for preset in CPU_PRESETS:
        decoded_lines = []
        for idx, hex_inst in enumerate(preset["instructions"]):
            info = decode_instruction(int(hex_inst, 16))
            decoded_lines.append({
                "addr": _hex2(idx * 2),
                "hex": info["hex"],
                "asm": info["asm"],
            })
        presets_out.append({
            **preset,
            "disassembly": decoded_lines,
        })
    return {
        "presets": presets_out,
        "opcode_ref": OPCODE_REF,
    }


def run_cpu_program(
    preset_id: str | None = None,
    instructions: list[str] | None = None,
    initial_memory: dict[str, str] | None = None,
    max_cycles: int = MAX_CYCLES,
) -> dict[str, Any]:
    """Execute a Brookshear Mini CPU program and return a complete Fetch-Decode-Execute trace."""
    name = "Özel Program"
    description = "Kullanıcı tarafından girilen 16-bit Brookshear makine kodu."
    watch_addresses: list[int] = []

    if preset_id and not instructions:
        preset = next((p for p in CPU_PRESETS if p["id"] == preset_id), None)
        if not preset:
            raise ValueError(f"Bilinmeyen CPU programı: {preset_id}")
        name = preset["name"]
        description = preset["description"]
        instructions = list(preset["instructions"])
        initial_memory = dict(preset["initial_memory"])
        watch_addresses = [int(a, 16) for a in preset.get("watch_addresses", [])]

    if not instructions:
        raise ValueError("Çalıştırılacak komut bulunamadı.")

    parsed_insts = _parse_hex_instructions(instructions)
    parsed_mem = _parse_initial_memory(initial_memory)

    memory = [0] * MEM_SIZE
    regs = [0] * NUM_REGISTERS
    pc = 0
    ir = 0
    halted = False

    program_lines: list[dict[str, str]] = []
    for idx, inst in enumerate(parsed_insts):
        addr = idx * 2
        memory[addr] = (inst >> 8) & 0xFF
        memory[addr + 1] = inst & 0xFF
        info = decode_instruction(inst)
        program_lines.append({
            "addr": _hex2(addr),
            "hex": info["hex"],
            "asm": info["asm"],
        })

    for addr, val in parsed_mem.items():
        memory[addr] = val
        if addr not in watch_addresses:
            watch_addresses.append(addr)

    steps: list[dict[str, Any]] = []

    def snapshot(
        phase: str,
        cycle: int,
        explanation: str,
        active_addr: int | None = None,
        decoded: dict[str, Any] | None = None,
        read_regs: list[int] | None = None,
        write_regs: list[int] | None = None,
        read_mem: list[int] | None = None,
        write_mem: list[int] | None = None,
        pc_changed: bool = False,
        ir_changed: bool = False,
        alu_info: str = "",
    ) -> None:
        variables: dict[str, str] = {
            "Faz": phase.upper(),
            "Döngü (Cycle)": str(cycle),
            "PC": f"0x{_hex2(pc)}",
            "IR": f"0x{_hex4(ir)}",
        }
        if decoded:
            variables["Komut"] = decoded["asm"]
        if alu_info:
            variables["ALU / Sonuç"] = alu_info
        for w_addr in sorted(watch_addresses):
            variables[f"MEM[0x{_hex2(w_addr)}]"] = f"0x{_hex2(memory[w_addr])} ({memory[w_addr]})"

        steps.append({
            "phase": phase,
            "cycle": cycle,
            "pc": pc,
            "ir": ir,
            "halted": halted,
            "registers": list(regs),
            "memory": list(memory),
            "active_addr": active_addr,
            "decoded": decoded,
            "read_regs": list(read_regs or []),
            "write_regs": list(write_regs or []),
            "read_mem": list(read_mem or []),
            "write_mem": list(write_mem or []),
            "pc_changed": pc_changed,
            "ir_changed": ir_changed,
            "explanation": explanation,
            "variables": variables,
        })

    # Step 0: Initial loaded state
    snapshot(
        phase="init",
        cycle=0,
        explanation=f"Program belleğe yüklendi ({len(parsed_insts)} komut, 0x00–0x{_hex2(len(parsed_insts) * 2 - 1)}). Başlatmak için İleri veya Başlat'a basın.",
        active_addr=0,
    )

    cycle = 0
    truncated = False

    while not halted and cycle < max_cycles:
        if pc + 1 >= MEM_SIZE:
            halted = True
            snapshot(
                phase="halt",
                cycle=cycle,
                explanation="PC bellek sınırına ulaştı. İşlemci durduruldu.",
            )
            break

        cycle += 1
        inst_addr = pc
        hi = memory[pc]
        lo = memory[pc + 1]
        ir = (hi << 8) | lo
        pc = (pc + 2) & 0xFF

        # 1. FETCH
        snapshot(
            phase="fetch",
            cycle=cycle,
            active_addr=inst_addr,
            read_mem=[inst_addr, inst_addr + 1],
            pc_changed=True,
            ir_changed=True,
            explanation=(
                f"FETCH: RAM[0x{_hex2(inst_addr)}..0x{_hex2(inst_addr + 1)}] adresinden "
                f"0x{_hex4(ir)} komutu okunup IR'ye yüklendi; PC → 0x{_hex2(pc)}."
            ),
        )

        # 2. DECODE
        decoded = decode_instruction(ir)
        snapshot(
            phase="decode",
            cycle=cycle,
            active_addr=inst_addr,
            decoded=decoded,
            read_regs=decoded["read_regs"],
            read_mem=decoded["read_mem"],
            explanation=f"DECODE: 0x{_hex4(ir)} → {decoded['asm']}. {decoded['detail']}",
        )

        # 3. EXECUTE
        op = (ir >> 12) & 0xF
        r = (ir >> 8) & 0xF
        s = (ir >> 4) & 0xF
        t = ir & 0xF
        xy = ir & 0xFF

        if op == 0x1:  # LOAD R, [XY]
            val = memory[xy]
            regs[r] = val
            snapshot(
                phase="execute",
                cycle=cycle,
                active_addr=inst_addr,
                decoded=decoded,
                read_mem=[xy],
                write_regs=[r],
                alu_info=f"R{r:X} = 0x{_hex2(val)} ({val})",
                explanation=f"EXECUTE: RAM[0x{_hex2(xy)}] = 0x{_hex2(val)} ({val}) değeri R{r:X} register'ına yüklendi.",
            )
        elif op == 0x2:  # LOADI R, XY
            regs[r] = xy
            snapshot(
                phase="execute",
                cycle=cycle,
                active_addr=inst_addr,
                decoded=decoded,
                write_regs=[r],
                alu_info=f"R{r:X} = 0x{_hex2(xy)} ({xy})",
                explanation=f"EXECUTE: Sabit 0x{_hex2(xy)} ({xy}) değeri R{r:X} register'ına yazıldı.",
            )
        elif op == 0x3:  # STORE R, [XY]
            val = regs[r]
            memory[xy] = val
            if xy not in watch_addresses:
                watch_addresses.append(xy)
            snapshot(
                phase="execute",
                cycle=cycle,
                active_addr=inst_addr,
                decoded=decoded,
                read_regs=[r],
                write_mem=[xy],
                alu_info=f"MEM[0x{_hex2(xy)}] = 0x{_hex2(val)}",
                explanation=f"EXECUTE: R{r:X} (0x{_hex2(val)} / {val}) değeri RAM[0x{_hex2(xy)}] hücresine yazıldı.",
            )
        elif op == 0x4:  # MOVE S -> T
            val = regs[s]
            regs[t] = val
            snapshot(
                phase="execute",
                cycle=cycle,
                active_addr=inst_addr,
                decoded=decoded,
                read_regs=[s],
                write_regs=[t],
                alu_info=f"R{t:X} = 0x{_hex2(val)}",
                explanation=f"EXECUTE: R{s:X} (0x{_hex2(val)}) değeri R{t:X} register'ına kopyalandı.",
            )
        elif op == 0x5:  # ADD R, S, T
            a_val, b_val = regs[s], regs[t]
            res = (a_val + b_val) & 0xFF
            regs[r] = res
            snapshot(
                phase="execute",
                cycle=cycle,
                active_addr=inst_addr,
                decoded=decoded,
                read_regs=[s, t],
                write_regs=[r],
                alu_info=f"{a_val} + {b_val} = {res} (0x{_hex2(res)})",
                explanation=(
                    f"EXECUTE (ALU): R{s:X} (0x{_hex2(a_val)}) + R{t:X} (0x{_hex2(b_val)}) "
                    f"= 0x{_hex2(res)} ({res}) → R{r:X} güncellendi."
                ),
            )
        elif op == 0x7:  # OR
            a_val, b_val = regs[s], regs[t]
            res = (a_val | b_val) & 0xFF
            regs[r] = res
            snapshot(
                phase="execute",
                cycle=cycle,
                active_addr=inst_addr,
                decoded=decoded,
                read_regs=[s, t],
                write_regs=[r],
                alu_info=f"{_bin8(a_val)} | {_bin8(b_val)} = 0x{_hex2(res)}",
                explanation=f"EXECUTE (ALU): R{s:X} | R{t:X} = 0x{_hex2(res)} ({_bin8(res)}) → R{r:X}.",
            )
        elif op == 0x8:  # AND
            a_val, b_val = regs[s], regs[t]
            res = (a_val & b_val) & 0xFF
            regs[r] = res
            snapshot(
                phase="execute",
                cycle=cycle,
                active_addr=inst_addr,
                decoded=decoded,
                read_regs=[s, t],
                write_regs=[r],
                alu_info=f"{_bin8(a_val)} & {_bin8(b_val)} = 0x{_hex2(res)}",
                explanation=f"EXECUTE (ALU): R{s:X} & R{t:X} = 0x{_hex2(res)} ({_bin8(res)}) → R{r:X}.",
            )
        elif op == 0x9:  # XOR
            a_val, b_val = regs[s], regs[t]
            res = (a_val ^ b_val) & 0xFF
            regs[r] = res
            snapshot(
                phase="execute",
                cycle=cycle,
                active_addr=inst_addr,
                decoded=decoded,
                read_regs=[s, t],
                write_regs=[r],
                alu_info=f"{_bin8(a_val)} ^ {_bin8(b_val)} = 0x{_hex2(res)}",
                explanation=f"EXECUTE (ALU): R{s:X} ^ R{t:X} = 0x{_hex2(res)} ({_bin8(res)}) → R{r:X}.",
            )
        elif op == 0xA:  # ROTATE right
            before = regs[r]
            res = _ror8(before, t)
            regs[r] = res
            snapshot(
                phase="execute",
                cycle=cycle,
                active_addr=inst_addr,
                decoded=decoded,
                read_regs=[r],
                write_regs=[r],
                alu_info=f"0x{_hex2(before)} >>> {t} = 0x{_hex2(res)}",
                explanation=f"EXECUTE (ALU): R{r:X} (0x{_hex2(before)}) sağa {t} bit döndürüldü → 0x{_hex2(res)} ({_bin8(res)}).",
            )
        elif op == 0xB:  # JUMP if R == R0
            if regs[r] == regs[0]:
                pc = xy
                snapshot(
                    phase="jump",
                    cycle=cycle,
                    active_addr=inst_addr,
                    decoded=decoded,
                    read_regs=[r, 0],
                    pc_changed=True,
                    alu_info=f"R{r:X}==R0 (0x{_hex2(regs[r])}) → PC=0x{_hex2(xy)}",
                    explanation=(
                        f"EXECUTE (JUMP): R{r:X} (0x{_hex2(regs[r])}) == R0 (0x{_hex2(regs[0])}) "
                        f"koşulu sağlandı! PC → 0x{_hex2(xy)} adresine zıpladı."
                    ),
                )
            else:
                snapshot(
                    phase="execute",
                    cycle=cycle,
                    active_addr=inst_addr,
                    decoded=decoded,
                    read_regs=[r, 0],
                    alu_info=f"R{r:X} (0x{_hex2(regs[r])}) ≠ R0 (0x{_hex2(regs[0])})",
                    explanation=(
                        f"EXECUTE (JUMP): R{r:X} (0x{_hex2(regs[r])}) ≠ R0 (0x{_hex2(regs[0])}) "
                        f"olduğu için zıplama yapılmadı, PC 0x{_hex2(pc)} ile devam ediyor."
                    ),
                )
        elif op == 0xC:  # HALT
            halted = True
            snapshot(
                phase="halt",
                cycle=cycle,
                active_addr=inst_addr,
                decoded=decoded,
                alu_info="HALTED",
                explanation=f"EXECUTE (HALT): İşlemci {cycle} döngüde başarıyla durdu.",
            )
        else:
            snapshot(
                phase="execute",
                cycle=cycle,
                active_addr=inst_addr,
                decoded=decoded,
                explanation=f"EXECUTE (NOP): 0x{_hex4(ir)} komutu işlem yapmadan geçildi.",
            )

    if not halted and cycle >= max_cycles:
        truncated = True
        snapshot(
            phase="halt",
            cycle=cycle,
            explanation=f"Güvenlik sınırı ({max_cycles} döngü) aşıldı — olası sonsuz döngü nedeniyle durduruldu.",
        )

    return {
        "preset_id": preset_id,
        "name": name,
        "description": description,
        "program_lines": program_lines,
        "raw_instructions": [p["hex"] for p in program_lines],
        "initial_memory": {_hex2(k): _hex2(v) for k, v in sorted(parsed_mem.items())},
        "total_cycles": cycle,
        "truncated": truncated,
        "steps": steps,
    }
