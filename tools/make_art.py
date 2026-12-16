#!/usr/bin/env python3
"""Generate all original SVG art for «تعلّم معي» by code.

FACELESS HARD RULE (drawing-graphics-team skill §0 + Ali 2026-12-05):
no eyes, no mouth, no eyebrows, no face anywhere — not on the guide, not on
animals. Characters read from body shape, posture, colour and accessories.
Warm flat fills, ink #1F2937 outlines, transparent background.

Output: public/art/guide.svg, public/art/apple.svg,
        public/art/letters/<id>.svg (28), public/art/animals/<id>.svg (10).
Run: python3 tools/make_art.py
"""
from __future__ import annotations

import os

INK = "#1F2937"
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "art")


def svg(body: str) -> str:
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" '
        'width="200" height="200" role="img">\n' + body + "\n</svg>\n"
    )


def el(tag: str, attrs: str) -> str:
    # Konan 2026-12-15: 16/40 SVGs carried duplicate attributes (the
    # helpers' defaults plus an `extra` override of the same name) —
    # invalid XML that strict parsers reject. Later occurrences win
    # (the override the caller intended), first position is kept.
    import re

    seen: dict[str, str] = {}
    order: list[str] = []
    for name, value in re.findall(r'([A-Za-z_:][\w:.-]*)="([^"]*)"', attrs):
        if name not in seen:
            order.append(name)
        seen[name] = value
    merged = " ".join(f'{name}="{seen[name]}"' for name in order)
    return f"  <{tag} {merged} />"


def c(cx, cy, r, fill, extra="") -> str:
    return el("circle", f'cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" stroke="{INK}" stroke-width="4" {extra}')


def e(cx, cy, rx, ry, fill, extra="") -> str:
    return el(
        "ellipse",
        f'cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{fill}" stroke="{INK}" stroke-width="4" {extra}',
    )


def r(x, y, w, h, fill, rx=0, extra="") -> str:
    return el(
        "rect",
        f'x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{INK}" stroke-width="4" {extra}',
    )


def p(d: str, fill: str, extra="") -> str:
    return el("path", f'd="{d}" fill="{fill}" stroke="{INK}" stroke-width="4" stroke-linejoin="round" {extra}')


def line(x1, y1, x2, y2, color=INK, w=5) -> str:
    return el("line", f'x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{color}" stroke-width="{w}" stroke-linecap="round"')


# ---------------------------------------------------------------- pictures
def guide() -> str:
    # Friendly guide: teal robe, round blank head dome, small cap, waving arm.
    return svg("\n".join([
        # robe body
        p("M100 78 C70 78 58 110 58 150 L58 168 Q58 178 68 178 L132 178 Q142 178 142 168 L142 150 C142 110 130 78 100 78 Z", "#14B8A6"),
        # belt
        r(62, 138, 76, 12, "#F59E0B", 6),
        # head dome (blank — no features)
        c(100, 52, 30, "#FCD9A8"),
        # cap
        p("M70 52 A30 30 0 0 1 130 52 L130 46 Q100 30 70 46 Z", "#F59E0B"),
        c(100, 34, 6, "#F59E0B"),
        # waving arm (right, raised)
        p("M136 100 Q162 88 166 62", "none", 'stroke-width="10" fill="none"'),
        c(166, 56, 9, "#FCD9A8"),
        # left arm resting
        p("M64 104 Q48 118 52 136", "none", 'stroke-width="10" fill="none"'),
        # feet
        e(82, 182, 14, 7, "#8B5CF6"),
        e(118, 182, 14, 7, "#8B5CF6"),
    ]))


def apple() -> str:
    return svg("\n".join([
        c(100, 112, 52, "#E5484D"),
        p("M100 62 Q100 40 118 34", "none", 'stroke-width="6" fill="none"'),
        p("M104 58 Q132 36 152 52 Q132 74 104 58 Z", "#22C55E"),
    ]))


def lion() -> str:
    return svg("\n".join([
        c(100, 92, 58, "#F59E0B"),  # mane
        c(100, 92, 36, "#FCD9A8"),  # blank head
        c(62, 52, 12, "#F59E0B"), c(138, 52, 12, "#F59E0B"),  # ears
        e(100, 168, 46, 22, "#F59E0B"),  # body
        c(72, 178, 10, "#FCD9A8"), c(128, 178, 10, "#FCD9A8"),
    ]))


