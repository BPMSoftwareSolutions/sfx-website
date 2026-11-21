import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { createAjv } from '../../scripts/contracts/lib.mjs';
import { loadData } from '../../src/lib/data.js';
import { workbenchPaths } from '../../src/lib/workbench-paths.js';
import { learningDiagrams } from '../../src/policy/learning-diagram.js';
import { sceneBuilderPolicy } from '../../src/policy/learning-scene-builder.js';
import { sceneOf } from '../../src/policy/learning-spatial.js';
import { createSceneBuilder } from '../../src/server/workbench/scene-builder.js';

const studio = loadData('content/workbench-learning.json');
const paths = workbenchPaths('/admin/workbench');
const ajv = createAjv();
const validate = ajv.getSchema('https://www.sidefx.io/contracts/workbench/learning-scene-builder-view/v1.json');
/** The description posts the input contract declares, one at the form's limit with its line breaks as a browser sends them. */
const posts = /** @type {any} */ (ajv.getSchema('https://www.sidefx.io/contracts/workbench/input/learning-scene/v1.json')).schema.examples;
const { kind, derivedFrom, ...graph } = learningDiagrams.get('m04-boundaries').spec;
const candidate = {
  graph,
  objects: sceneOf(graph.id),
  invariant: 'Providers preserve the capability’s meaning across boundaries.',
  stages: studio.standard.sequence.map(({ title, question }) => ({ label: title, text: question })),
  assumptions: [],
  evidenceQuestion: 'Which results show that both providers uphold the same obligation?',
};

test('propose, approve and read a scene while keeping its prior draft by turn reference', async () => {
  const project = { id: studio.project, name: 'Learning Studio', color: 'indigo' };
  const base = {
    token: 'form-token',
    nav: { pinned: [], projects: [], groups: [], archivedCount: 0 },
    network: { state: 'ok', capability: sceneBuilderPolicy.capabilityId, namespace: sceneBuilderPolicy.namespaceId },
  };
  const conversation = 'c000000000001';
  const principal = randomUUID();
  const turns = [];
  const admissions = [];
  const prepared = [];
  const outputs = new Map();
  const reads = [];
  const handler = createSceneBuilder({
    paths,
    pollSeconds: 3,
    service: {
      get: async () => ({ conversationId: conversation, turns }),
      proposeTurn: async (_principal, { objective, invocation }) => {
        turns.push({ turnId: `t000000000${turns.length + 1}`, phase: 'ready', objective, invocation });
        return { disposition: 'proposed', conversationId: conversation };
      },
      approve: async (_principal, _conversation, id) => {
        admissions.push(id);
        Object.assign(turns.at(-1), { phase: 'running', runId: randomUUID() });
        return 'admitted';
      },
      refresh: async (_principal, _conversation, _token, _run, options) => {
        assert.deepEqual(options, { follow: false });
        return { doc: { conversationId: conversation, turns } };
      },
    },
    invocations: {
      prepare: async ({ capabilityId, namespaceId, inputContract, payload }) => {
        prepared.push(payload);
        return { disposition: 'prepared', invocation: {
          body: { subject: capabilityId, namespace: namespaceId, input: payload },
          declaration: { contractId: inputContract },
        } };
      },
    },
    runs: {
      readOutput: async ({ runId }) => {
        reads.push(runId);
        return outputs.get(runId);
      },
    },
    redirect: (_res, href) => href,
    notFound: () => 404,
    renderPage: (_req, _res, _url, _viewer, _page, data) => {
      assert.ok(validate(data), JSON.stringify(validate.errors));
      return data.builder;
    },
  });

  const open = (href, post) => handler({
    req: {}, res: {}, viewer: {}, url: new URL(href, 'http://localhost'),
    route: paths.parse(href), project, base, principal, token: 'identity-token', post,
  });
  const propose = (href, description) => open(href, { intent: 'learning-scene', input: { description } });
  const approve = (href, turn) => open(href, { intent: 'approve', input: { turn } });
  const land = (turn, requestId, digit) => {
    const digest = `sha256:${digit.repeat(64)}`;
    Object.assign(turn, { phase: 'completed', result: { digest } });
    outputs.set(turn.runId, { kind: 'output', digest, output: {
      requestId,
      carrierType: sceneBuilderPolicy.evidence.carrier,
      disposition: sceneBuilderPolicy.evidence.success,
      normalizedResponse: { format: sceneBuilderPolicy.request.format, structuredValue: candidate },
      resolvedProvider: 'fixture-provider',
      resolvedModel: 'fixture-model',
    } });
  };

  const entry = paths.learningSceneBuilder(project.id);
  assert.equal((await open(entry)).state, 'empty');
  // A form that expired shows its description again as typed, within the view contract (renderPage validates it).
  for (const input of posts) {
    const expired = await open(entry, { intent: input.intent, input, expired: true });
    assert.equal(expired.state, 'expired');
    assert.equal(expired.description, input.description.replace(/\r\n/g, '\n'));
  }
  const description = 'Show what happens when two providers fulfill one capability.';
  const href = await propose(entry, description);
  const ready = await open(href);
  assert.equal(ready.state, 'ready');
  assert.equal(ready.description, description);
  assert.deepEqual(prepared[0].modelRequest.interaction.messages.at(-1), { role: 'user', content: description });
  assert.deepEqual(admissions, []);
  assert.deepEqual(reads, []);

  assert.equal(await approve(href, ready.turn), href);
  const running = await open(href);
  assert.equal(running.state, 'running');
  assert.equal(running.poll.conversationId, conversation);
  const [first] = turns;
  const firstRequest = first.invocation.body.input.requestId;
  land(first, firstRequest, '1');
  const landed = await open(href);
  assert.equal(landed.state, 'landed');
  assert.equal(landed.scene.runId, first.runId);
  assert.equal(landed.scene.view.diagram, graph.id);
  assert.equal(landed.href, paths.learningSceneBuilder(project.id, conversation, first.turnId));

  const refinement = await propose(landed.href, 'Add the evidence that distinguishes the providers.');
  assert.equal(refinement, landed.href);
  assert.equal(await approve(refinement, first.turnId), 404);
  assert.deepEqual(admissions, [first.turnId]);
  const next = await open(refinement);
  assert.equal(next.state, 'ready');
  assert.equal(next.scene.runId, first.runId);
  assert.equal(await approve(refinement, next.turn), refinement);
  const second = turns.at(-1);
  assert.deepEqual(admissions, [first.turnId, second.turnId]);
  land(second, firstRequest, '2');
  const invalid = await open(refinement);
  assert.equal(invalid.state, 'invalid');
  assert.equal(invalid.runId, second.runId);
  assert.deepEqual(invalid.scene, landed.scene);
  assert.equal(invalid.href, landed.href);
  assert.deepEqual(reads.slice(-2), [second.runId, first.runId]);
});
