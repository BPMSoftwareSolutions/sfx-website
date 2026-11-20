# SFX Website Integration Contract — Learning Studio v0.2

**Status:** design handoff, not code merged. Targets `BPMSoftwareSolutions/sfx-website` at `2f3fac0cbdddc9d8951db5dd47778e23d1cdcc05` and its own SDLC; re-check repository HEAD before implementation.

## 1. Reuse the existing product design system; do not build a second one

| Existing owner in `sfx-website` | Reuse / invariant |
| --- | --- |
| `designs/tokens.json` | Canonical color, typography, spacing, radius, focus, panel and navigation tokens. Do not fork tokens into a course-specific visual theme. |
| `public/css/site.css` and `public/css/workbench.css` | Body type scale, layout, navigation and shell; the learning pages are children of the existing workbench. |
| `src/views/workbench/shell.js` | Rail, sidebar, project navigation, responsive drawer, header, breadcrumbs and escape behavior. |
| `src/views/icons.js`, `src/views/workbench/icons.js` | Existing icon vocabulary/renderer, not custom emoji and inline SVG for familiar actions. |
| `src/content/workbench.json` | Existing words and presentation contracts where applicable; new learning labels are declared content. |
| `src/lib/workbench-paths.js` | Route source of truth; extend with typed learning paths rather than ad hoc handlers. |
| `src/content/workbench-projects.json` | Existing flat project identities, color and program-binding rules. One `Learning Studio` project is proposed; courses are **not** additional project aliases. |
| `contracts/content/workbench-projects.schema.json` | Versioned flat project contract; needs a deliberate, reviewed extension for nested learning navigation. Do not sneak nested children into an undocumented object. |
| `src/content/workbench-programs.json` | Existing *implementation program* board, not a learner/course/assessment domain. Do not put fake training progress in this object. |
| `docs/sdlc.md`, `AGENTS.md` | Design HTML first, owner approves, implementation is tested, owner proves locally, one push only on approval. |

The prototype's `studio.css` contains **only preview scaffolding** and does not authorize new CSS colors, logos, iconography, or layout components in the live site. Its preview header is a substitute, not a design direction. During porting, keep semantic layout and interactions and drop duplicate shell/navigation/styles in favor of existing workbench components. Do not copy the prototype's mock brand-mark or Unicode folder icons.

## 2. Navigation and ownership

**Working hierarchy:**
```
Workbench / Projects
  project:learning-studio
    catalog:learning-studio
      path:principal-software-engineering
        course:spring-bootcamp
          module:04
            lesson:04.2
              activity:explore|predict|compare|explain|assess
      path:cloud-reliability               (no authored course yet)
      path:security-modernization          (planned)
      path:ai-agentic-engineering          (planned)
```

**Type separation:** `project` (conversation/workspace grouping) ≠ `learning path` (competency sequence) ≠ `course` (declared learning product) ≠ `capability` (execution owner) ≠ `evidence/attempt` (learner testimony). A course is linked to a source repository by pinned identifier; it does not own or override that source.

**Suggested routes** (proposal, not existing public API):
```
/admin/workbench/p/learning-studio
/admin/workbench/p/learning-studio/paths/principal-software-engineering
/admin/workbench/p/learning-studio/courses/spring-bootcamp
/admin/workbench/p/learning-studio/courses/spring-bootcamp/lessons/04.2
/admin/workbench/p/learning-studio/cases/R-01
/admin/workbench/p/learning-studio/reviews/principal-capstone
```

Use existing workbench route generation and authorization. Server routes and view selectors are **presentation routes**, not invented SFX Host operations. Never create an API Host operation for training and do not call an estate tool merely to reveal a lesson, tooltip or progress bar.

## 3. Underlying capability model

```
LEARNING DECLARATIONS (versioned, target-neutral)
  LearningPath → Course → Module → Lesson → Activity
  Competency → Obligation → Rubric → EvidenceRequirement
  Case → SourceFact(s) + Uncertainty + SimulatedExercise
  KnowledgeAnchor → SourceIdentity + TokenSpan + Explanation
                ↓
WORKBENCH EXPERIENCE
  Learn / inspect / compare / simulate / explain / submit / review
                ↓
EXISTING AUTHORIZED MECHANICS
  Source/reference reads; proposal/evaluation; persisted learner-scoped attempt
                ↓
OBSERVABLE OUTCOME
  learner can demonstrate a defined engineering competency
                ↓
EVIDENCE
  attempt, source pin, test/fixture receipt where relevant, evaluator/reviewer, result & limitations
```

Do not add framework-specific parser behavior to generic workbench controls. Code syntax highlighting and clickable terms are a presentation provider. The Java vocabulary records source facts; the learning capability governs the educational obligation. Learner simulations execute isolated fixtures with no authorization to perform external destructive effects.

## 4. Required contracts (drafts, not admitted authority)

`contracts/principal-path.draft.schema.json`, `contracts/incident-cases.draft.schema.json`, and `contracts/review-artifact.draft.schema.json` are **draft design examples**. The repo agent must decide how the actual website's versioned `contracts/manifest.json`, `contracts/boundaries.json`, `contracts/editor/` projections, policy and generated validators represent the approved shapes. Existing schemas are authoritative for currently supported objects; drafts never silently supersede them.

