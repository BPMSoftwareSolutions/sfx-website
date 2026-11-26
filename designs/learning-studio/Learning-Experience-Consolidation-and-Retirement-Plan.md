# Learning Studio consolidation and retirement — execution specification

**Revision:** 2, November 26, 2026. This document replaces revision 1 in full. Revision 1 will not be available in the repo for agents to review because that would cause potential confusion and context contamination.

**Source baseline:** `BPMSoftwareSolutions/sfx-website` at `6144c1780d4304b0db1bf314a011ba6c66899cb7`. The repository advanced from the first assessment at `62fb326bf7f6fd9c3c3ff643afcb54da54c13837` by one commit, changing only `test/contracts/workspace-coach.test.js`.

**Status:** Product scope, content selection, route behavior, shared-code disposition, stored-data treatment, verification obligations, and cutover order are fixed below. This planning review has not changed repository files or run implementation tests. The counts below describe required changes, not completed changes.

## 1. Binding decisions

Revision 1 left decisions to implementation through phrases such as “convert selectively,” “keep where consumed,” “assign a neutral owner,” and “if a URL needs continuity.” Those alternatives are withdrawn. The following decisions govern implementation.

| ID | Fixed decision |
| --- | --- |
| D01 | The product retains the name **Learning Studio**. Its catalog heading becomes **Situations**. |
| D02 | The sole published learning workspace at cutover is the existing `sre-dashboard` placement backed by `retail-settlement-sre`. Its current dashboard, model, spatial figures, reports, configuration choices, remedies, and coach remain the foundation. |
| D03 | Retire the course/module/lesson/clinic/worked-lab/review delivery model. Delete its handlers, page renderers, runtime, authoring contracts, generated registrations, observations, tests, tooling, and active curriculum data as specified below. |
| D04 | Carry forward the settlement obligation, three stakeholders, eight invariants, and six scenario requirements enumerated in section 3. Convert no other course or lab content in this change. |
| D05 | Preserve generic **pattern and estate** scene authoring and access to saved generic scenes. Remove the **world** lesson-authoring grammar, lesson-world player, and authored-outcome simulator. |
| D06 | Keep shared implementation filenames and schema ID stems unless an extraction is expressly listed. Perform no cosmetic rename campaign. A learning-prefixed name does not make a shared component obsolete. |
| D07 | Preserve existing workspace/report/figure/coach URLs and their supported query state. Retired course and activity URLs return the application's existing authenticated 404 response. Create no redirect registry or compatibility lesson renderer. |
| D08 | Preserve existing saved coach, conversation, composition, model-call, and artifact records, identities, ownership, and digests. Perform no bulk data migration, deletion, or digest rewrite. Historical world records receive read-only metadata treatment on the existing builder detail route. |
| D09 | The catalog is derived from workspace placements. Do not introduce a second catalog of courses, investigations, or technology tracks. The generic Scene Builder remains an authoring tool linked through navigation. |
| D10 | Preserve individual spatial entities and the adopted SRE spatial specification. A declaration of 100 stores produces 100 individually represented stores; 682 produces 682. Introduce no representatives, sampling, grouping substitutions, or arbitrary population cap. |
| D11 | Preserve the existing simulation, provider bindings, health calculation, and coach evaluation semantics. Adding JVM/GC models, transaction-race models, new providers, durable experiment replay/versioning, or a new assessment engine is outside this retirement change. There is no placeholder implementation or maintained legacy mode for those additions. |
| D12 | The final product has one learning delivery model. Runtime import failures, stale references, and failing affected checks are implementation defects to resolve within these decisions; they do not authorize keeping retired behavior. |

Implementation work determines code mechanics within these constraints. It does not choose the product name, retained content, routes, storage policy, migration strategy, or retirement boundary again. Any change to D01–D12 requires an explicit amendment to this specification.

## 2. Exact user experience and route behavior

The project identifier remains `learning-studio`. Its current base address remains `/admin/workbench/p/learning-studio/learning`.

| Address under the base | Required result |
| --- | --- |
| Empty suffix | Learning Studio catalog headed **Situations**, with the existing SRE placement as its only situation card. |
| `/sre-dashboard` | Existing SRE workspace, with the obligation disclosure described below. |
| `/sre-dashboard/report.html`, `/sre-dashboard/report.md` | Existing reports from the same evaluated workspace state. |
| `/sre-dashboard/figures/{id}` | Existing figure route for declared figure identifiers. |
| `/scene-builder` and its existing conversation/scene descendants | Current generic pattern/estate authoring and saved-scene access, including the historical generic reader. |
| `/paths/...`, `/courses/...` and their lesson/source/analysis descendants, `/cases`, `/labs/...`, `/reviews/...`, `/references/...`, `/case-studies/...`, `/flows/...` | Existing 404 response after the existing authorization/project checks. This includes `/case-studies/retail-settlement`. No redirects and no old handlers. |
| Unknown workspaces, unknown figures, malformed addresses, wrong project identifiers | Existing authorization and 404 behavior. |

