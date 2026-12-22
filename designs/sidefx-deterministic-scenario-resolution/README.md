# Deterministic scenario resolution

A converted project's public actions are resolved into scenarios by rule, never by a model. The research is [research.md](research.md) and the product decision is [SideFX-Deterministic-Scenario-Resolution.md](SideFX-Deterministic-Scenario-Resolution.md). Their offline qualification is kept as it was delivered, in [qualification](qualification/README.md).

It's the first design under [Scenario-Driven Architecture](../../docs/scenario-driven-architecture.md), where the experience is the first upstream contract. The design is a view of the service `scenario-resolution`, declared in [data/experience-contract.json](data/experience-contract.json): an engineer responsible for a modernization reviews a converted project whose meaning is settled by rule. Every beat of every scene names the scenario of its canonical feature it demonstrates, and its caption speaks that scenario's language.

Today, Project code's proposal asks a model which events belong together, at most four scenarios each tied to an event port, and draws each function of the page as a circuit of its own: 31 circuits and 778 steps for the drawing project. This design replaces that step, and what it opens on. Its review is [assembly-review/review.md](assembly-review/review.md), and the review that put the experience upstream of it is [experience-contract/review.md](experience-contract/review.md).

- **Discovery within conversion.** Nothing waits on a press. When a revision is read into SEJ, its actions are observed on their cases and resolved in the same run, and again on every revision landed.
- **The resolver.** It is a versioned rule set written as SEJ ([data/sej/resolve-scenario-obligation.json](data/sej/resolve-scenario-obligation.json)) and run through the kernel. It reads each action's facts and the obligations declared in scope, each declared in six facets: identity, intent, contracts, policies, evidence and bindings. Every action gets an explicit answer, never a score: `PROPOSED`, `RETAINED`, `AMBIGUOUS`, `INCOMPLETE`, `NO_MATCH`, `CONFLICT`, `STALE`, `INVALID_RULESET` or `NO_PROFILE`.
- **The scenarios document.** It is written from those answers, beside the members the assembly declares (the IDE's save and the project's file reads and writes, which no button presses). Every step of the revision is either claimed by an operation or given its reason by rule. What an operation depends on is declared (the capability it invokes, the adapter that discharges it, the change it waits on), never read from its position.
- **The circuit assembly.** The default reveal after conversion. Every scenario is the canonical chip the ontology draws, every call between chips a typed connection, and what is still unresolved stands on a boundary beneath, never as an edge. Runs the page kernel recorded light paths over the same topology.
- **The model's part.** For an action no declaration explains, a model infers candidate responsibilities, each a draft obligation with the cases that tell it from the others ([data/inference.json](data/inference.json)). The rule tries them for that action's tie-out only, and only the catalogue's authoring admits one. A model also words labels once the meaning is settled. With every model off, the meaning's digest is the same.

It is two views of Project code, the coding agent's IDE for a project (`/circuit/agent?frontend=project`), drawn in circuit maintenance's shell:
- **Assembly.** It opens at OA2, the circuit assembly; *As read* shows the same revision as Project code draws it today. Pressing a chip, or a part of it, goes down one level at a time: OA3 the capability circuit, OA4 its scenario network (the cases it declares), OA5 one scenario cell run through the kernel, OA6 the Event's operations, OA7 the project's own circuits behind an operation, and OA8 a step's provider and kernel. Every level above stays a crumb on the path. The six facets light the parts of the one chip they govern. An open action is tied on its candidate chip, one numbered tie for each facet.
- **Rules.** The resolver's own circuit, run on its fixtures.

This is a design, under [AGENTS.md rule 7](../../AGENTS.md). It draws what should be and shows it working by simulation. It calls no model, admits no run and touches nothing outside this folder. What the backend can't do yet is drawn working and recorded as a need ([data/needs.json](data/needs.json)), never left out.

## Run it

```
node designs/sidefx-deterministic-scenario-resolution/scripts/serve.mjs            http://127.0.0.1:4433/designs/sidefx-deterministic-scenario-resolution/, and every scene's address
node designs/sidefx-deterministic-scenario-resolution/scripts/check.mjs            every check, in about thirty seconds
node designs/sidefx-deterministic-scenario-resolution/scripts/look.mjs <out-dir>   screenshots as a person sees them (a walk, not a check); --only review,beats-resolve,…
```

Simulated data only: no sign-in, no estate, no model called, no run admitted.

## The scenes

Every use case in [data/uses.json](data/uses.json) is a scene, and each scene ends on what it saved the person.