Learning profile records should include: `competencyId`, `lessonRevision`, `sourceRepository`, `sourceCommit`, `sourcePath`, `sourceDigest/sourceSpan`, `activityId`, `evidenceType`, `observations`, `counterEvidence`, `limitations`, `evaluator`, `disposition`, and learner-scoped ownership. No public credential claims from self-attested multiple choice.

## 5. The nine designed screens

| Screen | Prototype hash | One behavior that must be verifiable after port |
| --- | --- | --- |
| Catalog | `#catalog` | Project tree offers a real Principal Engineering learning path and Spring Bootcamp; unbuilt paths say planned. |
| Path | `#path` | Five progressive stages and seven cross-course competencies; no titles/certification awarded. |
| Spring course | `#course` | Existing nine modules plus explicit path link and per-lesson principal pressure. |
| Code lesson | `#lesson` | Source-pinned token click explains Java mechanism plus responsibility/modernization consequence. |
| Compare | `#compare` | Explicit transaction vs private self-invocation, with actual/hypothetical/unknown labels. |
| Assessment | `#assessment` | Answer with explanation; no fake grade. |
| Incident clinic | `#incident` | Distinct verified incident facts, uncertainty, risk pressure, mitigation decision; not a false live drill. |
| Modernization lab | `#modernize` | Small reversible read seam vs big-bang rewrite vs hold decision; comparison is not predetermined. |
| Principal review | `#review` | Eight-dimension review coverage and missing-proof dispositions; automated design preview never confers competency. |

**Focus/mobile/accessibility:** all code anchors are keyboard-operable buttons with visible focus and screen-reader names; selecting an anchor opens an accessible inspector, not a hover-only tooltip. On narrow viewports use a bottom sheet that traps focus only if modal and returns focus on close. Navigation remains owned by the workbench shell. Comparison and report tables are accessible and scroll rather than clipping important evidence.

## 6. Work plan as the smallest full path

1. **Approve semantic design and visual alignment:** owner reviews clickable prototype `index.html`, principal competency map, case evidence, rubrics and the exact artifact obligations. Replace prototype shell and CSS with actual SFX workbench components in design iteration before porting.
2. **Deliver one vertical path:** Project navigation → principal path → Spring 04.2 source → symbol inspector → predict → compare → explain → review request. Course and label contracts are versioned; source is digest-bound.
3. **Prove the first path:** static contract checks; rendered DOM facts; keyboard/mobile accessibility; annotation/proxy behavior verified through a pinned test on a disposable fixture; no training workflow creates an unapproved remote effect.
4. **Expand by reuse:** case clinic and modernization lab consume the same lesson/activity/evidence primitives without bespoke page logic per course. Attach actual case sources and version review policy.
5. **Persist learner attempts only after identity and evidence contracts are approved:** owner/role-scoped reads; result immutability; explicit evaluator versus human reviewer; privacy and deletion/retention policy. No invented SFX Host API.
6. **Owner local proof and release:** follow `docs/sdlc.md`, run `node scripts/proof/local.mjs`, owner tests in browser using own sign-in, and push only when owner authorizes. Do not test production via repeated pushes.

## 7. Acceptance gates and failure examples

- **A1 Visual:** No new brand logo, token palette, icon library or shell; repository's existing CSS and icon primitives are demonstrably reused.
- **A2 Semantic:** Course objects cannot be created as arbitrary nested project identities. Existing conversation/project behavior stays compatible.
- **A3 Principal:** Every lesson has a machine-readable `principalPressure` and a declared competency; all 36 Spring lessons mapped, with meaningful examples rather than generic statements.
- **A4 Evidence:** Verified case facts are linked and dated. The November Microsoft outage is never linked causally to PHP vulnerabilities.
- **A5 Learning:** Only analyzed answers plus the appropriate proof types can substantiate a competency. Reading, clicking or obtaining a green simulated step does not award mastery.
- **A6 Reliability:** Simulated errors are distinguishable from live incidents; no fake recovery time or service SLO is displayed.
- **A7 Security:** No code exercises can act on live payment, email, security or infrastructure systems without separate admitted authority and explicit user approval.
- **A8 Change:** A rendered design difference or failed acceptance fact stops the port. No production push is used as a design preview.

## 8. Open product decisions for review

These are genuine unratified questions, not excuses to delay the first design: learner and instructor role vocabulary; privacy/retention of assessment records; whether evaluations are automated, human-reviewed or mixed; whether a course/path can belong to multiple projects; eventual public catalog placement; any external credential provider. Until those are resolved, the first path is an inspect/predict/compare experience with explicitly non-credentialing feedback.

## 8. Code revelation amendment (v0.3 — design requirement)

See [CODE-REVELATION-CONTRACT.md](CODE-REVELATION-CONTRACT.md). This makes a shared bidirectional claim ↔ source ↔ execution/test ↔ principal-consequence reveal mechanism mandatory across learning surfaces. Do not implement separate, free-form “show code” popovers for each page; resolve typed claim-to-evidence anchors and reuse one existing-workbench-styled inspector. Inspect actual/private source only under the viewer's authorization. Label hypothetical and teaching examples as such. Predict/Check assistance must be observable, and source-pinned links must fail closed on mismatch. The current v0.2 prototype is not evidence that this feature has been built.
