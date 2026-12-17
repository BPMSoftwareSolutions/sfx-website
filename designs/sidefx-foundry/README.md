# SideFX Foundry

An organization's repositories become a capability estate. The foundry connects a GitHub organization and accounts for every file of every repository it reads. It writes each behavior as SEJ by rule from the code's syntax tree, draws every circuit with circuit maintenance's engine, and proves each circuit on cases against the original run in isolation. It replaces the original only when every case holds. The intent is [intent.md](intent.md): the GitHub-to-capability-estate foundry, its worked example sfx-springboot's `WorkbenchService.approve()`.

The circuit is the inspection surface, and the sidebar is its evidence. Pressing any component of a circuit (on Inspect, Verify, the modules board or the repository's group) shows the SEJ behind it in the sidebar: the data in colour with where it is read from, the values it took on the case in view (every `when` evaluated by the kernels' evaluator), the rule that wrote it and the original lines it came from. The original, the circuit and the SEJ are one selection: a line finds its part, a part finds its lines, and every form says who wrote it. Every descriptive word is drawn from data: the agent's turns are a headline filled from the bundle's facts and the evidence they rest on, and each measure's popup lists what it counts. Code quality and modularity are measured on the circuits themselves: one method becomes six modules written by the writer, a merge is accepted and a split declined on the ties that decide them, and the structure is counted before and after.

sfx-platform builds it by [its integration plan](../../docs/foundry-integration.md).

This is a design, under [AGENTS.md rule 7](../../AGENTS.md). It draws what should be and shows it working by simulation. It calls no model, admits no run and touches nothing outside this folder. What the backend can't do yet is drawn working and recorded as a need ([data/needs.json](data/needs.json)), never left out.

## Run it

```
node designs/sidefx-foundry/scripts/serve.mjs                  http://127.0.0.1:4416/designs/sidefx-foundry/, and every scene's address
node designs/sidefx-foundry/scripts/check.mjs                  every check, in about a second
node designs/sidefx-foundry/scripts/look.mjs <out-dir>         screenshots as a person sees them (a walk, not a check); --only review,beats-connect,… --bleed
node designs/sidefx-foundry/scripts/take.mjs org <org> [--name <repo>]           take the organization's listing again (gh, signed in as you)
node designs/sidefx-foundry/scripts/take.mjs repo <checkout> <id> <file>...      take a repository's files, ways in and Host operations again
```

Simulated data only: no sign-in, no estate, no model called, no run admitted.

## The scenes

The first three use cases play the intent's worked example end to end, from an empty foundry to a replaced method. Together they are the heavy visual, tried first (AGENTS.md rule 7): the estate, the repository's group, the original, circuit and SEJ as one selection, the modules board and the verification board. Each of the other use cases ([data/uses.json](data/uses.json)) becomes a scene of its own, as data under the same contracts, once these three are confirmed.

| Scene | What it shows |
|---|---|
| [connect](prototype.html?scene=connect) | An empty foundry connects BPMSoftwareSolutions through a token kept in the vault (the agent sees its reference only), lists every repository the organization has in lanes by language, each lane with the reading profiles it has, and reads sfx-springboot: every file placed in one area, its four ways in, the capability they share and the Host operations it depends on. |
| [reconstruct](prototype.html?scene=reconstruct) | The four ways in, each a circuit bound to `approve()` by reference. `approve()` read by rule: the original, the circuit and the SEJ as one selection; the one form the model read; a step's request named as the collaborator names it; a JDBC update read column by column; an outcome lit at both places it is thrown. Its six responsibilities written as modules, a merge accepted and a split declined on their ties, and the SEJ the merge wrote in the shared strip. |
| [replace](prototype.html?scene=replace) | The cases: every assertion `ConsumerPersistenceTest` makes about `approve()` and one for each branch no test reaches. The original and the composition run each case in isolation, and two differ. Both trace to the model's reading of one catch, so the rule is learned, everything is written again (the shared strip shows what changed), and every case holds. The replacement is authorized: the head kept, the body running the composition pinned by digest, the tests passing on both. |

## What it holds to