def duck() -> str:
    return svg("\n".join([
        e(100, 128, 58, 40, "#FACC15"),  # body
        c(128, 74, 28, "#FACC15"),  # head (blank)
        p("M52 128 Q30 118 34 140 Q48 150 58 142 Z", "#F97316"),  # tail
        e(100, 128, 30, 18, "#FDE68A"),  # wing
    ]))


def fox() -> str:
    return svg("\n".join([
        p("M66 78 L58 34 L92 58 Z", "#EA580C"),  # ear L
        p("M134 78 L142 34 L108 58 Z", "#EA580C"),  # ear R
        c(100, 92, 38, "#F97316"),  # head (blank)
        e(100, 160, 48, 26, "#F97316"),  # body
        p("M140 168 Q178 160 172 128 Q150 132 142 152 Z", "#FDE68A"),  # tail
    ]))


def camel() -> str:
    return svg("\n".join([
        e(96, 128, 52, 34, "#D9A066"),  # body
        c(96, 100, 26, "#D9A066"),  # hump
        p("M140 118 Q152 76 146 52", "none", 'stroke-width="14" fill="none"'),
        c(146, 46, 16, "#D9A066"),  # head (blank)
        line(66, 158, 66, 184), line(84, 160, 84, 184),
        line(112, 160, 112, 184), line(128, 158, 128, 184),
    ]))


def horse() -> str:
    return svg("\n".join([
        e(92, 130, 52, 32, "#92400E"),  # body
        p("M128 118 Q142 74 134 48", "none", 'stroke-width="16" fill="none"'),
        c(134, 42, 17, "#92400E"),  # head (blank)
        p("M120 62 Q108 88 112 112 L126 108 Q122 84 130 64 Z", "#451A03"),  # mane
        line(58, 158, 58, 184), line(78, 160, 78, 184),
        line(108, 160, 108, 184), line(126, 158, 126, 184),
        p("M46 128 Q28 120 32 140 Q44 150 52 142 Z", "#451A03"),  # tail
    ]))


def sheep() -> str:
    return svg("\n".join([
        c(78, 128, 30, "#FFFFFF"), c(106, 118, 32, "#FFFFFF"), c(124, 138, 28, "#FFFFFF"),
        c(88, 146, 28, "#FFFFFF"), c(112, 148, 26, "#FFFFFF"),  # cloud body
        c(146, 84, 20, "#1F2937"),  # head (blank, dark)
        line(84, 158, 84, 182), line(104, 160, 104, 182), line(122, 158, 122, 182),
    ]))


def chicken() -> str:
    return svg("\n".join([
        e(96, 128, 50, 40, "#FFFFFF"),  # body
        c(132, 80, 26, "#FFFFFF"),  # head (blank)
        p("M122 56 Q128 36 138 48 Q146 38 148 54 Q140 62 132 58 Z", "#E5484D"),  # comb
        e(96, 128, 26, 16, "#FDE68A"),  # wing
        line(78, 164, 78, 184), line(100, 166, 100, 184),
    ]))


def wolf() -> str:
    return svg("\n".join([
        p("M68 74 L62 32 L94 56 Z", "#6B7280"),
        p("M132 74 L138 32 L106 56 Z", "#6B7280"),
        c(100, 90, 36, "#9CA3AF"),  # head (blank)
        e(100, 158, 48, 26, "#9CA3AF"),  # body
        p("M142 164 Q176 156 170 126 Q150 132 144 150 Z", "#6B7280"),  # tail
    ]))


def pomegranate() -> str:
    return svg("\n".join([
        c(100, 118, 52, "#DC2626"),
        p("M84 72 L92 48 L100 64 L108 46 L116 70 Z", "#B91C1C"),  # crown
        p("M100 66 Q100 46 116 40", "none", 'stroke-width="6" fill="none"'),
    ]))


