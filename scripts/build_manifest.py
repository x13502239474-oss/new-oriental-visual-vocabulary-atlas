#!/usr/bin/env python3
"""Assemble data/image-manifest.json for all 1,842 words.

Sources:
  - existing pilot entries in data/image-manifest.json (48 photo plates)
  - data/full-sheets.json (98 MiniMax 4x4 photo sheets, 1,556 words)
  - data/typo-words.json (238 original SVG typographic diagrams)

Every word must resolve to an existing file under site/images/words/.
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IMG_DIR = ROOT / "site" / "images" / "words"


def short_meaning(w: dict, limit: int = 44) -> str:
    parts = []
    for s in w["senses"]:
        m = s.get("meaning", "").replace("\n", " ").strip()
        pos = s.get("pos", "").strip()
        if m:
            parts.append(f"{pos} {m}".strip())
    txt = "；".join(parts)
    return txt if len(txt) <= limit else txt[:limit].rstrip() + "…"


def main() -> None:
    src = json.loads((ROOT / "data" / "source-words.json").read_text(encoding="utf-8"))
    words = src["words"]
    by_id = {w["id"]: w for w in words}

    manifest_path = ROOT / "data" / "image-manifest.json"
    old = json.loads(manifest_path.read_text(encoding="utf-8"))
    pilot = old.get("images", {})

    sheets = json.loads((ROOT / "data" / "full-sheets.json").read_text(encoding="utf-8"))
    sheet_of: dict[str, str] = {}
    for s in sheets:
        for wid in s["words"]:
            sheet_of[wid] = s["name"]

    typo = json.loads((ROOT / "data" / "typo-words.json").read_text(encoding="utf-8"))
    typo_set = set(typo)

    images: dict[str, dict] = {}
    missing_files: list[str] = []
    counts = {"pilot": 0, "photo": 0, "diagram": 0}

    for w in words:
        wid = w["id"]
        if wid in pilot:
            entry = dict(pilot[wid])
            entry.setdefault("ratio", "4:3")
            entry.setdefault("credit", "AI-generated original, produced for Visual Vocabulary Atlas")
            counts["pilot"] += 1
        elif wid in sheet_of:
            entry = {
                "file": f"images/words/{wid}.webp",
                "alt": f"{w['headword']}：{short_meaning(w)}",
                "source": "MiniMax H3 Image · 4K 4×4 摄影拼版",
                "sheet": sheet_of[wid],
                "credit": "AI-generated original, produced for Visual Vocabulary Atlas",
                "ratio": "4:3",
            }
            counts["photo"] += 1
        elif wid in typo_set:
            entry = {
                "file": f"images/words/{wid}.svg",
                "alt": f"{w['headword']} 原创版式图解：{short_meaning(w)}",
                "source": "原创版式图解 · SVG",
                "sheet": "typo-diagram",
                "credit": "Original editorial diagram, produced for Visual Vocabulary Atlas",
                "ratio": "4:3",
            }
            counts["diagram"] += 1
        else:
            raise SystemExit(f"Word without image source: {wid} {w['headword']}")
        if not (ROOT / "site" / entry["file"]).exists():
            missing_files.append(f"{wid} -> {entry['file']}")
        images[wid] = entry

    if missing_files:
        raise SystemExit("Missing image files:\n" + "\n".join(missing_files[:20]))

    manifest = {
        "version": 2,
        "total": len(words),
        "ready": len(images),
        "generatedAt": "2026-12-18",
        "stage": "full",
        "sources": {
            "pilot-photography": counts["pilot"],
            "full-photography": counts["photo"],
            "typographic-diagrams": counts["diagram"],
        },
        "images": images,
    }
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    print("manifest ready", len(images), "/", len(words), counts)


if __name__ == "__main__":
    main()
