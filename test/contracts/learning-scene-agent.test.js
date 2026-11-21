// @ts-check
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sceneAgent } from '../../src/lib/learning-scene-agent.js';
import { conveyorPolicy } from '../../src/policy/learning-scene-conveyor.js';

test('a repair the transport cannot carry whole keeps the task, the latest answer and every earlier finding', async () => {
  const answers = ['first', 'second', 'third'].map((id) => ({ id }));
  const task = [{ role: 'system', content: 'system' }, { role: 'user', content: 'task' }];
  /** @type {any[][]} */
  const sent = [];
  const run = sceneAgent({
    station: 'plan',
    request: { requestId: 'plan', modelRequest: { interaction: { messages: task } } },
    policy: conveyorPolicy,
    // The approved transport carries the task and one earlier answer, not two.
    fits: (payload) => payload.modelRequest.interaction.messages.filter((/** @type {any} */ m) => m.role === 'assistant').length <= 1,
    async ask(payload) {
      sent.push(payload.modelRequest.interaction.messages);
      return { text: JSON.stringify(answers[sent.length - 1]), runId: String(sent.length) };
    },
    // Every answer but the last has one finding: its own id.
    validate: (value) => value.id === answers.at(-1)?.id ? [] : [value.id],
    async observed() {},
  });
  const result = await run();
  assert.deepEqual(result.value, answers.at(-1));
  const last = sent.at(-1) ?? [];
  assert.deepEqual(last.slice(0, task.length), task);
  assert.deepEqual(last.filter((m) => m.role === 'assistant').map((m) => m.content), [JSON.stringify(answers.at(-2))]);
  assert.ok(last.some((m) => m.role === 'user' && m.content.startsWith(conveyorPolicy.conversation.earlier)), 'the dropped answer’s findings are carried as earlier findings');
  for (const { id } of answers.slice(0, -1)) {
    assert.ok(last.some((m) => m.role === 'user' && m.content.includes(id)), `the finding about ${id} reaches the model`);
  }
});