All internal links, breadcrumbs, palette entries, project links, and source provenance links must lead to the surviving owners. The SRE breadcrumb is project → Learning Studio → SRE Dashboard. Remove the old case-study breadcrumb.

The catalog summary is **“Set the situation, change one decision, inspect the result.”** Its empty state is **“No situations are published.”** The SRE card reads its title, summary, icon, provenance, and open label from `src/content/workspaces/placements/sre-dashboard.json`. The placement's `caseStudy` member and its contract requirement are removed; the workspace itself reads its situation.

The catalog has no lesson query state. Old catalog query keys are discarded and create no activity. Existing workspace, figure, and generic builder queries retain their exact validation semantics. Retired lesson query state such as `tab`, `answer`, `mode`, `case`, `covered`, and `from` is not migrated. The old handler explicitly describes those activities as read-only and URL-based; no durable learner-progress migration is part of this change. Saved coach and generic authoring records are separate and remain intact.

Source: [route implementation][paths], [old learning handler][learning-admin], [workspace page][workspace-page], [placement][placement].

## 3. Closed content set

### 3.1 Move the existing business facts once

Move the following fields from `src/content/workbench-learning-case-study.json` into `src/content/workspaces/situations/retail-settlement.json`:

- Existing `id`, `title`, `lede`, `note`, and `question`, preserving their text.
- The three `people` records with their existing `id`, `role`, and `need`.
- The eight `invariants` records with their existing `id`, `title`, `rule`, and `question`. Remove their `briefs` and `labs` curriculum references.
- The six `scenarios` records with their existing `tag`, `title`, and ordered `steps`.

The exact identities are:

| Content | Retained identifiers |
| --- | --- |
| Stakeholders | `store-operator`, `operations-team`, `integration-developer` |
| Invariants | `identity`, `admission`, `duplicate-effects`, `local-remote-truth`, `reconciliation`, `data-protection`, `deployability`, `portability` |
| Scenario requirements | `submit-eligible-batch`, `refuse-unauthorized-submission`, `submit-once`, `retain-uncertain-result`, `reconcile-authoritative-confirmation`, `respond-from-authorized-state` |

These scenario definitions remain requirements. Do not present their presence as proof that tests or external operations were executed. Preserve the synthetic-data note and the distinction between acknowledgment and authoritative settlement evidence.

Replace the old case-study content contract with `contracts/content/workspace-situation.schema.json` and its generated editor counterpart. Register the replacement in the existing manifest and workspace boundary. Required members are `$schema`, `id`, `title`, `lede`, `note`, `question`, `people`, `invariants`, `scenarios`, and `copy`. Objects are closed; record identifiers are unique; step keywords use the existing Gherkin vocabulary. The generic contract does not impose the retail counts as universal limits. The retained declaration and its tests establish the specific 3/8/6 contents.

The required `copy` keys and values are `obligation`: **Business obligation**, `people`: **Who depends on it**, `invariants`: **What must stay true**, `scenarios`: **Scenario requirements**, `rule`: **The rule**, `question`: **Ask**, and `evidenceNote`: **“These scenarios describe required behavior. Their presence is not execution evidence.”**

### 3.2 Bind the existing workspace to those facts

Keep `retail-settlement-stack.json` as an inherited declaration; it gets no published placement. Preserve its current inputs, variables, mathematical expressions, and architecture decisions. Keep only these `reads`:

- `case`: `src/content/workspaces/situations/retail-settlement.json`.
- `platform`: the existing `src/content/workspaces/choices/settlement-platform.json`.

Remove `words`, `catalog`, `briefs`, `modules`, `workbench`, `projects-file`, and `projects` reads. Remove the base document's obsolete `top` and presentation panels, and set its required `blocks` to `[]`. The SRE workspace supplies its own presentation; its inherited model/configuration semantics remain unchanged.

In `retail-settlement-sre.json`, add a collapsed **Business obligation** disclosure before the dashboard using existing block types. It shows the obligation, synthetic-data note, three stakeholder needs, and eight invariant rule/question pairs. Keep the six existing scenario tiles in their existing workspace section, rebind them to the new declaration, and add the evidence note. Do not duplicate those tiles in the new disclosure.

The existing coach/control guidance gains this focused prompt:

> Predict how changing partner timeout, dispatch strategy, or retry policy changes waiting dispatch, partner timeouts, and late batches. Change one variable, inspect that run, and explain what changed. An acknowledgment alone does not establish settlement.

This is content supplied through the existing workspace/coach declaration. It creates no new lesson format, form engine, score, or stored-progress record.

### 3.3 Remove the rest of the curriculum

Delete all six old course entries: `spring-bootcamp`, `gcp-platform-engineering`, `enterprise-integration-security`, `reliability-performance`, `modernization-governance`, and `cross-language-engineering`. Delete the principal-engineer path, bounded-read modernization lab, capstone review, and old clinic activities with their delivery owners.