def giraffe() -> str:
    return svg("\n".join([
        e(96, 140, 48, 30, "#FACC15"),  # body
        c(78, 138, 8, "#B45309"), c(104, 146, 8, "#B45309"), c(120, 132, 7, "#B45309"),  # spots
        p("M128 128 Q138 84 132 52", "none", 'stroke-width="14" fill="none"'),
        c(132, 44, 16, "#FACC15"),  # head (blank)
        line(60, 166, 60, 186), line(80, 168, 80, 186),
        line(112, 168, 112, 186), line(128, 166, 128, 186),
        p("M54 138 Q36 130 40 148 Q50 156 58 148 Z", "#B45309"),  # tail
    ]))


def fish() -> str:
    return svg("\n".join([
        e(96, 104, 52, 34, "#3B82F6"),  # body
        p("M146 104 L182 76 L182 132 Z", "#2563EB"),  # tail
        p("M96 74 Q110 52 128 70 Q112 78 96 74 Z", "#2563EB"),  # fin
        p("M96 134 Q110 156 128 138 Q112 130 96 134 Z", "#2563EB"),  # fin
    ]))


def sun() -> str:
    rays = "\n".join(
        line(100 + int(62 * dx), 100 + int(62 * dy), 100 + int(80 * dx), 100 + int(80 * dy), "#F59E0B", 7)
        for dx, dy in [(1, 0), (-1, 0), (0, 1), (0, -1), (0.7, 0.7), (-0.7, 0.7), (0.7, -0.7), (-0.7, -0.7)]
    )
    return svg("\n".join([rays, c(100, 100, 44, "#FACC15")]))


def falcon() -> str:
    return svg("\n".join([
        e(100, 118, 40, 48, "#78350F"),  # body
        c(100, 58, 22, "#78350F"),  # head (blank)
        p("M64 108 Q28 96 22 128 Q52 140 66 128 Z", "#92400E"),  # wing L
        p("M136 108 Q172 96 178 128 Q148 140 134 128 Z", "#92400E"),  # wing R
        p("M84 160 L100 188 L116 160 Z", "#FDE68A"),  # tail
    ]))


def frog() -> str:
    return svg("\n".join([
        e(100, 122, 56, 40, "#22C55E"),  # body
        c(72, 84, 20, "#22C55E"), c(128, 84, 20, "#22C55E"),  # head bumps (blank)
        e(52, 150, 18, 10, "#16A34A"), e(148, 150, 18, 10, "#16A34A"),  # feet
        p("M78 122 Q100 138 122 122", "none", 'stroke-width="4" fill="none"'),
    ]))


def bird() -> str:
    return svg("\n".join([
        e(96, 118, 46, 32, "#60A5FA"),  # body
        c(132, 84, 24, "#60A5FA"),  # head (blank)
        p("M56 118 Q30 108 36 132 Q50 142 60 132 Z", "#3B82F6"),  # tail
        e(96, 118, 26, 14, "#DBEAFE"),  # wing
        line(84, 148, 84, 168), line(102, 148, 102, 168),
    ]))


def deer() -> str:
    return svg("\n".join([
        e(96, 132, 48, 30, "#D9A066"),  # body
        p("M132 122 Q142 82 136 54", "none", 'stroke-width="12" fill="none"'),
        c(136, 48, 15, "#D9A066"),  # head (blank)
        p("M126 38 Q118 18 130 14 M146 38 Q154 18 142 14", "none", 'stroke-width="5" fill="none"'),  # antlers
        line(62, 158, 62, 184), line(80, 160, 80, 184),
        line(112, 160, 112, 184), line(128, 158, 128, 184),
    ]))


def sparrow() -> str:
    return svg("\n".join([
        e(96, 118, 42, 30, "#A16207"),  # body
        c(130, 86, 22, "#A16207"),  # head (blank)
        p("M60 118 Q36 110 40 130 Q52 138 60 130 Z", "#78350F"),  # tail
        e(96, 118, 22, 12, "#FDE68A"),  # wing
        line(86, 146, 86, 166), line(104, 146, 104, 166),
    ]))


