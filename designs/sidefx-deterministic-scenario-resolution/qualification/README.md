# SideFX qualification for deterministic scenario boundaries

This offline example targets the [sfx-platform source at 6f74cd01](https://github.com/BPMSoftwareSolutions/sfx-platform/commit/6f74cd01a3070a4b7ced1f6dbafcc5ac37e09961). It contains a draft contract, a rule oracle and tests. There is no model call, service, production patch or executable SEJ replacement.

## Read the example

- **feature-spec.json** is a draft of the existing canonical feature shape. **profile.json** provides the test's scope, variant mapping, control input bindings, discriminating cases and operations. These are explicit human-reviewable assumptions. The test is intentionally limited to local addition. It cannot infer enterprise ownership or policy.
- **resolution.mjs** is the language-independent decision rule expressed as test code. It consumes normalized facts. In the product, the equivalent decisions belong in the versioned catalogue declaration. **resolution.test.mjs** tests it with a second, synthetic inventory domain. It treats missing evidence as unknown and checks rule order.
- **trial.mjs** and **dom.mjs** use the actual platform page kernel, fixture runner, feature projector, contract checker and scenario reader with a limited in-memory DOM. The native source modules are loaded from the checkout. No raw project JavaScript is executed. Only the original download's exact bytes are accepted.
- **results/qualification.json** is the deterministic output of the trial. Its report contains observations, digests, coverage and the threshold counterexample. Its candidate is a project-scenarios.v1 review fixture. Its Gherkin comes from the platform's feature projector. The candidate is proposed and has null proposal provenance because it is a local authoring example. No catalogue run ID was fabricated.
- **results/summary.json** contains the evidence without the repeated input rows. **results/add-item.feature** is the readable Gherkin projection. **results/checksums.json** records SHA-256 digests for the outputs, test inputs and platform dependencies.

## Reproduce

Use Node 24.24.0 and a checkout at the linked revision. Start in the extracted directory. Supply the exact original download and the checkout's circuit directory as arguments. No package installation is required.

```sh
node --test resolution.test.mjs
node trial.mjs /path/to/tiny-svg-editor.revision-1.sej.json /path/to/sfx-platform/live-circuit/circuit > replay.json
node -e "const fs=require('node:fs'),a=JSON.parse(fs.readFileSync('replay.json','utf8')),b=JSON.parse(fs.readFileSync('results/qualification.json','utf8')); require('node:assert/strict').deepEqual(a,b)"
```

On Windows, use an output redirection that preserves UTF-8. Keep checkout and test file line endings at LF when comparing file digests. The original download and platform sources remain in their existing locations.

## Limits of the evidence

The test isolates a page with only the local drawing provider and fixes its policy assumptions. It does not authenticate a real authority, check a production policy or prove that a generic adapter has discovered every effect. The selected cases use separate windows. After qualification, the generated fixtures are replayed against the same example. This checks reproducibility and projection, not independent migration parity. The insertion contract is stronger than the reduced assertions available in the generated board fixtures. The discovery checks also compare old row content and unique identities. The click phase is synchronous in this example. An asynchronous adapter would need causal correlation.

The operation mapping recognizes a forwarding callback, a guard, an insertion and a final position/selection phase. Its shape checks are deliberately narrow. Unsupported shapes stop the test. A product resolver would surface the unsupported mapping and keep the original SEJ available for review. No claim is made about arbitrary framework support, browser interaction fidelity, live verifier dispositions or authorization to activate anything.
