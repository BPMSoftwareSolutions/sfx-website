# Environment profile: development

The OpenTofu configuration of the development environment on Google Cloud
([first plan](../../docs/gcp-integration/first-plan-2026-11-11.md), Phase 0 units 5 and 6). It is
planned and applied only through the estate's infrastructure capabilities (`plan-gcp-infrastructure`,
`apply-gcp-infrastructure-plan`), and only a saved plan whose digest the owner approved is applied. The records
of each plan and apply are in [docs/gcp-integration/records/](../../docs/gcp-integration/records/).

| Revision | Directory | What it declares | Status |
| --- | --- | --- | --- |
| 1a | `revision-1a/` | The project services the network and the cluster need; the VPC network and its `us-east4` subnetwork with the pod and service ranges | Applied 2026-11-12 (run `6cc6a21a`) |
| 1b | `revision-1b/` | 1a, plus the GKE Autopilot cluster: DNS-based control plane endpoint on, IP-based endpoints off | Applied 2026-11-12 (run `b5a75e56`); a later plan showed no changes (run `aae9a490`) |
| 1c | `revision-1c/` | 1b on the google provider 7, with Kubernetes ServiceAccount tokens allowed on the DNS-based endpoint (first plan, "Environments": on for Phase 1, off again in Phase 2) | Applied 2026-11-12 (flight run `ab82e398`: 0 added, 1 changed, 0 destroyed); a later plan showed no changes (run `c0e7f61f`) |

**Workspaces.** The estate keeps each workspace's provider lock file between runs, and its plan does not run
`tofu init -upgrade`. Revisions 1a and 1b used the workspace `sidefx-514513-development`, whose lock file holds
google 6.50.0, so a configuration that asks for `~> 7.0` fails there (run `5f9df689`). From revision 1c the workspace
is `sidefx-514513-development-google7`, whose lock file selected google 7.46.2. Both read and write the same state:
the backend in the configuration names it, not the workspace.

**The environment's facts** are stated once, in [environment.json](environment.json) (contract
`gcp-integration/environment`): the project, the region, the state bucket and prefix, the workspace the estate plans
in now, each workspace it left and why, and the infrastructure key's vault reference. A fact changing is an edit of
that file; the scripts read it and validate it first.

**Planning a revision.** As the owner, signed in to the SideFX CLI:

```
node scripts/gcp-integration/capabilities/plan-revision.mjs infra/gcp-integration/revision-1c <out.json> [--workspace <name>]
```

It composes the request the records cite: the revision's `.tf` files sorted by name, line ends made LF, joined by a
line break (revision 1c: 4,347 characters, SHA-256 `873560d8…`), and the infrastructure key's vault reference and the
workspace from environment.json (the workspace unless `--workspace` names another). It sends nothing for a revision
whose gcs backend bucket or prefix, or whose project or region variable defaults, differ from environment.json. It validates the request against the estate's `gcp-infrastructure-plan-request.v1`
(`contracts/external/sfx-estate/`), so a configuration with a line that sets `credentials` or `access_token` is refused
before it is sent, then runs `sfx-api capability observe plan-gcp-infrastructure`. An answer is used only when it
satisfies `infrastructure-plan.v1`; it is written to `<out.json>`, and the run id, the status, the saved-plan digest
and each resource's actions are printed. Nothing is applied. Once the owner approves that digest,
`node scripts/gcp-integration/capabilities/build.mjs apply <out.json> <out dir> --run <run id> --tag <tag>` prepares
the apply flight for exactly that saved plan. Exit code: 0 PLANNED, 2 PLAN_FAILED (written, for its diagnostics), 1
when nothing was sent or nothing usable came back.

Rules (first plan, "Credential and disclosure rules"):
- The configuration declares nothing that bears a secret: no such resource, data source or output, because
  `tofu show -json` prints sensitive values in plain text and the plan and apply outcomes return it.
- State lives in the protected bucket `gs://sidefx-bucket` that owner bootstrap step 1 created, under the
  prefix `environments/development` (environment.json).
- The provider's credential is not here: the estate's plan and apply capabilities supply it from the vault.
- No workload is exposed to the internet: no ingress, no load balancer; nodes are private and reach Google
  APIs through Private Google Access. This holds for the development environment as applied on
  2026-11-12. The migration (decided 2026-11-30) declares one Gateway in each environment: development's for the
  trial on test names, and production's for sidefx.io, the API hosts and the downloads
  ([the plan](../../designs/gcp-cluster/index.html)).
- The Kubernetes objects of owner bootstrap step 2 (the namespace, the assessor and its role, the subject workload
  and the assessor's token Secret) are not here: they create the credential the declared route then uses, so an
  owner runbook applies them ([scripts/gcp-integration/bootstrap/](../../scripts/gcp-integration/bootstrap/)).
