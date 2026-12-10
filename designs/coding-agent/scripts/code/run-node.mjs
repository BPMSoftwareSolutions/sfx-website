// @ts-check
/**
 * Runs a Node module's function on cases, for scripts/code-run.mjs, which imports it and runs Node files in its own process. Each outside call
 * the function makes is handed in as its second argument, by the name the code gives it (the convention a Node file is attached under:
 * entry(args, deps)), and answers with the capability's simulated answer; a member read from a repository is called with its parameters in
 * order instead (params), each read from the case's args by name, read the way the code's own client reads it: the part it returns
 * (`gives`, a pointer), and an error where the answer's status is not one it accepts.
 *
 *   import { runCases } from './code/run-node.mjs';
 *   await runCases({ file, entry: 'triageTicket', cases: [{ id, args, deps: { classify: { answer, gives, raises } } }] })
 *     -> { runtime: 'Node 20.19.0', results: { [id]: { returned } | { raised, message } } }
 */
import { pathToFileURL } from 'node:url';

const at = (/** @type {any} */ doc, /** @type {string} */ p) => (!p ? doc : p.split('/').slice(1).reduce((o, k) => o?.[k], doc));
const dotted = (/** @type {any} */ doc, /** @type {string} */ p) => p.split('.').reduce((o, k) => o?.[k], doc);

/** @param {{ file: string, entry: string, params?: string[], cases: any[] }} req */
export async function runCases(req) {
  const mod = await import(pathToFileURL(req.file).href);
  /** @type {Record<string, any>} */
  const results = {};
  for (const c of req.cases) {
    const deps = Object.fromEntries(Object.entries(c.deps).map(([name, /** @type {any} */ d]) => [name, async () => {
      if (d.raises && !d.raises.unless.includes(dotted(d.answer, d.raises.path))) throw new Error(`answered ${JSON.stringify(dotted(d.answer, d.raises.path))}`);
      return at(d.answer, d.gives ?? '');
    }]));
    try {
      const v = await mod[req.entry](...(req.params ? req.params.map((p) => c.args[p]) : [c.args, deps]));
      results[c.id] = { returned: JSON.parse(JSON.stringify(v ?? null)) };
    } catch (e) {
      results[c.id] = { raised: /** @type {Error} */ (e).constructor.name, message: /** @type {Error} */ (e).message };
    }
  }
  return { runtime: `Node ${process.version.slice(1)}`, results };
}
