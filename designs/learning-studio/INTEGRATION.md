# SFX Website Integration Contract — Learning Studio v0.9

**Status** v0.9 design draft on the existing Learning Studio delivery surface. The preview uses the project's built navigation and the routes recorded in [view metadata](studio-view.json).

For a v0.5 implementation, extend the registered learning content and view contracts with the [investigations and worked lab](studio-material.json). Measure what the lesson teaches through the existing rendered-page crawl. The course should show source and an evidence task for each investigation. Compare and Check should distinguish assumptions, predicted schedules and what the pinned repository tests observed.

For v0.6, course, lesson and test references resolve to a source reader under the existing course route. Bind references to a repository, immutable revision, path and qualified content digest. Resolve them from authorized, retained source artifacts. The presentation route checks the same project access as the course and the artifact's access scope. A missing or inaccessible file has an explicit state inside the course. Rendering a reference is a read of authorized bytes. It does not invoke an estate capability or follow a learner-supplied network URL.

Use one Workbench editor renderer with declared language profiles. The grammar selects token roles for the shared palette, and the language sets the indentation conventions. Preserve source text and line anchors before adding educational symbol links. A source file read needs one bounded artifact, with cost proportional to that file. The design build uses the local Git snapshot to demonstrate this presentation. Production retains the authorized objects by reference and checks the digest before drawing.

For v0.7, attach bounded [code references](lesson-code.json) to selected feedback, each comparison lane and the review criteria. Resolve pinned line ranges through the same authorized reader. Authored examples carry a separate provenance label. Render the excerpt under a native disclosure so learners can reveal the code without resubmitting the form or losing a draft.

For v0.8, [Analyze Code](source/WorkbenchService.java.analysis.html) opens from the pinned reader. Bind the investigation to the same document identity and authorization. Use the [draft analysis contract](contracts/code-analysis.draft.schema.json) and reusable code disclosures to render findings and competing options. The preview demonstrates the flow with one authored investigation. Resolve the requested source and its investigation by reference. Show the unavailable state when there is no published investigation. A verified defect requires evidence of a contract violation. Controlled execution uses a separately authorized fixture.

For v0.9, resolve tooltip copy in the shared editor after the grammar classifies the source. Use a pinned term’s lesson explanation first, then language-specific and shared glossary entries, then a general syntax hint. Compile the [tooltip data](code-hints.json) once and share it across reads. Code draws in place while a single tooltip moves between terms. Keep authorization on the same source-read path. Render only the context notes that belong to the authorized source revision, and retain native source links and disclosures.

An author who needs help explaining an unfamiliar term can use the estate’s `ask-model` capability to draft an entry from an authorized source reference. Check the draft against the code and the relevant language or library before adding it to the glossary. Hover, tap and keyboard navigation read the published copy directly.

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

The prototype renders the existing Workbench shell and icon sprite and loads the current website stylesheets directly. `learning-studio.css` adds what the Workbench has no piece for (the source viewer, answer options, text boxes, disclosures and the step comparison), with the Workbench's font sizes and color tokens. Use the native Workbench shell extension points in the implementation for the project navigation and command palette entries.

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
              activity:explore|predict|compare|explain|check
      path:gcp-reliability-engineering     (planned)
      path:azure-platform-modernization    (planned)
      path:ai-agentic-execution-authority  (planned)
