# SideFX Learning Studio — Principal Engineering Design v0.2

**Status:** DRAFT / offline review, not an admitted website feature, live learning record, principal certification or production release. **Prepared 2026-11-18.** Site snapshot `2f3fac0cbdddc9d8951db5dd47778e23d1cdcc05`; Spring specimen `607713693aaf1c1b07edf671294db7158c9dafbd`.

## v0.3 design amendment

The governing interaction change is [CODE-REVELATION-CONTRACT.md](CODE-REVELATION-CONTRACT.md): all technical explanations, assessment decisions and comparison steps must resolve to authorized source and/or correctly typed evidence, with a bidirectional inspector linking natural language, code, tests and downstream architectural consequence. This is a **specification-only** addendum; the nine-screen v0.2 prototype remains unchanged pending repo-agent design/implementation under the existing SFX UI system.

## A. Governing problem and design correction

V0.1 correctly demonstrated an interactive Java/Spring teaching mechanic but was **too narrow as a product design**. Principal engineering is not a capstone label or a general “best practices” banner. The new product promise is: **engineers systematically move recurring technical and organizational complexity into the right bounded, verified foundations, so downstream product teams can modernize, scale and fulfill their customer promises with less unnecessary cognitive and coordination load.**

The educational architecture is now explicitly: `principal path → competency obligation → course context → real source/incident specimen → prediction/comparison/failure test → assessed decision → evidence → repeat adoption`. Every technical lesson has an explicit link to a principal competency and a team-facing consequence. The path allows **no-change**, **hold**, **preserve**, or **replace** as valid architecture dispositions when evidence supports them.

**Normative design files for review:**

- [PRINCIPAL-PATH.md](PRINCIPAL-PATH.md): 7 competency axes, 5 progressive stages, 7 demonstration artifacts, 10 adversarial review questions, measurement model.
- [principal-path.json](principal-path.json): typeable design data including mappings of **all 36 Spring lessons** to specific principal engineering pressures.
- [RELIABILITY-CASES.md](RELIABILITY-CASES.md): Microsoft 365 Nov 12–13 2026, PHP2Shell Oct 21 2026, CrowdStrike Jul 19 2024, and a clearly hypothetical mixed-estate case, with explicit uncertainties.
- [incident-cases.json](incident-cases.json): machine-readable dated case claims, uncertainty, sources, product promise and required proof.
- [PRINCIPAL-CAPSTONE.md](PRINCIPAL-CAPSTONE.md): complete seven-product principal review assignment, with review rubrics and counterexamples.
- [INTEGRATION.md](INTEGRATION.md): exact sfx-website source ownership, shared CSS/icons/branding mandate, typed navigation and delivery gates.
- [index.html](index.html) and [workbench.html](workbench.html): nine interactive designs, including the new Path, Incident, Modernization and Principal Review screens.

## B. Product laws

1. **No parallel design system:** the SFX website's existing type, logos, icons, layout, reusable shell and tokens win. `studio.css`/`principal.css` only make the *offline prototype* readable.
2. **No generic lesson-completion theater:** a learner cannot earn a principal credential by reading syntax, guessing answers or selecting checkboxes. Actual review and evidence gate progression.
3. **No invented incident causality:** PHP advisories and Outlook outage are distinct. A historical case supplies facts, not proof our modernization strategy would prevent it.
4. **No product-team disempowerment:** platform engineering must reduce *repeatable mechanics*, not usurp the legitimate domain decisions owned by product teams.
5. **No modernization by fashion:** monolith, microservice, cloud runtime, provider and migration choices must be evaluated against the current promise, risk, economics and ability to reverse.
6. **No shell/API reauthorization:** pages can reveal learning content and offline comparison without creating a new SFX API operation or attaching novel authority to a design prototype.
7. **Every fact has scope:** exact source, time, revision, evidence type, limitation; a mock and a live receipt cannot share one “passed” label.
8. **No copied corpus per learner:** course identity/content is versioned and reused by reference. Learner attempts store the minimum permissible evidence, scoped by identity and retention policy.

## C. Quality gates for actual implementation

**P0:** correct product hierarchy (project vs learning path vs course); SFX visual parity; a complete navigable Spring 04.2 route; semantic source pins; correct contextual code symbols; correct proxy/transaction comparative logic; permission/identity boundaries; no fabricated grade or live effect.

**P1:** full case library, negative/fault/rollback scenarios, modernize decision cards, principal review artifact structure, accessibility/mobile, recorded learning evidence only after approved identity and retention.

**P2:** second-consumer adoption evidence, course-authoring governance, real provider-based labs with explicitly admitted effect authority, instructor review and measurable improvement in team cognitive load/repeated coordination. The final product is not achieved merely because the screens exist.