1. **Every file is accounted for.** [data/accounting.json](data/accounting.json) places each file of a repository in exactly one area by the first rule its path matches. The last rule takes what no other does, so nothing is left unplaced.
2. **The SEJ is written by rule, never by hand.** [js/java.js](js/java.js) reads Java into its syntax tree (statements and expressions by precedence, every node with its span and lines). [js/writer.js](js/writer.js) writes the SEJ by the rules in [data/rules.json](data/rules.json): expressions by template, calls by shape (a collaborator's method, a Host operation by name, a JDBC statement read by column, the clock host), statements by directive (a call a step, a guard a failure outcome, a try's catches the values the rest reads, a transaction template's body in place). Every form is credited to its rule, its profile, its revision and the lines it read, a plain read, or the model. The scenes hold no SEJ.
3. **The model does very little, and says so.** [data/model.json](data/model.json), keyed by line, so it follows its code into any writing: outcome names (the code's own messages where it has one), input types, failures the code meets only by crashing, the one catch no rule read at revision 1, the purpose and each step's name. Classified values (the approver's identifier, the bearer token) are marked, and only the token's vault reference is ever shown.
4. **Requests are named as the code names them.** The take tool reads each collaborator's declaration from the repository, so `host.call("admitRun", …)` is written with `bearer`, `body` and `idempotencyKey`, as `HostGateway.call` names what it takes.
5. **Only a coherent circuit is drawn.** Every step is drawn by the name its interpretation gives it (the frontend kernel's `namedLayout`), its SEJ identifier kept for tracing. A circuit too wide to read whole opens on what is selected, or on the page of steps the run reached (circuit maintenance's `framing`), and Fit gives the whole back.
6. **Modules are written by the writer.** A boundary ([data/boundary.json](data/boundary.json)) names lines and creates nothing. Each module is written from its lines by the same rules, as a scenario circuit of its own: given what it reads from before it, handing back what is read after it (extract method). The method becomes the composition that runs them in order. A merge writes code the same at several sites once, as a module each site runs. Not a line of the Java changes until the replacement is authorized.
7. **Parity decides.** [data/cases.json](data/cases.json) holds every case, its answers keyed by the line of the call they answer, so one case runs on any writing. Every case runs on every writing through the Java kernel (circuit maintenance's `fixtureRunOf`, each provider's answer mocked and held to its contract). It is compared with what the original does on where it ends, the admissions it sends and the rows it writes.
8. **A difference is mended in the rules.** At revision 1 two cases differ, on every writing alike, so the modules are faithful to the method. The difference is the model's reading of one catch. The rule it teaches (`catch-unchecked`, revision 2) is kept with the case that proved it, every writing is written again, and every case holds.
9. **Replaced by digest.** The replacement is written by the profile's templates (`replace` in the rules): the annotations and head kept, so the web route and the desktop screens call it as before, and the body a call of the composition. The composition's revision and digest are pinned beside the code as data.
10. **The code names nothing the data holds.** What the scenes are about is [data/subject.json](data/subject.json): the repository and the method, the files read, what the method depends on, what a run is observed on, what the measures count, and the writings (their roles, from the first reading to the composition replaced, are worked out from their revisions). Each glyph is a role in [data/glyphs.json](data/glyphs.json), under circuit maintenance's glyph contract: the code imports it and names roles, never glyphs, and circuit maintenance's glyph guard holds every helper that takes a glyph to it. The check fails on a literal of any of them in the code, so the code sfx-platform takes as its pattern carries none.
11. **The circuit, the shell, the dock and the player are the designs' own.** Circuit maintenance's shell, lenses, tiles, chips, `ag-dock`, morph, splitter, camera framing, layout, drawing, lights, SEJ strip and feature reveal; the coding agent's code in colour; the frontend kernel's named layout; the scene player the designs share. [styles/foundry.css](styles/foundry.css) lays out only what those lack. Every panel is resized by the shared splitter, and every drawing is fitted by the camera, never scrolled.
12. **The repository stays in sight, as VS Code shows it.** Once a repository is read, its explorer stands on the right, between the work and the sidebar: every path the listing holds, folders first, compact folders, each file in its area's glyph and marked with what the reading did with it, the file the page is about highlighted as the open editor. Pressed, a file shows its record at its pointer, the process that listed it and, when it was read, its content; a folder opens and shows what it holds. Its words and marks are `surface.json` `explorer`, its panel is `look.json` `panels.explorer`, and nothing in it is typed.

## The measures

The intent's modernization dashboard, each measure worked out by the bundle from the estate, the writings and the runs, and drawn as tiles on the estate and the repository and as a row of icon guides beside each board: source coverage, behavioral coverage, decision extraction, authority coverage, capability duplication, dependency exposure, unresolved semantics and retirement readiness. Each one's popup says what it reveals and how it is counted ([data/surface.json](data/surface.json) `measures`).

## What is real, and what is the design's

- **Taken once, as text:** the organization's listing, as `gh repo list` gave it on the day in [data/org.json](data/org.json); sfx-springboot's file list, call sites, Host operations and collaborator signatures at its commit in [data/repos/sfx-springboot.json](data/repos/sfx-springboot.json); and the two files the scenes read, [WorkbenchService.java](data/code/sfx-springboot/WorkbenchService.java) and [ConsumerPersistenceTest.java](data/code/sfx-springboot/ConsumerPersistenceTest.java), each held to its digest. This page is published with the website, which is public. So a private repository is kept by its language and size only, never its name. sfx-springboot is named because the intent names it.
- **Worked out from them:** every count, every writing, every run, every measure and the replacement.
- **Simulated:** the model's share (data/model.json) and what the original does on each case (data/cases.json `original`, each observation tied to the lines that produce it and, for a test's case, to the assertion that holds it). The backend observes the original by running the repository as its own application with the Host stubbed by each case's answers (need `run-original`).

## How it is built

- [js/java.js](js/java.js): Java's syntax tree. [js/writer.js](js/writer.js): the SEJ written by rule, and the modules at a boundary.
- [scripts/bundle.mjs](scripts/bundle.mjs): every document held to its contract (every SEJ source to circuit maintenance's, every feature spec to its contract); every writing; every case run; the measures; the replacement.
- [js/view.js](js/view.js): the state each beat leaves and the five views drawn from it. [js/mount.js](js/mount.js): the shell in the browser and the scene player. [js/camera.js](js/camera.js): circuit maintenance's framing over each view's drawing. [js/review.js](js/review.js): the review page.
- [scripts/check.mjs](scripts/check.mjs): written by rule, every file placed, the modules faithful, the rule the differences taught, the replacement's head kept, every glyph in the app's sprite, every scene replayed as the player plays it with every part it names drawn, its narration written to be heard, its ending complete, every need's beats, and the integration plans holding.
- [scripts/take.mjs](scripts/take.mjs): the organization and the repository, taken. [scripts/serve.mjs](scripts/serve.mjs), [scripts/look.mjs](scripts/look.mjs).

## What the backend must add

From [data/needs.json](data/needs.json), each with the beats that rely on it: the place; GitHub as a source provider through the vault; file accounting; Java's syntax tree in the reading; the Java, Spring Boot and Jackson rules with revisions, the SEJ written by rule and credited; the model's share kept by line; collaborator signatures; ways in as circuits; every provider profiled onto the Java kernel; classified values; the module boundary and the merge; proposals with their ties; cases from tests and branches; the original run in isolation; parity tied on the circuit; the rule ratchet; the measures; and the replacement committed on the person's word.

## Cost

- **The bundle** is about 1.2 MB and is put together on request in about a second: five writings of `approve()` (well under 100 ms each), every case run on each (85 fixture runs), and the measures.
- **Opening a repository:** its listing and accounting, read once. **Inspecting:** a writing drawn once per source and cached. **A case:** one fixture run per writing, kept in the bundle.
- **What is kept:** the organization's listing and the repository's file list (a few hundred KB), the two copied files by digest, and the data under contracts. Nothing grows with the size of what is referenced: each case names its answers by line, and the writings are written from the one copy of the code.
