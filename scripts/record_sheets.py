#!/usr/bin/env python3
"""Record generated contact sheets into data/full-sheets.json (dedup by name).

Usage: python scripts/record_sheets.py sheet-004 sheet-005 ...
Reads words from data/full-plan.json, checks the JPG exists, and writes
audit/tmp-slice.json with only the newly recorded sheets for slicing.
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
plan = json.loads((ROOT / "data" / "full-plan.json").read_text(encoding="utf-8"))
by_name = {s["name"]: s for s in plan["photoSheets"]}
path = ROOT / "data" / "full-sheets.json"
sheets = json.loads(path.read_text(encoding="utf-8")) if path.exists() else []
done = {s["name"] for s in sheets}
new = []
for name in sys.argv[1:]:
    if name not in by_name:
        print("unknown sheet", name)
        continue
    jpg = ROOT / "generated" / "sheets" / f"{name}.jpg"
    if not jpg.exists():
        print("missing jpg", jpg)
        continue
    if name in done:
        continue
    entry = {"sheet": f"generated/sheets/{name}.jpg", "name": name, "words": by_name[name]["words"]}
    sheets.append(entry)
    new.append(entry)
    done.add(name)
sheets.sort(key=lambda s: s["name"])
path.write_text(json.dumps(sheets, ensure_ascii=False, indent=1), encoding="utf-8")
(ROOT / "audit" / "tmp-slice.json").write_text(json.dumps(new, ensure_ascii=False, indent=1), encoding="utf-8")
print(f"recorded {len(new)} new sheets; total {len(sheets)} / {len(plan['photoSheets'])}")
print("new:", " ".join(s["name"] for s in new))
