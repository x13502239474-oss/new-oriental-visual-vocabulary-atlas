#!/usr/bin/env python3
"""Search Fluent Emoji icon names: python scripts/icon_search.py apple red"""
import json, sys
from pathlib import Path

col = json.loads((Path(__file__).resolve().parent.parent / "data" / "fluent-emoji-collection.json").read_text(encoding="utf-8"))
names = sorted(set([*col["uncategorized"], *col["hidden"], *col["aliases"].keys(), *col["aliases"].values()]))
terms = [t.lower() for t in sys.argv[1:]]
matches = [n for n in names if all(t in n for t in terms)]
print(len(matches), "matches")
print(", ".join(matches[:120]))
