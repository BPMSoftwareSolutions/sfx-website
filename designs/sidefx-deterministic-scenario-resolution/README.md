# Deterministic scenario resolution

A converted project's public actions are resolved into scenarios by rule, never by a model. The research is [research.md](research.md) and the product decision is [SideFX-Deterministic-Scenario-Resolution.md](SideFX-Deterministic-Scenario-Resolution.md). Their offline qualification is kept as it was delivered, in [qualification](qualification/README.md).

Today, Project code's proposal asks a model which events belong together. This design replaces that one step.

- **The resolver.** It is a versioned rule set written as SEJ ([data/sej/resolve-scenario-obligation.json](data/sej/resolve-scenario-obligation.json)) and run through the kernel. It reads each action's facts and the obligations declared in scope, each declared in six facets: identity, intent, contracts, policies, evidence and bindings. Every action gets an explicit answer, never a score: `PROPOSED`, `RETAINED`, `AMBIGUOUS`, `INCOMPLETE`, `NO_MATCH`, `CONFLICT`, `STALE`, `INVALID_RULESET` or `NO_PROFILE`.
- **The scenarios document.** It is written from those answers. Every step of the revision is either claimed by an operation or given its reason by rule.
- **The model's part.** A model words labels only once the meaning is settled. With its wording turned off, the meaning's digest is the same.

It is three views of Project code, the coding agent's IDE for a project (`/circuit/agent?frontend=project`), where sfx-platform already draws a project's scenarios. It is drawn in circuit maintenance's shell:
- **Resolution.** The actions beside the obligations they serve, with an arrow for each answer. An open action is tied on its obligation's scenario circuit, one numbered tie for each facet, and the cases it was pressed on are cells beneath.
- **Scenarios.** The document, each scenario's circuit written by rule from its declaration, with its operations bound by content and its cases run through the page kernel. Every step no operation claims is listed with its reason.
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
| [resolve](prototype.html?scene=resolve) | The drawing project's seven buttons, resolved against the obligations in scope. Five are proposed for adding an item, as the qualification found. Paint it red is incomplete until its binding is supplied. Move right has no match until the agent scaffolds its obligation and it's declared. Then the scenarios document, its wording turned off with the meaning unchanged, and accepted. |
| [ambiguous](prototype.html?scene=ambiguous) | The layout team declares its own container obligation. The container button now fits two obligations on every facet, so the resolver says ambiguous and doesn't pick. The person settles it once, and the choice is kept as the button's identity. |
| [counterexample](prototype.html?scene=counterexample) | A revision raises the drawing's capacity, and five buttons conflict with the obligation they were accepted for. The full drawing's case is the counterexample, as the qualification measured it, drawn on the scenario's circuit. The change is reverted, and the evidence kept for that digest answers the new revision without observing again. |
| [stale](prototype.html?scene=stale) | A revision renames the buttons' callbacks. Every answer is stale until the buttons are observed again, then each is retained. The meaning's digest doesn't move, and each binding follows its content to its new place. |
| [rules](prototype.html?scene=rules) | The resolver itself, run on its seventeen fixtures through the kernel. These are the research's inventory cases in the six facets, some in both orders of declaration, each reaching the disposition it declares. |

## What it holds to