| Scene | What it shows |
|---|---|
| [resolve](prototype.html?scene=resolve) | The drawing project as Project code draws it today, then discovered within its conversion: the assembly of canonical chips, typed calls and the unresolved boundary. Five buttons are proposed for adding an item, as the qualification found, tied out on the chip. Paint it red is incomplete until its binding is supplied; Move right has no match: the agent infers two candidate responsibilities, the case with room to the right rules one out, and the person admits the other through the catalogue's authoring. Then the wording turned off with the meaning unchanged, and the proposals accepted. |
| [assembly](prototype.html?scene=assembly) | The save flow, proposed until a run overlays it: a verified save, a readback mismatch and a save during a drag, recorded through the page kernel. The chip is drilled from the assembly to the capability it calls, the page's own circuits behind an operation, and how the kernel realizes one step. |
| [ambiguous](prototype.html?scene=ambiguous) | The layout team declares its own container obligation. The container button now fits two obligations on every facet, so the resolver says ambiguous and leaves it on the boundary. The person settles it once on the chip, and the choice is kept as the button's identity. |
| [counterexample](prototype.html?scene=counterexample) | A revision raises the drawing's capacity, and five buttons conflict with the obligation they were accepted for. The full drawing's case is the counterexample, run on the chip. The change is reverted, and the evidence kept for that digest answers the new revision without observing again. |
| [stale](prototype.html?scene=stale) | A revision renames the buttons' callbacks. Every answer is stale until discovery observes the buttons again, then each is retained. The meaning's digest doesn't move, and each binding follows its content to its new place on the mechanic circuits under the chip. |
| [rules](prototype.html?scene=rules) | The resolver itself, run on its seventeen fixtures through the kernel. These are the research's inventory cases in the six facets, some in both orders of declaration, each reaching the disposition it declares. |

## What it holds to

