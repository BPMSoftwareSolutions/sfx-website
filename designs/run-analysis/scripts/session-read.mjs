#!/usr/bin/env node
// @ts-check
/**
 * Captures the authoring agent's recorded session for the Follow the authoring agent scene: the session record circuit maintenance kept at
 * the commit that reported it (21408921), read from git as committed, so a later edit of that design can't change what this one cites. It
 * keeps identities only: each station's rounds with their run id, digest, state, disposition, model, provider, seconds, tokens and what the
 * harness found, and what each station held, by name (the capability, its steps and outcomes). The model's own text stays in the estate,
 * by run id. Writes data/captured/assess-dividend-safety.json; --check says whether that file is what a capture gives now.
 *
 *   node designs/run-analysis/scripts/session-read.mjs [--check]
 */
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DESIGN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(DESIGN, '../..');
const COMMIT = '21408921';
const FILE = 'designs/circuit-maintenance/data/agent/sessions/assess-dividend-safety.json';
const OUT = path.join(DESIGN, 'data/captured/assess-dividend-safety.json');

const text = execFileSync('git', ['show', `${COMMIT}:${FILE}`], { cwd: ROOT, encoding: 'utf8' });
const s = JSON.parse(text);
const held = (/** @type {any} */ st) => {
  const h = st.held ?? {};
  if (st.station === 'choose') return { capability: h.capability ?? null };
  if (st.station === 'look') return { phrases: (h.phrases ?? []).length };
  const cap = h.capability ?? {};
  return {
    capability: cap.id ?? null,
    providers: (h.providers ?? []).map((/** @type {any} */ p) => ({ id: p.id, use: p.use })),
    scenarios: (h.scenarios ?? []).map((/** @type {any} */ sc) => ({ id: sc.id, fields: (sc.given?.fields ?? []).map((/** @type {any} */ f) => f.name), steps: (sc.event?.steps ?? []).map((/** @type {any} */ x) => ({ name: x.name, kind: x.kind, ...(x.provider ? { provider: x.provider } : {}) })), outcomes: (sc.then?.outcomes ?? []).map((/** @type {any} */ o) => o.id ?? o.word ?? o.name).filter(Boolean) })),
  };
};
const doc = {
  $schema: '../../contracts/captured-session.draft.schema.json',
  source: { commit: COMMIT, file: FILE, sha256: crypto.createHash('sha256').update(text).digest('hex'), by: 'designs/run-analysis/scripts/session-read.mjs' },
  id: s.id,
  recorded: s.recorded,
  estate: s.estate,
  request: s.request,
  description: { digest: s.description?.digest ?? null },
  stations: (s.stations ?? []).map((/** @type {any} */ st) => ({
    station: st.station,
    offered: (st.offered ?? []).length,
    rounds: (st.rounds ?? []).map((/** @type {any} */ r) => ({ run: r.run, digest: r.digest, state: r.state, disposition: r.disposition, model: r.model, provider: r.provider, seconds: r.seconds, tokens: r.tokens, findings: r.findings ?? [] })),
    held: held(st),
    stop: st.stop ?? null,
  })),
};
const out = `${JSON.stringify(doc, null, 1)}\n`;
if (process.argv.includes('--check')) {
  const same = fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8') === out;
  console.log(same ? `✓ ${path.relative(ROOT, OUT)} is what ${COMMIT} records` : `✗ ${path.relative(ROOT, OUT)} differs from what ${COMMIT} records`);
  process.exit(same ? 0 : 1);
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, out);
const runs = doc.stations.flatMap((x) => x.rounds);
console.log(`${path.relative(ROOT, OUT)}: ${runs.length} runs across ${doc.stations.map((x) => `${x.station} (${x.rounds.length})`).join(', ')}`);
