// Incident operations: the design's sample data (designs/incident-operations, docs/incident-operations-plan.md 6.2).
// Every record is one JSON object that names its contract and satisfies the plan's constraints (4.2), so it can become
// that contract's `examples` when the record contracts are written (DS3). Every view is data: changing a record's
// state or a view's label changes the screens with no change to any screen's code (6.10).
//
// What is real and what is invented:
//   - REAL: RUNS.ov3 and RUNS.plan are two of the owner's own retained runs, read on 2026-11-12 with the owner's CLI
//     session through the SideFX API (GET /runs/{id}/events through the CLI, GET /retained-runs/{id}), reduced to
//     counts, times, codes and digests: run 82edb03d (OV3, "Demonstration 1, unit 3", not fulfilled) and run 5f9df689
//     (plan-gcp-infrastructure, PLAN_FAILED). Nothing was admitted to read them. Their workbench conversation ids are
//     invented (the workbench store was not read).
//   - INVENTED: the incident story of 2026-12-03 (Kestrel Dynamics, KSTD, the companies of the GCP integration design),
//     its people's roles, every other identifier, time, digest and count, and RUNS.incomplete and RUNS.act.
//   - PROPOSED: every record contract id and every code here is the plan's proposal (sections 3.2 to 3.4), none declared.
(() => {
  'use strict';
  const clone = (v) => JSON.parse(JSON.stringify(v));

  /* ================================================================ people */
  const VIEWER = { name: 'Sidney Jones', initials: 'SJ', principal: '565de6d4-ebcd-408b-9359-04d21dc62183', roles: ['workbench', 'operations', 'views'] };
  const PILOT = { name: 'Avery Quinn', initials: 'AQ', principal: '8c2f5e17-4b90-4d3a-a6e1-0f7d9b2c5e48', roles: ['workbench'] };

  /* ========================================================= story times */
  // All UTC; the screens show them in ET (UTC-5 in December). The deadline is the route's declared 120 s.
  const T = {
    admitted: '2026-12-03T19:14:05.214Z', analysisKept: '2026-12-03T19:15:10.482Z', renderStarted: '2026-12-03T19:15:11.037Z',
    s2: '2026-12-03T19:15:40.000Z', s2b: '2026-12-03T19:16:40.000Z', s2c: '2026-12-03T19:17:40.000Z',
    s1: '2026-12-03T19:15:52.611Z', deadline: '2026-12-03T19:16:05.214Z', condition: '2026-12-03T19:16:12.930Z',
    impact: '2026-12-03T19:16:18.402Z', established: '2026-12-03T19:16:20.155Z', com1: '2026-12-03T19:16:24.870Z',
    resolved: '2026-12-03T19:16:31.507Z', responding: '2026-12-03T19:16:41.022Z', advisory1: '2026-12-03T19:16:44.316Z',
    act1Start: '2026-12-03T19:16:58.740Z', act1Uncertain: '2026-12-03T19:17:02.118Z', readActive: '2026-12-03T19:17:40.000Z',
    s3: '2026-12-03T19:18:20.000Z', act3Proposed: '2026-12-03T19:18:05.611Z', act1Established: '2026-12-03T19:19:12.604Z',
    act2Start: '2026-12-03T19:19:40.288Z', act2Done: '2026-12-03T19:19:51.903Z', delivered: '2026-12-03T19:19:52.417Z',
    pending: '2026-12-03T19:19:53.010Z', readPending: '2026-12-03T19:21:10.000Z', observationStart: '2026-12-03T19:22:00.512Z',
    // The last advisory goes out with the delivery, before the person's run ends, so the turn keeps it as last read (7.3).
    verified: '2026-12-03T19:22:31.845Z', advisory2: '2026-12-03T19:19:52.690Z', runEnded: '2026-12-03T19:19:53.120Z', draft: '2026-12-03T19:23:05.000Z',
    asked: '2026-12-03T19:13:58.000Z', approved: '2026-12-03T19:14:04.800Z',
    returned: '2026-12-03T19:41:20.000Z', readIncidents: '2026-12-05T15:42:00.000Z', readNoProtocol: '2026-12-05T15:42:00.000Z',
    closed: '2026-12-03T19:24:10.336Z', kept: '2026-12-03T19:24:12.900Z', evaluated: '2026-12-03T20:00:00.000Z',
    trend: '2026-12-03T16:02:00.000Z', windowFrom: '2026-11-26T20:00:00.000Z', learningRead: '2026-12-10T15:40:00.000Z',
    rh1: '2026-11-26T16:00:00.000Z', rh2: '2026-12-08T16:00:00.000Z', rh3: '2026-12-09T16:00:00.000Z', promoted: '2026-12-10T14:12:44.000Z',
  };
  // The measures of the story (seconds): first signal to established; established to the first act; established to verified.
  const SECONDS = { recognition: 40, response: 39, restoration: 372, late: 227 };

  /* =========================================================== identities */
  const ID = {
    conv: 'c7k2m9q4t1w8x', convOps: 'c3r8v1n6p2k9z', convD13: 'c5h1d3u7n9b2q',
    run: 'c4e1b7a2-58d3-4f09-9a6e-2b71d0f3e845', ov3Conversation: '91d3f7a0-4b2e-4c8d-a6f1-7e0b5c2d9a34',
    incident: '5b2d8e40-71c3-4a96-b0f7-3c9e1a6d2f58', incidentNoProtocol: 'a83f0d2c-5e71-4b96-8c04-2d9e6f1a7b35',
    incidentInvariant: '3d7b1e94-0a62-4c5f-b8d1-6e2a9f4c0b73',
    sigService: '9f6c2a14-3d7e-4b81-a5c0-8e2f1d6b4a79', sigPhysical: '2a7d9e51-6c04-4f3b-9d82-b1e5a07c3f16',
    sigProvider: '7e40b2c9-1a5d-4e6f-8b3c-0d9f2a6e5c81', sigTrend: 'e1b5c8d2-9f30-4a67-b2e4-6c1d8a0f3b95',
    alert: '0.nf2k7c4r1x9d', alertPolicy: 'projects/sidefx-514513/alertPolicies/4127905563318840211',
    alertPolicyTrend: 'projects/sidefx-514513/alertPolicies/4127905563318840377',
    healthEvent: 'projects/sidefx-514513/locations/global/events/cf7a2b91-4e3d-4c5a-9b80-1d6e2f4a7c35',
    condition: '4c8e1f3a-6b2d-4d97-a0e5-9f7c3b1d5e28', evaluation: 'b8f2d6a1-0c4e-4b7f-9e3a-5d1c8f2b6a40',
    evaluationRun: '6e2b9d14-7c3f-4a08-b5e1-d9a4c7f2e036', impact: '6d1a9c3e-8f5b-4a2d-b7e0-3c4f9a1e8d62',
    impactRun: '1f8d3b6a-9e2c-4d75-a0b4-c6e1f9d3a527', conditionRun: '8b4e2a7f-1d6c-4e93-b0a5-f3c8d1e6b294',
    establishRun: 'd7c3a1e9-4f2b-4b60-8e5d-a9f1c3b7e048', responsePlan: '0f3c7a8e-2d6b-4e15-9a4c-7b8e1d0f5c93',
    resolveRun: '5a9e1c3d-8b7f-4f24-a6d0-e2b4c9f1d783',
    act1: 'act-restart-5b2d8e40', act2: 'act-render-5b2d8e40', act3: 'act-switch-5b2d8e40',
    act1Run: 'a1f4c9e2-7b3d-4e58-9c06-d2e8b4f1a735', act2Run: 'b7e30d5c-4a19-4f6e-8d2b-1c9e7a3f5d04',
    recording1: 'flight-recording:a1f4c9e2-7b3d-4e58-9c06-d2e8b4f1a735', workload: 'sfx-renderer',
    restoration: 'e5c2a8d1-3f9b-4e70-a4c6-b1d8e3f7a092', restorationRun: 'd2a8f4b6-3c71-4e9d-a05f-8b6e1c4d7a92',
    com1: 'com-1-5b2d8e40', com2: 'com-2-5b2d8e40', com3: 'com-3-5b2d8e40', com4: 'com-4-5b2d8e40',
    learning: 'c1e7f3a9-5b2d-4c86-9e0a-d4b8f2c6e173', rh1: 'f9c1e7a3-2d5b-4e80-b6c4-a8e3d1f7c529',
    rh2: '4e8a2c6f-9b1d-4f37-a5e0-c3d7b9f1e286', rh3: '7b3f9d1e-6c4a-4a52-8e07-f1c5a3e9d640',
    changeRun: '2c6e9a3f-d1b7-4e85-9f02-b8a4e6c1d357', protocol: 'renderer-unavailable-during-render',
  };

  /* ============================================================== digests */
  const DG = {
    review: 'sha256:57dafa549e1a31709f24b1e1e6eec08e8c770a2a633478059938ffa478fef6d4',
    reviewPage: 'sha256:515a2f8d309ff6fbedeca5a12835a0375328a0ae4f1ef3dae9abda5d56c3b1a9',
    condition: 'sha256:3ddcd0d807f5c6bfa9567b74da94f4ccea4ba0225b4baf7ace965c46560cbac5',
    impact: 'sha256:669d6d1217b5807f342b6319f1086f42cbaecc3d6852aa05e00a0eaf7027a919',
    incident: 'sha256:4de49de22f6f3804b2f80413d2f592487e14d630210ee63a8dc2fefc9fd8fbff',
    incidentKept: 'sha256:83d6e892b014b5a180cd2d4cfb6b327e49b0be86c787676bb7dc1e245743370b',
    plan: 'sha256:8f8ee0ea30dd934c6c0b6d039e55328e70a23bad75dc309a7a2eda2ed90e9d0e',
    planRestart: 'sha256:4a5223ceec95530a45308830bf561f970b7e8ec0c26069b68b193478a1dff100',
    planSwitch: 'sha256:4fb38f54adeb4128f6dc8eb716c1e6b77cf7298550c0b2eb107b7b3648f637ab',
    recording1: 'sha256:8db657ec46b3dffcfe1664452c0a8e7f63b20a4afbaee3e507c92e6c0f6e92d8',
    recording2: 'sha256:ca014f7aabbeca6e1149494e037084d1f0fe7a8bc288f42a1042f1d7e611ed95',
    closure1: 'sha256:a9801a6a6b30a9b5de81c8f9c65aef205ee424780ec6e4a6c0389f46a174a3ba',
    advisory1: 'sha256:562dc5570de0a4f45ec97196fe901e50698db76824983de9dc2c8efbe5d8a6de',
    advisory2: 'sha256:8b119aa28b4903a38cecbc9f06b1f167cab47b0203ce2cff0dc907c80f9a9ed6',
    update3: 'sha256:b9822b801bc2dcce8a97ee7d7ae70d9f126787447d870c5d8d5a9667dabe51d8',
    restoration: 'sha256:ec113bf8edc09673b993d63ea63e7ce3c9adacf5befc5f70527f89cdd1a33c23',
    observation: 'sha256:84d3145f41b41b5b4c82e87893cc9e8e702f0c632e8426946c9705bc17a3145a',
    learning: 'sha256:3bc5bbe60d3a6bf00b804f648faaa5bd4f348496cdb7207bc40e7d2f0ea1d668',
    finding: 'sha256:c37e1c08fb1b63f375a35f96dda57fe605b5944934830fa799ce2cef4915ada3',
    h1: 'sha256:8ea26a19102ee0b5ecc258db7a5c3bb77bf4ad252ab52ffe2498c75ec08e6b91',
    h2: 'sha256:e68db31f86663e14079d581076205c714b2d9f00f880c2add65cabfd48a5e94e',
    changePlan: 'sha256:de9030b8d8822bdedf65471bd0731eec093d0946de1ce10659557341a6ebc489',
    changeClosure: 'sha256:1df5ac472115e2f0de6803ed659d50d784c1f25ab8efc82745df56a4bb95dc33',
    rehearsal1: 'sha256:785f23f91c9fec9042555b1a9af2a5434eb85aaa894e5751d38975de3d3c41ec',
    rehearsal2: 'sha256:281fe3486720019659f94ae08889e3f85b8b3c39c94052850a96b1b4f0e43189',
    rehearsal3: 'sha256:4528eab09941a718f758ce68def7171fb3f5f8863d5da9b83796c7e1204a89e2',
    evaluation: 'sha256:0257f52b782a9e42dadfcdfd4e971a8e0cb661b8e41309de52622db99f7abc29',
    payloadS2: 'sha256:ec2ea6a58125f41d268753a42d92f469093392c5837509a5d4ccd54665990714',
    payloadS1: 'sha256:9b85baf2dc0f0a335a0568929bd1bc638e078f2bce4d8a4d981eea8643729a66',
    payloadS3: 'sha256:f11b5b098cbda37462232b374139483b698439985811faaf80d4da6dcdb7c4e3',
    profile: 'sha256:cf4fa1c4d0ae7db9ec485a1d474858474f449eb23d2efe9367378d132484a390',
    profileNext: 'sha256:764b8de7e82d762c80373bdabce39ff2c94291fa70d2d158be7cfb5fd16b1001',
    protocol: 'sha256:4c70bef30514ace2840442330dc2630448f4ed2511f52f3fe245a64ed1597343',
    incidentRead: 'sha256:5c3e0825ffe060415574642a9dfc4d5e86f6bc61de614967d3839aac2beb013d',
    route: 'sha256:f8bbdc8d5212b47760c4cff0832555abc2219c6da6172e8cd96480d01a6eed02',
  };

  /* ============================================================= services */
  const SERVICES = [
    { id: 'executive-financial-review', name: 'Executive financial review', declared: true,
      promise: 'A verified review of one company’s financial performance, from approved source statements, as a page you can open, return to and inspect.',
      deadlineSeconds: 120, route: 'executive-financial-review', routeRevision: 3, providers: ['jvm-page-renderer'] },
  ];
  const COMPANY = { ticker: 'KSTD', name: 'Kestrel Dynamics Inc.' };
  const OBJECTIVE = 'Prepare an executive review of KSTD’s financial performance using the approved source statements.';

  /* ===================================================== evidence refs */
  // A reference's kind is closed (RI10: run, digest, state for an advisory; the operations records also cite signals,
  // sources, records, traces and flights). `owner` lets the workbench decide whether a run may link (RI11).
  const ref = (kind, label, value, extra = {}) => ({ kind, label, value, ...extra });

  /* =============================================================== signals */
  const R = {};
  R.signalPhysical = {
    contractId: 'service-signal.v1', signalId: ID.sigPhysical, cohort: 'SERVICE', kind: 'PHYSICAL',
    source: 'cloud-monitoring', sourceIdentity: ID.alert, service: 'executive-financial-review',
    observedAt: T.s2, lastNotifiedAt: T.s2c, notifications: 3, payloadDigest: DG.payloadS2,
    takenAs: 'INCIDENT', conditionId: ID.condition, incidentId: ID.incident,
    // As Cloud Monitoring's Pub/Sub notification channel gives it (notification schema version 1.2). The console calls this
    // record an alert; its JSON calls it "incident". SideFX's incident is a different thing (3.1).
    asGiven: {
      version: '1.2',
      incident: {
        incident_id: ID.alert, scoping_project_id: 'sidefx-514513', policy_name: 'Renderer workload unavailable',
        condition_name: 'Available replicas below 1 for 30 s', resource_type_display_name: 'Kubernetes Container',
        resource: { type: 'k8s_container', labels: { project_id: 'sidefx-514513', location: 'us-east4', cluster_name: 'sfx-development', namespace_name: 'default', container_name: 'sfx-renderer' } },
        state: 'open', started_at: 1796325340, ended_at: null,
        summary: 'Available replicas for sfx-renderer in sfx-development is below the threshold of 1 for 30 s.',
      },
    },
    // Pub/Sub's own identity for each delivery: three publishes about one alert, each with its messageId. Neither id is the
    // SideFX incident's, nor proof that the estate admitted anything (RI13).
    transport: {
      topic: 'projects/sidefx-514513/topics/sfx-monitoring-alerts', subscription: 'projects/sidefx-514513/subscriptions/estate-receiver', delivery: 'pull',
      messages: [{ messageId: '17289934560112871', publishTime: T.s2 }, { messageId: '17289934560119044', publishTime: T.s2b }, { messageId: '17289934560125317', publishTime: T.s2c }],
    },
    correlation: { with: [ID.sigService], basis: 'The same service and the same step: the renderer’s workload and the render step of a run whose page is not established', proves: false },
  };
  R.signalService = {
    contractId: 'service-signal.v1', signalId: ID.sigService, cohort: 'SERVICE', kind: 'SERVICE',
    source: 'sidefx-estate', sourceIdentity: `run:${ID.run}#render-markdown-html-page`, service: 'executive-financial-review',
    observedAt: T.s1, lastNotifiedAt: T.s1, notifications: 1, payloadDigest: DG.payloadS1,
    takenAs: 'INCIDENT', conditionId: ID.condition, incidentId: ID.incident,
    asGiven: { run: ID.run, step: 'render-markdown-html-page', stepEstablished: false, analysisKept: DG.review, deadline: T.deadline },
    correlation: { with: [ID.sigPhysical], basis: 'The render step waits on the renderer whose workload Cloud Monitoring reports unavailable', proves: false },
  };
  R.signalProvider = {
    contractId: 'service-signal.v1', signalId: ID.sigProvider, cohort: 'SERVICE', kind: 'PROVIDER',
    source: 'service-health', sourceIdentity: ID.healthEvent, service: 'executive-financial-review',
    observedAt: T.s3, lastNotifiedAt: T.s3, notifications: 1, payloadDigest: DG.payloadS3, takenAs: 'MAY_AFFECT',
    // As Personalized Service Health gives an Event: its state, impacted products and locations, and the project relevance.
    asGiven: { name: ID.healthEvent, title: 'Google Kubernetes Engine: elevated error rates', category: 'INCIDENT', state: 'ACTIVE', detailedState: 'CONFIRMED', relevance: 'RELATED', eventImpacts: [{ product: { productName: 'Google Kubernetes Engine' }, location: { locationName: 'us-east4' } }], updateTime: T.s3 },
    correlation: { with: [ID.sigPhysical], basis: 'The same product and region as the renderer’s workload. The estate’s own evidence does not establish that it affected the service', proves: false },
  };
  R.signalTrend = {
    contractId: 'service-signal.v1', signalId: ID.sigTrend, cohort: 'SERVICE', kind: 'PHYSICAL',
    source: 'cloud-monitoring', sourceIdentity: '0.nd8r3k6w2p5m', service: 'executive-financial-review',
    observedAt: T.trend, lastNotifiedAt: T.trend, notifications: 1, payloadDigest: 'sha256:2e7c91d04b6a8f35e1c7d9a2b04f6e8c3a5d7b9e1f0c2a4d6b8e0f1a3c5e7d92',
    takenAs: 'TREND',
    asGiven: { version: '1.2', incident: { incident_id: '0.nd8r3k6w2p5m', scoping_project_id: 'sidefx-514513', policy_name: 'Renderer p95 render time above 9 s', condition_name: 'p95 over 10 min above 9 s', resource_type_display_name: 'Kubernetes Container', resource: { type: 'k8s_container', labels: { project_id: 'sidefx-514513', location: 'us-east4', cluster_name: 'sfx-development', namespace_name: 'default', container_name: 'sfx-renderer' } }, state: 'closed', started_at: 1796313720, ended_at: 1796314440 } },
  };

  /* ============================================================ condition */
  R.condition = {
    contractId: 'service-condition.v1', conditionId: ID.condition, cohort: 'SERVICE', service: 'executive-financial-review',
    state: 'DEGRADED', observedAt: T.condition, since: T.s2,
    signals: [
      { signalId: ID.sigPhysical, source: 'cloud-monitoring', sourceIdentity: ID.alert, kind: 'PHYSICAL' },
      { signalId: ID.sigService, source: 'sidefx-estate', sourceIdentity: `run:${ID.run}#render-markdown-html-page`, kind: 'SERVICE' },
    ],
    classifiedBy: { capability: 'observe-service-condition', run: ID.conditionRun }, digest: DG.condition,
  };
  R.conditionNow = { ...clone(R.condition), state: 'WITHIN_OBJECTIVE', observedAt: T.verified, since: T.verified,
    signals: [{ signalId: 'b2d9f6a3-8e1c-4c57-9a40-e6f3b1d8c925', source: 'sidefx-estate', sourceIdentity: `run:${ID.restorationRun}#render-markdown-html-page`, kind: 'SERVICE' }] };
  R.conditionUnobserved = { contractId: 'service-condition.v1', conditionId: '0e6a3d9c-2f7b-4a15-b8c1-d4e9f2a6c073', cohort: 'SERVICE',
    service: 'executive-financial-review', state: 'UNOBSERVED', since: '2026-12-03T09:12:00.000Z', signals: [],
    classifiedBy: { capability: 'observe-service-condition', run: '9d4f1b7e-3a8c-4e62-b5d0-a7c2e9f4b186' } };

  /* =========================================================== evaluation */
  R.evaluation = {
    contractId: 'service-level-evaluation.v1', evaluationId: ID.evaluation, cohort: 'SERVICE', service: 'executive-financial-review',
    window: { from: T.windowFrom, to: T.evaluated }, evaluatedAt: T.evaluated,
    evaluatedBy: { capability: 'evaluate-review-service-levels', run: ID.evaluationRun }, objectivesRevision: 1, objectivesState: 'PROPOSED',
    // Cloud Monitoring's side (Service Monitoring): one custom Service, one SLO per objective, each a request-based SLI
    // (a TimeSeriesRatio of good to total events) with a goal over a rolling compliance period.
    monitoring: {
      service: 'projects/sidefx-514513/services/executive-financial-review', serviceKind: 'custom service',
      sli: 'request-based · TimeSeriesRatio (goodServiceFilter / totalServiceFilter)', compliancePeriod: 'rolling 7 days',
      metric: { type: 'custom.googleapis.com/sfx/review/fulfillment', kind: 'DELTA', labels: ['objective', 'classification'] },
    },
    objectives: [
      { objective: 'submit', question: 'Could you submit work?', target: 0.99, counts: { eligible: 47, good: 47, late: 0, failed: 0, unresolved: 0, pending: 0 }, measure: 'Acknowledged within 2 s' },
      { objective: 'on-time', question: 'Did accepted work reach its promised outcome on time?', target: 0.95, counts: { eligible: 41, good: 36, late: 2, failed: 2, unresolved: 1, pending: 3 }, measure: 'Delivered within the 120 s deadline' },
      { objective: 'shown', question: 'Did the workbench show each change accurately?', target: 0.99, counts: { eligible: 188, good: 186, late: 2, failed: 0, unresolved: 0, pending: 0 }, measure: 'Within 5 s' },
      { objective: 'retrieve', question: 'Could you retrieve it?', target: 0.99, counts: { eligible: 73, good: 73, late: 0, failed: 0, unresolved: 0, pending: 0 }, measure: 'Correct within 3 s' },
    ],
    badOutcomes: [
      { run: ID.run, countedAs: 'LATE', outcome: 'DELIVERED', lateBySeconds: SECONDS.late, incidentId: ID.incident, at: T.delivered, owner: PILOT.principal },
      { run: 'b20c4e91-6a3f-4d28-9e17-c05b8a2d4f61', countedAs: 'FAILED', outcome: 'NOT_DELIVERED', incidentId: null, at: '2026-12-02T21:30:00.000Z', owner: PILOT.principal },
      { run: 'e58a13d7-2c94-4b6a-8f30-d17e9b5c2a08', countedAs: 'UNRESOLVED', outcome: null, incidentId: null, at: '2026-12-02T21:43:00.000Z', owner: VIEWER.principal },
      { run: '51f7a2c0-8d3e-4b19-a6f4-0c2e9b7d5a31', countedAs: 'LATE', outcome: 'DELIVERED', lateBySeconds: 41, incidentId: null, at: '2026-12-01T18:05:00.000Z', owner: PILOT.principal },
      { run: '7a40be19-3c5d-4e82-9b06-f1d4a8c2e573', countedAs: 'FAILED', outcome: 'PARTIAL', incidentId: null, at: '2026-11-30T15:20:00.000Z', owner: PILOT.principal },
    ],
    reconciliation: { matches: true, good: 36, total: 41, through: T.evaluated, restarts: 2, emptyExports: 2 },
    burnSignals: [
      { policy: 'On time · SLO burn rate, fast: lookback 1 h, threshold 14.4', alertPolicy: 'projects/sidefx-514513/alertPolicies/4127905563318840502', selector: 'select_slo_burn_rate(…, 3600s)', state: 'open', signalId: null, at: T.s2 },
      { policy: 'On time · SLO burn rate, slow: lookback 6 h, threshold 6', alertPolicy: 'projects/sidefx-514513/alertPolicies/4127905563318840519', selector: 'select_slo_burn_rate(…, 21600s)', state: 'closed', signalId: null, at: null },
    ],
    digest: DG.evaluation,
  };

  /* =============================================================== impact */
  R.impact = {
    contractId: 'incident-impact.v1', impactId: ID.impact, cohort: 'SERVICE', conditionId: ID.condition, assessedAt: T.impact,
    assessedBy: { capability: 'resolve-incident-impact', run: ID.impactRun },
    graph: {
      nodes: [
        { id: 'svc', label: 'Executive financial review', kind: 'SERVICE', state: 'AFFECTED' },
        { id: 'cap-prepare', label: 'prepare-executive-review', kind: 'CAPABILITY', state: 'NOT_AFFECTED' },
        { id: 'cap-render', label: 'render-markdown-html-page', kind: 'CAPABILITY', state: 'AFFECTED' },
        { id: 'prov', label: 'jvm-page-renderer', kind: 'PROVIDER', state: 'AFFECTED' },
        { id: 'wl', label: 'sfx-renderer · sfx-development', kind: 'WORKLOAD', state: 'UNAVAILABLE' },
      ],
      edges: [{ from: 'svc', to: 'cap-prepare' }, { from: 'svc', to: 'cap-render' }, { from: 'cap-render', to: 'prov' }, { from: 'prov', to: 'wl' }],
    },
    obligations: [
      { obligationId: ID.run, run: ID.run, service: 'executive-financial-review', deadline: T.deadline, state: 'THREATENED', at: T.s1, owner: PILOT.principal },
    ],
    consumers: [{ id: 'sfx-website', label: 'The workbench', requests: 1 }],
    severity: { code: 'S3', criteria: [
      { criterion: 'One obligation threatened', basis: '1 request of the executive financial review in its render step' },
      { criterion: 'Retained work is safe', basis: 'The analysis is kept by digest; nothing has to be generated again' },
      { criterion: 'A delegated recovery exists', basis: `Protocol ${ID.protocol} r1 permits a restart; the route’s own recovery repeats the render from the kept review` },
    ] },
    digest: DG.impact,
  };

  /* ============================================================= protocol */
  R.protocol = {
    contractId: 'incident-protocol.v1', protocolId: ID.protocol, revision: 1, state: 'ADMITTED', digest: DG.protocol,
    scenario: 'The renderer on GKE is delayed or unavailable while a review’s page is rendered',
    service: 'executive-financial-review', admittedAt: '2026-11-25T17:30:00.000Z',
    admittedBy: { capability: 'approve-flight-plan', statement: 'Approve protocol renderer-unavailable-during-render revision 1 at this digest.' },
    permittedActs: [
      { act: 'Restart the renderer’s workload', capability: 'coordinate-incident-response', operation: 'a rollout restart of Deployment sfx-renderer', kind: 'NEW_EFFECT', authority: 'DELEGATED', delegation: { profile: 'renderer-recovery', revision: 2, digest: DG.profile }, mayRepeat: 'Once; a second restart needs a person' },
      { act: 'Switch the page capability to the in-kernel renderer', capability: 'approve-flight-plan', operation: 'route revision 3 → 4 until reverted', kind: 'NEW_EFFECT', authority: 'APPROVAL', approver: { role: 'The accountable owner' }, mayRepeat: 'No: a new effect' },
    ],
    notPermitted: [{ act: 'Generate the review again', why: 'The analysis is kept; generating it again is a new effect the protocol does not admit' }],
    routeRecovery: { statement: 'Rendering again from the kept review is not an act of the response: it is the route’s own declared recovery, inside the person’s request', declaredBy: 'executive-financial-review route r3', kind: 'CONTINUE_RETAINED', mayRepeat: 'Yes: a render is repeated, the review is not generated again' },
    personRequiredWhen: ['The restart’s effect is not established within 5 minutes', 'A second restart would be needed', 'No permitted act applies'],
    restorationCondition: { statement: 'A new review renders through the route and passes its acceptance checks within the 120 s deadline, observed after the last act', observation: 'verify-service-restoration', within: 120 },
  };

  /* ======================================================== response plan */
  R.responsePlan = {
    contractId: 'incident-response-plan.v1', planId: ID.responsePlan, incidentId: ID.incident, cohort: 'SERVICE',
    protocol: { id: ID.protocol, revision: 1, digest: DG.protocol }, resolvedAt: T.resolved,
    resolvedBy: { capability: 'resolve-incident-response', run: ID.resolveRun },
    flightPlan: { digest: DG.plan, review: 'CONFORMANT' },
    acts: [
      { actId: ID.act1, act: 'Restart the renderer’s workload', capability: 'coordinate-incident-response', kind: 'NEW_EFFECT', authority: 'DELEGATED', delegation: 'renderer-recovery r2', state: 'EXECUTING' },
      { actId: ID.act3, act: 'Switch the page capability to the in-kernel renderer', capability: 'approve-flight-plan', kind: 'NEW_EFFECT', authority: 'APPROVAL', approver: VIEWER.name, state: 'WAITING_APPROVAL' },
    ],
    notPermitted: [{ act: 'Generate the review again', why: 'The analysis is kept; generating it again is a new effect the protocol does not admit' }],
    personRequired: { required: false, when: ['The restart’s effect is not established within 5 minutes', 'A second restart would be needed', 'No permitted act applies'] },
    proposals: [
      { author: { kind: 'MODEL', id: 'ask-model', name: 'A model' }, at: T.resolved, text: 'Raise the renderer’s memory limit from 2 GiB to 3 GiB.', state: 'PROPOSED', admits: 'Nothing: a change to the operating envelope is a provider release, reviewed through the governed change' },
    ],
  };
  R.responsePlanDone = clone(R.responsePlan);
  R.responsePlanDone.acts[0].state = 'EXECUTED'; R.responsePlanDone.acts[1].state = 'WITHDRAWN';

  /* ================================================================= acts */
  R.act1 = {
    contractId: 'incident-response-act.v1', actId: ID.act1, incidentId: ID.incident, cohort: 'SERVICE',
    act: 'Restart the renderer’s workload', capability: 'coordinate-incident-response', kind: 'NEW_EFFECT',
    authority: { kind: 'DELEGATED', profile: 'renderer-recovery', revision: 2, digest: DG.profile, protocol: `${ID.protocol} r1` },
    actor: { kind: 'CAPABILITY', name: 'coordinate-incident-response' }, run: ID.act1Run,
    flight: { planDigest: DG.planRestart, recording: ID.recording1, recordingDigest: DG.recording1, verdict: 'COMPLETE', closure: 'PROMISE_CLOSED', closureDigest: DG.closure1 },
    effect: { statement: 'Deployment sfx-renderer rolled out again: 1 of 1 replicas ready, its readiness probe passing', state: 'ESTABLISHED', at: T.act1Established,
      evidence: [ref('trace', 'Cloud Audit Logs · Admin Activity', 'methodName io.k8s.apps.v1.deployments.patch · resourceName apps/v1/namespaces/default/deployments/sfx-renderer'), ref('source', 'Kubernetes', 'Deployment sfx-renderer · 1/1 replicas ready')] },
    mayRepeat: 'Once; a second restart needs a person', startedAt: T.act1Start, endedAt: T.act1Established,
  };
  R.act1Uncertain = { ...clone(R.act1), effect: { statement: 'Rollout restart submitted; the new Pod is not Ready', state: 'UNCERTAIN', at: T.act1Uncertain, evidence: [ref('source', 'Kubernetes', 'Deployment sfx-renderer · 0/1 replicas ready')] }, endedAt: null,
    flight: { planDigest: DG.planRestart, recording: ID.recording1, recordingDigest: null, verdict: null, closure: null, closureDigest: null } };
  R.act3 = {
    contractId: 'incident-response-act.v1', actId: ID.act3, incidentId: ID.incident, cohort: 'SERVICE',
    act: 'Switch the page capability to the in-kernel renderer', capability: 'approve-flight-plan', kind: 'NEW_EFFECT',
    authority: { kind: 'APPROVAL', approver: VIEWER.name, protocol: `${ID.protocol} r1`, planDigest: DG.planSwitch },
    actor: { kind: 'PERSON', name: VIEWER.name }, run: null, flight: { planDigest: DG.planSwitch, recording: null, recordingDigest: null, verdict: null, closure: null, closureDigest: null },
    effect: { statement: 'Not started: waiting for the accountable owner’s approval', state: 'NOT_STARTED', at: T.act3Proposed, evidence: [] },
    on: 'Route executive-financial-review, revision 3 → 4, until reverted', expected: 'Renders go to the in-kernel renderer (Python Markdown libraries) until the route is reverted',
    mayRepeat: 'No: a new effect', startedAt: null, endedAt: null,
  };
  R.act3Refused = { ...clone(R.act3), effect: { statement: 'The estate refused the approval', state: 'REFUSED', at: '2026-12-03T19:18:31.002Z', evidence: [] }, refusal: { code: 'APPROVER_NOT_DELEGATED', message: 'The approver holds no delegation for route changes in this environment' } };

  /* ======================================================== communications */
  R.com1 = {
    contractId: 'incident-communication.v1', communicationId: ID.com1, incidentId: ID.incident, cohort: 'SERVICE', audience: 'RESPONDERS',
    author: { kind: 'CAPABILITY', name: 'coordinate-incident-response' }, state: 'SENT', sentAt: T.com1,
    reached: [{ who: VIEWER.name, at: T.com1, channel: 'The owner’s alert channel (email)' }],
    statements: [
      { kind: 'ESTABLISHED', text: 'Incident established: executive reviews cannot render; the renderer’s workload is unavailable.', evidence: [ref('record', 'Incident', DG.incident), ref('signal', 'Cloud Monitoring alert', ID.alert)] },
      { kind: 'IMPACT', text: 'One request is threatened; its analysis is kept.', evidence: [ref('record', 'Impact', DG.impact)] },
    ],
    digest: 'sha256:0d4e7a91c3b5f28e6a1d9c0b4f7e2a5d8c1b3e6f9a0d2c5b8e1f4a7d0c3b6e95',
  };
  R.com2 = {
    contractId: 'incident-communication.v1', communicationId: ID.com2, incidentId: ID.incident, cohort: 'SERVICE', audience: 'AFFECTED',
    author: { kind: 'CAPABILITY', name: 'coordinate-incident-response' }, state: 'SENT', sentAt: T.advisory1, carrier: 'The person’s own run (U21)',
    reached: [{ who: 'The person whose request is affected', at: T.advisory1, channel: 'Their own conversation' }],
    statements: [
      { kind: 'DELAYED', text: 'Your review is delayed.', evidence: [ref('run', 'Your run', ID.run, { owner: PILOT.principal })] },
      { kind: 'RETAINED', text: 'Your request and completed analysis have been retained.', evidence: [ref('digest', 'Kept analysis', DG.review)] },
      { kind: 'WORKING', text: 'We are working to restore report delivery.', evidence: [ref('state', 'The service', 'DEGRADED')] },
    ],
    digest: DG.advisory1,
  };
  R.com3 = {
    contractId: 'incident-communication.v1', communicationId: ID.com3, incidentId: ID.incident, cohort: 'SERVICE', audience: 'AFFECTED',
    author: { kind: 'CAPABILITY', name: 'coordinate-incident-response' }, state: 'SENT', sentAt: T.advisory2, carrier: 'The person’s own run (U21)',
    reached: [{ who: 'The person whose request is affected', at: T.advisory2, channel: 'Their own conversation' }],
    statements: [
      { kind: 'DELIVERED_LATE', text: 'Your review is ready. It was delivered after its deadline.', evidence: [ref('run', 'Your run', ID.run, { owner: PILOT.principal }), ref('digest', 'Page', DG.reviewPage)] },
    ],
    digest: DG.advisory2,
  };
  R.com4 = {
    contractId: 'incident-communication.v1', communicationId: ID.com4, incidentId: ID.incident, cohort: 'SERVICE', audience: 'RESPONDERS',
    author: { kind: 'MODEL', name: 'A model (ask-model)', draftedFor: VIEWER.name }, state: 'DRAFT', draftedAt: T.draft,
    reached: [], to: 'The pilot’s responders (the owner’s alert channel)',
    statements: [
      { kind: 'SUMMARY', text: 'Executive reviews could not render from 2:15 to 2:19 PM ET while the renderer’s workload restarted.', evidence: [ref('record', 'Act: restart', DG.recording1), ref('signal', 'Cloud Monitoring alert', ID.alert)] },
      { kind: 'IMPACT', text: 'One review was delivered 3m 47s after its deadline; nothing was generated again.', evidence: [ref('record', 'Impact', DG.impact), ref('digest', 'Page', DG.reviewPage)] },
      { kind: 'RESTORED', text: 'Restoration was verified at 2:22 PM ET by a new review through the route.', evidence: [ref('record', 'Restoration', DG.restoration)] },
    ],
    digest: DG.update3,
  };

  /* ========================================================== restoration */
  R.restorationPending = {
    contractId: 'service-restoration-assessment.v1', assessmentId: ID.restoration, incidentId: ID.incident, cohort: 'SERVICE',
    state: 'UNVERIFIED', physical: { statement: 'The renderer’s Deployment is ready: 1 of 1 replicas ready', at: T.act1Established, act: ID.act1 },
    condition: R.protocol.restorationCondition, observation: null, verdictAt: null,
  };
  R.restoration = {
    contractId: 'service-restoration-assessment.v1', assessmentId: ID.restoration, incidentId: ID.incident, cohort: 'SERVICE',
    state: 'VERIFIED', physical: { statement: 'The renderer’s Deployment is ready: 1 of 1 replicas ready', at: T.act1Established, act: ID.act1 },
    condition: R.protocol.restorationCondition,
    observation: { run: ID.restorationRun, capability: 'verify-service-restoration', startedAt: T.observationStart, what: 'A reference review rendered end to end through the route (recovery validation)', renderedSeconds: 9.6, checks: 'PASS', checksPassed: 7, checksTotal: 7, page: DG.observation },
    verdictAt: T.verified, digest: DG.restoration,
  };
  R.restorationNot = {
    contractId: 'service-restoration-assessment.v1', assessmentId: 'f4a8c2e6-1b9d-4d37-a5f0-c8e2b6d1a943', incidentId: ID.incident, cohort: 'SERVICE',
    state: 'NOT_RESTORED', physical: { statement: 'The renderer’s Deployment is ready: 1 of 1 replicas ready', at: T.act1Established, act: ID.act1 },
    condition: R.protocol.restorationCondition,
    observation: { run: '0b7d3f9a-5c1e-4a86-b2d4-e9f6a3c8d150', capability: 'verify-service-restoration', startedAt: T.observationStart, what: 'A reference review rendered end to end through the route (recovery validation)', renderedSeconds: null, checks: 'NOT_RENDERED', checksPassed: 0, checksTotal: 7, page: null, finding: 'RENDERER_UNAVAILABLE' },
    verdictAt: T.verified, digest: 'sha256:7e1f4a9c2d6b8e0f3a5c7d9b1e4f6a8c0d2e5b7f9a1c3e6d8b0f2a4c6e9d1b35',
  };

  /* ============================================================ incidents */
  const steps = (s1, s2, s3, s4) => [
    { step: 'SIGNAL_CORRELATED', state: s1[0], at: s1[1] }, { step: 'IMPACT_ESTABLISHED', state: s2[0], at: s2[1] },
    { step: 'RESPONSE_IN_PROGRESS', state: s3[0], at: s3[1] }, { step: 'RESTORATION_PENDING_VERIFICATION', state: s4[0], at: s4[1] },
  ];
  const TIMELINE = [
    { at: T.s2, actor: 'Cloud Monitoring', kind: 'SIGNAL', line: 'Cloud Monitoring alert opened: Renderer workload unavailable (alerting-policy condition: available replicas below 1 for 30 s); 3 notifications, one alert', evidence: [ref('signal', 'Alert', ID.alert)] },
    { at: T.s1, actor: 'The estate', kind: 'SIGNAL', line: 'A run’s render step is not established; its deadline is near', evidence: [ref('run', 'Another person’s run', ID.run, { owner: PILOT.principal })] },
    { at: T.condition, actor: 'observe-service-condition', kind: 'CONDITION', line: 'The two signals correlated: the service is degraded', evidence: [ref('record', 'Condition', DG.condition)] },
    { at: T.impact, actor: 'resolve-incident-impact', kind: 'IMPACT', line: 'One obligation threatened, one consumer, severity 3', evidence: [ref('record', 'Impact', DG.impact)] },
    { at: T.established, actor: 'establish-incident', kind: 'ESTABLISHED', line: 'Incident established; accountable owner: Sidney Jones', evidence: [ref('record', 'Incident', DG.incident)] },
    { at: T.com1, actor: 'coordinate-incident-response', kind: 'COMMUNICATION', line: 'Responders told: incident established', evidence: [ref('record', 'Communication', R.com1.digest)] },
    { at: T.resolved, actor: 'resolve-incident-response', kind: 'RESPONSE_RESOLVED', line: `Protocol ${ID.protocol} r1 applies; the plan was reviewed conformant`, evidence: [ref('digest', 'Flight plan', DG.plan)] },
    { at: T.advisory1, actor: 'coordinate-incident-response', kind: 'ADVISORY', line: 'The affected person told: delayed, retained, working', evidence: [ref('record', 'Advisory', DG.advisory1)] },
    { at: T.act1Start, actor: 'coordinate-incident-response', kind: 'ACT', line: 'Restart the renderer’s workload (delegated: renderer-recovery r2)', evidence: [ref('flight', 'Flight', ID.act1Run)] },
    { at: T.act1Uncertain, actor: 'coordinate-incident-response', kind: 'ACT_EFFECT', line: 'Restart submitted; its effect is not established', evidence: [ref('source', 'Kubernetes', 'Deployment sfx-renderer · 0/1 replicas ready')] },
  ];
  const TIMELINE_LATER = [
    { at: T.act3Proposed, actor: 'resolve-incident-response', kind: 'APPROVAL_WAITING', line: 'Switching to the in-kernel renderer waits for the accountable owner’s approval', evidence: [ref('digest', 'Plan', DG.planSwitch)] },
    { at: T.act1Established, actor: 'Kubernetes', kind: 'ACT_EFFECT', line: 'The restart’s effect is established: 1 of 1 replicas ready. Recovery stays unverified', evidence: [ref('source', 'Kubernetes', 'Deployment sfx-renderer · 1/1 replicas ready')] },
    { at: T.act2Start, actor: 'The person’s request', kind: 'ROUTE_RECOVERY', line: 'The person’s request repeated its render from the kept review: the route’s own declared recovery, not an act of the response', evidence: [ref('run', 'Another person’s run', ID.run, { owner: PILOT.principal }), ref('digest', 'Kept review', DG.review)] },
    { at: T.delivered, actor: 'The route', kind: 'DELIVERED', line: 'The page was delivered, 3m 47s after its deadline. The obligation stays late', evidence: [ref('digest', 'Page', DG.reviewPage)] },
    { at: T.advisory2, actor: 'coordinate-incident-response', kind: 'ADVISORY', line: 'The affected person told: delivered after its deadline', evidence: [ref('record', 'Advisory', DG.advisory2)] },
    { at: T.verified, actor: 'verify-service-restoration', kind: 'RESTORATION', line: 'A new review rendered through the route met the restoration condition: verified', evidence: [ref('record', 'Restoration', DG.restoration)] },
    { at: T.closed, actor: 'establish-incident', kind: 'CLOSED', line: 'Closed as restored; the obligation stays late', evidence: [ref('record', 'Incident', DG.incidentKept)] },
  ];
  R.incident = {
    contractId: 'incident.v1', incidentId: ID.incident, cohort: 'SERVICE', begunBy: 'CONDITION',
    title: 'Executive reviews can’t render: the page renderer on GKE is unavailable',
    service: 'executive-financial-review', state: 'RESPONDING', establishedAt: T.established, closedAt: null,
    condition: { state: 'DEGRADED', at: T.condition }, recovery: { state: 'UNVERIFIED', at: T.act1Uncertain },
    stateHistory: [{ state: 'ESTABLISHED', at: T.established }, { state: 'RESPONDING', at: T.responding }],
    conditions: [ID.condition], signals: [ID.sigPhysical, ID.sigService], obligations: [{ run: ID.run, state: 'THREATENED', deadline: T.deadline, owner: PILOT.principal }],
    impactId: ID.impact, severity: R.impact.severity,
    owner: { name: VIEWER.name, principal: VIEWER.principal, delegation: 'executive-financial-review · accountable owner' },
    responsibilities: [
      { role: 'COMMAND', holder: VIEWER.name, delegation: 'incident-command · executive-financial-review' },
      { role: 'OPERATIONS', holder: VIEWER.name, delegation: 'renderer-operations · sfx-development' },
      { role: 'COMMUNICATIONS', holder: VIEWER.name, delegation: 'pilot-communications' },
    ],
    steps: steps(['DONE', T.condition], ['DONE', T.impact], ['CURRENT', T.responding], ['WAITING', null]),
    protocol: { id: ID.protocol, revision: 1 }, responsePlanId: ID.responsePlan, restorationId: null, learningId: null,
    timeline: TIMELINE, establishedBy: { capability: 'establish-incident', run: ID.establishRun }, digest: DG.incident,
    times: { detectionToRecognition: SECONDS.recognition, response: SECONDS.response, restoration: null },
  };
  R.incidentPending = {
    ...clone(R.incident), state: 'RESTORATION_PENDING', recovery: { state: 'UNVERIFIED', at: T.act1Established },
    stateHistory: [...clone(R.incident.stateHistory), { state: 'RESTORATION_PENDING', at: T.pending }],
    obligations: [{ run: ID.run, state: 'LATE', deadline: T.deadline, deliveredAt: T.delivered, lateBySeconds: SECONDS.late, owner: PILOT.principal }],
    steps: steps(['DONE', T.condition], ['DONE', T.impact], ['DONE', T.act1Established], ['CURRENT', T.pending]),
    restorationId: ID.restoration, timeline: [...TIMELINE, ...TIMELINE_LATER.slice(0, 5)],
  };
  // Between the restoration's verdict and the closure: recovery verified, the incident not yet closed.
  R.incidentVerified = {
    ...clone(R.incidentPending), condition: { state: 'WITHIN_OBJECTIVE', at: T.verified }, recovery: { state: 'VERIFIED', at: T.verified },
    steps: steps(['DONE', T.condition], ['DONE', T.impact], ['DONE', T.act1Established], ['DONE', T.verified]),
    timeline: [...TIMELINE, ...TIMELINE_LATER.slice(0, 6)], digest: 'sha256:9f2c6a1e4d8b0f3a7c5e9d1b3f6a8c0e2d4b7f9a1c3e5d8b0a2f4c6e9d1b3a57',
  };
  R.incidentClosed = {
    ...clone(R.incident), state: 'CLOSED_RESTORED', closedAt: T.closed,
    condition: { state: 'WITHIN_OBJECTIVE', at: T.verified }, recovery: { state: 'VERIFIED', at: T.verified },
    stateHistory: [...clone(R.incident.stateHistory), { state: 'RESTORATION_PENDING', at: T.pending }, { state: 'CLOSED_RESTORED', at: T.closed }],
    obligations: [{ run: ID.run, state: 'LATE', deadline: T.deadline, deliveredAt: T.delivered, lateBySeconds: SECONDS.late, owner: PILOT.principal }],
    steps: steps(['DONE', T.condition], ['DONE', T.impact], ['DONE', T.act1Established], ['DONE', T.verified]),
    restorationId: ID.restoration, learningId: ID.learning, timeline: [...TIMELINE, ...TIMELINE_LATER],
    times: { detectionToRecognition: SECONDS.recognition, response: SECONDS.response, restoration: SECONDS.restoration },
    digest: DG.incidentKept,
  };
  R.incidentUnresolved = {
    ...clone(R.incidentClosed), state: 'CLOSED_UNRESOLVED', recovery: { state: 'NOT_RESTORED', at: T.verified },
    condition: { state: 'DEGRADED', at: T.verified }, restorationId: R.restorationNot.assessmentId,
    obligations: [{ run: ID.run, state: 'MISSED', deadline: T.deadline, owner: PILOT.principal }],
    unresolved: { statement: 'The workload is ready but no review renders through the route; the cause is not established', handedTo: 'A person: the accountable owner', at: T.closed },
    digest: 'sha256:2b6e9f1c4a7d0e3b5c8f1a4d7e0b3c6f9a2d5e8b1c4f7a0d3e6b9c2f5a8d1e47',
  };
  R.incidentNoProtocol = {
    contractId: 'incident.v1', incidentId: ID.incidentNoProtocol, cohort: 'SERVICE', begunBy: 'CONDITION',
    title: 'The renderer’s workload refuses its own image: the image digest is not admitted',
    service: 'executive-financial-review', state: 'ESTABLISHED', establishedAt: '2026-12-05T15:41:09.000Z', closedAt: null,
    condition: { state: 'UNAVAILABLE', at: '2026-12-05T15:40:51.000Z' }, recovery: { state: 'UNVERIFIED', at: '2026-12-05T15:41:09.000Z' },
    stateHistory: [{ state: 'ESTABLISHED', at: '2026-12-05T15:41:09.000Z' }],
    conditions: ['7c2e9b4f-1d6a-4f38-a0c5-e8b3d1f6a924'], signals: ['5e1a8d3c-9f4b-4c27-b6e0-a2d7f1c9e358'], obligations: [],
    impactId: '2f9c6e1a-4b8d-4d03-a7e5-c1f3b9d6e284',
    severity: { code: 'S2', criteria: [{ criterion: 'The service cannot accept work', basis: 'Every render would be refused' }, { criterion: 'No protocol applies', basis: 'No admitted protocol names an image that is not admitted' }] },
    owner: { name: VIEWER.name, principal: VIEWER.principal, delegation: 'executive-financial-review · accountable owner' },
    responsibilities: [
      { role: 'COMMAND', holder: null, delegation: null },
      { role: 'OPERATIONS', holder: VIEWER.name, delegation: 'renderer-operations · sfx-development' },
      { role: 'COMMUNICATIONS', holder: null, delegation: null },
    ],
    steps: steps(['DONE', '2026-12-05T15:40:51.000Z'], ['DONE', '2026-12-05T15:41:02.000Z'], ['WAITING', null], ['WAITING', null]),
    protocol: null, responsePlanId: 'e7a3c9f1-2b5d-4e86-9c04-d1f8b6a2e359', restorationId: null, learningId: null,
    establishedBy: { capability: 'establish-incident', run: '8e3c1a5f-2b7d-4c94-a6e0-d5f9b2c8e417' },
    timeline: [
      { at: '2026-12-05T15:40:51.000Z', actor: 'Cloud Monitoring', kind: 'SIGNAL', line: 'Alert: renderer pods failing to start (ErrImagePull)', evidence: [ref('signal', 'Alert', '0.nk4p8s2v6y1c')] },
      { at: '2026-12-05T15:41:09.000Z', actor: 'establish-incident', kind: 'ESTABLISHED', line: 'Incident established; no one holds command', evidence: [ref('record', 'Incident', 'sha256:6c0f3a8e1d5b9c2f7a4e0d3b6c9f2a5e8d1b4c7f0a3e6d9b2c5f8a1e4d7b0c63')] },
      { at: '2026-12-05T15:41:15.000Z', actor: 'resolve-incident-response', kind: 'RESPONSE_RESOLVED', line: 'No protocol applies: a person is required', evidence: [ref('record', 'Response plan', 'sha256:9a2d5f8b1e4c7a0d3f6b9e2c5a8d1f4b7e0c3a6d9f2b5e8c1a4d7f0b3e6c9a12')] },
    ],
    digest: 'sha256:6c0f3a8e1d5b9c2f7a4e0d3b6c9f2a5e8d1b4c7f0a3e6d9b2c5f8a1e4d7b0c63',
  };
  R.responsePlanNoProtocol = {
    contractId: 'incident-response-plan.v1', planId: 'e7a3c9f1-2b5d-4e86-9c04-d1f8b6a2e359', incidentId: ID.incidentNoProtocol, cohort: 'SERVICE',
    protocol: null, resolvedAt: '2026-12-05T15:41:15.000Z', resolvedBy: { capability: 'resolve-incident-response', run: '3f6b9e2c-7a1d-4c58-b0e4-a9d2f5c8e163' },
    flightPlan: null, acts: [], notPermitted: [],
    personRequired: { required: true, why: 'No admitted protocol covers a workload refusing an image that is not admitted', since: '2026-12-05T15:41:15.000Z' },
    handover: { act: 'Hand the incident to an accountable owner', capability: 'coordinate-incident-response', authority: 'APPROVAL', note: 'An act like any other: it names the person and waits for an approval' },
    proposals: [],
  };
  R.incidentInvariant = {
    contractId: 'incident.v1', incidentId: ID.incidentInvariant, cohort: 'SERVICE', begunBy: 'INVARIANT_VIOLATION',
    invariant: { code: 'X3', statement: 'A page is served only when its bytes match the digest the retained outcome named', observed: 'A page’s bytes did not match the digest its outcome named' },
    title: 'A delivered page did not match its retained digest', service: 'executive-financial-review', state: 'ESTABLISHED',
    establishedAt: '2026-12-07T13:05:22.000Z', closedAt: null, condition: { state: 'WITHIN_OBJECTIVE', at: '2026-12-07T13:00:00.000Z' },
    recovery: { state: 'UNVERIFIED', at: '2026-12-07T13:05:22.000Z' }, stateHistory: [{ state: 'ESTABLISHED', at: '2026-12-07T13:05:22.000Z' }],
    conditions: [], signals: [], obligations: [], impactId: null,
    severity: { code: 'S2', criteria: [{ criterion: 'An integrity invariant was violated', basis: 'X3: the bytes and the digest disagree' }] },
    owner: { name: VIEWER.name, principal: VIEWER.principal, delegation: 'executive-financial-review · accountable owner' },
    responsibilities: [{ role: 'COMMAND', holder: VIEWER.name, delegation: 'incident-command · executive-financial-review' }, { role: 'OPERATIONS', holder: VIEWER.name, delegation: 'renderer-operations · sfx-development' }, { role: 'COMMUNICATIONS', holder: VIEWER.name, delegation: 'pilot-communications' }],
    steps: steps(['DONE', '2026-12-07T13:05:20.000Z'], ['WAITING', null], ['WAITING', null], ['WAITING', null]),
    protocol: null, responsePlanId: null, restorationId: null, learningId: null, timeline: [],
    establishedBy: { capability: 'establish-incident', run: '4b9e2d7a-6c1f-4e38-b5a0-c7d3f9e1a264' }, digest: 'sha256:1c4f7a0d3e6b9c2f5a8d1e4b7c0f3a6d9e2b5c8f1a4d7e0b3c6f9a2d5e8b1c47',
  };

  // The three facts the frame draws itself (3.4, draft 2): members that are not codes, so no view can recolor them:
  // whether the service is observed, whether the incident is active, whether its restoration is verified.
  for (const k of ['incident', 'incidentPending', 'incidentVerified', 'incidentClosed', 'incidentUnresolved', 'incidentNoProtocol', 'incidentInvariant']) {
    const r = R[k];
    r.active = !/^CLOSED_/.test(r.state);
    r.condition = { ...r.condition, observed: r.condition.state !== 'UNOBSERVED' };
    r.recovery = { ...r.recovery, verified: r.recovery.state === 'VERIFIED' };
  }
  R.condition.observed = true; R.conditionNow.observed = true; R.conditionUnobserved.observed = false;
  R.restorationPending.verified = false; R.restoration.verified = true; R.restorationNot.verified = false;

  /* ============================================================= learning */
  R.learning = {
    contractId: 'incident-learning.v1', learningId: ID.learning, cohort: 'SERVICE', incidents: [ID.incident], resolvedAt: T.learningRead,
    resolvedBy: { capability: 'resolve-incident-learning', run: '4a7d0c3f-6e9b-4b25-8d1f-c3e6a9d2f580' },
    findings: [
      { findingId: 'F1', statement: 'The renderer becomes unavailable when concurrent renders pass its tested envelope (4 per process): the JVM heap reaches the container’s memory limit and the container is OOMKilled.',
        layer: 'The provider’s operating envelope', seenIn: [{ kind: 'INCIDENT', id: ID.incident }, { kind: 'REHEARSAL', id: ID.rh1 }],
        evidence: [ref('trace', 'Cloud Logging · LogEntry', 'Pod sfx-renderer-7d9c5b-x2kq8 · container sfx-renderer · OOMKilled · insertId 1x9k3a7f2b8c'), ref('trace', 'Cloud Trace', 'trace projects/sidefx-514513/traces/4bf92f3577b34da6a3ce929d0e0e4736 · span 00f067aa0ba902b7'), ref('digest', 'JVM capture', 'sha256:6a1d4f7b0e3c9a2d5f8b1e4c7a0d3f6b9e2c5a8d1f4b7e0c3a6d9f2b5e8c1a47'), ref('digest', 'Tested profile', DG.profile)], digest: DG.finding },
    ],
    hypotheses: [
      { hypothesisId: 'H1', statement: 'Raise the heap share from 60% to 75% of the container limit', author: { kind: 'MODEL', name: 'A model (ask-model)' }, state: 'NOT_HELD',
        rehearsal: ID.rh2, result: 'Still unavailable at 6 concurrent renders: the heap reached its new limit 40 s later', digest: DG.h1 },
      { hypothesisId: 'H2', statement: 'Refuse renders past 4 per process by name (RENDER_CAPACITY_EXCEEDED), so the route waits instead of the process failing', author: { kind: 'PERSON', name: VIEWER.name }, state: 'PROMOTED',
        rehearsal: ID.rh3, result: 'At 6 concurrent renders: 2 refused by name and repeated by the route, 0 unavailable, every page delivered within its deadline',
        change: { planDigest: DG.changePlan, approvedBy: VIEWER.name, statement: 'Approve the renderer profile change at this digest.', run: ID.changeRun, closure: 'PROMISE_CLOSED', closureDigest: DG.changeClosure, at: T.promoted, profile: DG.profileNext }, digest: DG.h2 },
    ],
    candidateCorrections: ['Refuse renders past the tested envelope by name (H2)'],
    nextFlight: { profile: DG.profileNext, statement: 'The next flight starts with renderer profile r3: renders past 4 per process are refused by name' },
    digest: DG.learning,
  };

  /* ===================================================== rehearsal records */
  R.scenarios = [
    { contractId: 'reliability-scenario.v1', scenarioId: ID.protocol, revision: 1, statement: 'The renderer on GKE is delayed or unavailable while a review’s page is rendered', protocol: `${ID.protocol} r1`,
      predicted: [
        { step: 'SIGNAL', line: 'A Cloud Monitoring alert opens (available replicas below 1); the estate reports the render step not established' },
        { step: 'CONDITION', line: 'The service is classified degraded from both signals' },
        { step: 'INCIDENT', line: 'One incident is established, severity 3, with its owner' },
        { step: 'RESPONSE', line: 'The protocol applies; the restart runs under its delegation' },
        { step: 'ADVISORY', line: 'The affected person is told: delayed, retained, working' },
        { step: 'RECOVERY', line: 'The Deployment’s replica is ready; recovery stays unverified' },
        { step: 'RESTORATION', line: 'A new review renders through the route; restoration verified' },
      ], rehearsals: 3 },
    { contractId: 'reliability-scenario.v1', scenarioId: 'alert-channel-silent', revision: 1, statement: 'The alert’s channel to the estate stops delivering while the service runs', protocol: null,
      predicted: [{ step: 'SIGNAL', line: 'No Pub/Sub message arrives for 10 minutes; the subscription’s oldest unacknowledged message age stays 0' }, { step: 'CONDITION', line: 'The service is classified unobserved, with since when' }, { step: 'INCIDENT', line: 'No incident: unobserved is not a failure of the service' }], rehearsals: 0 },
    { contractId: 'reliability-scenario.v1', scenarioId: 'provider-reported-event', revision: 1, statement: 'Google reports a disruption in the service’s region', protocol: null,
      predicted: [{ step: 'SIGNAL', line: 'A Personalized Service Health event arrives, its project relevance Related' }, { step: 'CONDITION', line: 'It may affect the service; the estate’s own evidence decides' }], rehearsals: 0, waits: 'LT1' },
  ];
  const PREDICTED = R.scenarios[0].predicted;
  const rehearsal = (id, at, verdict, hypothesis, recorded, digest, extra = {}) => ({
    contractId: 'reliability-rehearsal.v1', rehearsalId: id, cohort: 'REHEARSAL', scenario: ID.protocol, scenarioRevision: 1, at,
    confinement: { where: 'Its own namespace, sfx-rehearsal (a ResourceQuota and a NetworkPolicy), with its own Deployment sfx-renderer-rehearsal, in sfx-development', window: '30 minutes, no pilot request admitted', requests: 'Six reference reviews by digest, admitted by the rehearsal' },
    disturbance: 'Fault injection: six concurrent renders against one renderer process (its tested envelope is 4)', hypothesis, predicted: PREDICTED, recorded, verdict,
    run: extra.run ?? null, digest, ...extra,
  });
  const recordedAll = PREDICTED.map((p, i) => ({ step: p.step, line: p.line, at: `+${[30, 41, 46, 58, 61, 134, 165][i]} s`, verdict: 'AS_PREDICTED' }));
  R.rehearsals = [
    rehearsal(ID.rh1, T.rh1, 'HELD', null, recordedAll, DG.rehearsal1, { run: 'c8e2a6f0-4d9b-4b13-a7c5-e1f3d8b2a649' }),
    rehearsal(ID.rh2, T.rh2, 'DEVIATED', 'H1', PREDICTED.map((p, i) => ({ step: p.step, line: i < 5 ? p.line : i === 5 ? 'The workload became unavailable again 40 s after it was ready' : 'Not reached: no review rendered through the route', at: i < 6 ? `+${[70, 81, 86, 97, 101, 182][i]} s` : null, verdict: i < 5 ? 'AS_PREDICTED' : i === 5 ? 'DEVIATED' : 'NOT_REACHED' })), DG.rehearsal2, { run: '6d0a4e8c-2f7b-4e91-b3c5-d9a1f7e3c802', hypothesisResult: 'NOT_HELD' }),
    rehearsal(ID.rh3, T.rh3, 'HELD', 'H2', [
      { step: 'SIGNAL', line: 'No signal: two renders were refused by name and repeated by the route', at: null, verdict: 'DEVIATED' },
      { step: 'CONDITION', line: 'The service stayed within its objective', at: '+0 s', verdict: 'DEVIATED' },
      { step: 'INCIDENT', line: 'No incident was established', at: null, verdict: 'NOT_REACHED' },
    ], DG.rehearsal3, { run: '9e3b7f1d-5a2c-4d68-8b04-e6c2a9f5d371', hypothesisResult: 'HELD', note: 'Deviation is the hypothesis holding: the predicted circuit was the failure’s, and the failure did not occur' }),
  ];

  /* ============================================================= measures */
  // Six measures side by side, each with its count and cohort (RI15); never a composite. Rehearsals never count with real ones.
  const MEASURES = {
    window: { from: T.windowFrom, to: '2026-12-10T20:00:00.000Z' },
    service: {
      attainment: { good: 36, eligible: 41, cohort: 'SERVICE', note: 'On time, the last 7 days' },
      recognition: { count: 1, values: [SECONDS.recognition], cohort: 'SERVICE' },
      response: { count: 1, values: [SECONDS.response], cohort: 'SERVICE' },
      restoration: { count: 1, values: [SECONDS.restoration], cohort: 'SERVICE' },
      repeated: { count: 0, cohort: 'SERVICE', note: 'Incidents whose condition was seen in an earlier incident' },
      rehearsals: { count: 0, cohort: 'SERVICE', note: 'Rehearsals are counted only in their own cohort' },
    },
    rehearsal: {
      attainment: { good: 10, eligible: 18, cohort: 'REHEARSAL', note: 'Reference reviews admitted by rehearsals' },
      recognition: { count: 2, values: [34, 31], cohort: 'REHEARSAL' },
      response: { count: 2, values: [12, 11], cohort: 'REHEARSAL' },
      restoration: { count: 1, values: [135], cohort: 'REHEARSAL' },
      repeated: { count: 1, cohort: 'REHEARSAL', note: 'RH2 repeated the condition of RH1' },
      rehearsals: { count: 3, cohort: 'REHEARSAL' },
    },
    weeks: [
      { week: 'Nov 12', service: { incidents: 0, eligible: 0 }, rehearsal: { rehearsals: 0 } },
      { week: 'Nov 19', service: { incidents: 0, eligible: 12 }, rehearsal: { rehearsals: 0 } },
      { week: 'Nov 26', service: { incidents: 0, eligible: 17 }, rehearsal: { rehearsals: 1 } },
      { week: 'Dec 3', service: { incidents: 1, eligible: 24 }, rehearsal: { rehearsals: 2 } },
    ],
  };

  /* ================================================================ views */
  // One published view per record contract (W10): blocks of primitives bound by pointers, labels and tones as maps.
  const tone = (label, t) => ({ label, tone: t });
  const VIEWS = {};
  VIEWS['service-condition.v1'] = {
    contractId: 'service-condition.v1', name: 'Service condition', revision: 1, state: 'published', outcomeStatus: { pointer: '/state', map: 'conditions' },
    blocks: [
      { primitive: 'status', items: [{ label: 'Condition', value: { pointer: '/state', as: 'code', map: 'conditions' } }, { label: 'Since', value: { pointer: '/since', as: 'date-time' } }] },
      { primitive: 'table', label: 'The signals it rests on', rows: { pointer: '/signals' }, columns: [{ label: 'Kind', value: { pointer: '/kind', as: 'code', map: 'kinds' } }, { label: 'Source', value: { pointer: '/source', as: 'id' } }, { label: 'Source’s identity', value: { pointer: '/sourceIdentity', as: 'id' } }], empty: 'No signal: an unobserved service rests on none' },
      { primitive: 'evidence', label: 'Classified by', items: [{ label: 'Capability', value: { pointer: '/classifiedBy/capability', as: 'id' } }, { label: 'Run', value: { pointer: '/classifiedBy/run', as: 'id' } }] },
    ],
    maps: {
      conditions: { WITHIN_OBJECTIVE: tone('Within objective', 'neutral'), AT_RISK: tone('At risk', 'caution'), DEGRADED: tone('Degraded', 'negative'), UNAVAILABLE: tone('Unavailable', 'negative'), UNOBSERVED: tone('Unobserved', 'caution') },
      kinds: { SERVICE: { label: 'Service evidence' }, PHYSICAL: { label: 'Physical evidence' }, PROVIDER: { label: 'Provider-reported' } },
    },
  };
  VIEWS['service-signal.v1'] = {
    contractId: 'service-signal.v1', name: 'Signal', revision: 1, state: 'published', outcomeStatus: { pointer: '/takenAs', map: 'takenAs' },
    blocks: [
      { primitive: 'facts', label: 'The signal', rows: [
        { label: 'Kind', value: { pointer: '/kind', as: 'code', map: 'kinds' } }, { label: 'Source', value: { pointer: '/source', as: 'id' } },
        { label: 'Source’s identity', value: { pointer: '/sourceIdentity', as: 'id' } }, { label: 'First observed', value: { pointer: '/observedAt', as: 'date-time' } },
        { label: 'Notifications', value: { pointer: '/notifications', as: 'number' } }, { label: 'Last notified', value: { pointer: '/lastNotifiedAt', as: 'date-time' } },
        { label: 'Taken as', value: { pointer: '/takenAs', as: 'code', map: 'takenAs' } } ] },
      { primitive: 'nested', label: 'As the source gave it', pointer: '/asGiven', verbatim: true, note: 'Exactly as the source gave it, with its own field names. A Cloud Monitoring notification names its alert “incident”; a SideFX incident is a different thing.' },
      { primitive: 'table', label: 'Delivered by Pub/Sub: one alert, each publish its own message', optional: true, rows: { pointer: '/transport/messages' }, columns: [{ label: 'messageId', value: { pointer: '/messageId', as: 'id' } }, { label: 'publishTime', value: { pointer: '/publishTime', as: 'date-time' } }] },
      { primitive: 'callout', when: { pointer: '/correlation/proves', equals: false }, tone: 'neutral', text: 'Correlated with another signal. Neither proves the other.' },
      { primitive: 'evidence', label: 'Payload', items: [{ label: 'Digest', value: { pointer: '/payloadDigest', as: 'digest' } }] },
    ],
    maps: {
      kinds: { SERVICE: { label: 'Service evidence' }, PHYSICAL: { label: 'Physical evidence' }, PROVIDER: { label: 'Provider-reported' } },
      takenAs: { TREND: tone('Kept as a trend', 'neutral'), CONDITION: tone('Part of a condition', 'caution'), INCIDENT: tone('Part of an incident', 'caution'), MAY_AFFECT: tone('May affect', 'neutral') },
    },
  };
  VIEWS['service-level-evaluation.v1'] = {
    contractId: 'service-level-evaluation.v1', name: 'Service-level evaluation', revision: 1, state: 'published',
    blocks: [
      { primitive: 'table', label: 'Objectives, counts first', rows: { pointer: '/objectives' }, columns: [
        { label: 'Question', value: { pointer: '/question', as: 'text' } }, { label: 'Eligible (total events)', value: { pointer: '/counts/eligible', as: 'number' } },
        { label: 'Good (good events)', value: { pointer: '/counts/good', as: 'number' } }, { label: 'Late', value: { pointer: '/counts/late', as: 'number' } },
        { label: 'Failed', value: { pointer: '/counts/failed', as: 'number' } }, { label: 'Unresolved', value: { pointer: '/counts/unresolved', as: 'number' } },
        { label: 'Pending', value: { pointer: '/counts/pending', as: 'number' } } ] },
      { primitive: 'facts', label: 'In Cloud Monitoring', optional: true, rows: [{ label: 'Service', value: { pointer: '/monitoring/service', as: 'id' } }, { label: 'SLI', value: { pointer: '/monitoring/sli', as: 'text' } }, { label: 'Compliance period', value: { pointer: '/monitoring/compliancePeriod', as: 'text' } }, { label: 'User-defined metric', value: { pointer: '/monitoring/metric/type', as: 'id' } }] },
      { primitive: 'table', label: 'Every bad outcome', rows: { pointer: '/badOutcomes' }, columns: [{ label: 'Run', value: { pointer: '/run', as: 'id' } }, { label: 'Counted as', value: { pointer: '/countedAs', as: 'code', map: 'counted' } }, { label: 'When', value: { pointer: '/at', as: 'date-time' } }], empty: 'No bad outcome in the window' },
    ],
    maps: {
      counted: { LATE: tone('Late', 'caution'), FAILED: tone('Failed', 'negative'), UNRESOLVED: tone('Unresolved', 'caution'), PENDING: tone('Pending', 'neutral') },
      objectivesStates: { PROPOSED: tone('Proposed, not adopted', 'caution'), ADOPTED: tone('Adopted', 'neutral') },
    },
  };
  VIEWS['incident-impact.v1'] = {
    contractId: 'incident-impact.v1', name: 'Impact', revision: 1, state: 'published', outcomeStatus: { pointer: '/severity/code', map: 'severity' },
    blocks: [
      { primitive: 'relations', label: 'From the service down to the workload', nodes: { pointer: '/graph/nodes' }, edges: { pointer: '/graph/edges' }, node: { id: { pointer: '/id' }, label: { pointer: '/label', as: 'text' }, kind: { pointer: '/kind', as: 'code', map: 'nodeKinds' }, state: { pointer: '/state', as: 'code', map: 'nodeStates' } } },
      { primitive: 'table', label: 'Obligations', rows: { pointer: '/obligations' }, columns: [{ label: 'Request', value: { pointer: '/run', as: 'id' } }, { label: 'Deadline', value: { pointer: '/deadline', as: 'date-time' } }, { label: 'State', value: { pointer: '/state', as: 'code', map: 'obligations' } }], empty: 'No obligation is affected' },
      { primitive: 'table', label: 'Consumers', rows: { pointer: '/consumers' }, columns: [{ label: 'Consumer', value: { pointer: '/label', as: 'text' } }, { label: 'Requests', value: { pointer: '/requests', as: 'number' } }], empty: 'No consumer is affected' },
      { primitive: 'table', label: 'Severity: the criteria that set it', rows: { pointer: '/severity/criteria' }, columns: [{ label: 'Criterion', value: { pointer: '/criterion', as: 'text' } }, { label: 'Basis', value: { pointer: '/basis', as: 'text' } }] },
    ],
    maps: {
      severity: { S1: tone('Severity 1', 'negative'), S2: tone('Severity 2', 'negative'), S3: tone('Severity 3', 'caution'), S4: tone('Severity 4', 'neutral') },
      nodeKinds: { SERVICE: { label: 'Service' }, CAPABILITY: { label: 'Capability' }, PROVIDER: { label: 'Provider' }, WORKLOAD: { label: 'Workload' } },
      nodeStates: { AFFECTED: tone('Affected', 'caution'), NOT_AFFECTED: tone('Not affected', 'neutral'), UNAVAILABLE: tone('Unavailable', 'negative') },
      obligations: { THREATENED: tone('Threatened', 'caution'), MISSED: tone('Deadline missed', 'negative'), LATE: tone('Delivered late', 'caution'), MET: tone('Met', 'neutral') },
    },
  };
  VIEWS['incident.v1'] = {
    contractId: 'incident.v1', name: 'Incident', revision: 1, state: 'published', outcomeStatus: { pointer: '/state', map: 'states' },
    blocks: [
      { primitive: 'headline', kicker: 'Incident', title: { pointer: '/title', as: 'text' }, subtitle: { pointer: '/service', as: 'id' }, status: { pointer: '/state', as: 'code', map: 'states' } },
      { primitive: 'status', items: [{ label: 'Service', value: { pointer: '/condition/state', as: 'code', map: 'conditions' } }, { label: 'Incident', value: { pointer: '/state', as: 'code', map: 'states' } }, { label: 'Recovery', value: { pointer: '/recovery/state', as: 'code', map: 'recovery' } }] },
      { primitive: 'timeline', label: 'What happened, in order', entries: { pointer: '/timeline' }, at: { pointer: '/at', as: 'date-time' }, actor: { pointer: '/actor', as: 'text' }, kind: { pointer: '/kind', as: 'code', map: 'entryKinds' }, line: { pointer: '/line', as: 'text' }, evidence: { pointer: '/evidence' } },
    ],
    maps: {
      states: { NO_RESPONSE_REQUIRED: tone('No response required', 'neutral'), ESTABLISHED: tone('Established', 'caution'), RESPONDING: tone('Responding', 'caution'), RESTORATION_PENDING: tone('Restoration pending', 'caution'), CLOSED_RESTORED: tone('Closed: restored', 'neutral'), CLOSED_UNRESOLVED: tone('Closed: unresolved', 'negative') },
      conditions: VIEWS['service-condition.v1'].maps.conditions,
      recovery: { UNVERIFIED: tone('Unverified', 'caution'), VERIFIED: tone('Verified', 'positive'), NOT_RESTORED: tone('Not restored', 'negative') },
      severity: VIEWS['incident-impact.v1'].maps.severity,
      steps: { SIGNAL_CORRELATED: { label: 'Signal correlated' }, IMPACT_ESTABLISHED: { label: 'Impact established' }, RESPONSE_IN_PROGRESS: { label: 'Response in progress' }, RESTORATION_PENDING_VERIFICATION: { label: 'Restoration pending verification' } },
      stepStates: { DONE: tone('Done', 'neutral'), CURRENT: tone('Now', 'caution'), WAITING: tone('Waiting', 'neutral') },
      roles: { COMMAND: { label: 'Incident Commander' }, OPERATIONS: { label: 'Operations Lead' }, COMMUNICATIONS: { label: 'Communications Lead' } },
      begunBy: { CONDITION: { label: 'A condition of the service' }, INVARIANT_VIOLATION: { label: 'An invariant violated' } },
      obligations: VIEWS['incident-impact.v1'].maps.obligations,
      entryKinds: { SIGNAL: { label: 'Signal' }, CONDITION: { label: 'Condition' }, IMPACT: { label: 'Impact' }, ESTABLISHED: { label: 'Established' }, RESPONSE_RESOLVED: { label: 'Response' }, APPROVAL_WAITING: { label: 'Approval' }, ACT: { label: 'Act' }, ACT_EFFECT: { label: 'Effect' }, ROUTE_RECOVERY: { label: 'The request’s own recovery' }, ADVISORY: { label: 'Advisory' }, COMMUNICATION: { label: 'Update' }, DELIVERED: { label: 'Delivery' }, RESTORATION: { label: 'Restoration' }, CLOSED: { label: 'Closed' } },
    },
  };
  VIEWS['incident-protocol.v1'] = {
    contractId: 'incident-protocol.v1', name: 'Protocol', revision: 1, state: 'published', outcomeStatus: { pointer: '/state', map: 'protocolStates' },
    blocks: [
      { primitive: 'headline', kicker: 'Protocol', title: { pointer: '/scenario', as: 'text' }, subtitle: { pointer: '/protocolId', as: 'id' } },
      { primitive: 'table', label: 'Permitted acts', rows: { pointer: '/permittedActs' }, columns: [{ label: 'Act', value: { pointer: '/act', as: 'text' } }, { label: 'Kind', value: { pointer: '/kind', as: 'code', map: 'kinds' } }, { label: 'Authority', value: { pointer: '/authority', as: 'code', map: 'authority' } }, { label: 'What may repeat', value: { pointer: '/mayRepeat', as: 'text' } }], empty: 'No act is permitted: a person is required' },
      { primitive: 'table', label: 'Not permitted', rows: { pointer: '/notPermitted' }, columns: [{ label: 'Act', value: { pointer: '/act', as: 'text' } }, { label: 'Why', value: { pointer: '/why', as: 'text' } }], empty: 'Nothing is named as not permitted' },
      { primitive: 'facts', label: 'Not an act of the response', optional: true, rows: [{ label: 'The route’s own recovery', value: { pointer: '/routeRecovery/statement', as: 'text' } }, { label: 'Declared by', value: { pointer: '/routeRecovery/declaredBy', as: 'id' } }, { label: 'What may repeat', value: { pointer: '/routeRecovery/mayRepeat', as: 'text' } }] },
      { primitive: 'list', label: 'A person is required when', items: { pointer: '/personRequiredWhen' }, item: { pointer: '', as: 'text' } },
      { primitive: 'facts', label: 'Restoration condition', rows: [{ label: 'Condition', value: { pointer: '/restorationCondition/statement', as: 'text' } }, { label: 'Observed by', value: { pointer: '/restorationCondition/observation', as: 'id' } }] },
    ],
    maps: {
      protocolStates: { ADMITTED: tone('Admitted', 'neutral'), PROPOSED: tone('Proposed', 'neutral') },
      kinds: { REPEAT_READ: { label: 'Repeating a read' }, CONTINUE_RETAINED: { label: 'Continuing retained work' }, NEW_EFFECT: { label: 'Starting a new effect' } },
      authority: { DELEGATED: tone('Delegated in advance', 'neutral'), APPROVAL: tone('Needs an approval', 'caution'), NOT_PERMITTED: tone('Not permitted', 'negative') },
    },
  };
  VIEWS['incident-response-plan.v1'] = {
    contractId: 'incident-response-plan.v1', name: 'Response plan', revision: 1, state: 'published',
    blocks: [
      { primitive: 'table', label: 'The acts and their authority', rows: { pointer: '/acts' }, columns: [{ label: 'Act', value: { pointer: '/act', as: 'text' } }, { label: 'Kind', value: { pointer: '/kind', as: 'code', map: 'kinds' } }, { label: 'Authority', value: { pointer: '/authority', as: 'code', map: 'authority' } }, { label: 'State', value: { pointer: '/state', as: 'code', map: 'actStates' } }], empty: 'No act is permitted: a person is required' },
      { primitive: 'evidence', label: 'Resolved by', items: [{ label: 'Capability', value: { pointer: '/resolvedBy/capability', as: 'id' } }, { label: 'Run', value: { pointer: '/resolvedBy/run', as: 'id' } }, { label: 'Flight plan', value: { pointer: '/flightPlan/digest', as: 'digest' } }] },
    ],
    maps: {
      kinds: VIEWS['incident-protocol.v1'].maps.kinds, authority: VIEWS['incident-protocol.v1'].maps.authority,
      actStates: { NOT_STARTED: tone('Not started', 'neutral'), EXECUTING: tone('Executing', 'caution'), EXECUTED: tone('Executed', 'neutral'), WAITING_APPROVAL: tone('Waiting for approval', 'caution'), WITHDRAWN: tone('Withdrawn', 'neutral'), REFUSED: tone('Refused', 'negative') },
      proposalStates: { PROPOSED: tone('Proposed', 'neutral') },
    },
  };
  VIEWS['incident-response-act.v1'] = {
    contractId: 'incident-response-act.v1', name: 'Response act', revision: 1, state: 'published', outcomeStatus: { pointer: '/effect/state', map: 'effects' },
    blocks: [
      { primitive: 'headline', kicker: 'Act', title: { pointer: '/act', as: 'text' }, subtitle: { pointer: '/capability', as: 'id' }, status: { pointer: '/effect/state', as: 'code', map: 'effects' } },
      { primitive: 'facts', rows: [{ label: 'Kind', value: { pointer: '/kind', as: 'code', map: 'kinds' } }, { label: 'Authority', value: { pointer: '/authority/kind', as: 'code', map: 'authority' } }, { label: 'Actor', value: { pointer: '/actor/name', as: 'text' } }, { label: 'Effect', value: { pointer: '/effect/statement', as: 'text' } }, { label: 'What may repeat', value: { pointer: '/mayRepeat', as: 'text' } }] },
      { primitive: 'facts', label: 'Its flight', rows: [{ label: 'Plan', value: { pointer: '/flight/planDigest', as: 'digest' } }, { label: 'Recording', value: { pointer: '/flight/recording', as: 'id' } }, { label: 'Verdict', value: { pointer: '/flight/verdict', as: 'code', map: 'verdicts' } }, { label: 'Closure', value: { pointer: '/flight/closure', as: 'code', map: 'verdicts' } }] },
      { primitive: 'facts', label: 'Refused', optional: true, rows: [{ label: 'Code', value: { pointer: '/refusal/code', as: 'code' } }, { label: 'As answered', value: { pointer: '/refusal/message', as: 'text' } }] },
    ],
    maps: {
      effects: { NOT_STARTED: tone('Not started', 'neutral'), UNCERTAIN: tone('Uncertain', 'caution'), ESTABLISHED: tone('Established', 'neutral'), NOT_ESTABLISHED: tone('Not established', 'negative'), REFUSED: tone('Refused', 'negative') },
      kinds: VIEWS['incident-protocol.v1'].maps.kinds, authority: { DELEGATED: tone('Delegated in advance', 'neutral'), APPROVAL: tone('Needs an approval', 'caution') },
      verdicts: { CLEARED: tone('Cleared', 'neutral'), COMPLETE: tone('Complete', 'neutral'), DEVIATED: tone('Deviated', 'caution'), NOT_CLEARED: tone('Not cleared', 'negative'), PROMISE_CLOSED: tone('Promise closed', 'neutral') },
    },
  };
  VIEWS['incident-communication.v1'] = {
    contractId: 'incident-communication.v1', name: 'Communication', revision: 1, state: 'published', outcomeStatus: { pointer: '/state', map: 'commStates' },
    blocks: [
      { primitive: 'table', label: 'Statements, each with its evidence', rows: { pointer: '/statements' }, columns: [{ label: 'Statement', value: { pointer: '/text', as: 'text' } }, { label: 'Rests on', value: { pointer: '/evidence/0/label', as: 'text' } }] },
      { primitive: 'table', label: 'Who it reached', rows: { pointer: '/reached' }, columns: [{ label: 'Who', value: { pointer: '/who', as: 'text' } }, { label: 'When', value: { pointer: '/at', as: 'date-time' } }, { label: 'How', value: { pointer: '/channel', as: 'text' } }], empty: 'It has reached no one yet' },
    ],
    maps: {
      commStates: { SENT: tone('Sent', 'neutral'), DRAFT: tone('Drafted: waiting for approval', 'caution') },
      audiences: { RESPONDERS: { label: 'Responders' }, AFFECTED: { label: 'The person whose request is affected' } },
      evidenceKinds: { run: { label: 'Their own run' }, digest: { label: 'A kept digest' }, state: { label: 'The service’s state' } },
    },
  };
  VIEWS['service-restoration-assessment.v1'] = {
    contractId: 'service-restoration-assessment.v1', name: 'Restoration', revision: 1, state: 'published', outcomeStatus: { pointer: '/state', map: 'recovery' },
    blocks: [
      { primitive: 'status', items: [{ label: 'Recovery', value: { pointer: '/state', as: 'code', map: 'recovery' } }, { label: 'Verdict at', value: { pointer: '/verdictAt', as: 'date-time' } }] },
      { primitive: 'facts', label: 'The physical result', rows: [{ label: 'Statement', value: { pointer: '/physical/statement', as: 'text' } }, { label: 'At', value: { pointer: '/physical/at', as: 'date-time' } }] },
      { primitive: 'facts', label: 'The new observation', rows: [{ label: 'What', value: { pointer: '/observation/what', as: 'text' } }, { label: 'Run', value: { pointer: '/observation/run', as: 'id' } }, { label: 'Rendered in', value: { pointer: '/observation/renderedSeconds', as: 'decimal', places: 1 } }, { label: 'Checks', value: { pointer: '/observation/checks', as: 'code', map: 'checks' } }] },
      { primitive: 'facts', label: 'The condition it was held to', rows: [{ label: 'Condition', value: { pointer: '/condition/statement', as: 'text' } }] },
    ],
    maps: {
      recovery: VIEWS['incident.v1'].maps.recovery,
      checks: { PASS: tone('7 of 7 pass', 'neutral'), NOT_RENDERED: tone('Not rendered', 'negative') },
    },
  };
  VIEWS['incident-learning.v1'] = {
    contractId: 'incident-learning.v1', name: 'Learning', revision: 1, state: 'published',
    blocks: [
      { primitive: 'table', label: 'Findings: the contributing factors', rows: { pointer: '/findings' }, columns: [{ label: 'Finding', value: { pointer: '/statement', as: 'text' } }, { label: 'Layer', value: { pointer: '/layer', as: 'text' } }], empty: 'No finding yet' },
      { primitive: 'table', label: 'Hypotheses: corrective actions, each rehearsed', rows: { pointer: '/hypotheses' }, columns: [{ label: 'Hypothesis', value: { pointer: '/statement', as: 'text' } }, { label: 'State', value: { pointer: '/state', as: 'code', map: 'hypotheses' } }, { label: 'In rehearsal', value: { pointer: '/result', as: 'text' } }, { label: 'Its change', value: { pointer: '/change/closure', as: 'code', map: 'verdicts' } }], empty: 'No hypothesis yet' },
    ],
    maps: {
      hypotheses: { PROPOSED: tone('Proposed', 'neutral'), REHEARSING: tone('In rehearsal', 'caution'), HELD: tone('Held', 'neutral'), NOT_HELD: tone('Did not hold', 'caution'), PROMOTED: tone('Promoted: promise closed', 'neutral') },
      verdicts: { CLEARED: tone('Cleared', 'neutral'), COMPLETE: tone('Complete', 'neutral'), DEVIATED: tone('Deviated', 'caution'), NOT_CLEARED: tone('Not cleared', 'negative'), PROMISE_CLOSED: tone('Promise closed', 'neutral') },
    },
  };
  VIEWS['reliability-rehearsal.v1'] = {
    contractId: 'reliability-rehearsal.v1', name: 'Rehearsal', revision: 1, state: 'published', outcomeStatus: { pointer: '/verdict', map: 'verdicts' },
    blocks: [
      { primitive: 'facts', label: 'A recovery exercise, confined', rows: [{ label: 'Where', value: { pointer: '/confinement/where', as: 'text' } }, { label: 'Window', value: { pointer: '/confinement/window', as: 'text' } }, { label: 'Requests', value: { pointer: '/confinement/requests', as: 'text' } }, { label: 'Disturbance', value: { pointer: '/disturbance', as: 'text' } }] },
      { primitive: 'comparison', label: 'The predicted circuit beside the recording', left: { label: 'Predicted', rows: { pointer: '/predicted' } }, right: { label: 'Recorded', rows: { pointer: '/recorded' } }, key: { pointer: '/step' }, line: { pointer: '/line', as: 'text' }, verdict: { pointer: '/verdict', as: 'code', map: 'stepVerdicts' } },
    ],
    maps: {
      verdicts: { HELD: tone('Held as predicted', 'neutral'), DEVIATED: tone('Deviated', 'caution'), NOT_RUN: tone('Not run', 'neutral') },
      stepVerdicts: { AS_PREDICTED: tone('As predicted', 'neutral'), DEVIATED: tone('Deviated', 'caution'), NOT_REACHED: tone('Not reached', 'caution') },
    },
  };
  // The owner's OV3 output and the plan's output (real contracts, answered by the estate): views as the owner would
  // author them on the Views tab. Their labels are this design's words; the codes are the estate's, as answered.
  VIEWS['objective-pursuit.v1'] = {
    contractId: 'objective-pursuit.v1', name: 'Objective pursuit', revision: 1, state: 'published', outcomeStatus: { pointer: '/objectiveFulfillment', map: 'fulfillment' },
    blocks: [
      { primitive: 'status', items: [{ label: 'Objective', value: { pointer: '/objectiveFulfillment', as: 'code', map: 'fulfillment' } }, { label: 'Disposition', value: { pointer: '/disposition', as: 'code', map: 'dispositions' } }, { label: 'Pursuit', value: { pointer: '/pursuitDisposition', as: 'code', map: 'pursuit' } }, { label: 'Summary', value: { pointer: '/summaryStatus', as: 'code', map: 'summary' } }] },
      { primitive: 'facts', label: 'Counted', rows: [{ label: 'Turns', value: { pointer: '/turnCount', as: 'number' } }, { label: 'Calls failed', value: { pointer: '/callsFailed', as: 'number' } }, { label: 'Calls deviated', value: { pointer: '/callsDeviated', as: 'number' } }] },
      { primitive: 'timeline', label: 'Turns, repeats counted', entries: { pointer: '/turns' }, kind: { pointer: '/action', as: 'code', map: 'actions' }, line: { pointer: '/detail', as: 'code', map: 'details' }, group: true },
      { primitive: 'nested', label: 'Continuation', pointer: '/continuation' },
    ],
    maps: {
      fulfillment: { FULFILLED: tone('Fulfilled', 'positive'), NOT_FULFILLED: tone('Not fulfilled', 'negative'), PARTIALLY_FULFILLED: tone('Partly fulfilled', 'caution') },
      dispositions: { NO_DISPATCH_EVIDENCE: tone('No capability was called', 'caution'), RETURNED: tone('Returned', 'neutral') },
      pursuit: { CONTINUATION_REQUIRED: tone('Continuation required', 'caution'), ANSWERED: tone('Answered', 'neutral') },
      summary: { UNAVAILABLE: tone('Not available', 'caution'), AVAILABLE: tone('Available', 'neutral') },
      actions: { CONTROL: { label: 'Control' }, CALL: { label: 'Call' } },
      details: {
        INTERPRET_OBJECTIVE: { label: 'Interpreted the objective' }, ADMIT_OBJECTIVE: { label: 'Admitted the objective' },
        NEXT_CATALOGUE_PAGE: { label: 'Read the next catalogue page' }, ARGUMENT_EVIDENCE_REQUIRED: tone('Argument evidence required', 'caution'),
        SEGMENT_BUDGET_RETAINED_CONTINUATION: tone('Turn budget reached: continuation kept', 'caution'),
      },
    },
  };
  VIEWS['infrastructure-plan.v1'] = {
    contractId: 'infrastructure-plan.v1', name: 'Infrastructure plan', revision: 1, state: 'published', outcomeStatus: { pointer: '/status', map: 'statuses' },
    blocks: [
      { primitive: 'facts', rows: [{ label: 'Status', value: { pointer: '/status', as: 'code', map: 'statuses' } }, { label: 'Workspace', value: { pointer: '/workspace', as: 'id' } }, { label: 'Plan digest', value: { pointer: '/planDigest', as: 'id' } }] },
      { primitive: 'nested', label: 'Diagnostics: init', pointer: '/diagnostics/init' },
      { primitive: 'nested', label: 'Diagnostics: plan', pointer: '/diagnostics/plan' },
    ],
    maps: { statuses: { PLANNED: tone('Planned', 'neutral'), PLAN_FAILED: tone('Plan failed', 'negative'), NO_CHANGES: tone('No changes', 'neutral') } },
  };

  /* ================================================================ runs */
  // The two real runs' accounts are generated from their retained evidence (scratchpad reduce-runs.mjs) and inserted
  // below as data; the reduction keeps counts, times, codes and digests only.
  const REAL = {
    OV3: { ...{"runId":"82edb03d-1f36-41c2-aa2b-80e132a90051","capability":{"subject":"request-capability-from-objective-v3","namespace":"sidefx:capabilities","operation":"observe"},"admittedAt":"2026-11-12T20:10:10.2104358Z","startedAt":"2026-11-12T20:10:10.293Z","endedAt":"2026-11-12T20:11:28.342Z","state":"completed","exitCode":0,"partial":false,"retained":{"captureStatus":"complete","traceComplete":true,"latestCursor":5567,"materialDigest":"sha256:e4cfe5b97ef513cba1188801a19f75819b411a1faae105f7456ffa2a533bbc08","trust":"NOT_EVALUATED","graph":null,"graphs":null},"events":{"count":5567,"gaps":0,"firstCursor":1,"lastCursor":5567,"captureRecords":5564,"dropped":0,"kinds":{"run.admitted":1,"run.started":1,"delivery-phase":1354,"execution-ingress-capture.v1":1,"execution-graph-captured.v1":169,"observation":3703,"nested-capability-invocation.v1":168,"execution-outcome-returned.v1":169,"run.exited":1}},"payloads":{"kept":161,"testimonies":3703,"without":3542,"from":"2026-11-12T20:10:12.014Z","to":"2026-11-12T20:10:23.458Z"},"outputDigest":"sha256:f16e12384ac7abc6beddd47fd19ed2b3823eb0bce1340be128a52f0d97216cdf","outcome":{"contractId":"objective-pursuit.v1","conversationId":"4c4d2509-2ae4-406f-98ce-4d08afeb7015","objective":"Demonstration 1, unit 3: The provider service: a Java renderer, its acceptance tests against the reference reviews, its image by digest and its release. Its own endpoint is the connectivity check.\n\nFrom the GCP integration implementation plan (sfx-website docs/gcp-integration/implementation-plan.md, fifth revision, 2026-11-11). The realization of each unit is in docs/gcp-integration/realization.md.","status":"RETURNED","pursuitDisposition":"CONTINUATION_REQUIRED","disposition":"NO_DISPATCH_EVIDENCE","objectiveFulfillment":"NOT_FULFILLED","callsFailed":0,"callsDeviated":0,"calls":[],"summaryStatus":"UNAVAILABLE","summaryDisposition":"CONTINUATION_REQUIRED","summary":"The original request and completed work are retained. Resume using the returned continuation; unresolved work is not fulfilled.","reply":"The original request and completed work are retained. Resume using the returned continuation; unresolved work is not fulfilled.","turnCount":32,"continuation":{"contractId":"objective-loop-continuation.v1","reason":"SEGMENT_BUDGET_RETAINED_CONTINUATION","nextObligation":"Resume the first unfinished obligation using this conversationId; retain the original objective and prior effects.","resumeInput":{"conversationId":"4c4d2509-2ae4-406f-98ce-4d08afeb7015"}},"remembered":[],"retention":{"memoryKind":"agent-memory:565de6d4-ebcd-408b-9359-04d21dc62183","memoryFactsAdded":0,"recordKind":"objective-pursuit:4c4d2509-2ae4-406f-98ce-4d08afeb7015","recordDisposition":"COMMITTED","turnKind":"objective-pursuit:4c4d2509-2ae4-406f-98ce-4d08afeb7015#<turn>"}},"kept":{"1":{"model":"jev-1.14.0","status":"ANSWERED","answers":{"next":{"choice":"GENERAL_WORKFLOW","confidence":0.88,"top":[["GENERAL_WORKFLOW",0.88],["C111610V4962732",0.04],["C111399V4902238",0.02]]},"coverage":{"choice":"COMPOSITE","confidence":0.74,"top":[["COMPOSITE",0.87],["ATOMIC",0.13]]}},"usage":{"input_tokens":4760,"output_tokens":1409}},"2":{"model":"jev-1.14.0","status":"ANSWERED","answers":{"next":{"choice":"ADMIT_OBJECTIVE","confidence":0.97,"top":[["ADMIT_OBJECTIVE",0.98],["REVISE_OBJECTIVE",0.02],["RETAIN_CONTINUATION",0]]}},"usage":{"input_tokens":1953,"output_tokens":60}},"3":{"model":"jev-1.14.0","status":"ANSWERED","answers":{"next":{"choice":"NEXT_CATALOGUE_PAGE","confidence":0.2,"top":[["NEXT_CATALOGUE_PAGE",0.21],["C111490V4942439",0.19],["C111608V4962728",0.1]]},"evidence":{"choice":"NONE","confidence":0.29,"top":[["NONE",0.47],["T2",0.24],["STRUCTURED_OBJECTIVE",0.21]]},"obligation":{"choice":"unit3-provider-service","confidence":0.25,"top":[["unit3-provider-service",0.5],["plan-and-realization-docs",0.49],["unit3-connectivity-check",0.01]]}},"usage":{"input_tokens":6222,"output_tokens":1499}}},"nestedTotals":{"ask-system-one":32,"ask-model":6,"read-dsl-authoring-fingerprint":59,"apply-declared-change":33}},
      turns: [
        {"turn":1,"action":"CONTROL","detail":"INTERPRET_OBJECTIVE","at":"2026-11-12T20:10:12.9953533Z","sinceAdmission":2.79,"seconds":8.9,"model":"ask-model","modelSeconds":5.1,"nested":["ask-system-one","ask-model","read-dsl-authoring-fingerprint","apply-declared-change","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":true},
        {"turn":2,"action":"CONTROL","detail":"ADMIT_OBJECTIVE","at":"2026-11-12T20:10:21.2286602Z","sinceAdmission":11.02,"seconds":1.09,"model":null,"modelSeconds":0.03,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":true},
        {"turn":3,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:10:22.6357020Z","sinceAdmission":12.43,"seconds":1.95,"model":null,"modelSeconds":0.05,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":true},
        {"turn":4,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:10:24.7938942Z","sinceAdmission":14.58,"seconds":2.15,"model":null,"modelSeconds":0.03,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":5,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:10:26.6950904Z","sinceAdmission":16.49,"seconds":1.36,"model":null,"modelSeconds":0.02,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":6,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:10:28.1617122Z","sinceAdmission":17.95,"seconds":1.75,"model":null,"modelSeconds":0.07,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":7,"action":"CONTROL","detail":"ARGUMENT_EVIDENCE_REQUIRED","at":"2026-11-12T20:10:29.5026616Z","sinceAdmission":19.29,"seconds":3.5,"model":"ask-model","modelSeconds":1.8,"nested":["ask-system-one","ask-model","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":8,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:10:33.0447265Z","sinceAdmission":22.83,"seconds":1.47,"model":null,"modelSeconds":0.02,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":9,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:10:34.5631109Z","sinceAdmission":24.35,"seconds":1.21,"model":null,"modelSeconds":0.04,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":10,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:10:35.9380882Z","sinceAdmission":25.73,"seconds":1.5,"model":null,"modelSeconds":0.03,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":11,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:10:37.6118424Z","sinceAdmission":27.4,"seconds":1.92,"model":null,"modelSeconds":0.06,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":12,"action":"CONTROL","detail":"ARGUMENT_EVIDENCE_REQUIRED","at":"2026-11-12T20:10:39.0867727Z","sinceAdmission":28.88,"seconds":3.18,"model":"ask-model","modelSeconds":1.69,"nested":["ask-system-one","ask-model","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":13,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:10:42.2868408Z","sinceAdmission":32.08,"seconds":1.19,"model":null,"modelSeconds":0.03,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":14,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:10:43.6711302Z","sinceAdmission":33.46,"seconds":1.44,"model":null,"modelSeconds":0.02,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":15,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:10:45.0590191Z","sinceAdmission":34.85,"seconds":1.42,"model":null,"modelSeconds":0.05,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":16,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:10:46.5570877Z","sinceAdmission":36.35,"seconds":1.56,"model":null,"modelSeconds":0.04,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":17,"action":"CONTROL","detail":"ARGUMENT_EVIDENCE_REQUIRED","at":"2026-11-12T20:10:48.4468070Z","sinceAdmission":38.24,"seconds":3.14,"model":"ask-model","modelSeconds":1.54,"nested":["ask-system-one","ask-model","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":18,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:10:51.0241942Z","sinceAdmission":40.81,"seconds":1.28,"model":null,"modelSeconds":0.04,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":19,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:10:52.3513642Z","sinceAdmission":42.14,"seconds":6.41,"model":null,"modelSeconds":0.05,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":20,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:10:58.9631211Z","sinceAdmission":48.75,"seconds":1.97,"model":null,"modelSeconds":0.1,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":21,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:11:00.8877137Z","sinceAdmission":50.68,"seconds":2.64,"model":null,"modelSeconds":0.09,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":22,"action":"CONTROL","detail":"ARGUMENT_EVIDENCE_REQUIRED","at":"2026-11-12T20:11:03.3912158Z","sinceAdmission":53.18,"seconds":4.53,"model":"ask-model","modelSeconds":2.17,"nested":["ask-system-one","ask-model","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":23,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:11:08.2141166Z","sinceAdmission":58,"seconds":1.75,"model":null,"modelSeconds":0.05,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":24,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:11:10.3920703Z","sinceAdmission":60.18,"seconds":2,"model":null,"modelSeconds":0.02,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":25,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:11:11.7869105Z","sinceAdmission":61.58,"seconds":1.48,"model":null,"modelSeconds":0.09,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":26,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:11:13.3569974Z","sinceAdmission":63.15,"seconds":1.51,"model":null,"modelSeconds":0.03,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":27,"action":"CONTROL","detail":"ARGUMENT_EVIDENCE_REQUIRED","at":"2026-11-12T20:11:14.7387392Z","sinceAdmission":64.53,"seconds":3.21,"model":"ask-model","modelSeconds":1.66,"nested":["ask-system-one","ask-model","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":28,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:11:18.1995227Z","sinceAdmission":67.99,"seconds":1.67,"model":null,"modelSeconds":0.02,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":29,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:11:19.5124531Z","sinceAdmission":69.3,"seconds":1.26,"model":null,"modelSeconds":0.03,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":30,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:11:20.7877090Z","sinceAdmission":70.58,"seconds":1.38,"model":null,"modelSeconds":0.03,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":31,"action":"CONTROL","detail":"NEXT_CATALOGUE_PAGE","at":"2026-11-12T20:11:22.7804597Z","sinceAdmission":72.57,"seconds":2.11,"model":null,"modelSeconds":0.03,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
        {"turn":32,"action":"CONTROL","detail":"SEGMENT_BUDGET_RETAINED_CONTINUATION","at":"2026-11-12T20:11:24.3438854Z","sinceAdmission":74.13,"seconds":1.67,"model":null,"modelSeconds":0.04,"nested":["ask-system-one","read-dsl-authoring-fingerprint","read-dsl-authoring-fingerprint","apply-declared-change"],"dispatched":null,"payloadKept":false},
      ] },
    PLAN: {"runId":"5f9df689-cb27-3654-1e40-336d7ea741c1","capability":{"subject":"plan-gcp-infrastructure","namespace":"sidefx:capabilities","operation":"observe"},"admittedAt":"2026-11-12T17:42:07.3510739Z","startedAt":"2026-11-12T17:42:07.444Z","endedAt":"2026-11-12T17:42:13.260Z","state":"completed","exitCode":0,"partial":false,"retained":{"captureStatus":"complete","traceComplete":true,"latestCursor":23,"materialDigest":"sha256:e36dd42ac270d110a1ff00ede703445457c239d7803b10c5294e85ac586eb911","trust":"NOT_EVALUATED","graph":null,"graphs":null},"events":{"count":23,"gaps":0,"firstCursor":1,"lastCursor":23,"captureRecords":20,"dropped":0,"kinds":{"run.admitted":1,"run.started":1,"delivery-phase":10,"execution-ingress-capture.v1":1,"execution-graph-captured.v1":1,"observation":7,"execution-outcome-returned.v1":1,"run.exited":1}},"payloads":{"kept":4,"testimonies":7,"without":3,"from":"2026-11-12T17:42:09.800Z","to":"2026-11-12T17:42:12.577Z"},"outputDigest":"sha256:9d19a6a818500a75c5c6791c6e52ffb5c282cf450da572a597f886eb5dfab0e6","outcome":{"contractId":"infrastructure-plan.v1","status":"PLAN_FAILED","workspace":"sidefx-514513-development","planDigest":"47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=","plan":null,"diagnostics":{"init":{"exitCode":1,"stderr":"Error: Failed to resolve provider packages\n\nCould not resolve provider hashicorp/google: locked provider\nregistry.opentofu.org/hashicorp/google 6.50.0 does not match configured\nversion constraint ~> 7.0; must use tofu init -upgrade to allow selection of\nnew versions"},"plan":{"exitCode":1,"stderr":"Error: Inconsistent dependency lock file\n\nThe following dependency selections recorded in the lock file are\ninconsistent with the current configuration:\n  - provider registry.opentofu.org/hashicorp/google: locked version selection 6.50.0 doesn't match the updated version constraints \"~> 7.0\"\n\nTo update the locked dependency selections to match a changed configuration,\nrun:\n  tofu init -upgrade"},"showExitCode":{"exitCode":null,"stderr":""},"showStderr":{"exitCode":null,"stderr":""}}},"cells":[{"cell":"plan-gcp-infrastructure.acquire","altitude":"mechanic","seconds":2.202,"variant":"SUCCESS","payloadKept":true},{"cell":"plan-gcp-infrastructure.vault","altitude":"mechanic","seconds":0.004,"variant":"SUCCESS","payloadKept":true},{"cell":"plan-gcp-infrastructure.plan","altitude":"mechanic","seconds":2.772,"variant":"PLAN_FAILED","payloadKept":true},{"cell":"plan-gcp-infrastructure","altitude":"scenario","seconds":4.98,"variant":"PLAN_FAILED","payloadKept":true}]},
  };
  // The outcome as answered carries its turns as {turn, action, detail}; the account's turns add what the evidence
  // says about each (times, the model consulted, nested capabilities, whether payloads were kept).
  if (REAL) REAL.OV3.outcome.turns = REAL.OV3.turns.map(({ turn, action, detail }) => ({ turn, action, detail }));
  const RUNS = {
    ov3: REAL && { ...REAL.OV3, real: true, source: 'workbench', viewer: 'owner',
      conversation: { id: ID.convD13, title: 'Demonstration 1, unit 3: The provider service', project: 'GCP integration', unit: 'D1.3', startedFrom: 'The program board, unit D1.3' },
      readBy: VIEWER.name, readAt: '2026-11-12T22:41:07.000Z' },
    plan: REAL && { ...REAL.PLAN, real: true, source: 'cli', viewer: 'owner', conversation: null,
      context: 'Revision 1c of the GCP environment, planned through the estate in workspace sidefx-514513-development', readBy: VIEWER.name, readAt: '2026-11-12T22:44:52.000Z' },
    incomplete: {
      real: false, runId: 'e94b1c07-3f6a-4d28-b5e9-1a7c0d4f8b62', viewer: 'owner', source: 'workbench',
      conversation: { id: 'c9w4e2r7t5y1u', title: 'Prepare the weekly estate health readout', project: null },
      capability: { subject: 'request-capability-from-objective-v3', namespace: 'sidefx:capabilities', operation: 'observe' },
      objective: 'Prepare the weekly estate health readout from this week’s retained runs.',
      admittedAt: '2026-12-02T14:02:31.118Z', startedAt: '2026-12-02T14:02:31.402Z', endedAt: null,
      state: 'running', exitCode: null, partial: null, runStoreSince: '2026-12-02T14:02:31.402Z',
      retained: { captureStatus: 'capturing', traceComplete: false, latestCursor: 0, materialDigest: null, trust: 'NOT_EVALUATED', graph: null },
      events: { count: 0, chunks: 0, note: 'A running run answers no chunks: they are written when it ends' },
      stream: { endedAt: '2026-12-02T14:07:58.004Z', endState: 'admitted', cursor: 214, note: 'The stream answered end at once with the run store’s state, admitted: the host no longer holds this run' },
      lastSeen: { cursor: 214, at: '2026-12-02T14:07:57.611Z', kind: 'observation', step: 'request-capability-from-objective-v3.model' },
      output: { available: false }, readAt: '2026-12-02T14:49:12.000Z', checkedAt: '2026-12-02T14:49:12.000Z', readBy: VIEWER.name,
    },
    act: {
      real: false, runId: ID.act1Run, viewer: 'owner', source: 'incident', incidentId: ID.incident, act: ID.act1,
      capability: { subject: 'fly-flight-plan', namespace: 'sidefx:capabilities', operation: 'observe' },
      admittedAt: T.act1Start, startedAt: T.act1Start, endedAt: T.act1Established, state: 'completed', exitCode: 0, partial: false,
      retained: { captureStatus: 'complete', traceComplete: true, latestCursor: 96, materialDigest: 'sha256:0f5b8e2d7a1c4f9e3b6d0a5c8f2e7b1d4a9c6e3f0b8d5a2c7e1f4b9d6a3c0e85', trust: 'NOT_EVALUATED', graph: null },
      events: { count: 96, gaps: 0, dropped: 0 },
      flight: {
        promise: 'Restart the renderer’s workload under renderer-recovery r2 and report whether its effect is established',
        planDigest: DG.planRestart, clearance: { kind: 'DELEGATED', profile: 'renderer-recovery r2', digest: DG.profile },
        recording: ID.recording1, recordingDigest: DG.recording1, verdict: 'COMPLETE', closure: 'PROMISE_CLOSED', closureDigest: DG.closure1,
        obligations: [
          { obligation: 'The restart is admitted under the delegation', evidence: 'Cloud Audit Logs (Admin Activity): methodName io.k8s.apps.v1.deployments.patch, authenticationInfo.principalEmail renderer-operations@sidefx-514513.iam.gserviceaccount.com', state: 'MET' },
          { obligation: 'The workload reports ready', evidence: 'Deployment sfx-renderer: 1 of 1 replicas ready at 2:19:12 PM ET', state: 'MET' },
          { obligation: 'Nothing else changes', evidence: 'No other resourceName in the Admin Activity audit log during the flight', state: 'MET' },
        ],
        steps: [
          { step: 'Open the flight recording', at: T.act1Start, verdict: 'COMPLETE' },
          { step: 'Submit the rollout restart', at: T.act1Uncertain, verdict: 'COMPLETE' },
          { step: 'Wait for the workload’s readiness (bounded: 5 min)', at: T.act1Established, verdict: 'COMPLETE' },
          { step: 'Close the recording', at: T.act1Established, verdict: 'COMPLETE' },
        ],
      },
      readBy: VIEWER.name, readAt: '2026-12-03T19:20:02.000Z',
    },
  };
  // The Runs page: the viewer's own runs, newest first. `screen` names the prototype screen that inspects it.
  RUNS.list = [
    { runId: ID.evaluationRun, real: false, at: T.evaluated, what: 'Evaluate now: executive financial review', capability: 'evaluate-review-service-levels', from: 'Service levels', run: 'completed', outcome: 'EVALUATED', evidence: 'complete', screen: 'service-levels' },
    { runId: ID.act1Run, real: false, at: T.act1Start, what: 'Restart the renderer’s workload', capability: 'fly-flight-plan', from: 'Incident 5b2d8e40 · act', run: 'completed', outcome: 'PROMISE_CLOSED', evidence: 'complete', screen: 'act-run' },
    { runId: 'e58a13d7-2c94-4b6a-8f30-d17e9b5c2a08', real: false, at: '2026-12-02T21:41:00.000Z', what: 'Prepare an executive review of ORVN’s financial performance', capability: 'request-capability-from-objective-v3', from: 'Executive financial review', run: 'running', outcome: null, evidence: 'capturing', note: 'Counted unresolved by the evaluation: its answer was lost and it is reconciling', screen: null },
    { runId: 'e94b1c07-3f6a-4d28-b5e9-1a7c0d4f8b62', real: false, at: '2026-12-02T14:02:31.118Z', what: 'Prepare the weekly estate health readout', capability: 'request-capability-from-objective-v3', from: 'Conversation', run: 'running', outcome: null, evidence: 'capturing', screen: 'run-incomplete' },
    { runId: 'f6d2a9c4-1e8b-4b57-93a0-c5e7d1f4b286', real: false, at: '2026-12-01T16:20:44.000Z', what: 'Generate a financial performance report for HLDM', capability: 'request-capability-from-objective-v3', from: 'Conversation', run: 'failed', exitCode: 1, outcome: null, failure: 'CELL_EXECUTION_FAILED · EVIDENCE_SESSION_REQUIRED', evidence: 'complete', screen: null },
    { runId: '82edb03d-1f36-41c2-aa2b-80e132a90051', real: true, at: '2026-11-12T20:10:10.2104358Z', what: 'Demonstration 1, unit 3: The provider service', capability: 'request-capability-from-objective-v3', from: 'GCP integration · D1.3', run: 'completed', outcome: 'NOT_FULFILLED', pursuit: 'CONTINUATION_REQUIRED', evidence: 'complete', screen: 'run' },
    { runId: '5f9df689-cb27-3654-1e40-336d7ea741c1', real: true, at: '2026-11-12T17:42:07.3510739Z', what: 'Plan revision 1c of the GCP environment', capability: 'plan-gcp-infrastructure', from: 'SideFX CLI', run: 'completed', outcome: 'PLAN_FAILED', evidence: 'complete', screen: 'run-failed' },
  ];

  /* ============================================================== program */
  const PROGRAM = {
    project: { id: 'reliability', name: 'Reliability and incident operations', color: 'orchid', role: 'operations' },
    plan: { title: 'Cloud reliability and incident operations: build plan', href: 'docs/incident-operations-plan.md', commit: '41c5661', status: 'Proposal, draft 2' },
    doneWhen: 'A simulated failure of the renderer on GKE is detected, correlated with a real executive-financial-review obligation, responded to under admitted authority, recovered or accurately classified as unresolved, and converted into retained learning.',
    steps: [
      { id: 'step-1', title: 'Connect service-level evidence and cloud signals', units: [
        { id: 'SL1', title: 'The program’s unit 9: evaluation, objectives, the two alerts', kind: 'E, G', state: 'not-started', waits: ['GCP integration units 3 to 7', 'Owner input 2'] },
        { id: 'SL2', title: 'Cloud Monitoring, Cloud Logging and Pub/Sub declared; the receiver’s subscription', kind: 'G', state: 'not-started', waits: ['SL1', 'The owner’s approval of the saved plan’s digest'] },
        { id: 'SL3', title: 'observe-service-condition and its receiver', kind: 'E', state: 'not-started', waits: ['SL2', 'FE1', 'FE4', 'U22'] },
        { id: 'SL4', title: 'Service levels evaluated; a service’s signals; one signal', kind: 'W', state: 'not-started', waits: ['DS3', 'The GCP plan’s M2', 'U20'] } ] },
      { id: 'step-2', title: 'One incident from several signals', units: [
        { id: 'IN1', title: 'resolve-incident-impact and establish-incident', kind: 'E', state: 'not-started', waits: ['SL3', 'GCP integration unit 7'] },
        { id: 'IN2', title: 'The Incidents tab, the incident’s page, its state answer', kind: 'W', state: 'not-started', waits: ['DS3', 'U19'] },
        { id: 'IN3', title: 'An outcome view for each record contract', kind: 'W', state: 'not-started', waits: ['IN1', 'DS3'] } ] },
      { id: 'step-3', title: 'One bounded recovery protocol', units: [
        { id: 'RS1', title: 'The first protocol and its response profile', kind: 'E', state: 'not-started', waits: ['IN1', 'FE2', 'GCP integration units 5 and 6'] },
        { id: 'RS2', title: 'The propose post, an act’s turn, its approval', kind: 'W', state: 'not-started', waits: ['The GCP plan’s A1', 'RS1'] },
        { id: 'RS3', title: 'Communications, each statement with its evidence', kind: 'E', state: 'not-started', waits: ['RS1', 'Owner input 1'] },
        { id: 'RS4', title: 'The advisory on the person’s own turn', kind: 'W', state: 'not-started', waits: ['U21', 'RS3'] } ] },
      { id: 'step-4', title: 'Verify the experience and close', units: [
        { id: 'RV1', title: 'verify-service-restoration', kind: 'E', state: 'not-started', waits: ['RS1'] },
        { id: 'RV2', title: 'The recovery section and the closed incident', kind: 'W', state: 'not-started', waits: ['IN2'] } ] },
      { id: 'step-5', title: 'Rehearse, learn and propagate', units: [
        { id: 'LR1', title: 'rehearse-reliability-scenario and resolve-incident-learning', kind: 'E', state: 'not-started', waits: ['RV1', 'Demonstration 2'] },
        { id: 'LR2', title: 'Learning, rehearsals, measures', kind: 'W', state: 'not-started', waits: ['IN2', 'The GCP plan’s A4'] },
        { id: 'LR3', title: 'The proof’s dated record', kind: '', state: 'not-started', waits: ['LR1'] } ] },
    ],
    design: [
      { id: 'DS1', title: 'The design, by section 6', state: 'in-progress', waits: [] },
      { id: 'DS2', title: 'The owner’s review', state: 'not-started', waits: ['DS1'] },
      { id: 'DS3', title: 'The plan corrected from the design', state: 'not-started', waits: ['DS2'] },
    ],
    firstEvidence: [
      { id: 'FE1', title: 'Read the whole catalogue; resolve the nine identities', state: 'not-started', waits: ['The owner’s session'] },
      { id: 'FE2', title: 'What a flight plan, a clearance and a recording carry today', state: 'not-started', waits: ['The owner’s session'] },
      { id: 'FE3', title: 'Who can read a run a machine admitted', state: 'not-started', waits: ['sfx-api'] },
    ],
    // Where the GCP program stands under SL1 (REAL: the owner's run 82edb03d, started from the GCP integration board).
    upstream: { program: 'GCP integration', unit: 'D1.3', title: 'The provider service: a Java renderer, its acceptance tests, its image by digest and its release',
      lastRun: '82edb03d-1f36-41c2-aa2b-80e132a90051', lastRunAt: '2026-11-12T20:10:10.2104358Z', outcome: 'NOT_FULFILLED', pursuit: 'CONTINUATION_REQUIRED', real: true },
  };

  /* ============================================================= sidebar */
  const CONVS = [
    { id: ID.convOps, title: 'Incident 5b2d8e40: the renderer on GKE', href: '#approve-act', pdot: 'orchid' },
    { id: ID.conv, title: 'Executive review of KSTD', href: '#advisory', viewer: 'pilot' },
    { id: ID.convD13, title: 'Demonstration 1, unit 3: The provider service', href: '#run', pdot: 'indigo' },
    { id: 'c9w4e2r7t5y1u', title: 'Prepare the weekly estate health readout', href: '#run-incomplete' },
    { id: 'c2m8k4p6r1t9v', title: 'Generate a financial performance report for HLDM', href: '#runs' },
  ];
  const PROJECTS = [
    { id: 'gcp-integration', name: 'GCP integration', color: 'indigo', count: 3, href: '#program' },
    { id: 'reliability', name: 'Reliability and incident operations', color: 'orchid', count: 1, href: '#program' },
    { id: 'ov3-foundry', name: 'OV3 Foundry Integration', color: 'indigo', count: 2 },
    { id: 'reporting-flights', name: 'Reporting Flights', color: 'gold', count: 0 },
    { id: 'sidefx-website', name: 'SideFX Website', color: 'orchid', count: 0 },
  ];

  window.IO_DATA = { VIEWER, PILOT, T, SECONDS, ID, DG, SERVICES, COMPANY, OBJECTIVE, R, VIEWS, RUNS, PROGRAM, MEASURES, CONVS, PROJECTS };
})();