1. **An action resolves by rule.** Every answer is a run of the resolver's SEJ, through `fixtureRunOf` and the node kernel ([js/resolve.js](js/resolve.js) `run`), on facts the reading rules found ([data/project.json](data/project.json) `reading`). The answer doesn't depend on names, the order of declarations or presentation. The check holds the resolver to the research's own result: on the first revision, it proposes the five controls the qualification matched, and the scenario claims the qualification's 213 of 778 steps.
2. **Every answer is explicit, and accepted identities are kept.** One complete match is proposed and stays a proposal until the person accepts it. Two complete matches are ambiguous, and the person settles them once ([data/acts.json](data/acts.json)). An accepted identity is retained until evidence contradicts it, and a contradiction is a conflict, never a silent replacement.
3. **Evidence belongs to a digest.** A revision is named by the digest of its SEJ ([data/edits](data/edits) apply to the taken revision through circuit maintenance's `applySejEdits`). What each case observed is kept by that digest, so a revision with the same SEJ reuses it, and any other revision is stale until it's observed.
4. **A binding is checked by its content.** Each operation is bound to ranges of the project's circuits, and a range whose content moved is followed to its new place. The scenarios document carries two digests: its meaning, which leaves out labels and locations, and its binding, which is every range's content.
5. **Every step is accounted for, and discovery is counted apart.** Every step is claimed by an operation or given its reason by the reading's assignment rules. Discovery (triggers observed of triggers found) and resolution (actions settled of actions observed) are separate tiles, so an action nobody found can't inflate resolution.
6. **A verification stands on the chip.** An open action is tied on its candidate's chip: identity, policy, input, and then each case. A tie pressed opens expected beside observed over its two ends, with the verdict.
7. **One chip, at every level.** The assembly, the chip opened, its cases, its Event, the circuits behind an operation and a step's provider are drilled into by pressing the chip's own parts, never chosen from a list ([data/surface.json](data/surface.json) `levels`). Every member and every resolved scenario is the same kind of chip, held to the same document contract.
8. **Runs are recorded and held, then overlaid.** The assembly review's runs ([assembly-review/observations.json](assembly-review/observations.json), pinned in [data/assembly.json](data/assembly.json) by its bytes) are held visit by visit: each visit came through a call its parent declares and answered a variant its chip declares, with one root ([js/resolve.js](js/resolve.js) `trace`). They light the topology and never change it.
9. **The code names nothing the data holds.** Obligations, scenarios, dispositions, acts, fixtures, revisions, actions, cases, changes and the reading's kinds are all data, and each glyph is a role in [data/glyphs.json](data/glyphs.json). The check fails on a literal of any of them in the code.
10. **Every beat serves the experience contract.** Each beat names the feature's scenario it demonstrates and the obligations it touches (`serves`, required by [contracts/scene.draft.schema.json](contracts/scene.draft.schema.json)). The check holds it both ways: every beat serves a scenario of the feature, and every scenario and every obligation is demonstrated by a beat. The feature's story is for the service's consumer, and whatever realizes the service is what a need is met by. The player draws the reference beside the caption, the scenario in Gherkin (Given its input, When its event, Then its outcome), shown on hover or focus and never read out, and the review page shows each use case with the scenarios its scene demonstrates in the same Gherkin.
11. **Inference proposes, the rule decides, and the governing process admits.** An inferred candidate is tried by the resolver for the tie-out of the action it was inferred for ([js/view.js](js/view.js) `resAt`), while the action keeps its own disposition and no other action reads the candidate. It becomes a declaration only by the act `admit-candidate` ([data/acts.json](data/acts.json)), by the catalogue's authoring.
12. **The circuit, the shell, the dock and the player are the designs' own.** This design uses circuit maintenance's shell, lenses, tiles, chips, `ag-dock`, splitter, camera, layout, drawing, lights, SEJ strip and its estate grammar for the assembly, plus the scene player the designs share. [styles/sidefx-deterministic-scenario-resolution.css](styles/sidefx-deterministic-scenario-resolution.css) lays out only what those lack, and every fixed box it draws is declared in [data/fit.json](data/fit.json).

## What is real, and what is the design's

**Read where it is kept:**
- The drawing project's first revision, [data/taken/tiny-svg-editor.revision-1.sej.json](data/taken/tiny-svg-editor.revision-1.sej.json): every circuit as Project code's Download SEJ saves it, written from tiny-svg-editor by sfx-platform's page reader. Its digest is the revision the research qualified.
- The qualification's measurements of each control on a drawing with room, a full drawing and an active drag, read from [qualification/results/summary.json](qualification/results/summary.json) by its bytes.
- The qualification's counterexample at capacity 65.
- The assembly review's three recorded runs of the save flow, [assembly-review/observations.json](assembly-review/observations.json), by its bytes.

**The design's own, under its contracts:**
- The obligations, the members the assembly declares and their feature specs ([data/obligations.json](data/obligations.json), [data/assembly.json](data/assembly.json)).
- The revisions after the first, as SEJ edits.
- The observations the qualification didn't take ([data/evidence.json](data/evidence.json) `sets`), drawn dashed as simulated.
- The experience contract: the service and its canonical feature ([data/experience-contract.json](data/experience-contract.json)).
- What the agent infers ([data/inference.json](data/inference.json)).
- The model's wording ([data/wording.json](data/wording.json)).

**Worked out from them:** every trigger, fact, answer, scenario, typed call, boundary, digest, coverage count and saving.

## What the backend must add

[data/needs.json](data/needs.json) lists each need, with the beats that rely on it and what meets it (`by`). Most of the foundation is already in sfx-platform at 6f74cd01: the reader, the feature spec, the project scenarios document, the scenario reader and the verifier all stay. What changes:

- **Proposal.** `propose-project-scenarios` runs within conversion and resolves by rule instead of asking a model to group, and its question's cap of four scenarios, each tied to an event port, goes with it. For an action no declaration explains, it infers candidate responsibilities and tries them by rule, never admitting one.
- **Project code.** It opens on the assembly, drawn with the estate grammar the console already uses, and draws every scenario as the canonical chip instead of an HTML card of its own. Execution relationships are the declared calls, never a sequence made from operation order. Recorded runs are joined to the chips by their invocations and overlaid.
- **Resolver.** It becomes a capability of the catalogue, `resolve-scenario-obligation`.
- **Authoring.** Declaring an obligation (an admitted candidate among them), binding it to a project and keeping an accepted identity are catalogue authoring, which the estate stores: `declare-feature-obligation`, `bind-feature-obligation` and `retain-scenario-identity`.
- **Reader.** `read-code-into-circuit` answers each action's facts.
- **Page kernel.** The page kernel (`node-page`) records each case's setup, probes and event apart, by digest.
- **Scenario reader and document.** The scenario reader checks bindings by content, and the scenarios document carries its two digests.

What sfx-platform keeps is held to this design's contracts at the end of every scene: the scenarios document as the resolution writes it ([contracts/document.draft.schema.json](contracts/document.draft.schema.json)) and the record of every action's answer kept beside it ([contracts/resolution.draft.schema.json](contracts/resolution.draft.schema.json)). The integration plan is [docs/scenario-resolution-integration.md](../../docs/scenario-resolution-integration.md).

## Cost

- **The bundle** is about 450 KB, put together on request in about a third of a second. Most of it is the taken revision (440 KB on disk), read once by its bytes.
- **A resolution** runs the resolver once for each action. For the seven buttons that's about fifty milliseconds the first time, most of it spent reading the revision, and about five after that. Each run is kept by the digest of its facts and declarations, so a second discovery, a revision with the same SEJ, or a view drawn again runs nothing new. A revision that lands runs it once for each of its actions. An inference runs it once more for the action it was made for, with the candidates beside the declarations.
- **The assembly** is computed once for each state from the document and the declarations; a run's overlay reads the recorded trace once and keeps it by revision and case.
- **A view, a press, a tie:** each is computed from results already worked out. Nothing is copied: the revision is read where it is kept, and every observation and binding names what it covers by digest.
