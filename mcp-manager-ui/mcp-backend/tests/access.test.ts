import assert from 'node:assert/strict';
import { once } from 'node:events';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { WebSocket } from 'ws';
import { isAllowedOrigin, resolveToken } from '../src/access.js';
import { MCPServerManager } from '../src/mcp-manager.js';
import { MCPWebSocketServer, UNAUTHORIZED } from '../src/websocket-server.js';

const TOKEN = 'test-token-'.repeat(4);

async function start(t: TestContext) {
  const server = createServer();
  const gateway = new MCPWebSocketServer(server, TOKEN);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as { port: number };
  t.after(async () => {
    for (const client of (gateway as any).wss.clients) client.terminate();
    await new Promise<void>(resolve => server.close(() => resolve()));
  });
  return `ws://127.0.0.1:${port}`;
}

/** A spawn request whose command leaves a file behind if it ever runs. */
function marker(t: TestContext) {
  const dir = mkdtempSync(path.join(tmpdir(), 'console-access-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'ran');
  const script = `require('fs').writeFileSync(${JSON.stringify(file)}, '')`;
  return {
    file,
    request: JSON.stringify({
      type: 'spawn_server', serverId: 'x', serverName: 'x',
      config: { command: process.execPath, args: ['-e', script] },
    }),
  };
}

test('a page from another site cannot connect, even with the token', async t => {
  const url = await start(t);
  for (const origin of ['https://evil.example', 'http://localhost.evil.example', 'null']) {
    const socket = new WebSocket(url, { origin });
    const [error] = await once(socket, 'error');
    assert.match(error.message, /401/);
  }
});

test('nothing runs without the right token', async t => {
  const url = await start(t);
  const { file, request } = marker(t);
  const wrong = JSON.stringify({ type: 'auth', token: 'wrong' });
  for (const messages of [[request], [wrong, request], ['not json', request], ['null', request]]) {
    const socket = new WebSocket(url, { origin: 'http://localhost:3000' });
    await once(socket, 'open');
    messages.forEach(message => socket.send(message));
    const [code] = await once(socket, 'close');
    assert.equal(code, UNAUTHORIZED);
  }
  await new Promise(resolve => setTimeout(resolve, 500));
  assert.equal(existsSync(file), false);
});

test('the marker command does run for an authorised page', async t => {
  // Proves the test above would notice a command that got through.
  const url = await start(t);
  const { file, request } = marker(t);
  const socket = new WebSocket(url, { origin: 'http://localhost:3000' });
  await once(socket, 'open');
  socket.send(JSON.stringify({ type: 'auth', token: TOKEN }));
  await once(socket, 'message');
  socket.send(request);
  await once(socket, 'message');
  assert.equal(existsSync(file), true);
});

test('an oversized message closes that connection without stopping the backend', async t => {
  const url = await start(t);
  const socket = new WebSocket(url);
  await once(socket, 'open');
  socket.send('x'.repeat(5 * 1024 * 1024));
  await once(socket, 'close');
  const next = new WebSocket(url);
  await once(next, 'open');
});

test('only loopback origins are allowed', () => {
  for (const origin of ['http://localhost:3000', 'http://127.0.0.1:3001', 'http://[::1]:3000']) {
    assert.equal(isAllowedOrigin(origin), true, origin);
  }
  for (const origin of ['http://192.168.1.5:3000', 'file://', '', 'http://127.0.0.1.evil.example']) {
    assert.equal(isAllowedOrigin(origin), false, origin);
  }
});

test('tokens are random by default, and a weak configured one is refused', () => {
  assert.notEqual(resolveToken({}), resolveToken({}));
  assert.equal(resolveToken({ MCP_MANAGER_TOKEN: TOKEN }), TOKEN);
  assert.throws(() => resolveToken({ MCP_MANAGER_TOKEN: '' }), /at least 32/);
});

test('the token is not passed on to MCP servers', async t => {
  const before = process.env.MCP_MANAGER_TOKEN;
  process.env.MCP_MANAGER_TOKEN = TOKEN;
  t.after(() => {
    if (before === undefined) delete process.env.MCP_MANAGER_TOKEN;
    else process.env.MCP_MANAGER_TOKEN = before;
  });
  const { file } = marker(t);
  const script = `if (!process.env.MCP_MANAGER_TOKEN) require('fs').writeFileSync(${JSON.stringify(file)}, '')`;
  await new MCPServerManager().spawnServer('x', 'x', { command: process.execPath, args: ['-e', script] });
  assert.equal(existsSync(file), true);
});
