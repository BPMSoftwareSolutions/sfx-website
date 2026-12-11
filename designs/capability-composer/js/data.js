// The Capability Composer design's sample data (designs/capability-composer; docs/capability-composer-plan.md 6.2).
// Every record the story shows, the view declarations its records are drawn through, the policy and the frame's words.
// Screens read it through window.CC_DATA; a screen agent adds variant records in js/samples/<group>.js with
// CC_DATA.extend({...}) (a deep merge: objects merge member by member, arrays and values replace).
//
// Real: the capability ids, namespaces and definition digests (docs/gcp-integration/catalogue-baseline-2026-11-11.json),
// each capability's promise (its baseline intent), the outcome contracts and variant codes the baseline names, the
// flight chain's capabilities and their outcome contracts and codes, the OV3 entry and the person (src/policy/access.json).
// Invented, and sample wherever a figure could be read as real: declared names, user stories, input contracts, scenarios,
// circuits, every composition, card, binding, layout, check, finding, projection, proposal, run, time and every other digest.
// Times are UTC: Monday 2026-11-09 from 09:10, Tuesday 2026-11-10, Thursday 2026-11-12, and a finished run of 2026-11-03.
//
// The shapes (each one JSON object meeting 4.2's constraints, so it can become its contract's examples):
//   composition(id, {revision, layout, check})  workbench/composition v1: candidate and layout apart, the check kept
//   trail(id)                                    workbench/composition-revision v1: what made each revision (CC6)
//   checks.K1..                                  a check as kept: whose read, when, the answer's digest, the digest judged
//   projections.J1, J2                           a projection: steps in order, cards side by side, where it converges
//   proposals.PR0, PR1                           OV3's proposals: the digest made for, layout apart from meaning
//   runs, turns, assemblies, catalog, views, policy, copy, variants
(() => {
  'use strict';

  /* ================================================================ identifiers */
  const NS = 'sidefx:capabilities';
  const ME = { principalId: '565de6d4-ebcd-408b-9359-04d21dc62183', name: 'Sidney Jones', kind: 'identity' };
  /** Invented digests and ids, generated once from seed names so the same thing always shows the same value. */
  const D = {
    'C1.r0': 'sha256:67303624e9dd4e611509a7daf6b63da4aad83e251dc9c752b6e8579caccbca48',
    'C1.r1': 'sha256:d1b5a99d67107f771bdd9e888c4f0bd46af0d53de32184db977af06451bc338a',
    'C1.r2': 'sha256:07b97392d3c68a1e13d10b4e8c34904f09507f04832b75f5f079f76173f428b7',
    'C1.r3': 'sha256:3843570a274897678f3bb98d662256467059f6fea014ac0f7d7f6b6736f7b837',
    'C1.r4': 'sha256:74a6c0790396dc07a76693d347a0316550c57327c4e4a7a9e41836da6a0cb5c4',
    'C1.r5': 'sha256:e811c4050e651ae00a2f63aa951da024a431e36433b2635cb514f673459cdc0d',
    'C1.r6': 'sha256:b453ae60fa258ab7ebb05325a62a1658ca4151f3a9175bc388725d60a816ade8',
    'C1.r7': 'sha256:d1bbd5ecdee6441be7ce010e13991ef2b26d7fec5381cbe911e6b295a5a0773e',
    'C1.r8': 'sha256:d803e497fa397304959cd71520f87c1daa57dbe9c3cf4d524a6be526d24ae5c9',
    'C1.r9': 'sha256:0ffd946d835126512b11bbb318c71950cc6be60ec558185074f96c61e9942fa9',
    'C2.r1': 'sha256:ff15bf9ec11a80a9849c84e1ff9873c71146171d362230332bc3ad1d9110d7fa',
    'C2.r2': 'sha256:0d7fe3484875d9ef38a143ac68ddde3cdbd62f64f6423583e118ac4fec9fadd1',
    'C3.r1': 'sha256:48a65f4bf3281b39ff9cc7f847a783cdb68621a315ab244d78eb06d20fa613eb',
    'C3.r2': 'sha256:781ff366bacd1da9686c99f8a2418fb1d9c576289441e0a8455931a71e151c24',
    'C4.r1': 'sha256:3bfbf235ac6a625eb9b2ee16243865ae3302a1a552c755ec0c48ab07fcef8f9f',
    'C4.r2': 'sha256:5c7be3bcd32f0e9583a519ac66c048fad8813dad8289b78cfab7beb816f00e42',
    'C4.r3': 'sha256:9b384b2af7f6f95933a52518fe367f7571a1336338e314ad6e5fdffbc98087d1',
    'C4.graph': 'sha256:4e9e86478ea8ac1690473ecbe7380391c3ae4994c84ff7611bd3c19adc129a6f',
    'A1.r1': 'sha256:c9861d3376a8f35272e5772ac2523a9af284c5cc17b5d89be97709fc0a583a03',
    'A1.graph': 'sha256:53546067bb37c872a05d5c384486de0ac7ce68b9d921019e39678fc3faebbdce',
    'A1.read': 'sha256:d100346cc76b77075f32b38011b8a6e55c7dff8fe5850a080f97b0abcb0720a9',
    K1: 'sha256:80f0baf2a01a470e657a156f8ad327c488a66672e27631ed3f3065ec412370e9',
    K2: 'sha256:65db5a0f8185614ce4ffcc20d0b93fd803a82c9f3895b31dc299574c1303cf2f',
    K3: 'sha256:2a9ebc9b7c9e60669e3be42b6452500a0272e69d888f90cbea5778a193a9edda',
    K4: 'sha256:9408aec2044b834e51315b1a66f51ad716a5fefeef4caf9c63c38494006180c3',
    K5: 'sha256:6f360cee131473c5d9582d190ef54d4fbf92af51c46170d39275112e36ff5bb7',
    K6: 'sha256:9d28baea32da786e91186f09ca2c166e73533546ea93ed9364f2822d5bf4f801',
    K7: 'sha256:c0ef75f9b2be349b56edcd59be40f84c3a6d69d1610a0ceb250648f75e837352',
    KA: 'sha256:35558f52315fc8d39e0f15b6c7bba610b9ad4823288600ef91de686ce016af59',
    J1: 'sha256:82da0ef0ca49e16235df8fec4202a09cd09cf22c5b88b73206ba90fddb44fad4',
    J2: 'sha256:0d03faa18676d8c3afd52cfa38079e8441a87294a66befde9d3dc636e0100ec7',
    'normalize.newer': 'sha256:bfd5987e5b379efb3906131ffdad9ca5f9c32f20a8db1e0461b021c2fd5d3aed',
    'analyze.newer': 'sha256:4ba2996d5a1798dc2ad3c403f3dc3b3ada84806ae5372d0a7e73097d85d922dc',
    'read.c1': 'sha256:825e594f91652686907942daf0048ffa8ea711d36c867bfaf2e661eb67250254',
    'read.c2': 'sha256:e6a00baa2fb662bc25e1fa0d25e6e537567c9116daace0b5ca70e0f665acb4a9',
    'read.c3': 'sha256:8941ec046048884574e32ee8bd23d515de920a4d2d68ad3b36b8b1a80f25c2fe',
    'read.c4': 'sha256:fee539c8bb7cddede07c416fc10a6c51c1e04ccbdc5f5ffcf8e3dbc64f5f53f4',
    'read.c2.r9': 'sha256:afb3b35b95957c24e8d67a3b55ef052167414474c263dcca6a44d982872df837',
    'read.c5': 'sha256:805c76fbe876bcad9b8e8faad647ba7f3e34561c0c296948420e312b01025f6e',
    'read.c3.newer': 'sha256:81873c579ee0a775cf1b8888e392de0161efdb9860a01ed7c8e69bba3fd2b152',
    'read.gen': 'sha256:3e36be1c0cc86423fd1f42e46739a0fffbc7566a8a8367125603a5c6dbc65b92',
    'read.del': 'sha256:b78b554ba2eb323835e0f0017e4772edc2a2d60d6f52c1f393e8cf07031dfde7',
    'FX1.result': 'sha256:b59b10c879ae7de0e44e2aaf54069fe508ce540aee446a70e4a8b83ff9397089',
    'fixtures.set': 'sha256:792167a87cb7bd4477a2109773f4b3cece32ca668e8682a9f94a5eb93cad254c',
    'PM1.plan': 'sha256:24f0d1f8403db32e9c6c6b271804bc604bdebfec545c7ceb77cc3de10822be18',
    'PM1.review': 'sha256:fee7e4a47f0ecc39c0c2200865c3c65fd34922f1d3ce283847357c18fddf822f',
    'PM1.approval': 'sha256:ac740aef151625af39b51c7e622b185e1454d153c6170642dc114d1d01f6100b',
    'PM1.exec': 'sha256:08cb4683f3c96877ff846f059b9ed6dbf8dcfe55929ce02f5b28fe48ce95ae2c',
    'PM1.closure': 'sha256:edb31cbf088cb0d47f1789710f7e2326953f0aab5a0e879111a12f06f16afc57',
    'T0.answer': 'sha256:25c814b4eb65a295a511c9ac6354eefbc0f2f27dcc3043e23720e7dcc6d03e65',
    'T1.answer': 'sha256:4d53ab623007af19d30502fbe78100960c6d42174a5f518dea9f264415a15572',
    'T2.answer': 'sha256:dd8e4b56c57e6746e2c5d9d539ea60bc42cbb680b82e557895590813c8ed41d0',
    'T3.answer': 'sha256:ce0ab8ceceef23c9831c053c83e8d5f1c868d0aae4a28897af331840987d934b',
    'T4.answer': 'sha256:780e8ea702a3077727e61c0771144fc694b2d16713fb7f4d75aa318dee39bed2',
    'T5.answer': 'sha256:8a2fa1e08ab898c3e104110b81373f82152d6309f167f41a32ded05f5f72fa1d',
    'T6.answer': 'sha256:8f39d225ebc1bd4560751b816f9b0c628dc5b330a4143b919daa9597ce4a065f',
    'RP1.answer': 'sha256:301c85cf58cf620fd3b015df8e6d9546b7ed0914872c4f43ed14817fbb8d6f42',
    'catalog.mon': 'sha256:331cac5d87f50820870bb1c517b245de0d917c25d27d987eb11f9bec22d5ece4',
    'catalog.tue': 'sha256:361fff60e591089fa93f0a207df16bf5026460ddf810132ba5e7a7b0efd26c46',
    'catalog.thu': 'sha256:543e61121d0c7563e6a38ce453e6e9fa09e545737bc9d7a0fe98b79be617c0f6',
    'catalog.drift': 'sha256:32d9e127bd5e03d9bad75c7704ae2115a25539d34159d57de9aad4f1934c24a5',
    'T1.objective': 'sha256:3d9ca31ba6c6b522f3e0095ae11cd5f8617299bc07100d3d436024e7667b6849',
  };
  const ID = {
    C1: '8c2f1268-1560-4428-945f-a6755dff9641',
    C2: '3c6ade56-5005-498b-9646-ba0e5a88143e',
    C3: '14103880-d525-47da-9056-bda3956edc83',
    C4: 'ca06f25c-f7da-4ac3-8d17-9bcb8af95d60',
    A1: '1f5a5506-1ab0-4c60-add0-f662221a34a4',
    'conv.C1': 'b496c786-d895-42ef-9bda-0e3dfc20a157',
    'conv.C2': 'c1b61cd7-362a-497a-b940-292dda4524b9',
    T0: '53f5ac0f-d5c0-43a0-b6f0-7ad507875517',
    T1: 'f09b877d-3a25-4e5f-a1b3-5e0b95c52efa',
    T2: '53297319-c9ec-478d-825a-b29009f55a5e',
    T3: 'a2215307-299c-405f-b5b2-e6c7f7072a03',
    T4: 'ba7203dc-6557-47d5-8fc9-4efe930c6853',
    T5: 'b98240b0-927c-435c-8b4c-62f8a8cd262b',
    T6: '0be91a82-8785-458e-add0-fa9dc3ac527b',
    T7: '6c21ad02-1bf6-45bb-b687-072279ec87a5',
    'run.T0': '3300fbe6-c67f-434c-b0e4-1664c3ae3013',
    'run.T1': 'a6aace9d-a668-42af-a18e-cec3767825e3',
    'run.T2': 'cf8f0bca-aa26-4f23-8caa-e7945552679a',
    'run.FX1': '0a00be68-dee5-4535-8db1-0f45a730bb53',
    'run.PM1': 'e7b82909-c8c4-4bfa-b59d-8ea17fd88b29',
    'run.RP1': '4d0cadde-c714-4a4f-8eba-8eb6706cf010',
    'run.RP2': '477c5f54-1c96-4366-8c26-01d0f416eabb',
    'run.T5': '16973a8c-1233-4a2b-b450-c35b9f1bc5d9',
    'run.T6': '70281a48-7229-46a2-918c-0a8ccbcbde79',
    'conv.RP1': '3b6c7be3-116e-4b4e-b760-a02feb1b5850',
    'turn.RP1': 'a3b1214e-dca5-4c87-a606-d53ae4b880c3',
    'promise.PM1': '30d5ae00-a379-428a-b102-46f6e9105e5d',
  };
  const clone = (v) => JSON.parse(JSON.stringify(v));

  /* ===================================================================== policy */
  // src/policy/workbench.json as it would read with the plan's compose block (sample values; 7.3: the bounds are
  // settled with the design). Which declared contract roles are inputs and which are products is data (CC14, 4.5).
  const policy = {
    ov3: { capability: 'request-capability-from-objective-v3', namespace: NS, objectiveMaxChars: 4000 },
    compose: {
      roles: { inputs: ['INPUT'], products: ['OUTCOME'] },
      proposal: 'composition-change-proposal.v1',
      grid: 24,
      extent: { cols: 120, rows: 80 },
      bounds: {
        compositionsPerPrincipal: 50, cardsPerCandidate: 40, bindingsPerCandidate: 80, revisionsKept: 100,
        findingsKept: 120, findingChars: 2000, searchChars: 80, catalogRows: 50, walkthroughSteps: 40,
        checkSeconds: 20, checkReuseSeconds: 60,
      },
    },
    actions: {
      'fixture-test': { capabilityId: 'run-candidate-fixtures', namespaceId: NS, approval: 'card' },
      'propose-admission': { capabilityId: 'plan-assembly-admission', namespaceId: NS, approval: 'card' },
      'approve-plan': { capabilityId: 'approve-flight-plan', namespaceId: NS, approval: 'card' },
    },
    // What is published to this consumer. The story's world (every request answered) is the default; "today" is the truth
    // on 2026-11-13: a screen's "today" variant draws these absences (6.4).
    published: { catalogNames: true, check: true, projection: true, assemblies: true, fixtureTest: true, proposal: true, admission: true, runGraph: false },
    today: { catalogNames: false, check: 'not-published', projection: 'not-published', assemblies: 'not-published', fixtureTest: 'not-declared', proposal: 'not-declared', admission: 'not-declared', runGraph: 'null' },
  };

  /* ====================================================================== copy */
  // The frame's words (src/content/workbench-compose.json in the build). Every word about a capability, a contract, a
  // finding or a step is NOT here: it comes from a read, a kept answer or a record's view (CC14).
  const copy = {
    surface: 'Capability Composer',
    rail: 'Compose',
    railTip: 'Compose · Capability Composer',
    modes: { compose: 'Compose', simulate: 'Simulate', review: 'Review' },
    menu: { label: 'Composition options', rename: 'Rename', duplicate: 'Duplicate', delete: 'Delete', title: 'Title', save: 'Save the title' },
    status: {
      label: 'The composition, as kept',
      draft: 'Draft',
      derived: 'Derived from {name} r{revision}',
      candidate: 'Candidate r{revision}',
      layout: 'Layout r{revision}',
      checked: 'Checked {time}',
      yourRead: 'your read',
      readBy: '{name}’s read',
      current: 'for r{revision}, as it stands',
      stale: 'for r{revision}: stale, the candidate is at r{now}',
      unchecked: 'Not checked yet',
      notPublished: 'No check is published to this consumer yet',
      unavailable: 'The check couldn’t be read just now',
      lastRead: 'last read {time}',
      moved: '{count} moved since the check (layout only)',
      movedOne: '1 card moved since the check (layout only)',
      checkNow: 'Check now',
      checkNote: 'Asks the estate; runs nothing',
      admissible: 'Admissible, as answered',
      notAdmissible: 'Not admissible, as answered',
    },
    binding: {
      unchecked: 'Unchecked', holds: 'Holds', fails: 'Does not hold', stale: 'Stale', unavailable: 'Unavailable', 'not-published': 'Not published',
      text: {
        unchecked: 'A claim the estate has not judged as the candidate stands.',
        holds: 'The estate answered that this binding holds.',
        fails: 'The estate answered that this binding does not hold.',
        stale: 'The finding was made for an earlier revision. Shown as what it was, never as current.',
        unavailable: 'The check couldn’t be read just now. What was last read is shown as last read.',
        'not-published': 'No check is published to this consumer yet, so the estate has not judged it.',
      },
      was: 'was: {state} at r{revision}',
      proposed: 'Proposed binding', proposedRemove: 'Proposed: remove', proposedUnresolved: 'Proposed · end not declared',
      drawing: 'Drop on an input',
      targets: 'Every input is a target. None is pre-judged.',
    },
    declaration: {
      current: 'Current', newer: 'Newer revision', gone: 'No longer declared', unreadable: 'Unreadable',
      text: {
        current: 'The revision this card pins is the one the catalog declares now.',
        newer: 'The estate declares a later revision than this card pins.',
        gone: 'The catalog does not list this capability any more. Only you remove the card.',
        unreadable: 'Its declaration couldn’t be read just now. What was last read is shown as last read.',
      },
      pinned: 'pins {digest}',
      take: 'Take the newer revision',
    },
    sim: {
      projected: 'Projected', fixtures: 'On fixtures', replayed: 'Replayed',
      walkthrough: 'Walkthrough', fixtureTest: 'Fixture test', replay: 'Evidence replay',
      projectedText: 'Projected from declarations. Nothing ran.',
      fixturesText: 'It ran on declared fixtures, as you approved. No production provider.',
      replayedText: 'What a finished run kept, played over the canvas. Nothing runs.',
      basis: { projected: 'Evidence basis: declared topology and contracts', fixtures: 'Evidence basis: declared fixtures', replayed: 'Evidence basis: a run you finished' },
      step: 'Step {n} of {count}',
      play: 'Play', pause: 'Pause', back: 'Step back', forward: 'Step forward', restart: 'Restart',
      approve: 'Propose a fixture test', choose: 'Choose a run',
      kept: 'Kept step {n}',
      running: 'Running', waiting: 'Not reached yet',
      noGraph: 'No graph was kept for this run.',
    },
    card: { inputs: 'Inputs', products: 'Products', scenarios: '{count} scenarios', scenario: '1 scenario', moreContracts: '+{count} declared', resolving: 'Reading its declaration…', proposed: 'Proposed by OV3', moved: 'Proposed move', circuit: 'Capability circuit', circuitIn: 'Input', circuitEvent: 'Event', circuitOut: 'Outcome', circuitNone: 'Its deeper circuits aren’t available to read.', notDeclared: 'Not declared in the catalog' },
    canvas: {
      label: 'Canvas: {title}. {cards} cards, {bindings} bindings. The outline lists the same composition with its forms.',
      docLabel: 'The composition, as a document',
      empty: 'Drop a capability here',
      emptyTitle: 'Nothing on the canvas yet',
      emptyText: 'Place a capability from the catalog, or ask OV3 to propose one.',
      toOutline: 'Open the outline',
      viewpointNone: 'Not published: the estate publishes no {viewpoint} view of an assembly to this consumer yet.',
      legend: 'Legend',
    },
    tools: {
      label: 'Canvas tools', zoomIn: 'Zoom in', zoomOut: 'Zoom out', fit: 'Fit', arrange: 'Arrange', undo: 'Undo', redo: 'Redo', outline: 'Outline',
      viewpoint: 'Viewpoint', altitude: 'Altitude', ask: 'Ask OV3', expand: 'Expand', collapse: 'Collapse',
      zoomNote: 'Zoom is only size', notPublished: 'Not published', here: 'Here',
    },
    viewpoints: { capabilities: 'Capabilities', contracts: 'Contracts', providers: 'Providers', workflow: 'Workflow', orchestration: 'Orchestration' },
    altitudes: { domain: 'Circuit domain', assembly: 'Circuit assembly', circuit: 'Capability circuit', detailed: 'Detailed circuits' },
    catalog: {
      title: 'Catalog', search: 'Search the catalog', placeholder: 'Search capabilities', sections: 'Sections', all: 'All sections',
      add: 'Add', addTo: 'Add {name} to the canvas', drag: 'Drag a row onto the canvas, or Add it.', close: 'Close the catalog', open: 'Open the catalog',
      count: '{count} of {total} capabilities', total: '{total} capabilities', read: 'Read {time} · your read',
      idle: 'Search across {total} capabilities', idleText: 'By declared name, id or promise. Sections are the estate’s namespaces, as it answers them. Finding by meaning is OV3’s work: ask it.',
      circuit: 'Circuit', circuitNo: 'No circuit', noName: 'No declared name',
      none: 'No capability matches “{query}”', noneText: 'The search is a plain filter over what the catalog answered. Finding by meaning is OV3’s work: ask it.',
      unavailable: 'The catalog couldn’t be read just now', unavailableText: 'What was last read is shown as last read.',
      signin: 'A SideFX sign-in is needed', signinText: 'The catalog is read with your own SideFX session. Sign in to search and place capabilities.',
      signinAct: 'Sign in with SideFX',
    },
    inspector: { title: 'Inspector', close: 'Close the inspector', open: 'Open the inspector', findings: 'The candidate’s findings' },
    ov3: {
      title: 'OV3', sub: 'This composition’s conversation', full: 'Open the full conversation', close: 'Close the OV3 panel',
      ask: 'Ask OV3', placeholder: 'Ask OV3 to propose a change, or to explain a finding…', send: 'Compose the objective',
      note: 'Your instruction becomes an objective with the candidate inside. Nothing runs until you approve it.',
      tooLarge: 'The candidate is {over} characters over what an objective may carry ({chars} of {max}), so it isn’t sent.',
    },
    outline: {
      title: 'Outline', label: 'The composition as a list', cards: '{count} cards', cardsOne: '1 card', bindings: '{count} bindings', bindingsOne: '1 binding', at: 'to column {x}, row {y}',
      inputs: 'Inputs', products: 'Products', none: 'Bound to nothing', from: 'from', to: 'to',
      offer: 'Offer to an input', offerNote: 'Every input is listed. None is pre-judged.', bind: 'Bind', unbind: 'Remove the binding',
      remove: 'Remove the card', inspect: 'Inspect', move: 'Move', position: 'Position', column: 'Column', row: 'Row', expand: 'Expand', collapse: 'Collapse',
      place: 'Place a capability', placeNote: 'From the catalog, by its id', placeAct: 'Place', empty: 'No cards yet. Place a capability to begin.',
      choose: 'Choose an input',
    },
    kinds: { frame: 'Frame', declaration: 'Declaration as read', record: 'Record, through its view', absence: 'Absence the page states' },
    inference: { by: 'By OV3 · inference', explanation: 'Explanation', proposal: 'Proposal', notFinding: 'OV3’s account. The estate’s finding is the one beside it.' },
    finding: { by: 'The estate’s finding', read: 'as read {time} · {who}', answer: 'answer {digest}', forRev: 'for r{revision}' },
    remedy: { title: 'Remedies the estate names', apply: 'Apply', none: 'The estate names no remedy.', onCanvas: 'Already on the canvas as {card}', note: 'Applying one is your own edit. Nothing is converted for you.' },
    ask: {
      // The template that composes an ask (4.5: each placeholder exactly once). {subject}: what the ask is about, in the
      // candidate's own identifiers (CC.composeObjective's third argument), or the whole candidate.
      template: 'You are helping with a composition in the SideFX Capability Composer.\nAnswer with an outcome of the contract {contract}, made for this candidate’s digest, keeping its layout operations apart from its meaning operations. If no change fits, say why in prose.\n\nComposition: {title}\nCandidate revision {revision}, digest {digest}:\n{candidate}\n\nAbout: {subject}\nInstruction: {instruction}',
      whole: 'the whole candidate', binding: 'binding {id}, {from} offered to {to}', card: 'card {id} ({capability})',
    },
    sample: 'Sample data',
    sampleText: 'Capability ids and definition digests are real (the catalogue baseline of 2026-11-11). Everything else is invented.',
    session: { breakGlass: 'No SideFX session', breakGlassText: 'Signed in with the admin password. Compositions open from the store; nothing can be read from the estate or asked of OV3.' },
  };

  /* ============================================================ declarations */
  // A capability as the details read answers it at one revision (screens 4, 5, 11, 14). Keyed by id, then digest.
  const P = { // promises: each capability's baseline intent, verbatim
    stmt: 'Read a ticker\'s balance sheet, income statement and cash flow from Yahoo Finance the way the StockScout YahooFinanceWebScraper.Financials does - scrape the three statement pages through scrape-web-page and parse each into its periods and its rows by label, one value per period, with the scraped page\'s testimony',
    fund: 'Fetch one ticker\'s financial fundamentals live from the declared primary supplier - the financial-data, statistics, balance-sheet and income-statement modules of rapidapi/yahoo-finance15 v1 stock modules through the RAPID_API_KEY vault credential - and return them in the shape the module normalizer reads, with one attempt per module and a named outcome when evidence is missing',
    norm: 'Gather and normalize one ticker\'s financial position into the FPA score inputs the way the StockScout reference does - RapidAPI yahoo-finance15 financial-data and statistics first, the scraped Yahoo Finance statements, chart price and key statistics as the fallback when RapidAPI is unavailable or rate-limited, and the reference\'s own ratios from the statements - naming every input\'s source and listing any missing input',
    anal: 'Analyze one ticker\'s financial position over fetched evidence - normalize and score it (RapidAPI yahoo-finance15 first, the scraped Yahoo Finance pages as the fallback), compute its valuation, liquidity and leverage ratios, the DCF scenario grid and its convergence, and validate it against the declared checks, with every input\'s source and every source attempt\'s testimony',
    score: 'Score one ticker\'s financial performance with the StockScout FPA score - normalize its financial position, value it with the reference DCF (five projections at an 8% WACC and a 2.5% terminal growth), and weigh liquidity, leverage, profitability, growth, valuation, efficiency, stability and cash flow into a total and a letter grade, with the owner-approved deviations from the reference reported beside the reference values',
    gen: 'Generate a professional executive financial report for one ticker - analyze its financial position from fetched evidence, name the company, and have the governed model lane write the analyst commentary and a second governed pass review it against every writing rule, validate every calculation and the mechanical writing rules deterministically, and run as a trial of candidate rules (headline, executive summary, insights, strengths, risks, what to watch, bottom line, data caveats) from that analysis only, around computed tables (scorecard, valuation, reference DCF, scenario grid, liquidity and leverage, health checks, inputs and sources, reference deviations, evidence chain, model testimony); the report is retained as an owned markdown artifact',
    del: 'A worker flight capability: deliver the executive financial report of one generate-executive-financial-report run routed to the worker as a worker-message.v1: the report address (content digest and name) is read from the source run\'s retained output in the sfx-identity evidence store, the report text from the retained content in the estate, and the report is authored through author-workspace-file into the message\'s workspace at the worker\'s scope (docs/reports/Financial/<name>), so the watcher of that workspace creates the file whether or not the report request named a workspace',
  };
  const decl = (o) => ({ namespaceId: NS, conformance: 'CONFORMANT', ...o });
  const declarations = {
    'read-yahoo-financial-statements': {
      'sha256:948537d255047413b7edae8d704f36ea4be1562ad430936c26d0c03a2b48756b': decl({
        capabilityId: 'read-yahoo-financial-statements', definitionDigest: 'sha256:948537d255047413b7edae8d704f36ea4be1562ad430936c26d0c03a2b48756b',
        name: 'Read Yahoo Finance statements', promise: P.stmt,
        userStory: 'As an analyst, I can read one company’s published statements, each with the page it came from.',
        contracts: [{ role: 'INPUT', contractId: 'ticker-request.v1' }, { role: 'OUTCOME', contractId: 'financial-statements.v1' }, { role: 'TESTIMONY', contractId: 'scraped-page-testimony.v1' }],
        scenarios: [{ id: 'read-yahoo-financial-statements', given: 'a ticker', when: 'the three statement pages are scraped and each is parsed into periods and rows', then: 'each statement’s periods, rows and unit, with the scraped page’s testimony' }],
        variants: [{ code: 'STATEMENTS_READ', meaning: 'All three statements were read.' }, { code: 'PARTIAL', meaning: 'Some statements were read; the rest are named as missing.' }, { code: 'NO_STATEMENTS', meaning: 'No statement could be read.' }],
      }),
    },
    'fetch-financial-fundamentals': {
      'sha256:7bb1e3276d454af265558be2ccbcd327b5caf129461ece871e39ae3d8b795617': decl({
        capabilityId: 'fetch-financial-fundamentals', definitionDigest: 'sha256:7bb1e3276d454af265558be2ccbcd327b5caf129461ece871e39ae3d8b795617',
        name: 'Fetch financial fundamentals', promise: P.fund,
        userStory: 'As an analyst, I can fetch one company’s fundamentals from the declared supplier, with an attempt per module.',
        contracts: [{ role: 'INPUT', contractId: 'ticker-request.v1' }, { role: 'OUTCOME', contractId: 'fetched-financial-fundamentals.v1' }],
        scenarios: [{ id: 'fetch-financial-fundamentals', given: 'a ticker', when: 'each fundamentals module is fetched once from the declared supplier', then: 'the modules as fetched, with one attempt per module' }],
        variants: [{ code: 'FETCHED', meaning: 'Every module was fetched.' }, { code: 'PARTIAL', meaning: 'Some modules were fetched; the rest are named.' }, { code: 'NO_EVIDENCE', meaning: 'No module answered.' }],
      }),
    },
    'normalize-financial-position': {
      'sha256:5ed43ebc71d274b036e4847cb374baf7c1d2723523f36746ff8b2fc41ed5623b': decl({
        capabilityId: 'normalize-financial-position', definitionDigest: 'sha256:5ed43ebc71d274b036e4847cb374baf7c1d2723523f36746ff8b2fc41ed5623b',
        name: 'Normalize financial position', promise: P.norm,
        userStory: 'As an analyst, I can turn one company’s statements and fundamentals into the inputs a score needs, each with its source.',
        contracts: [{ role: 'INPUT', contractId: 'financial-statements.v1' }, { role: 'INPUT', contractId: 'fetched-financial-fundamentals.v1' }, { role: 'OUTCOME', contractId: 'financial-position-inputs.v1' }],
        scenarios: [{ id: 'normalize-financial-position', given: 'a ticker’s statements and fundamentals', when: 'the inputs are gathered, the fallback used where the supplier is unavailable, and the ratios computed', then: 'the FPA score inputs, each with its value and source, and any missing input named' }],
        variants: [{ code: 'NORMALIZED', meaning: 'Every input was found.' }, { code: 'PARTIAL', meaning: 'Some inputs are missing, and each is named.' }, { code: 'NO_EVIDENCE', meaning: 'No source gave evidence.' }],
      }),
      [D['normalize.newer']]: decl({
        capabilityId: 'normalize-financial-position', definitionDigest: D['normalize.newer'], declaredAt: '2026-11-10T06:40:00Z',
        name: 'Normalize financial position', promise: `${P.norm}, and the period each input is for`,
        userStory: 'As an analyst, I can turn one company’s statements and fundamentals into the inputs a score needs, each with its source and period.',
        contracts: [{ role: 'INPUT', contractId: 'financial-statements.v1' }, { role: 'INPUT', contractId: 'fetched-financial-fundamentals.v1' }, { role: 'OUTCOME', contractId: 'financial-position-inputs.v1' }],
        scenarios: [{ id: 'normalize-financial-position', given: 'a ticker’s statements and fundamentals', when: 'the inputs are gathered for one period, the fallback used where the supplier is unavailable, and the ratios computed', then: 'the FPA score inputs, each with its value, source and period, and any missing input named' }],
        variants: [{ code: 'NORMALIZED', meaning: 'Every input was found.' }, { code: 'PARTIAL', meaning: 'Some inputs are missing, and each is named.' }, { code: 'NO_EVIDENCE', meaning: 'No source gave evidence.' }],
      }),
    },
    'analyze-financial-position': {
      'sha256:0e7b4e9e2b78983c69234c96cae0d4926e817cbe5b6c2515a80acb1d633487c6': decl({
        capabilityId: 'analyze-financial-position', definitionDigest: 'sha256:0e7b4e9e2b78983c69234c96cae0d4926e817cbe5b6c2515a80acb1d633487c6',
        name: 'Analyze financial position', promise: P.anal,
        userStory: 'As a reviewer, I can see whether one company’s position passes the declared checks, with every input’s source.',
        contracts: [{ role: 'INPUT', contractId: 'financial-position-inputs.v1' }, { role: 'OUTCOME', contractId: 'financial-analysis-result.v2' }],
        scenarios: [
          { id: 'analyze-financial-position', given: 'normalized position inputs', when: 'the ratios, the DCF scenario grid and the declared checks are computed', then: 'the analysis, validated or refused with a finding for each failed check' },
          { id: 'analyze-financial-position-no-price', given: 'position inputs with no market price', when: 'no source gives a market price', then: 'no evidence, and why' },
        ],
        variants: [{ code: 'VALIDATED', meaning: 'The position passes every declared check.' }, { code: 'REFUSED', meaning: 'A declared check failed; each failure is a finding.' }, { code: 'NO_EVIDENCE', meaning: 'No source gave a market price.' }],
      }),
      [D['analyze.newer']]: decl({
        capabilityId: 'analyze-financial-position', definitionDigest: D['analyze.newer'], declaredAt: '2026-11-11T15:20:00Z',
        name: 'Analyze financial position', promise: P.anal,
        userStory: 'As a reviewer, I can see whether one company’s position passes the declared checks, with every input’s source.',
        contracts: [{ role: 'INPUT', contractId: 'financial-position-inputs.v1' }, { role: 'OUTCOME', contractId: 'financial-analysis-result.v2' }],
        scenarios: [
          { id: 'analyze-financial-position', given: 'normalized position inputs', when: 'the ratios, the DCF scenario grid and the declared checks are computed, with interest coverage from the trailing four quarters', then: 'the analysis, validated or refused with a finding for each failed check' },
          { id: 'analyze-financial-position-no-price', given: 'position inputs with no market price', when: 'no source gives a market price', then: 'no evidence, and why' },
        ],
        variants: [{ code: 'VALIDATED', meaning: 'The position passes every declared check.' }, { code: 'REFUSED', meaning: 'A declared check failed; each failure is a finding.' }, { code: 'NO_EVIDENCE', meaning: 'No source gave a market price.' }],
      }),
    },
    'score-financial-performance': {
      'sha256:380a22c538db85cff53eeade464be951481cff4e8f044a76cf403c1782d0308e': decl({
        capabilityId: 'score-financial-performance', definitionDigest: 'sha256:380a22c538db85cff53eeade464be951481cff4e8f044a76cf403c1782d0308e',
        name: 'Score financial performance', promise: P.score,
        userStory: 'As a reviewer, I can see one company’s FPA score and grade, with each component.',
        contracts: [{ role: 'INPUT', contractId: 'financial-position-inputs.v1' }, { role: 'OUTCOME', contractId: 'fpa-score.v1' }],
        scenarios: [{ id: 'score-financial-performance', given: 'normalized position inputs', when: 'the reference DCF is computed and the eight components weighed', then: 'the score out of 7.75, its grade and every component' }],
        variants: [{ code: 'SCORED', meaning: 'A score and grade were computed.' }, { code: 'PARTIAL', meaning: 'Some components lacked inputs.' }, { code: 'NO_EVIDENCE', meaning: 'No inputs were found.' }],
      }),
    },
    'generate-executive-financial-report': {
      'sha256:7d6d02f970216d424d28fb17abdd748d65505b61c2d0fc7f697534bdefb364f9': decl({
        capabilityId: 'generate-executive-financial-report', definitionDigest: 'sha256:7d6d02f970216d424d28fb17abdd748d65505b61c2d0fc7f697534bdefb364f9',
        name: 'Executive financial report', promise: P.gen,
        userStory: 'As an executive, I can read one company’s financial report, written from the analysis and reviewed.',
        contracts: [{ role: 'INPUT', contractId: 'executive-financial-report-request.v3' }, { role: 'OUTCOME', contractId: 'executive-financial-report.v1' }],
        scenarios: [{ id: 'generate-executive-financial-report', given: 'a ticker', when: 'the position is analyzed from fetched evidence, the company is named, the governed model writes the commentary and the report is rendered and retained', then: 'the executive financial report in markdown, retained as an owned artifact and delivered on the calling channel, with the model testimony' }],
        variants: [{ code: 'GENERATED', meaning: 'The report was written and kept.' }, { code: 'NOT_RETAINED', meaning: 'The report was not stored.' }, { code: 'PARTIAL', meaning: 'The model gave no narrative.' }],
      }),
    },
    'deliver-financial-report': {
      'sha256:1fddd3ae14afe130468a65a81250d34056a5bbbf83402e925706d57f0f817a57': decl({
        capabilityId: 'deliver-financial-report', definitionDigest: 'sha256:1fddd3ae14afe130468a65a81250d34056a5bbbf83402e925706d57f0f817a57',
        promise: P.del, // no declared name: a row without a name shows its id (X8)
        contracts: [{ role: 'INPUT', contractId: 'worker-message.v1' }, { role: 'OUTCOME', contractId: 'financial-report-delivery.v1' }],
        scenarios: [{ id: 'deliver-financial-report', given: 'a worker message naming a report run', when: 'the report is read from the run’s retained output and authored into the worker’s workspace', then: 'the delivery, with the authored workspace file' }],
        variants: [{ code: 'DELIVERED', meaning: 'The report file was authored.' }, { code: 'FINANCIAL_REPORT_NOT_FOUND', meaning: 'The source run kept no report.' }, { code: 'FINANCIAL_REPORT_CONTENT_NOT_RETAINED', meaning: 'The report text was not retained.' }, { code: 'FAILED', meaning: 'Authoring failed.' }],
      }),
    },
  };
  /** The details read of one capability at one digest. */
  const declared = (capabilityId, digest) => {
    const all = declarations[capabilityId] || {};
    return digest ? all[digest] : Object.values(all)[0];
  };
  const BASE = Object.fromEntries(Object.entries(declarations).map(([id, all]) => [id, Object.keys(all)[0]]));

  /** The capability's circuit (the scenario read), for an expanded card (3.5). */
  const circuits = {
    'read-yahoo-financial-statements': { available: true, navigation: [
      { id: 'stmt-scrape', kind: 'OPERATION', label: 'read-yahoo-financial-statements.scrape' },
      { id: 'stmt-parse', kind: 'OPERATION', label: 'read-yahoo-financial-statements.parse' },
      { id: 'stmt-testimony', kind: 'CONTRACT', label: 'scraped-page-testimony.v1' },
    ] },
    'fetch-financial-fundamentals': { available: false },
    'normalize-financial-position': { available: true, navigation: [
      { id: 'norm-supplier', kind: 'OPERATION', label: 'normalize-financial-position.supplier' },
      { id: 'norm-fallback', kind: 'OPERATION', label: 'normalize-financial-position.fallback' },
      { id: 'norm-ratios', kind: 'OPERATION', label: 'normalize-financial-position.ratios' },
      { id: 'norm-provider', kind: 'PROVIDER_OVERLAY', label: 'ScenarioKernel.NodePlatform' },
    ] },
    'analyze-financial-position': { available: true, navigation: [
      { id: 'anal-normalize', kind: 'OPERATION', label: 'analyze-financial-position.normalize' },
      { id: 'anal-dcf', kind: 'OPERATION', label: 'analyze-financial-position.dcf' },
      { id: 'anal-checks', kind: 'OPERATION', label: 'analyze-financial-position.checks' },
    ] },
    'score-financial-performance': { available: true, navigation: [{ id: 'score-dcf', kind: 'OPERATION', label: 'score-financial-performance.dcf' }, { id: 'score-weigh', kind: 'OPERATION', label: 'score-financial-performance.weigh' }] },
    'generate-executive-financial-report': { available: true, navigation: [{ id: 'gen-analyze', kind: 'OPERATION', label: 'generate-executive-financial-report.analyze' }, { id: 'gen-compose', kind: 'OPERATION', label: 'generate-executive-financial-report.compose' }] },
    'deliver-financial-report': { available: false },
  };

  /* ================================================================== catalog */
  const FIN = ['read-yahoo-financial-statements', 'fetch-financial-fundamentals', 'normalize-financial-position', 'analyze-financial-position', 'score-financial-performance', 'generate-executive-financial-report', 'deliver-financial-report'];
  const SCEN = { 'analyze-financial-position': 2 };
  const NO_CIRCUIT = ['fetch-financial-fundamentals', 'deliver-financial-report'];
  /** A catalog row as the typed read answers it (U29: name, promise, digest, scenario count, circuit availability). */
  const row = (capabilityId, digest) => {
    const d = declared(capabilityId, digest || BASE[capabilityId]);
    return { capabilityId, namespaceId: NS, definitionDigest: d.definitionDigest, ...(d.name ? { name: d.name } : {}), promise: d.promise, scenarioCount: SCEN[capabilityId] || 1, circuitAvailable: !NO_CIRCUIT.includes(capabilityId) };
  };
  const sections = [{ namespaceId: NS, count: 818 }, { namespaceId: 'sidefx:platform-capabilities', count: 18 }]; // sample counts; the total is the baseline's
  const catalog = {
    mon: { state: 'ok', readAt: '2026-11-09T09:10:31Z', readBy: ME.principalId, answerDigest: D['catalog.mon'], total: 836, sections, query: 'financial', rows: FIN.map((id) => row(id)) },
    tue: { state: 'ok', readAt: '2026-11-10T08:02:10Z', readBy: ME.principalId, answerDigest: D['catalog.tue'], total: 836, sections, query: 'financial', rows: FIN.map((id) => row(id, id === 'normalize-financial-position' ? D['normalize.newer'] : undefined)) },
    thu: { state: 'ok', readAt: '2026-11-12T10:05:00Z', readBy: ME.principalId, answerDigest: D['catalog.thu'], total: 836, sections, query: 'financial', rows: FIN.map((id) => row(id, id === 'normalize-financial-position' ? D['normalize.newer'] : id === 'analyze-financial-position' ? D['analyze.newer'] : undefined)) },
    // Screen 14: normalize has a newer revision, fetch-financial-fundamentals left the catalog, and the statements'
    // declaration could not be read just now (its row is listed; its details read failed).
    drift: { state: 'ok', readAt: '2026-11-10T08:02:10Z', readBy: ME.principalId, answerDigest: D['catalog.drift'], total: 835, sections: [{ namespaceId: NS, count: 817 }, sections[1]], query: '', unreadable: ['read-yahoo-financial-statements'],
      rows: FIN.filter((id) => id !== 'fetch-financial-fundamentals').map((id) => row(id, id === 'normalize-financial-position' ? D['normalize.newer'] : undefined)) },
    none: { state: 'ok', readAt: '2026-11-09T09:10:52Z', readBy: ME.principalId, answerDigest: D['catalog.mon'], total: 836, sections, query: 'forex', rows: [] },
    unavailable: { state: 'unavailable', at: '2026-11-09T09:10:31Z', last: 'mon' },
    signin: { state: 'sign-in' },
  };

  /* ================================================================ the story */
  // Cards are placements: their own id, the capability as it was read (digest, when, by whom, the answer's digest),
  // and its contracts by role as answered. Which roles are inputs and products is policy (CC14).
  const READS = {
    c1: { at: '2026-11-09T09:11:03Z', answer: D['read.c1'] }, c2: { at: '2026-11-09T09:12:09Z', answer: D['read.c2'] },
    c3: { at: '2026-11-09T09:12:40Z', answer: D['read.c3'] }, c4: { at: '2026-11-09T09:32:04Z', answer: D['read.c4'] },
  };
  const card = (id, capabilityId, read, digest) => {
    const d = declared(capabilityId, digest || BASE[capabilityId]);
    return {
      id, kind: 'capability',
      capability: { capabilityId, namespaceId: NS, definitionDigest: d.definitionDigest, ...(d.name ? { name: d.name } : {}), readAt: read.at, readBy: ME.principalId, answerDigest: read.answer, scenarioCount: d.scenarios.length, variants: d.variants.map((v) => v.code) },
      contracts: clone(d.contracts),
    };
  };
  const end = (cardId, role, contractId) => ({ card: cardId, role, contractId });
  const bind = (id, from, to) => ({ id, from, to });

  const C1cards = {
    c1: card('c1', 'read-yahoo-financial-statements', READS.c1),
    c2: card('c2', 'normalize-financial-position', READS.c2),
    c3: card('c3', 'analyze-financial-position', READS.c3),
    c4: card('c4', 'fetch-financial-fundamentals', READS.c4),
  };
  C1cards['c2@r9'] = card('c2', 'normalize-financial-position', { at: '2026-11-10T08:14:39Z', answer: D['read.c2.r9'] }, D['normalize.newer']);
  const C1bindings = {
    b1: bind('b1', end('c1', 'OUTCOME', 'financial-statements.v1'), end('c2', 'INPUT', 'financial-statements.v1')),
    b2: bind('b2', end('c1', 'OUTCOME', 'financial-statements.v1'), end('c3', 'INPUT', 'financial-position-inputs.v1')),
    b3: bind('b3', end('c2', 'OUTCOME', 'financial-position-inputs.v1'), end('c3', 'INPUT', 'financial-position-inputs.v1')),
    b4: bind('b4', end('c4', 'OUTCOME', 'fetched-financial-fundamentals.v1'), end('c2', 'INPUT', 'fetched-financial-fundamentals.v1')),
    b5: bind('b5', end('c4', 'OUTCOME', 'fetched-financial-fundamentals.v1'), end('c3', 'INPUT', 'financial-position-inputs.v1')),
  };

  // Each change of meaning is a revision (workbench/composition-revision v1): what made it, with its reference (CC6).
  const C1rev = [
    { revision: 0, digest: D['C1.r0'], at: '2026-11-09T09:10:12Z', by: 'edit', intent: 'new', cards: [], bindings: [] },
    { revision: 1, digest: D['C1.r1'], at: '2026-11-09T09:11:04Z', by: 'edit', intent: 'place', subject: 'c1', cards: ['c1'], bindings: [] },
    { revision: 2, digest: D['C1.r2'], at: '2026-11-09T09:12:10Z', by: 'edit', intent: 'place', subject: 'c2', cards: ['c1', 'c2'], bindings: [] },
    { revision: 3, digest: D['C1.r3'], at: '2026-11-09T09:12:41Z', by: 'edit', intent: 'place', subject: 'c3', cards: ['c1', 'c2', 'c3'], bindings: [] },
    { revision: 4, digest: D['C1.r4'], at: '2026-11-09T09:13:58Z', by: 'edit', intent: 'bind', subject: 'b1', cards: ['c1', 'c2', 'c3'], bindings: ['b1'] },
    { revision: 5, digest: D['C1.r5'], at: '2026-11-09T09:16:02Z', by: 'edit', intent: 'bind', subject: 'b2', cards: ['c1', 'c2', 'c3'], bindings: ['b1', 'b2'] },
    { revision: 6, digest: D['C1.r6'], at: '2026-11-09T09:18:10Z', by: 'remedy', intent: 'apply', ref: { check: 'K2', binding: 'b2', remedy: 'R1' }, cards: ['c1', 'c2', 'c3'], bindings: ['b1', 'b3'] },
    { revision: 7, digest: D['C1.r7'], at: '2026-11-09T09:32:05Z', by: 'proposal', intent: 'apply', ref: { turn: ID.T1, proposal: 'PR1', part: 'meaning' }, cards: ['c1', 'c2', 'c3', 'c4'], bindings: ['b1', 'b3', 'b4', 'b5'] },
    { revision: 8, digest: D['C1.r8'], at: '2026-11-09T09:36:02Z', by: 'edit', intent: 'unbind', subject: 'b5', cards: ['c1', 'c2', 'c3', 'c4'], bindings: ['b1', 'b3', 'b4'] },
    { revision: 9, digest: D['C1.r9'], at: '2026-11-10T08:14:40Z', by: 'edit', intent: 'repin', subject: 'c2', pins: { c2: 'c2@r9' }, cards: ['c1', 'c2', 'c3', 'c4'], bindings: ['b1', 'b3', 'b4'] },
  ];
  // The layout has revisions of its own (CC2): positions on the grid (policy.compose.grid px per unit) and expanded cards.
  const C1lay = [
    { revision: 0, at: '2026-11-09T09:10:12Z', positions: {}, expanded: [] },
    { revision: 1, at: '2026-11-09T09:11:04Z', positions: { c1: [1, 2] }, expanded: [] },
    { revision: 2, at: '2026-11-09T09:12:10Z', positions: { c1: [1, 2], c2: [17, 9] }, expanded: [] },
    { revision: 3, at: '2026-11-09T09:12:41Z', positions: { c1: [1, 2], c2: [17, 9], c3: [33, 2] }, expanded: [] },
    { revision: 4, at: '2026-11-09T09:20:05Z', intent: 'move', subject: 'c3', positions: { c1: [1, 2], c2: [17, 9], c3: [33, 4] }, expanded: [] },
    { revision: 5, at: '2026-11-09T09:31:20Z', intent: 'apply', ref: { turn: ID.T1, proposal: 'PR1', part: 'layout' }, positions: { c1: [1, 1], c2: [17, 4], c3: [33, 9] }, expanded: [] },
    { revision: 6, at: '2026-11-09T09:32:05Z', intent: 'apply', ref: { turn: ID.T1, proposal: 'PR1', part: 'meaning' }, positions: { c1: [1, 1], c2: [17, 4], c3: [33, 9], c4: [1, 12] }, expanded: [] },
    { revision: 7, at: '2026-11-09T09:39:12Z', intent: 'expand', subject: 'c2', positions: { c1: [1, 1], c2: [17, 4], c3: [33, 9], c4: [1, 12] }, expanded: ['c2'] },
    { revision: 8, at: '2026-11-09T09:39:40Z', intent: 'expand', subject: 'c2', positions: { c1: [1, 1], c2: [17, 4], c3: [33, 9], c4: [1, 12] }, expanded: [] },
  ];

  /* ---------------------------------------------------------------- findings */
  const who = { readBy: ME.principalId, readByName: ME.name };
  const bf = (binding, code, about, from, to, summary, reason, remedies = []) => ({
    contractId: 'candidate-binding-finding.v1', binding, code, about,
    offered: { capabilityId: from[0], role: 'OUTCOME', contractId: from[1] },
    accepted: { capabilityId: to[0], role: 'INPUT', contractId: to[1] },
    summary, reason, remedies,
  });
  const cf = (code, summary, subjects) => ({ contractId: 'candidate-finding.v1', code, summary, subjects });
  const F = {
    b1: bf('b1', 'CONTRACT_ACCEPTED', 'CONTRACT', ['read-yahoo-financial-statements', 'financial-statements.v1'], ['normalize-financial-position', 'financial-statements.v1'],
      'The normalizer takes the statements as they are produced.',
      'normalize-financial-position declares financial-statements.v1 as an input, and read-yahoo-financial-statements declares it as an outcome. The binding holds for every scenario of both revisions.'),
    b2: bf('b2', 'CONTRACT_NOT_ACCEPTED', 'CONTRACT', ['read-yahoo-financial-statements', 'financial-statements.v1'], ['analyze-financial-position', 'financial-position-inputs.v1'],
      'The analysis does not take financial statements.',
      'analyze-financial-position takes financial-position-inputs.v1. This binding offers financial-statements.v1, which is not that contract, and the estate declares no relationship from it to that contract.',
      [
        { id: 'R1', kind: 'EXISTING_CAPABILITY', capabilityId: 'normalize-financial-position', namespaceId: NS, definitionDigest: BASE['normalize-financial-position'], takes: 'financial-statements.v1', produces: 'financial-position-inputs.v1' },
        { id: 'R2', kind: 'MISSING_RELATIONSHIP', from: 'financial-statements.v1', to: 'financial-position-inputs.v1', declared: false },
      ]),
    b3: bf('b3', 'CONTRACT_ACCEPTED', 'CONTRACT', ['normalize-financial-position', 'financial-position-inputs.v1'], ['analyze-financial-position', 'financial-position-inputs.v1'],
      'The analysis takes the normalized position.',
      'analyze-financial-position declares financial-position-inputs.v1 as an input, and normalize-financial-position declares it as an outcome.'),
    b4: bf('b4', 'CONTRACT_ACCEPTED', 'CONTRACT', ['fetch-financial-fundamentals', 'fetched-financial-fundamentals.v1'], ['normalize-financial-position', 'fetched-financial-fundamentals.v1'],
      'The normalizer takes the fetched fundamentals.',
      'normalize-financial-position declares fetched-financial-fundamentals.v1 as an input, and fetch-financial-fundamentals declares it as an outcome.'),
    b5: bf('b5', 'CONTRACT_NOT_ACCEPTED', 'CONTRACT', ['fetch-financial-fundamentals', 'fetched-financial-fundamentals.v1'], ['analyze-financial-position', 'financial-position-inputs.v1'],
      'The analysis does not take fetched fundamentals.',
      'analyze-financial-position takes financial-position-inputs.v1. This binding offers fetched-financial-fundamentals.v1, which is not that contract. The estate declares one capability that produces the contract the analysis takes from this one.',
      [{ id: 'R3', kind: 'EXISTING_CAPABILITY', capabilityId: 'normalize-financial-position', namespaceId: NS, definitionDigest: BASE['normalize-financial-position'], takes: 'fetched-financial-fundamentals.v1', produces: 'financial-position-inputs.v1' }]),
  };
  const KF = {
    disconnected: cf('DISCONNECTED_CIRCUIT', 'One capability is bound to no other.', ['c3 analyze-financial-position']),
    notHolding: (b) => cf('BINDINGS_NOT_HOLDING', 'One binding does not hold.', [b]),
    exposed: (list) => cf('INPUTS_EXPOSED', `${list.length === 1 ? 'One input is' : `${['', 'One', 'Two', 'Three'][list.length]} inputs are`} bound to nothing; an assembly would take ${list.length === 1 ? 'it' : 'them'} as its own.`, list),
  };
  const check = (id, rev, at, bindings, admissible, findings, extra = {}) => ({
    id, candidateDigest: C1rev[rev].digest, candidateRevision: rev, ...who, readAt: at, answerDigest: D[id],
    answer: { candidateDigest: C1rev[rev].digest, admissible, bindings: bindings.map(([b, holds]) => ({ id: b, holds, findings: [clone(F[b])] })), findings, ...extra },
  });
  const checks = {
    K1: check('K1', 4, '2026-11-09T09:14:21Z', [['b1', true]], false, [KF.disconnected]),
    K2: check('K2', 5, '2026-11-09T09:16:40Z', [['b1', true], ['b2', false]], false, [KF.notHolding('b2')]),
    K3: check('K3', 6, '2026-11-09T09:18:40Z', [['b1', true], ['b3', true]], true, [KF.exposed(['c1 ticker-request.v1', 'c2 fetched-financial-fundamentals.v1'])]),
    K4: check('K4', 7, '2026-11-09T09:32:40Z', [['b1', true], ['b3', true], ['b4', true], ['b5', false]], false, [KF.notHolding('b5')]),
    K5: check('K5', 8, '2026-11-09T09:36:30Z', [['b1', true], ['b3', true], ['b4', true]], true, [KF.exposed(['c1 ticker-request.v1', 'c4 ticker-request.v1'])]),
    K6: check('K6', 9, '2026-11-10T08:15:20Z', [['b1', true], ['b3', true], ['b4', true]], true, [KF.exposed(['c1 ticker-request.v1', 'c4 ticker-request.v1'])], { graph: { identity: D['A1.graph'] } }),
  };

  /* ------------------------------------------------------------- projections */
  const projections = {
    J1: { id: 'J1', contractId: 'candidate-projection.v1', candidateDigest: D['C1.r6'], candidateRevision: 6, ...who, readAt: '2026-11-09T09:19:30Z', answerDigest: D.J1,
      steps: [{ order: 1, cards: ['c1'], kind: 'SEQUENTIAL' }, { order: 2, cards: ['c2'], kind: 'SEQUENTIAL' }, { order: 3, cards: ['c3'], kind: 'SEQUENTIAL' }], gates: [] },
    J2: { id: 'J2', contractId: 'candidate-projection.v1', candidateDigest: D['C1.r8'], candidateRevision: 8, ...who, readAt: '2026-11-09T09:38:00Z', answerDigest: D.J2,
      steps: [{ order: 1, cards: ['c1', 'c4'], kind: 'PARALLEL' }, { order: 2, cards: ['c2'], kind: 'CONVERGE', converges: ['c1', 'c4'] }, { order: 3, cards: ['c3'], kind: 'SEQUENTIAL' }], gates: [] },
  };

  /* ---------------------------------------------------------------- proposals */
  const proposals = {
    // Made for r5; the person applied the estate's remedy first, so it is for an earlier revision (screen 22).
    PR0: { contractId: 'composition-change-proposal.v1', candidateDigest: D['C1.r5'], author: 'OV3',
      summary: 'Route the statements through normalize-financial-position: remove the binding into the analysis, and bind the normalized position to it instead.',
      layout: [],
      meaning: [
        { op: 'unbind', binding: 'b2' },
        { op: 'bind', binding: 'b3', from: end('c2', 'OUTCOME', 'financial-position-inputs.v1'), to: end('c3', 'INPUT', 'financial-position-inputs.v1') },
      ] },
    PR1: { contractId: 'composition-change-proposal.v1', candidateDigest: D['C1.r6'], author: 'OV3',
      summary: 'Place fetch-financial-fundamentals beside the statements as market-price evidence, and bring both into the analysis.',
      layout: [
        { op: 'move', card: 'c1', x: 1, y: 1 },
        { op: 'move', card: 'c2', x: 17, y: 4 },
        { op: 'move', card: 'c3', x: 33, y: 9 },
        { op: 'move', card: 'c4', x: 1, y: 12 },
      ],
      meaning: [
        { op: 'place', card: 'c4', capabilityId: 'fetch-financial-fundamentals', namespaceId: NS },
        { op: 'bind', binding: 'b4', from: end('c4', 'OUTCOME', 'fetched-financial-fundamentals.v1'), to: end('c2', 'INPUT', 'fetched-financial-fundamentals.v1') },
        { op: 'bind', binding: 'b5', from: end('c4', 'OUTCOME', 'fetched-financial-fundamentals.v1'), to: end('c3', 'INPUT', 'financial-position-inputs.v1') },
      ] },
  };

  /* ------------------------------------------------------------- explanation */
  const explanations = {
    EX1: { contractId: 'binding-explanation.v1', question: 'Why can’t these two connect?', binding: 'b5',
      from: 'fetched-financial-fundamentals.v1', to: 'financial-position-inputs.v1',
      explanation: 'The analysis reads **one normalized position**: every input the score needs, with its source. The fundamentals are **raw supplier modules**, one attempt each, so the analysis has nothing it can read from them directly.\n\nThey already reach the analysis: b4 brings them into `normalize-financial-position`, whose product the analysis takes through b3.',
      suggestion: 'Remove b5. The fundamentals keep reaching the analysis through the normalized position.' },
  };

  /* ===================================================================== runs */
  // The fixture test (T3): followed card by card as its events name them; the result drawn through its view.
  const fixtureResult = { contractId: 'candidate-fixture-result.v1', status: 'FIXTURES_FAILED', candidateDigest: D['C1.r8'], fixtureSet: D['fixtures.set'],
    summary: 'Three of four fixtures passed. The analysis refused its fixture.',
    results: [
      { card: 'c1', capabilityId: 'read-yahoo-financial-statements', fixture: 'statements-kstd-fy2025', expected: 'STATEMENTS_READ', answered: 'STATEMENTS_READ', verdict: 'FIXTURE_PASSED' },
      { card: 'c4', capabilityId: 'fetch-financial-fundamentals', fixture: 'fundamentals-kstd-modules', expected: 'FETCHED', answered: 'FETCHED', verdict: 'FIXTURE_PASSED' },
      { card: 'c2', capabilityId: 'normalize-financial-position', fixture: 'position-kstd-fy2025', expected: 'NORMALIZED', answered: 'NORMALIZED', verdict: 'FIXTURE_PASSED' },
      { card: 'c3', capabilityId: 'analyze-financial-position', fixture: 'analysis-kstd-balance-b', expected: 'VALIDATED', answered: 'REFUSED', verdict: 'FIXTURE_FAILED' },
    ],
    reason: 'On fixture analysis-kstd-balance-b the declared check “debt to equity at most 2.5” failed: 2.9 was computed.' };
  const runs = {
    FX1: { runId: ID['run.FX1'], kind: 'fixtures', turnId: ID.T3, candidateDigest: D['C1.r8'], capabilityId: 'run-candidate-fixtures',
      startedAt: '2026-11-09T09:41:22Z', endedAt: '2026-11-09T09:43:05Z', runState: 'completed', digest: D['FX1.result'],
      steps: [
        { card: 'c1', label: 'Read Yahoo Finance statements', capability: 'read-yahoo-financial-statements', state: 'done', startedAt: '2026-11-09T09:41:30Z', endedAt: '2026-11-09T09:41:52Z' },
        { card: 'c4', label: 'Fetch financial fundamentals', capability: 'fetch-financial-fundamentals', state: 'done', startedAt: '2026-11-09T09:41:30Z', endedAt: '2026-11-09T09:42:01Z' },
        { card: 'c2', label: 'Normalize financial position', capability: 'normalize-financial-position', state: 'done', startedAt: '2026-11-09T09:42:01Z', endedAt: '2026-11-09T09:42:30Z' },
        { card: 'c3', label: 'Analyze financial position', capability: 'analyze-financial-position', state: 'failed', message: 'The fixture expected VALIDATED; the analysis answered REFUSED.', startedAt: '2026-11-09T09:42:30Z', endedAt: '2026-11-09T09:43:02Z' },
      ],
      kept: [
        { label: 'Fixture result', digest: D['FX1.result'], at: '2026-11-09T09:43:04Z' },
      ],
      result: fixtureResult },
    // The person's finished run of Tuesday 2026-11-03, replayed over the canvas (screen 20): what the turn kept.
    RP1: { runId: ID['run.RP1'], kind: 'objective', conversationId: ID['conv.RP1'], turnId: ID['turn.RP1'], objective: 'Generate a financial performance report for NVDA',
      startedAt: '2026-11-03T14:20:11Z', endedAt: '2026-11-03T14:22:47Z', runState: 'completed', digest: D['RP1.answer'], graph: null,
      kept: [
        { order: 1, capabilityId: 'normalize-financial-position', namespaceId: NS, status: 'NORMALIZED', startedAt: '2026-11-03T14:20:15Z', endedAt: '2026-11-03T14:20:41Z' },
        { order: 2, capabilityId: 'analyze-financial-position', namespaceId: NS, status: 'VALIDATED', startedAt: '2026-11-03T14:20:41Z', endedAt: '2026-11-03T14:21:20Z' },
        { order: 3, capabilityId: 'score-financial-performance', namespaceId: NS, status: 'SCORED', startedAt: '2026-11-03T14:21:20Z', endedAt: '2026-11-03T14:21:44Z' },
        { order: 4, capabilityId: 'generate-executive-financial-report', namespaceId: NS, status: 'GENERATED', startedAt: '2026-11-03T14:21:44Z', endedAt: '2026-11-03T14:22:30Z' },
        { order: 5, capabilityId: 'author-workspace-file', namespaceId: NS, status: 'AUTHORED', startedAt: '2026-11-03T14:22:30Z', endedAt: '2026-11-03T14:22:36Z' },
        { order: 6, capabilityId: 'verify-objective-fulfillment', namespaceId: NS, status: 'FULFILLED', startedAt: '2026-11-03T14:22:36Z', endedAt: '2026-11-03T14:22:47Z' },
      ] },
    RP2: { runId: ID['run.RP2'], kind: 'objective', objective: 'Score MSFT’s financial performance', startedAt: '2026-11-04T10:02:40Z', endedAt: '2026-11-04T10:03:31Z', runState: 'completed', graph: null,
      kept: [
        { order: 1, capabilityId: 'normalize-financial-position', namespaceId: NS, status: 'NORMALIZED', startedAt: '2026-11-04T10:02:48Z', endedAt: '2026-11-04T10:03:09Z' },
        { order: 2, capabilityId: 'score-financial-performance', namespaceId: NS, status: 'SCORED', startedAt: '2026-11-04T10:03:09Z', endedAt: '2026-11-04T10:03:30Z' },
      ] },
    // The promotion (screen 29): the flight, step by step, each as answered (real capabilities and contracts).
    PM1: { runId: ID['run.PM1'], kind: 'promotion', turnId: ID.T4, candidateDigest: D['C1.r9'], checkDigest: D.K6, promiseId: ID['promise.PM1'],
      startedAt: '2026-11-10T16:02:40Z', endedAt: '2026-11-10T16:19:40Z', runState: 'completed',
      steps: [
        { key: 'record', capabilityId: 'record-flight-plan', state: 'done', at: '2026-11-10T16:03:05Z',
          record: { contractId: 'record-flight-plan-result.v1', status: 'RECORDED', planRevision: 1, planDigest: D['PM1.plan'], savedAt: '2026-11-10T16:03:05Z' } },
        { key: 'review', capabilityId: 'review-flight-plan', state: 'done', at: '2026-11-10T16:04:12Z',
          record: { contractId: 'flight-review.v1', verdict: 'CONFORMANT', planDigest: D['PM1.plan'], findings: [] } },
        { key: 'clear', capabilityId: 'approve-flight-plan', state: 'done', at: '2026-11-10T16:09:52Z', turnId: ID.T7,
          record: { contractId: 'flight-plan-approval-result.v1', planRevision: 1, planDigest: D['PM1.plan'], approvedBy: ME.principalId, statement: 'I reviewed plan revision 1 for the assembly Executive financial position, and I approve it.', clearance: 'CLEARED', missing: [] } },
        { key: 'fly', capabilityId: 'fly-flight-plan', state: 'done', at: '2026-11-10T16:18:44Z',
          record: { contractId: 'flight-execution.v1', status: 'COMPLETE', steps: [{ step: 'declare-assembly-revision', status: 'PASSED' }, { step: 'read-assembly-back', status: 'PASSED' }] } },
        { key: 'close', capabilityId: 'read-flight-closure', state: 'done', at: '2026-11-10T16:19:40Z',
          record: { contractId: 'flight-closure.v1', verdict: 'PROMISE_CLOSED', obligations: [{ obligation: 'the assembly is declared at revision 1', state: 'CLOSED' }, { obligation: 'its graph identity is the one the check answered', state: 'CLOSED' }] } },
      ] },
  };

  /* ============================================================ conversation */
  // The composition's own conversation (CD8). An ask is an objective composed from the frame's template, the
  // instruction and the candidate whole, approved as exactly that text (W1); an act is a declared action.
  const turn = (o) => ({ conversationId: ID['conv.C1'], ...o });
  const ov3Out = (contractId, turns) => ({ objectiveFulfillment: 'FULFILLED', disposition: 'RETURNED', pursuitDisposition: 'ANSWERED', turnCount: turns, callsFailed: 0, callsDeviated: 0, contractId: 'objective-pursuit.v1', answerContract: contractId });
  const turns = {
    T0: turn({ turnId: ID.T0, kind: 'ask', instruction: 'Make the statements reach the analysis in a form it takes.', candidateRevision: 5, candidateDigest: D['C1.r5'],
      createdAt: '2026-11-09T09:16:55Z', approvedAt: '2026-11-09T09:17:02Z', admittedAt: '2026-11-09T09:17:03Z', runId: ID['run.T0'], phase: 'completed',
      result: { runState: 'completed', startedAt: '2026-11-09T09:17:03Z', endedAt: '2026-11-09T09:17:44Z', readAt: '2026-11-09T09:17:45Z', digest: D['T0.answer'], output: ov3Out('composition-change-proposal.v1', 3) },
      answer: { kind: 'proposal', proposal: 'PR0' } }),
    T1: turn({ turnId: ID.T1, kind: 'ask', instruction: 'Add market-price evidence beside the statements, and bring both together before the analysis.', candidateRevision: 6, candidateDigest: D['C1.r6'],
      createdAt: '2026-11-09T09:24:10Z', approvedAt: '2026-11-09T09:24:31Z', admittedAt: '2026-11-09T09:24:32Z', runId: ID['run.T1'], phase: 'completed',
      progress: { observation: 'following', steps: [
        { label: 'Read the composed objective', state: 'done', startedAt: '2026-11-09T09:24:32Z', endedAt: '2026-11-09T09:24:40Z' },
        { label: 'Search the catalog for market-price evidence', capability: 'retrieve-sidefx-semantic-candidates', state: 'done', startedAt: '2026-11-09T09:24:40Z', endedAt: '2026-11-09T09:25:31Z' },
        { label: 'Draft the change proposal', state: 'done', startedAt: '2026-11-09T09:25:31Z', endedAt: '2026-11-09T09:26:50Z' },
      ], kept: [{ label: 'Answer', digest: D['T1.answer'], at: '2026-11-09T09:26:51Z' }] },
      result: { runState: 'completed', startedAt: '2026-11-09T09:24:32Z', endedAt: '2026-11-09T09:26:52Z', readAt: '2026-11-09T09:26:53Z', digest: D['T1.answer'], output: ov3Out('composition-change-proposal.v1', 4) },
      answer: { kind: 'proposal', proposal: 'PR1' }, applied: { layout: '2026-11-09T09:31:20Z', meaning: '2026-11-09T09:32:05Z' } }),
    T2: turn({ turnId: ID.T2, kind: 'ask', instruction: 'Why can’t these two connect?', subject: { binding: 'b5' }, candidateRevision: 7, candidateDigest: D['C1.r7'],
      createdAt: '2026-11-09T09:33:30Z', approvedAt: '2026-11-09T09:33:41Z', admittedAt: '2026-11-09T09:33:42Z', runId: ID['run.T2'], phase: 'completed',
      result: { runState: 'completed', startedAt: '2026-11-09T09:33:42Z', endedAt: '2026-11-09T09:34:20Z', readAt: '2026-11-09T09:34:21Z', digest: D['T2.answer'], output: ov3Out('binding-explanation.v1', 2) },
      answer: { kind: 'explanation', explanation: 'EX1' } }),
    T3: turn({ turnId: ID.T3, kind: 'action', act: 'fixture-test', candidateRevision: 8, candidateDigest: D['C1.r8'],
      action: { capabilityId: 'run-candidate-fixtures', name: 'Run a candidate on its fixtures', payload: [{ name: 'candidateDigest', value: D['C1.r8'] }, { name: 'fixtures', value: 'declared' }, { name: 'composition', value: ID.C1 }] },
      createdAt: '2026-11-09T09:41:00Z', approvedAt: '2026-11-09T09:41:22Z', admittedAt: '2026-11-09T09:41:22Z', runId: ID['run.FX1'], phase: 'completed', run: 'FX1' }),
    T4: turn({ turnId: ID.T4, kind: 'action', act: 'propose-admission', candidateRevision: 9, candidateDigest: D['C1.r9'],
      action: { capabilityId: 'plan-assembly-admission', name: 'Plan an assembly’s admission', payload: [{ name: 'candidateDigest', value: D['C1.r9'] }, { name: 'checkDigest', value: D.K6 }, { name: 'assemblyName', value: 'Executive financial position' }] },
      createdAt: '2026-11-10T16:02:00Z', approvedAt: '2026-11-10T16:02:40Z', admittedAt: '2026-11-10T16:02:40Z', runId: ID['run.PM1'], phase: 'completed', run: 'PM1' }),
    T7: turn({ turnId: ID.T7, kind: 'action', act: 'approve-plan', candidateRevision: 9, candidateDigest: D['C1.r9'],
      action: { capabilityId: 'approve-flight-plan', name: 'Approve a flight plan', payload: [{ name: 'planDigest', value: D['PM1.plan'] }, { name: 'statement', value: 'I reviewed plan revision 1 for the assembly Executive financial position, and I approve it.' }] },
      createdAt: '2026-11-10T16:04:20Z', approvedAt: '2026-11-10T16:09:30Z', admittedAt: '2026-11-10T16:09:30Z', phase: 'completed', run: 'PM1' }),
    // Variants (screen 26): an answer in prose, and one that names the proposal contract and violates it.
    T5: turn({ turnId: ID.T5, kind: 'ask', instruction: 'Tidy this up.', candidateRevision: 8, candidateDigest: D['C1.r8'],
      createdAt: '2026-11-09T09:37:10Z', approvedAt: '2026-11-09T09:37:18Z', admittedAt: '2026-11-09T09:37:19Z', runId: ID['run.T5'], phase: 'completed',
      result: { runState: 'completed', startedAt: '2026-11-09T09:37:19Z', endedAt: '2026-11-09T09:37:46Z', readAt: '2026-11-09T09:37:47Z', digest: D['T5.answer'], output: ov3Out(undefined, 2) },
      answer: { kind: 'prose', text: 'The composition already reads left to right: the statements and the fundamentals feed the normalizer, and its position feeds the analysis.\n\nTwo things would make it easier to read:\n\n- Put the two sources in one column, so it is clear they run side by side.\n- Leave room on the right for a scoring capability, if you plan one.\n\nI haven’t proposed a change, because nothing about the meaning needs one.' } }),
    T6: turn({ turnId: ID.T6, kind: 'ask', instruction: 'Add the score after the analysis.', candidateRevision: 8, candidateDigest: D['C1.r8'],
      createdAt: '2026-11-09T09:38:20Z', approvedAt: '2026-11-09T09:38:26Z', admittedAt: '2026-11-09T09:38:27Z', runId: ID['run.T6'], phase: 'completed',
      result: { runState: 'completed', startedAt: '2026-11-09T09:38:27Z', endedAt: '2026-11-09T09:39:02Z', readAt: '2026-11-09T09:39:03Z', digest: D['T6.answer'], output: ov3Out('composition-change-proposal.v1', 3) },
      answer: { kind: 'not-a-proposal', violation: { pointer: '/meaning/0/x', expected: 'no position in a meaning operation', actual: 'a number' },
        record: { contractId: 'composition-change-proposal.v1', candidateDigest: D['C1.r8'], author: 'OV3', summary: 'Place score-financial-performance after the analysis.',
          layout: [], meaning: [{ op: 'place', card: 'c5', capabilityId: 'score-financial-performance', namespaceId: NS, x: 49, y: 9 }] } } }),
  };

  /* ================================================================ assemblies */
  const A1 = { id: ID.A1, name: 'Executive financial position', revision: 1, digest: D['A1.r1'], graphIdentity: D['A1.graph'], admittedAt: '2026-11-10T16:19:40Z',
    admittedFrom: { composition: ID.C1, revision: 9, digest: D['C1.r9'] },
    readBy: ME.principalId, readByName: ME.name, readAt: '2026-11-12T10:05:00Z', answerDigest: D['A1.read'],
    circuits: ['c1', 'c4', 'c2', 'c3'], bindings: ['b1', 'b3', 'b4'], derived: [ID.C4] };
  const assemblies = {
    A1,
    reads: {
      'not-published': { state: 'not-published' },
      none: { state: 'none', readAt: '2026-11-09T09:10:31Z' },
      ok: { state: 'ok', readAt: '2026-11-12T10:05:00Z', items: ['A1'] },
      'sign-in': { state: 'sign-in' },
    },
  };

  /* ============================================================ compositions */
  const compositions = {
    C1: { id: ID.C1, title: 'Executive financial position', createdAt: '2026-11-09T09:10:12Z', conversationId: ID['conv.C1'], cards: C1cards, bindings: C1bindings, revisions: C1rev, layouts: C1lay },
    // Two more of the person's compositions, for the list (screen 1), made before the story.
    C2: { id: ID.C2, title: 'Report delivery', createdAt: '2026-11-05T13:40:02Z', conversationId: ID['conv.C2'],
      cards: {
        c1: card('c1', 'generate-executive-financial-report', { at: '2026-11-05T13:40:40Z', answer: D['read.gen'] }),
        c2: card('c2', 'deliver-financial-report', { at: '2026-11-05T13:41:15Z', answer: D['read.del'] }),
      },
      bindings: { b1: bind('b1', end('c1', 'OUTCOME', 'executive-financial-report.v1'), end('c2', 'INPUT', 'worker-message.v1')) },
      revisions: [
        { revision: 0, digest: D['C2.r1'], at: '2026-11-05T13:40:02Z', by: 'edit', intent: 'new', cards: [], bindings: [] },
        { revision: 1, digest: D['C2.r1'], at: '2026-11-05T13:41:16Z', by: 'edit', intent: 'place', subject: 'c2', cards: ['c1', 'c2'], bindings: [] },
        { revision: 2, digest: D['C2.r2'], at: '2026-11-05T13:42:30Z', by: 'edit', intent: 'bind', subject: 'b1', cards: ['c1', 'c2'], bindings: ['b1'] },
      ],
      layouts: [{ revision: 2, at: '2026-11-05T13:41:16Z', positions: { c1: [1, 2], c2: [17, 2] }, expanded: [] }] },
    C3: { id: ID.C3, title: 'Statements and fundamentals', createdAt: '2026-11-06T08:55:40Z',
      cards: {
        c1: card('c1', 'read-yahoo-financial-statements', { at: '2026-11-06T08:56:10Z', answer: D['read.c1'] }),
        c2: card('c2', 'fetch-financial-fundamentals', { at: '2026-11-06T08:56:44Z', answer: D['read.c4'] }),
      },
      bindings: {},
      revisions: [
        { revision: 0, digest: D['C3.r1'], at: '2026-11-06T08:55:40Z', by: 'edit', intent: 'new', cards: [], bindings: [] },
        { revision: 2, digest: D['C3.r2'], at: '2026-11-06T08:56:45Z', by: 'edit', intent: 'place', subject: 'c2', cards: ['c1', 'c2'], bindings: [] },
      ],
      layouts: [{ revision: 2, at: '2026-11-06T08:56:45Z', positions: { c1: [1, 2], c2: [1, 12] }, expanded: [] }] },
    // Thursday: derived from the assembly's revision 1 (CC11), adds the score from c2 and re-pins the analysis.
    C4: { id: ID.C4, title: 'Executive financial position, with a score', createdAt: '2026-11-12T10:06:12Z',
      basis: { assemblyId: ID.A1, name: 'Executive financial position', revision: 1, digest: D['A1.r1'], readBy: ME.principalId, readAt: '2026-11-12T10:05:00Z' },
      cards: {
        c1: C1cards.c1, c4: C1cards.c4, c2: C1cards['c2@r9'], c3: C1cards.c3,
        'c3@r3': card('c3', 'analyze-financial-position', { at: '2026-11-12T10:09:01Z', answer: D['read.c3.newer'] }, D['analyze.newer']),
        c5: card('c5', 'score-financial-performance', { at: '2026-11-12T10:07:29Z', answer: D['read.c5'] }),
      },
      bindings: { b1: C1bindings.b1, b3: C1bindings.b3, b4: C1bindings.b4, b6: bind('b6', end('c2', 'OUTCOME', 'financial-position-inputs.v1'), end('c5', 'INPUT', 'financial-position-inputs.v1')) },
      revisions: [
        { revision: 0, digest: D['C1.r9'], at: '2026-11-12T10:06:12Z', by: 'edit', intent: 'derive', ref: { assembly: ID.A1, revision: 1 }, cards: ['c1', 'c4', 'c2', 'c3'], bindings: ['b1', 'b3', 'b4'] },
        { revision: 1, digest: D['C4.r1'], at: '2026-11-12T10:07:30Z', by: 'edit', intent: 'place', subject: 'c5', cards: ['c1', 'c4', 'c2', 'c3', 'c5'], bindings: ['b1', 'b3', 'b4'] },
        { revision: 2, digest: D['C4.r2'], at: '2026-11-12T10:08:15Z', by: 'edit', intent: 'bind', subject: 'b6', cards: ['c1', 'c4', 'c2', 'c3', 'c5'], bindings: ['b1', 'b3', 'b4', 'b6'] },
        { revision: 3, digest: D['C4.r3'], at: '2026-11-12T10:09:02Z', by: 'edit', intent: 'repin', subject: 'c3', pins: { c3: 'c3@r3' }, cards: ['c1', 'c4', 'c2', 'c3', 'c5'], bindings: ['b1', 'b3', 'b4', 'b6'] },
      ],
      layouts: [
        { revision: 0, at: '2026-11-12T10:06:12Z', positions: { c1: [1, 1], c4: [1, 12], c2: [17, 4], c3: [33, 9] }, expanded: [] },
        { revision: 1, at: '2026-11-12T10:07:30Z', positions: { c1: [1, 1], c4: [1, 12], c2: [17, 4], c3: [33, 12], c5: [33, 1] }, expanded: [] },
      ] },
  };
  // C2's check: a binding refused for authority (screen 8's variant), with no remedy named.
  const checkC2 = { id: 'KA', candidateDigest: D['C2.r2'], candidateRevision: 2, ...who, readAt: '2026-11-05T13:42:51Z', answerDigest: D.KA,
    answer: { candidateDigest: D['C2.r2'], admissible: false,
      bindings: [{ id: 'b1', holds: false, findings: [bf('b1', 'AUTHORITY_NOT_HELD', 'AUTHORITY', ['generate-executive-financial-report', 'executive-financial-report.v1'], ['deliver-financial-report', 'worker-message.v1'],
        'deliver-financial-report takes only routed worker messages.',
        'deliver-financial-report is a worker flight capability. A worker message reaches it only by the estate’s routing, so no composition may bind into it under your principal.')] }],
      findings: [cf('BINDINGS_NOT_HOLDING', 'One binding does not hold.', ['b1'])] } };
  const checkC4 = { id: 'K7', candidateDigest: D['C4.r3'], candidateRevision: 3, ...who, readAt: '2026-11-12T10:09:30Z', answerDigest: D.K7,
    answer: { candidateDigest: D['C4.r3'], admissible: true,
      bindings: ['b1', 'b3', 'b4'].map((b) => ({ id: b, holds: true, findings: [clone(F[b])] })).concat([{ id: 'b6', holds: true, findings: [bf('b6', 'CONTRACT_ACCEPTED', 'CONTRACT', ['normalize-financial-position', 'financial-position-inputs.v1'], ['score-financial-performance', 'financial-position-inputs.v1'], 'The score takes the normalized position.', 'score-financial-performance declares financial-position-inputs.v1 as an input, and normalize-financial-position declares it as an outcome.')] }]),
      findings: [cf('INPUTS_EXPOSED', 'Two inputs are bound to nothing; an assembly would take them as its own.', ['c1 ticker-request.v1', 'c4 ticker-request.v1'])],
      graph: { identity: D['C4.graph'] } } };
  checks.KA = checkC2;
  checks.K7 = checkC4;
  /** Which checks were kept for which composition (each names the candidate revision it judged). */
  const CHECKS_OF = { C1: ['K1', 'K2', 'K3', 'K4', 'K5', 'K6'], C2: ['KA'], C3: [], C4: ['K7'] };

  /* ======================================================== the builders */
  /**
   * One composition at a moment, as stored (workbench/composition v1): the candidate (its revision, digest, cards and
   * bindings), the layout apart (its own revision, a position per card, the expanded cards) and the check kept.
   * @param {string} key C1..C4 @param {{revision?: number, layout?: number, check?: string|null}} [at]
   *   revision: the candidate's (default: the latest); layout: the layout's (default: the latest made at or before the
   *   candidate's revision); check: a check id kept with it, or null for none (default: the latest check judged for this
   *   revision or an earlier one, so pass check: 'K3' at revision 7 to draw K3 as stale).
   */
  function composition(key, at = {}) {
    const c = compositions[key];
    if (!c) throw new Error(`No composition ${key}`);
    const rev = at.revision === undefined ? c.revisions[c.revisions.length - 1] : c.revisions.find((r) => r.revision === at.revision);
    if (!rev) throw new Error(`${key} has no revision ${at.revision}`);
    const lay = at.layout === undefined
      ? c.layouts.filter((l) => l.at <= rev.at).pop() || c.layouts[0]
      : c.layouts.find((l) => l.revision === at.layout);
    if (!lay) throw new Error(`${key} has no layout revision ${at.layout}`);
    const pins = Object.assign({}, ...c.revisions.filter((r) => r.revision <= rev.revision && r.pins).map((r) => r.pins));
    let checkId = at.check;
    if (checkId === undefined) {
      const own = (CHECKS_OF[key] || []).map((k) => checks[k]).filter((k) => k.candidateRevision <= rev.revision);
      checkId = own.length ? own[own.length - 1].id : null;
    }
    const doc = {
      id: c.id, principalId: ME.principalId, title: c.title, createdAt: c.createdAt, updatedAt: [rev.at, lay ? lay.at : rev.at].sort().pop(),
      ...(c.conversationId ? { conversationId: c.conversationId } : {}),
      candidate: {
        revision: rev.revision, digest: rev.digest,
        ...(c.basis ? { basis: clone(c.basis) } : {}),
        cards: rev.cards.map((id) => clone(c.cards[pins[id] || id])),
        bindings: rev.bindings.map((id) => clone(c.bindings[id])),
      },
      layout: {
        revision: lay.revision,
        positions: rev.cards.filter((id) => lay.positions[id]).map((id) => ({ card: id, x: lay.positions[id][0], y: lay.positions[id][1] })),
        expanded: lay.expanded.filter((id) => rev.cards.includes(id)),
      },
    };
    if (checkId) doc.check = clone(checks[checkId]);
    return doc;
  }
  /**
   * Screen 21's variant: a candidate too large to send (CD9). C1 at r8 with nine more cards (x0 to x8, copies of its own
   * four, sample), so CC.composeObjective(oversized(), instruction) answers over the 4,000-character bound by its own count.
   */
  function oversized() {
    const doc = composition('C1', { revision: 8 });
    for (let i = 0; i < 9; i++) {
      const src = doc.candidate.cards[i % 4];
      doc.candidate.cards.push({ ...clone(src), id: `x${i}` });
      doc.layout.positions.push({ card: `x${i}`, x: 49 + 16 * Math.floor(i / 3), y: 1 + 10 * (i % 3) });
    }
    doc.candidate.digest = 'sha256:5f0e86d1b7c2a4e93f68d0b1c95a7e24d3f8b6a01c9e4d72b5a3f6e08c1d29b4';
    doc.candidate.revision = 18;
    delete doc.check;
    return doc;
  }
  /** A composition's revisions, newest first (workbench/composition-revision v1). */
  const trail = (key) => compositions[key].revisions.map((r) => ({ compositionId: compositions[key].id, revision: r.revision, digest: r.digest, at: r.at, by: r.by, intent: r.intent, ...(r.subject ? { subject: r.subject } : {}), ...(r.ref ? { ref: clone(r.ref) } : {}) })).reverse();
  /** A layout's history, newest first. */
  const layoutTrail = (key) => compositions[key].layouts.map((l) => ({ revision: l.revision, at: l.at, intent: l.intent || 'place', ...(l.subject ? { subject: l.subject } : {}), ...(l.ref ? { ref: clone(l.ref) } : {}) })).reverse();

  /** The person's compositions as the list shows them (screen 1), at a moment. */
  const lists = {
    start: ['C3', 'C2'],
    after: ['C4', 'C1', 'C3', 'C2'],
    none: [],
  };

  /* ===================================================================== views */
  // How the estate's and OV3's records look: data, edited on the Views tab (W10). The labels and tones of every code a
  // record carries live here, never in core.js or a screen. (The frame draws its three facts above any of these.)
  const views = {
    'candidate-binding-finding.v1': { contractId: 'candidate-binding-finding.v1', name: 'Binding finding', revision: 2, state: 'published',
      outcomeStatus: { pointer: '/code', map: 'codes' },
      blocks: [
        { primitive: 'headline', kicker: 'Binding finding', title: { pointer: '/summary', as: 'text' }, status: { pointer: '/about', as: 'code', map: 'about' } },
        { primitive: 'facts', rows: [
          { label: 'Offered', value: { pointer: '/offered/contractId', as: 'id' } },
          { label: 'By', value: { pointer: '/offered/capabilityId', as: 'id' } },
          { label: 'Taken', value: { pointer: '/accepted/contractId', as: 'id' } },
          { label: 'By', value: { pointer: '/accepted/capabilityId', as: 'id' } },
        ] },
        { primitive: 'markdown', label: 'The estate’s reason', value: { pointer: '/reason', as: 'text' } },
      ],
      omitted: [
        { pointer: '/binding', reason: 'The frame names the binding' },
        { pointer: '/offered/role', reason: 'Drawn by the canvas' },
        { pointer: '/accepted/role', reason: 'Drawn by the canvas' },
        { pointer: '/remedies', reason: 'Listed by the frame, each with Apply' },
      ],
      maps: {
        codes: { CONTRACT_ACCEPTED: { label: 'Contract accepted', tone: 'positive' }, CONTRACT_NOT_ACCEPTED: { label: 'Contract not accepted', tone: 'negative' }, AUTHORITY_NOT_HELD: { label: 'Authority not held', tone: 'negative' } },
        about: { CONTRACT: { label: 'About a contract', tone: 'neutral' }, AUTHORITY: { label: 'About authority', tone: 'neutral' } },
        remedies: { EXISTING_CAPABILITY: { label: 'An existing capability', tone: 'neutral' }, MISSING_RELATIONSHIP: { label: 'A missing contract relationship', tone: 'neutral' } },
      } },
    'candidate-finding.v1': { contractId: 'candidate-finding.v1', name: 'Candidate finding', revision: 1, state: 'published',
      outcomeStatus: { pointer: '/code', map: 'codes' },
      blocks: [
        { primitive: 'headline', kicker: 'About the whole candidate', title: { pointer: '/summary', as: 'text' } },
        { primitive: 'list', label: 'Concerns', items: { pointer: '/subjects' }, style: 'chips' },
      ],
      omitted: [],
      maps: { codes: {
        DISCONNECTED_CIRCUIT: { label: 'Disconnected', tone: 'caution' }, BINDINGS_NOT_HOLDING: { label: 'Bindings not holding', tone: 'negative' }, INPUTS_EXPOSED: { label: 'Inputs exposed', tone: 'neutral' },
      } } },
    'candidate-fixture-result.v1': { contractId: 'candidate-fixture-result.v1', name: 'Fixture result', revision: 1, state: 'published',
      outcomeStatus: { pointer: '/status', map: 'statuses' },
      blocks: [
        { primitive: 'headline', kicker: 'Fixture test', title: { pointer: '/summary', as: 'text' } },
        { primitive: 'callout', when: { pointer: '/status', equals: 'FIXTURES_FAILED' }, tone: 'negative', text: 'A fixture failed. The run used declared fixtures only; nothing in the estate changed.' },
        { primitive: 'table', label: 'Each capability, on its fixture', rows: { pointer: '/results' }, columns: [
          { label: 'Capability', value: { pointer: '/capabilityId', as: 'id' } },
          { label: 'Fixture', value: { pointer: '/fixture', as: 'id' } },
          { label: 'Expected', value: { pointer: '/expected', as: 'code', map: 'variants' } },
          { label: 'Answered', value: { pointer: '/answered', as: 'code', map: 'variants' } },
          { label: 'Verdict', value: { pointer: '/verdict', as: 'code', map: 'verdicts' } },
        ] },
        { primitive: 'markdown', label: 'Why', value: { pointer: '/reason', as: 'text', optional: true, absence: 'No reason given' } },
        { primitive: 'evidence', label: 'Held to', items: [{ label: 'Candidate', value: { pointer: '/candidateDigest', as: 'digest' } }, { label: 'Fixture set', value: { pointer: '/fixtureSet', as: 'digest' } }] },
      ],
      omitted: [{ pointer: '/results/0/card', reason: 'Drawn on the canvas' }, { pointer: '/results/1/card', reason: 'Drawn on the canvas' }, { pointer: '/results/2/card', reason: 'Drawn on the canvas' }, { pointer: '/results/3/card', reason: 'Drawn on the canvas' }],
      maps: {
        statuses: { FIXTURES_PASSED: { label: 'All fixtures passed', tone: 'positive' }, FIXTURES_FAILED: { label: 'A fixture failed', tone: 'negative' } },
        verdicts: { FIXTURE_PASSED: { label: 'Passed', tone: 'positive' }, FIXTURE_FAILED: { label: 'Failed', tone: 'negative' }, FIXTURE_NOT_RUN: { label: 'Not run', tone: 'neutral' } },
        variants: { STATEMENTS_READ: { label: 'Statements read', tone: 'neutral' }, FETCHED: { label: 'Fetched', tone: 'neutral' }, NORMALIZED: { label: 'Normalized', tone: 'neutral' }, VALIDATED: { label: 'Validated', tone: 'neutral' }, REFUSED: { label: 'Refused', tone: 'caution' } },
      } },
    'binding-explanation.v1': { contractId: 'binding-explanation.v1', name: 'Binding explanation', revision: 1, state: 'published',
      blocks: [
        { primitive: 'headline', kicker: 'Explanation', title: { pointer: '/question', as: 'text' } },
        { primitive: 'facts', rows: [{ label: 'From', value: { pointer: '/from', as: 'id' } }, { label: 'To', value: { pointer: '/to', as: 'id' } }, { label: 'Binding', value: { pointer: '/binding', as: 'id' } }] },
        { primitive: 'markdown', value: { pointer: '/explanation', as: 'text' } },
        { primitive: 'markdown', label: 'What OV3 suggests', value: { pointer: '/suggestion', as: 'text' } },
      ],
      omitted: [], maps: {} },
    'candidate-projection.v1': { contractId: 'candidate-projection.v1', name: 'Projection', revision: 1, state: 'published',
      blocks: [
        { primitive: 'facts', label: 'Projected for', rows: [{ label: 'Candidate', value: { pointer: '/candidateDigest', as: 'digest' } }, { label: 'Revision', value: { pointer: '/candidateRevision', as: 'integer' } }] },
        { primitive: 'table', label: 'Steps', rows: { pointer: '/steps' }, columns: [{ label: 'Order', value: { pointer: '/order', as: 'integer' } }, { label: 'Kind', value: { pointer: '/kind', as: 'code', map: 'kinds' } }] },
      ],
      omitted: [{ pointer: '/id', reason: 'The frame names it' }, { pointer: '/readBy', reason: 'Drawn by the frame' }, { pointer: '/readByName', reason: 'Drawn by the frame' }, { pointer: '/readAt', reason: 'Drawn by the frame' }, { pointer: '/answerDigest', reason: 'Drawn by the frame' }],
      maps: { kinds: { SEQUENTIAL: { label: 'In order', tone: 'neutral' }, PARALLEL: { label: 'Side by side', tone: 'neutral' }, CONVERGE: { label: 'Converges', tone: 'neutral' } } } },
    'record-flight-plan-result.v1': { contractId: 'record-flight-plan-result.v1', name: 'Flight plan recorded', revision: 1, state: 'published',
      outcomeStatus: { pointer: '/status', map: 'statuses' },
      blocks: [{ primitive: 'facts', rows: [{ label: 'Plan revision', value: { pointer: '/planRevision', as: 'integer' } }, { label: 'Plan digest', value: { pointer: '/planDigest', as: 'digest' } }, { label: 'Saved', value: { pointer: '/savedAt', as: 'date-time' } }] }],
      omitted: [], maps: { statuses: { RECORDED: { label: 'Recorded', tone: 'positive' }, FAILED: { label: 'Not recorded', tone: 'negative' } } } },
    'flight-review.v1': { contractId: 'flight-review.v1', name: 'Flight review', revision: 1, state: 'published',
      outcomeStatus: { pointer: '/verdict', map: 'verdicts' },
      blocks: [{ primitive: 'facts', rows: [{ label: 'Plan digest', value: { pointer: '/planDigest', as: 'digest' } }] }, { primitive: 'table', label: 'Findings', rows: { pointer: '/findings' }, columns: [{ label: 'Code', value: { pointer: '/code', as: 'code', map: 'codes' } }, { label: 'Detail', value: { pointer: '/detail', as: 'text' } }] }],
      omitted: [], maps: { verdicts: { CONFORMANT: { label: 'Conformant', tone: 'positive' }, NOT_CONFORMANT: { label: 'Not conformant', tone: 'negative' } }, codes: {} } },
    'flight-plan-approval-result.v1': { contractId: 'flight-plan-approval-result.v1', name: 'Flight plan approval', revision: 1, state: 'published',
      outcomeStatus: { pointer: '/clearance', map: 'clearance' },
      blocks: [{ primitive: 'facts', rows: [{ label: 'Plan revision', value: { pointer: '/planRevision', as: 'integer' } }, { label: 'Plan digest', value: { pointer: '/planDigest', as: 'digest' } }, { label: 'Approved by', value: { pointer: '/approvedBy', as: 'principal' } }] }, { primitive: 'markdown', label: 'In the owner’s words', value: { pointer: '/statement', as: 'text' } }],
      omitted: [{ pointer: '/missing', reason: 'Empty when cleared' }], maps: { clearance: { CLEARED: { label: 'Cleared', tone: 'positive' }, NOT_CLEARED: { label: 'Not cleared', tone: 'caution' } } } },
    'flight-execution.v1': { contractId: 'flight-execution.v1', name: 'Flight execution', revision: 1, state: 'published',
      outcomeStatus: { pointer: '/status', map: 'statuses' },
      blocks: [{ primitive: 'table', label: 'Steps flown', rows: { pointer: '/steps' }, columns: [{ label: 'Step', value: { pointer: '/step', as: 'id' } }, { label: 'Status', value: { pointer: '/status', as: 'code', map: 'steps' } }] }],
      omitted: [], maps: { statuses: { COMPLETE: { label: 'Complete', tone: 'positive' }, DEVIATED: { label: 'Deviated', tone: 'caution' }, NOT_CLEARED: { label: 'Not cleared', tone: 'negative' }, PLAN_NOT_CURRENT: { label: 'Plan not current', tone: 'negative' } }, steps: { PASSED: { label: 'Passed', tone: 'positive' }, FAILED: { label: 'Failed', tone: 'negative' }, NOT_RUN: { label: 'Not run', tone: 'neutral' } } } },
    'flight-closure.v1': { contractId: 'flight-closure.v1', name: 'Flight closure', revision: 1, state: 'published',
      outcomeStatus: { pointer: '/verdict', map: 'verdicts' },
      blocks: [{ primitive: 'table', label: 'Obligations', rows: { pointer: '/obligations' }, columns: [{ label: 'Obligation', value: { pointer: '/obligation', as: 'text' } }, { label: 'State', value: { pointer: '/state', as: 'code', map: 'states' } }] }],
      omitted: [], maps: { verdicts: { PROMISE_CLOSED: { label: 'Promise closed', tone: 'positive' }, PROMISE_NOT_CLOSED: { label: 'Promise not closed', tone: 'negative' }, NOT_FLOWN: { label: 'Not flown', tone: 'caution' }, PROMISE_NOT_FOUND: { label: 'Promise not found', tone: 'negative' } }, states: { CLOSED: { label: 'Closed', tone: 'positive' }, FAILED: { label: 'Failed', tone: 'negative' }, OPEN: { label: 'Open', tone: 'caution' } } } },
  };

  /* ================================================================== variants */
  // Records the screens' other states draw (6.2's variants, 6.4's absences).
  const variants = {
    breakGlass: { principalId: '00000000-0000-4000-8000-000000000000', name: 'admin', kind: 'basic' },
    refusals: { fixture: { status: 403, code: 'RUN_NOT_PERMITTED' }, admission: { status: 403, code: 'ADMISSION_NOT_AUTHORIZED' } },
    uncertainStep: { key: 'fly', capabilityId: 'fly-flight-plan', state: 'unknown', at: '2026-11-10T16:12:00Z', uncertain: { reason: 'timeout' } },
    // A finding that is not current: K3 (for r6) kept while the candidate is at r7 (09:32:05 to 09:32:40).
    staleCheck: 'K3',
  };

  /* ======================================================== CC_DATA.extend */
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  function merge(into, from) {
    for (const [k, v] of Object.entries(from)) {
      if (isObj(v) && isObj(into[k])) merge(into[k], v);
      else into[k] = v;
    }
    return into;
  }

  /* ==================================================================== panels */
  // Every panel and sidebar the screens draw, resized, hidden and brought back by the one splitter the designs share
  // (designs/circuit-maintenance/js/splitter.js; each entry holds its contracts/panels.draft.schema.json).
  const panels = {
    key: 'capability-composer:panels',
    words: { handle: 'Drag to resize the {panel}; double click or Enter hides it', collapsed: 'Hidden' },
    list: [
      { id: 'sidebar', selector: '.wb-side', edge: 'right', variable: '--side-w', min: 200, max: 480, size: 276 },
      { id: 'catalogue', selector: '.wb-cc-cat', edge: 'right', variable: '--cc-cat-w', min: 220, max: 560, size: 316 },
      { id: 'inspector', selector: '.wb-cc-insp', edge: 'left', variable: '--cc-insp-w', min: 240, max: 640, size: 332 },
      { id: 'ov3', selector: '.wb-cc-ov3', edge: 'left', variable: '--cc-ov3-w', min: 260, max: 680, size: 376 },
      { id: 'promotion', selector: '.wb-pm-aside', edge: 'left', variable: '--cc-pm-w', min: 240, max: 560, size: 316 },
    ],
  };

  const DATA = {
    panels,
    me: ME, ns: NS, D, ID, policy, copy, declarations, circuits, catalog, compositions, checks, projections, proposals,
    explanations, runs, turns, assemblies, views, variants, lists, base: BASE,
    composition, trail, layoutTrail, declared, clone, oversized,
    /** Deep merge records into CC_DATA (objects merge member by member; arrays and values replace). */
    extend(obj) { return merge(DATA, obj); },
  };
  window.CC_DATA = DATA;
})();

