// platform/live-circuit/circuit/sej/js/declaration.js
var K256 = new Uint32Array([
  1116352408,
  1899447441,
  3049323471,
  3921009573,
  961987163,
  1508970993,
  2453635748,
  2870763221,
  3624381080,
  310598401,
  607225278,
  1426881987,
  1925078388,
  2162078206,
  2614888103,
  3248222580,
  3835390401,
  4022224774,
  264347078,
  604807628,
  770255983,
  1249150122,
  1555081692,
  1996064986,
  2554220882,
  2821834349,
  2952996808,
  3210313671,
  3336571891,
  3584528711,
  113926993,
  338241895,
  666307205,
  773529912,
  1294757372,
  1396182291,
  1695183700,
  1986661051,
  2177026350,
  2456956037,
  2730485921,
  2820302411,
  3259730800,
  3345764771,
  3516065817,
  3600352804,
  4094571909,
  275423344,
  430227734,
  506948616,
  659060556,
  883997877,
  958139571,
  1322822218,
  1537002063,
  1747873779,
  1955562222,
  2024104815,
  2227730452,
  2361852424,
  2428436474,
  2756734187,
  3204031479,
  3329325298
]);
function sha256(text2) {
  const bytes = new TextEncoder().encode(text2);
  const n = bytes.length + 9 + 63 >> 6 << 6;
  const m = new Uint8Array(n);
  m.set(bytes);
  m[bytes.length] = 128;
  const bits = bytes.length * 8;
  const dv = new DataView(m.buffer);
  dv.setUint32(n - 8, Math.floor(bits / 4294967296));
  dv.setUint32(n - 4, bits >>> 0);
  const h = new Uint32Array([1779033703, 3144134277, 1013904242, 2773480762, 1359893119, 2600822924, 528734635, 1541459225]);
  const w = new Uint32Array(64);
  const r = (x, k) => x >>> k | x << 32 - k;
  for (let o = 0; o < n; o += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i += 1) {
      const s0 = r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ w[i - 15] >>> 3;
      const s1 = r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ w[i - 2] >>> 10;
      w[i] = w[i - 16] + s0 + w[i - 7] + s1 >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i += 1) {
      const t1 = hh + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + (e & f ^ ~e & g) + K256[i] + w[i] >>> 0;
      const t2 = (r(a, 2) ^ r(a, 13) ^ r(a, 22)) + (a & b ^ a & c ^ b & c) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = d + t1 >>> 0;
      d = c;
      c = b;
      b = a;
      a = t1 + t2 >>> 0;
    }
    h[0] += a;
    h[1] += b;
    h[2] += c;
    h[3] += d;
    h[4] += e;
    h[5] += f;
    h[6] += g;
    h[7] += hh;
  }
  return `sha256:${[...h].map((x) => x.toString(16).padStart(8, "0")).join("")}`;
}

// platform/live-circuit/circuit/sej/js/sej.js
function refused(code) {
  const e = (
    /** @type {Error & {code?: string}} */
    new Error(code)
  );
  e.code = code;
  throw e;
}
var isPrimitive = (v) => v === null || typeof v === "string" || typeof v === "number" || typeof v === "boolean";
var isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
var valueAt = (source, path = "") => String(path ?? "").split(".").filter(Boolean).reduce((v, s) => v?.[s], source) ?? null;
function truthy(v) {
  if (v === null || v === void 0 || v === false) return false;
  if (typeof v === "number") return v !== 0 && !Number.isNaN(v);
  if (v === "") return false;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === "object") return Object.keys(v).length > 0;
  return true;
}
var canonicalize = (v) => Array.isArray(v) ? v.map(canonicalize) : !v || typeof v !== "object" ? v : Object.fromEntries(Object.keys(v).sort().map((k) => [k, canonicalize(v[k])]));
var canonicalJson = (v) => Array.isArray(v) ? `[${v.map(canonicalJson).join(",")}]` : v !== null && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(v[k])}`).join(",")}}` : JSON.stringify(v);
var MIN = BigInt(Number.MIN_SAFE_INTEGER);
var MAX = BigInt(Number.MAX_SAFE_INTEGER);
var intOf = (v) => {
  if (typeof v !== "number" || !Number.isFinite(v) || !Number.isInteger(v)) refused("OPERAND_NOT_INTEGER");
  if (!Number.isSafeInteger(v)) refused("OPERAND_NOT_SAFE_INTEGER");
  return BigInt(v);
};
var intResult = (v) => {
  if (v < MIN || v > MAX) refused("INTEGER_OVERFLOW");
  return Number(v);
};
function arithmetic(l, r, op) {
  const a = intOf(l), b = intOf(r);
  if (op === "add") return intResult(a + b);
  if (op === "subtract") return intResult(a - b);
  if (op === "multiply") return intResult(a * b);
  if (b === 0n) refused(op === "divide" ? "DIVISION_BY_ZERO" : "MODULO_BY_ZERO");
  return intResult(op === "divide" ? a / b : a % b);
}
var PROTO = /* @__PURE__ */ new Set(["__proto__", "prototype", "constructor"]);
function bindPath(carrier, path, value) {
  if (typeof path !== "string") refused("OPERAND_NOT_TEXT");
  const segs = path.split(".");
  if (path === "" || segs.some((s) => s === "")) refused("PATH_NOT_DECLARED");
  if (segs.some((s) => PROTO.has(s))) refused("PROTOTYPE_SEGMENT_REJECTED");
  const out = structuredClone(carrier);
  let cur = out;
  for (const s of segs.slice(0, -1)) {
    if (!isObject(cur[s])) cur[s] = {};
    cur = cur[s];
  }
  cur[segs[segs.length - 1]] = structuredClone(value);
  return out;
}
function decodeBase64(text2) {
  const bin = atob(String(text2));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}
