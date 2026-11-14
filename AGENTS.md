# Working rules for any coding agent

This repository is worked on by people and by several agentic coding platforms. These are the owner's standing rules. Each points to the document that owns it; that document wins over this summary. Nothing here is specific to one platform. A rule kept only in one tool's local memory doesn't count: if a rule matters, it is written in this repository.

## Read first

- [README, Architecture rules](README.md#architecture-rules) and [docs/architecture.md](docs/architecture.md): the target model (invariant core, variability shell, contracts between them).
- [docs/sfx-api-foundation-boundary.md](docs/sfx-api-foundation-boundary.md): sfx-api is a stable foundation, never a feature backlog.
- [docs/consumer-stability-contract.md](docs/consumer-stability-contract.md) and its [audit](docs/consumer-stability-audit.md): the consumer stays independent of the estate's variability.
- [docs/testing.md](docs/testing.md): the testing policy and the register of every check.
- For authoring or composition work, [docs/capability-authoring-lifecycle.md](docs/capability-authoring-lifecycle.md): users, OV3's role, lifecycle ownership and the two-cycle proof required for completion. The [conformance plan](docs/authoring-conformance-plan.md#81-lifecycle-closure) tracks the open connections.

## Rules

1. **What needs the owner's decision is a violation of the target architecture model, and nothing else** ([architecture.md 7.6](docs/architecture.md)). Work that holds to the model goes ahead without asking. That includes everything named in a plan the owner asked for, and every choice that an invariant, a contract or the evidence already settles. Don't hand back "decisions" those already settle.
2. **The Host API boundary is fixed.** Never invent an sfx-api operation or answer contract, even as an optional, fake-only or "not published" one. New reads are estate capabilities, approved by the person and invoked through the existing admission, output and evidence operations. Viewing or polling never admits a run. `architecture/sfx-api-boundary` enforces this ([boundary decision](docs/sfx-api-foundation-boundary.md)).
3. **Contracts are mandatory.** Every boundary, input, output, policy, stored document, external answer and content file has an enforced JSON Schema registered in `contracts/manifest.json` and `contracts/boundaries.json`. Invariants are schema constraints; policy values live in `src/policy/*.json`, never as literals in code. Never propose an exemption ([README](README.md#architecture-rules)).
4. **Contracts are the authority, not tests.** Never write a test that restates a schema rule. Never delete, skip or weaken a check to get green, including the owner's intentionally red migration checks ([testing.md](docs/testing.md)).
5. **No parked work.** If the website's half can be built, build it. "Not declared", "not published" and "unavailable" are page states to draw truthfully, not reasons to stop. Before calling anything blocked, verify the blocker that day (read the whole catalogue, try the session) and name what you tried.
6. **Standard UX by default.** Meet the conventions a user expects without being told: a visible Sign in, full navigation (header, breadcrumbs, command palette, keyboard, phone layouts), empty states, and every action reachable without scripts. Never gate standard UI on configuration nobody has set. The assistant panel is never hidden by a selection.
7. **A design means HTML.** A design request is answered with screens in `designs/<name>/`: a review page and a clickable prototype, before any written plan. Designs never ship, and a prototype's copied behavior is not an admitted primitive ([consumer audit](docs/consumer-stability-audit.md)).
8. **No dependency on sfx-platform.** Nothing in this repository reads, imports, links or places work in the sfx-platform repository. The GCP program's plans, tooling, OpenTofu and records live here.
9. **Releases.** Every push to `main` deploys to production. Push only on the owner's word ([deploy.md](docs/deploy.md)). Finished work does not sit on a side branch unannounced: bring it up to date with `main` and ask for the push.
