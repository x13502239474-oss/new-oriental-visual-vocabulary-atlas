#!/usr/bin/env python3
"""Generate original editorial typographic diagrams (SVG, 4:3) for the 238
function words that are better explained by a diagram than a photograph:
numbers, ordinals, pronouns, prepositions, conjunctions, auxiliaries,
articles, interjections, grammar terms, weekdays, months and time adverbs.

Output: site/images/words/<wordId>.svg
"""
from __future__ import annotations

import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "site" / "images" / "words"

PAPER_TOP = "#f9f6f0"
PAPER_BOT = "#efe9dd"
NAVY = "#1d3550"
INK = "#243b53"
TEAL = "#3f8d86"
TEAL_D = "#2c6f69"
TEAL_L = "#cfe3e0"
TEAL_PALE = "#e3eeec"
SAND = "#e7d8c2"
TERRA = "#c2674a"
TERRA_L = "#f2d9cf"
MUTED = "#7b8fa1"
LINE = "#c7d7d4"
GREY = "#c3cfd6"
SANS = "'Helvetica Neue', Arial, 'PingFang SC', 'Microsoft YaHei', sans-serif"
SERIF = "Georgia, 'Times New Roman', 'Songti SC', serif"


def esc(s: str) -> str:
    return html.escape(str(s), quote=True)


DEFS = f"""
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{PAPER_TOP}"/><stop offset="1" stop-color="{PAPER_BOT}"/></linearGradient>
<filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="5" stdDeviation="9" flood-color="#1d3550" flood-opacity="0.13"/></filter>
<marker id="ah" markerWidth="9" markerHeight="9" refX="6.5" refY="3.2" orient="auto"><path d="M0,0 L6.5,3.2 L0,6.4 z" fill="{TERRA}"/></marker>
<marker id="ah2" markerWidth="9" markerHeight="9" refX="6.5" refY="3.2" orient="auto"><path d="M0,0 L6.5,3.2 L0,6.4 z" fill="{TEAL_D}"/></marker>
<marker id="ahm" markerWidth="9" markerHeight="9" refX="6.5" refY="3.2" orient="auto"><path d="M0,0 L6.5,3.2 L0,6.4 z" fill="{MUTED}"/></marker>
<pattern id="dots" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="2.4" fill="{TEAL}"/></pattern>
<pattern id="dotsT" width="10" height="10" patternUnits="userSpaceOnUse"><circle cx="5" cy="5" r="2.4" fill="{TERRA}"/></pattern>
</defs>"""


def wrap(cat: str, word: str, gloss: str, body: str) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600" role="img" aria-label="{esc(word)} 图解">'
        f"{DEFS}"
        f'<rect width="800" height="600" fill="url(#bg)"/>'
        f'<rect x="16" y="16" width="768" height="568" rx="8" fill="none" stroke="{LINE}" stroke-width="1.5"/>'
        f'<text x="44" y="50" font-family="{SANS}" font-size="12" letter-spacing="2.4" fill="{MUTED}">{esc(cat)}</text>'
        f'<line x1="44" y1="62" x2="112" y2="62" stroke="{TERRA}" stroke-width="2"/>'
        f"{body}"
        f'<text x="44" y="558" font-family="{SERIF}" font-size="30" fill="{NAVY}">{esc(word)}</text>'
        f'<text x="756" y="556" text-anchor="end" font-family="{SANS}" font-size="15" fill="{MUTED}">{esc(gloss)}</text>'
        f"</svg>"
    )


# ----------------------------------------------------------------------------
# primitives
# ----------------------------------------------------------------------------
def circle(x, y, r, fill="none", stroke="none", sw=0, op=1.0, extra=""):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" opacity="{op}" {extra}/>'


def rect(x, y, w, h, rx=14, fill=TEAL_L, stroke="none", sw=0, op=1.0, extra=""):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" opacity="{op}" {extra}/>'


def line(x1, y1, x2, y2, stroke=LINE, sw=2, dash=None, marker=None, op=1.0):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    m = f' marker-end="url(#{marker})"' if marker else ""
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{stroke}" stroke-width="{sw}" opacity="{op}"{d}{m}/>'


def path(d, fill="none", stroke="none", sw=2, op=1.0, dash=None, marker=None, cap="round"):
    da = f' stroke-dasharray="{dash}"' if dash else ""
    m = f' marker-end="url(#{marker})"' if marker else ""
    return f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" opacity="{op}" stroke-linecap="{cap}" stroke-linejoin="round"{da}{m}/>'


def text(x, y, s, size=24, fill=NAVY, family=SERIF, weight="normal", anchor="middle", ls=0, op=1.0):
    return (
        f'<text x="{x}" y="{y}" font-family="{family}" font-size="{size}" font-weight="{weight}" '
        f'fill="{fill}" text-anchor="{anchor}" letter-spacing="{ls}" opacity="{op}">{esc(s)}</text>'
    )


def person(x, y, color, active=True, s=1.0, op=1.0):
    """Simple pictogram: head + rounded torso, feet at y+50*s."""
    head = circle(x, y - 58 * s, 19 * s, fill=color, op=op)
    body = rect(x - 26 * s, y - 32 * s, 52 * s, 76 * s, rx=24 * s, fill=color, op=op)
    return head + body


def badge(cx, cy, r, glyph, fill=TERRA, fg="#fff", size=30):
    return circle(cx, cy, r, fill=fill) + text(cx, cy + size * 0.36, glyph, size=size, fill=fg, family=SANS, weight="bold")


# ----------------------------------------------------------------------------
# 1. cardinal numbers
# ----------------------------------------------------------------------------
CARDINALS = {
    "zero": 0, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7,
    "eight": 8, "nine": 9, "ten": 10, "eleven": 11, "twelve": 12, "thirteen": 13,
    "fourteen": 14, "fifteen": 15, "sixteen": 16, "seventeen": 17, "eighteen": 18,
    "nineteen": 19, "twenty": 20, "thirty": 30, "forty": 40, "sixty": 60, "seventy": 70,
    "eighty": 80, "ninety": 90, "thousand": 1000, "million": 1000000,
}


def num_plate(n: int, word: str, gloss: str) -> str:
    label = f"{n:,}"
    fs = 200 if n < 100 else (150 if n < 1000 else 108)
    ty = 292 if n < 100 else (300 if n < 1000 else 290)
    parts = []
    parts.append(circle(400, 268, 168, fill=TEAL_L, op=0.55))
    parts.append(circle(468, 214, 58, fill=TERRA_L, op=0.8))
    parts.append(text(400, ty, label, size=fs, fill=NAVY))
    if n == 0:
        parts.append(circle(400, 440, 44, fill="none", stroke=TEAL, sw=2.5, extra='stroke-dasharray="8 9"'))
        parts.append(text(400, 452, "∅", size=36, fill=TEAL, family=SANS))
    elif n <= 20:
        cols = min(n, 10)
        rows = (n + 9) // 10
        gap = 28
        r = 8 if n > 10 else 10
        for i in range(n):
            rr, cc = divmod(i, 10)
            cnt = min(10, n - rr * 10)
            x0 = 400 - (cnt - 1) * gap / 2
            parts.append(circle(x0 + cc * gap, 452 + rr * 30, r, fill=TERRA))
    elif n < 1000:
        rods = n // 10
        w, gap = 40, 14
        x0 = 400 - (rods * (w + gap) - gap) / 2
        for k in range(rods):
            x = x0 + k * (w + gap)
            parts.append(rect(x, 384, w, 110, rx=10, fill=TERRA_L, stroke=TERRA, sw=1.5))
            for j in range(10):
                parts.append(circle(x + w / 2, 396 + j * 9.6, 2.6, fill=TERRA))
    elif n == 1000:
        for row in range(2):
            for col in range(5):
                x = 250 + col * 64
                y = 370 + row * 68
                parts.append(rect(x, y, 56, 56, rx=8, fill="url(#dots)", stroke=TEAL, sw=1.2))
        parts.append(text(400, 508, "10 × 100", size=14, fill=MUTED, family=SANS, ls=1.5))
    else:
        for col in range(10):
            x = 250 + col * 34
            for row in range(10):
                y = 376 + row * 11.5
                parts.append(rect(x, y, 22, 7, rx=2, fill=TERRA if (col + row) % 2 == 0 else TERRA_L))
        parts.append(text(400, 512, "10 × 10 × 10 × 100", size=14, fill=MUTED, family=SANS, ls=1.5))
    return wrap("PLATE · CARDINAL NUMBER 数词", word, gloss, "".join(parts))


# ----------------------------------------------------------------------------
# 2. ordinal numbers
# ----------------------------------------------------------------------------
ORDINALS = {
    "first": 1, "second": 2, "third": 3, "fourth": 4, "fifth": 5, "sixth": 6,
    "seventh": 7, "eighth": 8, "ninth": 9, "tenth": 10, "eleventh": 11,
    "twelfth": 12, "thirteenth": 13, "fourteenth": 14, "fifteenth": 15,
    "sixteenth": 16, "seventeenth": 17, "eighteenth": 18, "nineteenth": 19,
    "twentieth": 20, "thirtieth": 30,
}