function closure(value) {
  const valid = !!value && typeof value === "object" && !Array.isArray(value);
  const g = valid ? value : {};
  const nodesIn = Array.isArray(g.nodeIds) ? g.nodeIds : [], edgesIn = Array.isArray(g.edges) ? g.edges : [];
  const rootsIn = Array.isArray(g.rootNodeIds) ? g.rootNodeIds : [], termsIn = Array.isArray(g.terminalNodeIds) ? g.terminalNodeIds : [];
  const findings = [];
  const seen = /* @__PURE__ */ new Set();
  const add = (code, subjectId) => {
    const k = `${code}\0${subjectId}`;
    if (!seen.has(k)) {
      seen.add(k);
      findings.push({ code, subjectId });
    }
  };
  const lex = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  if (!valid) add("GRAPH_INPUT_INVALID", "input");
  if (!Array.isArray(g.nodeIds)) add("GRAPH_NODE_IDS_REQUIRED", "nodeIds");
  if (!Array.isArray(g.edges)) add("GRAPH_EDGES_REQUIRED", "edges");
  if (!Array.isArray(g.rootNodeIds)) add("GRAPH_ROOT_NODE_IDS_REQUIRED", "rootNodeIds");
  if (!Array.isArray(g.terminalNodeIds)) add("GRAPH_TERMINAL_NODE_IDS_REQUIRED", "terminalNodeIds");
  const counts = /* @__PURE__ */ new Map();
  for (const n of nodesIn) {
    if (typeof n !== "string" || !n.length) {
      add("GRAPH_NODE_ID_INVALID", String(n));
      continue;
    }
    counts.set(n, (counts.get(n) ?? 0) + 1);
  }
  for (const [n, c] of counts) if (c > 1) add("GRAPH_NODE_ID_DUPLICATE", n);
  const nodeIds = [...counts.keys()].sort(lex), nodeSet = new Set(nodeIds);
  const edgeCounts = /* @__PURE__ */ new Map();
  const edges = [];
  for (const e of edgesIn) {
    if (!e || typeof e !== "object" || Array.isArray(e) || typeof e.edgeId !== "string" || !e.edgeId.length || typeof e.from !== "string" || !e.from.length || typeof e.to !== "string" || !e.to.length) {
      add("GRAPH_EDGE_INVALID", String(e?.edgeId ?? ""));
      continue;
    }
    edgeCounts.set(e.edgeId, (edgeCounts.get(e.edgeId) ?? 0) + 1);
    edges.push({ edgeId: e.edgeId, from: e.from, to: e.to });
  }
  for (const [id, c] of edgeCounts) if (c > 1) add("GRAPH_EDGE_ID_DUPLICATE", id);
  edges.sort((a, b) => lex(a.edgeId, b.edgeId) || lex(a.from, b.from) || lex(a.to, b.to));
  for (const e of edges) {
    if (!nodeSet.has(e.from)) add("GRAPH_EDGE_SOURCE_UNRESOLVED", e.edgeId);
    if (!nodeSet.has(e.to)) add("GRAPH_EDGE_TARGET_UNRESOLVED", e.edgeId);
  }
  const norm = (vs, bad, badId) => {
    for (const n of vs) if (typeof n !== "string" || !n.length) add(badId, String(n));
    const out = [...new Set(vs.filter((n) => typeof n === "string" && n.length))].sort(lex);
    for (const n of out) if (!nodeSet.has(n)) add(bad, n);
    return out.filter((n) => nodeSet.has(n));
  };
  const rootNodeIds = norm(rootsIn, "GRAPH_ROOT_NODE_UNRESOLVED", "GRAPH_ROOT_NODE_ID_INVALID");
  const terminalNodeIds = norm(termsIn, "GRAPH_TERMINAL_NODE_UNRESOLVED", "GRAPH_TERMINAL_NODE_ID_INVALID");
  const termSet = new Set(terminalNodeIds);
  findings.sort((a, b) => lex(a.code, b.code) || lex(a.subjectId, b.subjectId));
  if (findings.length) return { disposition: "REJECTED", nodeIds, edgeIds: [...new Set(edges.map((e) => e.edgeId))].sort(lex), rootNodeIds, terminalNodeIds, reachableNodeIds: [], unreachableNodeIds: nodeIds, traversalNodeIds: [], traversalEdgeIds: [], reachablePairs: [], terminalReachability: [], cycleComponents: [], cycleEdgeIds: [], fixedPointPasses: 0, findings };
  const adj = new Map(nodeIds.map((n) => [n, []]));
  for (const e of edges) adj.get(e.from).push(e);
  for (const out of adj.values()) out.sort((a, b) => lex(a.to, b.to) || lex(a.edgeId, b.edgeId));
  const from = (start) => {
    const reached = /* @__PURE__ */ new Set([start]);
    let frontier2 = [start], passes = 0;
    while (frontier2.length) {
      const next = /* @__PURE__ */ new Set();
      for (const n of frontier2.sort(lex)) for (
        const e of
        /** @type {any[]} */
        adj.get(n)
      ) if (!reached.has(e.to)) {
        reached.add(e.to);
        next.add(e.to);
      }
      frontier2 = [...next];
      passes += 1;
    }
    return { reached: [...reached].sort(lex), passes };
  };
  const closures = new Map(nodeIds.map((n) => [n, from(n)]));
  const reach = (n) => (
    /** @type {{reached: string[], passes: number}} */
    closures.get(n)
  );
  const reachablePairs = nodeIds.flatMap((f) => reach(f).reached.map((t) => ({ from: f, to: t })));
  const reachableSet = new Set(rootNodeIds.flatMap((r) => reach(r).reached));
  const reachableNodeIds = [...reachableSet].sort(lex);
  const unreachableNodeIds = nodeIds.filter((n) => !reachableSet.has(n));
  const traversalNodeIds = [];
  const traversalEdgeIds = [];
  const tn = /* @__PURE__ */ new Set(), te = /* @__PURE__ */ new Set();
  let frontier = [...rootNodeIds];
  while (frontier.length) {
    const n = (
      /** @type {string} */
      frontier.shift()
    );
    if (tn.has(n)) continue;
    tn.add(n);
    traversalNodeIds.push(n);
    for (
      const e of
      /** @type {any[]} */
      adj.get(n)
    ) {
      if (!te.has(e.edgeId)) {
        te.add(e.edgeId);
        traversalEdgeIds.push(e.edgeId);
      }
      if (!tn.has(e.to)) frontier.push(e.to);
    }
    frontier.sort(lex);
  }
  const terminalReachability = nodeIds.map((n) => ({ nodeId: n, terminalNodeIds: reach(n).reached.filter((r) => termSet.has(r)) }));
  const assigned = /* @__PURE__ */ new Set();
  const cycleComponents = [];
  for (const n of nodeIds) {
    if (assigned.has(n)) continue;
    const mutual = nodeIds.filter((c) => reach(n).reached.includes(c) && reach(c).reached.includes(n));
    const self = edges.some((e) => e.from === n && e.to === n);
    if (mutual.length > 1 || self) {
      for (const m of mutual) assigned.add(m);
      cycleComponents.push(mutual);
    }
  }
  cycleComponents.sort((a, b) => lex(a.join("\0"), b.join("\0")));
  const byNode = new Map(cycleComponents.flatMap((c, i) => c.map((n) => [n, i])));
  const cycleEdgeIds = edges.filter((e) => byNode.has(e.from) && byNode.get(e.from) === byNode.get(e.to)).map((e) => e.edgeId).sort(lex);
  return { disposition: "CLOSED", nodeIds, edgeIds: edges.map((e) => e.edgeId), rootNodeIds, terminalNodeIds, reachableNodeIds, unreachableNodeIds, traversalNodeIds, traversalEdgeIds, reachablePairs, terminalReachability, cycleComponents, cycleEdgeIds, fixedPointPasses: Math.max(0, ...[...closures.values()].map((c) => c.passes)), findings: [] };
}
var declared = /* @__PURE__ */ new Map();
function declare(ops) {
  for (const [op, f] of Object.entries(ops)) if (!declared.has(op)) declared.set(op, f);
}
function evaluate(x, scope, named = {}) {
  try {
    return evaluateNode(x, scope, named);
  } catch (e) {
    if (e && typeof e === "object" && /** @type {any} */
    e.code && !/** @type {any} */
    e.node) e.node = x;
    throw e;
  }
}
function evaluateNode(x, scope, named) {
  if (x === null || typeof x !== "object" || Array.isArray(x)) return x;
  const ev = (v, next = scope) => evaluate(v, next, named);
  const each = (item, i) => ({ ...scope, [x.as]: item, [`${x.as}Index`]: i });
  switch (x.op) {
    case "document-select":
      return refused("SEJ_PROGRAM_REQUIRED");
    case "call": {
      const t = named[x.target];
      if (!t) return refused("SEJ_PROGRAM_REQUIRED");
      return evaluate(t.expression, { input: ev(x.value) }, named);
    }
    case "refuse":
      return refused(x.code);
    case "type": {
      const v = ev(x.value);
      return v === null ? "null" : Array.isArray(v) ? "array" : typeof v;
    }
    case "lookup": {
      let v = ev(x.value);
      const p = ev(x.path);
      if (typeof p !== "string") refused("OPERAND_NOT_TEXT");
      if (!p) return v;
      for (const part of p.split(".")) {
        if (!isObject(v) || !Object.hasOwn(v, part)) return null;
        v = v[part];
      }
      return v;
    }
    case "bind-path": {
      const carrier = scope[x.from ?? "input"] ?? null;
      if (!isObject(carrier)) refused("OPERAND_NOT_OBJECT");
      return bindPath(carrier, x.path, ev(x.value));
    }
    case "object-entries": {
      const v = ev(x.value);
      if (!isObject(v)) refused("OPERAND_NOT_OBJECT");
      return Object.keys(v).sort().map((key) => ({ key, value: v[key] }));
    }
    case "object-from-entries": {
      const es = ev(x.value), keys = /* @__PURE__ */ new Set();
      if (!Array.isArray(es)) refused("OPERAND_NOT_ARRAY");
      for (const e of es) {
        if (!isObject(e) || typeof e.key !== "string" || !Object.hasOwn(e, "value")) refused("OPERAND_NOT_ENTRY");
        if (keys.has(e.key)) refused("DUPLICATE_OBJECT_KEY");
        keys.add(e.key);
      }
      return Object.fromEntries(es.map((e) => [e.key, e.value]));
    }
    case "structural-equals":
      return canonicalJson(ev(x.left)) === canonicalJson(ev(x.right));
    case "json-canonical":
      return canonicalJson(ev(x.value));
    case "matches": {
      const v = ev(x.value);
      if (typeof v !== "string") refused("OPERAND_NOT_TEXT");
      const m = new RegExp(x.pattern, "u").exec(v);
      return m !== null && m.index === 0 && m[0].length === v.length;
    }
    case "literal":
      return structuredClone(x.value);
    case "path":
      return valueAt(scope[x.from ?? "input"], x.path);
    case "object":
      return Object.fromEntries(Object.entries(x.fields).map(([k, v]) => [k, ev(v) ?? null]));
    case "array":
      return x.items.map((i) => ev(i) ?? null);
    case "merge": {
      const vs = x.values.map((v) => ev(v));
      for (const v of vs) if (v !== null && !isObject(v)) refused("OPERAND_NOT_OBJECT");
      return Object.assign({}, ...vs);
    }
    case "map":
      return ev(x.from).map((item, i) => ev(x.value, each(item, i)));
    case "flat-map":
      return ev(x.from).flatMap((item, i) => ev(x.value, each(item, i)));
    case "filter":
      return ev(x.from).filter((item, i) => truthy(ev(x.where, each(item, i))));
    case "find":
      return ev(x.from).find((item) => truthy(ev(x.where, { ...scope, [x.as]: item }))) ?? null;
    case "some":
      return ev(x.from).some((item) => truthy(ev(x.where, { ...scope, [x.as]: item })));
    case "every":
      return ev(x.from).every((item) => truthy(ev(x.where, { ...scope, [x.as]: item })));
    case "includes":
      return ev(x.in).includes(ev(x.value));
    case "intersects": {
      const right = new Set(ev(x.right));
      return ev(x.left).some((v) => right.has(v));
    }
    case "equals": {
      const l = ev(x.left), r = ev(x.right);
      if (!isPrimitive(l) || !isPrimitive(r)) refused("OPERAND_NOT_PRIMITIVE");
      return l === r;
    }
    case "length": {
      const v = ev(x.value);
      if (typeof v !== "string" && !Array.isArray(v)) refused("OPERAND_NOT_MEASURABLE");
      return v.length;
    }
    case "greater-than": {
      const l = ev(x.left), r = ev(x.right);
      if (!(typeof l === "number" && typeof r === "number" || typeof l === "string" && typeof r === "string")) refused("OPERAND_NOT_ORDERED");
      return l > r;
    }
    case "add":
    case "subtract":
    case "multiply":
    case "divide":
    case "modulo":
      return arithmetic(ev(x.left), ev(x.right), x.op);
    case "if":
      return truthy(ev(x.when)) ? ev(x.then) : ev(x.else);
    case "unique": {
      const v = ev(x.value);
      for (const m of v) if (!isPrimitive(m)) refused("OPERAND_NOT_PRIMITIVE");
      return [...new Set(v)];
    }
    case "object-values": {
      const v = ev(x.value);
      if (!isObject(v)) refused("OPERAND_NOT_OBJECT");
      return Object.keys(v).sort().map((k) => v[k]);
    }
    case "join": {
      const v = ev(x.value);
      for (const m of v) if (m !== null && m !== void 0 && typeof m === "object") refused("OPERAND_NOT_PRIMITIVE");
      return v.join(x.separator ?? "");
    }
    case "format": {
      const values = Object.entries(x.values).map(([k, v]) => {
        const val = ev(v);
        if (val === null || val === void 0) return [k, "null"];
        if (typeof val === "boolean") return [k, val ? "true" : "false"];
        if (typeof val === "number" || typeof val === "string") return [k, String(val)];
        return refused("OPERAND_NOT_PRIMITIVE");
      });
      return values.reduce((text2, [k, v]) => text2.replaceAll(`{${k}}`, v), x.template);
    }
    case "trim":
      return String(ev(x.value)).trim();
    case "lower-case":
      return String(ev(x.value)).toLowerCase();
    case "escape-html":
      return String(ev(x.value)).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
    case "sha256":
      return sha256(String(ev(x.value))).slice(7);
    case "base64-decode-utf8":
      return decodeBase64(ev(x.value));
    case "json-stringify":
      return JSON.stringify(ev(x.value));
    case "canonicalize":
      return canonicalize(ev(x.value));
    case "directed-graph-closure":
      return closure(ev(x.value));
    case "parse-json": {
      const v = ev(x.value);
      if (v === null || typeof v !== "string") refused("OPERAND_NOT_PRIMITIVE");
      try {
        return JSON.parse(v);
      } catch {
        return refused("VALUE_NOT_PARSABLE");
      }
    }
    case "try-parse-json": {
      let v = ev(x.value);
      if (v === null || v === void 0) return { disposition: "NOT_PARSED", value: null };
      if (x.stripBom === true && typeof v === "string") v = v.replace(/^﻿/, "");
      try {
        return { disposition: "PARSED", value: JSON.parse(v) };
      } catch {
        return { disposition: "NOT_PARSED", value: null };
      }
    }
    case "let": {
      let next = { ...scope };
      for (const [n, v] of Object.entries(x.bindings)) next = { ...next, [n]: ev(v, next) };
      return ev(x.value, next);
    }
    default: {
      const d = declared.get(x.op);
      return d ? d(x, ev, scope) : refused(`MISSING_SDA_PLATFORM_CAPABILITY: transformation operation '${x.op}'`);
    }
  }
}
function skippedInvocation(step, scope, named = {}) {
  if (step.when === void 0 || !step.provider && !step.runs || preview(step.when, scope, named).value === true) return null;
  return step.runs ? { name: step.name, kind: "scenario", scenario: step.runs, skipped: true } : { name: step.name, kind: "call", provider: step.provider, skipped: true, calls: [] };
}
function preview(x, scope, named = {}) {
  try {
    return { value: evaluate(x, scope, named) };
  } catch (e) {
    return { refused: (
      /** @type {any} */
      e.code ?? /** @type {Error} */
      e.message
    ), node: (
      /** @type {any} */
      e.node ?? null
    ) };
  }
}

