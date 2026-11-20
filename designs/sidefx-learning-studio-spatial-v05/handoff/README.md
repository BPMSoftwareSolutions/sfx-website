# SideFX Learning Studio — Principal Engineering Design Package v0.3 (Code Revelation Addendum)

**Date:** 2026-11-18. **Status:** DRAFT_NOT_ADMITTED. **No changes were pushed to `sfx-website`.**

## Product mission

Develop principal-level architectural judgment that protects customer experiences through outages and security events; modernizes existing investments safely; establishes reusable and governed engineering mechanisms; and enables downstream product teams to operate with less avoidable cognitive and coordination burden.

This is a **learning-program/product design** and one interactive teaching specimen, not a released LMS or certification.

## v0.3 amendment — synchronized code revelation (design only)

`CODE-REVELATION-CONTRACT.md` adds the cross-lesson invariant that every technical explanation can reveal attributable source / suitable evidence and every source excerpt can reveal its semantic meaning and engineering consequence. It specifies Explore, Predict, Compare, Explain, Check, incident, modernization, principal review and cross-language behavior. **The existing nine-screen v0.2 prototype has NOT been modified to implement this new contract**; it remains the validated design baseline for the repo agent to extend. This amendment has not been committed to `sfx-website`.

## Open and review

- `index.html` — nine-screen HTML design review with embedded previews and links.
- `workbench.html` — interactive offline prototype. Hash destinations: `#catalog`, `#path`, `#course`, `#lesson`, `#compare`, `#assessment`, `#incident`, `#modernize`, `#review`.
- `PRINCIPAL-PATH.md` — educational thesis, seven competency axes, five stages and seven required demonstrations.
- `PRINCIPAL-CAPSTONE.md` — seven-product capstone assignment and eight-dimension review requirements.
- `RELIABILITY-CASES.md` — source-grounded Nov 2026 Microsoft 365, Oct 2026 PHP2Shell, 2024 CrowdStrike cases, plus a separate hypothetical modernization scenario.
- `COURSE.md` — all 36 Spring Boot lessons, crosswalked individually to principal-level pressure.
- `INTEGRATION.md` — SFX site typography, branding, CSS, icons, nav/route ownership and local release gates.
- `DESIGN.md` — design architecture v0.2, preserving v0.1 interactive teaching contract.
- `principal-path.json` and `incident-cases.json` — proposed typed data; draft JSON Schemas in `contracts/`.
- `screen-facts.json` — 26 concrete design acceptance observations; not a substitute for rendered-site verification.

## Working preview

This prototype is **offline**. All interactive data is declared in the included JSON and copied into `design-data.js` only for the local browser preview; do not treat this generated view bundle as new semantic authority. `studio.js` keeps the prior annotated-source / transaction comparison. `principal.js` adds path, cases, modernization choices and review-artifact coverage. Neither file invokes the SideFX Host, saves a learner answer, tests Java, or issues a credential.

**For SFX implementation:** do not copy this prototype's shell, logo mark, Unicode icons or CSS into production. Reuse `sfx-website` `designs/tokens.json`, `public/css/site.css`, `public/css/workbench.css`, `src/views/workbench/shell.js`, and `src/views/icons.js` / `src/views/workbench/icons.js`. The source repository is private and material is pinned by revision; repository permissions apply.

## Design checks

From this folder: `node scripts/verify-design.mjs`. It checks the seven competencies, five stages, seven demonstrations, all 36 Spring lesson mappings, the four cases and nine named screens, plus JavaScript syntax and required artifacts. Draft JSON Schemas were also checked with a JSON Schema Draft 2020-12 validator while generating this package.

Browser preview checks were performed on desktop and mobile using Chromium with embedded local assets. Observed: principal stage switching, all seven competency/demo cards, source term inspector, Spring comparison step controls, case/source switching, incident reasoning feedback, four modernization alternatives, five qualification steps, eight review checkboxes, review reset, mobile menu and no horizontal page overflow on the tested mobile size. **These checks are design-behavior checks, not live delivery tests.**

## Source snapshots and facts

- `sfx-website` layout and component baseline: `2f3fac0cbdddc9d8951db5dd47778e23d1cdcc05`.
- `sfx-springboot` source for the teaching specimen: `607713693aaf1c1b07edf671294db7158c9dafbd`.
- Public security/incident sources are dated and linked in `RELIABILITY-CASES.md`. The course does not falsely claim PHP vulnerabilities caused the Exchange Online outage.

## What is not built

There is no course CRUD, catalog publication, live Java execution, learner identity model, source token parser, persisted assessment record, human instructor reviewer, production authorization flow, or principal credential. These are separately governed product/implementation obligations. No new SFX Host API operation is proposed or implemented by this package.