// ==================================================================== compose screens' records (js/screens/compose.js)
// Sample records for screens 4-9 (owner: the compose screen agent; CC_DATA.extend): place, inspect-capability, connect,
// binding-holds, binding-fails, inspect-binding.
// The story's records are all in js/data.js already (C1 at r1 to r9, C2, the checks K1, K2, K4 and KA, the catalog reads
// mon, tue and drift). What these screens add is the frame's own words (src/content/workbench-compose.json in a build):
// none names a capability, a contract, a finding's code or a contract role (CC14); those come from the reads, the kept
// answers and the records' views.
(() => {
  'use strict';
  CC_DATA.extend({
    copy: {
      place: {
        placed: 'Placed {name} as {card}.',
        reading: 'Reading the declaration of {card}',
        readingText: 'Its declared name, exact revision, inputs, products and outcome variants come from the estate’s answer to your read. Nothing on the card is guessed meanwhile.',
        resolved: 'Resolved',
        anatomy: 'Anatomy of a card · design note',
        parts: {
          name: ['Declared name', 'as the catalog answers it; its id when none is declared'],
          id: ['Capability id', 'in its namespace'],
          revision: ['Exact revision', 'the definition digest it pins · scenarios · whether it is current'],
          inputs: ['Inputs', 'what it takes, each with its contract: a ring on its left side'],
          products: ['Products', 'what it produces, each with its contract: a disc on its right side'],
          variants: ['Outcome variants', 'as declared · “+1 declared” is a contract in another role'],
        },
        caption: 'Every word on the card is the estate’s answer to your read of {time}.',
        sample: 'Sample data: capability ids and digests are real, the rest is invented.',
      },
      keys: {
        label: 'Keyboard', focus: 'Focus on {card}', inspect: 'Inspect', along: 'Card to card', menu: 'Its menu',
        remove: 'Remove, with Undo', cancel: 'Cancel', choose: 'Choose', bind: 'Bind', close: 'Close',
        undoNote: 'An edit like any other: Undo brings it back, and the trail keeps it.',
      },
      cardInspector: {
        kicker: 'Card {card}',
        pins: 'pins',
        read: 'Read {time} · {who}',
        answer: 'answer',
        declared: 'Intent, as declared',
        promise: 'Promise',
        more: 'Show all', less: 'Show less',
        story: 'User story',
        storyNone: 'No user story is declared.',
        namespace: 'Namespace',
        id: 'Capability id',
        contracts: 'Contracts by role',
        contractsNote: 'As your read answered them. Which roles are inputs and which are products is policy.',
        others: 'In another role',
        othersNote: 'Declared by the capability; drawn as neither an input nor a product.',
        connect: 'Connect…',
        scenarios: 'Scenarios',
        given: 'Given', when: 'When', then: 'Then',
        scenariosKept: '{count} declared. Their words can’t be read now.',
        variants: 'Outcome variants',
        meaningKept: 'Its declared meaning can’t be read now.',
        expand: 'Expand its circuit in place',
        keptTitle: 'Shown as the card kept it',
        kept: {
          gone: 'Its identity, the revision it pins, its contracts as answered and its outcome codes, as kept when it was placed. Its promise, user story, scenarios and outcome meanings are no longer in the catalog’s answer.',
          unreadable: 'Its identity, the revision it pins, its contracts as answered and its outcome codes, as kept when it was placed. Its promise, user story, scenarios and outcome meanings couldn’t be read just now.',
        },
        newer: 'A newer revision is declared',
        newerText: 'The catalog declares {digest}, declared {declared}. This card keeps the revision it pins until you take the newer one.',
        diff: 'What differs, member by member',
        changed: 'Changed', same: 'The same',
        members: { promise: 'Promise', userStory: 'User story', contracts: 'Contracts by role', scenarios: 'Scenarios', variants: 'Outcome variants' },
        takeNote: 'A change of meaning: the candidate takes a new revision, and its findings go stale until the estate checks it again.',
        taken: 'Took the newer revision of {card}. The candidate is at r{revision}; its findings are stale until the estate checks it again.',
      },
      bindingInspector: {
        title: 'Binding {id}',
        ends: 'Its two ends, as declared',
        from: 'From a product',
        to: 'To an input',
        endsNote: 'Side by side, as declared. The page compares nothing: whether it holds is the estate’s answer.',
        drawn: 'Drawn at r{revision}, {time}',
        byEdit: 'your edit',
        byRemedy: 'your edit: the remedy the estate named for {binding}, applied',
        byProposal: 'your edit: OV3’s proposal applied (its {part} part)',
        turn: 'Its turn',
        none: 'No finding yet',
        notJudged: 'Not judged',
        notPublishedText: 'No check is published to this consumer yet, so every binding stays a claim. Your edits are kept all the same.',
        wholeCount: '{count} about the whole candidate',
        ask: 'Ask OV3 why',
        remove: 'Remove',
        remedyHere: 'Named as a remedy',
        removed: '{binding} removed. The candidate is at r{revision}; its findings are stale until the estate checks it again.',
        applied: 'Remedy applied: the candidate is at r{revision}. {removed} removed, {added} added, by your edit.',
      },
      connect: {
        drag: 'Connecting from {card}’s product',
        dragText: 'Every other card’s input is a target. None is pre-judged. Drop on one to claim a binding; the estate answers about it.',
        pairFrom: 'From {card}’s product',
        pairTo: 'To {card}’s input',
        drop: 'Drop on {card}’s input {contract}',
        dropped: 'Drew {binding}: a claim, not checked yet.',
        droppedTitle: '{binding} is a claim',
        droppedNote: 'Saved as r{revision}. The estate is asked about the candidate as it stands; until it answers, the binding is drawn unchecked.',
        next: 'Next: the estate answers',
        menuTitle: 'Connect from {card}',
        menuKicker: 'From the card’s menu, with no pointer',
        menuLede: 'Pick the product, then the input to offer it to. Bind posts the same form a drop does.',
        step1: 'Its product',
        step2: 'The input to offer it to',
        cancel: 'Cancel',
        formNote: 'The estate answers about the binding once it is drawn. Nothing here judges it.',
      },
    },
  });
})();

