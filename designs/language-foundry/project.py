"""Project editorial wording. Usage: python project.py [records.json]"""
import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent
KEYS = {'id', 'surface', 'basis', 'source', 'facts', 'before'}
def load(name):
    return json.loads((ROOT / name).read_text(encoding='utf-8'))

def project(records, catalog):
    if not isinstance(records, list) or not records:
        raise ValueError('Expected at least one content record')
    result = {}
    for item in records:
        if not isinstance(item, dict) or set(item) != KEYS:
            raise ValueError('Unexpected content fields')
        key = item['id']
        if not isinstance(key, str) or key in result or key not in catalog:
            raise ValueError('Duplicate or unknown wording ID')
        entry = catalog[key]
        for field in ('basis', 'surface', 'source', 'facts'):
            if item[field] != entry[field]:
                raise ValueError(f'{key}: changed {field}')
        old, new = item['before'], entry['wording']
        if not isinstance(old, str) or not old.strip():
            raise ValueError('Missing source excerpt')
        if hashlib.sha256(old.encode()).hexdigest() != entry['excerptSha256']:
            raise ValueError(f'{key}: source excerpt changed')
        slots = r'\{[A-Za-z_][A-Za-z_0-9]*\}'
        if Counter(re.findall(slots, old)) != Counter(re.findall(slots, new)):
            raise ValueError(f'{key}: changed placeholders')
        result[key] = new
    return result

if __name__ == '__main__':
    records = load('examples.json') if len(sys.argv) == 1 else json.loads(Path(sys.argv[1]).read_text())
    print(json.dumps(project(records, load('wording.json')), indent=2, ensure_ascii=False))