## D. Existing v0.1 design retained below as a technical specimen

The original source-inspection/compare/assessment behavior is intentionally retained and incorporated beneath the broader principal path. Any earlier standalone course completion language is superseded by the explicit gates above.

---

# SideFX Learning Studio — Design 01

**Status:** Design-review candidate; no implementation or release claim. 2026-11-18.
**SFX website observed at:** `2f3fac0cbdddc9d8951db5dd47778e23d1cdcc05`.
**Spring Boot sample source:** `BPMSoftwareSolutions/sfx-springboot` at `607713693aaf1c1b07edf671294db7158c9dafbd`.
**Product promise:** A learner can inspect real software mechanisms, predict their effects, compare alternatives, and demonstrate understanding using grounded verification—not merely finish a page.

## 1. Why this shape, and what the existing repository supports

- The SFX website has `designs/tokens.json` and established design prototypes under `designs/agentic-workbench/`, `designs/gcp-integration/`, etc., with a review HTML and clickable sample-data prototype. This design uses that exact convention.
- `src/content/workbench-projects.json` declares **flat project identities** with optional program binding; the sidebar (`src/views/workbench/shell.js`) expands projects into **conversations**. There is no nested project/course object today. The Projects screen labels project management *coming soon*.
- `src/content/workbench-programs.json` is an implementation-program board, **not** a course/assessment authority. Do not repurpose it to claim mastery, learning progress, or credentials.
- The website's `AGENTS.md` rule 7 requires HTML screens, screen-data/fact contracts and owner review before implementation. `docs/sdlc.md` says a push to main is a production deployment; design comes first, and the owner proves behavioral changes locally before approving a push.
- The Spring repository is a modular monolith using Java 21, Spring Boot 3.5.16 and Spring Modulith 1.4.14. It provides JavaFX and web delivery over shared services; Host controls authentication, execution and domain decisions.

## 2. Stable product vocabulary

| Object | Meaning | Ownership |
|---|---|---|
| Learning Studio | The workbench area for course design and learning | Website experience over admitted learning capabilities |
| Learning path | A sequenced competency journey spanning courses | Learning declaration |
| Course | A defined set of objectives, modules, assessment obligations and source references | Learning declaration |
| Module | Grouping of related learning obligations | Course declaration |
| Lesson | One bounded learning experience, with expected observable competence | Lesson declaration |
| Activity | Explore / Predict / Compare / Practice / Recall | Generic interaction provider/profile |
| Knowledge anchor | Java term, Spring annotation, method, symbol, contract or design decision at a specific source span | Source reference + contextual glossary entry |
| Assessment | A question or task and its evaluation contract | Assessment declaration |
| Learning record | Exact attempt, learner response, evaluation, revision and evidence refs | Derived learner evidence; not a course's meaning |
| Competency | What the learner has proven they can explain/do | Competency declaration and evaluated evidence |

**Never conflate:** project with course; syntax hint with mastery; test pass with live SideFX admission; prototype flow with a measured trace; Java `final` with immutable object state; and Spring annotation presence with intercepted runtime behavior.

## 3. Navigation decision

**Within the Projects section**, introduce one real project `Learning Studio`. Its nested entries are a **typed course tree**, not nested conversation projects. Proposed navigation:

```text
Projects
  OV3 Foundry Integration
  Environmental Intelligence Observatory
  Learning Studio                (workspace/project identity)
    Learning catalog             (experience)
    Spring Bootcamp              (course identity)
    Google Cloud Engineering     (planned learning path)
    Microsoft Azure Engineering  (planned learning path)
    AI & Agentic Engineering     (planned learning path)
```

Navigation requires an explicit new contract/route and rendered behavior; today there are only flat declared projects and one conversation-list expansion. A future public/student-facing `Learn` surface can consume the same course authority without turning the admin project tree into a general LMS.

## 4. Screen contract and UX intent

**Screen 01 — Catalog.** Path discovery. Active Spring Bootcamp is clearly distinguishable from not-yet-authored Cloud/AI courses. Learner selects one course. Avoid fake enrollment or fake completion.

**Screen 02 — Course.** Course promise, declared prerequisites, objective, nine modules, lesson selection, version/source, and learning status from actual saved evidence when implemented. This prototype shows no persisted status.

**Screen 03 — Lesson.** One focused learning outcome. Real source excerpt with clickable Java/Spring terms. Four activities: `Explore`, `Predict`, `Compare`, `Recall`. Right insight panel uses context-specific definitions. A click teaches vocabulary but does not award credit. Must be usable by keyboard and screen reader, including mobile collapse.

