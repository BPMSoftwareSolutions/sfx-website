# Contract binding review — 2026-12-16

Static, read-only review of the nine designs listed by the brief and the shared circuit-maintenance shell. Repeated identical glyph literals are grouped by file and exact quote. The locations cell lists each line for that grouped quote.

One existing design check failed on live snapshot comparison. API Catalogue Maintenance reports differences in data/catalogue.json and data/platform.json. The snapshots were not refreshed. The other recorded design checks and integration coverage check passed. No browser walk, screenshot crawl, or repository-wide test suite was run, as instructed.

Five untracked glyph-related files were present at report time and were left untouched: designs/circuit-maintenance/contracts/glyph-forms.draft.schema.json, contracts/glyphs.draft.schema.json, data/glyph-forms.json, js/glyph-guard.js, and scripts/glyph-check.mjs. The review reads these files as current worktree content. The recorded design checks ran once, and these files are not proven wired into every design check.

## Summary

Counts below are source-occurrence counts where the scan has a concrete inventory. The glyph counts are the direct sprite glyph strings found in configured drawing positions. Fit counts are the shared fit helper findings. Typed-word and geometry totals are only the confirmed cases listed in each design table. Section 7 count is missing root $schema pointers. Section 9 counts are scene-level sej arrays.

| Design | §1 identity | §2 glyph | §3 words | §4 geometry | §5 style/fit | §6 controls | §7 schemas | §8 evidence IDs | §9 scene SEJ | Three that matter most |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| sidefx-foundry | 2 | 1 | 8 | 9 | 0 fit, plus color/token rows | 0 confirmed statically | 0 | 2 | 0 | review-page factual prose; evidence labels expose raw ids; code geometry and digest slices. |
| circuit-maintenance | 161 | 0 | 0 | 0 | 0 fit, plus color/token rows | 0 confirmed statically | 0 | 0 | 91 | 161 data identity occurrences; 355 glyph names; scene SEJ embedded throughout. |
| api-catalogue-maintenance | 45 | 357 | 0 | 0 | 31 fit, plus color/token rows | 0 confirmed statically | 10 | 0 | 102 | 357 glyph names; six frozen panel caps; 10 SEJ files lack $schema. |
| capability-foundation | 5 | 57 | 0 | 0 | 13 fit, plus color/token rows | 0 confirmed statically | 0 | 0 | 0 | 13 fixed-box findings; 57 glyph names; 5 identity occurrences. |
| frontend-kernel | 7 | 452 | 0 | 0 | 49 fit, plus color/token rows | 0 confirmed statically | 4 | 0 | 0 | 49 fit findings; 450 glyph names; 7 identity occurrences. |
| language-foundry | 2 | 91 | 0 | 0 | 5 fit, plus color/token rows | 0 confirmed statically | 0 | 0 | 0 | 91 glyph names; 5 fit findings; two hardcoded command/kernel values. |
| run-analysis | 83 | 382 | 0 | 0 | 34 fit, plus color/token rows | 0 confirmed statically | 0 | 0 | 1 | 382 glyph names; 34 fit findings; 83 identity occurrences plus one scene SEJ. |
| troubleshooting | 0 | 0 | 0 | 0 | 5 fit, plus color/token rows | 0 confirmed statically | 0 | 0 | 0 | five fit findings and 38 glyph occurrences from the initial narrow scan. |
| coding-agent | 7 | 86 | 0 | 1 | 12 fit, plus color/token rows | 0 confirmed statically | 0 | 0 | 36 | scene SEJ arrays; 12 fit findings; 86 glyph names. |

## Findings

### sidefx-foundry

