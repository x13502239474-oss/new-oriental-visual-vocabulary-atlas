#!/usr/bin/env python3
"""Extract every headword and all original knowledge paragraphs from the source EPUB.

The EPUB is the single source of truth. This script never invents or edits word
content: it only parses the XHTML into structured JSON and records an audit.
"""
from __future__ import annotations

import argparse
import collections
import hashlib
import json
import re
import zipfile
from pathlib import Path

from bs4 import BeautifulSoup, NavigableString, Tag

DEFAULT_EPUB = r"D:\图片\初中英语词汇词根 联想记忆法(乱序便携版) (俞敏洪) (z-library.sk, 1lib.sk, z-lib.sk).epub"
ROOT = Path(__file__).resolve().parent.parent

POS_RE = re.compile(
    r"^(n|v|adj|adv|prep|pron|conj|num|int|art|aux|modal|abbr|det|pl)\."
    r"(?:\s*(?:aux|v|n|adj|adv)\.)*\s*",
    re.I,
)
MNEMONIC_LABELS = ("联想记忆", "词根记忆", "合成词", "发音记忆", "拆分记忆", "谐音记忆", "对比记忆", "形近词记忆", "字母记忆")


def clean_text(s: str) -> str:
    s = s.replace("\u00a0", " ").replace("\u3000", " ")
    s = re.sub(r"[ \t\r\n]+", " ", s)
    return s.strip()


def classify_note(text: str) -> tuple[str, str]:
    """Classify a knowledge paragraph without altering its text."""
    m = re.match(r"^([^：:]{2,8})[：:]", text)
    if m and (m.group(1) in MNEMONIC_LABELS or m.group(1).endswith("记忆")):
        return "mnemonic", m.group(1)

    # Comparison headword pair, e.g. "worth，worthy" or "wear，dress，put on"
    if re.fullmatch(r"[A-Za-z][A-Za-z' .-]*(?:[，,、]\s*[A-Za-z][A-Za-z' .-]*)+", text) and not re.search(r"[\u4e00-\u9fff]", text):
        return "comparison", "近义词辨析"

    # Derivative / related form, e.g. "seasonal（adj. 季节的，季节性的）"
    if re.match(r"^[A-Za-z][A-Za-z' .-]*[（(](?:n|v|adj|adv|prep|pron|conj|num|int)\.", text):
        return "derivative", "派生 / 相关词"

    # Short phrase / collocation: starts with English and has Chinese explanation
    if re.match(r"^[A-Za-z][A-Za-z0-9' .,/…\-]*", text) and re.search(r"[\u4e00-\u9fff]", text):
        # Long bilingual explanations are usage notes, not collocations.
        latin = len(re.findall(r"[A-Za-z]", text))
        han = len(re.findall(r"[\u4e00-\u9fff]", text))
        if latin <= 60 and han <= 28 and len(text) <= 70:
            return "collocation", "搭配 / 短语"

    if re.search(r"区别|辨析|二者|用法|注意|考试|常考|考点|比较", text):
        return "usage", "用法 / 辨析"
    return "usage", "用法提示"