// ==================================================================== compose-more screens' records (js/screens/compose-more.js)
// Sample records for screens 10-15 (owner: the compose-more screen agent; CC_DATA.extend): findings, expand, altitudes,
// viewpoints, drift, outline. Two kinds of thing live here, so the screens hold no sample value of their own:
//   copy.*          the frame's own words for these screens (src/content/workbench-compose.json in the build). Every word
//                   about a capability, a contract, a finding or a step is NOT here: it comes from a read, a kept answer or
//                   a view (CC14).
//   composeMore.*   variant records: the circuit read behind an expanded card (the scenario read, as kept: whose read,
//                   when, the answer's digest) and one hypothetical layout revision. Invented, like every record but the
//                   capability ids and definition digests.
(() => {
  'use strict';
  const D = window.CC_DATA;
  const NS = D.ns;
  const ME = D.me;

  /** The scenario read of one capability, as answered (live-scenario-circuit.v1): its identity, scenarios, navigation. */
  const circuitRecord = (capabilityId, digest) => {
    const decl = D.declared(capabilityId, digest);
    const circ = D.circuits[capabilityId];
    return {
      contractId: 'live-scenario-circuit.v1',
      identity: { capabilityId, namespaceId: NS, definitionDigest: decl.definitionDigest },
      scenarios: decl.scenarios.map((s) => ({ id: s.id })),
      navigation: D.clone((circ && circ.navigation) || []),
    };
  };

  D.extend({
    copy: {
      findingsPanel: {
        kicker: 'The last check, as kept',
        kickerStale: 'The last check: stale',
        kickerNone: 'No check is published yet',
        kickerUnchecked: 'Not checked yet',
        checked: 'Checked', judged: 'Judged', answer: 'Answer',
        asItStands: 'as it stands',
        staleFor: 'stale: the candidate is at r{now}',
        staleNote: 'This check was made for r{revision}. The candidate is at r{now}, so each finding below is shown as what it was, never as current. Its remedies are not offered.',
        summary: '{held} of {all} bindings hold',
        summaryOne: '{held} of 1 binding holds',
        whole: 'About the whole candidate',
        wasAdmissible: 'Was admissible at r{revision}', wasNotAdmissible: 'Was not admissible at r{revision}',
        notAnswered: 'Admissibility: not answered',
        graph: 'Graph identity',
        graphNone: 'This answer names no graph identity',
        wholeNone: 'The estate named nothing about the whole candidate.',
        each: 'Each binding',
        departed: 'Judged by this check, no longer on the candidate',
        inspect: 'Inspect the binding',
        notPublishedText: 'Whether a binding holds is the estate’s answer, and it publishes no check to the workbench yet. Until it does, every binding stays a claim, unchecked. The page judges none.',
        uncheckedText: 'The estate has not judged the candidate as it stands. Check now asks it.',
      },
      circuitPanel: {
        title: 'Capability circuit',
        kicker: '{card} · expanded in place',
        altitude: 'One altitude in, drawn in place. The canvas stays at the circuit assembly.',
        layoutNote: 'Expanding is layout: layout r{layout}. The candidate stays r{revision}, {digest}.',
        collapse: 'Collapse',
        deeper: 'Deeper, as its circuit’s navigation answers',
        deeperFrom: 'Input, Event and Outcome still come from its details read.',
        readItem: 'Read this item’s declaration',
        given: 'Given', when: 'when', then: 'then',
        asRead: 'As read',
        details: 'Details read', circuit: 'Circuit read', pins: 'Pins', answer: 'Answer',
        circuitNone: 'Not read: the catalog says its deeper circuits aren’t available.',
        data: 'The circuit read’s data',
        toast: 'Expanded {card} in place. Layout r{layout}; the candidate is unchanged.',
      },
      altitudeBar: {
        label: 'Altitude',
        note: 'How far in. The canvas never invents a level; zoom is only size.',
        sub: {
          domain: 'The domains an assembly takes part in',
          assembly: 'Capabilities connected by bindings: this canvas',
          circuit: 'One capability: Input → Event → Outcome',
          detailed: 'Its scenario network, as its circuit answers',
        },
        from: { domain: 'Not published', assembly: 'This composition', circuit: 'From its details read', detailed: 'From its circuit read' },
        here: 'Here',
        inCard: 'In {card}',
        back: 'Back to the circuit assembly',
        backNote: 'The way back',
        domainNone: 'Not published: the estate publishes no read of circuit domains to this consumer yet. The canvas draws no level of its own.',
        domainPlate: 'Not published: no read of circuit domains is published to this consumer yet.',
        dimmed: 'The rest of the assembly stays in place, dimmed.',
      },
      viewpointBar: {
        label: 'Viewpoint',
        note: 'A viewpoint changes what is drawn, never the candidate.',
        same: 'The same in every viewpoint',
        what: {
          capabilities: 'Each card’s capability: its declared name, id and revision.',
          contracts: 'The contracts each card takes and produces, and the claim each binding makes.',
          providers: 'The provider behind each capability, as the estate declares it.',
          workflow: 'The order the estate declares for the assembly.',
          orchestration: 'How the estate declares the assembly is run.',
        },
      },
      driftPanel: {
        title: 'What the catalog says now',
        kicker: 'Catalog read {time} · {who}',
        intro: 'Each card pins the revision it was placed at. The catalog read now says:',
        pins: 'Pins', declares: 'Declared now', lastRead: 'Last read',
        declaredAt: 'declared {time}', readAt: 'read {time}',
        take: 'Take the newer revision',
        takeNote: 'Taking it is your edit: the candidate goes to a new revision, so every finding of r{revision} goes stale until the estate checks again.',
        goneText: 'The catalog read lists no {id}. The card stays as last read; only you remove it.',
        unreadableText: 'Its declaration couldn’t be read just now. What was last read is shown as last read.',
        readAgain: 'Read again', readNote: 'A read: it runs nothing',
        inspect: 'Inspect',
        remove: 'Remove the card',
        bindings: 'Its bindings',
        current: '{count} cards current', currentOne: '1 card current',
        allCurrent: 'Every card pins the revision the catalog declares now.',
        staleTitle: 'The findings this makes stale',
        staleNow: 'Nothing about the candidate has changed, so the last check is still for r{revision}, as it stands. Taking a newer revision or removing a card changes the candidate: then every finding of r{revision} is stale until the estate checks again.',
        touches: 'Each touches a card the estate moved',
        staleTaken: 'You took the newer revision of {card}: the candidate is at r{now}. Every finding of r{revision} is stale, shown as what it was, until the estate checks r{now}.',
        checkedAgain: 'The estate checked r{now}: every finding is for the candidate as it stands.',
        toastTaken: '{card} now pins {digest}: candidate r{now}, and its findings are stale until checked.',
      },
      outlineForm: {
        title: 'The outline',
        note: 'The same composition as a list, with the forms that place, bind and remove. It works without a script, and a screen reader reads it as the canvas’s accessible form: the canvas names itself and points here.',
        back: 'Back to the canvas',
        keysTitle: 'Keyboard, on the canvas',
        keys: [
          [['↑', '↓', '←', '→'], 'Focus moves card to card along the bindings'],
          [['Enter'], 'Opens the focused card in the inspector'],
          [['Delete'], 'Removes the focused card, with Undo'],
          [['Ctrl', 'Z'], 'Undo'],
          [['Ctrl', 'Shift', 'Z'], 'Redo'],
          [['Esc'], 'Closes a panel, or cancels a drag'],
        ],
        modes: [
          ['move', 'Move', 'From a card’s menu: the arrows nudge it on the grid; Enter or Esc ends it.'],
          ['connect', 'Connect', 'From the focused product: its target is picked from a list of every input. None is pre-judged.'],
        ],
      },
    },
    composeMore: {
      /** The circuit reads kept behind expanded cards (screen 11): the scenario read, with whose read and when. */
      circuitReads: {
        'normalize-financial-position': { readAt: '2026-11-09T09:39:12Z', readBy: ME.principalId, readByName: ME.name, answerDigest: 'sha256:948fb2ded315946dc0da561a7aa7d7e082c1728061485540093eb66f577ac73b' },
        'read-yahoo-financial-statements': { readAt: '2026-11-09T09:39:12Z', readBy: ME.principalId, readByName: ME.name, answerDigest: 'sha256:cb869005dff72dbd299205c096658573de7b037a20e65e112908d5112d2791ed' },
      },
      circuitRecord,
      /**
       * Screen 11's variant: C1 at r8 with a hypothetical next layout revision, r9, that expands c4, whose circuit the
       * catalog says is not available to read. Layout only: the candidate is r8 as in the story (CC2).
       */
      expandUnavailable() {
        const doc = D.composition('C1', { revision: 8, layout: 8 });
        doc.layout = { ...doc.layout, revision: 9, expanded: ['c4'] };
        doc.updatedAt = '2026-11-09T09:40:02Z';
        return doc;
      },
    },
  });
})();