def gazelle() -> str:
    return svg("\n".join([
        e(94, 134, 46, 28, "#EAB308"),  # body
        p("M128 124 Q138 86 132 56", "none", 'stroke-width="12" fill="none"'),
        c(132, 50, 14, "#EAB308"),  # head (blank)
        p("M124 40 Q120 20 130 16 M140 40 Q146 20 136 16", "none", 'stroke-width="4" fill="none"'),  # horns
        line(62, 160, 62, 184), line(78, 162, 78, 184),
        line(110, 162, 110, 184), line(124, 160, 124, 184),
    ]))


def elephant() -> str:
    return svg("\n".join([
        e(98, 122, 56, 42, "#9CA3AF"),  # body
        c(142, 96, 26, "#9CA3AF"),  # head (blank)
        c(128, 92, 16, "#6B7280"),  # big ear
        p("M160 100 Q172 124 158 146", "none", 'stroke-width="12" fill="none"'),  # trunk
        line(58, 158, 58, 184), line(80, 162, 80, 184),
        line(116, 162, 116, 184), line(136, 158, 136, 184),
    ]))


def moon() -> str:
    # True crescent path (two arcs) — no background-colour cut-out trick.
    return svg("\n".join([
        p("M128 52 A52 52 0 1 0 128 148 A44 44 0 1 1 128 52 Z", "#FACC15"),
        c(150, 52, 6, "#FACC15", 'stroke="none"'),
        c(164, 74, 4, "#FACC15", 'stroke="none"'),
    ]))


def book() -> str:
    return svg("\n".join([
        r(44, 58, 112, 84, "#3B82F6", 8),
        r(52, 66, 96, 68, "#FFFFFF", 6),
        line(100, 66, 100, 134),
        line(62, 84, 92, 84), line(62, 100, 92, 100), line(62, 116, 92, 116),
        line(108, 84, 138, 84), line(108, 100, 138, 100), line(108, 116, 138, 116),
    ]))


def lemon() -> str:
    return svg("\n".join([
        e(100, 110, 56, 36, "#FACC15"),
        p("M152 100 Q168 92 170 108 Q156 116 152 100 Z", "#FACC15"),  # tip
        p("M48 100 Q32 92 30 108 Q44 116 48 100 Z", "#FACC15"),
        p("M100 76 Q118 52 142 56 Q128 78 100 76 Z", "#22C55E"),  # leaf
    ]))


def banana() -> str:
    return svg("\n".join([
        p("M52 62 Q56 140 128 150 Q160 152 168 128 Q150 148 116 140 Q78 130 74 66 Z", "#FACC15"),
        r(48, 52, 26, 16, "#92400E", 6),  # stem
    ]))


def bee() -> str:
    return svg("\n".join([
        e(100, 110, 44, 32, "#FACC15"),  # body
        r(88, 80, 10, 60, "#1F2937", 5, 'stroke="none"'),  # stripe
        r(108, 80, 10, 60, "#1F2937", 5, 'stroke="none"'),
        e(78, 78, 22, 12, "#DBEAFE", 'transform="rotate(-30 78 78)"'),  # wing
        e(122, 78, 22, 12, "#DBEAFE", 'transform="rotate(30 122 78)"'),
    ]))


def gift() -> str:
    return svg("\n".join([
        r(52, 92, 96, 76, "#E5484D", 8),
        r(44, 70, 112, 26, "#F59E0B", 8),
        r(92, 70, 16, 98, "#F59E0B", 0),
        p("M100 70 Q76 44 62 56 Q70 76 100 70 Z", "#F59E0B"),  # bow L
        p("M100 70 Q124 44 138 56 Q130 76 100 70 Z", "#F59E0B"),  # bow R
    ]))


def rose() -> str:
    return svg("\n".join([
        line(100, 110, 100, 178, "#22C55E", 7),
        p("M100 150 Q76 138 70 158 Q92 168 100 150 Z", "#22C55E"),
        c(100, 84, 34, "#F472B6"),
        c(100, 84, 20, "#EC4899"),
        c(100, 84, 9, "#FBCFE8"),
    ]))


def hand() -> str:
    return svg("\n".join([
        r(64, 88, 18, 44, "#FCD9A8", 9),  # finger 1
        r(84, 74, 18, 58, "#FCD9A8", 9),  # finger 2
        r(104, 74, 18, 58, "#FCD9A8", 9),  # finger 3
        r(124, 88, 18, 44, "#FCD9A8", 9),  # finger 4
        e(103, 146, 40, 28, "#FCD9A8"),  # palm
        p("M66 138 Q44 128 46 108 Q58 106 66 122 Z", "#FCD9A8"),  # thumb
    ]))