Delete all 32 files in `src/content/workbench-learning-modules/`, all five files in `src/content/workbench-learning-labs/`, and these content files:

`workbench-learning-case-study.json`, `workbench-learning-catalog.json`, `workbench-learning-hints.json`, `workbench-learning-references.json`, `workbench-learning-sources.json`.

Also delete `src/content/learning-world-{broadcast,cast,editions,film,kit,words}.json`, `src/policy/learning-scene-world-questions.json`, and `src/policy/learning-world-stage.json`. Keep `src/policy/learning-world-noise.json` for generic scene-noise validation. Narrow the existing scene-builder content, conveyor policy, and active grammar declarations to pattern/estate; remove world examples and choices from them.

The case-study facts have the exact destination above. The old course source corpus, outlines, briefs, labs, and reference-page system have no active-product destination in this change. Git history retains their prior versions. There is no conversion backlog that keeps their runtime alive.

Narrow `src/content/workbench-learning.json` to the catalog and navigation words specified here. First move its complete `/diagram` object into the first `words[].set` entry of `src/policy/infographic.json`, preserving the existing subsequent override order. This retains all generic diagram controls, keyboard instructions, trace labels, spatial controls, and legends. The infographic policy must stop reading the old content file.

Sources: [case facts][case], [inherited situation][stack], [SRE declaration][sre].

## 4. Visual data and generic capabilities

### 4.1 Exact retained teaching figures

Keep these authored infographic files:

- `src/content/infographic/infographics/retail-closing-hour.json`.
- `src/content/infographic/infographics/retail-settlement-batch.json`.

Keep exactly one pair from the old diagram and spatial-map directories:

- `src/content/workbench-learning-diagrams/case-scenarios.json`.
- `src/content/workbench-learning-scenes/case-scenarios.json`.

Delete the other 72 diagram files and their 72 corresponding spatial maps. Preserve the six `derivedFrom.units` scenario tags in `case-scenarios`; validate them against the new situation declaration. The derived infographic remains `case-scenarios--studio`. Preserve these three SRE figure identifiers: `closing-hour`, `batch`, and `scenarios`.

Delete these authored infographic files: `case-who-depends.json`, `who-depends-on-settlement.json`, `jdbc-distributed-effects.json`, and `spring-module-04.json`. Delete the three authored sheets `module-04-scenarios.json`, `two-flows-quadrant-whole.json`, and `two-flows-quadrant.json` from the infographic sheets directory. Keep generic sheet and layout generation.

Update source descriptions in the retained figures to reference the new situation owner. Keep their identities and supported behavior.

### 4.2 Preserve the generic visual foundation

Keep the complete generic object catalog, rig vocabulary, object geometry, motions, shared artwork, product marks, diagram theme, metrics, source-language policy, infographic engine, scene engine, workspace engine, and simulation engine. The generic authoring tools must retain the ability to describe objects beyond those in the retail situation.

Move `diagramKit`, its schema-stripping helper, and the shared diagram type declaration out of `src/policy/learning-diagram.js` into **`src/policy/diagram-kit.js`**. Redirect generic value and type imports to that module. Delete the old policy module and its eager course/module/lab loading. `src/lib/learning-diagram.js` stays at its existing path as the shared graph implementation. The infographic policy loads the one retained declared graph directly and uses its existing generic layout mechanism; it must not consult the deleted `learningDiagrams` curriculum map.

In `src/policy/learning-spatial.js`, remove eager loading of all old curriculum scene maps and the course-oriented `sceneOf` path. Preserve the engine/constants, object catalog, palette, packing, and view helpers. The infographic declaration loader reads the one retained map under its existing generic data path.

The production object-count and occurrence requirements remain those of `designs/simulation-layer/SRE-Spatial-Simulation-Product-Specification.md`. Consolidation does not change rendering semantics, population size, sampling, or model output.

## 5. Exact runtime disposition

The pinned inventory contains 50 learning-named JavaScript runtime files in `src/lib`, `src/policy`, `src/server`, `src/views`, and `public/js`. **Delete 32 and retain 18.** This selection excludes generated JavaScript, which is regenerated separately.

### Delete these 32 files

Brace notation below means exactly the comma-separated filenames shown, not a search predicate.

| Directory | Files to delete |
| --- | --- |
| `public/js/` | `learning-world-{player,simulate,stage,story}.js` |
| `src/lib/` | `learning-{labs,modules,reveals,scene-world-plan,sources,world-player,world-scripts}.js` |
| `src/policy/` | `learning-{diagram,lesson-data,world-kit}.js` |
| `src/server/workbench/` | `learning-{admin,world-episode}.js` |
| `src/views/pages/` | `workbench-learning-{analysis,case-study,cases,course,flow,lab,laboratory,lesson,module,path,reference,review,source,worked-lab}.js` |
| `src/views/workbench/` | `learning-world.js`, `learning.js` |