// ==================================================================== simulate screens' records (js/screens/simulate.js)
// Sample records for screens 16-20 (owner: the simulate screen agent; CC_DATA.extend): simulate, walkthrough, fixture-approve, fixture-run, replay.
// Adds three things to the story's data (js/data.js), each one JSON object a contract's examples could take:
//   copy.simulate     the frame's words for the three simulations (src/content/workbench-compose.json in the build). Every
//                     word about a capability, a step, a fixture or a verdict is NOT here: it comes from a read, a kept
//                     answer or a record's view (CC14).
//   fixtureReads.FS1  U33's "read of the fixtures a scenario declares", for the candidate at r8: the fixture each card's
//                     scenario declares, read before the approval so the card can name them (7.6). Sample, like the
//                     fixture ids it lists (the same ids the fixture result FX1 names).
//   turns.T3          the fixture test's approval names that fixture set by its digest (the digest FX1's result is held
//                     to), so "exactly this input" says on which fixtures, not only that they are declared.
//   lists.replay      the person's finished runs the replay picker lists, newest first (screen 20).
(() => {
  'use strict';
  const D = window.CC_DATA;
  const NS = D.ns;
  const ME = D.me;

  D.extend({
    D: { 'FS1.answer': 'sha256:f2fb2dbb2dac77a3b1132dd8d2d83725619f5fa8f31522a541130a0eba95cbdf' },

    copy: {
      simulate: {
        // screen 16: the three side by side (3.6)
        title: 'Three simulations',
        lede: 'Each plays candidate r{revision} on its own evidence, and none of them changes it. Only the fixture test runs anything, once you approve it.',
        rows: { basis: 'Evidence basis', invokes: 'Invokes', approval: 'Approval', waits: 'Waits on' },
        kinds: {
          projected: {
            what: 'The estate’s projection of this candidate, played step by step over the canvas.',
            basis: 'Declared topology and contracts',
            invokes: 'Nothing: it is a read',
            approval: 'None',
            waits: 'The estate’s projection of this candidate',
            act: 'Play the walkthrough',
            todayTitle: 'Not published',
            todayText: 'The estate publishes no projection of a candidate to the workbench yet, so there is nothing to play.',
          },
          fixtures: {
            what: 'One run of this candidate on the fixtures its scenarios declare, followed over the canvas.',
            basis: 'Declared fixtures',
            invokes: 'One run on fixtures. No production provider',
            approval: 'An approval card, once, as you',
            waits: 'Your approval, then the run, followed like any turn',
            act: 'Propose a fixture test',
            todayTitle: 'Not declared',
            todayText: 'The estate declares no capability that runs a candidate on its fixtures yet, so none can be proposed.',
          },
          replayed: {
            what: 'What one of your finished runs kept, played over the cards whose capability it names.',
            basis: 'A run you finished',
            invokes: 'Nothing: it is a read',
            approval: 'None',
            waits: 'Nothing: your runs’ kept steps are in your store. Its graph, when the estate keeps one',
            act: 'Choose a run to replay',
          },
        },
        realWith: 'Real with {real}',
        realToday: 'Real today{rest}',
        realTip: 'What this needs to show real data (the plan, 6.3). A note for the review, not part of the page.',

        // screen 17: a walkthrough, at a step
        walk: {
          steps: 'Steps, in the estate’s order',
          from: 'from',
          note: 'The order is the estate’s projection: the page works out none from the bindings. Nothing ran, so no outcome, time or cost is claimed.',
          keys: 'Step through it with',
          projectedFor: 'Projected for r{revision}',
          read: 'Read {time} · {who}',
          answer: 'Answer',
          record: 'The projection, as read',
          todayNote: 'No projection is published to the workbench yet, so nothing is played.',
          todayText: 'The walkthrough plays the estate’s projection of a candidate, and never an order the page works out from the bindings. The estate publishes none to the workbench yet.',
        },

        // screens 18 and 19: the fixture test
        fixture: {
          head: 'Proposed action',
          running: 'The action is running',
          completed: 'Action completed',
          failed: 'Action failed',
          pendingNote: 'Nothing has run. Once you approve it, it runs once, as you, on declared fixtures only. No production provider.',
          refusedNote: 'The estate refused the approval, so nothing ran.',
          refusedStatus: 'status {status}',
          refusedCode: 'code {code}',
          runningNote: 'It is running on declared fixtures, as you approved. No production provider.',
          set: 'On these fixtures',
          setSub: 'The fixture each card’s scenario declares, as read {time} · {who}',
          setDigest: 'Fixture set',
          scenario: 'scenario',
          data: 'Data',
          notDeclaredNote: 'No capability that runs a candidate on fixtures is declared yet.',
          notDeclaredText: 'The estate declares no capability that runs a candidate on its fixtures yet. No fixture test can be proposed until it does, and nothing on this page runs.',
          pending: 'The result is drawn here, through its view, when the run’s events say it has finished.',
          receipts: { run: 'Run', digest: 'Digest', contract: 'Contract', read: 'Read' },
        },

        // screen 20: evidence replay
        replay: {
          over: 'Over r{revision} · nothing runs',
          runs: 'Your finished runs',
          runsSub: 'Only your own runs, from what their turns kept.',
          kept: '{count} kept steps',
          keptOne: '1 kept step',
          finished: 'Finished {time}',
          steps: 'Kept steps, in the order kept',
          summary: '{lit} over a card here · {none} with no card here',
          on: 'On {card}',
          noCard: 'No card here',
          notYet: 'Not reached yet',
          noGraphText: 'Its kept steps are drawn in the order its turn kept them. A graph joins when the estate keeps one for a run.',
          open: 'Open its conversation',
          record: 'The kept record',
          stepNote: 'Kept step {n} of {count}, played over the canvas. Nothing runs.',
          chooseNote: 'Choose one of your finished runs to replay over this composition. Nothing runs.',
          chooseText: 'A replay lights each card whose capability a kept step names, in the order kept, and lists the steps with no card here.',
          noneNote: 'You have no finished run to replay yet.',
          noneTitle: 'No runs to replay',
          noneText: 'A run you finish, from this composition’s conversation or any other, is listed here. A replay reads what it kept; nothing runs.',
        },
      },
    },

    // U33's read of the fixtures each scenario declares, for candidate r8 (sample): read just before the approval.
    fixtureReads: {
      FS1: {
        id: 'FS1', candidateDigest: D.D['C1.r8'], candidateRevision: 8, fixtureSet: D.D['fixtures.set'],
        readBy: ME.principalId, readByName: ME.name, readAt: '2026-11-09T09:40:58Z', answerDigest: 'sha256:f2fb2dbb2dac77a3b1132dd8d2d83725619f5fa8f31522a541130a0eba95cbdf',
        scenarios: [
          { capabilityId: 'read-yahoo-financial-statements', namespaceId: NS, scenario: 'read-yahoo-financial-statements', fixture: 'statements-kstd-fy2025' },
          { capabilityId: 'fetch-financial-fundamentals', namespaceId: NS, scenario: 'fetch-financial-fundamentals', fixture: 'fundamentals-kstd-modules' },
          { capabilityId: 'normalize-financial-position', namespaceId: NS, scenario: 'normalize-financial-position', fixture: 'position-kstd-fy2025' },
          { capabilityId: 'analyze-financial-position', namespaceId: NS, scenario: 'analyze-financial-position', fixture: 'analysis-kstd-balance-b' },
        ],
      },
    },

    // The approval names the fixture set by its digest (arrays replace in extend: the whole payload, in its order).
    turns: {
      T3: {
        action: {
          payload: [
            { name: 'candidateDigest', value: D.D['C1.r8'] },
            { name: 'fixtures', value: D.D['fixtures.set'] },
            { name: 'composition', value: D.ID.C1 },
          ],
        },
      },
    },

    lists: { replay: ['RP2', 'RP1'] },
  });
})();