```

**Type separation:** `project` (conversation/workspace grouping) ≠ `learning path` (competency sequence) ≠ `course` (declared learning product) ≠ `capability` (execution owner) ≠ `evidence/attempt` (learner testimony). A course is linked to a source repository by pinned identifier; it does not own or override that source.

The [draft view](studio-view.json) defines the proposed presentation routes. The existing project route keeps the conversation composer and links to the catalog at `/admin/workbench/p/learning-studio/learning`. Course, path, lesson and practice destinations live under that catalog.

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

`contracts/studio-view.draft.schema.json`, `contracts/studio-activities.draft.schema.json`, `contracts/studio-observed.draft.schema.json` and `contracts/screen-facts.draft.schema.json` (the ones the [design review](index.html#contracts) asks to approve), with `contracts/principal-path.draft.schema.json`, `contracts/course-outline.draft.schema.json`, `contracts/incident-cases.draft.schema.json` and `contracts/review-artifact.draft.schema.json`, are **draft design examples**. The repo agent must decide how the actual website's versioned `contracts/manifest.json`, `contracts/boundaries.json`, `contracts/editor/` projections, policy and generated validators represent the approved shapes. Existing schemas are authoritative for currently supported objects; drafts never silently supersede them.

Learning profile records should include: `competencyId`, `lessonRevision`, `sourceRepository`, `sourceCommit`, `sourcePath`, `sourceDigest/sourceSpan`, `activityId`, `evidenceType`, `observations`, `counterEvidence`, `limitations`, `evaluator`, `disposition`, and learner-scoped ownership. No public credential claims from self-attested multiple choice.

## 5. The eleven designed screens

Draft 0.4 draws every screen with the Workbench's own page language: the `.wb-page-head` kicker, title and lede; `.wb-section-h` sections; `.wb-proj-card` links; the OV3 network's section tabs (`.wbm-tabs`, links, as `src/views/workbench/network-tabs.js` draws them); `.wb-note`, `.wb-badge-soon` and `.wb-field-hint`. `learning-studio.css` adds the studio's own content pieces with the Workbench's font sizes and color tokens (`scripts/verify-design.mjs` checks this).

| Screen | Prototype | One behavior that must be verifiable after port |
| --- | --- | --- |
| Catalog | [Catalog](workbench.html) | Project tree offers the principal engineering path and Spring Bootcamp; planned paths carry the Soon badge. |
| Path | [Principal engineering](path.html) | Five progressive stages and seven cross-course competencies. |
| Spring course | [Course](course.html) | Nine modules, an explicit path link and per-lesson principal pressure. |
| Lesson 04.2, Explore | [Explore](lesson.html) | Pinned source terms explain the mechanism and responsibility boundary. |
| Lesson 04.2, Predict | [Predict](predict.html) | A GET form; the chosen answer's feedback is drawn after it is checked. |
| Lesson 04.2, Compare | [Compare](compare.html) | Both paths whole, one row per step; exactly the declared divergence (`divergesAt`) is marked. |
| Lesson 04.2, Explain | [Explain](explain.html) | An explanation from memory that the page says is not kept. |
| Lesson 04.2, Check | [Check](assessment.html) | Each answer receives an explanation; nothing is graded or kept. |
| Incident clinic | [Clinic](incident.html) | Cases separate what was reported, what is uncertain and the evidence a proposed safeguard needs. |
| Modernization lab | [Lab](modernize.html) | Four options show their trade-offs and the evidence each needs. |
| Capstone review | [Capstone review](review.html) | Marking the eight review dimensions shows which are still missing; nothing says ready or passed. |

The lesson is one page with five tabs (`?tab=predict|compare|explain|check`), as the OV3 network has its sections: the breadcrumb ends at the lesson on every tab, exactly the open tab is current, and each tab is a link and a Tab stop with or without a script. A GET form replaces its action's query, so a form on a tab carries the tab as a hidden field. Every action works without a script: tabs and cards are links; exercises and the capstone checklist are GET forms with a visible submit button, whose feedback the server draws (the preview's script stands in); a source term opens its card through the URL fragment. Code anchors support keyboard activation, visible focus and accessible names. The inspector sits beside the source on wide screens; on phones it follows the source and, once a term is chosen, stays at the bottom of the view so the tapped line stays in view. Clearing it returns focus to the selected term. Long source lines wrap after a dot, parenthesis or comma and hang under their own indentation; comparison rows stack on narrow screens.

## 6. Work plan as the smallest full path

1. **Review semantic design and visual alignment.** Open the [design review](index.html) and, from it, each screen in the Workbench's own shell; review the competency map, case evidence, rubrics and artifact obligations.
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