def cat() -> str:
    return svg("\n".join([
        p("M68 76 L62 36 L94 58 Z", "#F97316"),
        p("M132 76 L138 36 L106 58 Z", "#F97316"),
        c(100, 92, 34, "#F97316"),  # head (blank)
        e(100, 156, 46, 26, "#F97316"),  # body
        p("M142 158 Q176 148 172 116", "none", 'stroke-width="10" fill="none"'),  # tail
    ]))


def dog() -> str:
    return svg("\n".join([
        e(96, 128, 52, 34, "#A16207"),  # body
        c(134, 84, 26, "#A16207"),  # head (blank)
        e(116, 78, 10, 20, "#78350F", 'transform="rotate(20 116 78)"'),  # floppy ear
        p("M48 126 Q28 118 34 138 Q46 146 54 138 Z", "#78350F"),  # tail
        line(62, 158, 62, 184), line(84, 160, 84, 184),
        line(112, 160, 112, 184), line(128, 158, 128, 184),
    ]))


def rabbit() -> str:
    return svg("\n".join([
        e(72, 52, 10, 30, "#E5E7EB", 'transform="rotate(-12 72 52)"'),  # long ear L
        e(110, 50, 10, 30, "#E5E7EB", 'transform="rotate(12 110 50)"'),  # long ear R
        c(92, 96, 30, "#FFFFFF"),  # head (blank)
        e(96, 156, 46, 24, "#FFFFFF"),  # body
        c(140, 162, 12, "#FFFFFF"),  # tail puff
    ]))


def cow() -> str:
    return svg("\n".join([
        e(96, 130, 54, 34, "#FFFFFF"),  # body
        c(76, 126, 12, "#1F2937", 'stroke="none"'),  # spot
        c(116, 140, 10, "#1F2937", 'stroke="none"'),
        c(140, 86, 24, "#FFFFFF"),  # head (blank)
        p("M126 66 Q122 48 132 44 M154 66 Q158 48 148 44", "none", 'stroke-width="5" fill="none"'),  # horns
        line(62, 160, 62, 184), line(84, 162, 84, 184),
        line(112, 162, 112, 184), line(130, 160, 130, 184),
    ]))


LETTER_ART = {
    "alif": lion, "ba": duck, "ta": apple, "tha": fox, "jim": camel,
    "ha": horse, "kha": sheep, "dal": chicken, "dhal": wolf, "ra": pomegranate,
    "zay": giraffe, "sin": fish, "shin": sun, "sad": falcon, "dad": frog,
    "tah": bird, "zah": deer, "ain": sparrow, "ghain": gazelle, "fa": elephant,
    "qaf": moon, "kaf": book, "lam": lemon, "mim": banana, "nun": bee,
    "hah": gift, "waw": rose, "ya": hand,
}

ANIMAL_ART = {
    "cat": cat, "dog": dog, "bird": sparrow, "fish": fish, "lion": lion,
    "rabbit": rabbit, "horse": horse, "duck": duck, "cow": cow, "sheep": sheep,
}


def main() -> None:
    os.makedirs(os.path.join(ROOT, "letters"), exist_ok=True)
    os.makedirs(os.path.join(ROOT, "animals"), exist_ok=True)
    files = {"guide.svg": guide(), "apple.svg": apple()}
    for name, fn in LETTER_ART.items():
        files[os.path.join("letters", f"{name}.svg")] = fn()
    for name, fn in ANIMAL_ART.items():
        files[os.path.join("animals", f"{name}.svg")] = fn()
    for rel, content in files.items():
        path = os.path.join(ROOT, rel)
        with open(path, "w", encoding="utf-8") as fh:
            fh.write(content)
    total = sum(len(c) for c in files.values())
    print(f"wrote {len(files)} SVG files, {total} bytes total")
    for rel in sorted(files):
        print(f"  {rel}")


if __name__ == "__main__":
    main()