// ==================================================================== collaborate screens' records (js/screens/collaborate.js)
// Sample records for screens 21-26 (owner: the collaborate screen agent; CC_DATA.extend): ask, proposal, proposal-meaning,
// applied, why, not-a-proposal. The story's own records (T0-T6, PR0, PR1, EX1, K3, K4, the trail) are in js/data.js; these
// are the variants' records, invented like everything else but the capability ids and their definition digests.
//
//   turns.T1u, proposals.PRU   screen 23's variant: the same instruction answered with a proposal that places a capability
//                              the catalog does not list (read-market-price-history is not declared). Its contracts are
//                              OV3's words, as answered: nothing declares them, so nothing on the canvas can carry them.
(() => {
  'use strict';
  const D = window.CC_DATA;
  const NS = D.ns;
  const T1 = D.turns.T1;
  const end = (card, role, contractId) => ({ card, role, contractId });

  D.extend({
    D: {
      'PRU.answer': 'sha256:6b0e3d94f1a27c58e9d4b60a1f37c2e85d9a04b6c1e7f38a2d5b90c4e6a1f7d2',
    },
    ID: {
      T1u: '9e4b7c21-3f58-4d6a-b0e2-7a15c8d93f46',
      'run.T1u': 'd27f5a08-6c1e-4b93-8a4d-2e9f0b7c3a15',
    },
  });

  D.extend({
    proposals: {
      // Made for r6, as PR1 is; it names read-market-price-history, which no catalog read lists (screen 23's variant).
      PRU: { contractId: 'composition-change-proposal.v1', candidateDigest: D.D['C1.r6'], author: 'OV3',
        summary: 'Place read-market-price-history beside the statements as market-price evidence, and bring its price history into the analysis.',
        layout: [
          { op: 'move', card: 'c1', x: 1, y: 1 },
          { op: 'move', card: 'c2', x: 17, y: 4 },
          { op: 'move', card: 'c3', x: 33, y: 9 },
          { op: 'move', card: 'c4', x: 1, y: 12 },
        ],
        meaning: [
          { op: 'place', card: 'c4', capabilityId: 'read-market-price-history', namespaceId: NS },
          { op: 'bind', binding: 'b4', from: end('c4', 'OUTCOME', 'market-price-history.v1'), to: end('c3', 'INPUT', 'financial-position-inputs.v1') },
        ] },
    },
    turns: {
      T1u: { ...D.clone(T1), turnId: D.ID.T1u, runId: D.ID['run.T1u'],
        result: { ...D.clone(T1.result), digest: D.D['PRU.answer'] },
        progress: { ...D.clone(T1.progress), kept: [{ label: 'Answer', digest: D.D['PRU.answer'], at: '2026-11-09T09:26:51Z' }] },
        answer: { kind: 'proposal', proposal: 'PRU' }, applied: undefined },
    },
  });
})();