| # | File:line | What is hardcoded (quote it) | Section | Where it belongs | Reaches the screen? |
|---:|---|---|---:|---|---|
| 1 | js/review.js:35 | <code>approve()</code> | 1 | subject.json names.approve | yes |
| 2 | js/view.js:508 | <code>'Java'</code> | 1 | data/cm/kernels.json kernel word; remove fallback | yes |
| 3 | js/view.js:508 | <code>?? 'Java'</code> | 1 | data/cm/kernels.json kernel word; no fallback | yes |
| 4 | scripts/take.mjs:48 | <code>'github'</code> | 1 | subject/provider data and its contract | behavior |
| 5 | js/review.js:21 | <code>'hexagons'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 6 | js/review.js:21 | <code>icon('hexagons')</code> | 2 | surface.json glyphs.&lt;role&gt; | yes |
| 7 | js/review.js:21-47 | <code>SideFX Foundry</code>, headings and table headers in the review template | 3 | surface.json screen words and table labels | yes |
| 8 | js/review.js:29-35 | <code>Every file is accounted for.</code>; <code>The SEJ is written by rule, never by hand.</code>; <code>The model does very little, and says so.</code>; <code>Modules are written by the writer.</code>; <code>Parity decides.</code>; <code>A difference is mended in the rules.</code>; <code>Replaced by digest.</code> | 3 | computed evidence for claims, surface.json for labels | yes |
| 9 | js/review.js:47 | <code>Simulated: {cases} cases, no model called, no run admitted. Taken from {org} on {taken} and {repo} at {commit}.</code> | 3 | computed bundle/run evidence, with placeholders | yes |
| 10 | js/view.js:257 | <code>c.x + 38</code>, <code>c.y + 23</code>, <code>c.w - 50</code>, font size <code>14</code> | 4 | look.json board chip text geometry | style |
| 11 | js/view.js:265 | <code>c.x + 14</code>, <code>c.y - 12</code>, <code>c.w - 28</code>, font size <code>12</code> | 4 | look.json board label geometry | style |
| 12 | js/view.js:266 | <code>16</code>, <code>24</code>, <code>10</code> | 4 | look.json tie spacing and radius | style |
| 13 | js/view.js:376,664 | <code>.slice(7, 19)</code> | 4 | look.json digest display range | behavior |
| 14 | js/view.js:687 | <code>.slice(0, 90)</code> | 4 | look.json truncation limit | behavior |
| 15 | designs/circuit-maintenance/styles/circuit.css:105 | <code>.part { cursor: pointer; outline: none; transition: opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s) | style |
| 16 | designs/circuit-maintenance/styles/circuit.css:106 | <code>.part .box { fill: var(--part); stroke: var(--tone); stroke-width: 1.3; transition: stroke 0.25s, fill 0.25s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s,0.2s) | style |
| 17 | designs/circuit-maintenance/styles/circuit.css:1157 | <code>@media (max-width: 900px) { .lk-reveal { grid-template-columns: 1fr; } .lk-arrow { padding-top: 0; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 18 | designs/circuit-maintenance/styles/circuit.css:1164 | <code>@media (max-width: 900px) { .lk-file { grid-template-columns: 1fr; } .lk-outline { position: static; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 19 | designs/circuit-maintenance/styles/circuit.css:1173 | <code>.split-handle { position: absolute; z-index: 30; background: transparent; touch-action: none; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 20 | designs/circuit-maintenance/styles/circuit.css:1202 | <code>.ghost.is-agent path { fill: var(--violet, #a78bfa); stroke: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 21 | designs/circuit-maintenance/styles/circuit.css:1203 | <code>.ghost.is-agent::after { content: "agent"; position: absolute; left: 20px; top: 18px; font: 600 10px/1 system-ui; padding: 2px 5px; border-radius: 6px; background: var(--violet, #a78bfa); color: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 22 | designs/circuit-maintenance/styles/circuit.css:1213 | <code>.rp-go rect { fill: color-mix(in srgb, var(--violet, #a78bfa) 22%, transparent); stroke: var(--violet, #a78bfa); cursor: pointer; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 23 | designs/circuit-maintenance/styles/circuit.css:1215 | <code>.rp-card-h { display: flex; align-items: center; gap: 8px; } .rp-card-h .ic { width: 20px; height: 20px; color: var(--violet, #a78bfa); } .rp-card-h small { color: var(--ink3); margin-left: auto; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 24 | designs/circuit-maintenance/styles/circuit.css:1222 | <code>.pl-key { position: fixed; z-index: 10000; padding: 3px 8px; border: 1px solid var(--line); border-bottom-width: 3px; border-radius: 6px; background: var(--panel); color: var(--ink); font: 600 12px "JetBrains Mono", Consolas, monospace; box-shadow: 0 4px 14px rgba(0, 0, 0, .35); pointer-events: none; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 25 | designs/circuit-maintenance/styles/circuit.css:137 | <code>.part .mark .gl { color: #fff; stroke-width: 3; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 26 | designs/circuit-maintenance/styles/circuit.css:144 | <code>.badge text { fill: #fff !important; font-weight: 800; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 27 | designs/circuit-maintenance/styles/circuit.css:174 | <code>.chip-box { fill: var(--panel); stroke: color-mix(in srgb, var(--tone) 55%, var(--line2)); stroke-width: 2; transition: filter 0.2s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 28 | designs/circuit-maintenance/styles/circuit.css:217 | <code>.pop { position: absolute; left: 0; bottom: calc(100% + 8px); z-index: 30; width: max(100%, 320px); padding: 11px 13px; border-radius: 11px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); display: none; gap: 4px; font-size: 12.5px; color: var(--ink2); text-align: left; font-weight: 400; pointer-events: none; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 29 | designs/circuit-maintenance/styles/circuit.css:229 | <code>.act.primary { background: var(--accent); border-color: var(--accent); color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 30 | designs/circuit-maintenance/styles/circuit.css:230 | <code>.act.primary .ic { color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 31 | designs/circuit-maintenance/styles/circuit.css:231 | <code>.act.primary:hover:not(:disabled) { background: color-mix(in srgb, var(--accent) 88%, #fff); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 32 | designs/circuit-maintenance/styles/circuit.css:232 | <code>.act.danger, .act.primary.danger { background: var(--red); border-color: var(--red); color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 33 | designs/circuit-maintenance/styles/circuit.css:253 | <code>.ca-code, .ca-json, .ca-paint, .ca-edit-paint { --text: var(--ink); --muted: #8a8f98; --muted-2: #6c7078; --line-2: rgba(255,255,255,0.14); --accent-2: #8b93f0; --accent-3: #9aa0ff; --accent-light: #b9bfff; --accent-dark: #2a2f6b; --gold: #e2b53e; --green: #4ec9a0; --orchid: #d08bf0; --danger: #ff8f8f; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 34 | designs/circuit-maintenance/styles/circuit.css:254 | <code>[data-theme="light"] :is(.ca-code, .ca-json, .ca-paint, .ca-edit-paint) { --muted: #566176; --muted-2: #6f7889; --line-2: rgba(15,23,42,.2); --accent-2: #4b53c4; --accent-3: #5a62d6; --accent-light: #3a42b0; --accent-dark: #e6e7fa; --gold: #8a6100; --green: #0f7a58; --orchid: #8a3fa8; --danger: #b4312a; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 35 | designs/circuit-maintenance/styles/circuit.css:342 | <code>.strip.is-playing li { opacity: 0.25; transition: opacity 0.2s; } .strip.is-playing li.is-shown { opacity: 1; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 36 | designs/circuit-maintenance/styles/circuit.css:345 | <code>.toast { position: fixed; top: 112px; left: 50%; transform: translateX(-50%); z-index: 60; display: flex; gap: 9px; align-items: center; padding: 11px 16px; border-radius: 12px; background: var(--panel2); border: 1px solid color-mix(in srgb, var(--green) 50%, var(--line)); box-shadow: var(--shadow); animation: toast 4.5s ease forwards; }</code> | 5 | designs/tokens.json shared z-index token (60) | style |
| 37 | designs/circuit-maintenance/styles/circuit.css:350 | <code>.pop-float { position: fixed; z-index: 70; max-width: 380px; padding: 11px 13px; border-radius: 12px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); font-size: 12.5px; pointer-events: none; display: grid; gap: 6px; }</code> | 5 | designs/tokens.json shared z-index token (70) | style |
| 38 | designs/circuit-maintenance/styles/circuit.css:364 | <code>.player { position: fixed; left: 0; right: 0; bottom: 0; z-index: 80; height: var(--player-h, 128px); overflow: auto; display: grid; grid-template-rows: auto 1fr auto; background: color-mix(in srgb, var(--bg2) 94%, transparent); border-top: 1px solid var(--line2); backdrop-filter: blur(8px); }</code> | 5 | designs/tokens.json shared z-index token (80) | style |
| 39 | designs/circuit-maintenance/styles/circuit.css:384 | <code>.pl-b.big { height: 38px; min-width: 46px; background: var(--gold); border-color: var(--gold); color: #1d1500; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 40 | designs/circuit-maintenance/styles/circuit.css:387 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3,.7,.2,1); filter: drop-shadow(0 2px 3px rgba(0,0,0,.5)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 41 | designs/circuit-maintenance/styles/circuit.css:387 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3,.7,.2,1); filter: drop-shadow(0 2px 3px rgba(0,0,0,.5)); }</code> | 5 | designs/tokens.json shared z-index token (90) | style |
| 42 | designs/circuit-maintenance/styles/circuit.css:389 | <code>.ghost path { fill: #fff; stroke: #111; stroke-width: 1.4; stroke-linejoin: round; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 43 | designs/circuit-maintenance/styles/circuit.css:390 | <code>.ripple { position: fixed; z-index: 89; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; border: 2px solid var(--gold); pointer-events: none; animation: ripple 0.55s ease-out forwards; }</code> | 5 | designs/tokens.json shared z-index token (89) | style |
| 44 | designs/circuit-maintenance/styles/circuit.css:396 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 45 | designs/circuit-maintenance/styles/circuit.css:396 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json shared z-index token (85) | style |
| 46 | designs/circuit-maintenance/styles/circuit.css:444 | <code>@media (max-width: 900px) {</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 47 | designs/circuit-maintenance/styles/circuit.css:467 | <code>.chip.is-off { opacity: 0.42; transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 48 | designs/circuit-maintenance/styles/circuit.css:515 | <code>@media (max-width: 900px) { .levels { grid-template-columns: 1fr; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 49 | designs/circuit-maintenance/styles/circuit.css:531 | <code>.mc-pip { cursor: pointer; --tone: var(--ink3); transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 50 | designs/circuit-maintenance/styles/circuit.css:533 | <code>.pip-box { fill: color-mix(in srgb, var(--tone) 9%, var(--part)); stroke: color-mix(in srgb, var(--tone) 55%, var(--line2)); stroke-width: 1.5; transition: stroke-width 0.2s, filter 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 51 | designs/circuit-maintenance/styles/circuit.css:541 | <code>.mc-dot { fill: color-mix(in srgb, var(--ink3) 50%, transparent); cursor: pointer; transition: opacity 0.2s, fill 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 52 | designs/circuit-maintenance/styles/circuit.css:58 | <code>.count { font-style: normal; font-size: 11px; font-weight: 700; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: var(--blue); color: #fff; white-space: nowrap; flex: none; display: inline-grid; place-items: center; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 53 | designs/circuit-maintenance/styles/circuit.css:59 | <code>.count.warn { background: var(--amber); color: #1b1200; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 54 | designs/circuit-maintenance/styles/circuit.css:607 | <code>.xp-go { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 38px; white-space: nowrap; flex: none; padding: 0 16px; border-radius: 10px; border: 0; background: var(--accent); color: #fff; font-weight: 600; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 55 | designs/circuit-maintenance/styles/circuit.css:650 | <code>.xp-run.is-playing .xp-end { opacity: 0.3; transition: opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s) | style |
| 56 | designs/circuit-maintenance/styles/circuit.css:834 | <code>.src-graph .tr-selection path { stroke: var(--blue); } .src-graph .tr-failure path, .src-graph .tr-cancellation path { stroke: var(--red); } .src-graph .tr-broadcast path, .src-graph .tr-join path { stroke: var(--violet, #a78bfa); } .src-graph .tr-recurrence path { stroke: var(--amber); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 57 | designs/circuit-maintenance/styles/circuit.css:852 | <code>.cs-needs .need.k-catalogue .ic { color: var(--blue); } .cs-needs .need.k-kernel .ic { color: var(--violet, #a78bfa); } .cs-needs .need.k-host .ic, .cs-needs .need.k-estate .ic { color: var(--amber); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 58 | designs/circuit-maintenance/styles/circuit.css:867 | <code>.sej-n.g-control &gt; .sej-at .ic { color: var(--red); } .sej-n.g-text &gt; .sej-at .ic, .sej-n.g-encode &gt; .sej-at .ic { color: var(--violet, #a78bfa); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 59 | designs/circuit-maintenance/styles/circuit.css:92 | <code>.w { fill: none; stroke: var(--line2); stroke-width: 1.5; transition: stroke 0.25s, opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s) | style |
| 60 | designs/circuit-maintenance/styles/circuit.css:98 | <code>.art-plate { fill: #f5f7fb; stroke: color-mix(in srgb, var(--line2) 80%, transparent); stroke-width: 1; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 61 | designs/circuit-maintenance/styles/circuit.css:99 | <code>.art-plate.p-dark { fill: #1c2534; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 62 | designs/sidefx-foundry/styles/foundry.css:14 | <code>.fy-g .chip .pop { left: 0; right: auto; bottom: auto; top: calc(100% + 6px); width: 340px; z-index: 30; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 63 | designs/sidefx-foundry/styles/foundry.css:186 | <code>@media (max-width: 1100px) { .fy-app .viewbar .seg-b[data-t^="view:"] &gt; span { display: none; } }</code> | 5 | designs/tokens.json shared breakpoint token (1100px) | style |
| 64 | designs/sidefx-foundry/styles/foundry.css:57 | <code>body.fy-expanded .fy-over { position: fixed; z-index: 6; margin: 0; display: flex; flex-direction: column; gap: 10px; overflow: auto; border-radius: 0; background: var(--bg); box-shadow: 0 0 0 1px var(--line2); padding: 10px; }</code> | 5 | designs/tokens.json shared z-index token (6) | style |
| 65 | designs/sidefx-foundry/styles/foundry.css:87 | <code>.fy-pane &gt; header { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 8px; padding: 10px 12px 6px; position: sticky; top: 0; z-index: 2; background: var(--bg); }</code> | 5 | designs/tokens.json shared z-index token (2) | style |
| 66 | js/view.js:481 | <code>mod?.name ?? c.names?.approve ?? I.id</code> | 8 | a data-derived display word; never a raw internal id | yes |
| 67 | js/view.js:494 | <code>head(D.surface.glyphs.test, I.kase, ...)</code> | 8 | case title or data-derived label | yes |

### circuit-maintenance

| # | File:line | What is hardcoded (quote it) | Section | Where it belongs | Reaches the screen? |
|---:|---|---|---:|---|---|
| 1 | designs/circuit-maintenance/styles/circuit.css:105 | <code>.part { cursor: pointer; outline: none; transition: opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s) | style |
| 2 | designs/circuit-maintenance/styles/circuit.css:106 | <code>.part .box { fill: var(--part); stroke: var(--tone); stroke-width: 1.3; transition: stroke 0.25s, fill 0.25s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s,0.2s) | style |
| 3 | designs/circuit-maintenance/styles/circuit.css:1157 | <code>@media (max-width: 900px) { .lk-reveal { grid-template-columns: 1fr; } .lk-arrow { padding-top: 0; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 4 | designs/circuit-maintenance/styles/circuit.css:1164 | <code>@media (max-width: 900px) { .lk-file { grid-template-columns: 1fr; } .lk-outline { position: static; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 5 | designs/circuit-maintenance/styles/circuit.css:1173 | <code>.split-handle { position: absolute; z-index: 30; background: transparent; touch-action: none; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 6 | designs/circuit-maintenance/styles/circuit.css:1202 | <code>.ghost.is-agent path { fill: var(--violet, #a78bfa); stroke: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 7 | designs/circuit-maintenance/styles/circuit.css:1203 | <code>.ghost.is-agent::after { content: "agent"; position: absolute; left: 20px; top: 18px; font: 600 10px/1 system-ui; padding: 2px 5px; border-radius: 6px; background: var(--violet, #a78bfa); color: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 8 | designs/circuit-maintenance/styles/circuit.css:1213 | <code>.rp-go rect { fill: color-mix(in srgb, var(--violet, #a78bfa) 22%, transparent); stroke: var(--violet, #a78bfa); cursor: pointer; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 9 | designs/circuit-maintenance/styles/circuit.css:1215 | <code>.rp-card-h { display: flex; align-items: center; gap: 8px; } .rp-card-h .ic { width: 20px; height: 20px; color: var(--violet, #a78bfa); } .rp-card-h small { color: var(--ink3); margin-left: auto; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 10 | designs/circuit-maintenance/styles/circuit.css:1222 | <code>.pl-key { position: fixed; z-index: 10000; padding: 3px 8px; border: 1px solid var(--line); border-bottom-width: 3px; border-radius: 6px; background: var(--panel); color: var(--ink); font: 600 12px "JetBrains Mono", Consolas, monospace; box-shadow: 0 4px 14px rgba(0, 0, 0, .35); pointer-events: none; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 11 | designs/circuit-maintenance/styles/circuit.css:137 | <code>.part .mark .gl { color: #fff; stroke-width: 3; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 12 | designs/circuit-maintenance/styles/circuit.css:144 | <code>.badge text { fill: #fff !important; font-weight: 800; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 13 | designs/circuit-maintenance/styles/circuit.css:174 | <code>.chip-box { fill: var(--panel); stroke: color-mix(in srgb, var(--tone) 55%, var(--line2)); stroke-width: 2; transition: filter 0.2s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 14 | designs/circuit-maintenance/styles/circuit.css:217 | <code>.pop { position: absolute; left: 0; bottom: calc(100% + 8px); z-index: 30; width: max(100%, 320px); padding: 11px 13px; border-radius: 11px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); display: none; gap: 4px; font-size: 12.5px; color: var(--ink2); text-align: left; font-weight: 400; pointer-events: none; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 15 | designs/circuit-maintenance/styles/circuit.css:229 | <code>.act.primary { background: var(--accent); border-color: var(--accent); color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 16 | designs/circuit-maintenance/styles/circuit.css:230 | <code>.act.primary .ic { color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 17 | designs/circuit-maintenance/styles/circuit.css:231 | <code>.act.primary:hover:not(:disabled) { background: color-mix(in srgb, var(--accent) 88%, #fff); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 18 | designs/circuit-maintenance/styles/circuit.css:232 | <code>.act.danger, .act.primary.danger { background: var(--red); border-color: var(--red); color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 19 | designs/circuit-maintenance/styles/circuit.css:253 | <code>.ca-code, .ca-json, .ca-paint, .ca-edit-paint { --text: var(--ink); --muted: #8a8f98; --muted-2: #6c7078; --line-2: rgba(255,255,255,0.14); --accent-2: #8b93f0; --accent-3: #9aa0ff; --accent-light: #b9bfff; --accent-dark: #2a2f6b; --gold: #e2b53e; --green: #4ec9a0; --orchid: #d08bf0; --danger: #ff8f8f; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 20 | designs/circuit-maintenance/styles/circuit.css:254 | <code>[data-theme="light"] :is(.ca-code, .ca-json, .ca-paint, .ca-edit-paint) { --muted: #566176; --muted-2: #6f7889; --line-2: rgba(15,23,42,.2); --accent-2: #4b53c4; --accent-3: #5a62d6; --accent-light: #3a42b0; --accent-dark: #e6e7fa; --gold: #8a6100; --green: #0f7a58; --orchid: #8a3fa8; --danger: #b4312a; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 21 | designs/circuit-maintenance/styles/circuit.css:342 | <code>.strip.is-playing li { opacity: 0.25; transition: opacity 0.2s; } .strip.is-playing li.is-shown { opacity: 1; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 22 | designs/circuit-maintenance/styles/circuit.css:345 | <code>.toast { position: fixed; top: 112px; left: 50%; transform: translateX(-50%); z-index: 60; display: flex; gap: 9px; align-items: center; padding: 11px 16px; border-radius: 12px; background: var(--panel2); border: 1px solid color-mix(in srgb, var(--green) 50%, var(--line)); box-shadow: var(--shadow); animation: toast 4.5s ease forwards; }</code> | 5 | designs/tokens.json shared z-index token (60) | style |
| 23 | designs/circuit-maintenance/styles/circuit.css:350 | <code>.pop-float { position: fixed; z-index: 70; max-width: 380px; padding: 11px 13px; border-radius: 12px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); font-size: 12.5px; pointer-events: none; display: grid; gap: 6px; }</code> | 5 | designs/tokens.json shared z-index token (70) | style |
| 24 | designs/circuit-maintenance/styles/circuit.css:364 | <code>.player { position: fixed; left: 0; right: 0; bottom: 0; z-index: 80; height: var(--player-h, 128px); overflow: auto; display: grid; grid-template-rows: auto 1fr auto; background: color-mix(in srgb, var(--bg2) 94%, transparent); border-top: 1px solid var(--line2); backdrop-filter: blur(8px); }</code> | 5 | designs/tokens.json shared z-index token (80) | style |
| 25 | designs/circuit-maintenance/styles/circuit.css:384 | <code>.pl-b.big { height: 38px; min-width: 46px; background: var(--gold); border-color: var(--gold); color: #1d1500; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 26 | designs/circuit-maintenance/styles/circuit.css:387 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3,.7,.2,1); filter: drop-shadow(0 2px 3px rgba(0,0,0,.5)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 27 | designs/circuit-maintenance/styles/circuit.css:387 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3,.7,.2,1); filter: drop-shadow(0 2px 3px rgba(0,0,0,.5)); }</code> | 5 | designs/tokens.json shared z-index token (90) | style |
| 28 | designs/circuit-maintenance/styles/circuit.css:389 | <code>.ghost path { fill: #fff; stroke: #111; stroke-width: 1.4; stroke-linejoin: round; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 29 | designs/circuit-maintenance/styles/circuit.css:390 | <code>.ripple { position: fixed; z-index: 89; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; border: 2px solid var(--gold); pointer-events: none; animation: ripple 0.55s ease-out forwards; }</code> | 5 | designs/tokens.json shared z-index token (89) | style |
| 30 | designs/circuit-maintenance/styles/circuit.css:396 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 31 | designs/circuit-maintenance/styles/circuit.css:396 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json shared z-index token (85) | style |
| 32 | designs/circuit-maintenance/styles/circuit.css:444 | <code>@media (max-width: 900px) {</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 33 | designs/circuit-maintenance/styles/circuit.css:467 | <code>.chip.is-off { opacity: 0.42; transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 34 | designs/circuit-maintenance/styles/circuit.css:515 | <code>@media (max-width: 900px) { .levels { grid-template-columns: 1fr; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 35 | designs/circuit-maintenance/styles/circuit.css:531 | <code>.mc-pip { cursor: pointer; --tone: var(--ink3); transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 36 | designs/circuit-maintenance/styles/circuit.css:533 | <code>.pip-box { fill: color-mix(in srgb, var(--tone) 9%, var(--part)); stroke: color-mix(in srgb, var(--tone) 55%, var(--line2)); stroke-width: 1.5; transition: stroke-width 0.2s, filter 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 37 | designs/circuit-maintenance/styles/circuit.css:541 | <code>.mc-dot { fill: color-mix(in srgb, var(--ink3) 50%, transparent); cursor: pointer; transition: opacity 0.2s, fill 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 38 | designs/circuit-maintenance/styles/circuit.css:58 | <code>.count { font-style: normal; font-size: 11px; font-weight: 700; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: var(--blue); color: #fff; white-space: nowrap; flex: none; display: inline-grid; place-items: center; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 39 | designs/circuit-maintenance/styles/circuit.css:59 | <code>.count.warn { background: var(--amber); color: #1b1200; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 40 | designs/circuit-maintenance/styles/circuit.css:607 | <code>.xp-go { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 38px; white-space: nowrap; flex: none; padding: 0 16px; border-radius: 10px; border: 0; background: var(--accent); color: #fff; font-weight: 600; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 41 | designs/circuit-maintenance/styles/circuit.css:650 | <code>.xp-run.is-playing .xp-end { opacity: 0.3; transition: opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s) | style |
| 42 | designs/circuit-maintenance/styles/circuit.css:834 | <code>.src-graph .tr-selection path { stroke: var(--blue); } .src-graph .tr-failure path, .src-graph .tr-cancellation path { stroke: var(--red); } .src-graph .tr-broadcast path, .src-graph .tr-join path { stroke: var(--violet, #a78bfa); } .src-graph .tr-recurrence path { stroke: var(--amber); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 43 | designs/circuit-maintenance/styles/circuit.css:852 | <code>.cs-needs .need.k-catalogue .ic { color: var(--blue); } .cs-needs .need.k-kernel .ic { color: var(--violet, #a78bfa); } .cs-needs .need.k-host .ic, .cs-needs .need.k-estate .ic { color: var(--amber); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 44 | designs/circuit-maintenance/styles/circuit.css:867 | <code>.sej-n.g-control &gt; .sej-at .ic { color: var(--red); } .sej-n.g-text &gt; .sej-at .ic, .sej-n.g-encode &gt; .sej-at .ic { color: var(--violet, #a78bfa); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 45 | designs/circuit-maintenance/styles/circuit.css:92 | <code>.w { fill: none; stroke: var(--line2); stroke-width: 1.5; transition: stroke 0.25s, opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s) | style |
| 46 | designs/circuit-maintenance/styles/circuit.css:98 | <code>.art-plate { fill: #f5f7fb; stroke: color-mix(in srgb, var(--line2) 80%, transparent); stroke-width: 1; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 47 | designs/circuit-maintenance/styles/circuit.css:99 | <code>.art-plate.p-dark { fill: #1c2534; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 48 | data/scenes/agent.json:237, 420, 493, 683, 1056, 1076, 1294, 1712, 1771, 1806, 1865, 1939, 2201, 2321, 2446 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 49 | data/scenes/compose.json:115, 333, 396, 511, 551, 608, 652, 706, 761, 1404, 1562, 1642, 1773, 1943, 2016, 2089, 2209 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 50 | data/scenes/kernels.json:99, 333, 375, 427, 474, 530, 632, 925, 1154, 1239, 1439 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 51 | data/scenes/provider-cloud.json:201, 447, 540, 598 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 52 | data/scenes/provider-library.json:164, 385, 465, 523 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 53 | data/scenes/provider-model.json:227 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 54 | data/scenes/provider-scraper.json:190, 422, 517, 577 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 55 | data/scenes/provider-service.json:162, 398, 491, 549 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 56 | data/scenes/repair.json:165, 224, 287, 312, 345, 376 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 57 | data/scenes/sej.json:91, 221, 325, 420, 478, 536, 701, 844, 991, 1173, 1337, 1384, 1464, 1523, 1623 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 58 | data/scenes/source.json:71, 116, 169, 226, 264, 385, 439, 534, 594, 682 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |

### api-catalogue-maintenance

| # | File:line | What is hardcoded (quote it) | Section | Where it belongs | Reaches the screen? |
|---:|---|---|---:|---|---|
| 1 | js/app.js:173 | <code>'catalog'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 2 | js/app.js:185, js/app.js:199 | <code>'database'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 3 | js/app.js:199 | <code>'brand'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 4 | js/app.js:199 | <code>'chev-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 5 | js/app.js:199 | <code>'sparkle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 6 | js/app.js:199 | <code>'plus'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 7 | js/app.js:199 | <code>'proposal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 8 | js/app.js:199 | <code>'publish'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 9 | js/app.js:199 | <code>'eye'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 10 | js/app.js:207, js/app.js:212 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 11 | js/areas.js:107, js/areas.js:195, js/areas.js:239, js/areas.js:467 | <code>'file'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 12 | js/areas.js:111, js/areas.js:208, js/areas.js:216, js/areas.js:459, js/areas.js:472 | <code>'cube'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 13 | js/areas.js:116 | <code>'folder'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 14 | js/areas.js:127, js/areas.js:215, js/areas.js:230, js/areas.js:246, js/areas.js:290, js/areas.js:438 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 15 | js/areas.js:127, js/areas.js:215, js/areas.js:243 | <code>'history'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 16 | js/areas.js:129, js/areas.js:214, js/areas.js:230, js/areas.js:476 | <code>'release'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 17 | js/areas.js:136, js/areas.js:138, js/areas.js:217, js/areas.js:227, js/areas.js:247, js/areas.js:480 | <code>'revision'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 18 | js/areas.js:173, js/areas.js:229, js/areas.js:336, js/areas.js:357, js/areas.js:363, js/areas.js:444, js/areas.js:455 | <code>'info'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 19 | js/areas.js:180, js/areas.js:438 | <code>'refused'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 20 | js/areas.js:181, js/areas.js:219 | <code>'verified'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 21 | js/areas.js:196 | <code>'blocks'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 22 | js/areas.js:197, js/areas.js:218 | <code>'digest'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 23 | js/areas.js:198 | <code>'page'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 24 | js/areas.js:209 | <code>'sliders'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 25 | js/areas.js:228 | <code>'clock'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 26 | js/areas.js:242 | <code>'contract'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 27 | js/areas.js:250, js/areas.js:371 | <code>'proposal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 28 | js/areas.js:296, js/areas.js:328 | <code>'equal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 29 | js/areas.js:300 | <code>'difference'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 30 | js/areas.js:317 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 31 | js/areas.js:331 | <code>'statement'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 32 | js/areas.js:333 | <code>'alert'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 33 | js/areas.js:333 | <code>'relations'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 34 | js/areas.js:334 | <code>'link'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 35 | js/areas.js:336, js/areas.js:371 | <code>'rehearsal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 36 | js/areas.js:353 | <code>'redo'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 37 | js/areas.js:366, js/areas.js:438 | <code>'stale'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 38 | js/areas.js:440 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 39 | js/areas.js:444 | <code>'assembly'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 40 | js/canvas.js:102 | <code>'pin'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 41 | js/canvas.js:115 | <code>'route'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 42 | js/canvas.js:121 | <code>'user'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 43 | js/canvas.js:122 | <code>'fixture'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 44 | js/canvas.js:148 | <code>'braces'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 45 | js/consumer.js:248 | <code>'external'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 46 | js/consumer.js:248 | <code>'arrow-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 47 | js/consumer.js:339 | <code>'sparkle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 48 | js/consumer.js:349 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 49 | js/consumer.js:356, js/consumer.js:362 | <code>'info'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 50 | js/consumer.js:361 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 51 | js/consumer.js:361 | <code>'loop'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 52 | js/consumer.js:365 | <code>'compose'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 53 | js/declare-draw.js:104 | <code>'braces'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 54 | js/declare-draw.js:132, js/declare-draw.js:244 | <code>'connect'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 55 | js/declare-draw.js:145 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 56 | js/declare-draw.js:146 | <code>'compose'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 57 | js/declare-draw.js:146, js/declare-draw.js:156, js/declare-draw.js:175, js/declare-draw.js:238 | <code>'info'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 58 | js/declare-draw.js:204, js/declare-draw.js:209 | <code>'outline'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 59 | js/declare-draw.js:84, js/declare-draw.js:105, js/declare-draw.js:127, js/declare-draw.js:156 | <code>'alert'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 60 | js/declare-draw.js:84, js/declare-draw.js:106, js/declare-draw.js:127, js/declare-draw.js:156 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 61 | js/estimate-draw.js:149, js/estimate-draw.js:220, js/estimate-draw.js:245, js/estimate-draw.js:255, js/estimate-draw.js:275 | <code>'info'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 62 | js/estimate-draw.js:169 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 63 | js/estimate-draw.js:198 | <code>'proposal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 64 | js/estimate-draw.js:198, js/estimate-draw.js:280 | <code>'cloud'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 65 | js/estimate-draw.js:199 | <code>'stages'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 66 | js/estimate-draw.js:199 | <code>'measure'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 67 | js/estimate-draw.js:199 | <code>'target'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 68 | js/estimate-draw.js:204, js/estimate-draw.js:206 | <code>'minus'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 69 | js/estimate-draw.js:204, js/estimate-draw.js:270 | <code>'clock'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 70 | js/estimate-draw.js:206 | <code>'lock'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 71 | js/estimate-draw.js:220, js/estimate-draw.js:275, js/estimate-draw.js:294 | <code>'sliders'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 72 | js/estimate-draw.js:244, js/estimate-draw.js:255 | <code>'download'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 73 | js/estimate-draw.js:247, js/estimate-draw.js:255, js/estimate-draw.js:272, js/estimate-draw.js:279, js/estimate-draw.js:281, js/estimate-draw.js:292, js/estimate-draw.js:330 | <code>'receipt'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 74 | js/estimate-draw.js:273 | <code>'cube'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 75 | js/gcp-draw.js:224 | <code>'file'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 76 | js/gcp-draw.js:257, js/gcp-draw.js:449 | <code>'refused'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 77 | js/gcp-draw.js:258 | <code>'verified'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 78 | js/gcp-draw.js:265 | <code>'pause'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 79 | js/gcp-draw.js:270, js/gcp-draw.js:367, js/gcp-draw.js:407, js/gcp-draw.js:434 | <code>'measure'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 80 | js/gcp-draw.js:270, js/gcp-draw.js:434, js/gcp-draw.js:449, js/gcp-draw.js:453, js/gcp-draw.js:518 | <code>'info'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 81 | js/gcp-draw.js:280, js/gcp-draw.js:283, js/gcp-draw.js:406 | <code>'stages'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 82 | js/gcp-draw.js:280, js/gcp-draw.js:283, js/gcp-draw.js:447, js/gcp-draw.js:449 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 83 | js/gcp-draw.js:293, js/gcp-draw.js:388 | <code>'history'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 84 | js/gcp-draw.js:316, js/gcp-draw.js:405 | <code>'gauge'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 85 | js/gcp-draw.js:320 | <code>'timeline'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 86 | js/gcp-draw.js:324 | <code>'catalog'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 87 | js/gcp-draw.js:343 | <code>'sliders'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 88 | js/gcp-draw.js:345, js/gcp-draw.js:355, js/gcp-draw.js:402, js/gcp-draw.js:535 | <code>'cube'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 89 | js/gcp-draw.js:346, js/gcp-draw.js:360, js/gcp-draw.js:403, js/gcp-draw.js:448 | <code>'calc'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 90 | js/gcp-draw.js:358 | <code>'blocks'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 91 | js/gcp-draw.js:358 | <code>'braces'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 92 | js/gcp-draw.js:365, js/gcp-draw.js:376, js/gcp-draw.js:434 | <code>'target'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 93 | js/gcp-draw.js:369, js/gcp-draw.js:393, js/gcp-draw.js:401 | <code>'cluster'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 94 | js/gcp-draw.js:378 | <code>'external'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 95 | js/gcp-draw.js:379, js/gcp-draw.js:389 | <code>'contract'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 96 | js/gcp-draw.js:392 | <code>'plug'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 97 | js/gcp-draw.js:400 | <code>'cloud'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 98 | js/gcp-draw.js:404 | <code>'finding'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 99 | js/gcp-draw.js:409, js/gcp-draw.js:452 | <code>'proposal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 100 | js/gcp-draw.js:434 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 101 | js/gcp-draw.js:446 | <code>'equal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 102 | js/gcp-draw.js:449 | <code>'stale'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 103 | js/gcp-draw.js:449, js/gcp-draw.js:452 | <code>'rehearsal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 104 | js/lens.js:133 | <code>'braces'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 105 | js/lens.js:142, js/lens.js:159, js/lens.js:366 | <code>'lock'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 106 | js/lens.js:146 | <code>'shield'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 107 | js/lens.js:150 | <code>'plug'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 108 | js/lens.js:154, js/lens.js:292, js/lens.js:346 | <code>'alert'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 109 | js/lens.js:154, js/lens.js:346 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 110 | js/lens.js:167, js/lens.js:357 | <code>'catalog'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 111 | js/lens.js:171 | <code>'sparkle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 112 | js/lens.js:210 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 113 | js/lens.js:243 | <code>'archive'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 114 | js/lens.js:243 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 115 | js/lens.js:281 | <code>'cube'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 116 | js/lens.js:329 | <code>'arrow-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 117 | js/lens.js:346 | <code>'proposal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 118 | js/lens.js:346 | <code>'publish'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 119 | js/lens.js:365 | <code>'chat'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 120 | js/lens.js:64, js/lens.js:123, js/lens.js:362 | <code>'route'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 121 | js/lens.js:92, js/lens.js:210, js/lens.js:346 | <code>'info'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 122 | js/player.js:71 | <code>'walkthrough'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 123 | js/player.js:72 | <code>'restart'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 124 | js/player.js:72 | <code>'step-back'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 125 | js/player.js:73 | <code>'pause'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 126 | js/player.js:73 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 127 | js/player.js:74 | <code>'step-fwd'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 128 | js/player.js:75 | <code>'stopwatch'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 129 | js/player.js:76 | <code>'chat'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 130 | js/player.js:77 | <code>'pointer'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 131 | js/player.js:78 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 132 | js/review.js:31 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 133 | js/review.js:31 | <code>'pointer'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 134 | js/review.js:45 | <code>'brand'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 135 | js/review.js:45 | <code>'database'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 136 | js/review.js:45 | <code>'catalog'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 137 | js/review.js:45 | <code>'eye'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 138 | js/sej-view.js:113 | <code>'connect'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 139 | js/sej-view.js:113, js/sej-view.js:121 | <code>'braces'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 140 | js/sej-view.js:114, js/sej-view.js:116, js/sej-view.js:121 | <code>'arrow-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 141 | js/sej-view.js:116 | <code>'alert'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 142 | js/sej-view.js:119 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 143 | js/sej-view.js:119 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 144 | js/sej-view.js:119 | <code>'minus'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 145 | js/sql-draw.js:106, js/sql-draw.js:288 | <code>'collapse'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 146 | js/sql-draw.js:128, js/sql-draw.js:296 | <code>'stop'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 147 | js/sql-draw.js:129 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 148 | js/sql-draw.js:153 | <code>'folder'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 149 | js/sql-draw.js:153, js/sql-draw.js:161, js/sql-draw.js:242 | <code>'chev-down'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 150 | js/sql-draw.js:153, js/sql-draw.js:161, js/sql-draw.js:242 | <code>'chev-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 151 | js/sql-draw.js:153, js/sql-draw.js:231 | <code>'plus'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 152 | js/sql-draw.js:157 | <code>'stale'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 153 | js/sql-draw.js:157, js/sql-draw.js:227 | <code>'cube'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 154 | js/sql-draw.js:163, js/sql-draw.js:187, js/sql-draw.js:228, js/sql-draw.js:242, js/sql-draw.js:288 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 155 | js/sql-draw.js:164 | <code>'layers'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 156 | js/sql-draw.js:164 | <code>'search'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 157 | js/sql-draw.js:187 | <code>'panel-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 158 | js/sql-draw.js:213 | <code>'digest'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 159 | js/sql-draw.js:220, js/sql-draw.js:305 | <code>'ledger'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 160 | js/sql-draw.js:242 | <code>'arrow-up'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 161 | js/sql-draw.js:242 | <code>'redo'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 162 | js/sql-draw.js:242 | <code>'reconcile'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 163 | js/sql-draw.js:256 | <code>'database'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 164 | js/sql-draw.js:277, js/sql-draw.js:322, js/sql-draw.js:326 | <code>'rows'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 165 | js/sql-draw.js:288 | <code>'expand'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 166 | js/sql-draw.js:296 | <code>'refused'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 167 | js/sql-draw.js:296 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 168 | js/sql-draw.js:296, js/sql-draw.js:317 | <code>'info'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 169 | js/sql-draw.js:296, js/sql-draw.js:326 | <code>'clock'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 170 | js/sql-draw.js:305 | <code>'undo'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 171 | js/sql-draw.js:322 | <code>'zoom-in'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 172 | js/sql-draw.js:325 | <code>'user'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 173 | js/sql-draw.js:325, js/sql-draw.js:343 | <code>'route'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 174 | js/sql-draw.js:340 | <code>'keyboard'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 175 | js/sql-draw.js:347 | <code>'alert'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 176 | js/sql-draw.js:89, js/sql-draw.js:227 | <code>'statement'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 177 | js/sql-draw.js:89, js/sql-draw.js:227, js/sql-draw.js:257, js/sql-draw.js:347 | <code>'hourglass'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 178 | js/sql-draw.js:89, js/sql-draw.js:92, js/sql-draw.js:157 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 179 | js/sql.js:368 | <code>'cube'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 180 | js/sql.js:371 | <code>'folder'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 181 | js/sql.js:373 | <code>'statement'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 182 | js/sql.js:50 | <code>'database'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 183 | js/vault.js:111, js/vault.js:136, js/vault.js:166 | <code>'alert'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 184 | js/vault.js:136, js/vault.js:138, js/vault.js:155, js/vault.js:159, js/vault.js:196, js/vault.js:223 | <code>'lock'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 185 | js/vault.js:136, js/vault.js:155, js/vault.js:159 | <code>'archive'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 186 | js/vault.js:137, js/vault.js:138, js/vault.js:182 | <code>'shield'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 187 | js/vault.js:138 | <code>'key'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 188 | js/vault.js:156, js/vault.js:177, js/vault.js:189, js/vault.js:208 | <code>'eye-off'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 189 | js/vault.js:157 | <code>'digest'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 190 | js/vault.js:158 | <code>'history'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 191 | js/vault.js:160, js/vault.js:161, js/vault.js:177 | <code>'connect'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 192 | js/vault.js:160, js/vault.js:173, js/vault.js:212 | <code>'cube'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 193 | js/vault.js:160, js/vault.js:212 | <code>'plug'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 194 | js/vault.js:166 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 195 | js/vault.js:166, js/vault.js:224, js/vault.js:230 | <code>'wand'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 196 | js/vault.js:184, js/vault.js:192 | <code>'info'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 197 | js/vault.js:189 | <code>'chat'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 198 | js/vault.js:192 | <code>'measure'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 199 | js/vault.js:197 | <code>'contract'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 200 | js/vault.js:224, js/vault.js:228 | <code>'user'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 201 | js/vault.js:228 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 202 | js/vault.js:230 | <code>'eye'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 203 | designs/api-catalogue-maintenance/styles/catalogue.css:133 | <code>.eg-src: gives a box a fixed max-height (var(--ac-source-h, 520px)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 204 | designs/api-catalogue-maintenance/styles/catalogue.css:140 | <code>.eg-diff: gives a box a fixed max-height (var(--ac-diff-h, 300px)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 205 | designs/api-catalogue-maintenance/styles/catalogue.css:210 | <code>.sx-menu: gives a box a fixed max-height (min(70vh, 640px)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 206 | designs/api-catalogue-maintenance/styles/catalogue.css:210 | <code>.sx-menubar { flex: 0 0 var(--sx-menubar); display: flex; align-items: stretch; padding: 0 6px; background: var(--bg2); border-bottom: 1px solid var(--line); position: relative; z-index: 20; }</code> | 5 | designs/tokens.json shared z-index token (20) | style |
| 207 | designs/api-catalogue-maintenance/styles/catalogue.css:214 | <code>.sx-mi: gives a box a fixed height (30px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 208 | designs/api-catalogue-maintenance/styles/catalogue.css:216 | <code>.sx-menu { position: absolute; z-index: 80; top: calc(100% + 2px); left: 0; min-width: 280px; max-height: min(70vh, 640px); overflow: auto; padding: 5px; display: grid; border-radius: 10px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); }</code> | 5 | designs/tokens.json shared z-index token (80) | style |
| 209 | designs/api-catalogue-maintenance/styles/catalogue.css:233 | <code>.sx-tb: gives a box a fixed height (32px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 210 | designs/api-catalogue-maintenance/styles/catalogue.css:237 | <code>.sx-db-b: gives a box a fixed height (24px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 211 | designs/api-catalogue-maintenance/styles/catalogue.css:256 | <code>.sx-filter: gives a box a fixed height (32px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 212 | designs/api-catalogue-maintenance/styles/catalogue.css:262 | <code>.sx-node: gives a box a fixed height (26px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 213 | designs/api-catalogue-maintenance/styles/catalogue.css:262 | <code>.sx-obj: gives a box a fixed height (26px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 214 | designs/api-catalogue-maintenance/styles/catalogue.css:267 | <code>.sx-tw: gives a box a fixed height (14px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 215 | designs/api-catalogue-maintenance/styles/catalogue.css:275 | <code>.sx-add: gives a box a fixed height (24px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 216 | designs/api-catalogue-maintenance/styles/catalogue.css:295 | <code>.sx-tb-t: gives a box a fixed height (32px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 217 | designs/api-catalogue-maintenance/styles/catalogue.css:299 | <code>.sx-x: gives a box a fixed height (26px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 218 | designs/api-catalogue-maintenance/styles/catalogue.css:306 | <code>.sx-g: gives a box a fixed height (28px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 219 | designs/api-catalogue-maintenance/styles/catalogue.css:333 | <code>.sx-hl .s { color: #e5866b; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 220 | designs/api-catalogue-maintenance/styles/catalogue.css:340 | <code>[data-theme="light"] .sx-hl .s { color: #b4441f; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 221 | designs/api-catalogue-maintenance/styles/catalogue.css:341 | <code>.sx-ta { background: transparent; color: transparent; caret-color: var(--ink); resize: none; outline: none; z-index: 1; }</code> | 5 | designs/tokens.json shared z-index token (1) | style |
| 222 | designs/api-catalogue-maintenance/styles/catalogue.css:346 | <code>.sx-fo: gives a box a fixed height (26px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 223 | designs/api-catalogue-maintenance/styles/catalogue.css:347 | <code>.sx-find { position: absolute; top: 8px; right: 22px; z-index: 5; display: flex; align-items: flex-start; gap: 2px; padding: 5px; border-radius: 10px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); }</code> | 5 | designs/tokens.json shared z-index token (5) | style |
| 224 | designs/api-catalogue-maintenance/styles/catalogue.css:352 | <code>.sx-fall: gives a box a fixed height (26px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 225 | designs/api-catalogue-maintenance/styles/catalogue.css:354 | <code>.sx-suggest: gives a box a fixed max-height (calc(var(--sx-sugr) * 26px + 8px)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 226 | designs/api-catalogue-maintenance/styles/catalogue.css:355 | <code>.sx-si: gives a box a fixed height (26px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 227 | designs/api-catalogue-maintenance/styles/catalogue.css:360 | <code>.sx-suggest { position: absolute; z-index: 6; left: calc(var(--gut) + var(--c) * 1ch - var(--sl, 0px)); top: calc(10px + var(--l) * var(--lh) - var(--st, 0px)); width: var(--sx-sugw); max-height: calc(var(--sx-sugr) * 26px + 8px); overflow: auto; padding: 4px; display: grid; font: var(--fs) "JetBrains Mono", "Cascadia Code", Consolas, monospace; border-radius: 9px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); }</code> | 5 | designs/tokens.json shared z-index token (6) | style |
| 228 | designs/api-catalogue-maintenance/styles/catalogue.css:365 | <code>.sx-pt: gives a box a fixed height (30px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 229 | designs/api-catalogue-maintenance/styles/catalogue.css:408 | <code>.sx-grid thead th { position: sticky; top: 0; z-index: 2; background: var(--panel2); color: var(--ink2); font-weight: 600; cursor: s-resize; }</code> | 5 | designs/tokens.json shared z-index token (2) | style |
| 230 | designs/api-catalogue-maintenance/styles/catalogue.css:409 | <code>.sx-grid .sx-rh { position: sticky; left: 0; z-index: 1; background: var(--panel2); color: var(--ink3); text-align: right; font-weight: 400; cursor: e-resize; }</code> | 5 | designs/tokens.json shared z-index token (1) | style |
| 231 | designs/api-catalogue-maintenance/styles/catalogue.css:410 | <code>.sx-grid .sx-corner { position: sticky; left: 0; z-index: 3; cursor: pointer; }</code> | 5 | designs/tokens.json shared z-index token (3) | style |
| 232 | designs/api-catalogue-maintenance/styles/catalogue.css:418 | <code>.sx-cr { position: absolute; top: 0; right: -1px; bottom: 0; width: 7px; cursor: col-resize; z-index: 3; }</code> | 5 | designs/tokens.json shared z-index token (3) | style |
| 233 | designs/api-catalogue-maintenance/styles/catalogue.css:426 | <code>.sx-ss: gives a box a fixed height (16px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 234 | designs/api-catalogue-maintenance/styles/catalogue.css:440 | <code>.sx-dlg.wide: gives a box a fixed max-height (86%), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 235 | designs/api-catalogue-maintenance/styles/catalogue.css:444 | <code>.sx-dlg-back { position: absolute; inset: 0; z-index: 90; display: grid; place-items: center; background: color-mix(in srgb, var(--bg) 55%, transparent); backdrop-filter: blur(2px); }</code> | 5 | designs/tokens.json shared z-index token (90) | style |
| 236 | designs/api-catalogue-maintenance/styles/catalogue.css:487 | <code>.gp-wire { fill: none; stroke: var(--line2); stroke-width: 2; transition: opacity 0.2s, stroke 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 237 | designs/api-catalogue-maintenance/styles/catalogue.css:492 | <code>.gp-pod { cursor: pointer; outline: none; transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 238 | designs/api-catalogue-maintenance/styles/catalogue.css:505 | <code>.gp-after { stroke: var(--line2); stroke-dasharray: 0; opacity: 1; transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 239 | designs/api-catalogue-maintenance/styles/catalogue.css:535 | <code>.art-plate { fill: #f5f7fb; stroke: color-mix(in srgb, var(--line2) 80%, transparent); stroke-width: 1; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 240 | designs/api-catalogue-maintenance/styles/catalogue.css:537 | <code>.art-pic.a-mark { background: #f5f7fb; border-radius: 6px; padding: 2px; box-sizing: border-box; border: 1px solid color-mix(in srgb, var(--line2) 80%, transparent); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 241 | designs/api-catalogue-maintenance/styles/catalogue.css:543 | <code>.art-plate.p-dark { fill: #1c2534; stroke: color-mix(in srgb, var(--line2) 90%, transparent); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 242 | designs/api-catalogue-maintenance/styles/catalogue.css:544 | <code>.art-pic.a-mark.p-dark { background: #1c2534; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 243 | designs/api-catalogue-maintenance/styles/catalogue.css:600 | <code>.cn-k: gives a box a fixed height (20px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 244 | designs/api-catalogue-maintenance/styles/catalogue.css:616 | <code>.sej-step { display: grid; gap: 4px; border-left: 2px solid var(--line, rgba(128, 128, 128, .35)); padding-left: 10px; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 245 | designs/api-catalogue-maintenance/styles/catalogue.css:623 | <code>.ac-circuit: gives a box a fixed max-height (var(--ac-circuit-h, 560px)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 246 | designs/api-catalogue-maintenance/styles/catalogue.css:623 | <code>.sej-edit li { display: grid; gap: 3px; border: 1px solid var(--line, rgba(128, 128, 128, .35)); border-radius: 6px; padding: 6px 8px; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 247 | designs/api-catalogue-maintenance/styles/catalogue.css:626 | <code>.ac-pair svg.bp: gives a box a fixed max-height (var(--ac-circuit-h, 520px)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 248 | designs/api-catalogue-maintenance/styles/catalogue.css:642 | <code>.ac-gherkin: gives a box a fixed max-height (var(--ac-spec-h, 420px)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 249 | designs/api-catalogue-maintenance/styles/catalogue.css:648 | <code>.stage.v-catalogue &gt; .below: writes the panel's max-height as min(var(--ac-lens-catalogue, 44vh), calc(100vh - 320px)), a share no splitter can change</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 250 | designs/api-catalogue-maintenance/styles/catalogue.css:649 | <code>.stage.v-circuit &gt; .below: writes the panel's max-height as min(var(--ac-lens-circuit, 44vh), calc(100vh - 320px)), a share no splitter can change</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 251 | designs/api-catalogue-maintenance/styles/catalogue.css:650 | <code>.stage.v-consumer &gt; .below: writes the panel's max-height as min(var(--ac-lens-consumer, 44vh), calc(100vh - 320px)), a share no splitter can change</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 252 | designs/api-catalogue-maintenance/styles/catalogue.css:651 | <code>.stage.v-area &gt; .below: writes the panel's max-height as min(var(--ac-lens-engineering, 44vh), calc(100vh - 320px)), a share no splitter can change</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 253 | designs/api-catalogue-maintenance/styles/catalogue.css:652 | <code>.stage.v-area &gt; .canvas[data-canvas="area:gcp"] + .below: writes the panel's max-height as min(var(--ac-lens-gcp, 44vh), calc(100vh - 320px)), a share no splitter can change</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 254 | designs/api-catalogue-maintenance/styles/catalogue.css:653 | <code>.stage.v-area &gt; .canvas[data-canvas="area:estimate"] + .below: writes the panel's max-height as min(var(--ac-lens-estimate, 44vh), calc(100vh - 320px)), a share no splitter can change</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 255 | designs/api-catalogue-maintenance/styles/catalogue.css:676 | <code>.vt-chip { display: grid; grid-template-columns: auto 1fr; grid-template-rows: auto auto; column-gap: 8px; text-align: left; padding: 10px 12px; min-width: 220px; border-radius: 10px; border: 1px solid var(--line, #2a3550); background: var(--panel, #121a2b); color: inherit; cursor: pointer; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 256 | designs/api-catalogue-maintenance/styles/catalogue.css:679 | <code>.vt-chip.on { border-color: var(--accent, #4f8cff); box-shadow: 0 0 0 1px var(--accent, #4f8cff); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 257 | designs/api-catalogue-maintenance/styles/catalogue.css:681 | <code>.vt-dock { margin: 10px 0; padding: 12px 14px; border: 1px solid var(--line, #2a3550); border-radius: 12px; background: var(--panel, #121a2b); display: grid; gap: 10px; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 258 | designs/api-catalogue-maintenance/styles/catalogue.css:686 | <code>.vt-turn.by-person { border-color: var(--warn, #e0a030); background: color-mix(in srgb, var(--warn, #e0a030) 10%, transparent); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 259 | designs/api-catalogue-maintenance/styles/catalogue.css:687 | <code>.vt-turn.now { border-color: var(--accent, #4f8cff); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 260 | designs/api-catalogue-maintenance/styles/catalogue.css:689 | <code>.ghost.is-agent path { fill: var(--violet, #a78bfa); stroke: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 261 | designs/api-catalogue-maintenance/styles/catalogue.css:690 | <code>.ghost.is-agent::after { content: "agent"; position: absolute; left: 20px; top: 18px; font: 600 10px/1 system-ui; padding: 2px 5px; border-radius: 6px; background: var(--violet, #a78bfa); color: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 262 | designs/api-catalogue-maintenance/styles/catalogue.css:81 | <code>.eg-badge-n { fill: #111; font-size: 11px; font-weight: 800; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 263 | designs/api-catalogue-maintenance/styles/catalogue.css:84 | <code>.eg-dot { --tone: var(--blue); fill: color-mix(in srgb, var(--tone) 55%, var(--panel)); stroke: color-mix(in srgb, var(--tone) 80%, transparent); stroke-width: 0.8; cursor: pointer; outline: none; transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 264 | designs/circuit-maintenance/styles/circuit.css:105 | <code>.part { cursor: pointer; outline: none; transition: opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s) | style |
| 265 | designs/circuit-maintenance/styles/circuit.css:106 | <code>.part .box { fill: var(--part); stroke: var(--tone); stroke-width: 1.3; transition: stroke 0.25s, fill 0.25s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s,0.2s) | style |
| 266 | designs/circuit-maintenance/styles/circuit.css:1157 | <code>@media (max-width: 900px) { .lk-reveal { grid-template-columns: 1fr; } .lk-arrow { padding-top: 0; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 267 | designs/circuit-maintenance/styles/circuit.css:1164 | <code>@media (max-width: 900px) { .lk-file { grid-template-columns: 1fr; } .lk-outline { position: static; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 268 | designs/circuit-maintenance/styles/circuit.css:1173 | <code>.split-handle { position: absolute; z-index: 30; background: transparent; touch-action: none; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 269 | designs/circuit-maintenance/styles/circuit.css:1202 | <code>.ghost.is-agent path { fill: var(--violet, #a78bfa); stroke: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 270 | designs/circuit-maintenance/styles/circuit.css:1203 | <code>.ghost.is-agent::after { content: "agent"; position: absolute; left: 20px; top: 18px; font: 600 10px/1 system-ui; padding: 2px 5px; border-radius: 6px; background: var(--violet, #a78bfa); color: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 271 | designs/circuit-maintenance/styles/circuit.css:1213 | <code>.rp-go rect { fill: color-mix(in srgb, var(--violet, #a78bfa) 22%, transparent); stroke: var(--violet, #a78bfa); cursor: pointer; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 272 | designs/circuit-maintenance/styles/circuit.css:1215 | <code>.rp-card-h { display: flex; align-items: center; gap: 8px; } .rp-card-h .ic { width: 20px; height: 20px; color: var(--violet, #a78bfa); } .rp-card-h small { color: var(--ink3); margin-left: auto; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 273 | designs/circuit-maintenance/styles/circuit.css:1222 | <code>.pl-key { position: fixed; z-index: 10000; padding: 3px 8px; border: 1px solid var(--line); border-bottom-width: 3px; border-radius: 6px; background: var(--panel); color: var(--ink); font: 600 12px "JetBrains Mono", Consolas, monospace; box-shadow: 0 4px 14px rgba(0, 0, 0, .35); pointer-events: none; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 274 | designs/circuit-maintenance/styles/circuit.css:137 | <code>.part .mark .gl { color: #fff; stroke-width: 3; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 275 | designs/circuit-maintenance/styles/circuit.css:144 | <code>.badge text { fill: #fff !important; font-weight: 800; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 276 | designs/circuit-maintenance/styles/circuit.css:174 | <code>.chip-box { fill: var(--panel); stroke: color-mix(in srgb, var(--tone) 55%, var(--line2)); stroke-width: 2; transition: filter 0.2s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 277 | designs/circuit-maintenance/styles/circuit.css:217 | <code>.pop { position: absolute; left: 0; bottom: calc(100% + 8px); z-index: 30; width: max(100%, 320px); padding: 11px 13px; border-radius: 11px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); display: none; gap: 4px; font-size: 12.5px; color: var(--ink2); text-align: left; font-weight: 400; pointer-events: none; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 278 | designs/circuit-maintenance/styles/circuit.css:229 | <code>.act.primary { background: var(--accent); border-color: var(--accent); color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 279 | designs/circuit-maintenance/styles/circuit.css:230 | <code>.act.primary .ic { color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 280 | designs/circuit-maintenance/styles/circuit.css:231 | <code>.act.primary:hover:not(:disabled) { background: color-mix(in srgb, var(--accent) 88%, #fff); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 281 | designs/circuit-maintenance/styles/circuit.css:232 | <code>.act.danger, .act.primary.danger { background: var(--red); border-color: var(--red); color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 282 | designs/circuit-maintenance/styles/circuit.css:253 | <code>.ca-code, .ca-json, .ca-paint, .ca-edit-paint { --text: var(--ink); --muted: #8a8f98; --muted-2: #6c7078; --line-2: rgba(255,255,255,0.14); --accent-2: #8b93f0; --accent-3: #9aa0ff; --accent-light: #b9bfff; --accent-dark: #2a2f6b; --gold: #e2b53e; --green: #4ec9a0; --orchid: #d08bf0; --danger: #ff8f8f; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 283 | designs/circuit-maintenance/styles/circuit.css:254 | <code>[data-theme="light"] :is(.ca-code, .ca-json, .ca-paint, .ca-edit-paint) { --muted: #566176; --muted-2: #6f7889; --line-2: rgba(15,23,42,.2); --accent-2: #4b53c4; --accent-3: #5a62d6; --accent-light: #3a42b0; --accent-dark: #e6e7fa; --gold: #8a6100; --green: #0f7a58; --orchid: #8a3fa8; --danger: #b4312a; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 284 | designs/circuit-maintenance/styles/circuit.css:342 | <code>.strip.is-playing li { opacity: 0.25; transition: opacity 0.2s; } .strip.is-playing li.is-shown { opacity: 1; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 285 | designs/circuit-maintenance/styles/circuit.css:345 | <code>.toast { position: fixed; top: 112px; left: 50%; transform: translateX(-50%); z-index: 60; display: flex; gap: 9px; align-items: center; padding: 11px 16px; border-radius: 12px; background: var(--panel2); border: 1px solid color-mix(in srgb, var(--green) 50%, var(--line)); box-shadow: var(--shadow); animation: toast 4.5s ease forwards; }</code> | 5 | designs/tokens.json shared z-index token (60) | style |
| 286 | designs/circuit-maintenance/styles/circuit.css:350 | <code>.pop-float { position: fixed; z-index: 70; max-width: 380px; padding: 11px 13px; border-radius: 12px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); font-size: 12.5px; pointer-events: none; display: grid; gap: 6px; }</code> | 5 | designs/tokens.json shared z-index token (70) | style |
| 287 | designs/circuit-maintenance/styles/circuit.css:364 | <code>.player { position: fixed; left: 0; right: 0; bottom: 0; z-index: 80; height: var(--player-h, 128px); overflow: auto; display: grid; grid-template-rows: auto 1fr auto; background: color-mix(in srgb, var(--bg2) 94%, transparent); border-top: 1px solid var(--line2); backdrop-filter: blur(8px); }</code> | 5 | designs/tokens.json shared z-index token (80) | style |
| 288 | designs/circuit-maintenance/styles/circuit.css:384 | <code>.pl-b.big { height: 38px; min-width: 46px; background: var(--gold); border-color: var(--gold); color: #1d1500; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 289 | designs/circuit-maintenance/styles/circuit.css:387 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3,.7,.2,1); filter: drop-shadow(0 2px 3px rgba(0,0,0,.5)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 290 | designs/circuit-maintenance/styles/circuit.css:387 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3,.7,.2,1); filter: drop-shadow(0 2px 3px rgba(0,0,0,.5)); }</code> | 5 | designs/tokens.json shared z-index token (90) | style |
| 291 | designs/circuit-maintenance/styles/circuit.css:389 | <code>.ghost path { fill: #fff; stroke: #111; stroke-width: 1.4; stroke-linejoin: round; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 292 | designs/circuit-maintenance/styles/circuit.css:390 | <code>.ripple { position: fixed; z-index: 89; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; border: 2px solid var(--gold); pointer-events: none; animation: ripple 0.55s ease-out forwards; }</code> | 5 | designs/tokens.json shared z-index token (89) | style |
| 293 | designs/circuit-maintenance/styles/circuit.css:396 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 294 | designs/circuit-maintenance/styles/circuit.css:396 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json shared z-index token (85) | style |
| 295 | designs/circuit-maintenance/styles/circuit.css:444 | <code>@media (max-width: 900px) {</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 296 | designs/circuit-maintenance/styles/circuit.css:467 | <code>.chip.is-off { opacity: 0.42; transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 297 | designs/circuit-maintenance/styles/circuit.css:515 | <code>@media (max-width: 900px) { .levels { grid-template-columns: 1fr; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 298 | designs/circuit-maintenance/styles/circuit.css:531 | <code>.mc-pip { cursor: pointer; --tone: var(--ink3); transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 299 | designs/circuit-maintenance/styles/circuit.css:533 | <code>.pip-box { fill: color-mix(in srgb, var(--tone) 9%, var(--part)); stroke: color-mix(in srgb, var(--tone) 55%, var(--line2)); stroke-width: 1.5; transition: stroke-width 0.2s, filter 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 300 | designs/circuit-maintenance/styles/circuit.css:541 | <code>.mc-dot { fill: color-mix(in srgb, var(--ink3) 50%, transparent); cursor: pointer; transition: opacity 0.2s, fill 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 301 | designs/circuit-maintenance/styles/circuit.css:58 | <code>.count { font-style: normal; font-size: 11px; font-weight: 700; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: var(--blue); color: #fff; white-space: nowrap; flex: none; display: inline-grid; place-items: center; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 302 | designs/circuit-maintenance/styles/circuit.css:59 | <code>.count.warn { background: var(--amber); color: #1b1200; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 303 | designs/circuit-maintenance/styles/circuit.css:607 | <code>.xp-go { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 38px; white-space: nowrap; flex: none; padding: 0 16px; border-radius: 10px; border: 0; background: var(--accent); color: #fff; font-weight: 600; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 304 | designs/circuit-maintenance/styles/circuit.css:650 | <code>.xp-run.is-playing .xp-end { opacity: 0.3; transition: opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s) | style |
| 305 | designs/circuit-maintenance/styles/circuit.css:834 | <code>.src-graph .tr-selection path { stroke: var(--blue); } .src-graph .tr-failure path, .src-graph .tr-cancellation path { stroke: var(--red); } .src-graph .tr-broadcast path, .src-graph .tr-join path { stroke: var(--violet, #a78bfa); } .src-graph .tr-recurrence path { stroke: var(--amber); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 306 | designs/circuit-maintenance/styles/circuit.css:852 | <code>.cs-needs .need.k-catalogue .ic { color: var(--blue); } .cs-needs .need.k-kernel .ic { color: var(--violet, #a78bfa); } .cs-needs .need.k-host .ic, .cs-needs .need.k-estate .ic { color: var(--amber); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 307 | designs/circuit-maintenance/styles/circuit.css:867 | <code>.sej-n.g-control &gt; .sej-at .ic { color: var(--red); } .sej-n.g-text &gt; .sej-at .ic, .sej-n.g-encode &gt; .sej-at .ic { color: var(--violet, #a78bfa); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 308 | designs/circuit-maintenance/styles/circuit.css:92 | <code>.w { fill: none; stroke: var(--line2); stroke-width: 1.5; transition: stroke 0.25s, opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s) | style |
| 309 | designs/circuit-maintenance/styles/circuit.css:98 | <code>.art-plate { fill: #f5f7fb; stroke: color-mix(in srgb, var(--line2) 80%, transparent); stroke-width: 1; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 310 | designs/circuit-maintenance/styles/circuit.css:99 | <code>.art-plate.p-dark { fill: #1c2534; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 311 | data/sej/compare-kernel-evidence.json:1 | missing root $schema | 7 | A draft contract in contracts/ and the design check | behavior |
| 312 | data/sej/compose-declaration.json:1 | missing root $schema | 7 | A draft contract in contracts/ and the design check | behavior |
| 313 | data/sej/derive-circuit-group.json:1 | missing root $schema | 7 | A draft contract in contracts/ and the design check | behavior |
| 314 | data/sej/establish-fulfillment.json:1 | missing root $schema | 7 | A draft contract in contracts/ and the design check | behavior |
| 315 | data/sej/run-in-sandbox.json:1 | missing root $schema | 7 | A draft contract in contracts/ and the design check | behavior |
| 316 | data/sej/select-capability-for-objective.json:1 | missing root $schema | 7 | A draft contract in contracts/ and the design check | behavior |
| 317 | data/sej/show-behavioral-parity.json:1 | missing root $schema | 7 | A draft contract in contracts/ and the design check | behavior |
| 318 | data/sej/sql-database-writer.json:1 | missing root $schema | 7 | A draft contract in contracts/ and the design check | behavior |
| 319 | data/sej/triage-support-ticket.json:1 | missing root $schema | 7 | A draft contract in contracts/ and the design check | behavior |
| 320 | data/sej/verify-application-behavior.json:1 | missing root $schema | 7 | A draft contract in contracts/ and the design check | behavior |
| 321 | data/scenes/agent-authoring.json:92, 416, 617 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 322 | data/scenes/agent-code.json:75, 228 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 323 | data/scenes/agent-conversations.json:114, 261, 408, 555, 702, 849, 996, 1143, 1290, 1500, 1647 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 324 | data/scenes/agent-repository.json:182, 329, 476 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 325 | data/scenes/catalogue.json:190 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 326 | data/scenes/declare-application.json:195, 1082, 1137, 1196, 1292, 1344, 1447, 1489, 1573 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 327 | data/scenes/declare-compose.json:372, 932, 1022, 1066, 1116, 1153, 1191, 1228, 1276, 1357 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 328 | data/scenes/declare-groups.json:195, 439, 482, 542, 623, 659, 730 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 329 | data/scenes/declare-kernel-evidence.json:195, 492, 701, 743, 827 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 330 | data/scenes/declare-parity.json:195, 559, 636, 713, 798, 840, 874, 900, 956 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 331 | data/scenes/declare-sandbox.json:195, 1406, 1546, 1630, 1719, 1755, 1832, 1891, 1936, 2015, 2093, 2213, 2301, 2374, 2461, 2520 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 332 | data/scenes/declare-selection.json:195, 363, 404, 445, 479, 512, 605, 959, 1007, 1057, 1107, 1192, 1230, 1263, 1310, 1387, 1446, 1491, 1551 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 333 | data/scenes/pii.json:677, 772 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 334 | data/scenes/real-prices.json:92, 282 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 335 | data/scenes/retire.json:170 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 336 | data/scenes/vault-agent.json:469 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 337 | data/scenes/vault.json:263 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |

### capability-foundation

| # | File:line | What is hardcoded (quote it) | Section | Where it belongs | Reaches the screen? |
|---:|---|---|---:|---|---|
| 1 | js/mount.js:227, js/mount.js:232, js/mount.js:536, js/mount.js:555 | <code>'stages'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 2 | js/mount.js:389, js/mount.js:527, js/mount.js:678 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 3 | js/mount.js:389, js/mount.js:549 | <code>'sparkle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 4 | js/mount.js:397, js/mount.js:561, js/mount.js:562 | <code>'expand'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 5 | js/mount.js:408, js/mount.js:512 | <code>'pin'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 6 | js/mount.js:415 | <code>'key'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 7 | js/mount.js:428, js/mount.js:545 | <code>'link'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 8 | js/mount.js:495 | <code>'alert'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 9 | js/mount.js:495 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 10 | js/mount.js:503 | <code>'input-mark'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 11 | js/mount.js:504 | <code>'bolt'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 12 | js/mount.js:508, js/mount.js:548 | <code>'eye'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 13 | js/mount.js:544 | <code>'search'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 14 | js/mount.js:546 | <code>'keyboard'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 15 | js/mount.js:547 | <code>'download'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 16 | js/mount.js:556 | <code>'network'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 17 | js/mount.js:557 | <code>'flask'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 18 | js/mount.js:558 | <code>'zoom-out'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 19 | js/mount.js:559 | <code>'zoom-in'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 20 | js/mount.js:560 | <code>'fit'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 21 | js/mount.js:690 | <code>'external'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 22 | js/mount.js:713 | <code>'revision'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 23 | js/mount.js:714, js/mount.js:721 | <code>'resume'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 24 | js/mount.js:741 | <code>'receipt'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 25 | js/mount.js:742 | <code>'history'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 26 | js/mount.js:786 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 27 | js/mount.js:787 | <code>'undo'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 28 | js/player.js:80 | <code>'walkthrough'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 29 | js/player.js:81 | <code>'restart'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 30 | js/player.js:81 | <code>'step-back'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 31 | js/player.js:82 | <code>'pause'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 32 | js/player.js:82 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 33 | js/player.js:83 | <code>'step-fwd'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 34 | js/player.js:84 | <code>'stopwatch'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 35 | js/player.js:85 | <code>'chat'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 36 | js/player.js:86 | <code>'pointer'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 37 | js/player.js:87 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 38 | js/review.js:34 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 39 | js/review.js:67 | <code>'brand'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 40 | js/review.js:67 | <code>'stages'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 41 | js/review.js:67 | <code>'eye'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 42 | js/view.js:228 | <code>'info'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 43 | js/view.js:655 | <code>'stages'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 44 | js/view.js:655 | <code>'catalog'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 45 | scripts/lifecycle.mjs:120 | <code>'wand'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 46 | designs/capability-foundation/styles/lifecycle.css:114 | <code>#lc .drawing: gives a box a fixed max-height (var(--lc-canvas)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 47 | designs/capability-foundation/styles/lifecycle.css:124 | <code>#lc .drawing.expanded: gives a box a fixed max-height (max(var(--lc-canvas), 80vh)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 48 | designs/capability-foundation/styles/lifecycle.css:241 | <code>#lc .provider .bp: gives a box a fixed height (80px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 49 | designs/capability-foundation/styles/lifecycle.css:245 | <code>#lc .need: gives a box a fixed height (80px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 50 | designs/capability-foundation/styles/lifecycle.css:267 | <code>#lc .branch .bp: gives a box a fixed height (105px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 51 | designs/capability-foundation/styles/lifecycle.css:285 | <code>z-index: 1;</code> | 5 | designs/tokens.json shared z-index token (1) | style |
| 52 | designs/capability-foundation/styles/lifecycle.css:297 | <code>z-index: 70;</code> | 5 | designs/tokens.json shared z-index token (70) | style |
| 53 | designs/capability-foundation/styles/lifecycle.css:315 | <code>background: #020713ab;</code> | 5 | designs/tokens.json or the named theme variable | style |
| 54 | designs/capability-foundation/styles/lifecycle.css:339 | <code>#lc .strip :is(.ca-code, pre): gives a box a fixed max-height (132px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 55 | designs/capability-foundation/styles/lifecycle.css:36 | <code>@media (max-width: 560px) {</code> | 5 | designs/tokens.json shared breakpoint token (560px) | style |
| 56 | designs/capability-foundation/styles/lifecycle.css:416 | <code>#lc-dialog .ca-edit-ta: gives a box a fixed height (100%), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 57 | designs/capability-foundation/styles/lifecycle.css:526 | <code>#lc .drawing:is(.folded, .invocations): gives a box a fixed max-height (var(--lc-canvas)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 58 | designs/capability-foundation/styles/lifecycle.css:701 | <code>#lc .tree .branch .bp: gives a box a fixed height (74px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 59 | designs/capability-foundation/styles/lifecycle.css:705 | <code>#lc .links: gives a box a fixed height (100%), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 60 | designs/capability-foundation/styles/lifecycle.css:737 | <code>#lc .tree .branch .bp: gives a box a fixed height (54px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 61 | designs/capability-foundation/styles/lifecycle.css:774 | <code>#lc .tree .branch .bp: gives a box a fixed height (60px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 62 | designs/capability-foundation/styles/lifecycle.css:783 | <code>#lc .lc-strip: gives a box a fixed max-height (var(--lc-strip)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 63 | designs/capability-foundation/styles/lifecycle.css:796 | <code>z-index: 6;</code> | 5 | designs/tokens.json shared z-index token (6) | style |
| 64 | designs/circuit-maintenance/styles/circuit.css:105 | <code>.part { cursor: pointer; outline: none; transition: opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s) | style |
| 65 | designs/circuit-maintenance/styles/circuit.css:106 | <code>.part .box { fill: var(--part); stroke: var(--tone); stroke-width: 1.3; transition: stroke 0.25s, fill 0.25s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s,0.2s) | style |
| 66 | designs/circuit-maintenance/styles/circuit.css:1157 | <code>@media (max-width: 900px) { .lk-reveal { grid-template-columns: 1fr; } .lk-arrow { padding-top: 0; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 67 | designs/circuit-maintenance/styles/circuit.css:1164 | <code>@media (max-width: 900px) { .lk-file { grid-template-columns: 1fr; } .lk-outline { position: static; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 68 | designs/circuit-maintenance/styles/circuit.css:1173 | <code>.split-handle { position: absolute; z-index: 30; background: transparent; touch-action: none; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 69 | designs/circuit-maintenance/styles/circuit.css:1202 | <code>.ghost.is-agent path { fill: var(--violet, #a78bfa); stroke: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 70 | designs/circuit-maintenance/styles/circuit.css:1203 | <code>.ghost.is-agent::after { content: "agent"; position: absolute; left: 20px; top: 18px; font: 600 10px/1 system-ui; padding: 2px 5px; border-radius: 6px; background: var(--violet, #a78bfa); color: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 71 | designs/circuit-maintenance/styles/circuit.css:1213 | <code>.rp-go rect { fill: color-mix(in srgb, var(--violet, #a78bfa) 22%, transparent); stroke: var(--violet, #a78bfa); cursor: pointer; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 72 | designs/circuit-maintenance/styles/circuit.css:1215 | <code>.rp-card-h { display: flex; align-items: center; gap: 8px; } .rp-card-h .ic { width: 20px; height: 20px; color: var(--violet, #a78bfa); } .rp-card-h small { color: var(--ink3); margin-left: auto; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 73 | designs/circuit-maintenance/styles/circuit.css:1222 | <code>.pl-key { position: fixed; z-index: 10000; padding: 3px 8px; border: 1px solid var(--line); border-bottom-width: 3px; border-radius: 6px; background: var(--panel); color: var(--ink); font: 600 12px "JetBrains Mono", Consolas, monospace; box-shadow: 0 4px 14px rgba(0, 0, 0, .35); pointer-events: none; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 74 | designs/circuit-maintenance/styles/circuit.css:137 | <code>.part .mark .gl { color: #fff; stroke-width: 3; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 75 | designs/circuit-maintenance/styles/circuit.css:144 | <code>.badge text { fill: #fff !important; font-weight: 800; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 76 | designs/circuit-maintenance/styles/circuit.css:174 | <code>.chip-box { fill: var(--panel); stroke: color-mix(in srgb, var(--tone) 55%, var(--line2)); stroke-width: 2; transition: filter 0.2s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 77 | designs/circuit-maintenance/styles/circuit.css:217 | <code>.pop { position: absolute; left: 0; bottom: calc(100% + 8px); z-index: 30; width: max(100%, 320px); padding: 11px 13px; border-radius: 11px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); display: none; gap: 4px; font-size: 12.5px; color: var(--ink2); text-align: left; font-weight: 400; pointer-events: none; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 78 | designs/circuit-maintenance/styles/circuit.css:229 | <code>.act.primary { background: var(--accent); border-color: var(--accent); color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 79 | designs/circuit-maintenance/styles/circuit.css:230 | <code>.act.primary .ic { color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 80 | designs/circuit-maintenance/styles/circuit.css:231 | <code>.act.primary:hover:not(:disabled) { background: color-mix(in srgb, var(--accent) 88%, #fff); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 81 | designs/circuit-maintenance/styles/circuit.css:232 | <code>.act.danger, .act.primary.danger { background: var(--red); border-color: var(--red); color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 82 | designs/circuit-maintenance/styles/circuit.css:253 | <code>.ca-code, .ca-json, .ca-paint, .ca-edit-paint { --text: var(--ink); --muted: #8a8f98; --muted-2: #6c7078; --line-2: rgba(255,255,255,0.14); --accent-2: #8b93f0; --accent-3: #9aa0ff; --accent-light: #b9bfff; --accent-dark: #2a2f6b; --gold: #e2b53e; --green: #4ec9a0; --orchid: #d08bf0; --danger: #ff8f8f; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 83 | designs/circuit-maintenance/styles/circuit.css:254 | <code>[data-theme="light"] :is(.ca-code, .ca-json, .ca-paint, .ca-edit-paint) { --muted: #566176; --muted-2: #6f7889; --line-2: rgba(15,23,42,.2); --accent-2: #4b53c4; --accent-3: #5a62d6; --accent-light: #3a42b0; --accent-dark: #e6e7fa; --gold: #8a6100; --green: #0f7a58; --orchid: #8a3fa8; --danger: #b4312a; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 84 | designs/circuit-maintenance/styles/circuit.css:342 | <code>.strip.is-playing li { opacity: 0.25; transition: opacity 0.2s; } .strip.is-playing li.is-shown { opacity: 1; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 85 | designs/circuit-maintenance/styles/circuit.css:345 | <code>.toast { position: fixed; top: 112px; left: 50%; transform: translateX(-50%); z-index: 60; display: flex; gap: 9px; align-items: center; padding: 11px 16px; border-radius: 12px; background: var(--panel2); border: 1px solid color-mix(in srgb, var(--green) 50%, var(--line)); box-shadow: var(--shadow); animation: toast 4.5s ease forwards; }</code> | 5 | designs/tokens.json shared z-index token (60) | style |
| 86 | designs/circuit-maintenance/styles/circuit.css:350 | <code>.pop-float { position: fixed; z-index: 70; max-width: 380px; padding: 11px 13px; border-radius: 12px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); font-size: 12.5px; pointer-events: none; display: grid; gap: 6px; }</code> | 5 | designs/tokens.json shared z-index token (70) | style |
| 87 | designs/circuit-maintenance/styles/circuit.css:364 | <code>.player { position: fixed; left: 0; right: 0; bottom: 0; z-index: 80; height: var(--player-h, 128px); overflow: auto; display: grid; grid-template-rows: auto 1fr auto; background: color-mix(in srgb, var(--bg2) 94%, transparent); border-top: 1px solid var(--line2); backdrop-filter: blur(8px); }</code> | 5 | designs/tokens.json shared z-index token (80) | style |
| 88 | designs/circuit-maintenance/styles/circuit.css:384 | <code>.pl-b.big { height: 38px; min-width: 46px; background: var(--gold); border-color: var(--gold); color: #1d1500; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 89 | designs/circuit-maintenance/styles/circuit.css:387 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3,.7,.2,1); filter: drop-shadow(0 2px 3px rgba(0,0,0,.5)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 90 | designs/circuit-maintenance/styles/circuit.css:387 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3,.7,.2,1); filter: drop-shadow(0 2px 3px rgba(0,0,0,.5)); }</code> | 5 | designs/tokens.json shared z-index token (90) | style |
| 91 | designs/circuit-maintenance/styles/circuit.css:389 | <code>.ghost path { fill: #fff; stroke: #111; stroke-width: 1.4; stroke-linejoin: round; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 92 | designs/circuit-maintenance/styles/circuit.css:390 | <code>.ripple { position: fixed; z-index: 89; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; border: 2px solid var(--gold); pointer-events: none; animation: ripple 0.55s ease-out forwards; }</code> | 5 | designs/tokens.json shared z-index token (89) | style |
| 93 | designs/circuit-maintenance/styles/circuit.css:396 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 94 | designs/circuit-maintenance/styles/circuit.css:396 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json shared z-index token (85) | style |
| 95 | designs/circuit-maintenance/styles/circuit.css:444 | <code>@media (max-width: 900px) {</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 96 | designs/circuit-maintenance/styles/circuit.css:467 | <code>.chip.is-off { opacity: 0.42; transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 97 | designs/circuit-maintenance/styles/circuit.css:515 | <code>@media (max-width: 900px) { .levels { grid-template-columns: 1fr; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 98 | designs/circuit-maintenance/styles/circuit.css:531 | <code>.mc-pip { cursor: pointer; --tone: var(--ink3); transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 99 | designs/circuit-maintenance/styles/circuit.css:533 | <code>.pip-box { fill: color-mix(in srgb, var(--tone) 9%, var(--part)); stroke: color-mix(in srgb, var(--tone) 55%, var(--line2)); stroke-width: 1.5; transition: stroke-width 0.2s, filter 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 100 | designs/circuit-maintenance/styles/circuit.css:541 | <code>.mc-dot { fill: color-mix(in srgb, var(--ink3) 50%, transparent); cursor: pointer; transition: opacity 0.2s, fill 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 101 | designs/circuit-maintenance/styles/circuit.css:58 | <code>.count { font-style: normal; font-size: 11px; font-weight: 700; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: var(--blue); color: #fff; white-space: nowrap; flex: none; display: inline-grid; place-items: center; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 102 | designs/circuit-maintenance/styles/circuit.css:59 | <code>.count.warn { background: var(--amber); color: #1b1200; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 103 | designs/circuit-maintenance/styles/circuit.css:607 | <code>.xp-go { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 38px; white-space: nowrap; flex: none; padding: 0 16px; border-radius: 10px; border: 0; background: var(--accent); color: #fff; font-weight: 600; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 104 | designs/circuit-maintenance/styles/circuit.css:650 | <code>.xp-run.is-playing .xp-end { opacity: 0.3; transition: opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s) | style |
| 105 | designs/circuit-maintenance/styles/circuit.css:834 | <code>.src-graph .tr-selection path { stroke: var(--blue); } .src-graph .tr-failure path, .src-graph .tr-cancellation path { stroke: var(--red); } .src-graph .tr-broadcast path, .src-graph .tr-join path { stroke: var(--violet, #a78bfa); } .src-graph .tr-recurrence path { stroke: var(--amber); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 106 | designs/circuit-maintenance/styles/circuit.css:852 | <code>.cs-needs .need.k-catalogue .ic { color: var(--blue); } .cs-needs .need.k-kernel .ic { color: var(--violet, #a78bfa); } .cs-needs .need.k-host .ic, .cs-needs .need.k-estate .ic { color: var(--amber); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 107 | designs/circuit-maintenance/styles/circuit.css:867 | <code>.sej-n.g-control &gt; .sej-at .ic { color: var(--red); } .sej-n.g-text &gt; .sej-at .ic, .sej-n.g-encode &gt; .sej-at .ic { color: var(--violet, #a78bfa); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 108 | designs/circuit-maintenance/styles/circuit.css:92 | <code>.w { fill: none; stroke: var(--line2); stroke-width: 1.5; transition: stroke 0.25s, opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s) | style |
| 109 | designs/circuit-maintenance/styles/circuit.css:98 | <code>.art-plate { fill: #f5f7fb; stroke: color-mix(in srgb, var(--line2) 80%, transparent); stroke-width: 1; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 110 | designs/circuit-maintenance/styles/circuit.css:99 | <code>.art-plate.p-dark { fill: #1c2534; }</code> | 5 | designs/tokens.json or the named theme variable | style |

### frontend-kernel

| # | File:line | What is hardcoded (quote it) | Section | Where it belongs | Reaches the screen? |
|---:|---|---|---:|---|---|
| 1 | js/catalogue.js:199, js/catalogue.js:201, js/catalogue.js:209, js/catalogue.js:226 | <code>'proposal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 2 | js/catalogue.js:200, js/catalogue.js:208, js/catalogue.js:209, js/catalogue.js:210, js/catalogue.js:215, js/catalogue.js:219, js/catalogue.js:457 | <code>'route'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 3 | js/catalogue.js:203 | <code>'catalog'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 4 | js/catalogue.js:208, js/catalogue.js:209, js/catalogue.js:238, js/catalogue.js:529 | <code>'plug'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 5 | js/catalogue.js:208, js/catalogue.js:209, js/catalogue.js:240, js/catalogue.js:432, js/catalogue.js:438 | <code>'braces'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 6 | js/catalogue.js:208, js/catalogue.js:555 | <code>'verified'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 7 | js/catalogue.js:210, js/catalogue.js:389, js/catalogue.js:404, js/catalogue.js:432, js/catalogue.js:438, js/catalogue.js:443, js/catalogue.js:555 | <code>'info'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 8 | js/catalogue.js:243 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 9 | js/catalogue.js:243, js/catalogue.js:432 | <code>'inspect'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 10 | js/catalogue.js:384, js/catalogue.js:387, js/catalogue.js:390 | <code>'fixture'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 11 | js/catalogue.js:384, js/catalogue.js:402 | <code>'difference'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 12 | js/catalogue.js:384, js/catalogue.js:404, js/catalogue.js:527 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 13 | js/catalogue.js:384, js/catalogue.js:443, js/catalogue.js:487 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 14 | js/catalogue.js:387, js/catalogue.js:402, js/catalogue.js:404, js/catalogue.js:525 | <code>'clock'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 15 | js/catalogue.js:402 | <code>'minus'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 16 | js/catalogue.js:402, js/catalogue.js:432, js/catalogue.js:437, js/catalogue.js:525 | <code>'arrow-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 17 | js/catalogue.js:402, js/catalogue.js:525, js/catalogue.js:554 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 18 | js/catalogue.js:404 | <code>'checklist'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 19 | js/catalogue.js:430 | <code>'file'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 20 | js/catalogue.js:487 | <code>'layers'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 21 | js/catalogue.js:503 | <code>'finding'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 22 | js/catalogue.js:503 | <code>'database'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 23 | js/catalogue.js:505, js/catalogue.js:527 | <code>'publish'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 24 | js/catalogue.js:526 | <code>'chev-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 25 | js/catalogue.js:555 | <code>'ledger'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 26 | js/decompose.js:109 | <code>'sparkle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 27 | js/decompose.js:110, js/decompose.js:113 | <code>'relations'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 28 | js/decompose.js:111, js/decompose.js:113 | <code>'uncertain'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 29 | js/decompose.js:112, js/decompose.js:113, js/decompose.js:155 | <code>'external'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 30 | js/decompose.js:144, js/decompose.js:229 | <code>'fixture'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 31 | js/decompose.js:146 | <code>'replay'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 32 | js/decompose.js:156 | <code>'arrow-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 33 | js/decompose.js:179 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 34 | js/decompose.js:179, js/decompose.js:180 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 35 | js/decompose.js:180 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 36 | js/decompose.js:180 | <code>'pencil'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 37 | js/decompose.js:180, js/decompose.js:204 | <code>'verified'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 38 | js/decompose.js:180, js/decompose.js:204, js/decompose.js:230 | <code>'lock'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 39 | js/decompose.js:206 | <code>'chev-down'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 40 | js/decompose.js:206 | <code>'chev-updown'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 41 | js/decompose.js:225 | <code>'clock'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 42 | js/decompose.js:229 | <code>'nest'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 43 | js/decompose.js:230 | <code>'comparison'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 44 | js/decompose.js:230 | <code>'shield'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 45 | js/decompose.js:44 | <code>'chev-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 46 | js/decompose.js:45 | <code>'fit'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 47 | js/decompose.js:45 | <code>'measure'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 48 | js/decompose.js:45, js/decompose.js:161, js/decompose.js:180, js/decompose.js:204 | <code>'file'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 49 | js/decompose.js:65, js/decompose.js:105, js/decompose.js:206 | <code>'difference'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 50 | js/decompose.js:66, js/decompose.js:106 | <code>'gap'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 51 | js/decompose.js:67, js/decompose.js:138, js/decompose.js:173, js/decompose.js:180 | <code>'parallel'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 52 | js/decompose.js:67, js/decompose.js:138, js/decompose.js:180, js/decompose.js:201, js/decompose.js:204 | <code>'converge'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 53 | js/decompose.js:68, js/decompose.js:104, js/decompose.js:171, js/decompose.js:172, js/decompose.js:200, js/decompose.js:223 | <code>'route'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 54 | js/ide.js:258 | <code>'collapse'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 55 | js/ide.js:258 | <code>'expand'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 56 | js/ide.js:336 | <code>'signal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 57 | js/ide.js:336 | <code>'canvas'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 58 | js/ide.js:340 | <code>'route'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 59 | js/ide.js:340 | <code>'zoom-out'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 60 | js/ide.js:340 | <code>'zoom-in'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 61 | js/ide.js:340 | <code>'fit'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 62 | js/ide.js:354, js/ide.js:357, js/ide.js:360 | <code>'question'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 63 | js/ide.js:354, js/ide.js:361 | <code>'cube'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 64 | js/ide.js:354, js/ide.js:448 | <code>'link'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 65 | js/ide.js:355, js/ide.js:388, js/ide.js:461, js/ide.js:556 | <code>'file'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 66 | js/ide.js:355, js/ide.js:388, js/ide.js:526, js/ide.js:559 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 67 | js/ide.js:357, js/ide.js:401, js/ide.js:423, js/ide.js:534, js/ide.js:535 | <code>'alert'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 68 | js/ide.js:363 | <code>'folder'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 69 | js/ide.js:363 | <code>'plus'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 70 | js/ide.js:363, js/ide.js:423, js/ide.js:426, js/ide.js:450, js/ide.js:486, js/ide.js:499, js/ide.js:514 | <code>'info'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 71 | js/ide.js:390 | <code>'difference'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 72 | js/ide.js:401 | <code>'uncertain'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 73 | js/ide.js:422 | <code>'pin'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 74 | js/ide.js:422, js/ide.js:517 | <code>'stale'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 75 | js/ide.js:426 | <code>'desktop'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 76 | js/ide.js:426 | <code>'fixture'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 77 | js/ide.js:426, js/ide.js:536 | <code>'bolt'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 78 | js/ide.js:460 | <code>'contract'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 79 | js/ide.js:460, js/ide.js:517 | <code>'plug'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 80 | js/ide.js:461, js/ide.js:517 | <code>'target'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 81 | js/ide.js:488 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 82 | js/ide.js:504, js/ide.js:509 | <code>'arrow-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 83 | js/ide.js:517 | <code>'digest'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 84 | js/ide.js:517 | <code>'admission'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 85 | js/ide.js:517 | <code>'cloud'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 86 | js/ide.js:517 | <code>'clock'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 87 | js/ide.js:517 | <code>'verified'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 88 | js/ide.js:534 | <code>'revision'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 89 | js/ide.js:534 | <code>'pencil'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 90 | js/ide.js:537 | <code>'undo'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 91 | js/ide.js:537 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 92 | js/ide.js:556 | <code>'user'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 93 | js/ide.js:556, js/ide.js:559 | <code>'sparkle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 94 | js/ide.js:558 | <code>'inspect'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 95 | js/ide.js:559 | <code>'arrow-up'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 96 | js/inspect.js:1027 | <code>'arrow-up'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 97 | js/inspect.js:1040 | <code>'pointer'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 98 | js/inspect.js:1041 | <code>'minus'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 99 | js/inspect.js:1049 | <code>'step-fwd'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 100 | js/inspect.js:1049, js/inspect.js:1090, js/inspect.js:1185 | <code>'step-back'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 101 | js/inspect.js:1054 | <code>'lock'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 102 | js/inspect.js:1054 | <code>'checklist'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 103 | js/inspect.js:1063 | <code>'plug'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 104 | js/inspect.js:1068, js/inspect.js:1099, js/inspect.js:1189 | <code>'link'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 105 | js/inspect.js:1073 | <code>'inspect'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 106 | js/inspect.js:1073, js/inspect.js:1094 | <code>'list'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 107 | js/inspect.js:1073, js/inspect.js:1119, js/inspect.js:1141, js/inspect.js:1167 | <code>'info'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 108 | js/inspect.js:1077, js/inspect.js:1116, js/inspect.js:1185 | <code>'nest'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 109 | js/inspect.js:1089 | <code>'gap'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 110 | js/inspect.js:1110 | <code>'fixture'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 111 | js/inspect.js:1113 | <code>'clock'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 112 | js/inspect.js:1113 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 113 | js/inspect.js:1113 | <code>'flask'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 114 | js/inspect.js:1130 | <code>'difference'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 115 | js/inspect.js:1130 | <code>'eye'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 116 | js/inspect.js:1130 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 117 | js/inspect.js:1167 | <code>'comparison'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 118 | js/inspect.js:1187 | <code>'desktop'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 119 | js/inspect.js:1187 | <code>'phone'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 120 | js/inspect.js:1189 | <code>'undo'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 121 | js/inspect.js:1189 | <code>'redo'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 122 | js/inspect.js:148, js/inspect.js:922, js/inspect.js:1044, js/inspect.js:1089, js/inspect.js:1180 | <code>'rows'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 123 | js/inspect.js:154, js/inspect.js:967, js/inspect.js:1099 | <code>'uncertain'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 124 | js/inspect.js:154, js/inspect.js:967, js/inspect.js:1117, js/inspect.js:1186 | <code>'stale'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 125 | js/inspect.js:164, js/inspect.js:168, js/inspect.js:1064, js/inspect.js:1116 | <code>'arrow-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 126 | js/inspect.js:557, js/inspect.js:558, js/inspect.js:569, js/inspect.js:1089, js/inspect.js:1110, js/inspect.js:1125, js/inspect.js:1130, js/inspect.js:1181 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 127 | js/inspect.js:558, js/inspect.js:569, js/inspect.js:1082, js/inspect.js:1125 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 128 | js/inspect.js:558, js/inspect.js:569, js/inspect.js:571 | <code>'pencil'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 129 | js/inspect.js:565 | <code>'shield'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 130 | js/inspect.js:568 | <code>'sparkle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 131 | js/inspect.js:570 | <code>'history'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 132 | js/inspect.js:571, js/inspect.js:1067, js/inspect.js:1130, js/inspect.js:1158 | <code>'question'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 133 | js/inspect.js:920 | <code>'chev-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 134 | js/inspect.js:921 | <code>'funnel'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 135 | js/inspect.js:921, js/inspect.js:922, js/inspect.js:1036, js/inspect.js:1116, js/inspect.js:1155, js/inspect.js:1199 | <code>'file'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 136 | js/inspect.js:921, js/inspect.js:990, js/inspect.js:1045, js/inspect.js:1050, js/inspect.js:1058, js/inspect.js:1081, js/inspect.js:1199 | <code>'route'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 137 | js/inspect.js:921, js/inspect.js:990, js/inspect.js:1081 | <code>'braces'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 138 | js/inspect.js:922 | <code>'pin'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 139 | js/inspect.js:922 | <code>'keyboard'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 140 | js/inspect.js:922, js/inspect.js:1180 | <code>'target'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 141 | js/inspect.js:924, js/inspect.js:1109, js/inspect.js:1118 | <code>'signal-off'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 142 | js/inspect.js:931 | <code>'collapse'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 143 | js/inspect.js:931 | <code>'expand'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 144 | js/inspect.js:988, js/inspect.js:1066, js/inspect.js:1120, js/inspect.js:1149, js/inspect.js:1181 | <code>'replay'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 145 | js/inspect.js:990 | <code>'hexagons'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 146 | js/inspect.js:990 | <code>'zoom-out'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 147 | js/inspect.js:990 | <code>'zoom-in'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 148 | js/inspect.js:990 | <code>'fit'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 149 | js/inspect.js:995, js/inspect.js:1082 | <code>'search'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 150 | js/player.js:79 | <code>'walkthrough'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 151 | js/player.js:80 | <code>'restart'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 152 | js/player.js:80 | <code>'step-back'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 153 | js/player.js:81 | <code>'pause'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 154 | js/player.js:81 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 155 | js/player.js:82 | <code>'step-fwd'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 156 | js/player.js:83 | <code>'stopwatch'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 157 | js/player.js:84 | <code>'chat'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 158 | js/player.js:85 | <code>'pointer'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 159 | js/player.js:86 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 160 | js/review.js:26, js/review.js:34, js/review.js:37, js/review.js:39, js/review.js:53 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 161 | js/review.js:27 | <code>'file'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 162 | js/review.js:27, js/review.js:40 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 163 | js/review.js:27, js/review.js:40 | <code>'difference'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 164 | js/review.js:30, js/review.js:40, js/review.js:53, js/review.js:55 | <code>'braces'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 165 | js/review.js:31 | <code>'finding'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 166 | js/review.js:34, js/review.js:35, js/review.js:52 | <code>'route'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 167 | js/review.js:37, js/review.js:47 | <code>'inspect'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 168 | js/review.js:39 | <code>'fixture'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 169 | js/review.js:42, js/review.js:58 | <code>'proposal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 170 | js/review.js:46 | <code>'cube'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 171 | js/review.js:48 | <code>'loop'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 172 | js/review.js:49, js/review.js:56 | <code>'plug'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 173 | js/review.js:51 | <code>'folders'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 174 | js/review.js:54 | <code>'catalog'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 175 | js/review.js:57 | <code>'comparison'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 176 | js/view.js:314, js/view.js:574 | <code>'difference'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 177 | js/view.js:316 | <code>'fixture'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 178 | js/view.js:361, js/view.js:380, js/view.js:414, js/view.js:420, js/view.js:422, js/view.js:468, js/view.js:484, js/view.js:505, js/view.js:513, js/view.js:542, js/view.js:552, js/view.js:575, js/view.js:636, js/view.js:653, js/view.js:654, js/view.js:669, js/view.js:674, js/view.js:682, js/view.js:702 | <code>'braces'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 179 | js/view.js:362 | <code>'contract'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 180 | js/view.js:377, js/view.js:422, js/view.js:425, js/view.js:505, js/view.js:684 | <code>'inspect'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 181 | js/view.js:377, js/view.js:695 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 182 | js/view.js:420, js/view.js:563 | <code>'arrow-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 183 | js/view.js:425, js/view.js:671, js/view.js:685 | <code>'digest'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 184 | js/view.js:444 | <code>'pencil'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 185 | js/view.js:452, js/view.js:686 | <code>'eye'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 186 | js/view.js:454, js/view.js:687, js/view.js:695, js/view.js:702 | <code>'sparkle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 187 | js/view.js:46, js/view.js:372, js/view.js:389, js/view.js:410, js/view.js:422, js/view.js:425, js/view.js:450, js/view.js:552, js/view.js:554, js/view.js:602, js/view.js:612, js/view.js:675, js/view.js:696 | <code>'info'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 188 | js/view.js:468, js/view.js:480 | <code>'catalog'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 189 | js/view.js:468, js/view.js:484, js/view.js:505, js/view.js:539, js/view.js:556, js/view.js:575, js/view.js:652 | <code>'file'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 190 | js/view.js:468, js/view.js:515, js/view.js:554, js/view.js:647 | <code>'route'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 191 | js/view.js:470 | <code>'chev-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 192 | js/view.js:513 | <code>'folders'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 193 | js/view.js:513, js/view.js:700 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 194 | js/view.js:563, js/view.js:640, js/view.js:643 | <code>'signal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 195 | js/view.js:564 | <code>'binding'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 196 | js/view.js:576 | <code>'refused'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 197 | js/view.js:579 | <code>'comparison'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 198 | js/view.js:583 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 199 | js/view.js:602, js/view.js:612, js/view.js:706 | <code>'checklist'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 200 | js/view.js:641, js/view.js:643 | <code>'link'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 201 | js/view.js:642, js/view.js:705 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 202 | js/view.js:643, js/view.js:705 | <code>'verified'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 203 | js/view.js:667, js/view.js:703 | <code>'proposal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 204 | js/view.js:671 | <code>'loop'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 205 | js/view.js:672 | <code>'plug'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 206 | js/view.js:674 | <code>'derive'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 207 | js/view.js:675 | <code>'ledger'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 208 | js/view.js:696 | <code>'arrow-up'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 209 | js/view.js:706 | <code>'chat'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 210 | designs/circuit-maintenance/styles/circuit.css:105 | <code>.part { cursor: pointer; outline: none; transition: opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s) | style |
| 211 | designs/circuit-maintenance/styles/circuit.css:106 | <code>.part .box { fill: var(--part); stroke: var(--tone); stroke-width: 1.3; transition: stroke 0.25s, fill 0.25s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s,0.2s) | style |
| 212 | designs/circuit-maintenance/styles/circuit.css:1157 | <code>@media (max-width: 900px) { .lk-reveal { grid-template-columns: 1fr; } .lk-arrow { padding-top: 0; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 213 | designs/circuit-maintenance/styles/circuit.css:1164 | <code>@media (max-width: 900px) { .lk-file { grid-template-columns: 1fr; } .lk-outline { position: static; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 214 | designs/circuit-maintenance/styles/circuit.css:1173 | <code>.split-handle { position: absolute; z-index: 30; background: transparent; touch-action: none; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 215 | designs/circuit-maintenance/styles/circuit.css:1202 | <code>.ghost.is-agent path { fill: var(--violet, #a78bfa); stroke: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 216 | designs/circuit-maintenance/styles/circuit.css:1203 | <code>.ghost.is-agent::after { content: "agent"; position: absolute; left: 20px; top: 18px; font: 600 10px/1 system-ui; padding: 2px 5px; border-radius: 6px; background: var(--violet, #a78bfa); color: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 217 | designs/circuit-maintenance/styles/circuit.css:1213 | <code>.rp-go rect { fill: color-mix(in srgb, var(--violet, #a78bfa) 22%, transparent); stroke: var(--violet, #a78bfa); cursor: pointer; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 218 | designs/circuit-maintenance/styles/circuit.css:1215 | <code>.rp-card-h { display: flex; align-items: center; gap: 8px; } .rp-card-h .ic { width: 20px; height: 20px; color: var(--violet, #a78bfa); } .rp-card-h small { color: var(--ink3); margin-left: auto; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 219 | designs/circuit-maintenance/styles/circuit.css:1222 | <code>.pl-key { position: fixed; z-index: 10000; padding: 3px 8px; border: 1px solid var(--line); border-bottom-width: 3px; border-radius: 6px; background: var(--panel); color: var(--ink); font: 600 12px "JetBrains Mono", Consolas, monospace; box-shadow: 0 4px 14px rgba(0, 0, 0, .35); pointer-events: none; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 220 | designs/circuit-maintenance/styles/circuit.css:137 | <code>.part .mark .gl { color: #fff; stroke-width: 3; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 221 | designs/circuit-maintenance/styles/circuit.css:144 | <code>.badge text { fill: #fff !important; font-weight: 800; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 222 | designs/circuit-maintenance/styles/circuit.css:174 | <code>.chip-box { fill: var(--panel); stroke: color-mix(in srgb, var(--tone) 55%, var(--line2)); stroke-width: 2; transition: filter 0.2s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 223 | designs/circuit-maintenance/styles/circuit.css:217 | <code>.pop { position: absolute; left: 0; bottom: calc(100% + 8px); z-index: 30; width: max(100%, 320px); padding: 11px 13px; border-radius: 11px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); display: none; gap: 4px; font-size: 12.5px; color: var(--ink2); text-align: left; font-weight: 400; pointer-events: none; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 224 | designs/circuit-maintenance/styles/circuit.css:229 | <code>.act.primary { background: var(--accent); border-color: var(--accent); color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 225 | designs/circuit-maintenance/styles/circuit.css:230 | <code>.act.primary .ic { color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 226 | designs/circuit-maintenance/styles/circuit.css:231 | <code>.act.primary:hover:not(:disabled) { background: color-mix(in srgb, var(--accent) 88%, #fff); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 227 | designs/circuit-maintenance/styles/circuit.css:232 | <code>.act.danger, .act.primary.danger { background: var(--red); border-color: var(--red); color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 228 | designs/circuit-maintenance/styles/circuit.css:253 | <code>.ca-code, .ca-json, .ca-paint, .ca-edit-paint { --text: var(--ink); --muted: #8a8f98; --muted-2: #6c7078; --line-2: rgba(255,255,255,0.14); --accent-2: #8b93f0; --accent-3: #9aa0ff; --accent-light: #b9bfff; --accent-dark: #2a2f6b; --gold: #e2b53e; --green: #4ec9a0; --orchid: #d08bf0; --danger: #ff8f8f; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 229 | designs/circuit-maintenance/styles/circuit.css:254 | <code>[data-theme="light"] :is(.ca-code, .ca-json, .ca-paint, .ca-edit-paint) { --muted: #566176; --muted-2: #6f7889; --line-2: rgba(15,23,42,.2); --accent-2: #4b53c4; --accent-3: #5a62d6; --accent-light: #3a42b0; --accent-dark: #e6e7fa; --gold: #8a6100; --green: #0f7a58; --orchid: #8a3fa8; --danger: #b4312a; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 230 | designs/circuit-maintenance/styles/circuit.css:342 | <code>.strip.is-playing li { opacity: 0.25; transition: opacity 0.2s; } .strip.is-playing li.is-shown { opacity: 1; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 231 | designs/circuit-maintenance/styles/circuit.css:345 | <code>.toast { position: fixed; top: 112px; left: 50%; transform: translateX(-50%); z-index: 60; display: flex; gap: 9px; align-items: center; padding: 11px 16px; border-radius: 12px; background: var(--panel2); border: 1px solid color-mix(in srgb, var(--green) 50%, var(--line)); box-shadow: var(--shadow); animation: toast 4.5s ease forwards; }</code> | 5 | designs/tokens.json shared z-index token (60) | style |
| 232 | designs/circuit-maintenance/styles/circuit.css:350 | <code>.pop-float { position: fixed; z-index: 70; max-width: 380px; padding: 11px 13px; border-radius: 12px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); font-size: 12.5px; pointer-events: none; display: grid; gap: 6px; }</code> | 5 | designs/tokens.json shared z-index token (70) | style |
| 233 | designs/circuit-maintenance/styles/circuit.css:364 | <code>.player { position: fixed; left: 0; right: 0; bottom: 0; z-index: 80; height: var(--player-h, 128px); overflow: auto; display: grid; grid-template-rows: auto 1fr auto; background: color-mix(in srgb, var(--bg2) 94%, transparent); border-top: 1px solid var(--line2); backdrop-filter: blur(8px); }</code> | 5 | designs/tokens.json shared z-index token (80) | style |
| 234 | designs/circuit-maintenance/styles/circuit.css:384 | <code>.pl-b.big { height: 38px; min-width: 46px; background: var(--gold); border-color: var(--gold); color: #1d1500; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 235 | designs/circuit-maintenance/styles/circuit.css:387 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3,.7,.2,1); filter: drop-shadow(0 2px 3px rgba(0,0,0,.5)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 236 | designs/circuit-maintenance/styles/circuit.css:387 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3,.7,.2,1); filter: drop-shadow(0 2px 3px rgba(0,0,0,.5)); }</code> | 5 | designs/tokens.json shared z-index token (90) | style |
| 237 | designs/circuit-maintenance/styles/circuit.css:389 | <code>.ghost path { fill: #fff; stroke: #111; stroke-width: 1.4; stroke-linejoin: round; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 238 | designs/circuit-maintenance/styles/circuit.css:390 | <code>.ripple { position: fixed; z-index: 89; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; border: 2px solid var(--gold); pointer-events: none; animation: ripple 0.55s ease-out forwards; }</code> | 5 | designs/tokens.json shared z-index token (89) | style |
| 239 | designs/circuit-maintenance/styles/circuit.css:396 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 240 | designs/circuit-maintenance/styles/circuit.css:396 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json shared z-index token (85) | style |
| 241 | designs/circuit-maintenance/styles/circuit.css:444 | <code>@media (max-width: 900px) {</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 242 | designs/circuit-maintenance/styles/circuit.css:467 | <code>.chip.is-off { opacity: 0.42; transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 243 | designs/circuit-maintenance/styles/circuit.css:515 | <code>@media (max-width: 900px) { .levels { grid-template-columns: 1fr; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 244 | designs/circuit-maintenance/styles/circuit.css:531 | <code>.mc-pip { cursor: pointer; --tone: var(--ink3); transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 245 | designs/circuit-maintenance/styles/circuit.css:533 | <code>.pip-box { fill: color-mix(in srgb, var(--tone) 9%, var(--part)); stroke: color-mix(in srgb, var(--tone) 55%, var(--line2)); stroke-width: 1.5; transition: stroke-width 0.2s, filter 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 246 | designs/circuit-maintenance/styles/circuit.css:541 | <code>.mc-dot { fill: color-mix(in srgb, var(--ink3) 50%, transparent); cursor: pointer; transition: opacity 0.2s, fill 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 247 | designs/circuit-maintenance/styles/circuit.css:58 | <code>.count { font-style: normal; font-size: 11px; font-weight: 700; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: var(--blue); color: #fff; white-space: nowrap; flex: none; display: inline-grid; place-items: center; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 248 | designs/circuit-maintenance/styles/circuit.css:59 | <code>.count.warn { background: var(--amber); color: #1b1200; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 249 | designs/circuit-maintenance/styles/circuit.css:607 | <code>.xp-go { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 38px; white-space: nowrap; flex: none; padding: 0 16px; border-radius: 10px; border: 0; background: var(--accent); color: #fff; font-weight: 600; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 250 | designs/circuit-maintenance/styles/circuit.css:650 | <code>.xp-run.is-playing .xp-end { opacity: 0.3; transition: opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s) | style |
| 251 | designs/circuit-maintenance/styles/circuit.css:834 | <code>.src-graph .tr-selection path { stroke: var(--blue); } .src-graph .tr-failure path, .src-graph .tr-cancellation path { stroke: var(--red); } .src-graph .tr-broadcast path, .src-graph .tr-join path { stroke: var(--violet, #a78bfa); } .src-graph .tr-recurrence path { stroke: var(--amber); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 252 | designs/circuit-maintenance/styles/circuit.css:852 | <code>.cs-needs .need.k-catalogue .ic { color: var(--blue); } .cs-needs .need.k-kernel .ic { color: var(--violet, #a78bfa); } .cs-needs .need.k-host .ic, .cs-needs .need.k-estate .ic { color: var(--amber); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 253 | designs/circuit-maintenance/styles/circuit.css:867 | <code>.sej-n.g-control &gt; .sej-at .ic { color: var(--red); } .sej-n.g-text &gt; .sej-at .ic, .sej-n.g-encode &gt; .sej-at .ic { color: var(--violet, #a78bfa); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 254 | designs/circuit-maintenance/styles/circuit.css:92 | <code>.w { fill: none; stroke: var(--line2); stroke-width: 1.5; transition: stroke 0.25s, opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s) | style |
| 255 | designs/circuit-maintenance/styles/circuit.css:98 | <code>.art-plate { fill: #f5f7fb; stroke: color-mix(in srgb, var(--line2) 80%, transparent); stroke-width: 1; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 256 | designs/circuit-maintenance/styles/circuit.css:99 | <code>.art-plate.p-dark { fill: #1c2534; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 257 | designs/frontend-kernel/styles/frontend.css:136 | <code>body.fk-livepage: gives a box a fixed height (100vh), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 258 | designs/frontend-kernel/styles/frontend.css:145 | <code>.lv-out: gives a box a fixed max-height (92px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 259 | designs/frontend-kernel/styles/frontend.css:147 | <code>.lv-bar: gives a box a fixed height (10px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 260 | designs/frontend-kernel/styles/frontend.css:15 | <code>.fk-g .chip.icon-only: sets height to 24px, which .chip can't have: it holds its words as grow (its height follows its words, which wrap at whole words)</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 261 | designs/frontend-kernel/styles/frontend.css:156 | <code>.fk-frame { position: fixed; z-index: 5; border: 0; border-radius: 12px; background: transparent; }</code> | 5 | designs/tokens.json shared z-index token (5) | style |
| 262 | designs/frontend-kernel/styles/frontend.css:158 | <code>.fk-stage.has-dock &gt; .ag-dock: gives a box a fixed max-height (50vh), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 263 | designs/frontend-kernel/styles/frontend.css:175 | <code>.fk-dets: gives a box a fixed max-height (520px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 264 | designs/frontend-kernel/styles/frontend.css:254 | <code>.fk-catpage .fk-circuitrow: gives a box a fixed height (var(--fk-circuit, 620px)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 265 | designs/frontend-kernel/styles/frontend.css:317 | <code>.fk-tn: gives a box a fixed height (16px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 266 | designs/frontend-kernel/styles/frontend.css:323 | <code>.fk-span: gives a box a fixed height (3px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 267 | designs/frontend-kernel/styles/frontend.css:325 | <code>.fk-span .fk-tn: gives a box a fixed height (14px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 268 | designs/frontend-kernel/styles/frontend.css:327 | <code>.fk-tn { display: inline-grid; place-items: center; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 8px; background: var(--gold); color: #1d1500; font: 700 10px/1 "JetBrains Mono", Consolas, monospace; font-style: normal; letter-spacing: 0; text-transform: none; margin-left: 3px; flex: none; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 269 | designs/frontend-kernel/styles/frontend.css:372 | <code>.fk-tie .fk-g .chip.icon-only: sets height to 20px, which .chip can't have: it holds its words as grow (its height follows its words, which wrap at whole words)</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 270 | designs/frontend-kernel/styles/frontend.css:41 | <code>.fk-circuitrow: gives a box a fixed height (var(--fk-circuit, 380px)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 271 | designs/frontend-kernel/styles/frontend.css:411 | <code>.fk-cbadge text { fill: #1d1500; font: 700 12px "JetBrains Mono", Consolas, monospace; text-anchor: middle; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 272 | designs/frontend-kernel/styles/frontend.css:414 | <code>.fk-bandnote: gives a box a fixed height (100%), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 273 | designs/frontend-kernel/styles/frontend.css:419 | <code>.fk-callout: gives a box a fixed height (100%), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 274 | designs/frontend-kernel/styles/frontend.css:422 | <code>.fk-callout .fk-tn: gives a box a fixed height (20px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 275 | designs/frontend-kernel/styles/frontend.css:425 | <code>.fk-tiegroup: gives a box a fixed height (13px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 276 | designs/frontend-kernel/styles/frontend.css:427 | <code>.fk-tiegroup .chip.icon-only: sets height to 15px, which .chip can't have: it holds its words as grow (its height follows its words, which wrap at whole words)</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 277 | designs/frontend-kernel/styles/frontend.css:43 | <code>.fk-panes: gives a box a fixed height (var(--fk-panes, 560px)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 278 | designs/frontend-kernel/styles/frontend.css:464 | <code>.fk-dstep: gives a box a fixed height (26px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 279 | designs/frontend-kernel/styles/frontend.css:497 | <code>.fk-idlow: gives a box a fixed height (var(--fk-idlow, 236px)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 280 | designs/frontend-kernel/styles/frontend.css:499 | <code>.fk-idtree: gives a box a fixed height (var(--fk-idtree, 132px)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 281 | designs/frontend-kernel/styles/frontend.css:515 | <code>.fk-idbar .fk-gw: gives a box a fixed height (28px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 282 | designs/frontend-kernel/styles/frontend.css:525 | <code>.fk-bad { font: 700 10px/15px "JetBrains Mono", Consolas, monospace; min-width: 15px; text-align: center; border-radius: 8px; background: var(--red); color: #fff; padding: 0 3px; box-sizing: border-box; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 283 | designs/frontend-kernel/styles/frontend.css:528 | <code>.fk-tf .fk-g .chip.icon-only: sets height to 20px, which .chip can't have: it holds its words as grow (its height follows its words, which wrap at whole words)</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 284 | designs/frontend-kernel/styles/frontend.css:533 | <code>.fk-dot: gives a box a fixed height (7px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 285 | designs/frontend-kernel/styles/frontend.css:536 | <code>.fk-newf: gives a box a fixed height (20px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 286 | designs/frontend-kernel/styles/frontend.css:541 | <code>.fk-tab: gives a box a fixed height (26px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 287 | designs/frontend-kernel/styles/frontend.css:549 | <code>.fk-edl: gives a box a fixed height (18px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 288 | designs/frontend-kernel/styles/frontend.css:556 | <code>.fk-notes: gives a box a fixed max-height (40%), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 289 | designs/frontend-kernel/styles/frontend.css:560 | <code>.fk-edin &gt; .ca-edit: sets overflow to visible, and .ca-edit holds its words as frame (auto or scroll or hidden or clip)</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 290 | designs/frontend-kernel/styles/frontend.css:562 | <code>.fk-dl: gives a box a fixed height (18px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 291 | designs/frontend-kernel/styles/frontend.css:596 | <code>.fk-ui button[type="submit"] { background: var(--accent); border-color: var(--accent); color: #fff; } .fk-ui button.is-press, .fk-ui summary.is-press { transform: translateY(1px); filter: brightness(1.2); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 292 | designs/frontend-kernel/styles/frontend.css:603 | <code>.fk-hc: gives a box a fixed max-height (64px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 293 | designs/frontend-kernel/styles/frontend.css:618 | <code>.fk-compose .act: sets width to 38px, which .act can't have: it holds its words as line (one line, as wide as its words, never squeezed below them)</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 294 | designs/frontend-kernel/styles/frontend.css:636 | <code>.fk-way: gives a box a fixed max-height (45%), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 295 | designs/frontend-kernel/styles/frontend.css:646 | <code>.fk-ide.has-wide .fk-idp.is-wide { position: absolute; inset: 6px; width: auto; height: auto; z-index: 6; } .fk-ide.has-side .fk-idp.is-wide { right: calc(var(--fk-idside, 440px) + 12px); }</code> | 5 | designs/tokens.json shared z-index token (6) | style |
| 296 | designs/frontend-kernel/styles/frontend.css:647 | <code>.fk-inlow: gives a box a fixed height (var(--fk-inlow, 320px)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 297 | designs/frontend-kernel/styles/frontend.css:647 | <code>.fk-ide.has-side .fk-idp.is-beside { position: absolute; inset: 6px 6px 6px auto; width: var(--fk-idside, 440px); z-index: 6; } .fk-ide.has-side .fk-idp.is-beside &gt; .split-handle { visibility: visible; }</code> | 5 | designs/tokens.json shared z-index token (6) | style |
| 298 | designs/frontend-kernel/styles/frontend.css:68 | <code>.fk-page pre.sej-out.fk-json: sets overflow to visible, and .sej-out holds its words as frame (auto or scroll or hidden or clip)</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 299 | designs/frontend-kernel/styles/frontend.css:685 | <code>.fk-callout: gives a box a fixed height (100%), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 300 | designs/frontend-kernel/styles/frontend.css:687 | <code>.fk-rns &gt; b.on { background: var(--gold); color: #1d1500; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 301 | designs/frontend-kernel/styles/frontend.css:700 | <code>.fk-obadge circle { fill: var(--green); } .fk-obadge.is-red circle { fill: var(--red); } .fk-obadge text { fill: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 302 | designs/frontend-kernel/styles/frontend.css:712 | <code>.fk-ref: gives a box a fixed height (18px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 303 | designs/frontend-kernel/styles/frontend.css:717 | <code>.fk-dest.on { border-color: var(--gold); background: color-mix(in srgb, var(--gold) 12%, var(--panel)); } .fk-dest.on .fk-tn { background: var(--gold); color: #1d1500; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 304 | designs/frontend-kernel/styles/frontend.css:755 | <code>.fk-obs .fk-tn { margin: 0; background: var(--green); color: #fff; } .fk-obs .fk-tn.is-red { background: var(--red); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 305 | designs/frontend-kernel/styles/frontend.css:788 | <code>.fk-ins.has-wide .fk-idp.is-wide { position: absolute; inset: 6px; width: auto; height: auto; z-index: 6; }</code> | 5 | designs/tokens.json shared z-index token (6) | style |
| 306 | designs/frontend-kernel/styles/frontend.css:808 | <code>.fk-find: gives a box a fixed height (26px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 307 | designs/frontend-kernel/styles/frontend.css:81 | <code>.fk-parity: gives a box a fixed height (var(--fk-parity, 680px)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 308 | designs/frontend-kernel/styles/frontend.css:846 | <code>.fk-ins.is-narrow .fk-insel: gives a box a fixed max-height (46vh), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 309 | designs/frontend-kernel/styles/frontend.css:848 | <code>.fk-ins.is-narrow .fk-insrc: gives a box a fixed height (40vh), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 310 | designs/frontend-kernel/styles/frontend.css:848 | <code>.fk-ins.is-narrow .fk-inboard: gives a box a fixed height (40vh), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 311 | designs/frontend-kernel/styles/frontend.css:852 | <code>.fk-ins .fk-insel: gives a box a fixed max-height (46vh), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 312 | designs/frontend-kernel/styles/frontend.css:858 | <code>.fk-board.fk-ins.fk-decboard: gives a box a fixed height (calc(100vh - 236px)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 313 | designs/frontend-kernel/styles/frontend.css:867 | <code>@media (max-width: 900px) {</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 314 | designs/frontend-kernel/styles/frontend.css:87 | <code>.fk-step: gives a box a fixed height (18px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 315 | designs/frontend-kernel/styles/frontend.css:897 | <code>.fk-mapcv: gives a box a fixed height (100%), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 316 | designs/frontend-kernel/styles/frontend.css:936 | <code>.fk-wsej.on .fk-strip: gives a box a fixed max-height (40vh), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 317 | designs/frontend-kernel/styles/frontend.css:946 | <code>.fk-stack .fk-tie.is-red circle { stroke: var(--red); } .fk-stack .fk-tie { cursor: pointer; } .fk-stack .fk-tie.on circle { fill: var(--gold); stroke: var(--gold); } .fk-stack .fk-tie.on text { fill: #1d1500; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 318 | designs/frontend-kernel/styles/frontend.css:97 | <code>.fk-live-view: gives a box a fixed height (460px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 319 | designs/frontend-kernel/styles/frontend.css:98 | <code>.fk-live-machine: gives a box a fixed height (250px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 320 | data/commands/activate-catalogue-change.json:1 | missing root $schema | 7 | A draft contract in contracts/ and the design check | behavior |
| 321 | data/commands/parse-frontend-syntax.json:1 | missing root $schema | 7 | A draft contract in contracts/ and the design check | behavior |
| 322 | data/commands/read-code-into-circuit.json:1 | missing root $schema | 7 | A draft contract in contracts/ and the design check | behavior |
| 323 | data/commands/verify-provider-inspection.json:1 | missing root $schema | 7 | A draft contract in contracts/ and the design check | behavior |

### language-foundry

| # | File:line | What is hardcoded (quote it) | Section | Where it belongs | Reaches the screen? |
|---:|---|---|---:|---|---|
| 1 | js/view.js:108,206 | <code>'select'</code> | 1 | surface glyph role or contract-bound command member | behavior |
| 2 | js/player.js:79 | <code>'walkthrough'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 3 | js/player.js:80 | <code>'restart'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 4 | js/player.js:80 | <code>'step-back'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 5 | js/player.js:81 | <code>'pause'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 6 | js/player.js:81 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 7 | js/player.js:82 | <code>'step-fwd'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 8 | js/player.js:83 | <code>'stopwatch'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 9 | js/player.js:84 | <code>'chat'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 10 | js/player.js:85 | <code>'pointer'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 11 | js/player.js:86 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 12 | js/review.js:18 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 13 | js/review.js:21 | <code>'list'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 14 | js/review.js:23 | <code>'proposal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 15 | js/view.js:239 | <code>'chev-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 16 | js/view.js:263, js/view.js:270 | <code>'page'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 17 | js/view.js:271, js/view.js:305 | <code>'eye'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 18 | js/view.js:272, js/view.js:309 | <code>'verified'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 19 | js/view.js:275, js/view.js:284 | <code>'viewpoint'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 20 | js/view.js:284 | <code>'pin'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 21 | js/view.js:284, js/view.js:320, js/view.js:429 | <code>'digest'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 22 | js/view.js:285, js/view.js:334, js/view.js:402, js/view.js:433, js/view.js:437 | <code>'refused'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 23 | js/view.js:289, js/view.js:290, js/view.js:297, js/view.js:405 | <code>'pencil'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 24 | js/view.js:290, js/view.js:297, js/view.js:306, js/view.js:410 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 25 | js/view.js:297, js/view.js:310, js/view.js:406, js/view.js:429 | <code>'list'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 26 | js/view.js:297, js/view.js:429 | <code>'rows'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 27 | js/view.js:303, js/view.js:322, js/view.js:412, js/view.js:453 | <code>'info'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 28 | js/view.js:305 | <code>'eye-off'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 29 | js/view.js:307, js/view.js:319, js/view.js:334, js/view.js:402, js/view.js:405, js/view.js:437, js/view.js:439, js/view.js:441, js/view.js:461, js/view.js:462 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 30 | js/view.js:308, js/view.js:322, js/view.js:363, js/view.js:444 | <code>'publish'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 31 | js/view.js:319, js/view.js:444 | <code>'restoration'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 32 | js/view.js:320 | <code>'receipt'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 33 | js/view.js:338, js/view.js:412, js/view.js:457 | <code>'route'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 34 | js/view.js:346, js/view.js:347 | <code>'braces'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 35 | js/view.js:358, js/view.js:444, js/view.js:452 | <code>'sparkle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 36 | js/view.js:379 | <code>'inspect'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 37 | js/view.js:379, js/view.js:452 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 38 | js/view.js:395 | <code>'check-ask'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 39 | js/view.js:402, js/view.js:409, js/view.js:437 | <code>'fixture'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 40 | js/view.js:407, js/view.js:429 | <code>'meaning'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 41 | js/view.js:408 | <code>'link'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 42 | js/view.js:412 | <code>'checklist'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 43 | js/view.js:412 | <code>'contract'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 44 | js/view.js:433, js/view.js:453 | <code>'arrow-up'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 45 | js/view.js:440 | <code>'proposal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 46 | js/view.js:444 | <code>'assembly'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 47 | designs/circuit-maintenance/styles/circuit.css:105 | <code>.part { cursor: pointer; outline: none; transition: opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s) | style |
| 48 | designs/circuit-maintenance/styles/circuit.css:106 | <code>.part .box { fill: var(--part); stroke: var(--tone); stroke-width: 1.3; transition: stroke 0.25s, fill 0.25s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s,0.2s) | style |
| 49 | designs/circuit-maintenance/styles/circuit.css:1157 | <code>@media (max-width: 900px) { .lk-reveal { grid-template-columns: 1fr; } .lk-arrow { padding-top: 0; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 50 | designs/circuit-maintenance/styles/circuit.css:1164 | <code>@media (max-width: 900px) { .lk-file { grid-template-columns: 1fr; } .lk-outline { position: static; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 51 | designs/circuit-maintenance/styles/circuit.css:1173 | <code>.split-handle { position: absolute; z-index: 30; background: transparent; touch-action: none; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 52 | designs/circuit-maintenance/styles/circuit.css:1202 | <code>.ghost.is-agent path { fill: var(--violet, #a78bfa); stroke: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 53 | designs/circuit-maintenance/styles/circuit.css:1203 | <code>.ghost.is-agent::after { content: "agent"; position: absolute; left: 20px; top: 18px; font: 600 10px/1 system-ui; padding: 2px 5px; border-radius: 6px; background: var(--violet, #a78bfa); color: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 54 | designs/circuit-maintenance/styles/circuit.css:1213 | <code>.rp-go rect { fill: color-mix(in srgb, var(--violet, #a78bfa) 22%, transparent); stroke: var(--violet, #a78bfa); cursor: pointer; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 55 | designs/circuit-maintenance/styles/circuit.css:1215 | <code>.rp-card-h { display: flex; align-items: center; gap: 8px; } .rp-card-h .ic { width: 20px; height: 20px; color: var(--violet, #a78bfa); } .rp-card-h small { color: var(--ink3); margin-left: auto; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 56 | designs/circuit-maintenance/styles/circuit.css:1222 | <code>.pl-key { position: fixed; z-index: 10000; padding: 3px 8px; border: 1px solid var(--line); border-bottom-width: 3px; border-radius: 6px; background: var(--panel); color: var(--ink); font: 600 12px "JetBrains Mono", Consolas, monospace; box-shadow: 0 4px 14px rgba(0, 0, 0, .35); pointer-events: none; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 57 | designs/circuit-maintenance/styles/circuit.css:137 | <code>.part .mark .gl { color: #fff; stroke-width: 3; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 58 | designs/circuit-maintenance/styles/circuit.css:144 | <code>.badge text { fill: #fff !important; font-weight: 800; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 59 | designs/circuit-maintenance/styles/circuit.css:174 | <code>.chip-box { fill: var(--panel); stroke: color-mix(in srgb, var(--tone) 55%, var(--line2)); stroke-width: 2; transition: filter 0.2s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 60 | designs/circuit-maintenance/styles/circuit.css:217 | <code>.pop { position: absolute; left: 0; bottom: calc(100% + 8px); z-index: 30; width: max(100%, 320px); padding: 11px 13px; border-radius: 11px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); display: none; gap: 4px; font-size: 12.5px; color: var(--ink2); text-align: left; font-weight: 400; pointer-events: none; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 61 | designs/circuit-maintenance/styles/circuit.css:229 | <code>.act.primary { background: var(--accent); border-color: var(--accent); color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 62 | designs/circuit-maintenance/styles/circuit.css:230 | <code>.act.primary .ic { color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 63 | designs/circuit-maintenance/styles/circuit.css:231 | <code>.act.primary:hover:not(:disabled) { background: color-mix(in srgb, var(--accent) 88%, #fff); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 64 | designs/circuit-maintenance/styles/circuit.css:232 | <code>.act.danger, .act.primary.danger { background: var(--red); border-color: var(--red); color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 65 | designs/circuit-maintenance/styles/circuit.css:253 | <code>.ca-code, .ca-json, .ca-paint, .ca-edit-paint { --text: var(--ink); --muted: #8a8f98; --muted-2: #6c7078; --line-2: rgba(255,255,255,0.14); --accent-2: #8b93f0; --accent-3: #9aa0ff; --accent-light: #b9bfff; --accent-dark: #2a2f6b; --gold: #e2b53e; --green: #4ec9a0; --orchid: #d08bf0; --danger: #ff8f8f; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 66 | designs/circuit-maintenance/styles/circuit.css:254 | <code>[data-theme="light"] :is(.ca-code, .ca-json, .ca-paint, .ca-edit-paint) { --muted: #566176; --muted-2: #6f7889; --line-2: rgba(15,23,42,.2); --accent-2: #4b53c4; --accent-3: #5a62d6; --accent-light: #3a42b0; --accent-dark: #e6e7fa; --gold: #8a6100; --green: #0f7a58; --orchid: #8a3fa8; --danger: #b4312a; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 67 | designs/circuit-maintenance/styles/circuit.css:342 | <code>.strip.is-playing li { opacity: 0.25; transition: opacity 0.2s; } .strip.is-playing li.is-shown { opacity: 1; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 68 | designs/circuit-maintenance/styles/circuit.css:345 | <code>.toast { position: fixed; top: 112px; left: 50%; transform: translateX(-50%); z-index: 60; display: flex; gap: 9px; align-items: center; padding: 11px 16px; border-radius: 12px; background: var(--panel2); border: 1px solid color-mix(in srgb, var(--green) 50%, var(--line)); box-shadow: var(--shadow); animation: toast 4.5s ease forwards; }</code> | 5 | designs/tokens.json shared z-index token (60) | style |
| 69 | designs/circuit-maintenance/styles/circuit.css:350 | <code>.pop-float { position: fixed; z-index: 70; max-width: 380px; padding: 11px 13px; border-radius: 12px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); font-size: 12.5px; pointer-events: none; display: grid; gap: 6px; }</code> | 5 | designs/tokens.json shared z-index token (70) | style |
| 70 | designs/circuit-maintenance/styles/circuit.css:364 | <code>.player { position: fixed; left: 0; right: 0; bottom: 0; z-index: 80; height: var(--player-h, 128px); overflow: auto; display: grid; grid-template-rows: auto 1fr auto; background: color-mix(in srgb, var(--bg2) 94%, transparent); border-top: 1px solid var(--line2); backdrop-filter: blur(8px); }</code> | 5 | designs/tokens.json shared z-index token (80) | style |
| 71 | designs/circuit-maintenance/styles/circuit.css:384 | <code>.pl-b.big { height: 38px; min-width: 46px; background: var(--gold); border-color: var(--gold); color: #1d1500; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 72 | designs/circuit-maintenance/styles/circuit.css:387 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3,.7,.2,1); filter: drop-shadow(0 2px 3px rgba(0,0,0,.5)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 73 | designs/circuit-maintenance/styles/circuit.css:387 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3,.7,.2,1); filter: drop-shadow(0 2px 3px rgba(0,0,0,.5)); }</code> | 5 | designs/tokens.json shared z-index token (90) | style |
| 74 | designs/circuit-maintenance/styles/circuit.css:389 | <code>.ghost path { fill: #fff; stroke: #111; stroke-width: 1.4; stroke-linejoin: round; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 75 | designs/circuit-maintenance/styles/circuit.css:390 | <code>.ripple { position: fixed; z-index: 89; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; border: 2px solid var(--gold); pointer-events: none; animation: ripple 0.55s ease-out forwards; }</code> | 5 | designs/tokens.json shared z-index token (89) | style |
| 76 | designs/circuit-maintenance/styles/circuit.css:396 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 77 | designs/circuit-maintenance/styles/circuit.css:396 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json shared z-index token (85) | style |
| 78 | designs/circuit-maintenance/styles/circuit.css:444 | <code>@media (max-width: 900px) {</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 79 | designs/circuit-maintenance/styles/circuit.css:467 | <code>.chip.is-off { opacity: 0.42; transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 80 | designs/circuit-maintenance/styles/circuit.css:515 | <code>@media (max-width: 900px) { .levels { grid-template-columns: 1fr; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 81 | designs/circuit-maintenance/styles/circuit.css:531 | <code>.mc-pip { cursor: pointer; --tone: var(--ink3); transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 82 | designs/circuit-maintenance/styles/circuit.css:533 | <code>.pip-box { fill: color-mix(in srgb, var(--tone) 9%, var(--part)); stroke: color-mix(in srgb, var(--tone) 55%, var(--line2)); stroke-width: 1.5; transition: stroke-width 0.2s, filter 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 83 | designs/circuit-maintenance/styles/circuit.css:541 | <code>.mc-dot { fill: color-mix(in srgb, var(--ink3) 50%, transparent); cursor: pointer; transition: opacity 0.2s, fill 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 84 | designs/circuit-maintenance/styles/circuit.css:58 | <code>.count { font-style: normal; font-size: 11px; font-weight: 700; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: var(--blue); color: #fff; white-space: nowrap; flex: none; display: inline-grid; place-items: center; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 85 | designs/circuit-maintenance/styles/circuit.css:59 | <code>.count.warn { background: var(--amber); color: #1b1200; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 86 | designs/circuit-maintenance/styles/circuit.css:607 | <code>.xp-go { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 38px; white-space: nowrap; flex: none; padding: 0 16px; border-radius: 10px; border: 0; background: var(--accent); color: #fff; font-weight: 600; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 87 | designs/circuit-maintenance/styles/circuit.css:650 | <code>.xp-run.is-playing .xp-end { opacity: 0.3; transition: opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s) | style |
| 88 | designs/circuit-maintenance/styles/circuit.css:834 | <code>.src-graph .tr-selection path { stroke: var(--blue); } .src-graph .tr-failure path, .src-graph .tr-cancellation path { stroke: var(--red); } .src-graph .tr-broadcast path, .src-graph .tr-join path { stroke: var(--violet, #a78bfa); } .src-graph .tr-recurrence path { stroke: var(--amber); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 89 | designs/circuit-maintenance/styles/circuit.css:852 | <code>.cs-needs .need.k-catalogue .ic { color: var(--blue); } .cs-needs .need.k-kernel .ic { color: var(--violet, #a78bfa); } .cs-needs .need.k-host .ic, .cs-needs .need.k-estate .ic { color: var(--amber); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 90 | designs/circuit-maintenance/styles/circuit.css:867 | <code>.sej-n.g-control &gt; .sej-at .ic { color: var(--red); } .sej-n.g-text &gt; .sej-at .ic, .sej-n.g-encode &gt; .sej-at .ic { color: var(--violet, #a78bfa); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 91 | designs/circuit-maintenance/styles/circuit.css:92 | <code>.w { fill: none; stroke: var(--line2); stroke-width: 1.5; transition: stroke 0.25s, opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s) | style |
| 92 | designs/circuit-maintenance/styles/circuit.css:98 | <code>.art-plate { fill: #f5f7fb; stroke: color-mix(in srgb, var(--line2) 80%, transparent); stroke-width: 1; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 93 | designs/circuit-maintenance/styles/circuit.css:99 | <code>.art-plate.p-dark { fill: #1c2534; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 94 | designs/language-foundry/styles/foundry.css:15 | <code>.lf-g .chip .pop { left: 0; right: auto; bottom: auto; top: calc(100% + 6px); width: 320px; z-index: 30; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 95 | designs/language-foundry/styles/foundry.css:151 | <code>.lf-app .tb:not(.icon-only):not(.seg-b): sets white-space to normal, and .tb holds its words as line (nowrap)</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 96 | designs/language-foundry/styles/foundry.css:46 | <code>.lf-frame { position: fixed; z-index: 2; border: 0; border-radius: 10px; background: var(--bg); }</code> | 5 | designs/tokens.json shared z-index token (2) | style |
| 97 | designs/language-foundry/styles/foundry.css:6 | <code>.lf-g .chip.icon-only: sets height to 24px, which .chip can't have: it holds its words as grow (its height follows its words, which wrap at whole words)</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 98 | designs/language-foundry/styles/foundry.css:62 | <code>.lf-edit: gives a box a fixed height (34px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 99 | designs/language-foundry/styles/foundry.css:73 | <code>.lf-canvas: gives a box a fixed max-height (var(--lf-most)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 100 | designs/language-foundry/styles/foundry.css:79 | <code>body.lf-expanded .lf-run .lf-reveal: gives a box a fixed max-height (45%), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 101 | designs/language-foundry/styles/foundry.css:86 | <code>body.lf-expanded .lf-run { position: fixed; z-index: 6; margin: 0; display: flex; flex-direction: column; gap: 10px; overflow: auto; border-radius: 0; background: var(--bg); box-shadow: 0 0 0 1px var(--line2); }</code> | 5 | designs/tokens.json shared z-index token (6) | style |

### run-analysis

| # | File:line | What is hardcoded (quote it) | Section | Where it belongs | Reaches the screen? |
|---:|---|---|---:|---|---|
| 1 | js/dock.js:48 | <code>'sparkle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 2 | js/dock.js:48 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 3 | js/review.js:36 | <code>'question'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 4 | js/review.js:39 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 5 | js/review.js:39 | <code>'pointer'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 6 | js/review.js:56 | <code>'brand'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 7 | js/review.js:56 | <code>'route'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 8 | js/review.js:56 | <code>'eye'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 9 | js/shell.js:100 | <code>'collapse'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 10 | js/shell.js:100 | <code>'expand'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 11 | js/shell.js:101 | <code>'restart'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 12 | js/shell.js:102 | <code>'desktop'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 13 | js/shell.js:102 | <code>'phone'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 14 | js/shell.js:105 | <code>'archive'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 15 | js/shell.js:105 | <code>'receipt'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 16 | js/shell.js:125 | <code>'fixture'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 17 | js/shell.js:146 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 18 | js/shell.js:146 | <code>'alert'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 19 | js/shell.js:150 | <code>'history'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 20 | js/shell.js:152 | <code>'undo'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 21 | js/shell.js:42 | <code>'canvas'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 22 | js/shell.js:42, js/shell.js:103 | <code>'panel-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 23 | js/shell.js:42, js/shell.js:99 | <code>'sidebar'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 24 | js/shell.js:62 | <code>'brand'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 25 | js/shell.js:63 | <code>'database'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 26 | js/shell.js:65 | <code>'user'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 27 | js/shell.js:69 | <code>'globe'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 28 | js/shell.js:70 | <code>'clock'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 29 | js/shell.js:71 | <code>'sparkle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 30 | js/shell.js:72, js/shell.js:136 | <code>'search'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 31 | js/shell.js:73 | <code>'eye'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 32 | js/shell.js:84 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 33 | js/shell.js:84, js/shell.js:152 | <code>'external'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 34 | js/shell.js:87 | <code>'plus'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 35 | js/ui.js:70 | <code>'funnel'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 36 | js/ui.js:70 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 37 | js/views/analyze.js:103 | <code>'step-fwd'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 38 | js/views/analyze.js:104 | <code>'measure'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 39 | js/views/analyze.js:107 | <code>'comparison'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 40 | js/views/analyze.js:108 | <code>'pointer'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 41 | js/views/analyze.js:54, js/views/analyze.js:107 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 42 | js/views/analyze.js:54, js/views/analyze.js:81 | <code>'funnel'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 43 | js/views/analyze.js:58, js/views/analyze.js:87, js/views/analyze.js:107 | <code>'rows'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 44 | js/views/analyze.js:70 | <code>'derive'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 45 | js/views/analyze.js:73 | <code>'braces'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 46 | js/views/analyze.js:73 | <code>'database'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 47 | js/views/claim.js:106, js/views/claim.js:107, js/views/claim.js:117, js/views/claim.js:118, js/views/claim.js:128 | <code>'arrow-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 48 | js/views/claim.js:106, js/views/claim.js:117, js/views/claim.js:128 | <code>'hourglass'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 49 | js/views/claim.js:108, js/views/claim.js:114, js/views/claim.js:119, js/views/claim.js:128 | <code>'lock'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 50 | js/views/claim.js:118, js/views/claim.js:128 | <code>'rows'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 51 | js/views/claim.js:120 | <code>'link'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 52 | js/views/claim.js:128 | <code>'signal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 53 | js/views/claim.js:128 | <code>'stop'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 54 | js/views/claim.js:19, js/views/claim.js:78 | <code>'database'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 55 | js/views/claim.js:36 | <code>'explanation'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 56 | js/views/claim.js:36, js/views/claim.js:128 | <code>'pin'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 57 | js/views/claim.js:37 | <code>'chat'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 58 | js/views/claim.js:59 | <code>'ledger'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 59 | js/views/claim.js:68 | <code>'timeline'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 60 | js/views/claim.js:68, js/views/claim.js:75 | <code>'route'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 61 | js/views/claim.js:74, js/views/claim.js:124 | <code>'verified'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 62 | js/views/claim.js:74, js/views/claim.js:124 | <code>'gap'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 63 | js/views/claim.js:75, js/views/claim.js:103, js/views/claim.js:107 | <code>'key'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 64 | js/views/claim.js:76 | <code>'uncertain'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 65 | js/views/claim.js:78 | <code>'braces'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 66 | js/views/claim.js:79 | <code>'relations'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 67 | js/views/compare.js:110 | <code>'plus'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 68 | js/views/compare.js:50 | <code>'comparison'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 69 | js/views/compare.js:80 | <code>'pin'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 70 | js/views/compare.js:80 | <code>'derive'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 71 | js/views/compare.js:80 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 72 | js/views/compare.js:80 | <code>'sliders'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 73 | js/views/compare.js:80 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 74 | js/views/compare.js:80 | <code>'measure'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 75 | js/views/compare.js:80, js/views/compare.js:91 | <code>'route'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 76 | js/views/compare.js:80, js/views/compare.js:91 | <code>'difference'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 77 | js/views/compare.js:81 | <code>'info'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 78 | js/views/compare.js:81 | <code>'alert'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 79 | js/views/explorer.js:100 | <code>'calendar'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 80 | js/views/explorer.js:115 | <code>'uncertain'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 81 | js/views/explorer.js:116, js/views/explorer.js:214 | <code>'alert'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 82 | js/views/explorer.js:145, js/views/explorer.js:251, js/views/explorer.js:296 | <code>'funnel'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 83 | js/views/explorer.js:146, js/views/explorer.js:260 | <code>'cube'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 84 | js/views/explorer.js:29 | <code>'user'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 85 | js/views/explorer.js:29, js/views/explorer.js:65 | <code>'history'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 86 | js/views/explorer.js:31, js/views/explorer.js:36, js/views/explorer.js:103 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 87 | js/views/explorer.js:31, js/views/explorer.js:64, js/views/explorer.js:143 | <code>'search'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 88 | js/views/explorer.js:38 | <code>'signal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 89 | js/views/explorer.js:38, js/views/explorer.js:76, js/views/explorer.js:78 | <code>'pin'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 90 | js/views/explorer.js:46, js/views/explorer.js:181, js/views/explorer.js:192 | <code>'chev-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 91 | js/views/explorer.js:46, js/views/explorer.js:52, js/views/explorer.js:72, js/views/explorer.js:192, js/views/explorer.js:204 | <code>'chev-down'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 92 | js/views/explorer.js:51, js/views/explorer.js:57 | <code>'minus'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 93 | js/views/explorer.js:51, js/views/explorer.js:57, js/views/explorer.js:218, js/views/explorer.js:259 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 94 | js/views/explorer.js:52 | <code>'arrow-up'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 95 | js/views/explorer.js:73 | <code>'arrow-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 96 | js/views/explorer.js:74, js/views/explorer.js:199 | <code>'restart'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 97 | js/views/explorer.js:79 | <code>'comparison'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 98 | js/views/explorer.js:80 | <code>'trend'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 99 | js/views/explorer.js:81 | <code>'download'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 100 | js/views/explorer.js:82 | <code>'database'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 101 | js/views/explorer.js:97, js/views/explorer.js:206, js/views/explorer.js:214 | <code>'clock'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 102 | js/views/inspector.js:104 | <code>'history'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 103 | js/views/inspector.js:115, js/views/inspector.js:116, js/views/inspector.js:124 | <code>'route'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 104 | js/views/inspector.js:116 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 105 | js/views/inspector.js:116 | <code>'explanation'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 106 | js/views/inspector.js:124 | <code>'difference'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 107 | js/views/inspector.js:134 | <code>'receipt'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 108 | js/views/inspector.js:134 | <code>'refresh'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 109 | js/views/inspector.js:142 | <code>'pointer'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 110 | js/views/inspector.js:22 | <code>'inspect'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 111 | js/views/inspector.js:22 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 112 | js/views/inspector.js:22 | <code>'panel-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 113 | js/views/inspector.js:26, js/views/inspector.js:82 | <code>'copy'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 114 | js/views/inspector.js:38, js/views/inspector.js:42, js/views/inspector.js:66, js/views/inspector.js:82 | <code>'rows'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 115 | js/views/inspector.js:52, js/views/inspector.js:87 | <code>'cube'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 116 | js/views/inspector.js:54, js/views/inspector.js:59 | <code>'gap'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 117 | js/views/inspector.js:60 | <code>'signal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 118 | js/views/inspector.js:72 | <code>'pin'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 119 | js/views/inspector.js:87 | <code>'blocks'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 120 | js/views/inspector.js:94 | <code>'link'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 121 | js/views/inspector.js:99 | <code>'chat'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 122 | js/views/inspector.js:99 | <code>'alert'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 123 | js/views/newrun.js:123 | <code>'admission'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 124 | js/views/newrun.js:124, js/views/newrun.js:141 | <code>'comparison'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 125 | js/views/newrun.js:34 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 126 | js/views/newrun.js:35, js/views/newrun.js:37 | <code>'cube'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 127 | js/views/newrun.js:36, js/views/newrun.js:115 | <code>'search'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 128 | js/views/newrun.js:38 | <code>'download'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 129 | js/views/newrun.js:38, js/views/newrun.js:40, js/views/newrun.js:64, js/views/newrun.js:86 | <code>'rows'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 130 | js/views/newrun.js:43 | <code>'input-mark'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 131 | js/views/newrun.js:44 | <code>'alert'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 132 | js/views/newrun.js:46 | <code>'sliders'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 133 | js/views/newrun.js:53 | <code>'plug'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 134 | js/views/newrun.js:57 | <code>'envelope'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 135 | js/views/newrun.js:86 | <code>'fixture'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 136 | js/views/newrun.js:86, js/views/newrun.js:92, js/views/newrun.js:132 | <code>'flask'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 137 | js/views/newrun.js:88, js/views/newrun.js:104 | <code>'replay'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 138 | js/views/newrun.js:88, js/views/newrun.js:141 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 139 | js/views/newrun.js:89 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 140 | js/views/newrun.js:89 | <code>'minus'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 141 | js/views/newrun.js:90 | <code>'plus'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 142 | js/views/newrun.js:91 | <code>'archive'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 143 | js/views/object.js:19 | <code>'alert'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 144 | js/views/object.js:28, js/views/object.js:60 | <code>'cube'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 145 | js/views/object.js:32, js/views/object.js:44 | <code>'database'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 146 | js/views/object.js:33 | <code>'copy'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 147 | js/views/object.js:34, js/views/object.js:39 | <code>'rows'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 148 | js/views/object.js:35, js/views/object.js:41 | <code>'info'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 149 | js/views/package.js:16, js/views/package.js:22 | <code>'alert'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 150 | js/views/package.js:19 | <code>'receipt'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 151 | js/views/package.js:21 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 152 | js/views/package.js:21, js/views/package.js:23, js/views/package.js:26 | <code>'rows'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 153 | js/views/package.js:22 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 154 | js/views/package.js:28 | <code>'explanation'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 155 | js/views/package.js:28 | <code>'route'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 156 | js/views/package.js:32 | <code>'database'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 157 | js/views/package.js:47 | <code>'archive'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 158 | js/views/package.js:48 | <code>'refresh'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 159 | js/views/package.js:48 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 160 | js/views/package.js:49 | <code>'difference'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 161 | js/views/run.js:101 | <code>'explanation'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 162 | js/views/run.js:102 | <code>'comparison'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 163 | js/views/run.js:103 | <code>'trend'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 164 | js/views/run.js:104, js/views/run.js:131, js/views/run.js:182 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 165 | js/views/run.js:105, js/views/run.js:421 | <code>'database'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 166 | js/views/run.js:106 | <code>'external'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 167 | js/views/run.js:119 | <code>'resume'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 168 | js/views/run.js:122 | <code>'signal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 169 | js/views/run.js:122, js/views/run.js:132 | <code>'signal-off'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 170 | js/views/run.js:131, js/views/run.js:396 | <code>'pin'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 171 | js/views/run.js:132 | <code>'refresh'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 172 | js/views/run.js:153, js/views/run.js:186, js/views/run.js:262, js/views/run.js:357, js/views/run.js:396 | <code>'gap'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 173 | js/views/run.js:153, js/views/run.js:276, js/views/run.js:323, js/views/run.js:410, js/views/run.js:421 | <code>'rows'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 174 | js/views/run.js:155, js/views/run.js:201, js/views/run.js:332 | <code>'chev-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 175 | js/views/run.js:180 | <code>'restart'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 176 | js/views/run.js:181 | <code>'step-back'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 177 | js/views/run.js:182 | <code>'pause'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 178 | js/views/run.js:183, js/views/run.js:357 | <code>'step-fwd'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 179 | js/views/run.js:184 | <code>'redo'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 180 | js/views/run.js:185 | <code>'refused'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 181 | js/views/run.js:201, js/views/run.js:202, js/views/run.js:266, js/views/run.js:350, js/views/run.js:381 | <code>'nest'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 182 | js/views/run.js:206 | <code>'decl-gone'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 183 | js/views/run.js:224 | <code>'fit'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 184 | js/views/run.js:224 | <code>'zoom-in'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 185 | js/views/run.js:224 | <code>'zoom-out'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 186 | js/views/run.js:224 | <code>'expand'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 187 | js/views/run.js:229, js/views/run.js:350 | <code>'parallel'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 188 | js/views/run.js:230 | <code>'uncertain'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 189 | js/views/run.js:246 | <code>'pointer'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 190 | js/views/run.js:261 | <code>'inspector'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 191 | js/views/run.js:290 | <code>'inspect'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 192 | js/views/run.js:290 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 193 | js/views/run.js:359 | <code>'hourglass'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 194 | js/views/run.js:382 | <code>'relations'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 195 | js/views/run.js:409 | <code>'envelope'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 196 | js/views/run.js:411 | <code>'receipt'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 197 | js/views/run.js:434 | <code>'alert'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 198 | js/views/run.js:56 | <code>'search'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 199 | js/views/run.js:68 | <code>'link'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 200 | js/views/run.js:70 | <code>'stop'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 201 | js/views/run.js:88 | <code>'copy'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 202 | js/views/run.js:88, js/views/run.js:201, js/views/run.js:347, js/views/run.js:350, js/views/run.js:374 | <code>'route'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 203 | js/views/session.js:39 | <code>'chat'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 204 | js/views/session.js:41 | <code>'history'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 205 | js/views/session.js:42 | <code>'explanation'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 206 | js/views/session.js:43, js/views/session.js:53 | <code>'blocks'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 207 | js/views/session.js:48 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 208 | js/views/session.js:48 | <code>'chev-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 209 | js/views/session.js:55, js/views/session.js:92 | <code>'input-mark'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 210 | js/views/session.js:56 | <code>'cube'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 211 | js/views/session.js:58, js/views/session.js:93 | <code>'alert'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 212 | js/views/session.js:59 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 213 | js/views/session.js:65, js/views/session.js:92 | <code>'info'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 214 | js/views/session.js:94 | <code>'replay'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 215 | js/views/sql.js:115 | <code>'stop'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 216 | js/views/sql.js:153 | <code>'rows'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 217 | js/views/sql.js:153 | <code>'calc'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 218 | js/views/sql.js:160 | <code>'arrow-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 219 | js/views/sql.js:162 | <code>'plus'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 220 | js/views/sql.js:28 | <code>'database'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 221 | js/views/sql.js:29, js/views/sql.js:93 | <code>'link'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 222 | js/views/sql.js:30 | <code>'lock'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 223 | js/views/sql.js:33 | <code>'hourglass'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 224 | js/views/sql.js:33 | <code>'signal'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 225 | js/views/sql.js:34 | <code>'undo'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 226 | js/views/sql.js:39, js/views/sql.js:146 | <code>'relations'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 227 | js/views/sql.js:39, js/views/sql.js:161 | <code>'braces'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 228 | js/views/sql.js:40 | <code>'pointer'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 229 | js/views/sql.js:40 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 230 | js/views/sql.js:41 | <code>'pencil'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 231 | js/views/sql.js:44 | <code>'outline'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 232 | js/views/sql.js:45, js/views/sql.js:76 | <code>'ask'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 233 | js/views/sql.js:93 | <code>'pin'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 234 | js/views/sql.js:93 | <code>'copy'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 235 | js/views/sql.js:93 | <code>'download'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 236 | js/views/sql.js:97 | <code>'route'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 237 | js/views/sqlagent.js:100 | <code>'search'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 238 | js/views/sqlagent.js:19, js/views/sqlagent.js:30 | <code>'ask'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 239 | js/views/sqlagent.js:20 | <code>'plus'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 240 | js/views/sqlagent.js:20 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 241 | js/views/sqlagent.js:22 | <code>'info'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 242 | js/views/sqlagent.js:32, js/views/sqlagent.js:44 | <code>'alert'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 243 | js/views/sqlagent.js:36 | <code>'chat'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 244 | js/views/sqlagent.js:42 | <code>'user'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 245 | js/views/sqlagent.js:55 | <code>'verified'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 246 | js/views/sqlagent.js:56 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 247 | js/views/sqlagent.js:56 | <code>'pencil'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 248 | js/views/sqlagent.js:57 | <code>'refused'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 249 | js/views/sqlagent.js:68 | <code>'loop'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 250 | js/views/sqlagent.js:69, js/views/sqlagent.js:80 | <code>'undo'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 251 | js/views/sqlagent.js:70 | <code>'sparkle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 252 | js/views/sqlagent.js:76 | <code>'braces'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 253 | js/views/sqlagent.js:77 | <code>'hourglass'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 254 | js/views/sqlagent.js:97 | <code>'catalog'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 255 | js/views/tree.js:19 | <code>'chev-down'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 256 | js/views/tree.js:19 | <code>'chev-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 257 | js/views/tree.js:39 | <code>'search'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 258 | js/views/tree.js:50 | <code>'domain'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 259 | js/views/tree.js:52 | <code>'refresh'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 260 | scripts/bundle.mjs:74 | <code>'wand'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 261 | designs/circuit-maintenance/styles/circuit.css:105 | <code>.part { cursor: pointer; outline: none; transition: opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s) | style |
| 262 | designs/circuit-maintenance/styles/circuit.css:106 | <code>.part .box { fill: var(--part); stroke: var(--tone); stroke-width: 1.3; transition: stroke 0.25s, fill 0.25s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s,0.2s) | style |
| 263 | designs/circuit-maintenance/styles/circuit.css:1157 | <code>@media (max-width: 900px) { .lk-reveal { grid-template-columns: 1fr; } .lk-arrow { padding-top: 0; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 264 | designs/circuit-maintenance/styles/circuit.css:1164 | <code>@media (max-width: 900px) { .lk-file { grid-template-columns: 1fr; } .lk-outline { position: static; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 265 | designs/circuit-maintenance/styles/circuit.css:1173 | <code>.split-handle { position: absolute; z-index: 30; background: transparent; touch-action: none; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 266 | designs/circuit-maintenance/styles/circuit.css:1202 | <code>.ghost.is-agent path { fill: var(--violet, #a78bfa); stroke: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 267 | designs/circuit-maintenance/styles/circuit.css:1203 | <code>.ghost.is-agent::after { content: "agent"; position: absolute; left: 20px; top: 18px; font: 600 10px/1 system-ui; padding: 2px 5px; border-radius: 6px; background: var(--violet, #a78bfa); color: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 268 | designs/circuit-maintenance/styles/circuit.css:1213 | <code>.rp-go rect { fill: color-mix(in srgb, var(--violet, #a78bfa) 22%, transparent); stroke: var(--violet, #a78bfa); cursor: pointer; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 269 | designs/circuit-maintenance/styles/circuit.css:1215 | <code>.rp-card-h { display: flex; align-items: center; gap: 8px; } .rp-card-h .ic { width: 20px; height: 20px; color: var(--violet, #a78bfa); } .rp-card-h small { color: var(--ink3); margin-left: auto; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 270 | designs/circuit-maintenance/styles/circuit.css:1222 | <code>.pl-key { position: fixed; z-index: 10000; padding: 3px 8px; border: 1px solid var(--line); border-bottom-width: 3px; border-radius: 6px; background: var(--panel); color: var(--ink); font: 600 12px "JetBrains Mono", Consolas, monospace; box-shadow: 0 4px 14px rgba(0, 0, 0, .35); pointer-events: none; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 271 | designs/circuit-maintenance/styles/circuit.css:137 | <code>.part .mark .gl { color: #fff; stroke-width: 3; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 272 | designs/circuit-maintenance/styles/circuit.css:144 | <code>.badge text { fill: #fff !important; font-weight: 800; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 273 | designs/circuit-maintenance/styles/circuit.css:174 | <code>.chip-box { fill: var(--panel); stroke: color-mix(in srgb, var(--tone) 55%, var(--line2)); stroke-width: 2; transition: filter 0.2s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 274 | designs/circuit-maintenance/styles/circuit.css:217 | <code>.pop { position: absolute; left: 0; bottom: calc(100% + 8px); z-index: 30; width: max(100%, 320px); padding: 11px 13px; border-radius: 11px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); display: none; gap: 4px; font-size: 12.5px; color: var(--ink2); text-align: left; font-weight: 400; pointer-events: none; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 275 | designs/circuit-maintenance/styles/circuit.css:229 | <code>.act.primary { background: var(--accent); border-color: var(--accent); color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 276 | designs/circuit-maintenance/styles/circuit.css:230 | <code>.act.primary .ic { color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 277 | designs/circuit-maintenance/styles/circuit.css:231 | <code>.act.primary:hover:not(:disabled) { background: color-mix(in srgb, var(--accent) 88%, #fff); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 278 | designs/circuit-maintenance/styles/circuit.css:232 | <code>.act.danger, .act.primary.danger { background: var(--red); border-color: var(--red); color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 279 | designs/circuit-maintenance/styles/circuit.css:253 | <code>.ca-code, .ca-json, .ca-paint, .ca-edit-paint { --text: var(--ink); --muted: #8a8f98; --muted-2: #6c7078; --line-2: rgba(255,255,255,0.14); --accent-2: #8b93f0; --accent-3: #9aa0ff; --accent-light: #b9bfff; --accent-dark: #2a2f6b; --gold: #e2b53e; --green: #4ec9a0; --orchid: #d08bf0; --danger: #ff8f8f; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 280 | designs/circuit-maintenance/styles/circuit.css:254 | <code>[data-theme="light"] :is(.ca-code, .ca-json, .ca-paint, .ca-edit-paint) { --muted: #566176; --muted-2: #6f7889; --line-2: rgba(15,23,42,.2); --accent-2: #4b53c4; --accent-3: #5a62d6; --accent-light: #3a42b0; --accent-dark: #e6e7fa; --gold: #8a6100; --green: #0f7a58; --orchid: #8a3fa8; --danger: #b4312a; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 281 | designs/circuit-maintenance/styles/circuit.css:342 | <code>.strip.is-playing li { opacity: 0.25; transition: opacity 0.2s; } .strip.is-playing li.is-shown { opacity: 1; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 282 | designs/circuit-maintenance/styles/circuit.css:345 | <code>.toast { position: fixed; top: 112px; left: 50%; transform: translateX(-50%); z-index: 60; display: flex; gap: 9px; align-items: center; padding: 11px 16px; border-radius: 12px; background: var(--panel2); border: 1px solid color-mix(in srgb, var(--green) 50%, var(--line)); box-shadow: var(--shadow); animation: toast 4.5s ease forwards; }</code> | 5 | designs/tokens.json shared z-index token (60) | style |
| 283 | designs/circuit-maintenance/styles/circuit.css:350 | <code>.pop-float { position: fixed; z-index: 70; max-width: 380px; padding: 11px 13px; border-radius: 12px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); font-size: 12.5px; pointer-events: none; display: grid; gap: 6px; }</code> | 5 | designs/tokens.json shared z-index token (70) | style |
| 284 | designs/circuit-maintenance/styles/circuit.css:364 | <code>.player { position: fixed; left: 0; right: 0; bottom: 0; z-index: 80; height: var(--player-h, 128px); overflow: auto; display: grid; grid-template-rows: auto 1fr auto; background: color-mix(in srgb, var(--bg2) 94%, transparent); border-top: 1px solid var(--line2); backdrop-filter: blur(8px); }</code> | 5 | designs/tokens.json shared z-index token (80) | style |
| 285 | designs/circuit-maintenance/styles/circuit.css:384 | <code>.pl-b.big { height: 38px; min-width: 46px; background: var(--gold); border-color: var(--gold); color: #1d1500; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 286 | designs/circuit-maintenance/styles/circuit.css:387 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3,.7,.2,1); filter: drop-shadow(0 2px 3px rgba(0,0,0,.5)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 287 | designs/circuit-maintenance/styles/circuit.css:387 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3,.7,.2,1); filter: drop-shadow(0 2px 3px rgba(0,0,0,.5)); }</code> | 5 | designs/tokens.json shared z-index token (90) | style |
| 288 | designs/circuit-maintenance/styles/circuit.css:389 | <code>.ghost path { fill: #fff; stroke: #111; stroke-width: 1.4; stroke-linejoin: round; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 289 | designs/circuit-maintenance/styles/circuit.css:390 | <code>.ripple { position: fixed; z-index: 89; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; border: 2px solid var(--gold); pointer-events: none; animation: ripple 0.55s ease-out forwards; }</code> | 5 | designs/tokens.json shared z-index token (89) | style |
| 290 | designs/circuit-maintenance/styles/circuit.css:396 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 291 | designs/circuit-maintenance/styles/circuit.css:396 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json shared z-index token (85) | style |
| 292 | designs/circuit-maintenance/styles/circuit.css:444 | <code>@media (max-width: 900px) {</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 293 | designs/circuit-maintenance/styles/circuit.css:467 | <code>.chip.is-off { opacity: 0.42; transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 294 | designs/circuit-maintenance/styles/circuit.css:515 | <code>@media (max-width: 900px) { .levels { grid-template-columns: 1fr; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 295 | designs/circuit-maintenance/styles/circuit.css:531 | <code>.mc-pip { cursor: pointer; --tone: var(--ink3); transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 296 | designs/circuit-maintenance/styles/circuit.css:533 | <code>.pip-box { fill: color-mix(in srgb, var(--tone) 9%, var(--part)); stroke: color-mix(in srgb, var(--tone) 55%, var(--line2)); stroke-width: 1.5; transition: stroke-width 0.2s, filter 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 297 | designs/circuit-maintenance/styles/circuit.css:541 | <code>.mc-dot { fill: color-mix(in srgb, var(--ink3) 50%, transparent); cursor: pointer; transition: opacity 0.2s, fill 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 298 | designs/circuit-maintenance/styles/circuit.css:58 | <code>.count { font-style: normal; font-size: 11px; font-weight: 700; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: var(--blue); color: #fff; white-space: nowrap; flex: none; display: inline-grid; place-items: center; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 299 | designs/circuit-maintenance/styles/circuit.css:59 | <code>.count.warn { background: var(--amber); color: #1b1200; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 300 | designs/circuit-maintenance/styles/circuit.css:607 | <code>.xp-go { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 38px; white-space: nowrap; flex: none; padding: 0 16px; border-radius: 10px; border: 0; background: var(--accent); color: #fff; font-weight: 600; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 301 | designs/circuit-maintenance/styles/circuit.css:650 | <code>.xp-run.is-playing .xp-end { opacity: 0.3; transition: opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s) | style |
| 302 | designs/circuit-maintenance/styles/circuit.css:834 | <code>.src-graph .tr-selection path { stroke: var(--blue); } .src-graph .tr-failure path, .src-graph .tr-cancellation path { stroke: var(--red); } .src-graph .tr-broadcast path, .src-graph .tr-join path { stroke: var(--violet, #a78bfa); } .src-graph .tr-recurrence path { stroke: var(--amber); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 303 | designs/circuit-maintenance/styles/circuit.css:852 | <code>.cs-needs .need.k-catalogue .ic { color: var(--blue); } .cs-needs .need.k-kernel .ic { color: var(--violet, #a78bfa); } .cs-needs .need.k-host .ic, .cs-needs .need.k-estate .ic { color: var(--amber); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 304 | designs/circuit-maintenance/styles/circuit.css:867 | <code>.sej-n.g-control &gt; .sej-at .ic { color: var(--red); } .sej-n.g-text &gt; .sej-at .ic, .sej-n.g-encode &gt; .sej-at .ic { color: var(--violet, #a78bfa); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 305 | designs/circuit-maintenance/styles/circuit.css:92 | <code>.w { fill: none; stroke: var(--line2); stroke-width: 1.5; transition: stroke 0.25s, opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s) | style |
| 306 | designs/circuit-maintenance/styles/circuit.css:98 | <code>.art-plate { fill: #f5f7fb; stroke: color-mix(in srgb, var(--line2) 80%, transparent); stroke-width: 1; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 307 | designs/circuit-maintenance/styles/circuit.css:99 | <code>.art-plate.p-dark { fill: #1c2534; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 308 | designs/run-analysis/styles/run-analysis.css:101 | <code>.ra .cb-sep: gives a box a fixed height (18px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 309 | designs/run-analysis/styles/run-analysis.css:112 | <code>.ra .splitter.h: gives a box a fixed height (5px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 310 | designs/run-analysis/styles/run-analysis.css:129 | <code>.ra .pal-list: gives a box a fixed max-height (380px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 311 | designs/run-analysis/styles/run-analysis.css:129 | <code>.ra .palette-back { position: fixed; inset: 0; z-index: 50; background: rgba(0, 0, 0, 0.35); display: grid; justify-items: center; align-items: start; padding-top: 90px; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 312 | designs/run-analysis/styles/run-analysis.css:138 | <code>.ra .toast { position: fixed; top: auto; bottom: 40px; left: 50%; transform: translateX(-50%); z-index: 60; display: flex; gap: 9px; align-items: center; padding: 9px 14px; border-radius: 10px; background: var(--panel2); border: 1px solid color-mix(in srgb, var(--tone) 50%, var(--line2)); box-shadow: var(--shadow); max-width: 720px; }</code> | 5 | designs/tokens.json shared z-index token (60) | style |
| 313 | designs/run-analysis/styles/run-analysis.css:144 | <code>.ra .tn-h .tw: gives a box a fixed height (12px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 314 | designs/run-analysis/styles/run-analysis.css:162 | <code>.ra .grid th { position: sticky; top: 0; z-index: 2; background: var(--panel); color: var(--ink2); font-weight: 600; text-align: left; padding: 0 8px; height: 28px; border-bottom: 1px solid var(--line2); white-space: nowrap; font-size: 11.5px; }</code> | 5 | designs/tokens.json shared z-index token (2) | style |
| 315 | designs/run-analysis/styles/run-analysis.css:177 | <code>.ra .jv: gives a box a fixed max-height (340px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 316 | designs/run-analysis/styles/run-analysis.css:199 | <code>.ra .when-b: gives a box a fixed height (26px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 317 | designs/run-analysis/styles/run-analysis.css:208 | <code>.ra .dtp { position: absolute; top: calc(100% + 6px); left: 0; z-index: 40; width: max-content; background: var(--panel2); border: 1px solid var(--line2); border-radius: 12px; box-shadow: var(--shadow); color: var(--ink); font-size: 12.5px; }</code> | 5 | designs/tokens.json shared z-index token (40) | style |
| 318 | designs/run-analysis/styles/run-analysis.css:217 | <code>.ra .dtp-d: gives a box a fixed height (34px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 319 | designs/run-analysis/styles/run-analysis.css:224 | <code>.ra .dtp-n: gives a box a fixed height (3px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 320 | designs/run-analysis/styles/run-analysis.css:227 | <code>.ra .dtp-m: gives a box a fixed height (38px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 321 | designs/run-analysis/styles/run-analysis.css:228 | <code>.ra .dtp-d.from, .ra .dtp-d.to { background: var(--blue); color: #fff; font-weight: 700; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 322 | designs/run-analysis/styles/run-analysis.css:230 | <code>.ra .dtp-d.from .dtp-n, .ra .dtp-d.to .dtp-n { background: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 323 | designs/run-analysis/styles/run-analysis.css:240 | <code>.ra .dtp-step: gives a box a fixed height (16px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 324 | designs/run-analysis/styles/run-analysis.css:254 | <code>.ra .sug: gives a box a fixed max-height (420px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 325 | designs/run-analysis/styles/run-analysis.css:259 | <code>.ra .sug { position: absolute; top: calc(100% + 4px); right: 0; width: max(100%, 540px); z-index: 40; background: var(--panel2); border: 1px solid var(--line2); border-radius: 10px; box-shadow: var(--shadow); padding: 4px; display: grid; max-height: 420px; overflow: auto; color: var(--ink); }</code> | 5 | designs/tokens.json shared z-index token (40) | style |
| 326 | designs/run-analysis/styles/run-analysis.css:294 | <code>.ra .ex-foot { display: flex; gap: 8px; align-items: center; padding: 8px 12px; border-top: 1px solid var(--line); background: var(--bg2); position: sticky; bottom: 0; z-index: 3; flex-wrap: wrap; }</code> | 5 | designs/tokens.json shared z-index token (3) | style |
| 327 | designs/run-analysis/styles/run-analysis.css:3 | <code>.ra: gives a box a fixed height (100vh), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 328 | designs/run-analysis/styles/run-analysis.css:312 | <code>.ra .ms-b: gives a box a fixed height (100%), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 329 | designs/run-analysis/styles/run-analysis.css:324 | <code>.ra .ri-tl &gt; svg.tl: gives a box a fixed height (48px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 330 | designs/run-analysis/styles/run-analysis.css:338 | <code>.ra .cx: gives a box a fixed height (var(--cx-h)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 331 | designs/run-analysis/styles/run-analysis.css:350 | <code>.ra .cx-canvas .cam { position: absolute; right: 10px; top: 10px; display: flex; gap: 4px; z-index: 3; }</code> | 5 | designs/tokens.json shared z-index token (3) | style |
| 332 | designs/run-analysis/styles/run-analysis.css:377 | <code>.ra .wt: gives a box a fixed height (14px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 333 | designs/run-analysis/styles/run-analysis.css:385 | <code>.ra .tax: gives a box a fixed height (16px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 334 | designs/run-analysis/styles/run-analysis.css:388 | <code>.ra .ri .grid-wrap: gives a box a fixed max-height (560px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 335 | designs/run-analysis/styles/run-analysis.css:395 | <code>.ra .sq: gives a box a fixed height (100%), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 336 | designs/run-analysis/styles/run-analysis.css:415 | <code>.ra .rset .grid-wrap: gives a box a fixed max-height (320px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 337 | designs/run-analysis/styles/run-analysis.css:44 | <code>.ra .ck-b: gives a box a fixed height (18px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 338 | designs/run-analysis/styles/run-analysis.css:491 | <code>.ra .cmp .grid-wrap: gives a box a fixed max-height (44vh), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 339 | designs/run-analysis/styles/run-analysis.css:497 | <code>.ra .cmp .grid-wrap thead th { position: sticky; top: 0; z-index: 1; background: var(--panel); }</code> | 5 | designs/tokens.json shared z-index token (1) | style |
| 340 | designs/run-analysis/styles/run-analysis.css:5 | <code>body.has-player .ra: gives a box a fixed height (calc(100vh - var(--player-h, 128px))), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 341 | designs/run-analysis/styles/run-analysis.css:51 | <code>.ra .ck-b.on { background: var(--blue); border-color: var(--blue); color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 342 | designs/run-analysis/styles/run-analysis.css:553 | <code>.ra .nr-circuit: gives a box a fixed height (var(--nr-circuit)), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 343 | designs/run-analysis/styles/run-analysis.css:607 | <code>.ra .obj &gt; .jv: gives a box a fixed max-height (200px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 344 | designs/run-analysis/styles/run-analysis.css:616 | <code>.ra .insp-b .jv: gives a box a fixed max-height (420px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 345 | designs/run-analysis/styles/run-analysis.css:616 | <code>.ra .insp-h { display: flex; gap: 6px; align-items: center; padding: 6px 10px; border-bottom: 1px solid var(--line); position: sticky; top: 0; background: var(--bg2); z-index: 2; }</code> | 5 | designs/tokens.json shared z-index token (2) | style |
| 346 | designs/run-analysis/styles/run-analysis.css:639 | <code>.pl-key { position: fixed; z-index: 91; left: 50%; bottom: calc(var(--player-h, 140px) + 22px); transform: translateX(-50%); display: flex; align-items: center; gap: 6px; padding: 10px 14px; border-radius: 12px; background: color-mix(in srgb, var(--bg2) 92%, transparent); border: 1px solid var(--line2); box-shadow: 0 10px 30px rgba(0,0,0,.35); pointer-events: none; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 347 | designs/run-analysis/styles/run-analysis.css:639 | <code>.pl-key { position: fixed; z-index: 91; left: 50%; bottom: calc(var(--player-h, 140px) + 22px); transform: translateX(-50%); display: flex; align-items: center; gap: 6px; padding: 10px 14px; border-radius: 12px; background: color-mix(in srgb, var(--bg2) 92%, transparent); border: 1px solid var(--line2); box-shadow: 0 10px 30px rgba(0,0,0,.35); pointer-events: none; }</code> | 5 | designs/tokens.json shared z-index token (91) | style |
| 348 | designs/run-analysis/styles/run-analysis.css:654 | <code>.ra .pkg-rows: gives a box a fixed max-height (38vh), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 349 | designs/run-analysis/styles/run-analysis.css:660 | <code>.ra .pkg-rows thead th { position: sticky; top: 0; z-index: 1; background: var(--panel); }</code> | 5 | designs/tokens.json shared z-index token (1) | style |
| 350 | designs/run-analysis/styles/run-analysis.css:751 | <code>@media (max-width: 1100px) { .ra .sq.with-agent { grid-template-columns: 1fr; grid-template-rows: auto minmax(0, 1fr) minmax(0, 1fr); } .ra .sq-agent { grid-column: 1; grid-row: 3; border-left: 0; border-top: 1px solid var(--line); } }</code> | 5 | designs/tokens.json shared breakpoint token (1100px) | style |
| 351 | designs/run-analysis/styles/run-analysis.css:752 | <code>.rv .shot .screen .ra: gives a box a fixed height (1000px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 352 | designs/run-analysis/styles/run-analysis.css:77 | <code>.ra .tab.on::before: gives a box a fixed height (2px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 353 | designs/run-analysis/styles/run-analysis.css:779 | <code>@media (max-width: 900px) { .rv .needs { grid-template-columns: 1fr; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 354 | designs/run-analysis/styles/run-analysis.css:78 | <code>.ra .tab-b: gives a box a fixed height (100%), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 355 | designs/run-analysis/styles/run-analysis.css:782 | <code>.pl-strip: gives a box a fixed max-height (38vh), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 356 | designs/run-analysis/styles/run-analysis.css:782 | <code>.pl-strip { position: fixed; z-index: 85; right: 18px; top: 64px; bottom: calc(var(--player-h, 140px) + 16px); width: min(460px, 40vw); overflow: auto; padding: 10px 14px; border-radius: 12px; background: var(--panel); border: 1px solid var(--line2); box-shadow: 0 8px 28px rgba(0, 0, 0, .35); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 357 | designs/run-analysis/styles/run-analysis.css:782 | <code>.pl-strip { position: fixed; z-index: 85; right: 18px; top: 64px; bottom: calc(var(--player-h, 140px) + 16px); width: min(460px, 40vw); overflow: auto; padding: 10px 14px; border-radius: 12px; background: var(--panel); border: 1px solid var(--line2); box-shadow: 0 8px 28px rgba(0, 0, 0, .35); }</code> | 5 | designs/tokens.json shared z-index token (85) | style |
| 358 | designs/run-analysis/styles/run-analysis.css:787 | <code>@media (max-width: 760px) { .pl-strip { left: 8px; right: 8px; width: auto; top: auto; max-height: 38vh; } }</code> | 5 | designs/tokens.json shared breakpoint token (760px) | style |
| 359 | designs/run-analysis/styles/run-analysis.css:82 | <code>.ra .tab-x: gives a box a fixed height (100%), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 360 | designs/run-analysis/styles/run-analysis.css:87 | <code>.ra .dirty: gives a box a fixed height (6px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 361 | designs/run-analysis/styles/run-analysis.css:94 | <code>.ra .menu { position: absolute; top: 32px; left: 0; z-index: 30; background: var(--panel2); border: 1px solid var(--line2); border-radius: 10px; box-shadow: var(--shadow); padding: 4px; display: grid; min-width: 230px; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 362 | designs/run-analysis/styles/run-analysis.css:95 | <code>.ra .cb: gives a box a fixed height (28px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 363 | data/scenes/regression.json:276 | <code>"sej": [</code> | 7 | beat write reference; writer output | behavior |
| 364 | data/scenes/regression.json:276 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |

### troubleshooting

| # | File:line | What is hardcoded (quote it) | Section | Where it belongs | Reaches the screen? |
|---:|---|---|---:|---|---|
| 1 | designs/circuit-maintenance/styles/circuit.css:105 | <code>.part { cursor: pointer; outline: none; transition: opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s) | style |
| 2 | designs/circuit-maintenance/styles/circuit.css:106 | <code>.part .box { fill: var(--part); stroke: var(--tone); stroke-width: 1.3; transition: stroke 0.25s, fill 0.25s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s,0.2s) | style |
| 3 | designs/circuit-maintenance/styles/circuit.css:1157 | <code>@media (max-width: 900px) { .lk-reveal { grid-template-columns: 1fr; } .lk-arrow { padding-top: 0; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 4 | designs/circuit-maintenance/styles/circuit.css:1164 | <code>@media (max-width: 900px) { .lk-file { grid-template-columns: 1fr; } .lk-outline { position: static; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 5 | designs/circuit-maintenance/styles/circuit.css:1173 | <code>.split-handle { position: absolute; z-index: 30; background: transparent; touch-action: none; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 6 | designs/circuit-maintenance/styles/circuit.css:1202 | <code>.ghost.is-agent path { fill: var(--violet, #a78bfa); stroke: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 7 | designs/circuit-maintenance/styles/circuit.css:1203 | <code>.ghost.is-agent::after { content: "agent"; position: absolute; left: 20px; top: 18px; font: 600 10px/1 system-ui; padding: 2px 5px; border-radius: 6px; background: var(--violet, #a78bfa); color: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 8 | designs/circuit-maintenance/styles/circuit.css:1213 | <code>.rp-go rect { fill: color-mix(in srgb, var(--violet, #a78bfa) 22%, transparent); stroke: var(--violet, #a78bfa); cursor: pointer; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 9 | designs/circuit-maintenance/styles/circuit.css:1215 | <code>.rp-card-h { display: flex; align-items: center; gap: 8px; } .rp-card-h .ic { width: 20px; height: 20px; color: var(--violet, #a78bfa); } .rp-card-h small { color: var(--ink3); margin-left: auto; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 10 | designs/circuit-maintenance/styles/circuit.css:1222 | <code>.pl-key { position: fixed; z-index: 10000; padding: 3px 8px; border: 1px solid var(--line); border-bottom-width: 3px; border-radius: 6px; background: var(--panel); color: var(--ink); font: 600 12px "JetBrains Mono", Consolas, monospace; box-shadow: 0 4px 14px rgba(0, 0, 0, .35); pointer-events: none; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 11 | designs/circuit-maintenance/styles/circuit.css:137 | <code>.part .mark .gl { color: #fff; stroke-width: 3; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 12 | designs/circuit-maintenance/styles/circuit.css:144 | <code>.badge text { fill: #fff !important; font-weight: 800; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 13 | designs/circuit-maintenance/styles/circuit.css:174 | <code>.chip-box { fill: var(--panel); stroke: color-mix(in srgb, var(--tone) 55%, var(--line2)); stroke-width: 2; transition: filter 0.2s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 14 | designs/circuit-maintenance/styles/circuit.css:217 | <code>.pop { position: absolute; left: 0; bottom: calc(100% + 8px); z-index: 30; width: max(100%, 320px); padding: 11px 13px; border-radius: 11px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); display: none; gap: 4px; font-size: 12.5px; color: var(--ink2); text-align: left; font-weight: 400; pointer-events: none; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 15 | designs/circuit-maintenance/styles/circuit.css:229 | <code>.act.primary { background: var(--accent); border-color: var(--accent); color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 16 | designs/circuit-maintenance/styles/circuit.css:230 | <code>.act.primary .ic { color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 17 | designs/circuit-maintenance/styles/circuit.css:231 | <code>.act.primary:hover:not(:disabled) { background: color-mix(in srgb, var(--accent) 88%, #fff); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 18 | designs/circuit-maintenance/styles/circuit.css:232 | <code>.act.danger, .act.primary.danger { background: var(--red); border-color: var(--red); color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 19 | designs/circuit-maintenance/styles/circuit.css:253 | <code>.ca-code, .ca-json, .ca-paint, .ca-edit-paint { --text: var(--ink); --muted: #8a8f98; --muted-2: #6c7078; --line-2: rgba(255,255,255,0.14); --accent-2: #8b93f0; --accent-3: #9aa0ff; --accent-light: #b9bfff; --accent-dark: #2a2f6b; --gold: #e2b53e; --green: #4ec9a0; --orchid: #d08bf0; --danger: #ff8f8f; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 20 | designs/circuit-maintenance/styles/circuit.css:254 | <code>[data-theme="light"] :is(.ca-code, .ca-json, .ca-paint, .ca-edit-paint) { --muted: #566176; --muted-2: #6f7889; --line-2: rgba(15,23,42,.2); --accent-2: #4b53c4; --accent-3: #5a62d6; --accent-light: #3a42b0; --accent-dark: #e6e7fa; --gold: #8a6100; --green: #0f7a58; --orchid: #8a3fa8; --danger: #b4312a; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 21 | designs/circuit-maintenance/styles/circuit.css:342 | <code>.strip.is-playing li { opacity: 0.25; transition: opacity 0.2s; } .strip.is-playing li.is-shown { opacity: 1; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 22 | designs/circuit-maintenance/styles/circuit.css:345 | <code>.toast { position: fixed; top: 112px; left: 50%; transform: translateX(-50%); z-index: 60; display: flex; gap: 9px; align-items: center; padding: 11px 16px; border-radius: 12px; background: var(--panel2); border: 1px solid color-mix(in srgb, var(--green) 50%, var(--line)); box-shadow: var(--shadow); animation: toast 4.5s ease forwards; }</code> | 5 | designs/tokens.json shared z-index token (60) | style |
| 23 | designs/circuit-maintenance/styles/circuit.css:350 | <code>.pop-float { position: fixed; z-index: 70; max-width: 380px; padding: 11px 13px; border-radius: 12px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); font-size: 12.5px; pointer-events: none; display: grid; gap: 6px; }</code> | 5 | designs/tokens.json shared z-index token (70) | style |
| 24 | designs/circuit-maintenance/styles/circuit.css:364 | <code>.player { position: fixed; left: 0; right: 0; bottom: 0; z-index: 80; height: var(--player-h, 128px); overflow: auto; display: grid; grid-template-rows: auto 1fr auto; background: color-mix(in srgb, var(--bg2) 94%, transparent); border-top: 1px solid var(--line2); backdrop-filter: blur(8px); }</code> | 5 | designs/tokens.json shared z-index token (80) | style |
| 25 | designs/circuit-maintenance/styles/circuit.css:384 | <code>.pl-b.big { height: 38px; min-width: 46px; background: var(--gold); border-color: var(--gold); color: #1d1500; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 26 | designs/circuit-maintenance/styles/circuit.css:387 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3,.7,.2,1); filter: drop-shadow(0 2px 3px rgba(0,0,0,.5)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 27 | designs/circuit-maintenance/styles/circuit.css:387 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3,.7,.2,1); filter: drop-shadow(0 2px 3px rgba(0,0,0,.5)); }</code> | 5 | designs/tokens.json shared z-index token (90) | style |
| 28 | designs/circuit-maintenance/styles/circuit.css:389 | <code>.ghost path { fill: #fff; stroke: #111; stroke-width: 1.4; stroke-linejoin: round; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 29 | designs/circuit-maintenance/styles/circuit.css:390 | <code>.ripple { position: fixed; z-index: 89; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; border: 2px solid var(--gold); pointer-events: none; animation: ripple 0.55s ease-out forwards; }</code> | 5 | designs/tokens.json shared z-index token (89) | style |
| 30 | designs/circuit-maintenance/styles/circuit.css:396 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 31 | designs/circuit-maintenance/styles/circuit.css:396 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json shared z-index token (85) | style |
| 32 | designs/circuit-maintenance/styles/circuit.css:444 | <code>@media (max-width: 900px) {</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 33 | designs/circuit-maintenance/styles/circuit.css:467 | <code>.chip.is-off { opacity: 0.42; transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 34 | designs/circuit-maintenance/styles/circuit.css:515 | <code>@media (max-width: 900px) { .levels { grid-template-columns: 1fr; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 35 | designs/circuit-maintenance/styles/circuit.css:531 | <code>.mc-pip { cursor: pointer; --tone: var(--ink3); transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 36 | designs/circuit-maintenance/styles/circuit.css:533 | <code>.pip-box { fill: color-mix(in srgb, var(--tone) 9%, var(--part)); stroke: color-mix(in srgb, var(--tone) 55%, var(--line2)); stroke-width: 1.5; transition: stroke-width 0.2s, filter 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 37 | designs/circuit-maintenance/styles/circuit.css:541 | <code>.mc-dot { fill: color-mix(in srgb, var(--ink3) 50%, transparent); cursor: pointer; transition: opacity 0.2s, fill 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 38 | designs/circuit-maintenance/styles/circuit.css:58 | <code>.count { font-style: normal; font-size: 11px; font-weight: 700; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: var(--blue); color: #fff; white-space: nowrap; flex: none; display: inline-grid; place-items: center; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 39 | designs/circuit-maintenance/styles/circuit.css:59 | <code>.count.warn { background: var(--amber); color: #1b1200; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 40 | designs/circuit-maintenance/styles/circuit.css:607 | <code>.xp-go { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 38px; white-space: nowrap; flex: none; padding: 0 16px; border-radius: 10px; border: 0; background: var(--accent); color: #fff; font-weight: 600; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 41 | designs/circuit-maintenance/styles/circuit.css:650 | <code>.xp-run.is-playing .xp-end { opacity: 0.3; transition: opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s) | style |
| 42 | designs/circuit-maintenance/styles/circuit.css:834 | <code>.src-graph .tr-selection path { stroke: var(--blue); } .src-graph .tr-failure path, .src-graph .tr-cancellation path { stroke: var(--red); } .src-graph .tr-broadcast path, .src-graph .tr-join path { stroke: var(--violet, #a78bfa); } .src-graph .tr-recurrence path { stroke: var(--amber); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 43 | designs/circuit-maintenance/styles/circuit.css:852 | <code>.cs-needs .need.k-catalogue .ic { color: var(--blue); } .cs-needs .need.k-kernel .ic { color: var(--violet, #a78bfa); } .cs-needs .need.k-host .ic, .cs-needs .need.k-estate .ic { color: var(--amber); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 44 | designs/circuit-maintenance/styles/circuit.css:867 | <code>.sej-n.g-control &gt; .sej-at .ic { color: var(--red); } .sej-n.g-text &gt; .sej-at .ic, .sej-n.g-encode &gt; .sej-at .ic { color: var(--violet, #a78bfa); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 45 | designs/circuit-maintenance/styles/circuit.css:92 | <code>.w { fill: none; stroke: var(--line2); stroke-width: 1.5; transition: stroke 0.25s, opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s) | style |
| 46 | designs/circuit-maintenance/styles/circuit.css:98 | <code>.art-plate { fill: #f5f7fb; stroke: color-mix(in srgb, var(--line2) 80%, transparent); stroke-width: 1; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 47 | designs/circuit-maintenance/styles/circuit.css:99 | <code>.art-plate.p-dark { fill: #1c2534; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 48 | designs/troubleshooting/styles/dock.css:4 | <code>.tb-g .chip.icon-only: sets height to 24px, which .chip can't have: it holds its words as grow (its height follows its words, which wrap at whole words)</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 49 | designs/troubleshooting/styles/troubleshoot.css:15 | <code>.tb-frame { position: fixed; z-index: 2; border: 0; background: var(--bg); }</code> | 5 | designs/tokens.json shared z-index token (2) | style |
| 50 | designs/troubleshooting/styles/troubleshoot.css:21 | <code>.tb-obj: gives a box a fixed height (34px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 51 | designs/troubleshooting/styles/troubleshoot.css:27 | <code>.tb-track: gives a box a fixed height (22px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 52 | designs/troubleshooting/styles/troubleshoot.css:29 | <code>.tb-mark: gives a box a fixed height (12px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 53 | designs/troubleshooting/styles/troubleshoot.css:31 | <code>.tb-head: gives a box a fixed height (24px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |

### coding-agent

| # | File:line | What is hardcoded (quote it) | Section | Where it belongs | Reaches the screen? |
|---:|---|---|---:|---|---|
| 1 | js/app.js:334, js/app.js:349, js/app.js:351, js/app.js:357, js/app.js:359, js/app.js:362, js/app.js:424, js/app.js:491 | <code>'chev-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 2 | js/app.js:362 | <code>'finding'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 3 | js/app.js:367 | <code>'info'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 4 | js/app.js:367, js/app.js:376, js/app.js:405, js/app.js:418 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 5 | js/app.js:376, js/app.js:464, js/app.js:469 | <code>'clock'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 6 | js/app.js:385 | <code>'refresh'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 7 | js/app.js:386 | <code>'signal-off'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 8 | js/app.js:389 | <code>'resume'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 9 | js/app.js:389, js/app.js:390, js/app.js:468 | <code>'stop'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 10 | js/app.js:398, js/app.js:428 | <code>'brand'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 11 | js/app.js:405, js/app.js:406, js/app.js:424, js/app.js:449, js/app.js:479 | <code>'folder'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 12 | js/app.js:408 | <code>'folder-x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 13 | js/app.js:408, js/app.js:418 | <code>'folder-plus'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 14 | js/app.js:408, js/app.js:448 | <code>'folder-move'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 15 | js/app.js:409 | <code>'dots'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 16 | js/app.js:428, js/app.js:464, js/app.js:465 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 17 | js/app.js:428, js/app.js:466 | <code>'plus'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 18 | js/app.js:428, js/app.js:490 | <code>'compose'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 19 | js/app.js:440, js/app.js:441 | <code>'archive'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 20 | js/app.js:447 | <code>'chat'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 21 | js/app.js:447 | <code>'arrow-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 22 | js/app.js:457 | <code>'file'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 23 | js/app.js:457, js/app.js:465, js/app.js:488 | <code>'clip'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 24 | js/app.js:463 | <code>'chev-down'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 25 | js/app.js:473 | <code>'arrow-up'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 26 | js/app.js:473 | <code>'shield'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 27 | js/app.js:490 | <code>'menu'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 28 | js/app.js:490 | <code>'sparkle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 29 | js/app.js:490 | <code>'download'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 30 | js/inspect.js:138 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 31 | js/inspect.js:138 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 32 | js/inspect.js:142 | <code>'question'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 33 | js/inspect.js:58 | <code>'external'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 34 | js/program.js:362, js/program.js:374 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 35 | js/program.js:362, js/program.js:374, js/program.js:434 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 36 | js/program.js:390 | <code>'check-circle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 37 | js/program.js:390 | <code>'alert'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 38 | js/repairs.js:179 | <code>'sparkle'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 39 | js/repairs.js:179 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 40 | js/repo.js:88, js/repo.js:89 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 41 | js/repo.js:88, js/repo.js:89 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 42 | js/reuse.js:146, js/reuse.js:193 | <code>'file'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 43 | js/reuse.js:193 | <code>'arrow-right'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 44 | js/reuse.js:210 | <code>'check'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 45 | js/reuse.js:210 | <code>'x'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 46 | js/review.js:28 | <code>'play'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 47 | js/review.js:28 | <code>'eye-off'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 48 | js/review.js:28 | <code>'pointer'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 49 | js/review.js:42 | <code>'brand'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 50 | js/review.js:42 | <code>'chat'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 51 | scripts/bundle.mjs:86 | <code>'wand'</code> | 2 | surface.json glyphs.&lt;role&gt; under the glyph contract | yes |
| 52 | js/group.js:127 | <code>x + 40</code>, <code>y + 23</code>, <code>w - 260</code>, font size <code>14</code> | 4 | look.json group-label geometry | style |
| 53 | designs/circuit-maintenance/styles/circuit.css:105 | <code>.part { cursor: pointer; outline: none; transition: opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s) | style |
| 54 | designs/circuit-maintenance/styles/circuit.css:106 | <code>.part .box { fill: var(--part); stroke: var(--tone); stroke-width: 1.3; transition: stroke 0.25s, fill 0.25s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s,0.2s) | style |
| 55 | designs/circuit-maintenance/styles/circuit.css:1157 | <code>@media (max-width: 900px) { .lk-reveal { grid-template-columns: 1fr; } .lk-arrow { padding-top: 0; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 56 | designs/circuit-maintenance/styles/circuit.css:1164 | <code>@media (max-width: 900px) { .lk-file { grid-template-columns: 1fr; } .lk-outline { position: static; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 57 | designs/circuit-maintenance/styles/circuit.css:1173 | <code>.split-handle { position: absolute; z-index: 30; background: transparent; touch-action: none; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 58 | designs/circuit-maintenance/styles/circuit.css:1202 | <code>.ghost.is-agent path { fill: var(--violet, #a78bfa); stroke: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 59 | designs/circuit-maintenance/styles/circuit.css:1203 | <code>.ghost.is-agent::after { content: "agent"; position: absolute; left: 20px; top: 18px; font: 600 10px/1 system-ui; padding: 2px 5px; border-radius: 6px; background: var(--violet, #a78bfa); color: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 60 | designs/circuit-maintenance/styles/circuit.css:1213 | <code>.rp-go rect { fill: color-mix(in srgb, var(--violet, #a78bfa) 22%, transparent); stroke: var(--violet, #a78bfa); cursor: pointer; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 61 | designs/circuit-maintenance/styles/circuit.css:1215 | <code>.rp-card-h { display: flex; align-items: center; gap: 8px; } .rp-card-h .ic { width: 20px; height: 20px; color: var(--violet, #a78bfa); } .rp-card-h small { color: var(--ink3); margin-left: auto; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 62 | designs/circuit-maintenance/styles/circuit.css:1222 | <code>.pl-key { position: fixed; z-index: 10000; padding: 3px 8px; border: 1px solid var(--line); border-bottom-width: 3px; border-radius: 6px; background: var(--panel); color: var(--ink); font: 600 12px "JetBrains Mono", Consolas, monospace; box-shadow: 0 4px 14px rgba(0, 0, 0, .35); pointer-events: none; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 63 | designs/circuit-maintenance/styles/circuit.css:137 | <code>.part .mark .gl { color: #fff; stroke-width: 3; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 64 | designs/circuit-maintenance/styles/circuit.css:144 | <code>.badge text { fill: #fff !important; font-weight: 800; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 65 | designs/circuit-maintenance/styles/circuit.css:174 | <code>.chip-box { fill: var(--panel); stroke: color-mix(in srgb, var(--tone) 55%, var(--line2)); stroke-width: 2; transition: filter 0.2s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 66 | designs/circuit-maintenance/styles/circuit.css:217 | <code>.pop { position: absolute; left: 0; bottom: calc(100% + 8px); z-index: 30; width: max(100%, 320px); padding: 11px 13px; border-radius: 11px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); display: none; gap: 4px; font-size: 12.5px; color: var(--ink2); text-align: left; font-weight: 400; pointer-events: none; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 67 | designs/circuit-maintenance/styles/circuit.css:229 | <code>.act.primary { background: var(--accent); border-color: var(--accent); color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 68 | designs/circuit-maintenance/styles/circuit.css:230 | <code>.act.primary .ic { color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 69 | designs/circuit-maintenance/styles/circuit.css:231 | <code>.act.primary:hover:not(:disabled) { background: color-mix(in srgb, var(--accent) 88%, #fff); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 70 | designs/circuit-maintenance/styles/circuit.css:232 | <code>.act.danger, .act.primary.danger { background: var(--red); border-color: var(--red); color: #fff; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 71 | designs/circuit-maintenance/styles/circuit.css:253 | <code>.ca-code, .ca-json, .ca-paint, .ca-edit-paint { --text: var(--ink); --muted: #8a8f98; --muted-2: #6c7078; --line-2: rgba(255,255,255,0.14); --accent-2: #8b93f0; --accent-3: #9aa0ff; --accent-light: #b9bfff; --accent-dark: #2a2f6b; --gold: #e2b53e; --green: #4ec9a0; --orchid: #d08bf0; --danger: #ff8f8f; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 72 | designs/circuit-maintenance/styles/circuit.css:254 | <code>[data-theme="light"] :is(.ca-code, .ca-json, .ca-paint, .ca-edit-paint) { --muted: #566176; --muted-2: #6f7889; --line-2: rgba(15,23,42,.2); --accent-2: #4b53c4; --accent-3: #5a62d6; --accent-light: #3a42b0; --accent-dark: #e6e7fa; --gold: #8a6100; --green: #0f7a58; --orchid: #8a3fa8; --danger: #b4312a; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 73 | designs/circuit-maintenance/styles/circuit.css:342 | <code>.strip.is-playing li { opacity: 0.25; transition: opacity 0.2s; } .strip.is-playing li.is-shown { opacity: 1; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 74 | designs/circuit-maintenance/styles/circuit.css:345 | <code>.toast { position: fixed; top: 112px; left: 50%; transform: translateX(-50%); z-index: 60; display: flex; gap: 9px; align-items: center; padding: 11px 16px; border-radius: 12px; background: var(--panel2); border: 1px solid color-mix(in srgb, var(--green) 50%, var(--line)); box-shadow: var(--shadow); animation: toast 4.5s ease forwards; }</code> | 5 | designs/tokens.json shared z-index token (60) | style |
| 75 | designs/circuit-maintenance/styles/circuit.css:350 | <code>.pop-float { position: fixed; z-index: 70; max-width: 380px; padding: 11px 13px; border-radius: 12px; background: var(--panel2); border: 1px solid var(--line2); box-shadow: var(--shadow); font-size: 12.5px; pointer-events: none; display: grid; gap: 6px; }</code> | 5 | designs/tokens.json shared z-index token (70) | style |
| 76 | designs/circuit-maintenance/styles/circuit.css:364 | <code>.player { position: fixed; left: 0; right: 0; bottom: 0; z-index: 80; height: var(--player-h, 128px); overflow: auto; display: grid; grid-template-rows: auto 1fr auto; background: color-mix(in srgb, var(--bg2) 94%, transparent); border-top: 1px solid var(--line2); backdrop-filter: blur(8px); }</code> | 5 | designs/tokens.json shared z-index token (80) | style |
| 77 | designs/circuit-maintenance/styles/circuit.css:384 | <code>.pl-b.big { height: 38px; min-width: 46px; background: var(--gold); border-color: var(--gold); color: #1d1500; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 78 | designs/circuit-maintenance/styles/circuit.css:387 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3,.7,.2,1); filter: drop-shadow(0 2px 3px rgba(0,0,0,.5)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 79 | designs/circuit-maintenance/styles/circuit.css:387 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3,.7,.2,1); filter: drop-shadow(0 2px 3px rgba(0,0,0,.5)); }</code> | 5 | designs/tokens.json shared z-index token (90) | style |
| 80 | designs/circuit-maintenance/styles/circuit.css:389 | <code>.ghost path { fill: #fff; stroke: #111; stroke-width: 1.4; stroke-linejoin: round; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 81 | designs/circuit-maintenance/styles/circuit.css:390 | <code>.ripple { position: fixed; z-index: 89; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; border: 2px solid var(--gold); pointer-events: none; animation: ripple 0.55s ease-out forwards; }</code> | 5 | designs/tokens.json shared z-index token (89) | style |
| 82 | designs/circuit-maintenance/styles/circuit.css:396 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 83 | designs/circuit-maintenance/styles/circuit.css:396 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json shared z-index token (85) | style |
| 84 | designs/circuit-maintenance/styles/circuit.css:444 | <code>@media (max-width: 900px) {</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 85 | designs/circuit-maintenance/styles/circuit.css:467 | <code>.chip.is-off { opacity: 0.42; transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 86 | designs/circuit-maintenance/styles/circuit.css:515 | <code>@media (max-width: 900px) { .levels { grid-template-columns: 1fr; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 87 | designs/circuit-maintenance/styles/circuit.css:531 | <code>.mc-pip { cursor: pointer; --tone: var(--ink3); transition: opacity 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s) | style |
| 88 | designs/circuit-maintenance/styles/circuit.css:533 | <code>.pip-box { fill: color-mix(in srgb, var(--tone) 9%, var(--part)); stroke: color-mix(in srgb, var(--tone) 55%, var(--line2)); stroke-width: 1.5; transition: stroke-width 0.2s, filter 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 89 | designs/circuit-maintenance/styles/circuit.css:541 | <code>.mc-dot { fill: color-mix(in srgb, var(--ink3) 50%, transparent); cursor: pointer; transition: opacity 0.2s, fill 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 90 | designs/circuit-maintenance/styles/circuit.css:58 | <code>.count { font-style: normal; font-size: 11px; font-weight: 700; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 9px; background: var(--blue); color: #fff; white-space: nowrap; flex: none; display: inline-grid; place-items: center; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 91 | designs/circuit-maintenance/styles/circuit.css:59 | <code>.count.warn { background: var(--amber); color: #1b1200; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 92 | designs/circuit-maintenance/styles/circuit.css:607 | <code>.xp-go { display: inline-flex; align-items: center; justify-content: center; gap: 7px; height: 38px; white-space: nowrap; flex: none; padding: 0 16px; border-radius: 10px; border: 0; background: var(--accent); color: #fff; font-weight: 600; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 93 | designs/circuit-maintenance/styles/circuit.css:650 | <code>.xp-run.is-playing .xp-end { opacity: 0.3; transition: opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s) | style |
| 94 | designs/circuit-maintenance/styles/circuit.css:834 | <code>.src-graph .tr-selection path { stroke: var(--blue); } .src-graph .tr-failure path, .src-graph .tr-cancellation path { stroke: var(--red); } .src-graph .tr-broadcast path, .src-graph .tr-join path { stroke: var(--violet, #a78bfa); } .src-graph .tr-recurrence path { stroke: var(--amber); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 95 | designs/circuit-maintenance/styles/circuit.css:852 | <code>.cs-needs .need.k-catalogue .ic { color: var(--blue); } .cs-needs .need.k-kernel .ic { color: var(--violet, #a78bfa); } .cs-needs .need.k-host .ic, .cs-needs .need.k-estate .ic { color: var(--amber); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 96 | designs/circuit-maintenance/styles/circuit.css:867 | <code>.sej-n.g-control &gt; .sej-at .ic { color: var(--red); } .sej-n.g-text &gt; .sej-at .ic, .sej-n.g-encode &gt; .sej-at .ic { color: var(--violet, #a78bfa); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 97 | designs/circuit-maintenance/styles/circuit.css:92 | <code>.w { fill: none; stroke: var(--line2); stroke-width: 1.5; transition: stroke 0.25s, opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s) | style |
| 98 | designs/circuit-maintenance/styles/circuit.css:98 | <code>.art-plate { fill: #f5f7fb; stroke: color-mix(in srgb, var(--line2) 80%, transparent); stroke-width: 1; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 99 | designs/circuit-maintenance/styles/circuit.css:99 | <code>.art-plate.p-dark { fill: #1c2534; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 100 | designs/coding-agent/styles/blueprint.css:105 | <code>.ca-bp .part .mark .gl { color: #fff; stroke-width: 3; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 101 | designs/coding-agent/styles/blueprint.css:110 | <code>.ca-bp .badge text { fill: #fff !important; font-weight: 800; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 102 | designs/coding-agent/styles/blueprint.css:144 | <code>.ca-bp .chip-box { fill: var(--panel); stroke: color-mix(in srgb, var(--tone) 55%, var(--line2)); stroke-width: 2; transition: filter 0.2s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.2s,0.2s) | style |
| 103 | designs/coding-agent/styles/blueprint.css:208 | <code>@media (max-width: 900px) { .ca-bp .lk-reveal { grid-template-columns: 1fr; } .ca-bp .lk-arrow { padding-top: 0; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 104 | designs/coding-agent/styles/blueprint.css:53 | <code>.ca-bp .w { fill: none; stroke: var(--line2); stroke-width: 1.5; transition: stroke 0.25s, opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s) | style |
| 105 | designs/coding-agent/styles/blueprint.css:59 | <code>.ca-bp .art-plate { fill: #f5f7fb; stroke: color-mix(in srgb, var(--line2) 80%, transparent); stroke-width: 1; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 106 | designs/coding-agent/styles/blueprint.css:60 | <code>.ca-bp .art-plate.p-dark { fill: #1c2534; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 107 | designs/coding-agent/styles/blueprint.css:65 | <code>.ca-bp .part { cursor: pointer; outline: none; transition: opacity 0.25s; }</code> | 5 | designs/tokens.json shared transition token (0.25s) | style |
| 108 | designs/coding-agent/styles/blueprint.css:66 | <code>.ca-bp .part .box { fill: var(--part); stroke: var(--tone); stroke-width: 1.3; transition: stroke 0.25s, fill 0.25s, stroke-width 0.2s; }</code> | 5 | designs/tokens.json shared transition token (0.25s,0.25s,0.2s) | style |
| 109 | designs/coding-agent/styles/coding-agent.css:104 | <code>.ca-f-supported { color: var(--green); border-color: rgba(var(--green-rgb), .4); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 110 | designs/coding-agent/styles/coding-agent.css:106 | <code>.ca-f-unresolved { color: var(--gold); border-color: rgba(var(--gold-rgb), .4); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 111 | designs/coding-agent/styles/coding-agent.css:107 | <code>.ca-f-conflicting { color: var(--orchid); border-color: rgba(var(--orchid-rgb), .4); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 112 | designs/coding-agent/styles/coding-agent.css:12 | <code>.wb-cmp-input: gives a box a fixed max-height (28vh), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 113 | designs/coding-agent/styles/coding-agent.css:120 | <code>.ca-decision { margin: 6px 0 12px; padding: 12px 14px; border: 1px solid rgba(var(--accent-2-rgb), .3); border-radius: 14px; background: rgba(var(--accent-rgb), .05); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 114 | designs/coding-agent/styles/coding-agent.css:13 | <code>.wb-pop: gives a box a fixed max-height (60vh), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 115 | designs/coding-agent/styles/coding-agent.css:155 | <code>.ca-away { position: absolute; inset: var(--top-h) 0 0 0; z-index: 20; display: flex; flex-direction: column; background: var(--bg); }</code> | 5 | designs/tokens.json shared z-index token (20) | style |
| 116 | designs/coding-agent/styles/coding-agent.css:163 | <code>.ca-tone-gold rect { stroke: rgba(var(--gold-rgb), .55); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 117 | designs/coding-agent/styles/coding-agent.css:164 | <code>.ca-tone-accent rect { stroke: rgba(var(--accent-2-rgb), .55); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 118 | designs/coding-agent/styles/coding-agent.css:170 | <code>.ca-lane-out.is-lit rect { stroke: var(--green); fill: rgba(var(--green-rgb), .1); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 119 | designs/coding-agent/styles/coding-agent.css:173 | <code>.ca-meter: gives a box a fixed height (8px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 120 | designs/coding-agent/styles/coding-agent.css:198 | <code>.ca-guide: gives a box a fixed height (28px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 121 | designs/coding-agent/styles/coding-agent.css:209 | <code>.ca-guide-pop { position: absolute; z-index: 20; left: 50%; top: calc(100% + 8px); transform: translateX(-50%); width: max-content; max-width: 260px; padding: 8px 10px; border: 1px solid var(--line-2); border-radius: 10px; background: var(--panel); color: var(--muted); font-size: 12.5px; line-height: 1.45; opacity: 0; visibility: hidden; pointer-events: none; transition: opacity .15s; }</code> | 5 | designs/tokens.json shared z-index token (20) | style |
| 122 | designs/coding-agent/styles/coding-agent.css:219 | <code>.ca-tick: gives a box a fixed height (7px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 123 | designs/coding-agent/styles/coding-agent.css:223 | <code>.ca-mod.v-capability { border-color: rgba(var(--green-rgb), .55); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 124 | designs/coding-agent/styles/coding-agent.css:239 | <code>.ca-verdict.v-capability { border-color: rgba(var(--green-rgb), .55); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 125 | designs/coding-agent/styles/coding-agent.css:254 | <code>@media (max-width: 560px) {</code> | 5 | designs/tokens.json shared breakpoint token (560px) | style |
| 126 | designs/coding-agent/styles/coding-agent.css:273 | <code>.player { position: fixed; left: 0; right: 0; bottom: 0; z-index: 80; height: var(--player-h, 140px); display: grid; grid-template-rows: auto 1fr auto; background: rgba(var(--bg-rgb), .94); border-top: 1px solid var(--line-2); backdrop-filter: blur(8px); color: var(--text); font-family: var(--font); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 127 | designs/coding-agent/styles/coding-agent.css:273 | <code>.player { position: fixed; left: 0; right: 0; bottom: 0; z-index: 80; height: var(--player-h, 140px); display: grid; grid-template-rows: auto 1fr auto; background: rgba(var(--bg-rgb), .94); border-top: 1px solid var(--line-2); backdrop-filter: blur(8px); color: var(--text); font-family: var(--font); }</code> | 5 | designs/tokens.json shared z-index token (80) | style |
| 128 | designs/coding-agent/styles/coding-agent.css:278 | <code>.pl-tick.done { background: rgba(var(--accent-2-rgb), .7); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 129 | designs/coding-agent/styles/coding-agent.css:294 | <code>.pl-b.big { height: 38px; min-width: 46px; background: var(--gold); border-color: var(--gold); color: #1d1500; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 130 | designs/coding-agent/styles/coding-agent.css:295 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3, .7, .2, 1); filter: drop-shadow(0 2px 3px rgba(0, 0, 0, .5)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 131 | designs/coding-agent/styles/coding-agent.css:295 | <code>.ghost { position: fixed; z-index: 90; left: 0; top: 0; width: 26px; height: 26px; pointer-events: none; transform: translate(-200px, -200px); transition-property: transform; transition-timing-function: cubic-bezier(.3, .7, .2, 1); filter: drop-shadow(0 2px 3px rgba(0, 0, 0, .5)); }</code> | 5 | designs/tokens.json shared z-index token (90) | style |
| 132 | designs/coding-agent/styles/coding-agent.css:297 | <code>.ghost path { fill: #fff; stroke: #111; stroke-width: 1.4; stroke-linejoin: round; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 133 | designs/coding-agent/styles/coding-agent.css:298 | <code>.ripple { position: fixed; z-index: 89; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%; border: 2px solid var(--gold); pointer-events: none; animation: ca-ripple .55s ease-out forwards; }</code> | 5 | designs/tokens.json shared z-index token (89) | style |
| 134 | designs/coding-agent/styles/coding-agent.css:300 | <code>@keyframes ca-cue { 50% { box-shadow: 0 0 0 4px rgba(var(--gold-rgb), .35); } }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 135 | designs/coding-agent/styles/coding-agent.css:301 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 136 | designs/coding-agent/styles/coding-agent.css:301 | <code>.pl-hint { position: fixed; z-index: 85; padding: 7px 12px; border-radius: 9px; background: var(--gold); color: #1d1500; font-weight: 700; font-size: 12.5px; pointer-events: none; transform: translate(-50%, calc(-100% - 14px)); }</code> | 5 | designs/tokens.json shared z-index token (85) | style |
| 137 | designs/coding-agent/styles/coding-agent.css:302 | <code>.pl-strip: gives a box a fixed max-height (38vh), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 138 | designs/coding-agent/styles/coding-agent.css:303 | <code>.pl-key { position: fixed; z-index: 91; left: 50%; bottom: calc(var(--player-h, 140px) + 22px); transform: translateX(-50%); display: flex; align-items: center; gap: 6px; padding: 10px 14px; border-radius: 12px; background: var(--raise); border: 1px solid var(--line-2); box-shadow: 0 18px 40px -18px rgba(0, 0, 0, .8); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 139 | designs/coding-agent/styles/coding-agent.css:303 | <code>.pl-key { position: fixed; z-index: 91; left: 50%; bottom: calc(var(--player-h, 140px) + 22px); transform: translateX(-50%); display: flex; align-items: center; gap: 6px; padding: 10px 14px; border-radius: 12px; background: var(--raise); border: 1px solid var(--line-2); box-shadow: 0 18px 40px -18px rgba(0, 0, 0, .8); }</code> | 5 | designs/tokens.json shared z-index token (91) | style |
| 140 | designs/coding-agent/styles/coding-agent.css:307 | <code>.pl-strip { position: fixed; z-index: 85; right: 18px; top: 64px; bottom: calc(var(--player-h, 140px) + 58px); width: min(var(--strip-w, 460px), calc(100vw - 36px)); overflow: auto; padding: 10px 14px; border-radius: 12px; background: rgba(var(--bg-rgb), .96); border: 1px solid var(--line-2); box-shadow: 0 8px 28px rgba(0, 0, 0, .35); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 141 | designs/coding-agent/styles/coding-agent.css:307 | <code>.pl-strip { position: fixed; z-index: 85; right: 18px; top: 64px; bottom: calc(var(--player-h, 140px) + 58px); width: min(var(--strip-w, 460px), calc(100vw - 36px)); overflow: auto; padding: 10px 14px; border-radius: 12px; background: rgba(var(--bg-rgb), .96); border: 1px solid var(--line-2); box-shadow: 0 8px 28px rgba(0, 0, 0, .35); }</code> | 5 | designs/tokens.json shared z-index token (85) | style |
| 142 | designs/coding-agent/styles/coding-agent.css:312 | <code>@media (max-width: 760px) { .pl-strip { left: 8px; right: 8px; width: auto; top: auto; max-height: 38vh; } }</code> | 5 | designs/tokens.json shared breakpoint token (760px) | style |
| 143 | designs/coding-agent/styles/coding-agent.css:313 | <code>.pl-clock { position: fixed; z-index: 91; right: 18px; bottom: calc(var(--player-h, 140px) + 14px); display: flex; gap: 6px; align-items: center; padding: 6px 10px; border-radius: 10px; background: var(--raise); border: 1px solid var(--line-2); color: var(--muted); font: 500 12px var(--mono); }</code> | 5 | designs/tokens.json shared z-index token (91) | style |
| 144 | designs/coding-agent/styles/coding-agent.css:317 | <code>@media (max-width: 560px) { .pl-badge { display: none; } .pl-bar .pl-title { display: none; } .pl-b span { display: none; } }</code> | 5 | designs/tokens.json shared breakpoint token (560px) | style |
| 145 | designs/coding-agent/styles/coding-agent.css:335 | <code>.rv .shot .screen .wb-app: gives a box a fixed height (900px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 146 | designs/coding-agent/styles/coding-agent.css:362 | <code>.split-handle { position: absolute; z-index: 30; background: transparent; touch-action: none; }</code> | 5 | designs/tokens.json shared z-index token (30) | style |
| 147 | designs/coding-agent/styles/coding-agent.css:383 | <code>.ca-agent .ca-agent-strip: gives a box a fixed max-height (340px), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 148 | designs/coding-agent/styles/coding-agent.css:385 | <code>.ca-agent .rp-item.is-done { border-color: color-mix(in srgb, var(--green, #4ade80) 50%, var(--line)); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 149 | designs/coding-agent/styles/coding-agent.css:390 | <code>.ca-agent .rp-done { display: inline-flex; gap: 5px; align-items: center; color: var(--green, #4ade80); font-size: 12px; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 150 | designs/coding-agent/styles/coding-agent.css:404 | <code>@media (max-width: 900px) { .wb-app.ca-has-agent { grid-template-columns: var(--rail-w) var(--side-w) minmax(0, 1fr); } .ca-agent { position: fixed; inset: 56px 0 var(--player-h, 0) auto; width: min(100vw, var(--dock-w, 380px)); z-index: 40; } }</code> | 5 | designs/tokens.json shared breakpoint token (900px) | style |
| 151 | designs/coding-agent/styles/coding-agent.css:404 | <code>@media (max-width: 900px) { .wb-app.ca-has-agent { grid-template-columns: var(--rail-w) var(--side-w) minmax(0, 1fr); } .ca-agent { position: fixed; inset: 56px 0 var(--player-h, 0) auto; width: min(100vw, var(--dock-w, 380px)); z-index: 40; } }</code> | 5 | designs/tokens.json shared z-index token (40) | style |
| 152 | designs/coding-agent/styles/coding-agent.css:407 | <code>.ghost.is-agent path { fill: var(--violet, #a78bfa); stroke: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 153 | designs/coding-agent/styles/coding-agent.css:408 | <code>.ghost.is-agent::after { content: "agent"; position: absolute; left: 20px; top: 18px; font: 600 10px/1 system-ui; padding: 2px 5px; border-radius: 6px; background: var(--violet, #a78bfa); color: #1e1036; }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 154 | designs/coding-agent/styles/coding-agent.css:6 | <code>.ca-app: gives a box a fixed height (100%), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 155 | designs/coding-agent/styles/coding-agent.css:67 | <code>.ca-del { color: var(--danger); text-decoration: line-through; text-decoration-color: rgba(var(--danger-rgb, 255, 143, 143), .5); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 156 | designs/coding-agent/styles/coding-agent.css:7 | <code>body.has-player .wb-body: gives a box a fixed height (calc(100dvh - var(--player-h, 140px))), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 157 | designs/coding-agent/styles/coding-agent.css:7 | <code>body.has-player.wb-body: gives a box a fixed height (calc(100dvh - var(--player-h, 140px))), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 158 | designs/coding-agent/styles/coding-agent.css:8 | <code>.wb-main: gives a box a fixed height (100%), and data/fit.json doesn't say how it holds its words</code> | 5 | data/fit.json boxes or look.json panel variables and splitters | style |
| 159 | designs/coding-agent/styles/coding-agent.css:90 | <code>.ca-src .ca-ln.is-read { background: rgba(var(--accent-2-rgb), .1); box-shadow: inset 2px 0 0 var(--accent-2); }</code> | 5 | designs/tokens.json or the named theme variable | style |
| 160 | data/scenes/correction.json:20, 42 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 161 | data/scenes/csharp.json:36, 67, 84, 147 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 162 | data/scenes/dividend.json:51, 78, 84, 100 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 163 | data/scenes/java.json:36, 67, 84, 147 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 164 | data/scenes/node.json:36, 67, 84, 147 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 165 | data/scenes/pickup.json:85, 101, 125 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 166 | data/scenes/python.json:36, 83, 146 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 167 | data/scenes/repository.json:32, 43, 45, 59, 60 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 168 | data/scenes/resilience.json:41, 60, 100, 170 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |
| 169 | data/scenes/reuse.json:25, 45, 59 | <code>"sej": [</code> | 9 | Each beat names the writing it lands; the writer produces the SEJ | behavior |

## Checks run

| Check | Result |
|---|---|
| node designs/sidefx-foundry/scripts/check.mjs | Passed. |
| node designs/circuit-maintenance/scripts/check.mjs | Passed. |
| Each other design scripts/check.mjs named by the brief | Passed except API Catalogue Maintenance, which failed only on live snapshot mismatch. |
| node docs/integration/scripts/coverage.mjs --check | Passed. |
| Shared fit helper on the non-CM design sheets | Foundry 0, API catalogue 31, capability foundation 13, frontend kernel 49, language foundry 5, run analysis 34, troubleshooting 5, coding agent 12. |
| Browser walk, screenshot crawl, repository-wide test suite | Not run, per the brief. |

The fit helper finds text boxes whose size is absent from fit.json and shared shell chip/control clashes. It does not cover hardcoded identities, typed prose, raw IDs, colors, repeated style tokens, or scene-SEJ content. The API snapshot data was left unchanged.

## Guards to add

| Finding class | Guard | Check that owns it |
|---|---|---|
| Data identities in code | Collect identity-bearing values from data and reject exact quoted code matches, including comparisons, defaults, and rule ids. | Every design scripts/check.mjs. |
| Glyph names in code | Require drawing positions, ternaries and glyph members to name a role declared in the design glyph data and validated by a schema. | Every design scripts/check.mjs. Wire the untracked helper into each check. |
| Visible words and facts | Scan template output and DOM label fields. Require screen labels in surface data and facts to be computed from observable evidence. | Every design scripts/check.mjs, with review-page fixtures. |
| Geometry | Reject renderer positions, offsets, dimensions, item caps, slices and truncation lengths unless declared under look.json contracts. | Every design scripts/check.mjs. |
| Styles | Extend fit to fixed flex/grid bases, max-height caps and percentage panel shares. Require colors to use theme tokens and flag repeated breakpoints, z-indices and transition times across sheets. | Shared shell check and each consumer check. |
| Controls and panels | Check every drawn control at each scene beat, declared targets, guide popups, splitter resize, hide and restore paths. | Every design scripts/check.mjs. |
| Data contracts | Require $schema in every data JSON, validate every code-read member, and reject unbound properties and free prose where evidence is required. | Every design scripts/check.mjs. |
| Inspection surfaces | Assert selected parts show SEJ plus source location, agent turns cite evidence, measures list counted inputs, and raw ids are never labels. | Each design check. |
| Scene evidence | Reject scene sej arrays and tie every numeric/id narration claim to the bundle values. | Each design check. |
