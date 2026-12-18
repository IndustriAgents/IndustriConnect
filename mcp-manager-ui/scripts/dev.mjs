// Start the UI and its backend with a shared one-time token. Extra arguments go
// to Vite, for example: node scripts/dev.mjs --port 3001
import { randomBytes } from 'node:crypto';
import concurrently from 'concurrently';

const env = { MCP_MANAGER_TOKEN: randomBytes(32).toString('hex') };
const args = process.argv.slice(2).map((arg) => JSON.stringify(arg)).join(' ');

const { result } = concurrently(
  [
    { name: 'UI', command: `npm run dev:frontend -- ${args}`, env },
    // The UI always looks for the backend on this port.
    { name: 'API', command: 'npm run dev:backend', env: { ...env, PORT: '3003' } },
  ],
  { killOthersOn: ['failure', 'success'] },
);
result.catch(() => process.exit(1));
