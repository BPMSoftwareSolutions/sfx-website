# Repository integration handoff — SFX website

**Status:** Architecture/content-design proposal only. No repository writes, deployed course, production cloud run or new SFX Host API operation were performed in this handoff.

## 1. Continue the existing Studio; do not fork it

The current `sfx-website` repository already owns the Learning Studio's project location, sidebar entries, lesson tabs, source reader, course descriptions and contract validation. The new material is an expansion of that content and shared behavior—not a second framework.

**Read and reconcile before implementation:**

| Existing source | What it owns |
|---|---|
| `src/content/workbench-learning-catalog.json` | Existing principal path, seven competencies, 36 Spring lesson briefs and case study content |
| `src/content/workbench-learning.json` | Existing learner-facing wording and interaction labels |
| `src/views/workbench/learning.js` | In-app course, lesson and review presentation; existing Reveal Code surfaces |
| `src/views/workbench/learning-nav.js` | Navigation under the existing Learning Studio project |
| `src/lib/workbench-paths.js` | Authoritative workbench routes |
| `src/server/workbench/learning-admin.js` | Authorized, read-only learning routes and query handling |
| `contracts/content/workbench-learning-catalog.schema.json` | Existing catalog declaration contract |
| `contracts/workbench/learning-view.schema.json` | Renderable learning view shape |
| `contracts/observed/learning-studio.schema.json` | Observed design and browser proof surface |
| `designs/learning-studio/` | Existing design-first HTML review, clickable prototype, source bindings and CSS alignment |
| `designs/learning-studio/CODE-REVELATION-CONTRACT.md` | Claim-to-source and source-to-meaning proof discipline |
| `public/css/workbench-learning.css`, `public/css/workbench.css`, `designs/tokens.json` | Existing typographic, layout, icon and workbench visual contracts |
| `docs/sdlc.md`, `AGENTS.md` | Design → build → check → owner local proof → push, with no push as a test mechanism |

The website currently models a principal path and one fully named Spring Bootcamp. The new 69 lesson briefs are supplied in `specs/curriculum.json` as **candidate content**, not yet compliant records for the current single-course catalog schema. A repo agent must first inspect and evolve the existing catalog and view contracts. Do not add a separate curriculum database, hard-coded framework branches or new navigation mechanism.

## 2. Suggested content hierarchy

```text
Projects
  Learning Studio
    Learning catalog
      Principal Software Engineering (existing competence path)
      Spring Bootcamp (existing, 36 briefs)
      Google Cloud Platform Engineering (candidate, 24 briefs)
      Enterprise Integration & Security (candidate, 15 briefs)
      Reliability & Performance Engineering (candidate, 12 briefs)
      Modernization & Architecture Governance (candidate, 12 briefs)
      Cross-Language Engineering (candidate, 6 briefs)
    Incident clinic
    Modernization lab
    Capstone review
```

Do not rename existing project ids, duplicate Spring Bootcamp, or treat every course as a new workbench Project. If the current catalog presentation cannot display multiple courses without new behavior, change the HTML design/prototype first as required by the repo's SDLC; then pin the new view/data contract. The UI must reuse site CSS, icons, typography, colors and focus patterns.

## 3. The complete experience of one lesson

The authoring input should be the responsibility and learner experience, not a list of annotations. Example: “A product team needs a safe way to call a payment provider without creating duplicate effects when its response is lost.”

Every lesson must:

1. Present one understandable engineering question with a concrete system state.
2. Let the learner **Explore** a relevant source contract, example or standard, with the origin correctly labeled.
3. Ask a **Predict** question before the explanation when in assessment mode.
4. **Compare** an actual and alternative approach, highlighting specific lines and observed/reasoned effects.
5. Invite the learner to **Explain** the mechanism in ordinary language without quoting the screen; preserve the draft when opening source.
6. **Check** the prediction against appropriate evidence, and expose why wrong answers fail.
7. Connect the result to one or more `PE-01..PE-07` competencies and what consumer teams gain.

A source reveal **never** opens GitHub as the primary learning surface. Show pinned provenance and link internally to the exact line. Do not substitute latest HEAD for an unavailable revision. A framework standard, synthetic code snippet, fixture and live run must look different in evidence status.

## 4. Where the lab code comes from

- **Repository source:** Existing `sfx-springboot` `WorkbenchService.java`, `WebSecurityConfiguration.java`, `HostGateway.java`, `IdentityService.java`, `ArchitectureTest.java`, `ConsumerPersistenceTest.java`, `HostGatewayTest.java`, `application.yml` and `pom.xml`; pinned by commit and exact bytes when imported.
- **Published documentation:** official GCP, Kubernetes, Helm, Terraform, OAuth/OIDC and OpenTelemetry references in `references/OFFICIAL-SOURCES.md`.
- **Illustrative code:** samples authored in `labs/`. They are designed for teaching and are **not** project source, a working cloud deployment or an empirical proof.
- **New executed lab:** any test runner or sandbox needs explicit admission, access isolation and observed receipts before the UI claims a result.

Learners should be able to click `@Transactional`, `final`, `@PreAuthorize`, `readinessProbe`, `OAuthV2`, `terraform test` or a cloud configuration key and discover (a) its native meaning, (b) why it appears here, (c) the limit of what it guarantees, and (d) how to prove the relevant outcome.

## 5. This is not a new execution architecture

The website remains the read-only consumer where appropriate. The existing SideFX Host/estate owns capability meaning and admitted effects. The learning system must not introduce a special-purpose executor, OAuth authority, GKE control plane, project bootstrap or domain side-effect handler inside the consumer.

If a learning interaction evolves into executing a sandbox, model it as an authorized execution capability over existing qualified controls. Display a genuinely unavailable/held state if no admitted provider exists. A learner's page read is **never** an invocation or deployment.

## 6. Work sequence for the repo agent

1. Read and verify this handoff, existing SFX design and source contracts.
2. Reconcile the five proposed path identities and 69 briefs against the current course model, without duplicating Spring.
3. Update `designs/learning-studio/` HTML screens if the catalog, navigation or lesson experience changes. Render the course expansion in the existing shell and CSS.
4. Define contract changes and content projections. Keep all display copy in declared content, not embedded controller branches.
5. Add one full lesson specimen at a time, starting with the OAuth/API boundary or Spanner/cache ambiguity. Prove existing reveal and cross-language readers stay intact.
6. Run the specific contract/source/crawl checks affected by the content and view changes once, per `docs/testing.md`.
7. Handoff to the owner for local proof using `node scripts/proof/local.mjs`. Do not sign in or execute the real estate on their behalf as a proof. Do not push until the owner approves.

## 7. Decisions to preserve, not ask again

- The Studio lives under the existing **Learning Studio** workbench project.
- The website owns visual style, navigation and typography.
- Lessons are scenario-driven, source-and-evidence linked, and principal-engineering aligned.
- The instructor uses natural spoken language, not dense synthetic word chains.
- Every code/standard reference stays inspectable inside the Studio.
- SOLID/code-smell analysis remains evidence-led, not a magic grade or an instruction to split every method.
- Cloud execution and finance effects are simulation-only until explicitly authorized and qualified.