### Retain these 18 files at their current paths

| Directory | Files retained | Required edit |
| --- | --- | --- |
| `src/lib/` | `learning-diagram.js`, `learning-scene-agent.js`, `learning-scene-noise.js` | Preserve generic graph, validation/repair loop, and noise behavior. Remove references to deleted owners. |
| `src/policy/` | `learning-scene-builder.js`, `learning-scene-candidate.js`, `learning-scene-conveyor.js`, `learning-source.js`, `learning-spatial.js`, `learning-world.js` | Preserve generic pattern/estate authoring, source language, spatial functions, and noise policy. The last module owns shared scene-noise settings only. Remove world-authoring and curriculum dependencies. |
| `src/server/workbench/` | `learning-scene-conveyor.js`, `learning-scene-estate-playback.js`, `learning-scene-estate.js`, `learning-scene-pattern.js` | Preserve pattern/estate behavior. Remove world binding/vocabulary, episode generation, world landing, and world stages. |
| `src/views/pages/` | `workbench-learning.js`, `workbench-learning-workspace.js`, `workbench-learning-scene-builder.js` | Catalog, workspace, and generic authoring respectively; remove course/module/world presentation. |
| `src/views/workbench/` | `learning-nav.js`, `learning-scene-estate.js` | Placement-derived navigation and generic estate scene presentation. |

### Required extractions before deletion

1. Extract the existing `fill` implementation from `src/lib/learning-scene-world-plan.js` into **`src/lib/scene-text.js`**, preserving its semantics. Rebind its surviving noise, pattern, estate, and conveyor callers.
2. Extract `sceneBuilderFrame` and its retained pattern/estate presentation dependencies from `src/views/workbench/learning.js` into **`src/views/workbench/scene-builder-frame.js`**. Omit world-player and course-breadcrumb branches. Keep saved generic scene rendering.
3. Add the placement-derived catalog body in **`src/views/workbench/situations.js`**, called by the retained catalog page. Its data and words are fixed by sections 2–3; it adds no learning runtime.
4. Extract the diagram kit as specified in section 4.

### Other integration edits

Keep `src/server/workbench/scene-builder.js` and **`scene-builder-legacy.js`**. The latter reads historical generic scene results by run identity and digest; its filename is not evidence that it is an obsolete lesson engine. It keeps its existing ownership, read, and unavailable-result behavior and cannot create a new world lesson or admit a model run on GET. Source: [saved-scene reader][saved-reader].

Remove old curriculum imports, injections, and registration from `src/app.js`, `src/content/workbench.js`, and `src/server/workbench/admin.js`. Keep workspace, report, figure, coach, generic authoring, and historical generic-read handlers.

Update `src/lib/workbench-paths.js`, page-context dispatch, `src/views/workbench/shell.js`, and the project page to the route and navigation decisions above. Keep the existing project guard and bind it to catalog/placement data rather than the deleted curriculum.

In `src/views/workbench/infographic-figure.js`, remove old course copy and `learningDiagrams` dependencies. Keep generic figure rendering and require the declared graph/figure data supplied by current callers. Update shared imports in `src/policy/infographic.js`, `src/policy/workspace.js`, and their direct figure consumers.

Delete `public/css/workbench-learning-world.css`. Keep `public/css/workbench-learning.css` as the shared surviving catalog/figure style owner; remove selectors belonging exclusively to the deleted page markup. Selector survival is determined by the contracted retained render states, including themes, focus/hover, expanded figures, and responsive states. Do not preserve an old page to justify a selector or change surviving appearance during this cleanup.

## 6. Stored records and in-flight work

Keep these collection identities and their principal/digest enforcement unchanged:

- `workspace-coach-sessions` and `workspace-coach-calls`.
- Existing workbench conversations used by historical generic Scene Builder URLs.
- `scene-compositions`, `scene-model-calls`, and `learning-scene-artifacts`.

Do not rewrite stored artifacts to change their grammar, composition identity, or digest. Do not erase saved data as a side effect of code retirement.

### Generic saved scenes

Pattern and estate records remain fully supported. Preserve the historical generic reader and the current composition detail route. Existing pending generic proposals retain the current recipe/vocabulary-digest checks; stale proposals cannot be approved against a different recipe.

### Historical world records

Use the existing Scene Builder composition detail address. Add a contracted read-only `retired-world` presentation state showing the existing description, composition/turn identity, timestamps, recorded state, grammar, artifact reference and digest, provider identities, findings, and prior model-call/run references. Its displayed status is **“Historical lesson scene — creation and playback retired.”**

The artifact envelope continues to validate identity, principal, composition, grammar, and digest. Its historical `world` payload is an opaque JSON object: it is not interpreted, projected, rendered, executed, or passed to the new model context. Preserve the existing canonical-digest verification of its original content. Replace the old world-payload schema reference in the stored read envelope with this explicit opaque-record shape; keep strict pattern and estate payload validation.

