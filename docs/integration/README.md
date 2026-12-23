# Scene and screen coverage: every integration plan traced to sfx-platform, and proved

**For:** sfx-platform's coding agent, reading an integration plan, and whoever writes or revises one here.

The owner, 2026-12-12: “There needs to be a clear mapping in the documentation that captures all design scenes and screens, and how they need to be integrated in sfx-platform with complete traceability and validation in a data-driven approach (JSON schema and contracts) so that when the sfx-platform agent is done with a specific integration plan, it can validate that all scenes and screens are covered (leveraging screenshots, logs, contracts, css, etc.).”

Every integration plan written for sfx-platform carries a **coverage map**: a JSON document, under a contract, that names every scene, chapter and beat of the designs it adopts, every screen, every capture each screen needs, every declared panel, every contract and stylesheet taken from the design, and the runtime kernel every provider a circuit draws must stand under. The map is generated from the designs' own data and never typed, so its counts can't drift from the designs. sfx-platform adopts the map with the design, writes an **evidence ledger** against it as the work lands, and a **verifier** tells it, item by item, what is proved and what is not. A plan is done only when the verifier says complete.

Before this, each plan gave its scenes' counts in prose, typed by hand, and they drifted: Run Analysis said 114 steps and its `recover` scene 13, where the scenes held 119 and 18 at the plan's own commit; the coding agent's plan pinned `9ddfbb27` as the commit that last changed the design, and counted 282 beats there, but the design changed after it and holds 281; and circuit maintenance's 17 scenes, the console's own design, were in no plan at all (the parity design's build guide replays four of them). The map closes all three.

## The prose never drifts

The owner, 2026-12-16: “update the integration docs for sfx-platform. The documents should never drift”.

A map and a coverage section can't drift, since the tool writes them. The prose around them did: the frontend kernel plan said its design supplied seven scenes when it supplied eighteen, quoted 3,820 steps where the writer writes 3,823, and its needs table lacked a need its own scene reaches, while the API catalogue plan cited by number a decision that had since become a named section. So the rest of a plan is held too, by the same tool, every time:

