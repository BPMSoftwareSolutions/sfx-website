// Flight frontier-compose-orchestration-f1b-20261116: one landing check per invocation, by name. The foundation's Frontier
// invocation: node land.mjs '<the step input as one canonical JSON argument>', from the repository root. Prints one JSON
// document whose `ok` the step's acceptance reads; the checks are the CI's own (.github/workflows/ci-cd.yml), run here.
//   {"check":"head","commit":"<sha>","flightDir":"flight-work/<flight>/","others":["<path or dir/>"]}
//                                        the pinned change is an ancestor of HEAD; every commit after it is this flight's
//                                        own working files; uncommitted changes are too, or another flight's at `others`
//   {"check":"generate"}                 node scripts/contracts/generate.mjs --check
//   {"check":"typecheck"}                tsc -p . (the project's typecheck)
//   {"check":"compat","base":"<sha>"}    node scripts/contracts/compat.mjs --base <sha> --require-base
//   {"check":"tests"}                    node --test test/*/*.test.js, the CI's heap
//   {"check":"push","contains":"<sha>","ref":"<sha>"}
//                                        git push origin <ref>:main (the commit the head check held); origin/main is then
//                                        that commit and contains the pinned change
//   {"check":"ci","commit":"<sha>"}      the CI/CD run of the commit, watched to its end, concluded success
//   {"check":"deploy","commit":"<sha>"}  production /healthz names the commit's build
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const input = JSON.parse(process.argv[2]);
const run = (cmd, args, opts = {}) => {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, ...opts });
  return { status: r.status, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
};
const tail = (s, n = 1200) => String(s).slice(-n);
const say = (doc) => { console.log(JSON.stringify({ check: input.check, ...doc })); };

