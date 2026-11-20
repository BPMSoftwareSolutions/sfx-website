/*
 * SideFX Learning Studio — declarative presentation examples for the spatial prototype.
 * These records describe teaching scenes, not live estate declarations or run receipts.
 * Node/edge identities are shared by the 2D and 3D projections. Steps are zero-based.
 * Source provenance belongs to each excerpt; geometry never changes that provenance.
 */
(() => {
  'use strict';

  const layers = () => [
    { id: 'experience', label: 'Experience', color: '#a78bfa', y: 2.8 },
    { id: 'application', label: 'Application', color: '#60a5fa', y: 1.8 },
    { id: 'data', label: 'Data & evidence', color: '#2dd4bf', y: 0.8 },
    { id: 'provider', label: 'Provider', color: '#fbbf24', y: 0 }
  ];

  // Preserve the supplied UI's source anchors, including gaps and unnumbered continuations.
  const pinned = (lineNumbers, code, explanation) => ({
    file: 'WorkbenchService.java', language: 'Java', origin: 'Abridged pinned source',
    lineStart: lineNumbers[0], lineNumbers, code, explanation
  });
  const teaching = (file, language, code, explanation) => ({
    file, language, origin: 'Teaching example', lineStart: 1, code, explanation
  });
  const model = (file, code, explanation) => ({
    file, language: 'JSON', origin: 'Scenario model', lineStart: 1, code, explanation
  });

  window.SFXSpatialScenes = [
    {
      id: 'spring-approval',
      title: 'The approval boundary',
      eyebrow: 'SPRING / TRANSACTIONS / REMOTE EFFECTS',
      question: 'Where does the independent claim transaction actually happen?',
      description: 'Follow the existing six-step lesson through the Spring proxy, a committed local claim, and SideFX Host admission. Select any model to reveal its source.',
      status: 'Source-linked teaching flow',
      sourceLabel: 'sfx-springboot · pinned commit 60771369',
      sourcePath: 'https://github.com/BPMSoftwareSolutions/sfx-springboot/blob/607713693aaf1c1b07edf671294db7158c9dafbd/src/main/java/com/sidefx/consumer/workbench/WorkbenchService.java#L33-L102',
      layers: layers(),
      nodes: [
        {
          id: 'spring-caller', label: 'Workbench caller', kind: 'client', color: '#a78bfa',
          layer: 'experience', position: [-5.4, 2.8, 0], physicalPosition: [-5.6, 0.6, 0.2], step: 0,
          detail: 'The web or desktop surface invokes the Spring-managed WorkbenchService reference. This is the entry to the existing comparison.',
          source: pinned([80, 81], '@Transactional(propagation = Propagation.NOT_SUPPORTED)\npublic Interaction approve(...) {', 'The lesson begins with an external call to this public method through the managed bean reference.')
        },
        {
          id: 'spring-method-security', label: 'Method security', kind: 'policy', color: '#c4b5fd',
          layer: 'application', position: [-3.6, 1.8, 0], physicalPosition: [-3.3, 1.1, -0.2], step: 1,
          detail: 'The class-level method-security expression checks the workbench authority on the external proxied invocation.',
          source: pinned([34, 35, 36], '@Service\n@PreAuthorize("hasAuthority(\'workbench\')")\npublic class WorkbenchService {', 'The annotation is attached to the service class. The call topology explains where its advice can run.')
        },
        {
          id: 'spring-approve', label: 'Approve service', kind: 'service', color: '#60a5fa',
          layer: 'application', position: [-1.8, 1.8, 0], physicalPosition: [-1.2, 1.1, 0], step: 2,
          detail: 'The outer approval call uses NOT_SUPPORTED. The lesson then follows the explicit local transaction inside that call.',
          source: pinned([80, 81], '@Transactional(propagation = Propagation.NOT_SUPPORTED)\npublic Interaction approve(...) {', 'An external advised invocation suspends an ambient transaction where supported. Explicit TransactionTemplate calls remain available inside it.')
        },
        {
          id: 'spring-transaction-template', label: 'TransactionTemplate', kind: 'service', color: '#38bdf8',
          layer: 'application', position: [0.1, 1.8, -1.3], physicalPosition: [0.5, 1.3, -1.7], step: 3,
          detail: 'The configured template supplies the new local transaction. Its invocation is visible in the source, beyond the annotation alone.',
          source: pinned([53, 54, ''], 'this.transactions = new TransactionTemplate(manager);\ntransactions.setPropagationBehavior(\n  TransactionDefinition.PROPAGATION_REQUIRES_NEW);', 'These abridged lines configure the template used to persist the local claim independently. The continuation retains the original excerpt’s unnumbered display.')
        },
        {
          id: 'spring-claim-store', label: 'Durable claim', kind: 'database', color: '#2dd4bf',
          layer: 'data', position: [0.1, 0.8, 1.3], physicalPosition: [0.5, 0.7, 1.8], step: 3,
          detail: 'The teaching flow commits the guarded SUBMITTING claim before the remote admission attempt.',
          source: pinned([92, 93, 96], 'transactions.executeWithoutResult(tx -> {\n  // Commit SUBMITTING claim\n});', 'This is the workbench’s abridged teaching excerpt. The explicit callback is the transaction boundary being inspected.')
        },
        {
          id: 'spring-host-gateway', label: 'HostGateway', kind: 'gateway', color: '#60a5fa',
          layer: 'application', position: [2.2, 1.8, 0], physicalPosition: [2.6, 1.0, -0.4], step: 4,
          detail: 'The consumer sends an admitRun request after the claim. The gateway crosses from local state into a remote operation.',
          source: pinned([102], 'host.call("admitRun", ...);', 'The source excerpt places this call after the local transaction callback has completed.')
        },
        {
          id: 'spring-sidefx-host', label: 'SideFX Host', kind: 'provider', color: '#fbbf24',
          layer: 'provider', position: [4.4, 0, -1.3], physicalPosition: [4.9, 0.8, -1.5], step: 4,
          detail: 'The Host processes the remote admission request under its own contract. A missing answer leaves a different question from a local rollback.',
          source: pinned([102], 'host.call("admitRun", ...);', 'This call marks the remote-effect boundary. The lesson asks the learner to reason about a response that is lost after admission.')
        },
        {
          id: 'spring-disposition', label: 'Disposition record', kind: 'receipt', color: '#34d399',
          layer: 'data', position: [4.4, 0.8, 1.3], physicalPosition: [4.9, 0.8, 1.5], step: 5,
          detail: 'The existing lesson ends with a fresh local transaction retaining ADMITTED, REFUSED, or UNCERTAIN. These are possible dispositions, not results of this preview.',
          source: {
            file: 'studio.js · flowA', language: 'JavaScript', origin: 'Scenario model', lineStart: 1,
            code: '[\n  "Retain the disposition",\n  "Fresh local transaction records ADMITTED / REFUSED / UNCERTAIN"\n]',
            explanation: 'This final step comes directly from the existing six-step teaching flow. Its source panel identifies the lesson model rather than inventing omitted Java lines.'
          }
        }
      ],
      edges: [
        { id: 'spring-enter-proxy', from: 'spring-caller', to: 'spring-method-security', step: 0 },
        { id: 'spring-authorized-invocation', from: 'spring-method-security', to: 'spring-approve', step: 1 },
        { id: 'spring-explicit-transaction', from: 'spring-approve', to: 'spring-transaction-template', step: 2 },
        { id: 'spring-commit-claim', from: 'spring-transaction-template', to: 'spring-claim-store', step: 3 },
        { id: 'spring-claim-before-http', from: 'spring-claim-store', to: 'spring-host-gateway', step: 4 },
        { id: 'spring-admit-run', from: 'spring-host-gateway', to: 'spring-sidefx-host', step: 4 },
        { id: 'spring-retain-answer', from: 'spring-sidefx-host', to: 'spring-disposition', step: 5 },
        { id: 'spring-retain-uncertainty', from: 'spring-host-gateway', to: 'spring-disposition', step: 5, kind: 'uncertainty' }
      ],
      steps: [
        { title: 'External invocation', explanation: 'Start at the same managed bean reference as the existing 2D comparison. The lesson and selected source are shared across views.', activeNodeIds: ['spring-caller', 'spring-method-security'], activeEdgeIds: ['spring-enter-proxy'], sourceNodeId: 'spring-caller' },
        { title: 'Method security', explanation: 'The external call passes through the proxy, where method-security advice checks the workbench authority.', activeNodeIds: ['spring-method-security', 'spring-approve'], activeEdgeIds: ['spring-authorized-invocation'], sourceNodeId: 'spring-method-security' },
        { title: 'Outer transaction rule', explanation: 'NOT_SUPPORTED leaves the outer call outside an ambient local transaction. Inspect the separate template that will create the claim transaction.', activeNodeIds: ['spring-approve', 'spring-transaction-template'], activeEdgeIds: ['spring-explicit-transaction'], sourceNodeId: 'spring-approve' },
        { title: 'Explicit local claim', explanation: 'TransactionTemplate(REQUIRES_NEW) encloses the claim. The comparison diverges here: a private self-call never reaches transaction advice.', activeNodeIds: ['spring-transaction-template', 'spring-claim-store'], activeEdgeIds: ['spring-commit-claim'], sourceNodeId: 'spring-transaction-template' },
        { title: 'Remote admission', explanation: 'After the claim commits, HostGateway sends the admitRun attempt. The spatial link makes the local database-to-remote Host boundary visible.', activeNodeIds: ['spring-claim-store', 'spring-host-gateway', 'spring-sidefx-host'], activeEdgeIds: ['spring-claim-before-http', 'spring-admit-run'], sourceNodeId: 'spring-host-gateway' },
        { title: 'Retain the disposition', explanation: 'Return to durable state with the observed disposition. A lost answer remains UNCERTAIN until a separately established resolution provides evidence.', activeNodeIds: ['spring-sidefx-host', 'spring-host-gateway', 'spring-disposition'], activeEdgeIds: ['spring-retain-answer', 'spring-retain-uncertainty'], sourceNodeId: 'spring-disposition' }
      ],
      comparison: {
        title: 'Private self-call refactor',
        note: 'The alternate path is the hypothetical refactor already explored in the studio.',
        steps: [
          { title: 'External invocation', explanation: 'Both paths start from the same Spring-managed bean reference.' },
          { title: 'Method security', explanation: 'The external security advice still checks the caller.' },
          { title: 'Outer transaction rule', explanation: 'The outer method still declares NOT_SUPPORTED.' },
          { title: 'Private self-call', explanation: 'this.claimSubmission() calls the helper without crossing the Spring proxy.' },
          { title: 'Missing transaction advice', explanation: 'The helper’s REQUIRES_NEW annotation is not intercepted on that internal call.' },
          { title: 'Different execution guarantee', explanation: 'The annotation-only refactor supplies no proven independent claim transaction before admitRun.' }
        ]
      }
    },
    {
      id: 'settlement',
      title: 'The cache says settled',
      eyebrow: 'GCP / SPANNER / MEMORYSTORE RECONCILIATION',
      question: 'Which observation can establish what happened to the settlement?',
      description: 'Expand the v04 lab into a spatial request path: competing claims, an uncertain partner response, cached status, and authoritative reconciliation.',
      status: 'v04 lab · teaching scenario',
      sourceLabel: 'Enterprise v04 · Lab 02 and retail-settlement.feature',
      sourcePath: 'curriculum-v04/labs/02-spanner-memorystore-reconciliation.md',
      layers: layers(),
      nodes: [
        {
          id: 'settlement-operator', label: 'Store operator', kind: 'client', color: '#a78bfa',
          layer: 'experience', position: [-5.4, 2.8, 0], physicalPosition: [-5.5, 0.7, 0], step: 0,
          detail: 'Two callers can refer to the same batch and expected version. The scene follows the claim, remote effect, and qualified status the operator sees.',
          source: teaching('retail-settlement.feature', 'Gherkin', 'Scenario: Prevent a competing submission from creating a second effect\n  Given two callers referring to the same eligible batch and version\n  When the guarded submission claim is resolved\n  Then at most one caller holds the admitted submission claim', 'A shortened excerpt of the v04 teaching proposal states the concurrency obligation.')
        },
        {
          id: 'settlement-admission', label: 'Request admission', kind: 'policy', color: '#c4b5fd',
          layer: 'application', position: [-3.5, 1.8, 0], physicalPosition: [-3.4, 1.0, -0.2], step: 0,
          detail: 'Admission binds the batch request to the caller’s store permission and the batch contract.',
          source: teaching('retail-settlement.feature', 'Gherkin', 'Scenario: Accept an authorized batch for processing\n  Given an authorized store submission with a valid batch contract\n  When the batch submission is admitted\n  Then one durable batch claim is available', 'The scene uses the v04 admission scenario as its teaching contract.')
        },
        {
          id: 'settlement-service', label: 'Submission service', kind: 'service', color: '#60a5fa',
          layer: 'application', position: [-1.5, 1.8, -1.2], physicalPosition: [-1.1, 1.1, -1.2], step: 1,
          detail: 'A short read-write transaction attempts the guarded update. The partner request follows a successful commit and an owned claim.',
          source: teaching('submission-contract.json', 'JSON', '{\n  "claim": "guarded READY → SUBMITTING",\n  "requiredBeforeSend": ["one row changed", "transaction committed"],\n  "partnerCall": "after commit"\n}', 'A compact teaching model of Lab 02’s stated ordering and verification requirements.')
        },
        {
          id: 'settlement-spanner', label: 'Spanner claim', kind: 'database', color: '#2dd4bf',
          layer: 'data', position: [-1.5, 0.8, 1.2], physicalPosition: [-0.7, 0.7, 1.7], step: 1,
          detail: 'The guarded update uses both state and expected version. A successful commit establishes the local claim.',
          source: teaching('settlement-claim.sql', 'SQL', "UPDATE settlement_batch\nSET status = 'SUBMITTING',\n    version = version + 1\nWHERE batch_id = @batch_id\n  AND status = 'READY'\n  AND version = @expected_version;", 'This illustrative SQL is reproduced from v04 Lab 02. The application must inspect the affected-row count and successful commit.')
        },
        {
          id: 'settlement-partner', label: 'Settlement partner', kind: 'provider', color: '#fbbf24',
          layer: 'provider', position: [1, 0, -2.2], physicalPosition: [2.6, 0.8, -2], step: 2,
          detail: 'The scene introduces the lab’s lost-response case. The partner may have processed the request even when the caller has no response.',
          source: teaching('retail-settlement.feature', 'Gherkin', 'Scenario: Preserve uncertainty when the partner response is lost\n  Given a committed submission claim and a missing partner response\n  When the submission result is classified\n  Then the local status remains uncertain rather than settled', 'The named scenario preserves the gap between local claim evidence and remote settlement evidence.')
        },
        {
          id: 'settlement-cache', label: 'Memorystore cache', kind: 'cache', color: '#fb7185',
          layer: 'data', position: [1, 0.8, 2.1], physicalPosition: [2.1, 0.7, 1.8], step: 3,
          detail: 'A cache entry describes previously observed state. Its source and freshness travel with a status read.',
          source: teaching('status-freshness.json', 'JSON', '{\n  "cacheRole": "derived status",\n  "freshnessPolicy": "declared by the status contract",\n  "staleEntry": "resolve or qualify before responding"\n}', 'A presentation model of Lab 02’s cache-failure exercise. No cache value is presented as a live observation.')
        },
        {
          id: 'settlement-reconciler', label: 'Reconciliation', kind: 'service', color: '#38bdf8',
          layer: 'application', position: [3.2, 1.8, -1.1], physicalPosition: [4.6, 1.0, -1.6], step: 4,
          detail: 'A separately authorized inquiry obtains partner confirmation under the declared reconciliation contract.',
          source: teaching('retail-settlement.feature', 'Gherkin', 'Scenario: Establish reconciliation from admitted partner evidence\n  Given a batch with a confirmed partner reconciliation record\n  When the reconciliation evidence is admitted\n  Then the batch is available as reconciled', 'This is the v04 reconciliation obligation. The preview shows the proposed path to evidence.')
        },
        {
          id: 'settlement-evidence', label: 'Confirmation evidence', kind: 'receipt', color: '#34d399',
          layer: 'data', position: [3.2, 0.8, 1.1], physicalPosition: [4.6, 0.7, 1.3], step: 4,
          detail: 'The outcome references the partner confirmation identity and the batch it resolves.',
          source: teaching('confirmation-contract.json', 'JSON', '{\n  "requiredEvidence": [\n    "batch identity",\n    "partner confirmation reference",\n    "reconciliation disposition"\n  ]\n}', 'A teaching contract derived from the v04 scenario’s requirement to reference partner confirmation evidence.')
        },
        {
          id: 'settlement-status', label: 'Qualified status', kind: 'client', color: '#a78bfa',
          layer: 'experience', position: [5.4, 2.8, 0], physicalPosition: [5.8, 1.7, 0], step: 5,
          detail: 'The operator receives a status with its authority and freshness. Claim, acceptance, and reconciliation remain distinguishable.',
          source: teaching('retail-settlement.feature', 'Gherkin', 'Scenario: Read the batch status without inventing a settled outcome\n  Given an authorized status request and an outdated cache entry\n  When the batch status is resolved\n  Then the viewer receives an accurately qualified status\n  And the response identifies the status source and freshness', 'The visible customer experience is the final obligation in the v04 teaching feature.')
        }
      ],
      edges: [
        { id: 'settlement-submit-request', from: 'settlement-operator', to: 'settlement-admission', step: 0 },
        { id: 'settlement-admitted-request', from: 'settlement-admission', to: 'settlement-service', step: 0 },
        { id: 'settlement-guarded-claim', from: 'settlement-service', to: 'settlement-spanner', step: 1 },
        { id: 'settlement-owned-send', from: 'settlement-service', to: 'settlement-partner', step: 2 },
        { id: 'settlement-uncertain-answer', from: 'settlement-partner', to: 'settlement-spanner', step: 2, kind: 'uncertainty' },
        { id: 'settlement-cached-read', from: 'settlement-cache', to: 'settlement-status', step: 3, kind: 'derived' },
        { id: 'settlement-authoritative-read', from: 'settlement-spanner', to: 'settlement-status', step: 3 },
        { id: 'settlement-partner-inquiry', from: 'settlement-reconciler', to: 'settlement-partner', step: 4 },
        { id: 'settlement-attach-confirmation', from: 'settlement-reconciler', to: 'settlement-evidence', step: 4 },
        { id: 'settlement-confirmation-status', from: 'settlement-evidence', to: 'settlement-status', step: 5 }
      ],
      steps: [
        { title: 'Admit the batch request', explanation: 'Begin with a store operator, an authorized request, and a batch identity. Follow that identity through both projections.', activeNodeIds: ['settlement-operator', 'settlement-admission', 'settlement-service'], activeEdgeIds: ['settlement-submit-request', 'settlement-admitted-request'], sourceNodeId: 'settlement-admission' },
        { title: 'Resolve the competing claim', explanation: 'The guarded Spanner update checks READY and the expected version. The sending caller needs one changed row and a successful commit.', activeNodeIds: ['settlement-service', 'settlement-spanner'], activeEdgeIds: ['settlement-guarded-claim'], sourceNodeId: 'settlement-spanner' },
        { title: 'Follow the lost response', explanation: 'The lab’s partner response is lost. A durable local claim and an uncertain remote effect can coexist; the spatial view exposes the gap.', activeNodeIds: ['settlement-service', 'settlement-partner', 'settlement-spanner'], activeEdgeIds: ['settlement-owned-send', 'settlement-uncertain-answer'], sourceNodeId: 'settlement-partner' },
        { title: 'Inspect the status sources', explanation: 'Compare the cached observation with authoritative state. The status contract decides whether to refresh, qualify the age, or report that it cannot confirm.', activeNodeIds: ['settlement-cache', 'settlement-spanner', 'settlement-status'], activeEdgeIds: ['settlement-cached-read', 'settlement-authoritative-read'], sourceNodeId: 'settlement-cache' },
        { title: 'Reconcile the partner evidence', explanation: 'A separately authorized inquiry can supply the confirmation the reconciliation scenario requires. Select its evidence model to inspect the obligation.', activeNodeIds: ['settlement-reconciler', 'settlement-partner', 'settlement-evidence'], activeEdgeIds: ['settlement-partner-inquiry', 'settlement-attach-confirmation'], sourceNodeId: 'settlement-reconciler' },
        { title: 'Return a qualified experience', explanation: 'The operator sees the disposition, the status source, and freshness. The same selected status object links the spatial model back to the feature.', activeNodeIds: ['settlement-evidence', 'settlement-status'], activeEdgeIds: ['settlement-confirmation-status'], sourceNodeId: 'settlement-status' }
      ]
    },
    {
      id: 'gke-rollout',
      title: 'Ready Pods, failed journeys',
      eyebrow: 'GKE / HELM / RELEASE RECOVERY',
      question: 'How far does a green readiness check actually reach?',
      description: 'Reveal the v04 customer request across gateway, Service, Pod, downstream store, and the release that placed it there.',
      status: 'v04 lab · teaching scenario',
      sourceLabel: 'Enterprise v04 · Lab 03',
      sourcePath: 'curriculum-v04/labs/03-gke-helm-release-recovery.md',
      layers: layers(),
      nodes: [
        {
          id: 'gke-customer', label: 'Customer journey', kind: 'client', color: '#a78bfa',
          layer: 'experience', position: [-5.4, 2.8, 0], physicalPosition: [-5.6, 0.8, 0], step: 0,
          detail: 'The customer is trying to read a settlement status. The request path starts with that experience.',
          source: teaching('customer-obligation.json', 'JSON', '{\n  "request": "read an authorized settlement status",\n  "inspect": ["availability", "correctness", "latency"],\n  "evidence": "customer-level request observations"\n}', 'A concise teaching model of Lab 03’s customer obligation and proposed SLI exercise.')
        },
        {
          id: 'gke-api-gateway', label: 'API gateway', kind: 'gateway', color: '#c4b5fd',
          layer: 'application', position: [-3.5, 1.8, 0], physicalPosition: [-3.4, 1.2, 0], step: 0,
          detail: 'The diagnostic path follows the public hostname and gateway before reaching the Kubernetes workload.',
          source: teaching('request-path.json', 'JSON', '{\n  "inspectInOrder": [\n    "DNS", "API gateway", "Service",\n    "EndpointSlice", "Pod", "application dependency"\n  ]\n}', 'These inspection points are listed in the v04 lab. The sequence describes investigation of one customer request.')
        },
        {
          id: 'gke-service', label: 'Service & endpoints', kind: 'gateway', color: '#60a5fa',
          layer: 'application', position: [-1.5, 1.8, 0], physicalPosition: [-1.2, 1.3, 0], step: 1,
          detail: 'Service selectors and EndpointSlice membership connect traffic to the intended Pods. Inspect them when Ready Pods still receive no requests.',
          source: teaching('service-selector.yaml', 'YAML', 'kind: Service\nmetadata:\n  name: settlement-reader\nspec:\n  selector:\n    app: settlement-reader\n  ports:\n    - port: 80\n      targetPort: 8080', 'An illustrative Service fragment for the lab’s selector-mismatch fault schedule; it extends the supplied Deployment example.')
        },
        {
          id: 'gke-pod-a', label: 'Reader Pod A', kind: 'server', color: '#38bdf8',
          layer: 'application', position: [0.8, 1.8, -1.3], physicalPosition: [1.1, 1.2, -1.6], step: 2,
          detail: 'Readiness answers the predicate implemented at /ready. The lesson asks whether that predicate covers the customer-critical dependency.',
          source: teaching('settlement-reader.yaml', 'YAML', 'readinessProbe:\n  httpGet: {path: /ready, port: 8080}\n  initialDelaySeconds: 2\n  periodSeconds: 5\nlivenessProbe:\n  httpGet: {path: /healthz, port: 8080}\n  periodSeconds: 15', 'This excerpt is from the illustrative Deployment in v04 Lab 03. Its endpoint paths are teaching choices.')
        },
        {
          id: 'gke-pod-b', label: 'Reader Pod B', kind: 'server', color: '#60a5fa',
          layer: 'application', position: [0.8, 1.8, 1.3], physicalPosition: [1.1, 1.2, 1.6], step: 2,
          detail: 'A second replica can share the same downstream failure. Inspect common dependencies along with each Pod’s local state.',
          source: teaching('settlement-reader.yaml', 'YAML', 'spec:\n  replicas: 2\n  selector:\n    matchLabels: {app: settlement-reader}\n  template:\n    metadata:\n      labels: {app: settlement-reader}', 'The two replicas and matching labels come from the lab’s Deployment example.')
        },
        {
          id: 'gke-network-policy', label: 'Egress policy', kind: 'policy', color: '#fb7185',
          layer: 'provider', position: [2.9, 0, -1.2], physicalPosition: [3.3, 0.7, -0.6], step: 3,
          detail: 'The fault exercise can deny a required egress path. The relation helps the learner locate the shared boundary.',
          source: teaching('fault-schedule.json', 'JSON', '{\n  "fault": "required egress denied",\n  "inspect": ["NetworkPolicy", "connection evidence"],\n  "question": "Which observation rejects the wrong hypothesis?"\n}', 'A teaching representation of the second fault schedule in v04 Lab 03.')
        },
        {
          id: 'gke-downstream-store', label: 'Downstream store', kind: 'database', color: '#2dd4bf',
          layer: 'data', position: [4.9, 0.8, -1.2], physicalPosition: [5.4, 0.7, -1.3], step: 3,
          detail: 'The lab’s customer lookup requires this store. Green Pod conditions alone do not describe the complete request outcome.',
          source: teaching('dependency-observation.json', 'JSON', '{\n  "dependency": "settlement store",\n  "probeQuestion": "What does /ready evaluate?",\n  "journeyQuestion": "Can the authorized lookup finish?"\n}', 'The source lab makes the store unreachable to distinguish infrastructure predicates from the customer experience.')
        },
        {
          id: 'gke-helm-release', label: 'Helm release', kind: 'provider', color: '#fbbf24',
          layer: 'provider', position: [2.9, 0, 1.6], physicalPosition: [3.5, 0.7, 1.9], step: 4,
          detail: 'The recovery exercise compares stopping a rollout, shifting traffic, restoring a dependency, or returning to a compatible release configuration.',
          source: teaching('recovery-review.json', 'JSON', '{\n  "candidate": "previous release configuration",\n  "check": [\n    "database compatibility",\n    "dependency reachability",\n    "customer request outcome"\n  ]\n}', 'This review model follows the lab’s Helm rollback and incompatible-schema exercises. It describes a recovery candidate.')
        },
        {
          id: 'gke-journey-evidence', label: 'Journey evidence', kind: 'receipt', color: '#34d399',
          layer: 'experience', position: [5.2, 2.8, 1.2], physicalPosition: [5.5, 1.9, 1.5], step: 5,
          detail: 'After a proposed recovery, inspect the customer request and its evidence. This scene supplies the questions to test.',
          source: teaching('recovery-evidence.json', 'JSON', '{\n  "proposedChecks": [\n    "authorized lookup completes",\n    "response disposition is correct",\n    "latency meets the declared objective"\n  ],\n  "result": "awaiting a recorded run"\n}', 'The v04 lab requires execution records for passing claims. This preview presents the proposed evidence shape.')
        }
      ],
      edges: [
        { id: 'gke-public-request', from: 'gke-customer', to: 'gke-api-gateway', step: 0 },
        { id: 'gke-route-to-service', from: 'gke-api-gateway', to: 'gke-service', step: 1 },
        { id: 'gke-route-pod-a', from: 'gke-service', to: 'gke-pod-a', step: 2 },
        { id: 'gke-route-pod-b', from: 'gke-service', to: 'gke-pod-b', step: 2 },
        { id: 'gke-pod-a-egress', from: 'gke-pod-a', to: 'gke-network-policy', step: 3 },
        { id: 'gke-pod-b-egress', from: 'gke-pod-b', to: 'gke-network-policy', step: 3 },
        { id: 'gke-required-store', from: 'gke-network-policy', to: 'gke-downstream-store', step: 3, kind: 'dependency' },
        { id: 'gke-release-pod-a', from: 'gke-helm-release', to: 'gke-pod-a', step: 4, kind: 'release' },
        { id: 'gke-release-pod-b', from: 'gke-helm-release', to: 'gke-pod-b', step: 4, kind: 'release' },
        { id: 'gke-verify-journey', from: 'gke-downstream-store', to: 'gke-journey-evidence', step: 5 }
      ],
      steps: [
        { title: 'Start with the customer', explanation: 'Follow one settlement-status request from the customer through the gateway. Keep the actual obligation in view as the model expands.', activeNodeIds: ['gke-customer', 'gke-api-gateway'], activeEdgeIds: ['gke-public-request'], sourceNodeId: 'gke-customer' },
        { title: 'Find the traffic route', explanation: 'Inspect the Service selector and its endpoints. The lab includes a mismatch case where Pods are Ready but the Service selects none of them.', activeNodeIds: ['gke-api-gateway', 'gke-service'], activeEdgeIds: ['gke-route-to-service'], sourceNodeId: 'gke-service' },
        { title: 'Reveal what Ready means', explanation: 'Select either replica and read the readiness predicate. A passing probe tells you what that implemented check covers.', activeNodeIds: ['gke-service', 'gke-pod-a', 'gke-pod-b'], activeEdgeIds: ['gke-route-pod-a', 'gke-route-pod-b'], sourceNodeId: 'gke-pod-a' },
        { title: 'Expose the shared dependency', explanation: 'Both replicas need the downstream store. The egress-policy fault schedule makes that common dependency visible across the scene.', activeNodeIds: ['gke-pod-a', 'gke-pod-b', 'gke-network-policy', 'gke-downstream-store'], activeEdgeIds: ['gke-pod-a-egress', 'gke-pod-b-egress', 'gke-required-store'], sourceNodeId: 'gke-network-policy' },
        { title: 'Inspect a recovery candidate', explanation: 'A previous Helm release may be a useful recovery candidate. Inspect schema compatibility, the dependency path, and the resulting customer behavior.', activeNodeIds: ['gke-helm-release', 'gke-pod-a', 'gke-pod-b'], activeEdgeIds: ['gke-release-pod-a', 'gke-release-pod-b'], sourceNodeId: 'gke-helm-release' },
        { title: 'Return to the journey', explanation: 'Recovery is examined at the user-facing request. The final panel names the observations a real exercise would collect.', activeNodeIds: ['gke-downstream-store', 'gke-journey-evidence'], activeEdgeIds: ['gke-verify-journey'], sourceNodeId: 'gke-journey-evidence' }
      ]
    },
    {
      id: 'enterprise-patching',
      title: 'Rehearse an enterprise change',
      eyebrow: 'ENTERPRISE / DEPENDENCIES / PATCH WAVES',
      question: 'What would the customer experience while this host is being patched?',
      description: 'A synthetic two-host commerce service turns the enterprise idea into an explorable scenario. Follow a proposed wave from intent to the evidence it would need.',
      status: 'Synthetic enterprise scenario',
      sourceLabel: 'Authored scenario model · illustrative topology',
      layers: layers(),
      nodes: [
        {
          id: 'patch-operator', label: 'Change operator', kind: 'client', color: '#a78bfa',
          layer: 'experience', position: [-5.4, 2.8, -0.5], physicalPosition: [-5.6, 0.8, -0.4], step: 0,
          detail: 'The operator proposes a patch wave while preserving the commerce journey. All equipment and dependencies in this lesson are authored examples.',
          source: model('patch-intent.json', '{\n  "scenario": "rehearse-commerce-host-maintenance",\n  "input": "selected host and candidate patch",\n  "intendedOutcome": "maintenance with a usable commerce journey",\n  "environment": "synthetic teaching estate"\n}', 'This input names the hypothetical enterprise experience being explored.')
        },
        {
          id: 'patch-plan', label: 'Scenario plan', kind: 'service', color: '#60a5fa',
          layer: 'application', position: [-3.3, 1.8, -0.5], physicalPosition: [-3.4, 1.1, -0.4], step: 0,
          detail: 'The proposed plan binds the selected host, its workloads, the remaining service capacity, and the evidence to compare afterward.',
          source: model('patch-plan.json', '{\n  "target": "commerce-host-a",\n  "candidateSequence": [\n    "inspect dependencies", "shift traffic",\n    "apply patch", "verify journey", "review next wave"\n  ]\n}', 'An authored scenario sequence for the preview. The diagram steps are a rehearsal of this proposal.')
        },
        {
          id: 'patch-commerce-api', label: 'Commerce service', kind: 'gateway', color: '#c4b5fd',
          layer: 'experience', position: [-1.1, 2.8, -1.7], physicalPosition: [-1.3, 1.2, -0.4], step: 1,
          detail: 'The customer-facing service depends on two host placements and a shared store in this example.',
          source: model('commerce-topology.json', '{\n  "serviceId": "commerce",\n  "placements": ["commerce-host-a", "commerce-host-b"],\n  "requires": ["commerce-store"],\n  "customerJourney": "submit and read an order"\n}', 'The scene’s dependency graph is explicit synthetic data. Physical proximity does not create an edge.')
        },
        {
          id: 'patch-wave-controller', label: 'Wave controller', kind: 'policy', color: '#38bdf8',
          layer: 'application', position: [-1.1, 1.8, 1], physicalPosition: [-1.2, 0.9, 2], step: 2,
          detail: 'The rehearsal proposes one host at a time, with traffic placement and customer checks considered before moving to the next wave.',
          source: model('patch-wave.json', '{\n  "wave": "host-a",\n  "targetHosts": ["commerce-host-a"],\n  "remainingHost": "commerce-host-b",\n  "reviewBeforeNextWave": ["capacity", "journey checks", "patch result"]\n}', 'These are proposed conditions in the teaching scenario. The preview computes no real service capacity.')
        },
        {
          id: 'patch-host-a', label: 'Commerce host A', kind: 'server', color: '#fb7185',
          layer: 'provider', position: [1.4, 0, -1.6], physicalPosition: [1.4, 1.0, -1.7], step: 2,
          detail: 'Host A is the selected maintenance target. Its attached workload and shared-store relation remain visible while the patch wave is inspected.',
          source: model('commerce-host-a.json', '{\n  "assetId": "commerce-host-a",\n  "workload": "commerce",\n  "candidateMaintenance": "patch wave A",\n  "evidenceRequired": ["drain state", "patch identity", "post-change health"]\n}', 'An authored asset model. Selecting it in either projection preserves the same asset identity.')
        },
        {
          id: 'patch-host-b', label: 'Commerce host B', kind: 'server', color: '#34d399',
          layer: 'provider', position: [1.4, 0, 1.6], physicalPosition: [1.4, 1.0, 1.7], step: 2,
          detail: 'Host B is the candidate remaining placement. The exercise asks whether it can carry the journey under the proposed traffic shift.',
          source: model('commerce-host-b.json', '{\n  "assetId": "commerce-host-b",\n  "roleInProposal": "remaining commerce placement",\n  "questions": [\n    "sufficient capacity?", "same shared dependencies?",\n    "customer checks pass under proposed load?"\n  ]\n}', 'The questions describe what a real rehearsal would measure; the model supplies no invented pass result.')
        },
        {
          id: 'patch-store', label: 'Shared order store', kind: 'database', color: '#2dd4bf',
          layer: 'data', position: [4.2, 0.8, 0], physicalPosition: [4.6, 0.7, 0], step: 1,
          detail: 'Both hosts use the same order store. The 3D model exposes shared dependency even when the servers are in separate placements.',
          source: model('commerce-store.json', '{\n  "assetId": "commerce-store",\n  "usedBy": ["commerce-host-a", "commerce-host-b"],\n  "patchReview": "inspect client and schema compatibility"\n}', 'This shared dependency is explicitly authored into the synthetic topology.')
        },
        {
          id: 'patch-provider', label: 'Patch capability', kind: 'provider', color: '#fbbf24',
          layer: 'provider', position: [4.2, 0, -2.4], physicalPosition: [4.7, 0.7, -2.5], step: 3,
          detail: 'The proposed patch capability targets one identified host and reports its outcome. It is an integration opportunity in this scene.',
          source: model('patch-capability.json', '{\n  "capability": "apply-selected-host-patch",\n  "input": ["asset identity", "patch identity", "admitted plan"],\n  "outcome": "patch disposition with evidence references",\n  "previewMode": "rehearsal"\n}', 'A proposed capability boundary for the enterprise concept; this file contains presentation data only.')
        },
        {
          id: 'patch-flight-recorder', label: 'Change evidence', kind: 'receipt', color: '#a78bfa',
          layer: 'data', position: [4.7, 0.8, 2.4], physicalPosition: [4.8, 1.4, 2.4], step: 4,
          detail: 'The proposed review relates the planned change to observed host state and customer behavior, then informs the next wave.',
          source: model('change-comparison.json', '{\n  "compare": ["planned change", "observed execution", "customer outcome"],\n  "evidenceReferences": [],\n  "nextWave": "review after the proposed checks",\n  "recordingStatus": "scenario preview"\n}', 'The empty evidence list is deliberate: the scene shows the integration shape without claiming a recorded maintenance run.')
        }
      ],
      edges: [
        { id: 'patch-propose-change', from: 'patch-operator', to: 'patch-plan', step: 0 },
        { id: 'patch-inspect-service', from: 'patch-plan', to: 'patch-commerce-api', step: 1 },
        { id: 'patch-service-host-a', from: 'patch-commerce-api', to: 'patch-host-a', step: 1, kind: 'dependency' },
        { id: 'patch-service-host-b', from: 'patch-commerce-api', to: 'patch-host-b', step: 1, kind: 'dependency' },
        { id: 'patch-host-a-store', from: 'patch-host-a', to: 'patch-store', step: 1, kind: 'dependency' },
        { id: 'patch-host-b-store', from: 'patch-host-b', to: 'patch-store', step: 1, kind: 'dependency' },
        { id: 'patch-resolve-wave', from: 'patch-plan', to: 'patch-wave-controller', step: 2 },
        { id: 'patch-drain-host-a', from: 'patch-wave-controller', to: 'patch-host-a', step: 2 },
        { id: 'patch-retain-host-b', from: 'patch-wave-controller', to: 'patch-host-b', step: 2 },
        { id: 'patch-apply-target', from: 'patch-provider', to: 'patch-host-a', step: 3 },
        { id: 'patch-record-disposition', from: 'patch-host-a', to: 'patch-flight-recorder', step: 4 },
        { id: 'patch-check-journey', from: 'patch-commerce-api', to: 'patch-flight-recorder', step: 4 },
        { id: 'patch-review-next-wave', from: 'patch-flight-recorder', to: 'patch-operator', step: 5 }
      ],
      steps: [
        { title: 'Propose the change', explanation: 'An operator chooses host A and a candidate patch. The synthetic scene keeps the commerce journey attached to that intent.', activeNodeIds: ['patch-operator', 'patch-plan'], activeEdgeIds: ['patch-propose-change'], sourceNodeId: 'patch-plan' },
        { title: 'Reveal the dependencies', explanation: 'Follow the service to both hosts and their shared order store. Switch between logical and equipment placement while the relationships retain their identities.', activeNodeIds: ['patch-plan', 'patch-commerce-api', 'patch-host-a', 'patch-host-b', 'patch-store'], activeEdgeIds: ['patch-inspect-service', 'patch-service-host-a', 'patch-service-host-b', 'patch-host-a-store', 'patch-host-b-store'], sourceNodeId: 'patch-commerce-api' },
        { title: 'Rehearse the first wave', explanation: 'The proposal removes host A from service while considering host B as the remaining placement. Inspect the capacity and dependency questions before the patch.', activeNodeIds: ['patch-plan', 'patch-wave-controller', 'patch-host-a', 'patch-host-b'], activeEdgeIds: ['patch-resolve-wave', 'patch-drain-host-a', 'patch-retain-host-b'], sourceNodeId: 'patch-wave-controller' },
        { title: 'Inspect the patch operation', explanation: 'The proposed capability acts on one host identity and one patch identity. Select the host to see how its logical workload maps to equipment.', activeNodeIds: ['patch-provider', 'patch-host-a'], activeEdgeIds: ['patch-apply-target'], sourceNodeId: 'patch-provider' },
        { title: 'Compare change and experience', explanation: 'Review the planned change beside the host disposition and the customer journey observations a real run would supply.', activeNodeIds: ['patch-host-a', 'patch-commerce-api', 'patch-flight-recorder'], activeEdgeIds: ['patch-record-disposition', 'patch-check-journey'], sourceNodeId: 'patch-flight-recorder' },
        { title: 'Decide the next wave', explanation: 'Bring the evidence back to the operator. This opens the next enterprise opportunity: coordinated rehearsal, recorded execution, and replay from the same model.', activeNodeIds: ['patch-flight-recorder', 'patch-operator'], activeEdgeIds: ['patch-review-next-wave'], sourceNodeId: 'patch-flight-recorder' }
      ],
      comparison: {
        title: 'Both hosts in one wave',
        note: 'An alternate authored proposal for discussion; no impact calculation is claimed.',
        steps: [
          { title: 'Propose a combined wave', explanation: 'Select both commerce hosts as maintenance targets.' },
          { title: 'Inspect the common dependency', explanation: 'Both placements support the same customer-facing service and shared store.' },
          { title: 'Question remaining capacity', explanation: 'Ask which placement would serve the journey if both hosts are removed together.' },
          { title: 'Inspect simultaneous effects', explanation: 'Review whether the patch operations share a failure mode or recovery dependency.' },
          { title: 'Define the evidence', explanation: 'Name the measurements required to justify the combined-wave proposal.' },
          { title: 'Compare the proposals', explanation: 'Use the same topology and customer obligation to discuss sequential and combined waves.' }
        ]
      }
    }
  ];
})();
