// @ts-check
/**
 * A codebase with the members its capabilities stand in for replaced by calls of them, as the language's profile writes one (data/profiles,
 * replace): each member's head kept as its member rule found it, so nothing that calls it changes; its body a call of the capability by its ID,
 * handed the member's parameters by name; what the call answers read where the program's parity says the code's answer is (js/program.js
 * parityOf). The module that runs a capability is imported at the top of each file that changed; a constant only the replaced members read
 * goes with them, since the capability holds it now; and the revision of each capability is pinned beside the code, as data. Nothing here
 * names a language or a capability. Pure: the pages draw the change with it, and scripts/code-run.mjs runs the codebase's own tests on it.
 *
 *   replacedOf(R, reading, files, profiles, programs, pins)
 *     -> { files: { [path]: text }, changes: [{ program, file, member, line, before, after }], dropped: [{ file, line, text }], added: { [path]: text } }
 */

/** A template with each {name} filled. @param {string} t @param {Record<string, string>} v */
const fill = (t, v) => t.replace(/\{([a-z]+)\}/g, (m, k) => (k in v ? v[k] : m));

/** The path from a file's folder to another file, as an import names it. @param {string} from @param {string} to */
export function relativeOf(from, to) {
  const a = from.split('/').slice(0, -1), b = to.split('/');
  let i = 0;
  while (i < a.length && i < b.length - 1 && a[i] === b[i]) i += 1;
  const up = a.length - i;
  return `${up ? '../'.repeat(up) : './'}${b.slice(i).join('/')}`;
}

/**
 * @param {any} R the repository (data/repos), with where the runner and the pins go (replace)
 * @param {any} reading the repository read at the revision replaced (js/reading.js readRepo): each member's lines, head and rule
 * @param {Record<string, string>} files every file's text, by its path from the design
 * @param {Record<string, any>} profiles every profile, by id
 * @param {Record<string, any>} programs the repository's programs, by id
 * @param {Record<string, { revision: number, digest: string }>} pins each capability's pinned revision, by program
 */
export function replacedOf(R, reading, files, profiles, programs, pins) {
  /** @type {Record<string, string>} */
  const out = {};
  /** @type {{ program: string, file: string, member: string, line: number, before: string, after: string }[]} */
  const changes = [];
  /** @type {{ file: string, line: number, text: string }[]} */
  const dropped = [];
  const runner = `${R.root}/${R.replace.runner}`, pinsAt = `${R.root}/${R.replace.pins}`;
  const targets = R.programs.map((/** @type {string} */ id) => {
    const P = programs[id], key = `${P.entry.class}.${P.entry.member}`;
    const m = reading.members.find((/** @type {any} */ x) => x.member === key);
    if (!m) throw new Error(`${id}: the reading has no member ${key}`);
    const [pid, rid] = String(m.rule).split('/'), L = profiles[pid]?.replace;
    if (!L?.members?.[rid]) throw new Error(`${id}: ${pid} writes no ${rid} member`);
    const whole = P.parity.returns.find((/** @type {any} */ r) => r.code === '');
    if (!whole) throw new Error(`${id}: the parity names no whole answer to read the call's from`);
    // A parameter its callers hold in a form JSON doesn't carry is handed on in the form its program names; an answer JSON carries as
    // nothing (NaN) is read where the circuit carries nothing, so the member's callers see what the code answered.
    const handed = P.entry.params.map((/** @type {string} */ p) => {
      const form = P.entry.hands?.[p];
      if (form && !L.hands?.[form]) throw new Error(`${id}: ${pid} hands no parameter as ${form}`);
      return form ? fill(L.hands[form], { param: p }) : p;
    });
    if (whole.none && !L.none) throw new Error(`${id}: ${pid} reads no answer in place of nothing`);
    const read = fill(L.call, { capability: P.specification.capability.id, params: handed.join(L.separator), carry: whole.circuit });
    const call = whole.none ? fill(L.none, { call: read, none: whole.none }) : read;
    return { id, P, m, L, after: fill(L.members[rid], { head: m.head, call }) };
  });
  for (const file of [...new Set(targets.map((/** @type {any} */ t) => t.m.file))]) {
    const lines = files[file].replace(/\r\n/g, '\n').split('\n');
    const here = targets.filter((/** @type {any} */ t) => t.m.file === file).sort((/** @type {any} */ a, /** @type {any} */ b) => b.m.line - a.m.line);
    for (const t of here) {
      changes.push({ program: t.id, file, member: t.m.member, line: t.m.line, before: lines.slice(t.m.line - 1, t.m.end).join('\n'), after: t.after });
      lines.splice(t.m.line - 1, t.m.end - t.m.line + 1, ...t.after.split('\n'));
    }
    // A constant the replaced members alone read goes with them: the capability holds it now.
    const L = here[0].L;
    if (L.drops) for (let i = lines.length - 1; i >= 0; i -= 1) {
      const name = new RegExp(L.drops).exec(lines[i])?.groups?.name;
      if (!name) continue;
      const used = lines.some((x, j) => j !== i && new RegExp(`(?<![\\w$.])${name.split('$').join('\\$')}(?![\\w$])`).test(x));
      if (!used) { dropped.push({ file, line: i + 1, text: lines[i] }); lines.splice(i, 1); }
    }
    // The import goes below the file's opening comment, where the profile says how a comment line reads.
    const top = L.comment ? Math.max(0, lines.findIndex((x) => !new RegExp(L.comment).test(x))) : 0;
    lines.splice(top, 0, fill(L.import, { runner: relativeOf(file, runner) }));
    out[file] = lines.join('\n');
  }
  changes.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  // A pin names the outcomes its code raised as errors, by the error's name, so the runner raises them again with the message the circuit
  // carries; an error the code raised as admission's refusal is raised by the runner already.
  const pinOf = (/** @type {string} */ id) => {
    const P = programs[id], raises = Object.fromEntries(Object.entries(P.parity.raises ?? {}).filter(([, to]) => to !== 'admission').map(([k, to]) => [to, k.split(':')[0]]));
    if (!Object.keys(raises).length) return pins[id];
    if (!P.specification.scenarios[0].then.carries.some((/** @type {any} */ c) => c.name === 'message')) throw new Error(`${id}: its code raises, and its circuit carries no message to raise it with`);
    return { ...pins[id], raises };
  };
  const L = targets[0].L;
  /** @type {Record<string, string>} */
  const added = {
    [pinsAt]: `${JSON.stringify(Object.fromEntries(R.programs.map((/** @type {string} */ id) => [programs[id].specification.capability.id, pinOf(id)])), null, 2)}\n`,
    [runner]: fill(L.runner, { pins: relativeOf(runner, pinsAt) }),
  };
  return { files: { ...out, ...added }, changes, dropped, added };
}
