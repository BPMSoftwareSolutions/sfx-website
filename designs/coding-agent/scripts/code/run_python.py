"""
Runs a Python module's function on cases, for scripts/code-run.mjs: reads one request on stdin and writes what the function returned or
raised on each case to stdout, as JSON. Each outside call the function makes is handed in as a keyword argument, by the name the code gives
it (the convention a Python file is attached under: entry(**args, **deps)), and answers with the capability's simulated answer, read the way
the code's own client reads it: the part it returns ("gives", a pointer), and an error where the answer's status is not one it accepts. A
dataclass returned is its fields, an enum its value.

    echo '{ "file": "...", "entry": "earnings_quality", "cases": [...] }' | python -I run_python.py
"""
import dataclasses
import enum
import importlib.util
import json
import platform
import sys


def at(doc, pointer):
    for key in [k for k in (pointer or "").split("/")[1:]]:
        doc = doc[int(key)] if isinstance(doc, list) else (doc or {}).get(key)
    return doc


def dotted(doc, path):
    for key in path.split("."):
        doc = (doc or {}).get(key)
    return doc


def plain(value):
    if isinstance(value, enum.Enum):
        return plain(value.value)
    if dataclasses.is_dataclass(value):
        return {f.name: plain(getattr(value, f.name)) for f in dataclasses.fields(value)}
    if isinstance(value, dict):
        return {k: plain(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [plain(v) for v in value]
    return value


def dep(d):
    def call(*_args, **_kwargs):
        if d.get("raises") and dotted(d["answer"], d["raises"]["path"]) not in d["raises"]["unless"]:
            raise RuntimeError(f"answered {dotted(d['answer'], d['raises']['path'])!r}")
        return at(d["answer"], d.get("gives", ""))
    return call


req = json.load(sys.stdin)
spec = importlib.util.spec_from_file_location("attached", req["file"])
mod = importlib.util.module_from_spec(spec)
sys.modules["attached"] = mod
spec.loader.exec_module(mod)
results = {}
for case in req["cases"]:
    deps = {name: dep(d) for name, d in case["deps"].items()}
    try:
        results[case["id"]] = {"returned": plain(getattr(mod, req["entry"])(**case["args"], **deps))}
    except Exception as e:  # what the code raises is what it does
        results[case["id"]] = {"raised": type(e).__name__, "message": str(e)}
json.dump({"runtime": f"Python {platform.python_version()}", "results": results}, sys.stdout)