// platform/live-circuit/circuit/sej/js/schema.js
var TYPES = (
  /** @type {Record<string, (v: any) => boolean>} */
  {
    object: (v) => !!v && typeof v === "object" && !Array.isArray(v),
    array: (v) => Array.isArray(v),
    string: (v) => typeof v === "string",
    number: (v) => typeof v === "number" && Number.isFinite(v),
    integer: (v) => Number.isInteger(v),
    boolean: (v) => typeof v === "boolean",
    null: (v) => v === null
  }
);
var pointer = (doc, frag) => frag.replace(/^#?\/?/, "").split("/").filter(Boolean).reduce((a, k) => a == null ? a : a[k.replace(/~1/g, "/").replace(/~0/g, "~")], doc);
function validate(schema, value, files = {}) {
  const errors = [];
  const apart = (s, v, at2, root) => {
    const mark = errors.length;
    walk(s, v, at2, root);
    return errors.splice(mark);
  };
  const walk = (s, v, at2, root) => {
    if (s === true || s == null) return;
    if (s === false) {
      errors.push({ at: at2, message: "is not allowed here" });
      return;
    }
    if (s.$ref) {
      const [file, frag] = String(s.$ref).split("#");
      const doc = file ? files[file.split("/").pop() ?? ""] : root;
      const target = doc ? frag ? pointer(doc, frag) : doc : void 0;
      if (target === void 0) errors.push({ at: at2, message: `names ${s.$ref}, which no kept schema holds` });
      else walk(target, v, at2, doc);
    }
    if (s.type) {
      const ts = (
        /** @type {string[]} */
        [].concat(s.type)
      );
      if (!ts.some((t) => TYPES[t]?.(v))) {
        errors.push({ at: at2, message: `is not ${ts.join(" or ")}` });
        return;
      }
    }
    if ("const" in s && JSON.stringify(s.const) !== JSON.stringify(v)) errors.push({ at: at2, message: `is not ${JSON.stringify(s.const)}` });
    if (s.enum && !s.enum.some((e) => JSON.stringify(e) === JSON.stringify(v))) errors.push({ at: at2, message: `is none of ${s.enum.join(", ")}` });
    if (typeof v === "string") {
      if (s.minLength != null && v.length < s.minLength) errors.push({ at: at2, message: `is shorter than ${s.minLength}` });
      if (s.maxLength != null && v.length > s.maxLength) errors.push({ at: at2, message: `is longer than ${s.maxLength}` });
      if (s.pattern) {
        try {
          if (!new RegExp(s.pattern, "u").test(v)) errors.push({ at: at2, message: `doesn't match ${s.pattern}` });
        } catch {
        }
      }
    }
    if (typeof v === "number") {
      if (s.minimum != null && v < s.minimum) errors.push({ at: at2, message: `is below ${s.minimum}` });
      if (s.maximum != null && v > s.maximum) errors.push({ at: at2, message: `is above ${s.maximum}` });
    }
    if (Array.isArray(v)) {
      if (s.minItems != null && v.length < s.minItems) errors.push({ at: at2, message: `has fewer than ${s.minItems} items` });
      if (s.maxItems != null && v.length > s.maxItems) errors.push({ at: at2, message: `has more than ${s.maxItems} items` });
      if (s.uniqueItems && new Set(v.map((x) => JSON.stringify(x))).size !== v.length) errors.push({ at: at2, message: "holds an item twice" });
      if (s.items && typeof s.items === "object") v.forEach((x, i) => walk(s.items, x, `${at2}/${i}`, root));
      if (s.contains && !v.some((x) => apart(s.contains, x, at2, root).length === 0)) errors.push({ at: at2, message: "contains nothing its contains admits" });
    }
    if (TYPES.object(v)) {
      for (const r of s.required ?? []) if (!(r in v)) errors.push({ at: at2, message: `lacks ${r}` });
      const props = s.properties ?? {};
      for (const [k, x] of Object.entries(v)) {
        if (k in props) walk(props[k], x, `${at2}/${k}`, root);
        else if (s.additionalProperties === false) errors.push({ at: `${at2}/${k}`, message: "is not a member it admits" });
        else if (s.additionalProperties && typeof s.additionalProperties === "object") walk(s.additionalProperties, x, `${at2}/${k}`, root);
      }
      const n = Object.keys(v).length;
      if (s.minProperties != null && n < s.minProperties) errors.push({ at: at2, message: `has fewer than ${s.minProperties} members` });
      if (s.maxProperties != null && n > s.maxProperties) errors.push({ at: at2, message: `has more than ${s.maxProperties} members` });
    }
    const sub = (x) => apart(x, v, at2, root);
    for (const x of s.allOf ?? []) walk(x, v, at2, root);
    if (s.anyOf && !s.anyOf.some((x) => sub(x).length === 0)) errors.push({ at: at2, message: "matches none of its anyOf" });
    if (s.oneOf && s.oneOf.filter((x) => sub(x).length === 0).length !== 1) errors.push({ at: at2, message: "matches not exactly one of its oneOf" });
    if (s.not && sub(s.not).length === 0) errors.push({ at: at2, message: "matches what its not refuses" });
    if (s.if) {
      const ok = sub(s.if).length === 0;
      if (ok && s.then) walk(s.then, v, at2, root);
      if (!ok && s.else) walk(s.else, v, at2, root);
    }
  };
  walk(schema, value, "", schema);
  return errors;
}

// platform/live-circuit/circuit/agent/js/operators.js
var programs = {};
function refused2(code) {
  const e = (
    /** @type {Error & {code?: string}} */
    new Error(code)
  );
  e.code = code;
  throw e;
}
var text = (v) => typeof v === "string" ? v : refused2("OPERAND_NOT_TEXT");
var number = (v) => typeof v === "number" && Number.isFinite(v) ? v : refused2("OPERAND_NOT_NUMBER");
var primitive = (v) => v === null || ["string", "number", "boolean"].includes(typeof v) ? v : refused2("OPERAND_NOT_PRIMITIVE");
var list = (v) => Array.isArray(v) ? v : refused2("OPERAND_NOT_LIST");
var finite = (v) => Number.isFinite(v) ? v : null;
var holds = (when) => ({ op: "if", when, then: { op: "literal", value: true }, else: { op: "literal", value: false } });
var compare = (a, b) => a === b ? 0 : a === null ? -1 : b === null ? 1 : typeof a !== typeof b ? typeof a === "number" ? -1 : 1 : a < b ? -1 : a > b ? 1 : 0;
var fraction = (f) => (x, ev) => finite(f(number(ev(x.left)), number(ev(x.right))));
var OPERATORS = {
  replace: (x, ev) => {
    const v = text(ev(x.value)), w = text(ev(x.with));
    if (x.pattern !== void 0) return v.replace(new RegExp(text(x.pattern), x.all ? "gu" : "u"), () => w);
    const find = text(ev(x.find));
    return x.all ? v.replaceAll(find, () => w) : v.replace(find, () => w);
  },
  slice: (x, ev) => {
    const v = ev(x.value);
    if (typeof v !== "string" && !Array.isArray(v)) refused2("OPERAND_NOT_MEASURABLE");
    return v.slice(number(ev(x.from)), x.to === void 0 ? void 0 : number(ev(x.to)));
  },
  "to-text": (x, ev) => String(primitive(ev(x.value))),
  "to-number": (x, ev) => finite(Number(primitive(ev(x.value)))),
  "encode-uri-component": (x, ev) => encodeURIComponent(text(ev(x.value))),
  "form-encode": (x, ev) => {
    const v = ev(x.value), without = new Set(x.without === void 0 ? [] : list(ev(x.without)));
    if (v === null) return "";
    if (typeof v !== "object" || Array.isArray(v)) refused2("OPERAND_NOT_OBJECT");
    return new URLSearchParams(Object.entries(v).filter(([k]) => !without.has(k)).map(([k, m]) => [k, String(primitive(m))])).toString();
  },
  "matches-all": (x, ev) => [...text(ev(x.value)).matchAll(new RegExp(text(x.pattern), "gu"))].map((m) => ({ match: m[0], groups: m.slice(1).map((g) => g ?? null) })),
  instant: (x, ev) => {
    const v = ev(x.value);
    if (typeof v !== "string") return null;
    if (x.digits === void 0) {
      const m = /^(.*?)(?:\.(\d+))?(Z|[+-]\d\d:\d\d)$/.exec(v);
      return m ? finite(Date.parse(m[1] + m[3]) + Number(`0.${m[2] ?? "0"}`) * 1e3) : null;
    }
    if (!v) return null;
    const n = number(x.digits), [, head, part = "", zone] = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d+))?(Z|[+-]\d\d:\d\d)?$/i.exec(v) ?? [];
    return finite(head ? Date.parse(`${head}.${(part + "0".repeat(n)).slice(0, n)}${zone ?? "Z"}`) : Date.parse(v));
  },
  sort: (x, ev, sc) => {
    const keyed = list(ev(x.from)).map((item, i) => ({ item, key: primitive(ev(x.by, { ...sc, [x.as]: item, [`${x.as}Index`]: i })) }));
    const sign = x.descending ? -1 : 1;
    return keyed.sort((a, b) => sign * compare(a.key, b.key)).map((k) => k.item);
  },
  fold: (x, ev, sc) => {
    let acc = ev(x.initial);
    list(ev(x.from)).forEach((item, i) => {
      acc = ev(x.value, { ...sc, [x.as]: item, [`${x.as}Index`]: i, [x.into]: acc });
    });
    return acc;
  },
  iterate: (x, ev, sc) => {
    let v = ev(x.initial);
    while (ev(holds(x.while), { ...sc, [x.as]: v })) v = ev(x.value, { ...sc, [x.as]: v });
    return v;
  },
  "fraction-add": fraction((a, b) => a + b),
  "fraction-subtract": fraction((a, b) => a - b),
  "fraction-multiply": fraction((a, b) => a * b),
  "fraction-divide": (x, ev) => {
    const r = number(ev(x.right));
    if (r === 0) refused2("DIVISION_BY_ZERO");
    return finite(number(ev(x.left)) / r);
  },
  fixed: (x, ev) => number(ev(x.value)).toFixed(number(ev(x.digits))),
  max: fraction((a, b) => Math.max(a, b)),
  capability: (x, ev) => {
    const P = programs[x.id], rev = P?.revisions.find((r) => r.n === x.revision);
    if (!rev) refused2("CAPABILITY_NOT_REACHED");
    const sc = P.specification.scenarios[0], input = ev(x.value);
    if (input === null || typeof input !== "object" || Array.isArray(input)) refused2("OPERAND_NOT_OBJECT");
    const state = { ...input };
    for (const st of sc.event.steps) {
      if (st.kind !== "transform") refused2("CAPABILITY_HAS_A_PROVIDER");
      state[st.name] = evaluate(rev.sej[st.name], { input: state });
    }
    const c = sc.then.carries.find((y) => y.name === x.carry);
    if (!c) refused2("CARRY_NOT_DECLARED");
    return String(c.path).split(".").filter(Boolean).reduce((v, k) => v && typeof v === "object" ? v[k] ?? null : null, state[c.from] ?? null);
  }
};
declare(OPERATORS);