1. **An action resolves by rule.** Every answer is a run of the resolver's SEJ, through `fixtureRunOf` and the node kernel ([js/resolve.js](js/resolve.js) `run`), on facts the reading rules found ([data/project.json](data/project.json) `reading`). The answer doesn't depend on names, the order of declarations or presentation. The check holds the resolver to the research's own result: on the first revision, it proposes the five controls the qualification matched, and the scenario claims the qualification's 213 of 778 steps.
2. **Every answer is explicit, and accepted identities are kept.** One complete match is proposed and stays a proposal until the person accepts it. Two complete matches are ambiguous, and the person settles them once ([data/acts.json](data/acts.json)). An accepted identity is retained until evidence contradicts it, and a contradiction is a conflict, never a silent replacement.
3. **Evidence belongs to a digest.** A revision is named by the digest of its SEJ ([data/edits](data/edits) apply to the taken revision through circuit maintenance's `applySejEdits`). What each case observed is kept by that digest, so a revision with the same SEJ reuses it, and any other revision is stale until it's observed.
4. **A binding is checked by its content.** Each operation is bound to ranges of the project's circuits, and a range whose content moved is followed to its new place. The scenarios document carries two digests: its meaning, which leaves out labels and locations, and its binding, which is every range's content.
5. **Every step is accounted for, and discovery is counted apart.** Every step is claimed by an operation or given its reason by the reading's assignment rules. Discovery (triggers observed of triggers found) and resolution (actions settled of actions observed) are separate tiles, so an action nobody found can't inflate resolution.
6. **A verification stands on the circuit.** An open action is tied on its obligation's scenario circuit: identity, policy, input, and then each case. A tie pressed opens expected beside observed over its two ends, with the verdict.
7. **The code names nothing the data holds.** Obligations, scenarios, dispositions, acts, fixtures, revisions, actions, cases, changes and the reading's kinds are all data, and each glyph is a role in [data/glyphs.json](data/glyphs.json). The check fails on a literal of any of them in the code.
8. **The circuit, the shell, the dock and the player are the designs' own.** This design uses circuit maintenance's shell, lenses, tiles, chips, `ag-dock`, splitter, camera, layout, drawing, lights and SEJ strip, plus the scene player the designs share. [styles/sidefx-deterministic-scenario-resolution.css](styles/sidefx-deterministic-scenario-resolution.css) lays out only what those lack, and every fixed box it draws is declared in [data/fit.json](data/fit.json).

## What is real, and what is the design's

**Read where it is kept:**
- The drawing project's first revision, [data/taken/tiny-svg-editor.revision-1.sej.json](data/taken/tiny-svg-editor.revision-1.sej.json): every circuit as Project code's Download SEJ saves it, written from tiny-svg-editor by sfx-platform's page reader. Its digest is the revision the research qualified.
- The qualification's measurements of each control on a drawing with room, a full drawing and an active drag, read from [qualification/results/summary.json](qualification/results/summary.json) by its bytes.
- The qualification's counterexample at capacity 65.

**The design's own, under its contracts:**
- The four obligations and their feature specs ([data/obligations.json](data/obligations.json)).
- The revisions after the first, as SEJ edits.
- The observations the qualification didn't take ([data/evidence.json](data/evidence.json) `sets`), drawn dashed as simulated.
- The model's wording ([data/wording.json](data/wording.json)).

**Worked out from them:** every trigger, fact, answer, scenario, digest, coverage count and saving.

## What the backend must add

[data/needs.json](data/needs.json) lists each need, with the beats that rely on it and what meets it (`by`). Most of the foundation is already in sfx-platform at 6f74cd01: the reader, the feature spec, the project scenarios document, the scenario reader and the verifier all stay. What changes:

- **Proposal.** `propose-project-scenarios` resolves by rule instead of asking a model.
- **Resolver.** It becomes a capability of the catalogue, `resolve-scenario-obligation`.
- **Authoring.** Declaring an obligation, binding it to a project and keeping an accepted identity are catalogue authoring, which the estate stores: `declare-feature-obligation`, `bind-feature-obligation` and `retain-scenario-identity`.
- **Reader.** `read-code-into-circuit` answers each action's facts.
- **Page kernel.** The page kernel (`node-page`) records each case's setup, probes and event apart, by digest.
- **Scenario reader and document.** The scenario reader checks bindings by content, and the scenarios document carries its two digests.

What sfx-platform keeps is held to this design's contracts at the end of every scene: the scenarios document as the resolution writes it ([contracts/document.draft.schema.json](contracts/document.draft.schema.json)) and the record of every action's answer kept beside it ([contracts/resolution.draft.schema.json](contracts/resolution.draft.schema.json)). The integration plan is [docs/scenario-resolution-integration.md](../../docs/scenario-resolution-integration.md).

## Cost

- **The bundle** is about 410 KB, put together on request in about a third of a second. Most of it is the taken revision (440 KB on disk), read once by its bytes.
- **A resolution** runs the resolver once for each action. For the seven buttons that's about fifty milliseconds the first time, most of it spent reading the revision, and about five after that. Each run is kept by the digest of its facts and declarations, so a second press, a revision with the same SEJ, or a view drawn again runs nothing new. A revision that lands runs it once for each of its actions.
- **A view, a press, a tie:** each is computed from results already worked out. Nothing is copied: the revision is read where it is kept, and every observation and binding names what it covers by digest.