New mutation inputs and the central artifact retainer accept only the two active grammars, `pattern` and `estate`. The active grammar set remains declared policy data under contract. A stored `world` read cannot become an accepted write or model admission. Narrow the current builder/conveyor input contracts and enforce that active-grammar boundary before admission and retention. Keep historical grammar values in stored composition/call envelopes so existing records remain readable.

Remove world render/player/action fields from active builder views and provide no approve, generate, replay, or resume action for a historical world record. This uses the existing detail route and records; create no archival service, new endpoint, or copied store.

At process replacement, a previously admitted estate run remains an actual historical run with its recorded state and evidence links. New workers must not resume world generation or admit a successor world call. Do not fabricate cancellation, success, or failure to make a record appear finished. Active work owned by the retired grammar is displayed through the same historical state; estate evidence remains readable through the existing run path.

Acceptance fixtures must prove: saved pattern and estate access still works; a saved completed or pending world record opens in the read-only state; a world mutation is rejected before admission; viewing historical records admits zero runs; ownership and digest mismatches still fail. Source: [artifact envelope][artifact-contract] and [saved-scene reader][saved-reader].

## 7. Exact contract disposition

Among the **53 learning-named authored contract files**, retain **27** at their existing paths and remove **26**. Preserve the stem of each retained schema ID; bump its version when its shape changes. Add the two replacement generic owners `content/workspace-situation` and `query/figure`. Existing workspace, coach, simulation, infographic, generic scene, and estate capability contracts remain.

### Retain/narrow these 27 authored paths

All entries use `.schema.json` unless otherwise written.

| Directory | Stems retained |
| --- | --- |
| `contracts/content/` | `learning-workspace-placement`, `workbench-learning-diagram`, `workbench-learning-objects`, `workbench-learning-scene-builder`, `workbench-learning-scene`, `workbench-learning` |
| `contracts/external/sfx-estate/` | `incident-learning` |
| `contracts/observed/` | `learning-flow-layouts`, `learning-studio` |
| `contracts/policy/` | `learning-diagram-metrics`, `learning-diagram-theme`, `learning-scene-builder`, `learning-scene-conveyor`, `learning-scene-estate-questions`, `learning-scene-pattern`, `learning-scene-roles`, `learning-source`, `learning-spatial`, `learning-world-noise` |
| `contracts/workbench/input/` | `learning-scene` |
| `contracts/workbench/` | `learning-flow-layouts`, `learning-scene-artifact`, `learning-scene-builder-view`, `learning-scene-candidate`, `learning-spatial-catalog`, `learning-spatial-view`, `learning-view` |

`incident-learning` is an estate contract unrelated to retiring courses; leave it unchanged. The retained noise and scene-map contracts serve current generic authoring/rendering. The retained `learning-view` becomes the catalog view contract, removing its old lesson/course variants. `learning-studio` becomes the target observation contract in section 10, with all old course ordering, lab tabs, crosswalk, source-return, and curriculum reachability assertions removed.

### Delete these 26 authored paths

| Directory | Stems/files removed |
| --- | --- |
| `contracts/content/` | `learning-world-{broadcast,cast,editions,film,kit,words}`, `workbench-learning-{case-study,catalog,hints,lab,module,references,sources}` |
| `contracts/observed/` | `learning-reveal-flows` |
| `contracts/policy/` | `learning-scene-world-questions`, `learning-world-stage` |
| `contracts/query/` | `workbench-learning` |
| `contracts/ui/` | `learning-world-player-hooks.json`, `learning-world-stage-hooks.json` |
| `contracts/workbench/` | `learning-world-{artifact,defs,episode,floor,player,retained,tabletop}` |

Also delete `contracts/workbench/scene-conveyor/world-{brief,plan,review}.schema.json`.

Delete the 15 corresponding obsolete editor schemas. Retain and regenerate the other 16 learning-named editor schemas, and generate the editor form for the new situation declaration through existing tooling. Delete generated `learning-stages.json` and `learning-part-labels.json` plus `scripts/contracts/sources/learning-standard.mjs`. Retain the other six generic glyph/meaning/type/family/color catalogs and their generators.

### Exact boundary changes

- Extract `theme`, `view`, `layout`, `trace`, `step`, `part`, `play`, `tour`, `expand`, and `t` constraints from the old learning query contract into **`contracts/query/figure.schema.json`**. Copy their constraints exactly. Rebind references in `query/workbench-workspace` and `query/scene-builder` before deleting the old query contract.
- Remove the fourteen retired page variants and their associated branches from `page-context.schema.json`, using the exact page-renderer names in section 5. Keep catalog, workspace, and generic builder variants.
- Narrow active authoring inputs, grammar choices, conveyor stations, generated response-schema bundles, and examples to pattern/estate. Preserve the historical read envelopes described in section 6.
- Retain the generic scene-candidate boundary. Replace the old curriculum boundary responsibilities with catalog/workspace/figure responsibilities. Keep the current workspace and coach boundaries.
- Update the existing manifest's sources, enums, validators, observed entries, dispatches, fieldsets, bundles, tokens, and closed-directory registrations to this disposition. Remove deleted-owner entries; rebind moved owners; regenerate outputs. Leave the unrelated published Observation Lens contract untouched.
- Remove explicit world-stage generation from `scripts/contracts/generate.mjs`; do not weaken the generator or version gate.