- **Every value the prose quotes from a design is a fact.** It stands between `<!--fact:<name>-->` and `<!--/fact-->`, and the plan's mapping names its source (`facts`, contract [contracts/plan.draft.schema.json](contracts/plan.draft.schema.json) `fact`): a value at a pointer in a design's file, a count or list of what a pointer, a design's folder or a coverage map holds, a file's digest or line count, or a map's size. Its form says how it reads (3,823, thirteen, Thirteen, code, a list of code, KB). The tool writes it; nobody types it. A marker naming no fact, or a fact no marker uses, is a finding. The README's own values are facts too, mapped in [readme.json](readme.json). A dated record (what a revision changed on its day, what sfx-platform held at a commit) stays as written, since it is history and not the design's state.
- **Every reference holds.** Every link reaches its file and, where it names one, its heading; every `designs/…` path is there; every design file the prose calls the design's is one; every decision a plan cites by number is one of its own.
- **Every needs table is the design's.** A plan whose mapping names its needs (`needs`: the design's needs file, where a need names its scenes, and the heading of the table) lists, in that table's first column, exactly the needs its own scenes reach. Where the design names what meets each need (`needs.by`), the table names exactly that beside it, so what meets a need has the design's name and never one sfx-platform has to choose. A row the build adds in words (*The build's*) is the plan's own.
- **Every adopted design's check holds them.** The check of each design a plan adopts ends by holding every plan and this README (`holdIntegration` or `integrationHolds` in [scripts/coverage.mjs](scripts/coverage.mjs), about a second), so a design never changes without the plans written for sfx-platform following it: what the data gives is written by running the tool, and what the prose says wrongly is corrected in the prose.

A number the prose needs and no data gives is pinned in the design first, held by the design's check (as the frontend kernel's inspection pins its writing's measures in `written.measures`), then quoted as a fact. Counts in a code block a plan hands over as text (a file listing, a row to paste) aren't quoted at all, since a fact marker there would be pasted with it.

## Every section binds upstream

The owner, 2026-12-22: “The 700+ lines of documentation holds no value if that information can not be bound by upstream contracts. Make sure everything in the documentation has bindable upstream contracts”.

A plan is downstream of its design's experience contract ([the governing principle](../scenario-driven-architecture.md)), so every part of it is bound to that contract. The binding is data, and the tool holds it and writes it:

- **Every section names what it carries out.** The plan's mapping (`binds`, contract [contracts/plan.draft.schema.json](contracts/plan.draft.schema.json)) gives each `##` and `###` heading the scenarios of the experience contract's features it carries out (`scene/scenario`), the consumer contracts that carry them out, and the contracts they hold. The tool writes that binding under the heading (`<!--bound-->…<!--/bound-->`), each feature linked, and nobody types it.
- **Every binding holds.** Each scenario is one of the features'. Each consumer is one of the contract's, and serves one of the section's scenarios. Each contract is one the plan takes from the design, or one a consumer consumes or produces. A heading with no binding, or a binding with no heading, is a finding.
- **Nothing upstream goes unplanned.** Every scenario is named, as written and not only through a `*`, by some section, and every consumer is bound by one. When a feature renames or adds a scenario, the plan fails until a section carries it out.
- **What a consumer must never do is its contract's.** A plan's list of what must not be done (`binds.never`) is written from each consumer contract's `never`, between the never markers. A rule the plan needs and no consumer holds goes into the consumer's contract first, then into the plan.
- **sfx-platform proves each section.** The coverage map carries every section with the beats that demonstrate its scenarios (`sections`), and the verifier reports each section evidenced when every one of those beats holds.

A plan whose design owes its experience contract owes its bindings too, and pays them in the same piece of work.

## The ten plans and their maps

| Plan | Map | Designs it owns |
|---|---|---|
| [The shared SEJ engine](../sej-engine-integration.md#coverage-every-scene-and-screen-traced-and-proved) | [coverage/sej-engine.json](coverage/sej-engine.json) | Every scene of circuit maintenance, played on Maintenance; the console's two pages (capability maintenance); the shell's bar and dock on every place (the parity design) |
| [API catalogue maintenance](../api-catalogue-maintenance-integration.md#coverage-every-scene-and-screen-traced-and-proved) | [coverage/api-catalogue-maintenance.json](coverage/api-catalogue-maintenance.json) | Every scene of API catalogue maintenance, the frontend kernel's four reader scenes (`trace`, `inspection`, `request`, `activate`), and every scene of the capability foundation's Lifecycle view |
| [The coding agent](../coding-agent-integration.md#coverage-every-scene-and-screen-traced-and-proved) | [coverage/coding-agent.json](coverage/coding-agent.json) | Every scene of the coding agent |
| [Run Analysis](../run-analysis-integration.md#coverage-every-scene-and-screen-traced-and-proved) | [coverage/run-analysis.json](coverage/run-analysis.json) | Every scene of Run Analysis |
| [The capability experience](../capability-experience-integration.md#coverage-every-scene-and-screen-traced-and-proved) | [coverage/capability-experience.json](coverage/capability-experience.json) | Its run and alignment pages in every state of the repair walk, the second run, the empty state and the switch both ways |
| [The frontend kernel](../frontend-kernel-integration.md#coverage-every-scene-and-screen-traced-and-proved) | [coverage/frontend-kernel.json](coverage/frontend-kernel.json) | The frontend kernel's conversion, document and IDE scenes (`navigation`, `playback-clock`, `load`, `stock`, `click`), its thirteen inspection scenes (`inspect-*`), its Files and Kernel screens, and the IDE's views each given the whole screen, played in the coding agent's place (Frontend kernel) |
| [Troubleshooting from every angle](../troubleshooting-integration.md#coverage-every-scene-and-screen-traced-and-proved) | [coverage/troubleshooting.json](coverage/troubleshooting.json) | Every scene of troubleshooting, played in the agent's dock (Troubleshoot) across the shell's places |
| [SideFX Foundry](../foundry-integration.md#coverage-every-scene-and-screen-traced-and-proved) | [coverage/foundry.json](coverage/foundry.json) | Every scene of the foundry, played on its place (SideFX Foundry): the organization connected, a repository's approval reconstructed into modules, proved against the original and replaced |
| [Formal verification](../formal-verification-integration.md#coverage-every-scene-and-screen-traced-and-proved) | [coverage/formal-verification.json](coverage/formal-verification.json) | Every scene of formal verification, played on Verification, a view of Explorer: obligations derived and discharged, a counterexample kept as a fixture, kernels, interleavings, the estate's trace and the business's records, and the ledger |
| [Transform a repository into scenario circuits](../scenario-resolution-integration.md#coverage-every-scene-and-screen-traced-and-proved) | [coverage/scenario-resolution.json](coverage/scenario-resolution.json) | In Project code, Transform accounts for the whole repository in canonical features and executable scenario circuits. Verify checks the outcomes and downstream consumers with computational fixtures. Publish persists the verified features and circuits in cloud storage. Execute runs a published circuit on a new input through its bound kernels. |

Every scene of every design a plan names is owned by exactly one plan; the tool fails when one is owned by none or by two. Each plan's own section, between its coverage markers, is written by the tool from its map: the designs and where they play, every scene with its screens in order, the screens without a scene, the surfaces and their panels, the captures, and what is taken from the designs.

## The terms

- **Scene:** a design's played story, `designs/<design>/data/scenes/<scene>.json`. Its id in a map is `<design>/<scene>`.
- **Chapter and beat:** a scene is chapters of beats; a beat is one step a person (or, with `by: "repair"`, the repair agent with its own cursor) takes. A beat's id is `<design>/<scene>/<chapter>/<beat>`.
- **Hook:** a `data-t` target a beat acts on: what it clicks, hovers, types into, selects in, chooses from, pastes into or opens a menu on. The map lists each beat's hooks, so the replay can hold that each is on the screen before the beat acts.
- **Screen:** what the page shows where a chapter ends, id `<design>/<scene>/<chapter>`, reached by replaying the scene through that chapter's last beat. A design that draws a page no scene plays (the experience's pages in each walk state, the shell on each place) declares its screens in the plan's mapping, each reached by an address and what is done there; a screen for every combination of its axes' values, each read from the design's data.
- **Surface:** the sfx-platform place, page or view a screen plays on, with its address, the module that draws it, its stylesheet and its declared panels (read from the design's `panels`).
- **Kernel.** Each provider in a circuit has one wire to the runtime that runs it ([the shared engine's decision 11](../sej-engine-integration.md#11-every-circuit-stands-its-runtime-kernels-over-its-providers)). The plan marks each surface that draws circuits and names the kernels document the drawing uses. Project code uses the [frontend kernel document](../../designs/frontend-kernel/data/kernels.json), which includes the page kernel and its host profiles. The map pins the document by digest. A provider's profile or its port's declared language selects its kernel. Otherwise the generic capability invocation uses the run's kernel, defaulting to the document's first kernel.
- **Experience contract:** the first upstream contract of a design ([Scenario-Driven Architecture](../scenario-driven-architecture.md)), kept as its `data/experience-contract.json`: the service a design is a view of, with its consumer, goal and sides, and one canonical feature per scene. The map identifies the service, each scene’s `.feature` file and the contract digest. Each step’s `serves` records its scenario, subject obligations, exact Gherkin caption, ordered provider IDs and visible evidence fields for each clause. A design without one is marked `experience: "owed"`, and `totals.owed` counts those beats; it's brought under the principle in the work that next changes its scenes.
- **Capture:** one screen in one client, theme and size: `<screen>@<client>-<theme>-<width>`. The plan's mapping says which screens are captured how (every screen in both clients and both themes; each scene's last screen at a phone's width where the design draws one).

## The documents

| Document | Contract | Written by |
|---|---|---|
| `plans/<plan>.json`: what the plan maps onto sfx-platform (the designs and scenes it owns, the surfaces, the screens without a scene, the captures) | [contracts/plan.draft.schema.json](contracts/plan.draft.schema.json) | By hand, from the plan's own decisions |
| `coverage/<plan>.json`: the coverage map | [contracts/coverage.draft.schema.json](contracts/coverage.draft.schema.json) | `scripts/coverage.mjs`, from the mapping and the designs' data |
| The plan's coverage section, between `<!-- coverage:begin` and `<!-- coverage:end -->` | | `scripts/coverage.mjs` |
| Every fact in a plan's prose, between `<!--fact:<name>-->` and `<!--/fact-->`, from its source in the plan's `facts`; every reference and needs table held | [contracts/plan.draft.schema.json](contracts/plan.draft.schema.json) `fact`, `needs` | `scripts/coverage.mjs` with [scripts/prose.mjs](scripts/prose.mjs) |
| `readme.json`: the values this README quotes | [contracts/readme.draft.schema.json](contracts/readme.draft.schema.json) | By hand; the values themselves by `scripts/coverage.mjs` |
| The evidence ledger, kept in sfx-platform | [contracts/evidence.draft.schema.json](contracts/evidence.draft.schema.json) | sfx-platform's own tools; [examples/evidence.json](examples/evidence.json) is a worked example, generated, for the first chapter of Run Analysis's first scene |

```
node docs/integration/scripts/coverage.mjs            write every map, every plan's section and facts, this README's facts and the example (a second or two)
node docs/integration/scripts/coverage.mjs --check    exit 1 when any is not what the designs' data gives, a reference or needs table doesn't hold,
                                                      or anything breaks its contract (every adopted design's check runs this too)
node docs/integration/scripts/coverage.mjs --verify <map> <ledger> [--root <dir>]   the verifier
```

**When a design changes,** its plan's map changes with it: run the tool, and the map, the plan's section, its facts and the example are written again. `--check`, and the design's own check, fail until they are, and until what the prose says by hand still holds. A revised plan carries its new map, and sfx-platform adopts it with the revision; a ledger made against the old map no longer verifies (its `map` digest names the old one), so the evidence is made again for what changed.

**A new plan** gets its mapping in `plans/`, its coverage markers under a heading *Coverage: every scene and screen, traced and proved* before its Tests, and the adoption, evidence and verification its siblings have.

## In sfx-platform: adopt, evidence, verify

Everything below is made in sfx-platform, by its own agent, in its own source. Nothing in sfx-platform reads, imports, links or pins sfx-website: the map names designs, scenes and contracts by id and digest and no path of this repository, and it is taken once with the design, as text, like the design's other data. The shared SEJ engine plan, adopted first, lays down the folder, the contracts, the verifier and the capture tool once; each later plan adds its map and its evidence.

```
docs/coverage/
  coverage.schema.json  evidence.schema.json      the contracts, .draft dropped
  <plan>.json                                     each plan's map, taken from docs/integration/coverage/<plan>.json
  <plan>.evidence.json                            its ledger, written by the gate below, never by hand
.coverage/<plan>/                                 the screenshots, console logs, run logs and each tool's piece of the ledger (gitignored)
tools/coverage/
  coverage.mjs                                    the gate: collects the pieces into the ledger and verifies it (verify, taken as sfx-platform's own)
  capture.mjs                                     each capture the map names, shot
  coverage.test.mjs                               every map and ledger held to its contract, and every ledger to its map's digest
```

**The evidence, as the work lands.** Each tool writes its piece into `.coverage/<plan>/` when run with `SFX_COVERAGE=<plan>`:

| Evidence | Written by | What it holds | Why it is cheap |
|---|---|---|---|
| A beat's replay and hooks | The plan's scene replay test | Each beat replayed through the page's own step and held to what the design pins there; each hook the map names found on the screen the state before it draws; the digest of the view data the page drew; and, where the beat serves a scenario of its design's experience contract, that scenario as the `reference` drawn beside its caption | It is the replay the plan already requires, writing what it already knows |
| A capture's screenshot, console and admissions | `tools/coverage/capture.mjs` | For each capture the map names: the client opened (the web app in the inspection browser, the desktop app in Electron, as `desktop/test/experience-desktop.mjs` opens it), the theme and size set, the screen reached by replaying its scene through its beat with the page's own step answered from the kept evidence (or at its address, then as its reach says), the redraw waited for; then the PNG, the console log with its errors and warnings counted, and every run the page admitted (none) | One page load and a replay per capture, no inference: nobody looks at the shots one by one, the verifier reads the ledger, and the owner looks at what they choose |
| A panel's handle and variable | The capture tool, on the first capture whose screen draws the panel | Its handle on its edge, dragged, moved by the arrow keys, hidden and brought back, its size kept over a reload; the CSS variable its size was read from; whether any rule fixes its size along its edge | Once per panel, not per screen |
| A capture's providers and kernels | `tools/coverage/capture.mjs`, on each capture of a screen on a surface that draws circuits | Every provider the drawing has (on the alignment page, every operation that calls one names it), the kernel it is wired to, how that kernel runs it (its profile or the generic capability invocation), its wires to a kernel, and the kernel the run names, read from the view data the page drew | Read from the drawing the screenshot already made |
| A contract held | The page's contracts test | Each design contract the map lists, as the sfx-platform contract it became, held by every document registered to it | Already a test of every plan |
| A stylesheet carried | The page's stylesheet check | Every declaration of the design's stylesheet, as taken, standing in sfx-platform's stylesheet value for value under its scope, in both themes | One parse of each sheet |

**The gate.** `node tools/coverage/coverage.mjs <plan>` collects the pieces into `docs/coverage/<plan>.evidence.json`, with each run (the tool, the client, its log by SHA-256, passed or not) and every file by its SHA-256, holds it to `evidence.schema.json`, and verifies it against `docs/coverage/<plan>.json`, with every file read from `.coverage/<plan>/` and held to its digest. It prints each scene's beats held and screens captured, then each finding, and exits 1 until it is complete.

**Complete** means, by the map's own `evidence` rules:

- every step replayed with its hooks found, its rendered scenario identity recorded as `reference`, the visible Gherkin text as `caption`, the ordered identities of the highlighted providers as `providers` and the distinct evidence fields visible outside the caption in reading order as `visuals.given`, `visuals.when` and `visuals.then` wherever the design holds an experience contract,
- every capture shot, its console clean, and nothing admitted;
- every panel of every surface evidenced on a capture of a screen on that surface: its handle working, sized by its own variable, no fixed size;
- every capture on a surface that draws circuits recording its providers, each standing under the kernel the rule gives it and wired to it once, and every such surface with a capture that draws a provider;
- every adopted contract held, and every stylesheet carried;
- every run passed, and every file the one its digest names;
- and nothing in the ledger the map does not name.

**Complete proves the views, never the address.** Replays and captures answered from the kept evidence show that sfx-platform's views draw the design. They don't show that a person reaches them. Before a plan is handed back, the surface's own address opens on those same views for real data, and the agent's one walk opens it there as a person does, with no capture host and no seeded state. An address that still draws the earlier screen, a disabled command or an "unavailable" note fails the plan, whatever the gate says. The owner, 2026-12-22, on Project code opening a project on the earlier IDE with Transform disabled while the gate held every beat: “There's no way I should be seeing this screen in project code (sfx-platform). Did it not integrate the experience contracts correctly??”

**Complete proves the views, never the fulfillment.** A replay of kept evidence shows that a view draws that evidence, not that anything produces it. Where a design holds an experience contract, a scenario is fulfilled only by a real execution of the real modules that reaches its outcome on project data, or by its fixture run through the kernel with only an external provider's answer mocked. The plan's record states each scenario's fulfillment from those executions alone. It never counts a replay, a capture, a hand-built value or a stand-in service as one, and never reports a scene complete on its replay. sfx-platform's audit of Project code, 2026-12-22, found a scene reported complete whose 73 of 73 beats were replays, and no scenario fulfilled.

The agent runs the gate before it hands the plan back, and pastes its last lines into the plan's record. Its share of verification stays what [sdlc.md](../sdlc.md#who-does-what) says, the checks and one walk of what it changed; the gate is how it shows every scene and screen is there. The owner then proves the plan locally and gives the word to push.

## What it costs

| What | Cost | Grows with |
|---|---|---|
| A map in sfx-website | <!--fact:map-smallest-->31 KB<!--/fact--> (troubleshooting) to <!--fact:map-largest-->724 KB<!--/fact--> (the API catalogue) of JSON each, computed in a second or two from files already here; no read of the estate | The designs' scenes |
| The beats' evidence | Nothing beyond the replay the plan already runs | The beats |
| The captures | One page load and a replay per capture: <!--fact:captures-troubleshooting-->40<!--/fact--> for troubleshooting, <!--fact:captures-run-analysis-->142<!--/fact--> for Run Analysis, <!--fact:captures-frontend-kernel-->356<!--/fact--> for the frontend kernel, <!--fact:captures-coding-agent-->304<!--/fact--> for the coding agent, <!--fact:captures-capability-experience-->400<!--/fact--> for the experience, <!--fact:captures-sej-engine-->482<!--/fact--> for the shared engine, <!--fact:captures-api-catalogue-maintenance-->962<!--/fact--> for the API catalogue, <!--fact:captures-foundry-->142<!--/fact--> for the foundry, <!--fact:captures-formal-verification-->108<!--/fact--> for formal verification, <!--fact:captures-scenario-resolution-->118<!--/fact--> for scenario resolution. Their time is measured at the first run and recorded in the plan's record. No inference | The screens, times clients, themes and sizes |
| The screenshots | About 150 to 400 KB each, kept under `.coverage/` on the machine that made them, never committed; the ledger names each by its SHA-256 | The captures |
| The kernels' evidence | A few dozen bytes per provider drawn, on each capture of a screen that draws circuits; read from the drawing the capture already made | The providers each screen draws |
| The ledger | A few hundred bytes per beat and per capture, committed | The map |
| The verifier | Reads the map and the ledger, and with `--root` hashes each file once | The captures |
