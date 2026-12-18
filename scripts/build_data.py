#!/usr/bin/env python3
"""Build the runtime vocabulary payload for the static PWA.

Reads data/source-words.json (extracted from the EPUB) and
data/image-manifest.json (produced by the visual pipeline), then writes
site/data/words.json. No source content is modified here.
"""
from __future__ import annotations

import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
POS_TOKEN = re.compile(r"(v\.\s*aux\.|n\.|v\.|adj\.|adv\.|prep\.|pron\.|conj\.|num\.|art\.|int\.|aux\.)")


def pos_tags(word: dict) -> list[str]:
    tags: list[str] = []
    for sense in word["senses"]:
        raw = sense.get("pos", "")
        # "n./v." -> n., v. ; "v. aux." stays as one token
        parts = re.split(r"/", raw)
        for part in parts:
            part = part.strip()
            if not part:
                continue
            for m in POS_TOKEN.finditer(part):
                t = re.sub(r"\s+", " ", m.group(1)).strip()
                if t not in tags:
                    tags.append(t)
    return tags


def first_letter(headword: str) -> str:
    for ch in headword:
        if ch.isalpha():
            up = ch.upper()
            return up if "A" <= up <= "Z" else "#"
    return "#"


def main() -> None:
    src = json.loads((ROOT / "data" / "source-words.json").read_text(encoding="utf-8"))
    manifest = json.loads((ROOT / "data" / "image-manifest.json").read_text(encoding="utf-8"))
    images = manifest.get("images", {})
    words_out = []
    for w in src["words"]:
        img = images.get(w["id"])
        meanings = " ".join(s["meaning"] for s in w["senses"])
        notes_text = " ".join(n["text"] for n in w["notes"])
        search = " ".join([w["headword"], w["unitTitle"], meanings, notes_text, " ".join(w.get("variants", []))]).lower()
        words_out.append({
            "id": w["id"],
            "index": w["index"],
            "unit": w["unit"],
            "unitTitle": w["unitTitle"],
            "unitIndex": w["unitIndex"],
            "headword": w["headword"],
            "phonetics": w["phonetics"],
            "variants": w.get("variants", []),
            "senses": w["senses"],
            "notes": w["notes"],
            "examples": w.get("examples", []),
            "posTags": pos_tags(w),
            "letter": first_letter(w["headword"]),
            "image": img,
            "search": search,
        })
    units = []
    for u in src["units"]:
        units.append({"unit": u["unit"], "title": u["title"], "count": u["count"]})
    payload = {
        "meta": {
            "title": "Visual Vocabulary Atlas",
            "subtitle": "新东方初中英语词汇 · 视觉词汇图谱",
            "book": "初中英语词汇词根+联想记忆法（乱序便携版）",
            "author": "俞敏洪",
            "total": len(words_out),
            "unitCount": len(units),
            "imageTotal": manifest.get("total", len(words_out)),
            "imageReady": manifest.get("ready", len(images)),
            "imageStage": manifest.get("stage", "unknown"),
            "examplesInSource": 0,
        },
        "units": units,
        "words": words_out,
    }
    out = ROOT / "site" / "data" / "words.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (ROOT / "site" / "data" / "image-manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("wrote", out, f"{out.stat().st_size/1024:.0f} KB", "words", len(words_out), "images", len(images), "units", len(units))
    print("pos tags", Counter(t for w in words_out for t in w["posTags"]).most_common())


if __name__ == "__main__":
    main()