def ord_suffix(n: int) -> str:
    if 10 <= n % 100 <= 20:
        return "th"
    return {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th")


def ord_plate(n: int, word: str, gloss: str) -> str:
    parts = []
    parts.append(text(400, 190, f"{n}{ord_suffix(n)}", size=88, fill=TERRA))
    parts.append(line(340, 214, 460, 214, stroke=TERRA, sw=3))
    if n <= 10:
        size, gap = 54, 10
        x0 = 400 - (n * size + (n - 1) * gap) / 2
        y = 320
        for i in range(1, n + 1):
            x = x0 + (i - 1) * (size + gap)
            on = i == n
            parts.append(rect(x, y, size, size, rx=12, fill=TERRA if on else "#ffffff", stroke=TERRA if on else LINE, sw=1.6, op=1 if on else 0.9))
            parts.append(text(x + size / 2, y + size / 2 + 8, str(i), size=24, fill="#fff" if on else MUTED, family=SANS, weight="bold" if on else "normal"))
            if on:
                parts.append(path(f"M {x + size/2 - 8} {y - 14} L {x + size/2} {y - 24} L {x + size/2 + 8} {y - 14}", stroke=TERRA, sw=3))
        parts.append(line(160, 410, 640, 410, stroke=LINE, sw=1.5))
    else:
        size, gap = 42, 8
        rows = (n + 9) // 10
        y0 = 270 if rows == 2 else 252
        for i in range(1, n + 1):
            row, col = divmod(i - 1, 10)
            x = 400 - (10 * size + 9 * gap) / 2 + col * (size + gap)
            y = y0 + row * (size + 16)
            on = i == n
            parts.append(rect(x, y, size, size, rx=10, fill=TERRA if on else "#ffffff", stroke=TERRA if on else LINE, sw=1.6, op=1 if on else 0.9))
            parts.append(text(x + size / 2, y + size / 2 + 7, str(i), size=19, fill="#fff" if on else MUTED, family=SANS, weight="bold" if on else "normal"))
    return wrap("PLATE · ORDINAL NUMBER 序数词", word, gloss, "".join(parts))


# ----------------------------------------------------------------------------
# 3. pronouns and determiners
# ----------------------------------------------------------------------------
def people(total, hi, spacing=96, y=330, s=1.0, pale=GREY, badge_text=None, ring=False):
    parts = []
    x0 = 400 - (total - 1) * spacing / 2
    for i in range(total):
        x = x0 + i * spacing
        on = i in hi
        parts.append(person(x, y, TERRA if on else pale, s=s))
        if ring and on:
            parts.append(circle(x, y - 18 * s, 56 * s, fill="none", stroke=TERRA, sw=2, extra='stroke-dasharray="6 7"'))
    return "".join(parts)


def pron_possessive(word, gloss, owner_total, owner_hi, determiner=True, owner_label=None):
    """owner figures on the left, a 'possession' card on the right connected by a thread."""
    parts = []
    # owner cluster
    x0 = 250 - (owner_total - 1) * 38
    for i in range(owner_total):
        x = x0 + i * 76
        on = i in owner_hi
        parts.append(person(x, 330, TERRA if on else GREY, s=0.82))
    # possession card
    cx, cy = 560, 318
    parts.append(rect(cx - 92, cy - 92, 184, 184, rx=22, fill="#ffffff", stroke=TERRA if determiner else TEAL, sw=2, op=0.96))
    parts.append(f'<path d="M {cx} {cy + 22} c -34 -26 -56 -44 -56 -68 a 28 28 0 0 1 50 -18 a 28 28 0 0 1 50 18 c 0 24 -22 42 -56 68 z" fill="{TERRA if determiner else TEAL}" transform="translate(0,-6)"/>')
    parts.append(line(250 + (owner_total - 1) * 38, 366, cx - 100, 366, stroke=TERRA if determiner else TEAL, sw=2, dash="7 7"))
    parts.append(circle(cx - 92, 366, 6, fill=TERRA if determiner else TEAL))
    parts.append(text(cx, 452, "belongs to", size=13, fill=MUTED, family=SANS, ls=1.2))
    if owner_label:
        parts.append(text(250, 430, owner_label, size=13, fill=MUTED, family=SANS, ls=1.2))
    return wrap("PLATE · POSSESSIVE PRONOUN 物主代词", word, gloss, "".join(parts))


def pron_reflexive(word, gloss, total=1):
    parts = []
    spacing = 0 if total == 1 else 84
    x0 = 400 - (total - 1) * spacing / 2
    for i in range(total):
        x = x0 + i * spacing
        parts.append(person(x, 330, TERRA, s=1.05))
        r = 74
        parts.append(path(f"M {x + r * 0.72} {330 - 78} A {r} {r} 0 1 1 {x + r * 0.72} {330 - 10}", stroke=TEAL_D, sw=3.4, marker="ah2"))
    parts.append(text(400, 470, "self", size=14, fill=MUTED, family=SANS, ls=2))
    return wrap("PLATE · REFLEXIVE PRONOUN 反身代词", word, gloss, "".join(parts))


def pron_demonstrative(word, gloss, near: bool, plural: bool):
    parts = []
    # horizon
    parts.append(line(80, 420, 720, 420, stroke=LINE, sw=1.5))
    parts.append(text(150, 452, "NEAR", size=13, fill=MUTED, family=SANS, ls=2))
    parts.append(text(650, 452, "FAR", size=13, fill=MUTED, family=SANS, ls=2))
    n = 3 if plural else 1
    # near cluster (left, large)
    for i in range(n):
        x = 200 + (i - (n - 1) / 2) * 66
        on = near
        parts.append(circle(x, 372, 27, fill=TERRA if on else GREY, op=1 if on else 0.55))
    if near:
        parts.append(circle(200, 372, 66, fill="none", stroke=TERRA, sw=2, extra='stroke-dasharray="6 7"'))
        parts.append(path("M 126 472 Q 150 430 190 414", stroke=TERRA, sw=2.4, marker="ah"))
    # far cluster (right, small)
    for i in range(n):
        x = 600 + (i - (n - 1) / 2) * 30
        on = not near
        parts.append(circle(x, 404, 13, fill=TEAL if on else GREY, op=1 if on else 0.55))
    if not near:
        parts.append(circle(600, 404, 34, fill="none", stroke=TEAL_D, sw=2, extra='stroke-dasharray="5 6"'))
        parts.append(path("M 668 464 Q 646 432 616 420", stroke=TEAL_D, sw=2.4, marker="ah2"))
    return wrap("PLATE · DEMONSTRATIVE 指示代词", word, gloss, "".join(parts))


def pron_interrogative(word, gloss, kind: str):
    parts = []
    if kind == "who":
        parts.append(person(300, 330, TERRA, s=1.0))
        parts.append(badge(470, 250, 60, "?", size=54))
        parts.append(path("M 380 310 Q 410 290 418 270", stroke=MUTED, sw=2, dash="5 6"))
    elif kind == "whom":
        parts.append(person(300, 330, GREY, s=1.0))
        parts.append(person(470, 330, TERRA, s=1.0))
        parts.append(path("M 356 318 Q 390 300 416 312", stroke=TERRA, sw=2.6, marker="ah"))
        parts.append(badge(600, 240, 52, "?", size=46))
    elif kind == "whose":
        parts.append(person(280, 330, TERRA, s=0.9))
        parts.append(line(330, 350, 520, 350, stroke=TERRA, sw=2, dash="7 7"))
        parts.append(rect(520, 288, 130, 130, rx=18, fill="#fff", stroke=TERRA, sw=2))
        parts.append(circle(585, 353, 26, fill=TERRA_L))
        parts.append(badge(640, 250, 44, "?", size=40))
    elif kind == "which":
        for i, col in enumerate([GREY, GREY, GREY]):
            x = 230 + i * 130
            parts.append(rect(x, 290, 90, 90, rx=14, fill="#fff", stroke=LINE, sw=1.6))
            parts.append(circle(x + 45, 335, 22, fill=col))
        parts.append(rect(490, 276, 118, 118, rx=16, fill=TERRA_L, stroke=TERRA, sw=2.4))
        parts.append(circle(549, 335, 26, fill=TERRA))
        parts.append(badge(660, 236, 44, "?", size=40))
    else:  # what
        parts.append(rect(290, 270, 160, 130, rx=18, fill="#fff", stroke=TEAL, sw=2))
        parts.append(path("M 290 300 L 370 360 L 450 300", stroke=TEAL, sw=2))
        parts.append(badge(540, 250, 56, "?", size=50))
    return wrap("PLATE · INTERROGATIVE 疑问代词", word, gloss, "".join(parts))


def pron_indefinite(word, gloss, kind: str):
    parts = []
    if kind in ("every", "some", "any", "no"):
        total = 5
        spacing = 92
        x0 = 400 - (total - 1) * spacing / 2
        for i in range(total):
            x = x0 + i * spacing
            if kind == "every":
                parts.append(person(x, 330, TERRA, s=0.88))
            elif kind == "some":
                parts.append(person(x, 330, TERRA if i in (1, 3) else GREY, s=0.88))
            elif kind == "any":
                parts.append(person(x, 330, TERRA if i == 2 else GREY, s=0.88))
                parts.append(circle(x, 300, 54, fill="none", stroke=TEAL_D, sw=1.6, extra='stroke-dasharray="5 7"'))
            else:
                parts.append(person(x, 330, GREY, s=0.88, op=0.5))
        if kind == "no":
            parts.append(line(150, 300, 650, 300, stroke=TERRA, sw=3.4))
            parts.append(text(400, 468, "0", size=34, fill=TERRA, family=SERIF))
        elif kind == "some":
            parts.append(text(400, 468, "a few of many", size=13, fill=MUTED, family=SANS, ls=1.2))
        elif kind == "any":
            parts.append(text(400, 468, "it does not matter which", size=13, fill=MUTED, family=SANS, ls=1.2))
        else:
            parts.append(text(400, 468, "all", size=13, fill=MUTED, family=SANS, ls=2))
    elif kind == "whatever":
        parts.append(rect(250, 270, 110, 110, rx=18, fill=TERRA, op=0.9))
        parts.append(circle(470, 325, 55, fill=TEAL_L, stroke=TEAL, sw=2))
        parts.append(rect(560, 270, 30, 30, rx=6, fill=NAVY, op=0.5))
        parts.append(circle(400, 325, 175, fill="none", stroke=TEAL_D, sw=2, extra='stroke-dasharray="6 9"'))
        parts.append(badge(400, 218, 30, "?", size=26))
        parts.append(text(400, 470, "anything at all", size=13, fill=MUTED, family=SANS, ls=1.2))
    elif kind == "neither":
        parts.append(person(310, 330, GREY, s=0.95, op=0.5))
        parts.append(person(490, 330, GREY, s=0.95, op=0.5))
        parts.append(line(250, 300, 550, 360, stroke=TERRA, sw=3.4))
        parts.append(line(250, 360, 550, 300, stroke=TERRA, sw=3.4))
        parts.append(text(400, 468, "not one and not the other", size=13, fill=MUTED, family=SANS, ls=1.2))
    elif kind == "none":
        parts.append(circle(400, 320, 86, fill="none", stroke=LINE, sw=2, extra='stroke-dasharray="7 8"'))
        parts.append(text(400, 352, "0", size=84, fill=TERRA))
    elif kind == "both":
        parts.append(person(310, 330, TERRA, s=1.0))
        parts.append(person(490, 330, TERRA, s=1.0))
        parts.append(path("M 310 430 Q 400 470 490 430", stroke=TEAL_D, sw=2.4))
        parts.append(circle(400, 446, 5, fill=TEAL_D))
    elif kind == "all":
        parts.append(people(4, [0, 1, 2, 3], spacing=104))
    elif kind == "each":
        parts.append(people(4, [0, 1, 2, 3], spacing=104, ring=True))
    elif kind == "many":
        parts.append(people(5, [0, 1, 2, 3, 4], spacing=84, s=0.86))
    elif kind == "few":
        parts.append(people(5, [0, 1], spacing=84, s=0.86))
        parts.append(text(400, 462, "2 of 5", size=13, fill=MUTED, family=SANS, ls=1.4))
    elif kind == "much":
        parts.append(rect(290, 250, 220, 190, rx=20, fill="#fff", stroke=TEAL, sw=2))
        parts.append(rect(302, 330, 196, 98, rx=12, fill=TEAL))
        for i in range(9):
            parts.append(circle(320 + i * 21, 330, 5, fill=TEAL_D))
        parts.append(text(400, 470, "a large amount", size=13, fill=MUTED, family=SANS, ls=1.2))
    elif kind in ("other", "another"):
        parts.append(people(4, [3] if kind == "other" else [2], spacing=100))
        if kind == "another":
            parts.append(path("M 232 246 Q 290 214 344 244", stroke=TERRA, sw=2.4, marker="ah"))
            parts.append(text(400, 468, "one more", size=13, fill=MUTED, family=SANS, ls=1.4))
        else:
            parts.append(text(400, 468, "a different one", size=13, fill=MUTED, family=SANS, ls=1.2))
    elif kind == "such":
        parts.append(person(400, 330, TERRA, s=1.0))
        for ang in range(0, 360, 45):
            import math
            x1 = 400 + math.cos(math.radians(ang)) * 80
            y1 = 300 + math.sin(math.radians(ang)) * 80
            x2 = 400 + math.cos(math.radians(ang)) * 108
            y2 = 300 + math.sin(math.radians(ang)) * 108
            parts.append(line(round(x1, 1), round(y1, 1), round(x2, 1), round(y2, 1), stroke=TERRA, sw=2.2))
        parts.append(text(400, 468, "of this kind", size=13, fill=MUTED, family=SANS, ls=1.2))
    elif kind == "thing":
        parts.append(rect(290, 260, 120, 120, rx=18, fill=TERRA, op=0.9))
        parts.append(circle(520, 320, 60, fill=TEAL_L, stroke=TEAL, sw=2))
        parts.append(badge(400, 240, 38, "?", size=32))
    else:  # nothing
        parts.append(rect(290, 260, 120, 120, rx=18, fill="none", stroke=LINE, sw=2, extra='stroke-dasharray="7 7"'))
        parts.append(circle(520, 320, 60, fill="none", stroke=LINE, sw=2, extra='stroke-dasharray="7 7"'))
        parts.append(line(290, 240, 600, 420, stroke=TERRA, sw=3))
        parts.append(text(400, 470, "nothing at all", size=13, fill=MUTED, family=SANS, ls=1.2))
    return wrap("PLATE · INDEFINITE PRONOUN 不定代词", word, gloss, "".join(parts))


def pron_plate(word: str, gloss: str) -> str:
    if word in ("I", "me", "you", "he", "him", "she", "her", "it", "we", "us", "they", "them"):
        total, hi = {
            "I": (1, [0]), "me": (1, [0]), "you": (1, [0]), "he": (1, [0]), "him": (1, [0]),
            "she": (1, [0]), "her": (1, [0]), "it": (1, [0]), "we": (2, [0, 1]),
            "us": (2, [0, 1]), "they": (3, [0, 1, 2]), "them": (3, [0, 1, 2]),
        }[word]
        if word in ("me", "him", "her", "us", "them"):
            body = people(total, hi) + path("M 180 420 Q 220 460 290 448", stroke=TEAL_D, sw=2.4, marker="ah2") + text(400, 482, "object form", size=13, fill=MUTED, family=SANS, ls=1.4)
        elif word in ("I", "he", "she", "we", "they"):
            body = people(total, hi) + text(400, 482, "subject form", size=13, fill=MUTED, family=SANS, ls=1.4)
        else:
            body = people(total, hi)
        return wrap("PLATE · PERSONAL PRONOUN 人称代词", word, gloss, body)
    if word in ("my", "your", "his", "her", "its", "our", "their"):
        cfg = {"my": (1, [0], "speaker"), "your": (1, [0], "listener"), "his": (1, [0], "he"),
               "her": (1, [0], "she"), "its": (1, [0], "it"), "our": (2, [0, 1], "we"),
               "their": (3, [0, 1, 2], "they")}[word]
        return pron_possessive(word, gloss, cfg[0], cfg[1], determiner=True, owner_label=cfg[2])
    if word in ("mine", "yours", "hers", "ours", "theirs"):
        cfg = {"mine": (1, [0], "I"), "yours": (1, [0], "you"), "hers": (1, [0], "she"),
               "ours": (2, [0, 1], "we"), "theirs": (3, [0, 1, 2], "they")}[word]
        return pron_possessive(word, gloss, cfg[0], cfg[1], determiner=False, owner_label=cfg[2])
    if word in ("myself", "yourself", "himself", "herself", "itself", "oneself"):
        return pron_reflexive(word, gloss, 1)
    if word in ("yourselves", "ourselves", "themselves"):
        return pron_reflexive(word, gloss, {"yourselves": 2, "ourselves": 2, "themselves": 3}[word])
    if word in ("this", "that", "these", "those"):
        return pron_demonstrative(word, gloss, word in ("this", "these"), word in ("these", "those"))
    if word in ("who", "whom", "whose", "which", "what"):
        return pron_interrogative(word, gloss, word)
    indef = {
        "everyone": "every", "everybody": "every", "everything": "every",
        "someone": "some", "somebody": "some", "something": "some",
        "anyone": "any", "anybody": "any", "anything": "any",
        "nobody": "no", "none": "none", "nothing": "nothing", "neither": "neither", "whatever": "whatever",
        "each": "each", "both": "both", "all": "all", "many": "many", "much": "much",
        "few": "few", "some": "some", "any": "any", "other": "other", "another": "another",
        "such": "such", "one": "one",
    }
    if word in ("everything", "something", "anything", "nothing"):
        return pron_indefinite(word, gloss, word if word == "nothing" else ("thing" if word != "anything" else "thing"))
    return pron_indefinite(word, gloss, indef[word])


# ----------------------------------------------------------------------------
# 4. prepositions / particles
# ----------------------------------------------------------------------------
def box(x, y, w=160, h=96, fill=TEAL_L, stroke=TEAL, rx=12):
    return rect(x, y, w, h, rx=rx, fill=fill, stroke=stroke, sw=2)


def ball(x, y, r=26, fill=TERRA):
    return circle(x, y, r, fill=fill)


def prep_plate(word: str, gloss: str) -> str:
    p = []
    ground = line(80, 470, 720, 470, stroke=LINE, sw=1.5)
    if word == "on":
        p.append(ground + box(300, 320, 200, 110) + ball(400, 294, 28))
        p.append(path("M 400 250 L 400 276", stroke=TERRA, sw=2.4, marker="ah"))
    elif word in ("in", "inside"):
        p.append(ground)
        p.append(rect(290, 250, 220, 170, rx=16, fill="none", stroke=TEAL, sw=2.4))
        p.append(ball(400, 390, 34))
        p.append(rect(290, 250, 220, 170, rx=16, fill=TEAL_L, op=0.28))
        p.append(text(400, 214, "inside", size=13, fill=MUTED, family=SANS, ls=1.6))
    elif word == "into":
        p.append(ground)
        p.append(rect(440, 250, 200, 170, rx=16, fill="none", stroke=TEAL, sw=2.4))
        p.append(ball(230, 300, 30))
        p.append(path("M 262 312 Q 340 370 432 388", stroke=TERRA, sw=3, marker="ah"))
    elif word == "outside":
        p.append(ground)
        p.append(rect(230, 230, 200, 190, rx=16, fill=TEAL_L, stroke=TEAL, sw=2.4))
        p.append(ball(560, 384, 34))
        p.append(circle(230, 230, 0, fill="none"))
    elif word in ("above", "over"):
        p.append(ground)
        p.append(box(300, 330, 200, 100))
        p.append(ball(400, 210, 30))
        if word == "over":
            p.append(path("M 250 250 Q 400 120 550 250", stroke=TERRA, sw=3, dash="8 8", marker="ah"))
        else:
            p.append(line(400, 250, 400, 286, stroke=TERRA, sw=2, dash="5 6"))
    elif word == "upon":
        p.append(ground)
        p.append(box(300, 330, 200, 100))
        p.append(ball(400, 296, 30))
        p.append(path("M 372 330 L 400 320 L 428 330", stroke=TERRA, sw=2.6))
    elif word in ("under", "below"):
        p.append(ground)
        p.append(box(300, 230, 200, 100))
        p.append(ball(400, 390, 28))
        p.append(line(300, 340, 500, 340, stroke=LINE, sw=1.5, dash="5 6"))
        if word == "below":
            p.append(line(240, 430, 560, 430, stroke=TEAL_D, sw=2))
            p.append(text(400, 456, "lower level", size=12, fill=MUTED, family=SANS, ls=1.4))
    elif word in ("beside", "near", "by"):
        p.append(ground)
        p.append(box(300, 290, 170, 130))
        bx = {"beside": 520, "near": 610, "by": 500}[word]
        p.append(ball(bx, 392, 30))
        if word == "near":
            p.append(line(470, 440, 610, 440, stroke=TEAL_D, sw=2, dash="5 6"))
            p.append(text(540, 462, "close", size=12, fill=MUTED, family=SANS, ls=1.4))
    elif word == "behind":
        p.append(ground)
        p.append(circle(400, 360, 42, fill=TERRA, op=0.55))
        p.append(box(330, 270, 190, 150))
        p.append(path("M 240 360 Q 290 360 320 360", stroke=TEAL_D, sw=2, dash="5 6", marker="ah2"))
    elif word == "between":
        p.append(ground)
        p.append(box(150, 310, 130, 110))
        p.append(box(520, 310, 130, 110))
        p.append(ball(400, 394, 32))
        p.append(line(290, 394, 510, 394, stroke=TEAL_D, sw=1.6, dash="5 6"))
    elif word == "among":
        p.append(ground)
        for x in (210, 400, 590):
            p.append(rect(x - 46, 310, 92, 92, rx=14, fill=TEAL_L, stroke=TEAL, sw=1.8))
        p.append(ball(400, 300, 30))
        p.append(ball(260, 400, 24))
        p.append(ball(540, 404, 24))
    elif word == "around":
        p.append(ground)
        p.append(box(320, 300, 160, 110))
        p.append(circle(400, 352, 128, fill="none", stroke=TERRA, sw=3, extra='stroke-dasharray="10 8"'))
        p.append(ball(528, 352, 26))
    elif word == "across":
        p.append(ground)
        p.append(rect(240, 300, 320, 24, rx=6, fill=SAND, stroke=TEAL, sw=1.6))
        p.append(ball(240, 276, 26))
        p.append(path("M 280 276 L 520 276", stroke=TERRA, sw=2.8, marker="ah"))
    elif word == "through":
        p.append(ground)
        p.append(rect(300, 250, 200, 160, rx=16, fill="none", stroke=TEAL, sw=2.4))
        p.append(path("M 190 330 L 610 330", stroke=TERRA, sw=3, marker="ah"))
        p.append(ball(190, 330, 24))
    elif word == "along":
        p.append(ground)
        p.append(rect(200, 300, 400, 100, rx=14, fill=TEAL_L, stroke=TEAL, sw=1.8))
        p.append(path("M 230 360 L 570 360", stroke=TERRA, sw=3, marker="ah"))
        p.append(ball(230, 360, 24))
    elif word == "against":
        p.append(ground)
        p.append(rect(430, 230, 34, 220, rx=6, fill=TEAL_L, stroke=TEAL, sw=2))
        p.append(ball(398, 360, 32))
        p.append(line(380, 360, 428, 360, stroke=TERRA, sw=2.4))
    elif word in ("toward", "toward(s)", "to"):
        p.append(ground)
        p.append(box(480, 290, 170, 130))
        p.append(ball(210, 380, 30))
        p.append(path("M 246 372 L 466 358", stroke=TERRA, sw=3, marker="ah"))
    elif word == "from":
        p.append(ground)
        p.append(box(170, 290, 170, 130))
        p.append(ball(580, 384, 30))
        p.append(path("M 350 356 L 540 378", stroke=TEAL_D, sw=3, marker="ah2"))
    elif word == "off":
        p.append(ground)
        p.append(box(300, 300, 190, 110))
        p.append(ball(530, 380, 28))
        p.append(path("M 470 300 Q 510 300 522 340", stroke=TERRA, sw=2.6, dash="6 6", marker="ah"))
    elif word == "past":
        p.append(ground)
        p.append(box(360, 300, 140, 110))
        p.append(path("M 170 420 L 640 420", stroke=TERRA, sw=3, marker="ah"))
        p.append(ball(240, 420, 26))
    elif word == "beyond":
        p.append(ground)
        p.append(box(340, 300, 140, 110))
        p.append(line(520, 470, 740, 470, stroke=LINE, sw=1.5, dash="5 7"))
        p.append(ball(630, 388, 28))
        p.append(text(630, 350, "farther", size=12, fill=MUTED, family=SANS, ls=1.4))
    elif word == "up":
        p.append(ground)
        p.append(ball(400, 380, 28))
        p.append(path("M 400 340 L 400 220", stroke=TERRA, sw=3, marker="ah"))
    elif word == "down":
        p.append(ground)
        p.append(ball(400, 220, 28))
        p.append(path("M 400 258 L 400 378", stroke=TERRA, sw=3, marker="ah"))
    elif word == "about":
        p.append(ground)
        p.append(box(330, 310, 140, 100))
        p.append(circle(400, 360, 118, fill="none", stroke=TEAL_D, sw=2.4, extra='stroke-dasharray="4 8"'))
        for ang in (0, 90, 180, 270):
            import math
            p.append(circle(round(400 + math.cos(math.radians(ang)) * 118), round(360 + math.sin(math.radians(ang)) * 118), 12, fill=TERRA))
    elif word == "of":
        p.append(ground)
        p.append(rect(300, 260, 200, 170, rx=18, fill="#fff", stroke=TEAL, sw=2))
        p.append(f'<path d="M 400 292 l 16 34 38 5 -28 26 7 38 -33 -18 -33 18 7 -38 -28 -26 38 -5 z" fill="{TERRA}"/>')
        p.append(text(400, 462, "part / belonging", size=12, fill=MUTED, family=SANS, ls=1.2))
    elif word == "for":
        p.append(ground)
        p.append(rect(220, 300, 120, 120, rx=16, fill=TERRA_L, stroke=TERRA, sw=2))
        p.append(line(220, 340, 340, 340, stroke=TERRA, sw=2))
        p.append(line(280, 300, 280, 420, stroke=TERRA, sw=2))
        p.append(person(560, 370, TEAL, s=0.86))
        p.append(path("M 350 360 Q 430 340 480 356", stroke=TEAL_D, sw=2.8, marker="ah2"))
    elif word == "with":
        p.append(ground)
        p.append(person(320, 350, TERRA, s=0.9))
        p.append(person(480, 350, TEAL, s=0.9))
        p.append(line(370, 380, 430, 380, stroke=NAVY, sw=2.4))
    elif word == "without":
        p.append(ground)
        p.append(person(400, 350, TEAL, s=0.9))
        p.append(circle(560, 350, 40, fill="none", stroke=LINE, sw=2, extra='stroke-dasharray="6 6"'))
        p.append(line(532, 322, 588, 378, stroke=TERRA, sw=3))
        p.append(text(400, 462, "not having", size=12, fill=MUTED, family=SANS, ls=1.4))
    elif word == "except":
        p.append(ground)
        for i in range(5):
            x = 180 + i * 110
            if i == 2:
                p.append(circle(x, 380, 30, fill=GREY, op=0.45))
                p.append(line(x - 30, 350, x + 30, 410, stroke=TERRA, sw=3))
            else:
                p.append(circle(x, 380, 30, fill=TEAL))
    elif word == "during":
        p.append(ground)
        p.append(rect(160, 320, 480, 26, rx=13, fill=TEAL_L, stroke=TEAL, sw=1.6))
        p.append(rect(330, 320, 140, 26, rx=13, fill=TERRA))
        p.append(circle(400, 240, 54, fill="#fff", stroke=TEAL, sw=2))
        p.append(line(400, 240, 400, 204, stroke=NAVY, sw=2.4))
        p.append(line(400, 240, 428, 252, stroke=NAVY, sw=2.4))
    elif word in ("since", "until", "till"):
        p.append(ground)
        p.append(line(160, 340, 640, 340, stroke=LINE, sw=2))
        p.append(line(400, 316, 400, 364, stroke=NAVY, sw=2.4))
        p.append(text(400, 392, "now", size=12, fill=MUTED, family=SANS, ls=1.4))
        if word == "since":
            p.append(line(200, 340, 400, 340, stroke=TERRA, sw=4))
            p.append(circle(200, 340, 12, fill=TERRA))
            p.append(path("M 220 300 L 380 300", stroke=TERRA, sw=2.4, marker="ah"))
        else:
            p.append(line(400, 340, 600, 340, stroke=TERRA, sw=4))
            p.append(circle(600, 340, 12, fill=TERRA))
            p.append(path("M 420 300 L 580 300", stroke=TERRA, sw=2.4, marker="ah"))
    elif word in ("before", "after"):
        p.append(ground)
        p.append(rect(340, 280, 120, 150, rx=14, fill=TEAL_L, stroke=TEAL, sw=2))
        if word == "before":
            p.append(ball(220, 380, 28))
            p.append(path("M 256 372 L 330 360", stroke=TERRA, sw=2.6, marker="ah"))
            p.append(text(220, 436, "earlier", size=12, fill=MUTED, family=SANS, ls=1.4))
        else:
            p.append(ball(580, 380, 28))
            p.append(path("M 468 360 L 540 372", stroke=TERRA, sw=2.6, marker="ah"))
            p.append(text(580, 436, "later", size=12, fill=MUTED, family=SANS, ls=1.4))
    elif word == "opposite":
        p.append(ground)
        p.append(rect(180, 290, 150, 140, rx=14, fill=TEAL_L, stroke=TEAL, sw=2))
        p.append(rect(470, 290, 150, 140, rx=14, fill=TEAL_L, stroke=TEAL, sw=2))
        p.append(line(350, 360, 450, 360, stroke=TERRA, sw=2.6, dash="7 6"))
        p.append(ball(400, 360, 24))
    elif word == "within":
        p.append(ground)
        p.append(circle(400, 340, 130, fill="none", stroke=TEAL, sw=2.4, extra='stroke-dasharray="8 7"'))
        p.append(ball(400, 340, 30))
    else:
        p.append(ground)
        p.append(box(330, 300, 150, 120))
        p.append(ball(540, 380, 28))
    return wrap("PLATE · PREPOSITION 介词", word, gloss, "".join(p))


# ----------------------------------------------------------------------------
# 5. conjunctions
# ----------------------------------------------------------------------------
def connector(kind: str, cx: int, cy: int) -> str:
    s = []
    if kind == "and":
        s.append(circle(cx - 22, cy, 44, fill=TEAL, op=0.55))
        s.append(circle(cx + 22, cy, 44, fill=TERRA, op=0.55))
        s.append(text(cx, cy + 11, "+", size=34, fill="#fff", family=SANS, weight="bold"))
    elif kind == "but":
        s.append(path(f"M {cx-58} {cy} L {cx+58} {cy}", stroke=NAVY, sw=3))
        s.append(path(f"M {cx-20} {cy-22} L {cx-58} {cy} L {cx-20} {cy+22}", stroke=NAVY, sw=3))
        s.append(path(f"M {cx+20} {cy-22} L {cx+58} {cy} L {cx+20} {cy+22}", stroke=NAVY, sw=3))
        s.append(circle(cx, cy, 9, fill=TERRA))
    elif kind == "or":
        s.append(path(f"M {cx-56} {cy} L {cx} {cy} M {cx} {cy} L {cx+52} {cy-34} M {cx} {cy} L {cx+52} {cy+34}", stroke=TEAL_D, sw=3, marker="ah2"))
        s.append(circle(cx - 58, cy, 7, fill=TEAL_D))
    elif kind == "so":
        s.append(path(f"M {cx-56} {cy} L {cx+48} {cy}", stroke=TERRA, sw=4, marker="ah"))
        s.append(circle(cx - 58, cy, 8, fill=TERRA))
    elif kind == "because":
        s.append(path(f"M {cx+56} {cy} L {cx-48} {cy}", stroke=TEAL_D, sw=4, marker="ah2"))
        s.append(circle(cx + 58, cy, 8, fill=TEAL_D))
    elif kind == "if":
        s.append(f'<path d="M {cx} {cy-40} L {cx+40} {cy} L {cx} {cy+40} L {cx-40} {cy} Z" fill="{TERRA_L}" stroke="{TERRA}" stroke-width="2.4"/>')
        s.append(text(cx, cy + 10, "?", size=30, fill=TERRA, family=SERIF))
    elif kind == "than":
        s.append(line(cx, cy - 34, cx, cy + 34, stroke=NAVY, sw=3))
        s.append(line(cx - 42, cy - 24, cx + 42, cy + 24, stroke=NAVY, sw=2.6))
        s.append(circle(cx - 46, cy - 26, 12, fill=TERRA))
        s.append(circle(cx + 46, cy + 26, 12, fill=TEAL))
    elif kind in ("though", "although"):
        s.append(rect(cx - 44, cy - 34, 40, 68, rx=8, fill=TEAL_L, stroke=TEAL, sw=1.6))
        s.append(rect(cx + 4, cy - 34, 40, 68, rx=8, fill=TERRA_L, stroke=TERRA, sw=1.6))
        s.append(path(f"M {cx-40} {cy+2} q 20 -16 40 0 t 40 0", stroke=NAVY, sw=2.4))
    elif kind == "while":
        s.append(line(cx - 46, cy - 20, cx + 46, cy - 20, stroke=TEAL_D, sw=5))
        s.append(line(cx - 46, cy + 20, cx + 46, cy + 20, stroke=TERRA, sw=5))
    elif kind in ("when", "whenever"):
        s.append(circle(cx, cy, 36, fill="#fff", stroke=NAVY, sw=2.4))
        s.append(line(cx, cy, cx, cy - 20, stroke=NAVY, sw=2.4))
        s.append(line(cx, cy, cx + 18, cy + 8, stroke=NAVY, sw=2.4))
    elif kind == "unless":
        s.append(circle(cx, cy, 36, fill="none", stroke=NAVY, sw=2.4))
        s.append(line(cx - 26, cy - 26, cx + 26, cy + 26, stroke=TERRA, sw=3.4))
    elif kind == "whether":
        s.append(path(f"M {cx-52} {cy} L {cx-8} {cy} M {cx-8} {cy} L {cx+40} {cy-30} M {cx-8} {cy} L {cx+40} {cy+30}", stroke=NAVY, sw=2.6))
        s.append(text(cx + 42, cy - 34, "?", size=26, fill=TERRA, family=SERIF))
        s.append(text(cx + 42, cy + 48, "?", size=26, fill=TEAL_D, family=SERIF))
    elif kind == "however":
        s.append(path(f"M {cx-44} {cy+26} L {cx-44} {cy-8} Q {cx-44} {cy-34} {cx} {cy-34} Q {cx+44} {cy-34} {cx+44} {cy-8} L {cx+44} {cy+26}", stroke=NAVY, sw=3))
        s.append(path(f"M {cx-44} {cy+14} L {cx-44} {cy+28}", stroke=TERRA, sw=4))
    elif kind == "as":
        s.append(line(cx - 36, cy - 16, cx + 36, cy - 16, stroke=NAVY, sw=4))
        s.append(line(cx - 36, cy + 16, cx + 36, cy + 16, stroke=NAVY, sw=4))
    elif kind == "nor":
        s.append(circle(cx - 26, cy, 30, fill="none", stroke=NAVY, sw=2.4))
        s.append(circle(cx + 26, cy, 30, fill="none", stroke=NAVY, sw=2.4))
        s.append(line(cx - 46, cy - 20, cx + 46, cy + 20, stroke=TERRA, sw=3.2))
    elif kind == "yet":
        s.append(path(f"M {cx-48} {cy+18} L {cx-48} {cy-20} L {cx+10} {cy-20} L {cx+10} {cy+22} L {cx+52} {cy+22}", stroke=NAVY, sw=3, marker="ahm"))
    else:
        s.append(text(cx, cy + 12, "&", size=44, fill=NAVY, family=SERIF))
    return "".join(s)


def conj_plate(word: str, gloss: str) -> str:
    kind = {
        "and": "and", "but": "but", "or": "or", "so": "so", "because": "because",
        "if": "if", "than": "than", "though": "though", "although": "although",
        "while": "while", "when": "when", "whenever": "whenever", "unless": "unless",
        "whether": "whether", "however": "however", "as": "as", "nor": "nor", "yet": "yet",
    }.get(word, "and")
    left_fill = TEAL_L if kind not in ("because",) else SAND
    right_fill = SAND if kind not in ("so", "because") else TEAL_L
    p = []
    p.append(rect(118, 250, 176, 150, rx=18, fill=left_fill, stroke=LINE, sw=1.5))
    p.append(rect(506, 250, 176, 150, rx=18, fill=right_fill, stroke=LINE, sw=1.5))
    # tiny clause glyphs: left = subject dot + line, right = dot + line
    p.append(circle(166, 314, 16, fill=TEAL_D))
    p.append(line(198, 300, 266, 300, stroke=TEAL_D, sw=3))
    p.append(line(198, 328, 248, 328, stroke=TEAL_D, sw=3, op=0.6))
    p.append(circle(554, 314, 16, fill=TERRA))
    p.append(line(586, 300, 654, 300, stroke=TERRA, sw=3))
    p.append(line(586, 328, 636, 328, stroke=TERRA, sw=3, op=0.6))
    p.append(connector(kind, 400, 325))
    if kind in ("though", "although", "however", "yet", "but"):
        p.append(text(400, 452, "contrast", size=12, fill=MUTED, family=SANS, ls=2))
    elif kind in ("because", "so"):
        p.append(text(400, 452, "cause → result", size=12, fill=MUTED, family=SANS, ls=2))
    elif kind in ("when", "whenever", "while", "as"):
        p.append(text(400, 452, "time", size=12, fill=MUTED, family=SANS, ls=2))
    elif kind in ("if", "unless", "whether"):
        p.append(text(400, 452, "condition", size=12, fill=MUTED, family=SANS, ls=2))
    else:
        p.append(text(400, 452, "linking words", size=12, fill=MUTED, family=SANS, ls=2))
    return wrap("PLATE · CONJUNCTION 连词", word, gloss, "".join(p))


# ----------------------------------------------------------------------------
# 6. auxiliary / modal verbs
# ----------------------------------------------------------------------------
AUX = {
    "be": ("=", "identity / state"),
    "am": ("=", "I + be"),
    "is": ("=", "he / she / it + be"),
    "are": ("=", "you / we / they + be"),
    "have": ("✓", "completed action"),
    "can": ("↑", "ability"),
    "could": ("↑", "past ability / polite"),
    "may": ("?", "possibility / permission"),
    "might": ("?", "weak possibility"),
    "must": ("!", "obligation / certainty"),
    "shall": ("→", "future / suggestion"),
    "should": ("→", "advice / duty"),
    "will": ("→", "future / willingness"),
}


def aux_plate(word: str, gloss: str) -> str:
    glyph, note = AUX[word]
    p = []
    # icon disc
    p.append(circle(400, 228, 62, fill=TEAL_L, op=0.8))
    if word in ("can", "could"):
        # ability gauge
        p.append(path("M 356 250 A 48 48 0 0 1 444 250", stroke=LINE, sw=10))
        p.append(path("M 356 250 A 48 48 0 0 1 420 206", stroke=TERRA, sw=10))
        p.append(circle(400, 250, 7, fill=NAVY))
        p.append(line(400, 250, 424, 222, stroke=NAVY, sw=3))
    elif word in ("may", "might"):
        p.append(circle(400, 228, 34, fill="none", stroke=TEAL, sw=2.4, extra='stroke-dasharray="6 7"'))
        p.append(text(400, 244, "?", size=44, fill=TEAL_D, family=SERIF))
    elif word == "must":
        p.append(rect(372, 214, 56, 44, rx=8, fill=TERRA))
        p.append(path("M 382 214 v -12 a 18 18 0 0 1 36 0 v 12", stroke=TERRA, sw=5))
    elif word in ("will", "shall", "should"):
        p.append(path("M 356 228 L 436 228", stroke=TERRA, sw=5, marker="ah"))
        p.append(line(370, 196, 430, 196, stroke=TEAL, sw=3, op=0.6))
    elif word == "have":
        p.append(circle(400, 228, 38, fill=TEAL))
        p.append(path("M 382 228 l 12 14 l 24 -28", stroke="#fff", sw=5))
    else:
        p.append(text(400, 246, "=", size=56, fill=TEAL_D, family=SERIF))
    # sentence strip
    y = 330
    p.append(rect(150, y, 150, 92, rx=16, fill="#fff", stroke=LINE, sw=1.6))
    p.append(circle(190, y + 40, 13, fill=NAVY))
    p.append(line(214, y + 32, 268, y + 32, stroke=NAVY, sw=3))
    p.append(line(214, y + 52, 252, y + 52, stroke=NAVY, sw=3, op=0.5))
    p.append(rect(325, y - 6, 150, 104, rx=18, fill=TERRA, stroke="none"))
    p.append(text(400, y + 56, word, size=34, fill="#fff", family=SERIF))
    p.append(rect(500, y, 150, 92, rx=16, fill="#fff", stroke=LINE, sw=1.6))
    p.append(path(f"M 530 {y+46} l 26 22 l 46 -44", stroke=TEAL_D, sw=4))
    p.append(text(400, 486, note, size=13, fill=MUTED, family=SANS, ls=1.6))
    return wrap("PLATE · AUXILIARY / MODAL VERB 助动词 · 情态动词", word, gloss, "".join(p))


# ----------------------------------------------------------------------------
# 7. articles
# ----------------------------------------------------------------------------
def article_plate(word: str, gloss: str) -> str:
    p = []
    p.append(line(80, 430, 720, 430, stroke=LINE, sw=1.5))
    if word == "a/an":
        # one unspecified member among several
        for i, x in enumerate((250, 400, 550)):
            on = i == 1
            p.append(circle(x, 350, 44, fill=TERRA if on else GREY, op=1 if on else 0.4))
            if on:
                p.append(circle(x, 350, 70, fill="none", stroke=TERRA, sw=2, extra='stroke-dasharray="6 7"'))
        p.append(text(400, 478, "one of many · not specific", size=13, fill=MUTED, family=SANS, ls=1.4))
    else:
        # one specific, pointed-out member
        for i, x in enumerate((250, 400, 550)):
            on = i == 1
            p.append(circle(x, 350, 44, fill=TERRA if on else GREY, op=1 if on else 0.4))
        p.append(circle(400, 350, 72, fill="none", stroke=TEAL_D, sw=3))
        p.append(path("M 300 476 Q 340 440 386 400", stroke=TEAL_D, sw=3, marker="ah2"))
        p.append(text(400, 500, "that specific one", size=13, fill=MUTED, family=SANS, ls=1.4))
    return wrap("PLATE · ARTICLE 冠词", word, gloss, "".join(p))


# ----------------------------------------------------------------------------
# 8. interjections
# ----------------------------------------------------------------------------
def intj_plate(word: str, gloss: str) -> str:
    p = []
    # speech bubble
    p.append(rect(200, 150, 400, 170, rx=34, fill="#ffffff", stroke=NAVY, sw=2.2))
    p.append(path("M 300 318 L 280 370 L 360 318", fill="#ffffff", stroke=NAVY, sw=2.2))
    p.append(rect(300, 316, 62, 4, fill="#ffffff"))
    shown = word if word != "OK" else "OK!"
    p.append(text(400, 252, shown.capitalize() if word not in ("OK",) else shown, size=62, fill=NAVY))
    if word in ("hello", "goodbye"):
        # waving hand (stylized)
        hx, hy = 600, 350
        p.append(circle(hx, hy, 46, fill=TERRA_L))
        for i in range(4):
            p.append(rect(hx - 26 + i * 14, hy - 46, 11, 42, rx=5.5, fill=TERRA, extra=f'transform="rotate({-14 + i * 9} {hx - 20 + i * 14} {hy - 8})"'))
        p.append(rect(hx - 28, hy - 4, 56, 38, rx=16, fill=TERRA))
        p.append(path(f"M {hx+64} {hy-54} q 20 28 0 56", stroke=TEAL_D, sw=3, marker="ah2"))
        p.append(path(f"M {hx+84} {hy-70} q 30 40 0 88", stroke=TEAL_D, sw=2.6, marker="ah2"))
    elif word == "hey":
        p.append(badge(600, 350, 46, "!", size=54))
    elif word == "OK":
        p.append(circle(600, 350, 46, fill=TEAL))
        p.append(path("M 580 350 l 14 16 l 28 -32", stroke="#fff", sw=5))
    elif word == "please":
        p.append(circle(600, 350, 46, fill=TERRA_L))
        p.append(text(600, 366, "♥", size=46, fill=TERRA, family=SANS))
    elif word == "dear":
        p.append(f'<path d="M 600 380 c -34 -26 -54 -44 -54 -66 a 27 27 0 0 1 48 -17 a 27 27 0 0 1 48 17 c 0 22 -20 40 -42 66 z" fill="{TERRA}"/>')
    return wrap("PLATE · INTERJECTION 感叹词", word, gloss, "".join(p))


# ----------------------------------------------------------------------------
# 9. grammar terms
# ----------------------------------------------------------------------------
def grammar_plate(word: str, gloss: str) -> str:
    p = []
    if word == "pronoun":
        p.append(rect(140, 260, 170, 100, rx=18, fill="#fff", stroke=LINE, sw=1.6))
        p.append(text(225, 322, "Tom", size=34, fill=NAVY))
        p.append(path("M 330 310 L 430 310", stroke=TEAL_D, sw=3, marker="ah2"))
        p.append(rect(450, 260, 190, 100, rx=18, fill=TERRA_L, stroke=TERRA, sw=2.2))
        p.append(text(545, 322, "he", size=38, fill=TERRA))
        p.append(person(225, 420, GREY, s=0.7))
        p.append(person(545, 420, TERRA, s=0.7))
        p.append(text(400, 490, "a word that replaces a noun", size=13, fill=MUTED, family=SANS, ls=1.2))
    elif word == "infinitive":
        p.append(rect(180, 260, 130, 110, rx=20, fill=TEAL_L, stroke=TEAL, sw=2))
        p.append(text(245, 332, "to", size=46, fill=TEAL_D))
        p.append(text(330, 330, "+", size=40, fill=NAVY, family=SANS))
        p.append(rect(390, 260, 230, 110, rx=20, fill=TERRA_L, stroke=TERRA, sw=2))
        p.append(path("M 440 316 l 30 26 l 52 -52", stroke=TERRA, sw=4))
        p.append(text(400, 430, "to + base verb", size=14, fill=MUTED, family=SANS, ls=1.6))
    elif word == "verb":
        p.append(person(360, 340, TERRA, s=1.05))
        p.append(path("M 300 300 q -30 30 0 60", stroke=TEAL_D, sw=3))
        p.append(path("M 420 300 q 30 30 0 60", stroke=TEAL_D, sw=3))
        p.append(path("M 220 400 L 300 400", stroke=TEAL_D, sw=3, marker="ah2"))
        p.append(text(560, 350, "run", size=40, fill=NAVY))
        p.append(text(400, 486, "an action or a state", size=13, fill=MUTED, family=SANS, ls=1.2))
    elif word == "adverb":
        p.append(rect(130, 290, 190, 96, rx=18, fill=TEAL_L, stroke=TEAL, sw=2))
        p.append(text(225, 350, "run", size=38, fill=TEAL_D))
        p.append(path("M 340 338 L 430 338", stroke=NAVY, sw=3, marker="ahm"))
        p.append(rect(450, 290, 230, 96, rx=18, fill=TERRA_L, stroke=TERRA, sw=2.2))
        p.append(text(565, 350, "quickly", size=38, fill=TERRA))
        for i in range(3):
            p.append(line(150 + i * 18, 230, 190 + i * 18, 230, stroke=TEAL_D, sw=3, op=0.5 - i * 0.1))
        p.append(text(400, 486, "describes a verb, an adjective or another adverb", size=13, fill=MUTED, family=SANS, ls=0.8))
    else:  # conjunction
        p.append(rect(120, 280, 200, 110, rx=18, fill=TEAL_L, stroke=TEAL, sw=2))
        p.append(rect(480, 280, 200, 110, rx=18, fill=TERRA_L, stroke=TERRA, sw=2))
        p.append(rect(350, 296, 100, 78, rx=39, fill=NAVY))
        p.append(text(400, 348, "&", size=42, fill="#fff"))
        p.append(path("M 320 335 Q 335 320 350 335 M 450 335 Q 465 320 480 335", stroke=NAVY, sw=2.4))
        p.append(text(400, 486, "a word that joins words or clauses", size=13, fill=MUTED, family=SANS, ls=1.0))
    return wrap("PLATE · GRAMMAR TERM 语法术语", word, gloss, "".join(p))


# ----------------------------------------------------------------------------
# 10. weekdays & months
# ----------------------------------------------------------------------------
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]


