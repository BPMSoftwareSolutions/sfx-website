# Course and architecture acceptance — design v0.4

**Status:** Proposed learning-content and product verification obligations. Not live SFX test results. Learning Studio's existing authorization, source retention, HTML design, local proof and repository rules remain in force.

## A. Content / architecture gates

| Gate | Required fact | Negative case |
|---|---|---|
| A01 — Inheritance | Every new course maps to existing `PE-01..PE-07` and the principal five-stage path | A new “principal competency” invented locally by a GCP course |
| A02 — Unique course identity | Courses, modules and lessons have stable unique ids; Spring's 36 briefs are referenced, not recopied | Two lessons with the same id or two Spring catalogs with divergent source pins |
| A03 — Obligation | Each lesson has a bounded user/engineering outcome and a discriminating prediction | Merely “learn GKE services” with no behavior to inspect |
| A04 — Evidence | Each lesson says what would actually prove the claim and what remains unproven | Green UI checkmark for an unexecuted plan |
| A05 — Provenance | Repository code, official specification, invented example, executed fixture and live effect remain separately labeled | Hypothetical Helm YAML shown as “deployed” |
| A06 — Spoken language | Instructional passages read naturally aloud; identifiers retain exact semantics | “Resolve authorization-bearing invocation state” presented as teaching narration |
| A07 — Architecture responsibility | Every lab names the owner of business meaning, provider mechanics and observation | Apigee traffic validation treated as settlement permission |
| A08 — Downstream value | Each module identifies a repeat decision, dependency or coordination cost it can reduce | No explanation of why product teams benefit |

## B. Learner experience gates

| Gate | Required behavior | Negative case |
|---|---|---|
| B01 — In-app reveal | A learner opens an exact, authorized source or specification reference without leaving the Studio | Citation navigates to external GitHub as the only reader |
| B02 — Bound highlight | Selecting a comparison step highlights the corresponding code in each lane and marks hypothetical versus real source | Both lanes share a highlight without corresponding code |
| B03 — Draft persistence | Opening code, tests, terms or a framework standard never loses an Explain draft | Clicking `@Transactional` clears what the learner wrote |
| B04 — Wrong answers | Every distractor has a substantive explanation linked to an appropriate evidence kind | “Incorrect, try again” with no reason |
| B05 — Accessibility | Keyboard and screen-reader access, stable focus, accessible evidence labels and mobile source viewing | Hover-only source details or a non-focusable code term |
| B06 — Self-directed vs assessment | Practice allows immediate reveal; assessment records whether the learner saw hints or code before responding | Assisted answer described as unaided mastery |
| B07 — No code fabrication | A conceptual claim without source reveals the appropriate standard, theorem or missing proof | Generated pseudo-code misrepresented as repo source |
| B08 — Source-change hold | Immutable referenced bytes cannot silently retarget to `main` | File changed, citation silently opens latest revision |

## C. Technical and safety gates

| Gate | Required behavior | Negative case |
|---|---|---|
| C01 — Zero implicit side effects | Course page GET, preview, source reveal, search and feedback never deploy or invoke business effects | Viewing a Kubernetes example triggers `terraform apply` |
| C02 — Cloud permission | Live cloud labs require explicit sandbox/environment authorization, resource limits and teardown policy | A test creates GKE resources in a default production project |
| C03 — No credential leakage | Source/code/testimony redact tokens, private keys, passwords and sensitive payload fields | Access token appears in a learner screenshot or trace |
| C04 — No invented APIs | Training consumes existing published SFX surfaces; no special `learning-run` API is invented | A page posts to an undeclared SFX Host operation |
| C05 — Cross-language correctness | Compare canonical obligations and permitted variance, not superficial syntax equivalence | Python decorator treated as automatically identical to Spring AOP |
| C06 — Tests ≠ production | Local unit/emulator/fixture tests are labeled separately from real GCP and partner evidence | Spanner emulator receipt described as full IAM conformance |
| C07 — Correct release flow | Design first, repo tests/checks once as appropriate, owner local proof, then owner-approved push | Publishing to `main` just to test the UI |

## D. Principal review criteria

A principal review looks at seven independent concerns. A strong submission can explicitly say “not proven” when needed.

- **Ownership:** Does each rule live at a boundary that can enforce it?
- **Correctness:** Are the declared outcomes and negative cases well defined?
- **Security:** Can identity, authorization, exposure and credentials be traced?
- **Reliability:** What fails, what degrades and what recovers? Which effects cannot be undone?
- **Modernization:** Is the smallest reversible change selected for a reason? Is compatibility demonstrated?
- **Developer experience:** What repeated work becomes unnecessary for the next product team?
- **Evidence and leadership:** Can another engineer inspect the basis, disagree and reproduce the finding?

**No numeric principal score from checkboxes.** An independent reviewer evaluates a real recommendation and its evidence; the app does not confer professional seniority from course completion.

## E. Five authored lab specimen checks

1. OAuth/Apigee: reject a valid token lacking the store's domain permission; maintain a separate ID-token vs API-access-token explanation; don't pretend the example policy proves a live deployment.
2. Spanner/Memorystore: distinguish durable local claim from remote partner effect; deny second submission; cache disagreement cannot become reconciliation truth.
3. GKE/Helm: distinguish Ready from customer fulfillment; route a failed request through actual network boundaries; list what Helm rollback cannot reverse.
4. JVM/SLO: distinguish GC, pool exhaustion and remote wait by evidence; do not recommend tuning before observing; don't treat local timeout as remote cancellation.
5. Terraform/CI/CD: show that `terraform test` may provision real resources by default; distinguish image parity from environment parity; stop release on an actual violated gate, not invented performance numbers.

## F. Ready for what?

- `CURRICULUM_BRIEFS_COMPLETE` can be asserted when the 69 declared briefs pass uniqueness, mapping and provenance review.
- `LAB_AUTHORING_COMPLETE` can be asserted for the five lab *documents* after editorial review, **not** for interactive execution.
- `LEARNING_STUDIO_INTERACTIVE_CONFORMANT` requires the website's actual view, contract and browser tests on a pinned change.
- `LIVE_CLOUD_LAB_QUALIFIED` additionally requires explicit authorization, execution receipts and verified environment cleanup.
- `PRINCIPAL_COMPETENCY_DEMONSTRATED` requires an individual submission and independent evidence review.

Do not imply higher readiness because a markdown document or JSON file exists.
