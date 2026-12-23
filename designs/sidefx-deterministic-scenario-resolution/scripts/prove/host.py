"""The Python host of the proof (scripts/prove/prove.mjs runs it).

    python3 host.py kernel <plan.json> <program.json> <profile.json>
    python3 host.py projection <plan.json>
    python3 host.py admit <plan.json> <program.json> <profile.json>

PYTHONPATH holds SDA's Python kernel, the projected circuit's module and the providers' modules. One JSON line in per run,
{ input, database }, and one line out. kernel: the circuit's SEJ runs on the Python kernel (SDA's TransformationProgram, admitted at load)
and each provider call on its Python implementation, against that run's own database: { steps, outcome, result } or { error: { step, code } }.
projection: the circuit projected into Python runs as written, with the same implementations: { outcome, result } or { error }. Nothing
here names a circuit: the plan does.
"""
import dataclasses
import importlib
import json
import sys


def camel(name):
    head, *rest = name.split("_")
    return head + "".join(part[:1].upper() + part[1:] for part in rest)


def to_json(value):
    if dataclasses.is_dataclass(value):
        return {camel(f.name): to_json(getattr(value, f.name)) for f in dataclasses.fields(value)}
    return value


def load(module, name):
    return getattr(importlib.import_module(module), name)


def open_ports(plan, database):
    return {p["port"]: load(p["module"], p["class"])(database) for p in plan["ports"]}


def close_ports(ports):
    for port in ports.values():
        port.close()


def error(step, failure):
    return {"step": step, "code": getattr(failure, "code", None) or str(failure) or type(failure).__name__}


def kernel(program, plan, run):
    scope = dict(run["input"])
    steps, result, ports, at = [], {}, {}, None
    try:
        ports = open_ports(plan, run["database"])
        last = None
        for step in plan["steps"]:
            name = at = step["name"]
            if step["when"] is not None and program.execute(step["when"], scope) is not True:
                scope[name] = None
                steps.append({"name": name, "skipped": True})
                continue
            value = answer = program.execute(step["expression"], scope)
            record = {"name": name}
            if step["port"] is not None:
                record["request"] = value
                answer = to_json(getattr(ports[step["port"]], step["method"])(*[value[a] for a in step["args"]]))
            record["answer"] = answer
            steps.append(record)
            scope[name] = answer
            last = answer
        at = None
        outcome = next((o["id"] for o in plan["outcomes"] if o["entry"] is None or program.execute(o["entry"], scope) is True), None)
        result.update(outcome=outcome, result=last)
    except Exception as failure:  # a refusal or a provider's failure is the run's answer
        result["error"] = error(at, failure)
    finally:
        close_ports(ports)
    result["steps"] = steps
    return result


def projection(plan, run):
    circuit, result, ports = plan["circuit"], {}, {}
    try:
        ports = open_ports(plan, run["database"])
        instance = load(circuit["module"], circuit["class"])(*[ports[p["port"]] for p in plan["ports"]])
        request_type = load(circuit["module"], circuit["request"])
        request = request_type(**{f.name: run["input"].get(camel(f.name)) for f in dataclasses.fields(request_type)})
        ended = to_json(getattr(instance, circuit["run"])(request))
        result.update(outcome=ended["id"], result=ended["result"])
    except Exception as failure:  # the projected code's own failure is the run's answer
        result["error"] = error(None, failure)
    finally:
        close_ports(ports)
    return result


def main():
    mode, plan_path = sys.argv[1], sys.argv[2]
    with open(plan_path, encoding="utf-8") as f:
        plan = json.load(f)
    program = None
    if mode in ("kernel", "admit"):
        from scenario_kernel.adapters.semantic_transformation_program import TransformationProgram

        with open(sys.argv[3], encoding="utf-8") as a, open(sys.argv[4], encoding="utf-8") as p:
            authority, profile = json.load(a), json.load(p)
        if mode == "admit":  # the program is only loaded, and the kernel's admission answers
            try:
                TransformationProgram(authority, profile)
                answer = {"admitted": True}
            except Exception as failure:  # the refusal is the answer
                answer = {"refused": getattr(failure, "code", None) or str(failure)}
            print(json.dumps(answer, separators=(",", ":")), flush=True)
            return
        program = TransformationProgram(authority, profile)
    for line in sys.stdin:
        if not line.strip():
            continue
        run = json.loads(line)
        print(json.dumps(kernel(program, plan, run) if program else projection(plan, run), separators=(",", ":")), flush=True)


if __name__ == "__main__":
    main()
