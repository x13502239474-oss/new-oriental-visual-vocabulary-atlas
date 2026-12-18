import json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
src = json.loads((ROOT / 'data/source-words.json').read_text(encoding='utf-8'))
by = {w['id']: w for w in src['words']}
plan = json.loads((ROOT / 'data/full-plan.json').read_text(encoding='utf-8'))
names = set(sys.argv[1:])
for s in plan['photoSheets']:
    if names and s['name'] not in names: continue
    print('##', s['name'])
    for i, wid in enumerate(s['words']):
        w = by[wid]
        m = '; '.join(f"{x['pos']} {x['meaning'][:24]}" for x in w['senses'])
        print(f"{i+1} {w['headword']} — {m}")