The current compatibility checker permits authored-schema deletion and checks versioning for retained paths/IDs. No waiver is required. Remaining unresolved references must fail generation and be repaired. Source: [compatibility implementation][compat].

## 8. Tooling, tests, and design retirement

### 8.1 Scripts

Of the 24 scripts in `scripts/learning/`, keep exactly these ten:

`chrome.mjs`, `screenshot.mjs`, `merge-rigs.mjs`, `scene-examples.mjs`, `walk-scene-builder.mjs`, `walk-sre-coach.mjs`, `walk-sre-world.mjs`, `fork-join.mjs`, `place-cards.mjs`, `measure-composition.mjs`.

Keep their current paths. Narrow scene examples, composition diagnostics, and the builder walkthrough to pattern/estate. The SRE world walkthrough exercises the canonical simulation and remains. Update screenshot usage to the retained catalog/workspace/authoring routes.

Delete the other fourteen:

`check-module.mjs`, `check-observed.mjs`, `check-reveals.mjs`, `declare-languages.mjs`, `name-flows.mjs`, `page-weight.mjs`, `port-case-study.mjs`, `port-diagram-icons.mjs`, `port-enterprise-courses.mjs`, `port-labs.mjs`, `port-spatial.mjs`, `register-modules.mjs`, `retain-sources.mjs`, `walk-reveal-layouts.mjs`.

Before deleting `check-module.mjs`, move its shared `formatCompact` export into retained `fork-join.mjs`. Change `place-cards.mjs` to import it there. Generic graph validation remains owned by the existing graph/contract checks; do not create a replacement module-checking framework.

### 8.2 Tests and shared helpers

| Existing owner | Fixed treatment |
| --- | --- |
| `test/helpers/workbench-learning.js` | Extract the generic view-loader wrapper into `test/helpers/workbench-views.js`, JSON-attribute decoding into `test/helpers/scene-markup.js`, and workspace page/figure checks into `test/helpers/workspace.js`. Replace catalog traversal with the retained situation journey, then delete the old mixed helper. |
| `test/helpers/learning-world.js` | Move `examplesOf` to `test/helpers/contracts.js`, rebind coach tests, then delete the helper. |
| `learning-scene-agent.test.js` | Keep validation/repair/history behavior, with current pattern/estate policy fixtures. |
| `learning-scene-builder.test.js`, `learning-scene-builder-view.test.js` | Keep generic authoring, admission, approval, digest, concurrency, cancellation, and error-state coverage. Replace world creation/playback coverage with the historical-read and rejected-world-write cases from section 6. |
| `learning-infographics.test.js` | Keep canonical closing-hour controls, generic figure themes/layouts, graph validation, and target workspace figure checks. Remove old course placement and Reveal-page assertions. |
| `learning-spatial.test.js` | Keep object types, families, uniqueness, rigs, joints, motion, palettes, and retained graph-to-object mapping. Move applicable generic footprint/rig assertions here from the two world tests below. |
| `learning-world.test.js`, `learning-world-kit.test.js` | Delete after moving the generic footprint/rig assertions. Episode, authored-outcome, shot, and lesson-recipe assertions retire. |
| `simulation-world.test.js` | Keep population, occurrence identity, and dashboard/model consistency tests; rebind JSON helper imports. |
| All four `workspace-coach*.test.js` files | Keep; rebind extracted helpers and retained current telemetry fixtures. Preserve no-admission-on-view, principal isolation, validation, timeout, and evaluated-result checks. |
| `marks.test.js` | Use the retained graph or a valid generic fixture; preserve mark-reference and theme behavior without loading retired courses. |
| Global real-app/observation helpers | Replace old curriculum traversal with the target catalog/workspace/figure/report journey and generic builder states. Remove old world markup registration. Keep generic observed and critical checks. |

Do not delete a shared invariant to make a check pass. Do delete an assertion whose specified feature is explicitly retired here. No test is retained solely to require a removed page or course format.

### 8.3 Design directories and governing documents

Delete these six design directories:

`designs/learning-studio/`, `designs/sidefx-learning-studio-enterprise-v04/`, `designs/sidefx-learning-studio-event-reliability-v06/`, `designs/sidefx-learning-studio-spatial-v05/`, `designs/business-world/`, and `designs/learning-studio-scene-builder/`.

Before deleting the builder design, move its `data/estate/capability-estate.json` fixture to **`scripts/scene-builder/fixtures/capability-estate.json`** and update the retained builder walkthrough to read it. This is a move of the existing fixture, not a new retained copy of execution evidence.

