import express from 'express';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { resolveToken, TOKEN_VARIABLE } from './access.js';
import { MCPWebSocketServer } from './websocket-server.js';

// This service starts any command its client asks for, so it is never offered
// on a network interface. There is deliberately no setting to change that.
const HOST = '127.0.0.1';
const PORT = parseInt(process.env.PORT || '3003', 10);
const token = resolveToken();

const app = express();
const publicPath = path.join(process.cwd(), 'public');
app.use(express.static(publicPath));

app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'mcp-backend' });
});

// Fallback to index.html for SPA routing
app.get('*', (_req, res) => {
    res.sendFile(path.join(publicPath, 'index.html'));
});

const server = createServer(app);
new MCPWebSocketServer(server, token);

server.listen(PORT, HOST, () => {
    console.log(`[HTTP+WS] Server running on http://${HOST}:${PORT}`);
    if (process.env[TOKEN_VARIABLE] === undefined) {
        const servesUi = existsSync(path.join(publicPath, 'index.html'));
        console.log(servesUi
            ? `Open http://${HOST}:${PORT}/#token=${token}`
            : `Access token for the UI: add #token=${token} to its address`);
    }
});