def parse_heading_paragraph(p: Tag) -> dict:
    """Parse bold headword paragraph into headword, phonetics and senses."""
    headword = clean_text(p.find("span", class_="kindle-cn-bold").get_text(" ", strip=True))
    senses: list[dict] = []
    phonetics: list[str] = []
    pending_phonetic = ""
    current: dict | None = None

    for node in p.children:
        if isinstance(node, NavigableString):
            text = clean_text(str(node))
            if not text:
                continue
            if current is None:
                m = POS_RE.match(text)
                if m:
                    pos = clean_text(m.group(0))
                    meaning = clean_text(text[m.end():])
                    current = {"pos": pos, "meaning": meaning, "phonetic": pending_phonetic}
                    pending_phonetic = ""
                    senses.append(current)
                else:
                    current = {"pos": "", "meaning": text, "phonetic": pending_phonetic}
                    pending_phonetic = ""
                    senses.append(current)
            else:
                # A new POS can appear in plain text (e.g. "pron.（who的所有格）…")
                current["meaning"] = clean_text(current["meaning"] + " " + text)
            continue
        if not isinstance(node, Tag):
            continue
        classes = node.get("class", [])
        if "kindle-cn-bold" in classes:
            continue
        if "cn-kindle-yinbiao" in classes:
            ph = clean_text(node.get_text(" ", strip=True))
            if ph:
                phonetics.append(ph)
                pending_phonetic = ph
            continue
        if "kindle-cn-italic" in classes:
            pos = clean_text(node.get_text(" ", strip=True))
            current = {"pos": pos, "meaning": "", "phonetic": pending_phonetic}
            pending_phonetic = ""
            senses.append(current)
            continue
        # Any other inline markup: treat as text, splitting a leading POS if needed.
        text = clean_text(node.get_text(" ", strip=True))
        if not text:
            continue
        if current is None:
            m = POS_RE.match(text)
            if m:
                current = {"pos": clean_text(m.group(0)), "meaning": clean_text(text[m.end():]), "phonetic": pending_phonetic}
                pending_phonetic = ""
                senses.append(current)
            else:
                current = {"pos": "", "meaning": text, "phonetic": pending_phonetic}
                pending_phonetic = ""
                senses.append(current)
        else:
            current["meaning"] = clean_text(current["meaning"] + " " + text)

    # Clean empty meanings and normalise punctuation spacing.
    for s in senses:
        s["meaning"] = re.sub(r"\s+([，。；、）])", r"\1", s["meaning"]).strip()
        s["pos"] = re.sub(r"\s+", " ", s["pos"]).strip()
    senses = [s for s in senses if s["meaning"] or s["pos"]]
    if not senses:
        # Extremely defensive fallback: keep the full paragraph as one meaning.
        senses = [{"pos": "", "meaning": clean_text(p.get_text(" ", strip=True)), "phonetic": ""}]

    # Fallback POS extraction from meaning when the book used plain text (e.g. "pron.（…）谁")
    for s in senses:
        if not s["pos"]:
            m = POS_RE.match(s["meaning"])
            if m:
                s["pos"] = clean_text(m.group(0))
                s["meaning"] = clean_text(s["meaning"][m.end():])

    # Variant spelling printed before the first POS, e.g. mom "（=mum） n. 妈妈"
    variants: list[str] = []
    kept: list[dict] = []
    for s in senses:
        if not s["pos"] and re.fullmatch(r"[（(]=[^）)]+[）)]", s["meaning"]):
            variants.append(s["meaning"])
        else:
            kept.append(s)
    senses = kept or senses

    return {"headword": headword, "phonetics": phonetics, "senses": senses, "variants": variants}