// ==================================================================== promote screens' records (js/screens/promote.js)
// Sample records for screens 27-31 (owner: the promote screen agent; CC_DATA.extend): review, promote-approve, promotion,
// assembly, difference. Like every record in data.js, invented except the capability ids and definition digests.
//   copy.promote             the frame's words for the change lifecycle and for what became of a composition (GD7)
//   runs.PM1.assembly        what the flight answered after its closure: the assembly's identity and revision (U35)
//   variants.promotion       the flight as followed before its closure: waiting for your clearance, flying, uncertain
//   variants.assemblyFresh   the assembly read just after its admission, with nothing derived from it yet
(() => {
  'use strict';
  const D = window.CC_DATA;
  const A1 = D.assemblies.A1;
  D.extend({
    copy: {
      promote: {
        // The estate's change lifecycle as 6.3 names its stages. Each step's own words are its record's, through its view.
        stages: { record: 'Plan recorded', review: 'Reviewed', clear: 'Cleared', fly: 'Flown', close: 'Closed' },
        // A step's state as the flight's events say it (the frame's words, as the live route list has them).
        states: { done: 'Done', running: 'Running', waiting: 'Waiting for your approval', pending: 'Not started', unknown: 'Uncertain' },
        // What became of a composition: derived from its conversation's turns, never typed (GD7).
        admission: {
          none: 'Not proposed for admission',
          waiting: 'Waiting for your approval',
          refused: 'Refused for admission',
          proposed: 'Proposed for admission',
          uncertain: 'Proposed for admission · a step is uncertain',
          admitted: 'Admitted as {name} r{revision}',
          from: 'From this composition’s conversation: its turn of {time}',
        },
      },
    },
    runs: {
      // After its closure the flight answers the assembly it admitted (U35). The frame reads these members, never a code.
      PM1: { assembly: { assemblyId: A1.id, name: A1.name, revision: A1.revision, digest: A1.digest, graphIdentity: A1.graphIdentity, answeredAt: '2026-11-10T16:19:40Z' } },
    },
    variants: {
      promotion: {
        // Plan recorded and reviewed; the clearance is yours: approve-flight-plan waits on its card in the conversation (T7).
        clearance: { at: '2026-11-10T16:05:10Z', lastEvent: '2026-11-10T16:04:12Z',
          steps: { record: 'done', review: 'done', clear: 'waiting', fly: 'pending', close: 'pending' } },
        // You cleared the plan at 16:09; the flight is flying and its events say so.
        progress: { at: '2026-11-10T16:14:30Z', lastEvent: '2026-11-10T16:13:58Z', since: { fly: '2026-11-10T16:10:05Z' },
          steps: { record: 'done', review: 'done', clear: 'done', fly: 'running', close: 'pending' } },
        // The flight's events stopped saying (data.js variants.uncertainStep): whether it declared the revision is not established.
        uncertain: { at: '2026-11-10T16:13:40Z', lastEvent: '2026-11-10T16:11:31Z', since: { fly: '2026-11-10T16:10:05Z' },
          steps: { record: 'done', review: 'done', clear: 'done', fly: 'unknown', close: 'pending' } },
      },
      // Screen 30's variant: read on Tuesday just after the closure. Nothing is derived from it yet.
      assemblyFresh: { ...D.clone(A1), readAt: '2026-11-10T16:20:30Z', answerDigest: 'sha256:f2b591ac5ef8b901b1a0bb8e7db5b2df3eea69c855b050b908d6392fe504caf2', derived: [] },
    },
  });
})();