def day_plate(word: str, gloss: str) -> str:
    idx = DAYS.index(word)
    p = []
    p.append(text(400, 210, word, size=64, fill=NAVY))
    p.append(line(300, 236, 500, 236, stroke=TERRA, sw=3))
    size, gap = 76, 10
    x0 = 400 - (7 * size + 6 * gap) / 2
    for i, d in enumerate(DAYS):
        x = x0 + i * (size + gap)
        on = i == idx
        p.append(rect(x, 310, size, size, rx=16, fill=TERRA if on else "#ffffff", stroke=TERRA if on else LINE, sw=1.8, op=1 if on else 0.92))
        p.append(text(x + size / 2, 310 + size / 2 + 12, d[0], size=32, fill="#fff" if on else MUTED, family=SANS, weight="bold" if on else "normal"))
        p.append(circle(x + size / 2, 410, 4, fill=TERRA if on else LINE))
    p.append(text(400, 466, f"day {idx + 1} of the week", size=13, fill=MUTED, family=SANS, ls=1.6))
    return wrap("PLATE · DAY OF THE WEEK 星期", word, gloss, "".join(p))


def month_plate(word: str, gloss: str) -> str:
    idx = MONTHS.index(word)
    p = []
    p.append(text(400, 186, word, size=62, fill=NAVY))
    p.append(line(300, 212, 500, 212, stroke=TERRA, sw=3))
    size, gap = 76, 12
    for i in range(12):
        row, col = divmod(i, 6)
        x = 400 - (6 * size + 5 * gap) / 2 + col * (size + gap)
        y = 272 + row * (size + 20)
        on = i == idx
        muted = MONTHS[i] in ("March", "May")
        p.append(rect(x, y, size, size, rx=14, fill=TERRA if on else "#ffffff", stroke=TERRA if on else LINE, sw=1.8, op=1 if on else (0.45 if muted else 0.92)))
        p.append(text(x + size / 2, y + size / 2 + 11, str(i + 1), size=30, fill="#fff" if on else (LINE if muted else MUTED), family=SERIF))
    p.append(text(400, 494, f"month {idx + 1} of the year", size=13, fill=MUTED, family=SANS, ls=1.6))
    return wrap("PLATE · MONTH OF THE YEAR 月份", word, gloss, "".join(p))