**Screen 04 — Compare.** Two correlated execution narratives with synchronized step controls. Label each track `observed`, `test-derived`, `reasoned`, `hypothetical` or `unknown` (the current draft has `repository implementation` and `hypothetical refactor`, both reasoned as flows). Show at which boundary the behavior diverges, not a fabricated timer or trace.

**Screen 05 — Assessment.** Learner applies the mechanism to a real scenario. An answer receives specific corrective feedback. Completion requires evaluated evidence, not answer click, glossary click or page view. Learning records do not exist in this prototype.

The five review screens can be inspected at `index.html` and individually at `workbench.html#catalog`, `#course`, `#lesson`, `#compare`, and `#assessment`.

## 5. First vertical experience — Spring proxy and transaction lab

Source: `src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java`, `ConsumerApplication.java`, and tests in `ConsumerPersistenceTest.java`/`HostGatewayTest.java` at pinned commit.

- **Input:** Original `WorkbenchService` method, a proposed annotation-only change, an authorized caller, and the guarantee to preserve one committed claim before remote admission.
- **Event:** Learner inspects annotations and fields, predicts interception and propagation, then compares the source-backed call path against the hypothetical refactor.
- **Outcome:** Learner correctly explains `NOT_SUPPORTED`, `TransactionTemplate(REQUIRES_NEW)`, the external proxy, private self-invocation, and why a remote effect cannot be rolled back by local Spring transaction management.
- **Evidence:** At minimum, answer + reasoning or matching conceptual trace, reference to actual source and test coverage, evaluation disposition and lesson revision. A multiple-choice correct answer alone is preliminary evidence, not complete mastery.

### Contextual code insight, not a generic tooltip

Each explorable symbol should bind to a stable source address and one context-aware explanation:

```text
KnowledgeAnchor
  sourceRepository + sourceRevision + file + span/token
  symbolKind + language/frameworkVersion
  semanticConceptId
  generalDefinition
  meaningInThisSnippet
  commonMisinterpretation
  relatedSource / proof links
  explanationVersion
```

Examples:

- `final` on a **field** means the field reference is not reassigned after initialization. It does not imply the referenced transaction template is immutable.
- `@PreAuthorize` means a method-security guard **when advice is intercepted**; a class annotation is not itself a proof that every internal invocation was checked.
- `@Transactional` is declarative metadata; proxy mode intercepts eligible external calls. Private helper self-calls do not receive its advice.
- `REQUIRES_NEW` is meaningful when a transaction boundary actually occurs; the real `TransactionTemplate` invokes one explicitly.

For rich content, a side inspector or accessible non-modal dialog is preferred to a transient hover-only tooltip. Accessible names, keyboard activation, Escape/close behavior, mobile placement, and source-link focus are acceptance conditions, not optional niceties. W3C WCAG 2.2 and ARIA dialog guidance are relevant baselines.

## 6. Learner engagement without misleading claims

The instructional loop is **inspect → predict → test/compare → explain → assess → revisit**. Retrieval and spaced practice have empirical support, but we should evaluate the studio's own effectiveness through actual learner outcomes rather than assuming engagement implies competence. Suggested status meanings:

- `not-attempted`: no assessed learning evidence.
- `explored`: interacted with teaching materials; not yet a demonstration.
- `demonstrated`: completed a governed assessment with attributable evidence for the assigned competency.
- `needs-reinforcement`: evidence shows a misconception or insufficient explanation.

A future reminder algorithm may suggest revisiting skills, but its recommendations must not silently redefine competency authority. A lesson version may supersede an earlier assessment; history remains distinguishable.

## 7. Underlying capability boundaries

```text
COURSE AUTHORITY (versioned content and goals)
  -> PRESENTATION (web workbench; later video/native)
  -> LEARNER ACTION (read/annotate/predict/answer)
  -> EVALUATION (pure fixture rule or explicitly bounded provider)
  -> EVIDENCE / ATTEMPT (durable, learner-scoped)
  -> COMPETENCY DISPOSITION (rule-based, grounded)
  -> REINFORCEMENT (review/retry with traceability)
```

**Identity:** use existing signed-in actor and allowed surfaces; add a distinct learner/instructor authorization vocabulary only when the actual identity and role contracts permit it. Never fabricate users or credentials.

**Source:** pin repository commit, file path, line/span or digest and source license/permission. A new repository revision does not silently rewrite older completed lessons. The source repository is read-only teaching precedent, not a live source-execution trust boundary.

**Evaluation:** deterministic for objective questions; manual or constrained review for explanation quality, with rubric and provenance. Inference can suggest feedback but does not independently confer mastery.