Keep the generic scene, infographic, workspace, simulation, SRE dashboard, and SRE coach design surfaces. Remove `designs/scene-layer/scripts/carry-business-world.mjs` and `designs/scene-layer/data/carry/business-world.json`; keep already converted generic scene examples and shared assets. Remove references that would regenerate the deleted lesson design.

Create **`docs/situation-learning.md`** as the owner of this decision and the surviving teaching principles: business obligation, governing invariant, boundary, scenario, realization, inspectable evidence, competing explanations, literal populations, and consistent identities. Preserve generic diagram, source-provenance, concurrency, animation, and Flat/Spatial requirements in their current generic owners.

Amend `AGENTS.md`, README links, architecture/testing references, and the old learning-specific rule paragraphs so they no longer mandate six-stage courses, course-contained source readers, or retired scripts. State this correction explicitly: **a consolidation plan fixes content, route, shared-owner, storage, and retirement decisions before implementation; an agent does not preserve a retired feature because an old check or document still requires it.** Preserve existing SDLC, generic contracts, identity, authority, and owner-local proof rules.

## 9. One implementation sequence

Use one integration branch/worktree and one designated integration owner. Parallel work may touch assigned files, but route, contract, content, and runtime changes land together in a runnable tree. No feature flag or deployed dual learning mode is introduced.

1. **Record and bind the decisions.** Put this specification under `docs/situation-learning.md`, amend the conflicting standing instructions, and record the baseline. Establish the live verification steps before changing inference paths.
2. **Extract shared dependencies and move the retained facts.** Perform the four code extractions, figure query extraction, diagram copy move, situation declaration, helper extractions, and fixture move. Rebind consumers. Keep the application starting while these changes are assembled.
3. **Implement the single entry and saved-data behavior.** Narrow the catalog and navigation, bind the SRE disclosure, keep active generic authoring, and implement historical world reads with world mutation/admission disabled. Preserve all stored identities and current workspace queries.
4. **Remove the retired product as one coordinated change.** Delete the specified routes, renderers, runtimes, content, graphs/maps, authored figures/sheets, scripts, tests, schemas, editor schemas, and designs. Narrow the manifest, boundaries, bootstrap, page contexts, policies, examples, and generation inputs at the same time.
5. **Regenerate and verify.** Apply version bumps to changed retained contracts, regenerate with the existing tools, run the affected checks, and exercise the real product paths. Record the actual file and registration delta against this specification.
6. **Land the completed change through the existing SDLC.** The owner uses the local proof before the authorized production push, as required by the repository's standing SDLC. A push is not a test. The completed release contains only the retained learning model. Emergency rollback restores the prior release as a whole; it does not require a permanent legacy mode inside the new code.

Implementation defects are repaired within the fixed dispositions. A new import does not reopen whether a course survives. Source changes after the pin must be reconciled with the same outcomes; an actual contradiction must be reported with its path and evidence rather than silently changing the plan.

## 10. Verification and definition of done

No implementation tests were run during this source-only planning review. The following are implementation gates, not claims of current success.

### Deterministic checks

Use the repository's existing Node-based commands. Run critical startup checks before longer affected checks and after each runnable checkpoint. Bump changed authored contracts through `scripts/contracts/bump.mjs`; regenerate scene examples for pattern/estate and contracts through the existing generators.

The required gate commands are:

```sh
node --test test/critical/*.test.js
node scripts/learning/scene-examples.mjs --check
node scripts/contracts/coach-examples.mjs --check
node scripts/contracts/generate.mjs --check
node --run typecheck
node scripts/contracts/compat.mjs --base 6144c1780d4304b0db1bf314a011ba6c66899cb7 --require-base
node --test test/contracts/contracts.test.js test/contracts/runtime-data.test.js test/contracts/boundaries.test.js
```

Run the retained/narrowed behavioral tests listed in section 8, including the new historical-read and target-entry assertions. Run the generator/compatibility self-test for the generator changes. CI runs its complete existing gate set. Do not run an agent-driven observation crawl or the deleted learning crawl script. Preserve the full observed suite in CI and the owner's verification flow. Do not repeat completed passing checks unless a subsequent change affects them.

### Product and live inference acceptance

The agent performs one focused walkthrough of the affected product flow using the existing local application and the owner's available CLI session, following `docs/sdlc.md`. The existing SRE world, SRE coach, and generic builder walkthroughs are retained for their respective behaviors. No password or replacement identity is requested when the authorized CLI session already exists.

