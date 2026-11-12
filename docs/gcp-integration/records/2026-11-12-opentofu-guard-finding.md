# Finding: admission does not enforce the configuration guard (2026-11-12)

Qualification Q3 (`qualify-non-disclosure.mjs`, record `2026-11-12-opentofu-non-disclosure-164517Z.json`) sent
`plan-gcp-infrastructure` a configuration whose provider block sets `credentials`. The request contract
`gcp-infrastructure-plan-request.v1` refuses that with a `not` pattern on `configuration`, but the run was admitted and
ran (it failed later, harmlessly). So the declared API's admission does not enforce that keyword of an input contract.

Consequence: the guard is not a barrier today. The credential rules still hold for the configurations this program
plans, because each is authored here, declares nothing that bears a secret, and is approved by digest before it runs
(F3) and before it is applied (F4). Where the gap belongs: the API host's admission of capability inputs (sfx-api), to
raise as an upstream request. Q1, Q2 and Q4 passed: the marker reached no outcome, CLI output or retained evidence, and
an apply with a different digest was refused before anything was applied.

**2026-11-12, later: this repository refuses such a configuration before sending it.** Every plan request the
repository's tooling writes or sends (`build.mjs`'s first call and flights, `plan-revision.mjs`, the qualification) is
validated against `gcp-infrastructure-plan-request.v1` as the estate declares it (in this repository's catalog:
`contracts/external/sfx-estate/gcp-infrastructure-plan-request.schema.json`), its `not`-pattern included. A
configuration with a line that sets `credentials` or `access_token` therefore no longer reaches the estate from here:
it is refused before anything is written or sent, and qualification Q3 is now that refusal (it is never sent). The
estate's admission still does not enforce `not`; that remains sfx-api's to fix, and a caller other than this
repository's tooling is not covered by this check.