switch (input.check) {
  case 'head': {
    // Every commit after the pinned change is this flight's own working files. Uncommitted changes are this flight's,
    // or, uncommitted only, at the paths the plan names as another flight's work in this checkout (`others`), which no
    // check reads; the push sends this held commit, so nothing uncommitted is published.
    const head = run('git', ['rev-parse', 'HEAD']).stdout.trim();
    const ancestor = run('git', ['merge-base', '--is-ancestor', input.commit, 'HEAD']).status === 0;
    const after = run('git', ['diff', '--name-only', input.commit, 'HEAD']).stdout.split('\n').filter(Boolean);
    const dirty = run('git', ['status', '--porcelain', '--untracked-files=all']).stdout.split('\n').filter(Boolean).map((l) => l.slice(3).replace(/^"|"$/g, ''));
    const own = (f) => f.replace(/\\/g, '/').startsWith(input.flightDir);
    const other = (f) => (input.others ?? []).some((p) => f.replace(/\\/g, '/') === p || (p.endsWith('/') && f.replace(/\\/g, '/').startsWith(p)));
    const foreign = [...after.filter((f) => !own(f)), ...dirty.filter((f) => !own(f) && !other(f))];
    say({ ok: ancestor && foreign.length === 0, head, ancestor, afterPinned: after.length, foreign: foreign.slice(0, 20), others: dirty.filter((f) => !own(f) && other(f)) });
    break;
  }
  case 'generate': {
    const r = run(process.execPath, ['scripts/contracts/generate.mjs', '--check']);
    say({ ok: r.status === 0, exitCode: r.status, output: tail(r.stdout + r.stderr, 600) });
    break;
  }
  case 'typecheck': {
    const r = run(process.execPath, ['node_modules/typescript/bin/tsc', '-p', '.']);
    say({ ok: r.status === 0, exitCode: r.status, output: tail(r.stdout + r.stderr, 1200) });
    break;
  }
  case 'compat': {
    const r = run(process.execPath, ['scripts/contracts/compat.mjs', '--base', input.base, '--require-base']);
    say({ ok: r.status === 0, exitCode: r.status, base: input.base, output: tail(r.stdout + r.stderr, 1200) });
    break;
  }
  case 'tests': {
    // The CI's `npm test` glob, expanded here: Windows shells do not expand it.
    const files = fs.readdirSync('test', { withFileTypes: true }).filter((d) => d.isDirectory())
      .flatMap((d) => fs.readdirSync(path.join('test', d.name)).filter((f) => f.endsWith('.test.js')).map((f) => path.join('test', d.name, f)).sort());
    const r = run(process.execPath, ['--test', ...files], { env: { ...process.env, NODE_OPTIONS: '--max-old-space-size=4096' } });
    const count = (k) => Number(new RegExp(`^# ${k} (\\d+)`, 'm').exec(r.stdout)?.[1] ?? NaN);
    const pass = count('pass'); const fail = count('fail');
    // Each failing test's TAP block (its name, error and location), so a failure says what failed; revision 1 kept
    // only the output's tail, which did not reach the failing test.
    const lines = r.stdout.split(/\r?\n/);
    const failures = lines.flatMap((l, i) => {
      if (!/^\s*not ok \d+ /.test(l)) return [];
      const end = lines.findIndex((x, j) => j > i && /^\s*\.\.\.\s*$/.test(x));
      return [lines.slice(i, end === -1 ? i + 40 : end + 1).join('\n').slice(0, 4000)];
    });
    const failed = r.status !== 0 || fail !== 0;
    say({ ok: !failed, exitCode: r.status, files: files.length, tests: count('tests'), pass, fail,
      ...(failed ? { failures: failures.slice(0, 10), stderr: tail(r.stderr, 1200), output: tail(r.stdout, 1200) } : {}) });
    break;
  }
  case 'push': {
    // Exactly the commit the head check held (`ref`), not whatever main is by now: another session works in this checkout.
    const r = run('git', ['push', 'origin', `${input.ref}:refs/heads/main`]);
    run('git', ['fetch', 'origin', 'main']);
    const remote = run('git', ['rev-parse', 'origin/main']).stdout.trim();
    const contains = run('git', ['merge-base', '--is-ancestor', input.contains, remote]).status === 0;
    say({ ok: r.status === 0 && remote === input.ref && contains, exitCode: r.status, remote, contains, output: tail(r.stderr, 400) });
    break;
  }
  case 'ci': {
    // GitHub registers a push's run after the push returns (1-3 s on this repository's pushes of 2026-11-13 to 15; the
    // check would otherwise look about 2 s after it): the run is looked up every 5 s until it is registered, for 2 minutes.
    let id;
    for (const until = Date.now() + 120_000; ; await new Promise((r) => setTimeout(r, 5000))) {
      const list = JSON.parse(run('gh', ['run', 'list', '--branch', 'main', '--commit', input.commit, '--json', 'databaseId,workflowName', '--limit', '5']).stdout || '[]');
      id = list.find((x) => x.workflowName === 'CI/CD')?.databaseId;
      if (id || Date.now() >= until) break;
    }
    if (!id) { say({ ok: false, run: null, output: 'no CI/CD run for the commit within 2 minutes of the push' }); break; }
    run('gh', ['run', 'watch', String(id), '--exit-status', '--interval', '20']);
    const v = JSON.parse(run('gh', ['run', 'view', String(id), '--json', 'status,conclusion,jobs']).stdout || '{}');
    say({ ok: v.conclusion === 'success', run: id, conclusion: v.conclusion ?? null, jobs: (v.jobs ?? []).map((j) => `${j.name}=${j.conclusion}`) });
    break;
  }
  case 'deploy': {
    const res = await fetch('https://www.sidefx.io/healthz', { signal: AbortSignal.timeout(20000) });
    const body = await res.json();
    say({ ok: res.status === 200 && body.build === input.commit.slice(0, 12), status: res.status, build: body.build ?? null });
    break;
  }
  default:
    say({ ok: false, output: `unknown check: ${input.check}` });
}