**Execution:** default first lab has no Java execution (inspection and simulation only). If live code execution is later admitted, it must run in a separately authorized sandbox with resource limits, synthetic fixtures, no production credentials and attributable receipts. Do not add new sfx-api operations to support training; bind existing capabilities when genuinely available.

**Progress:** per learner, lesson version, competency, attempt and evidence. Do not overload the existing project's conversation count as course progress.

## 8. Acceptance matrix — draft screen facts

`screen-facts.json` holds 12 design-visible facts. In production, these must be transformed into approved view contracts and testable page observations under the website's standard registered-schema process. This draft's `contracts/*.draft.schema.json` are **NOT** registered in `contracts/manifest.json`; they are not estate authority.

Additional real acceptance gates beyond prototype appearance:

| Gate | Required observation |
|---|---|
| Navigation | Project and course identities remain distinct; nested items do not pretend to be conversations |
| Semantic truth | Hints are context-aware; an annotation's presence never substitutes for actual interception |
| Source integrity | Exact commit/file/span or content digest; missing source reports unavailable |
| Assessment integrity | No grading without an evaluation; quiz refresh never changes a recorded score |
| Privacy | Attempts and answers are authorized per learner; no private code sent to an outside model without a declared policy |
| Accessibility | Keyboard-only exploration, usable focus order, mobile inspectors, screen reader context |
| Execution safety | Viewing/reading never submits a run; lab executions remain simulation until separate admitted execution is proven |
| Evidence | Differentiate observed run, test-derived result, model reasoning, and hypothetical outcome |
| Reproducibility | Pinned content/version and stable explanations reproduce the same objective lesson |
| Delivery | Owner reviews HTML screens, approves contracts, checks implementation locally, then authorizes push |

## 9. Scope sequence, aligned to website SDLC

1. **Design** — this package: five interactive screens, 9 modules / 36 lesson obligations, a worked first lesson, draft view facts and schemas.
2. **Review** — approve the navigation hierarchy, UX contract, exact terminology, code interaction, comparison model, and mastery semantics. This is a design decision, not a request to rewrite the entire site.
3. **Thin implementation slice** — add the typed `Learning Studio` navigation, read-only catalog/course/lesson delivery and existing-source keyword inspection. No new service invocation or durable assessment yet.
4. **Close one truthful learning circuit** — persisted learner attempt + deterministic proxy question feedback + signed-in source provenance, and one regression test of that experience. Only after an evidence storage/authorization contract is admitted.
5. **Broaden interaction** — compare/rerun controls with proof labels, open-ended rubric, source revision management, spaced review. Integrate real test execution only after sandbox qualification.
6. **Full curriculum authoring** — produce and review each of the 36 lessons against the pinned repository and actual test corpus. An outline is not a completed course.
7. **Later ecosystems** — GCP, Azure, AI/agentic courses use exactly the same learning primitives; subject-specific nouns remain declared content and supplier references.

**Do not start by building an LMS, credential service, code execution cluster, recommendation engine or new orchestration framework.** The first real learner outcome should prove the minimal complete circuit. External LMS/LTI integration and Open Badges are optional profiles if an actual institutional requirement emerges.

## 10. Industry reference alignment (optionality, not dependency)

- Instructional retrieval and spacing: Carpenter, Pan & Butler, *Nature Reviews Psychology* (2022), DOI `10.1038/s44159-022-00089-1`.
- WCAG 2.2: https://www.w3.org/TR/wcag/
- WAI-ARIA dialogs: https://www.w3.org/TR/wai-aria/
- 1EdTech CASE 1.1: https://www.1edtech.org/standards/case (competency exchange, not a mandatory first phase).
- 1EdTech LTI 1.3 Advantage: https://www.1edtech.org/standards/lti (future LMS integration).
- 1EdTech Open Badges 3.0: https://www.1edtech.org/standards/open-badges (only for genuinely earned and issued credentials).
- Spring Framework proxy/self-invocation: https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html
- Spring Method Security: https://docs.spring.io/spring-security/reference/servlet/authorization/method-security.html

## 11. Open design questions to validate through the prototype

- Is a persistent right-hand insight panel preferable to anchored non-modal popovers, and how does it collapse on phones?
- Should `Learning Studio` be the authoring project while learners ultimately enter through a first-class `Learn` entry elsewhere? Current design keeps a single workbench footprint.
- What is the smallest legitimate evidence threshold for `demonstrated` beyond selecting the right multiple-choice answer?
- Should a source revision be immutable for a published course version, with a separate explicit upgrade/review workflow? Recommended: yes.

These are explicit questions for design observation, not hidden functionality or arbitrary architecture blockers.