# ----------------------------------------------------------------------------
# 11. time & misc adverbs
# ----------------------------------------------------------------------------
def timeline_plate(word: str, gloss: str) -> str:
    p = []
    xs = [130 + i * 90 for i in range(7)]
    cy = 340
    p.append(line(90, cy, 710, cy, stroke=LINE, sw=2.4))

    def tick(i, color=TERRA, r=14):
        return circle(xs[i], cy, r, fill=color)

    if word in ("yesterday", "ago"):
        p.append(tick(2))
        p.append(tick(3, GREY, 8))
        p.append(text(400, 400, "now", size=12, fill=MUTED, family=SANS, ls=1.4))
        if word == "ago":
            p.append(path(f"M {xs[3]} {cy-46} L {xs[2]} {cy-46}", stroke=TERRA, sw=2.4, marker="ah"))
            p.append(text((xs[2] + xs[3]) / 2, cy - 58, "back in time", size=12, fill=MUTED, family=SANS, ls=1.0))
        else:
            p.append(path(f"M {xs[2]} {cy-44} L {xs[3]} {cy-44}", stroke=TEAL_D, sw=2.4, marker="ah2"))
    elif word == "today":
        p.append(tick(2, GREY, 8))
        p.append(circle(xs[3], cy, 34, fill=TERRA_L, stroke=TERRA, sw=2))
        p.append(tick(3))
        p.append(tick(4, GREY, 8))
    elif word == "tomorrow":
        p.append(tick(3, GREY, 8))
        p.append(tick(4))
        p.append(path(f"M {xs[3]} {cy-44} L {xs[4]} {cy-44}", stroke=TEAL_D, sw=2.4, marker="ah2"))
    elif word == "now":
        for r, op in ((58, 0.25), (42, 0.45)):
            p.append(circle(xs[3], cy, r, fill="none", stroke=TERRA, sw=2, op=op))
        p.append(tick(3))
        p.append(text(400, 400, "this moment", size=12, fill=MUTED, family=SANS, ls=1.4))
    elif word == "then":
        p.append(tick(1))
        p.append(path(f"M {xs[1]+22} {cy-40} Q {xs[2]} {cy-70} {xs[2]+18} {cy-40}", stroke=TEAL_D, sw=2.4, marker="ah2"))
        p.append(tick(3, GREY, 8))
        p.append(text(400, 400, "at that time", size=12, fill=MUTED, family=SANS, ls=1.4))
    elif word == "already":
        p.append(tick(2))
        p.append(tick(3, GREY, 8))
        p.append(path(f"M {xs[2]-12} {cy-44} l 10 12 l 20 -24", stroke=TEAL_D, sw=3.4))
        p.append(text(400, 400, "before now", size=12, fill=MUTED, family=SANS, ls=1.4))
    elif word == "always":
        p.append(line(110, cy, 690, cy, stroke=TERRA, sw=5))
        for i in range(7):
            p.append(tick(i, TERRA, 9))
        p.append(text(400, 400, "every time · without exception", size=12, fill=MUTED, family=SANS, ls=1.2))
    elif word == "never":
        for i in range(7):
            p.append(tick(i, GREY, 7))
        p.append(line(150, cy - 40, 650, cy + 40, stroke=TERRA, sw=4))
    elif word == "often":
        for i in (0, 1, 2, 4, 5, 6):
            p.append(tick(i))
        p.append(tick(3, GREY, 7))
        p.append(text(400, 400, "many times", size=12, fill=MUTED, family=SANS, ls=1.4))
    elif word == "sometimes":
        for i in (1, 3, 5):
            p.append(tick(i))
        for i in (0, 2, 4, 6):
            p.append(tick(i, GREY, 7))
        p.append(text(400, 400, "now and then", size=12, fill=MUTED, family=SANS, ls=1.4))
    elif word == "seldom":
        p.append(tick(5))
        for i in (0, 1, 2, 3, 4, 6):
            p.append(tick(i, GREY, 7))
        p.append(text(400, 400, "hardly ever", size=12, fill=MUTED, family=SANS, ls=1.4))
    elif word == "once":
        p.append(tick(2))
        for i in (0, 1, 3, 4, 5, 6):
            p.append(tick(i, GREY, 7))
        p.append(text(400, 400, "one single time", size=12, fill=MUTED, family=SANS, ls=1.4))
    elif word == "daily":
        for i in range(7):
            p.append(rect(xs[i] - 22, cy - 26, 44, 52, rx=8, fill=TERRA_L, stroke=TERRA, sw=1.6))
            p.append(circle(xs[i], cy, 7, fill=TERRA))
        p.append(text(400, 400, "every day", size=12, fill=MUTED, family=SANS, ls=1.4))
    elif word == "later":
        p.append(tick(3, GREY, 8))
        p.append(tick(5))
        p.append(path(f"M {xs[3]+18} {cy-44} L {xs[5]-18} {cy-44}", stroke=TERRA, sw=2.4, marker="ah"))
        p.append(text(400, 400, "after some time", size=12, fill=MUTED, family=SANS, ls=1.4))
    elif word == "right":
        p.append(circle(300, 320, 62, fill=TEAL_L))
        p.append(path("M 270 322 l 20 22 l 42 -48", stroke=TEAL_D, sw=6))
        p.append(path("M 440 320 L 600 320", stroke=TERRA, sw=6, marker="ah"))
        p.append(text(400, 462, "correct · the right side", size=13, fill=MUTED, family=SANS, ls=1.2))
    elif word == "here":
        p.append(path("M 400 180 a 70 70 0 0 1 70 70 c 0 58 -70 128 -70 128 s -70 -70 -70 -128 a 70 70 0 0 1 70 -70 z", fill=TERRA_L, stroke=TERRA, sw=2.4))
        p.append(circle(400, 250, 24, fill=TERRA))
        p.append(line(240, 430, 560, 430, stroke=LINE, sw=2, dash="6 8"))
        p.append(text(400, 474, "at this place", size=13, fill=MUTED, family=SANS, ls=1.4))
    elif word == "why":
        p.append(circle(330, 320, 84, fill=TEAL_L))
        p.append(text(330, 356, "?", size=110, fill=TEAL_D, family=SERIF))
        p.append(circle(540, 320, 54, fill="#fff", stroke=NAVY, sw=2.2))
        p.append(circle(522, 308, 6, fill=NAVY))
        p.append(circle(558, 308, 6, fill=NAVY))
        p.append(path("M 522 344 q 18 -12 36 0", stroke=NAVY, sw=3))
        p.append(text(400, 474, "for what reason", size=13, fill=MUTED, family=SANS, ls=1.4))
    elif word == "pro":
        p.append(rect(180, 240, 180, 190, rx=18, fill=TEAL_L, stroke=TEAL, sw=2))
        p.append(text(270, 340, "+", size=84, fill=TEAL_D, family=SANS, weight="bold"))
        p.append(text(270, 392, "for", size=14, fill=TEAL_D, family=SANS, ls=2))
        p.append(rect(440, 240, 180, 190, rx=18, fill="#fff", stroke=LINE, sw=1.6))
        p.append(text(530, 340, "−", size=84, fill=GREY, family=SANS, weight="bold"))
        p.append(text(530, 392, "against", size=14, fill=MUTED, family=SANS, ls=2))
        p.append(text(400, 476, "in favour of", size=13, fill=MUTED, family=SANS, ls=1.4))
    elif word == "only":
        for i, x in enumerate((220, 310, 400, 490, 580)):
            on = i == 2
            p.append(circle(x, 330, 34, fill=TERRA if on else GREY, op=1 if on else 0.4))
            if on:
                p.append(circle(x, 330, 58, fill="none", stroke=TERRA, sw=2, extra='stroke-dasharray="6 7"'))
        p.append(text(400, 462, "just this one", size=13, fill=MUTED, family=SANS, ls=1.4))
    else:
        p.append(tick(3))
    return wrap("PLATE · TIME & MANNER ADVERB 时间与副词", word, gloss, "".join(p))