// platform/live-circuit/circuit/kernel/js/operators.js
function refused3(code) {
  const e = (
    /** @type {Error & {code?: string}} */
    new Error(code)
  );
  e.code = code;
  throw e;
}
var OPERATORS2 = {
  // The public representation of a collection is an ordered array of
  // pairs. No mutable native object survives evaluation of an expression.
  "query-pairs": (x, ev) => {
    const value = ev(x.value);
    if (typeof value !== "string" && (!value || typeof value !== "object")) refused3("OPERAND_NOT_QUERY");
    if (Array.isArray(value) && value.some((p) => !Array.isArray(p) || p.length !== 2)) refused3("OPERAND_NOT_ENTRY");
    return Array.from(new URLSearchParams(value).entries());
  },
  "query-string": (x, ev) => {
    const pairs = ev(x.value);
    if (!Array.isArray(pairs) || pairs.some((p) => !Array.isArray(p) || p.length !== 2)) refused3("OPERAND_NOT_ENTRY");
    return new URLSearchParams(pairs).toString();
  },
  "map-pairs": (x, ev) => {
    const pairs = ev(x.value);
    if (!Array.isArray(pairs) || pairs.some((p) => !Array.isArray(p) || p.length !== 2 || p[0] !== null && typeof p[0] === "object")) refused3("OPERAND_NOT_ENTRY");
    return Array.from(new Map(pairs).entries());
  },
  "member-at": (x, ev) => {
    const obj = ev(x.value), key = ev(x.key);
    if (typeof key !== "string" && typeof key !== "number") refused3("OPERAND_NOT_KEY");
    return obj != null && Object.hasOwn(obj, key) ? obj[key] : null;
  },
  entries: (x, ev) => {
    const v = ev(x.value);
    if (v === null || typeof v !== "object") refused3("OPERAND_NOT_OBJECT");
    return Object.entries(v).map(([key, value]) => ({ key, value }));
  },
  "locale-sort": (x, ev) => {
    const rows = ev(x.value);
    if (!Array.isArray(rows)) refused3("OPERAND_NOT_LIST");
    if (typeof x.key !== "string" || rows.some((row) => !row || !Object.hasOwn(row, x.key) || typeof row[x.key] !== "string"))
      refused3("OPERAND_NOT_TEXT");
    return rows.slice().sort((a, b) => a[x.key].localeCompare(b[x.key]));
  },
  "json-text": (x, ev) => {
    const n = ev(x.indent);
    if (!Number.isInteger(n) || n < 0 || n > 10) refused3("OPERAND_NOT_INDENT");
    return JSON.stringify(ev(x.value), null, n) ?? "null";
  }
};
declare(OPERATORS2);