def extract(epub_path: str) -> tuple[list[dict], dict]:
    words: list[dict] = []
    unit_titles: list[dict] = []
    with zipfile.ZipFile(epub_path) as z:
        names = set(z.namelist())
        for unit in range(1, 33):
            name = f"OEBPS/text{unit + 2:05d}.html"
            if name not in names:
                raise FileNotFoundError(name)
            soup = BeautifulSoup(z.read(name).decode("utf-8", "replace"), "html.parser")
            h1 = soup.find("h1")
            title = clean_text(h1.get_text(" ", strip=True)) if h1 else f"Word List {unit}"
            unit_titles.append({"unit": unit, "title": title, "sourceFile": name, "count": 0})

            current: dict | None = None
            for p in soup.body.find_all("p", recursive=False):
                classes = p.get("class", [])
                bold = p.find("span", class_="kindle-cn-bold")
                if bold and ("kindle-cn-para-left" in classes or "kindle-cn-para-left1" in classes):
                    parsed = parse_heading_paragraph(p)
                    current = {
                        "id": f"u{unit:02d}-{unit_titles[-1]['count'] + 1:03d}",
                        "index": len(words) + 1,
                        "unit": unit,
                        "unitTitle": title,
                        "unitIndex": unit_titles[-1]["count"] + 1,
                        "headword": parsed["headword"],
                        "phonetics": parsed["phonetics"],
                        "variants": parsed["variants"],
                        "senses": parsed["senses"],
                        "notes": [],
                        "examples": [],
                        "sourceFile": name,
                    }
                    words.append(current)
                    unit_titles[-1]["count"] += 1
                elif current is not None and "kindle-cn-para-no-indent" in classes:
                    # Knowledge paragraph: remove inline images (icons / book art), keep all text.
                    clone = BeautifulSoup(str(p), "html.parser")
                    for img in clone.find_all("img"):
                        img.decompose()
                    text = clean_text(clone.get_text(" ", strip=True))
                    if text:
                        ntype, label = classify_note(text)
                        current["notes"].append({"type": ntype, "label": label, "text": text})
        # Index audit
        index_entries: list[str] = []
        if "OEBPS/text00035.html" in names:
            idx = BeautifulSoup(z.read("OEBPS/text00035.html").decode("utf-8", "replace"), "html.parser")
            index_entries = [clean_text(p.get_text(" ", strip=True)) for p in idx.find_all("p") if clean_text(p.get_text(" ", strip=True))]

    # A few entries print the phonetic at the start of the first note (e.g. duty).
    # Move it to the phonetic field so the UI can use it, keeping the note text intact.
    for w in words:
        if not w["phonetics"] and w["notes"]:
            m = re.match(r"^(\[[^\]]+\])\s*(.+)$", w["notes"][0]["text"])
            if m:
                w["phonetics"].append(m.group(1))
                rest = clean_text(m.group(2))
                ntype, label = classify_note(rest)
                w["notes"][0] = {"type": ntype, "label": label, "text": rest}

    heads = [w["headword"] for w in words]
    head_counts = collections.Counter(h.lower() for h in heads)
    index_set = set(index_entries)
    body_set = set(heads)
    audit = {
        "sourceFile": Path(epub_path).name,
        "sourceSha256": hashlib.sha256(Path(epub_path).read_bytes()).hexdigest(),
        "unitCount": len(unit_titles),
        "wordCount": len(words),
        "uniqueHeadwords": len(head_counts),
        "duplicateHeadwords": [k for k, v in head_counts.items() if v > 1],
        "indexEntryCount": len(index_entries),
        "indexOnlyEntries": sorted(index_set - body_set),
        "bodyOnlyEntries": sorted(body_set - index_set),
        "wordsWithPhonetics": sum(1 for w in words if w["phonetics"]),
        "wordsWithoutPhonetics": [w["headword"] for w in words if not w["phonetics"]],
        "wordsWithNotes": sum(1 for w in words if w["notes"]),
        "totalNotes": sum(len(w["notes"]) for w in words),
        "noteTypeCounts": dict(collections.Counter(n["type"] for w in words for n in w["notes"])),
        "sourceExampleParagraphs": 0,
        "units": unit_titles,
    }
    return words, audit


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--epub", default=DEFAULT_EPUB)
    args = ap.parse_args()
    words, audit = extract(args.epub)
    out = ROOT / "data" / "source-words.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"meta": {"title": "初中英语词汇词根+联想记忆法（乱序便携版）", "author": "俞敏洪", "source": "EPUB 正文 Word List 1–32"}, "units": audit["units"], "words": words}, ensure_ascii=False, indent=1), encoding="utf-8")
    (ROOT / "audit" / "source-audit.json").write_text(json.dumps(audit, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({k: v for k, v in audit.items() if k not in ("wordsWithoutPhonetics", "units")}, ensure_ascii=False, indent=2))
    print("wrote", out, out.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
