// The Node host of the proof (scripts/prove/prove.mjs runs it).
//
//   node host.mjs kernel <plan.json> <program.json> <profile.json> <kernel module>
//   node host.mjs projection <plan.json>
//   node host.mjs admit <plan.json> <program.json> <profile.json> <kernel module>
//
// One JSON line in per run, { input, database }, and one line out. kernel: the circuit's SEJ runs on the Node kernel (SDA's
// TransformationProgram, admitted at load) and each provider call on its Node implementation, against that run's own database:
// { steps, outcome, result } or { error: { step, code } }. projection: the circuit projected into JavaScript runs as written, with the same
// implementations: { outcome, result } or { error }. Nothing here names a circuit: the plan does.
import fs from 'node:fs';
import readline from 'node:readline';

const [mode, planPath, programPath, profilePath, kernelModule] = process.argv.slice(2);
const plan = JSON.parse(fs.readFileSync(planPath, 'utf8'));
const load = async (module, name) => (await import(module))[name];
const ports = await Promise.all(plan.ports.map(async (p) => ({ ...p, Type: await load(p.module, p.class) })));
const open = (database) => Object.fromEntries(ports.map((p) => [p.port, new p.Type(database)]));
const close = (opened) => Object.values(opened).forEach((p) => p.close());
const error = (step, failure) => ({ step, code: failure?.message || String(failure) });

let program = null;
if (mode === 'kernel' || mode === 'admit') {
  const TransformationProgram = await load(kernelModule, 'TransformationProgram');
  const make = () => new TransformationProgram(JSON.parse(fs.readFileSync(programPath, 'utf8')), JSON.parse(fs.readFileSync(profilePath, 'utf8')));
  // admit: the program is only loaded, and the kernel's admission answers: { admitted: true } or { refused: code }.
  if (mode === 'admit') {
    let answer;
    try { make(); answer = { admitted: true }; } catch (failure) { answer = { refused: failure?.code || failure?.message || String(failure) }; }
    process.stdout.write(`${JSON.stringify(answer)}\n`);
    process.exit(0);
  }
  program = make();
}
const Circuit = mode === 'projection' ? await load(plan.circuit.module, plan.circuit.class) : null;

function kernel(run) {
  const scope = { ...run.input }, steps = [], result = {};
  let opened = {}, at = null;
  try {
    opened = open(run.database);
    let last = null;
    for (const step of plan.steps) {
      at = step.name;
      if (step.when !== null && program.execute(step.when, scope) !== true) { scope[step.name] = null; steps.push({ name: step.name, skipped: true }); continue; }
      const value = program.execute(step.expression, scope), record = { name: step.name };
      let answer = value;
      if (step.port !== null) { record.request = value; answer = opened[step.port][step.method](...step.args.map((a) => value[a])); }
      record.answer = answer;
      steps.push(record);
      scope[step.name] = answer;
      last = answer;
    }
    at = null;
    result.outcome = plan.outcomes.find((o) => o.entry === null || program.execute(o.entry, scope) === true)?.id ?? null;
    result.result = last;
  } catch (failure) {
    result.error = error(at, failure);
  } finally {
    close(opened);
  }
  result.steps = steps;
  return result;
}

function projection(run) {
  const result = {};
  let opened = {};
  try {
    opened = open(run.database);
    const ended = new Circuit(...plan.ports.map((p) => opened[p.port]))[plan.circuit.run](run.input);
    result.outcome = ended.id;
    result.result = ended.result;
  } catch (failure) {
    result.error = error(null, failure);
  } finally {
    close(opened);
  }
  return result;
}

for await (const line of readline.createInterface({ input: process.stdin })) {
  if (!line.trim()) continue;
  const run = JSON.parse(line);
  process.stdout.write(`${JSON.stringify(program ? kernel(run) : projection(run))}\n`);
}
