import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApprovalQueue, needsApproval, visibleJSON } from '../src/utils/approval.ts';

const tool = (annotations?: object) => ({ name: 't', inputSchema: { type: 'object' }, annotations });
const call = (toolName: string) => ({ serverName: 's', toolName, arguments: {} });

test('only a tool plainly marked read-only runs unasked', () => {
  assert.equal(needsApproval(tool({ readOnlyHint: true })), false);
  assert.equal(needsApproval(tool({ readOnlyHint: true, destructiveHint: false })), false);
  for (const annotations of [
    undefined, {}, { readOnlyHint: false }, { readOnlyHint: 'true' }, { destructiveHint: false },
    { readOnlyHint: false, destructiveHint: false }, { readOnlyHint: true, destructiveHint: true },
  ]) {
    assert.equal(needsApproval(tool(annotations)), true, JSON.stringify(annotations));
  }
});

test('an answer applies only to the call on screen', async () => {
  const queue = new ApprovalQueue();
  let current: any;
  queue.subscribe(request => { current = request; });
  const first = queue.ask(call('first'));
  const second = queue.ask(call('second'));
  const { id } = current;
  queue.answer(id, true);
  queue.answer(id, true);
  assert.equal(await first, true);
  assert.equal(current.toolName, 'second');
  queue.answer(current.id, false);
  assert.equal(await second, false);
  assert.equal(current, null);
});

test('waiting calls are declined when the console goes away', async () => {
  const queue = new ApprovalQueue();
  const stop = queue.subscribe(() => {});
  const waiting = [queue.ask(call('a')), queue.ask(call('b'))];
  stop();
  assert.deepEqual(await Promise.all(waiting), [false, false]);
});

test('hidden characters in arguments are made visible', () => {
  assert.equal(visibleJSON('pump\u202e1\u200b'), '"pump\\u202e1\\u200b"');
  assert.equal(visibleJSON('Pumpe 1 – °C'), '"Pumpe 1 – °C"');
});