| ID | Required observable result |
| --- | --- |
| A01 | Learning Studio opens **Situations**, with one SRE card derived from the placement. Project/sidebar/palette links agree. |
| A02 | All retired route families return the existing 404 behavior. None loads old content, invokes an old handler, redirects to an unrelated exercise, or consumes a model call. |
| A03 | Application startup, catalog, workspace, reports, figures, and coach work with the retired curriculum files physically absent. |
| A04 | The obligation disclosure has exactly the three stakeholder identities and eight invariants listed above; the existing section has exactly the six scenario tags. Their evidence labels remain truthful. |
| A05 | The three retained SRE figures render in Flat/Spatial and both themes with existing controls, object identity, motion, camera ownership, and expanded layout behavior intact. |
| A06 | Scenarios with 100 and 682 stores produce respectively 100 and 682 individually represented stores. Object identity, selection, and granular occurrence inspection survive supported time/configuration changes. These test cases establish fidelity and introduce no new maximum. |
| A07 | A selected entity's state and the corresponding measures agree across the canonical run, scene, dashboard, report, and coach for the same scenario and time. Formula/assumption values remain distinguishable from run measures. |
| A08 | The learner can ask the coach a focused question, receive a contract-valid proposal, evaluate it through the current evaluator, and obtain an explanation supported by the result. Invalid proposals and provider failures remain visible. |
| A09 | Viewing, polling, reports, and historical reads admit zero new model runs. Existing ownership, session, wait, validation, and admission controls remain enforced. |
| A10 | Existing saved pattern/estate artifacts and historical generic URLs still resolve through their original principal/run/digest checks. |
| A11 | Completed and pending historical world records render only their contracted read-only metadata. They offer no world approval/playback/resume action. A new world mutation fails before admission or retention. |
| A12 | Generic pattern and estate authoring still complete through current contracts and records. The removed prototype and world grammar are not loaded. |
| A13 | Generation, contract references, page contexts, imports, manifest entries, boundaries, scripts, and CI inputs contain no live dependency on any deleted owner. |
| A14 | The actual deletion ledger matches sections 3–8. Every retained learning-named file has the explicitly assigned current responsibility. No hidden legacy mode or active archive implementation remains. |

An unavailable live provider is not a successful inference test. Record its actual state and finish the required live verification when that dependency is available; do not substitute fixture output and report live success.

### Required completion report

Report the implemented revision; deleted/retained runtime, contract, editor, script, diagram/map, and design counts; extraction destinations; preserved collection identities; tests actually run with results; the product and live inference evidence; and any failed acceptance ID. Do not label the work complete with an unaccounted owner or failed gate.

The fixed inventory target is **32 deleted / 18 retained learning-named runtime files; 26 deleted / 27 retained learning-named authored contracts; 15 deleted / 16 regenerated retained learning-named editor contracts; two deleted / six retained generated vocabulary catalogs; 14 deleted / ten retained learning scripts; 72 deleted / one retained diagram and spatial-map pair; 32 module files and five lab files deleted; six obsolete design directories deleted.** New extractions and the two replacement generic contract owners are listed explicitly above and are not hidden in those baseline counts.

There are no remaining product options for the implementer to select. The work is to realize these decisions, preserve the named current behaviors, remove the named obsolete responsibilities, and prove the resulting product.

## Pinned sources

[paths]: https://github.com/BPMSoftwareSolutions/sfx-website/blob/6144c1780d4304b0db1bf314a011ba6c66899cb7/src/lib/workbench-paths.js
[learning-admin]: https://github.com/BPMSoftwareSolutions/sfx-website/blob/6144c1780d4304b0db1bf314a011ba6c66899cb7/src/server/workbench/learning-admin.js
[workspace-page]: https://github.com/BPMSoftwareSolutions/sfx-website/blob/6144c1780d4304b0db1bf314a011ba6c66899cb7/src/views/pages/workbench-learning-workspace.js
[placement]: https://github.com/BPMSoftwareSolutions/sfx-website/blob/6144c1780d4304b0db1bf314a011ba6c66899cb7/src/content/workspaces/placements/sre-dashboard.json
[case]: https://github.com/BPMSoftwareSolutions/sfx-website/blob/6144c1780d4304b0db1bf314a011ba6c66899cb7/src/content/workbench-learning-case-study.json
[stack]: https://github.com/BPMSoftwareSolutions/sfx-website/blob/6144c1780d4304b0db1bf314a011ba6c66899cb7/src/content/workspaces/documents/retail-settlement-stack.json
[sre]: https://github.com/BPMSoftwareSolutions/sfx-website/blob/6144c1780d4304b0db1bf314a011ba6c66899cb7/src/content/workspaces/documents/retail-settlement-sre.json
[saved-reader]: https://github.com/BPMSoftwareSolutions/sfx-website/blob/6144c1780d4304b0db1bf314a011ba6c66899cb7/src/server/workbench/scene-builder-legacy.js
[artifact-contract]: https://github.com/BPMSoftwareSolutions/sfx-website/blob/6144c1780d4304b0db1bf314a011ba6c66899cb7/contracts/workbench/learning-scene-artifact.schema.json
[compat]: https://github.com/BPMSoftwareSolutions/sfx-website/blob/6144c1780d4304b0db1bf314a011ba6c66899cb7/scripts/contracts/compat.mjs