# ----------------------------------------------------------------------------
# dispatcher
# ----------------------------------------------------------------------------
def build_svg(word: str, gloss: str) -> str:
    if word in CARDINALS:
        return num_plate(CARDINALS[word], word, gloss)
    if word in ORDINALS:
        return ord_plate(ORDINALS[word], word, gloss)
    if word in DAYS:
        return day_plate(word, gloss)
    if word in MONTHS and word != "May":
        return month_plate(word, gloss)
    if word in ("a/an", "the"):
        return article_plate(word, gloss)
    if word in ("hello", "hey", "OK", "please", "dear", "goodbye"):
        return intj_plate(word, gloss)
    if word in ("pronoun", "infinitive", "verb", "adverb", "conjunction"):
        return grammar_plate(word, gloss)
    if word in AUX:
        return aux_plate(word, gloss)
    if word in ("and", "but", "or", "so", "because", "if", "than", "though", "although",
                "while", "when", "whenever", "unless", "whether", "however", "as", "nor", "yet"):
        return conj_plate(word, gloss)
    if word in ("yesterday", "today", "tomorrow", "already", "always", "now", "then", "ago",
                "daily", "sometimes", "never", "often", "later", "seldom", "once", "right",
                "here", "why", "pro", "only"):
        return timeline_plate(word, gloss)
    if word in ("about", "above", "across", "after", "against", "along", "among", "around",
                "before", "behind", "below", "beside", "between", "beyond", "by", "down",
                "during", "except", "for", "from", "in", "inside", "into", "near", "of",
                "off", "on", "opposite", "outside", "over", "past", "since", "through", "till", "to",
                "toward(s)", "under", "until", "up", "upon", "with", "without", "within"):
        return prep_plate(word, gloss)
    # pronouns & determiners
    return pron_plate(word, gloss)


def short_gloss(w: dict) -> str:
    s = w["senses"][0]
    meaning = s.get("meaning", "").replace("\n", " ")
    pos = s.get("pos", "")
    txt = f"{pos} {meaning}".strip()
    return txt[:20] + ("…" if len(txt) > 20 else "")


def main() -> None:
    src = json.loads((ROOT / "data" / "source-words.json").read_text(encoding="utf-8"))
    by = {w["id"]: w for w in src["words"]}
    typo = json.loads((ROOT / "data" / "typo-words.json").read_text(encoding="utf-8"))
    OUT.mkdir(parents=True, exist_ok=True)
    written = 0
    for wid in typo:
        w = by[wid]
        svg = build_svg(w["headword"], short_gloss(w))
        (OUT / f"{wid}.svg").write_text(svg, encoding="utf-8")
        written += 1
    print(f"wrote {written} svg diagrams -> {OUT}")


if __name__ == "__main__":
    main()