// platform/live-circuit/circuit/kernel/js/kernel.js
var plain = (v) => v === void 0 ? null : structuredClone(v);
function* runSteps(src, given, o) {
  const named = Object.fromEntries((src.named ?? []).map((t) => [t.id, t]));
  const input = plain(given ?? {});
  const steps = [];
  let caught = null;
  const contractsOf = o.contractsOf ?? (() => ({ request: null, answer: null }));
  for (const st of src.steps ?? []) {
    const skipped = skippedInvocation(st, { input }, named);
    if (skipped) {
      steps.push(skipped);
      input[st.name] = null;
      continue;
    }
    if (st.runs) {
      const r = st.expression ? preview(st.expression, { input }, named) : { value: { ...input } };
      const inner = o.world?.[st.runs];
      if ("refused" in r || !inner) {
        steps.push({ name: st.name, kind: "scenario", scenario: st.runs, ..."refused" in r ? { refused: r.refused } : { unread: true } });
        caught = { step: st.name, side: "refused" in r ? "refused" : "unread", errors: [{ at: "", message: "refused" in r ? String(r.refused) : `no source of scenario ${st.runs}` }] };
        break;
      }
      const into = o.enter ? { ...o, ...o.enter(st) } : o;
      const run = yield* runSteps(inner, r.value, into);
      steps.push({ name: st.name, kind: "scenario", scenario: st.runs, run });
      if (run.caught || run.outcome === null || into.expect && run.outcome !== into.expect.outcome) {
        caught = { step: st.name, side: "scenario", errors: run.caught?.errors ?? [{ at: "", message: `${st.runs} ended at ${run.outcome ?? "no outcome"}` }] };
        break;
      }
      input[st.name] = run.result;
      continue;
    }
    if (!st.provider) {
      const r = preview(st.expression, { input }, named);
      steps.push({ name: st.name, kind: "value", ..."refused" in r ? { refused: r.refused } : { value: r.value } });
      if ("refused" in r) {
        caught = { step: st.name, side: "refused", errors: [{ at: "", message: String(r.refused) }] };
        break;
      }
      input[st.name] = r.value;
      continue;
    }
    const c = contractsOf(st.provider);
    const call = function* (scope, item) {
      const r = preview(st.expression, scope, named);
      if ("refused" in r) return { ...item !== void 0 ? { item } : {}, refused: r.refused, holds: [] };
      const holds2 = c.request ? validate(c.request, r.value) : [];
      const one = { ...item !== void 0 ? { item } : {}, request: r.value, holds: holds2 };
      if (holds2.length) return one;
      const got = yield o.resolve(st, r.value, item);
      if (got.unmocked) return { ...one, unmocked: true };
      return { ...one, ...got.mocked ? { mocked: true } : {}, answer: got.answer, answerHolds: c.answer ? validate(c.answer, got.answer) : [] };
    };
    let calls = [];
    if (st.each) {
      const items = preview(st.each, { input }, named);
      const list2 = Array.isArray(items.value) ? items.value : [];
      if (list2.length > st.limit) {
        steps.push({ name: st.name, kind: "call", provider: st.provider, each: true, limit: st.limit, contracts: c, calls: [] });
        caught = { step: st.name, side: "limit", errors: [{ at: "", message: `${list2.length} > ${st.limit}` }] };
        break;
      }
      for (const item of list2) calls.push(yield* call({ input, [st.as ?? "item"]: item }, item));
    } else calls = [yield* call({ input }, void 0)];
    steps.push({ name: st.name, kind: "call", provider: st.provider, ...st.each ? { each: true, limit: st.limit } : {}, contracts: c, calls, resolution: o.resolutionOf?.(st.provider) ?? null });
    const bad = calls.find((x) => x.refused !== void 0 || x.holds.length || x.unmocked || x.answerHolds?.length);
    if (bad) {
      const side = bad.refused !== void 0 ? "refused" : bad.holds.length ? "request" : bad.unmocked ? "unmocked" : "answer";
      caught = { step: st.name, side, errors: side === "request" ? bad.holds : side === "answer" ? bad.answerHolds : [{ at: "", message: String(bad.refused ?? "") }] };
      break;
    }
    input[st.name] = st.each ? calls.map((x) => x.answer) : calls[0]?.answer;
  }
  const outcome = caught ? null : (src.outcomes ?? []).find((x) => preview(x.when, { input }, named).value === true)?.id ?? null;
  const last = steps.filter((x) => !x.skipped).at(-1);
  return { steps, caught, outcome, result: last ? input[last.name] ?? null : null };
}
async function finish(steps) {
  let next = steps.next();
  while (!next.done) next = steps.next(await next.value);
  return next.value;
}
function finishNow(steps) {
  let next = steps.next();
  while (!next.done) {
    if (typeof next.value?.then === "function") throw new Error("Asynchronous provider on a synchronous port");
    next = steps.next(next.value);
  }
  return next.value;
}
function runSource(...args) {
  return finish(runSteps(...args));
}
async function fixtureRun(src, ex, o = {}) {
  const resolutionFrom = (answers, expect) => {
    const n = {};
    return {
      expect,
      resolve: (st) => {
        const a = answers?.[st.name];
        if (a === void 0) return { unmocked: true };
        if (st.each) {
          const i = n[st.name] ?? 0;
          n[st.name] = i + 1;
          return { mocked: true, answer: Array.isArray(a) ? a[i] : void 0 };
        }
        return { mocked: true, answer: a };
      },
      enter: (st) => resolutionFrom(answers?.[st.name]?.answers ?? {}, answers?.[st.name]?.expect ?? null)
    };
  };
  const run = await runSource(src, ex.given ?? {}, { ...o, ...resolutionFrom(ex.answers ?? {}, null) });
  const holds2 = !run.caught && run.outcome !== null && run.outcome === ex.expect?.outcome;
  return { label: ex.label, given: ex.given ?? {}, ...run, expect: ex.expect ?? null, holds: holds2 };
}
var at = (v, p) => !p ? v : String(p).split(".").reduce((x, k) => x && typeof x === "object" ? x[k] ?? null : null, v);
function setAt(s, p, v) {
  const keys = String(p).split(".");
  const out = structuredClone(s ?? {});
  let cur = out;
  for (const k of keys.slice(0, -1)) {
    if (!cur[k] || typeof cur[k] !== "object") cur[k] = {};
    cur = cur[k];
  }
  cur[keys[keys.length - 1]] = structuredClone(v);
  return out;
}
function createKernel(k) {
  const { app, sources } = k;
  let state = structuredClone(app.state ?? {});
  const queue = [];
  const listeners = /* @__PURE__ */ new Map();
  const runs = [];
  const regions = /* @__PURE__ */ new Map();
  let busy = false;
  const now = k.now ?? (() => typeof performance !== "undefined" ? performance.now() : Date.now());
  const contractsOf = (p) => k.contracts?.[p] ?? { request: null, answer: null };
  const resolutionOf = (p) => {
    const pr = k.profiles[p];
    return pr ? { kernel: pr.kernel, profile: pr.profile, entry: pr.entry, digest: pr.digest } : { kernel: null, unresolved: true };
  };
  const ctx = { raise: (port, data) => k.synchronous ? raiseSync(port, data) : raise(port, data), region: (id) => regions.get(id) ?? null };
  const resolve = (st, request) => {
    const host = k.hosts[st.provider];
    if (!host || !k.profiles[st.provider]) return { unmocked: true };
    const answer = host(request, ctx);
    return typeof answer?.then === "function" ? Promise.resolve(answer).then((value) => ({ answer: value })) : { answer };
  };
  const emit = (port, data) => {
    for (const f of listeners.get(port) ?? []) f(data, port);
  };
  function* runOne(why, id, given) {
    const src = sources[id];
    if (!src) throw new Error(`the kernel holds no source ${id}`);
    const t0 = now();
    const run = yield* runSteps(src, given, { resolve, contractsOf, resolutionOf, world: sources });
    if (k.retainRuns !== false) runs.push({ why, source: id, given, ...run, ms: now() - t0 });
    if (run.caught || run.outcome === null) emit("fault", { source: id, why, caught: run.caught, outcome: run.outcome });
    return run;
  }
  function* draw() {
    for (const v of app.views ?? []) {
      if (!regions.has(v.region)) continue;
      if (v.when && evaluate(v.when, { state }) !== true) continue;
      yield* runOne(`view:${v.region}`, v.source, evaluate(v.given, { state }));
    }
  }
  function* handle(ev) {
    const b = app.ports?.[ev.port];
    if (!b || b.out) {
      emit(ev.port, ev.data);
      return { port: ev.port, out: true };
    }
    const run = yield* runOne(`port:${ev.port}`, b.source, evaluate(b.given, { state, event: ev.data ?? null }));
    if (run.caught || run.outcome === null) return { port: ev.port, run };
    const failed = sources[b.source].outcomes?.find((x) => x.id === run.outcome)?.classification === "failure";
    if (failed) {
      emit("failed", { port: ev.port, outcome: run.outcome });
      return { port: ev.port, run, failed: true };
    }
    const answer = at(run.result, b.answer);
    if (b.commit === "") state = { ...state, ...structuredClone(answer ?? {}) };
    else if (b.commit) state = setAt(state, b.commit, answer);
    const raised = b.raises ? at(run.result, b.raises) ?? [] : [];
    if (b.draws !== false) yield* draw();
    return { port: ev.port, run, raised };
  }
  function* turn(port, data) {
    const first = yield* handle({ port, data });
    const pending = [...first.raised ?? []].reverse();
    while (pending.length) {
      const event = pending.pop();
      const result = yield* handle({ port: event.port, data: event.with ?? null });
      if (result.raised) for (let i = result.raised.length - 1; i >= 0; --i) pending.push(result.raised[i]);
    }
    return first;
  }
  function raiseSync(port, data = null) {
    if (busy) throw new Error("A kernel turn is in progress");
    busy = true;
    try {
      return finishNow(turn(port, data));
    } finally {
      busy = false;
      if (queue.length) void drain();
    }
  }
  async function drain() {
    if (busy) return;
    busy = true;
    try {
      while (queue.length) {
        const ev = (
          /** @type {any} */
          queue.shift()
        );
        try {
          ev.done(await finish(turn(ev.port, ev.data)));
        } catch (error) {
          ev.reject(error);
        }
      }
    } finally {
      busy = false;
    }
  }
  function raise(port, data = null) {
    return new Promise((done, reject) => {
      queue.push({ port, data, done, reject });
      void drain();
    });
  }
  return {
    raise,
    raiseSync,
    /** A direct assignment to an existing scalar field is silent, like its original.
     * @param {string} key @param {string} field @param {any} value */
    assign(key, field, value) {
      if (busy || !Object.hasOwn(state, key) || !Object.hasOwn(state[key], field) || typeof value !== typeof state[key][field] || !["string", "boolean", "number"].includes(typeof value))
        throw new Error(`${key}.${field}`);
      state = { ...state, [key]: { ...state[key], [field]: value } };
    },
    /** The region a view draws into, and the first draw. @param {string} id @param {Element} el */
    async mount(id, el) {
      regions.set(id, el);
      await finish(draw());
    },
    /** Mount a synchronous view before its first event. @param {string} id @param {Element} el */
    mountSync(id, el) {
      regions.set(id, el);
      finishNow(draw());
    },
    /** @param {string} port @param {(data: any, port: string) => void} f */
    on(port, f) {
      if (!listeners.has(port)) listeners.set(port, /* @__PURE__ */ new Set());
      listeners.get(port).add(f);
      return () => listeners.get(port)?.delete(f);
    },
    state: () => state,
    idle: () => !busy && !queue.length,
    runs
  };
}
export {
  createKernel,
  fixtureRun,
  runSource
};