// ==================================================================== states screens' records (js/screens/states.js)
// Sample records for screen 32 (owner: the states screen agent; CC_DATA.extend): states.
// The reference sheet draws every state with the real components, so what lives here is (1) the sheet's own words
// (copy.statesSheet, the frame's: the "says" column is the plan's 3.4 and 6.4) and (2) specimen subjects: small
// compositions cut from the story's own records (C1's cards and bindings, its checks K1-K3, its proposals, runs and
// projection), so a card, a binding or a simulation can be drawn by the one canvas renderer at a tile's size. Sample.
(() => {
  'use strict';
  const D = window.CC_DATA;
  const NS = D.ns;
  const C1 = D.compositions.C1;
  const rev = (r) => C1.revisions.find((x) => x.revision === r);
  /** A specimen: C1's own cards and bindings at a revision's digest, placed on a small grid (layout only). Its title (the
   *  canvas's accessible name) is its cards' declared names, as read. */
  const named = (id) => { const c = C1.cards[id].capability; return c.name || c.capabilityId; };
  const subject = (revision, cards, bindings = []) => ({
    title: cards.map(([id]) => named(id)).join(', ') || 'Specimen', updatedAt: '2026-11-09T09:40:00Z',
    candidate: { revision, digest: rev(revision).digest, cards: cards.map(([id]) => D.clone(C1.cards[id])), bindings: bindings.map((id) => D.clone(C1.bindings[id])) },
    layout: { revision: 0, positions: cards.map(([card, x, y]) => ({ card, x, y })), expanded: [] },
  });
  const pair = (revision, from, to, bindings) => subject(revision, [[from, 1, 1], [to, 18, 1]], bindings);
  const mon = D.catalog.mon;

  D.extend({
    catalog: {
      // a short read for the specimen of an unavailable catalog (its last read shown as last read)
      stFew: { ...mon, query: 'statements', rows: mon.rows.filter((r) => ['read-yahoo-financial-statements', 'normalize-financial-position'].includes(r.capabilityId)) },
      stUnavailable: { state: 'unavailable', at: '2026-11-09T09:11:40Z', last: 'stFew' },
    },
    proposals: {
      // a specimen of OV3's proposed card: PR1's placement of c4, alone on a tile
      stPlace: { contractId: 'composition-change-proposal.v1', candidateDigest: rev(6).digest, author: 'OV3', summary: 'Place fetch-financial-fundamentals beside the statements.',
        layout: [{ op: 'move', card: 'c4', x: 1, y: 1 }], meaning: [{ op: 'place', card: 'c4', capabilityId: 'fetch-financial-fundamentals', namespaceId: NS }] },
    },
    statesSheet: {
      cards: {
        current: subject(8, [['c3', 1, 1]]),
        newer: subject(8, [['c2', 1, 1]]),
        gone: subject(8, [['c4', 1, 1]]),
        unreadable: subject(8, [['c1', 1, 1]]),
        resolving: subject(3, [['c3', 1, 1]]),
        proposed: subject(6, []),
      },
      bindings: {
        unchecked: { subject: pair(4, 'c1', 'c2', ['b1']), check: null },
        holds: { subject: pair(4, 'c1', 'c2', ['b1']), check: 'K1' },
        fails: { subject: pair(5, 'c1', 'c3', ['b2']), check: 'K2' },
        stale: { subject: pair(5, 'c1', 'c2', ['b1']), check: 'K1' },
        unavailable: { subject: pair(4, 'c1', 'c2', ['b1']), check: null, checkState: 'unavailable' },
        'not-published': { subject: pair(4, 'c1', 'c2', ['b1']), check: null, checkState: 'not-published' },
        proposed: { subject: pair(5, 'c2', 'c3', []), proposal: 'PR0' },
      },
      sims: {
        projected: subject(6, [['c3', 1, 2]]),
        fixtures: subject(8, [['c3', 1, 2]]),
        replayed: subject(8, [['c3', 1, 2]]),
      },
    },
    copy: {
      statesSheet: {
        title: 'Every state, named',
        kicker: 'Capability Composer · reference sheet',
        lede: 'Each state of the model and each absence the page states, drawn by the real components: on a card, a binding, a banner and a panel. None is a blank, and none looks healthy by default.',
        sample: 'Specimens are cut from the story’s own records: C1’s cards and bindings, its checks, proposals, runs and projection.',
        nav: 'On this sheet',
        all: 'The whole sheet',
        sections: {
          facts: ['The frame’s three facts', 'Drawn by the page above any view, and the same on every screen. No view can restyle them, and none relies on colour alone: each also has its own mark, line and words.'],
          card: ['On a card', 'A card’s declaration against the catalog read now: the digest the card pins, compared with the one the catalog declares (X6). A card being read; a card OV3 proposes.'],
          binding: ['On a binding', 'A connector is a claim. Only a finding that holds earns the positive tone, and unchecked is never a lighter kind of valid.'],
          banner: ['On a banner', 'The status strip carries the composition’s state and the candidate’s; a simulation’s banner carries its kind on every frame it draws.'],
          panel: ['On a panel', 'What a panel says when there is nothing, when a read failed, when no session can read, and what an approval, a step or OV3 answered.'],
          index: ['Every state, and where it is drawn', 'Each state of the model and each absence of the brief, with what it says and the specimens that draw it.'],
        },
        groups: { binding: '1 · A binding: checked, and whether it holds', decl: '2 · A card’s declaration: current or not', sim: '3 · A simulation: what it is' },
        card: {
          resolving: ['Being read', 'Placed, its declaration being read with your session. Nothing about it is drawn until the read answers.'],
          proposed: ['Proposed by OV3', 'OV3’s suggestion, not yet yours: dashed, its author named on its tab. Applying it is your own edit.'],
        },
        binding: { proposed: ['Proposed binding', 'OV3’s suggestion, drawn in its own colour and never in the estate’s tones. It is no claim of yours until you apply it.'] },
        strip: {
          unchecked: ['A draft, not checked yet', 'The candidate as it stands has not been judged.'],
          admissible: ['Checked: admissible', 'The last check is for the candidate as it stands, and answered admissible.'],
          notAdmissible: ['Checked: not admissible', 'The last check is for the candidate as it stands, and answered not admissible.'],
          moved: ['Checked, a card moved since', 'A move is layout: the check stays for the candidate as it stands.'],
          stale: ['Stale', 'The last check was made for an earlier revision of the candidate.'],
          notPublished: ['Not published', 'No check is published to this consumer yet.'],
          unavailable: ['Unavailable', 'The check couldn’t be read just now; what was last read is shown as last read.'],
          derived: ['Derived from an assembly’s revision', 'A composition started from an admitted assembly at a revision.'],
        },
        sim: { projected: 'A walkthrough at its step', fixtures: 'A fixture test, finished', replayed: 'An evidence replay' },
        simCard: { projected: 'The step’s card: no tone at all', fixtures: 'A card’s verdict, through the result’s view', replayed: 'A kept step over its card' },
        panel: {
          none: 'None', unavailable: 'Unavailable', signin: 'Sign-in needed',
          unchecked: 'Unchecked', stale: 'Stale, as read', notPublished: 'Not published', notDeclared: 'Not declared',
          refused: 'Refused', uncertain: 'Uncertain', breakGlass: 'Sign-in needed: no SideFX session',
          notDeclaredTitle: 'The fixture test is not declared',
          notDeclaredText: 'The estate declares no capability that runs a candidate on its fixtures yet, so there is nothing to approve and nothing runs.',
          notPublishedText: 'Whether a binding holds is the estate’s answer, and it publishes no check to the workbench yet. Every binding stays a claim, unchecked.',
          uncertainTitle: 'Admission of the candidate',
          bindingTitle: 'Binding {binding}',
        },
        proposal: {
          title: 'A proposal: OV3’s, until you apply it',
          proposed: ['Proposed', 'OV3’s suggestion, not yet yours. Applying a part is your own edit, layout apart from meaning.'],
          earlier: ['For an earlier revision', 'Made for r{made}; the candidate is at r{now}. Shown as what it was: nothing in it can be applied.'],
          appliedLayout: ['Applied: the layout part', 'Applied the layout: 3 cards moved. Layout r5; the candidate is unchanged.'],
          appliedMeaning: ['Applied: the meaning part', 'Applied the meaning: candidate r7. Its findings are stale until the estate checks again.'],
          dismissed: ['Dismissed', 'Dismissed OV3’s proposal. Nothing changed.'],
        },
        index: {
          what: 'What', states: 'Its states', state: 'State', says: 'Says', drawn: 'Drawn',
          model: 'The model’s states', absences: 'The absences every screen draws',
          rows34: [
            ['A card’s declaration', 'Current · newer revision · no longer declared · unreadable', 'Found by comparing the digest pinned on the card with the digest read now', ['card', 'facts']],
            ['A binding', 'Unchecked · checked: holds or does not hold · stale · unavailable · not published', 'Checked carries the estate’s own answer: holds, or does not', ['binding', 'facts']],
            ['The candidate', 'Unchecked · checked: admissible or not · stale', 'Checked carries whether it is admissible, as answered', ['banner']],
            ['A composition', 'A draft · derived from an assembly’s revision', '“Proposed for admission” is derived from its conversation’s turns, never typed', ['banner']],
            ['A simulation', 'Projected · on fixtures · replayed', 'Its kind is on every frame it draws', ['banner', 'facts']],
            ['A proposal', 'Proposed · for an earlier revision · applied (layout, meaning or both) · dismissed', 'An answer that is not a valid proposal is an answer, and nothing more', ['card', 'binding', 'panel']],
          ],
          rows64: [
            ['Not declared', 'The estate declares no capability for this. Today’s truth for the fixture test, the proposal and the promotion', ['panel']],
            ['Not published', 'The estate holds it, and no read gives it to this consumer yet. Today’s truth for the check, the projection and every assembly', ['binding', 'banner', 'panel']],
            ['Unchecked', 'A binding or a candidate the estate has not judged as it stands', ['binding', 'banner', 'panel']],
            ['Stale', 'A finding or a proposal made for an earlier revision of the candidate. Shown as what it was, never as current', ['binding', 'banner', 'panel']],
            ['Unavailable', 'The read failed just now. What was last read is shown as last read', ['binding', 'banner', 'panel']],
            ['As read', 'Whose read it is and when, for anything kept', ['banner', 'panel']],
            ['Newer revision', 'The estate declares a later revision than the card pins', ['card']],
            ['No longer declared', 'The catalog does not list the card’s capability any more', ['card']],
            ['None', 'Read, and there is nothing: no compositions, no rows, no findings, no remedies, no runs to replay', ['panel']],
            ['Projected', 'Nothing ran', ['banner', 'card']],
            ['Proposed', 'OV3’s suggestion, not yet the person’s', ['card', 'binding', 'panel']],
            ['Uncertain', 'An admission or a step whose effect is not established', ['panel']],
            ['Refused', 'An approval the estate did not accept, with its code', ['panel']],
            ['Sign-in needed', 'No SideFX session to read or run as', ['panel']],
          ],
        },
      },
    },
  });
})();
