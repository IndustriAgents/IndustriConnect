import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export const TOKEN_VARIABLE = 'MCP_MANAGER_TOKEN';
const MIN_TOKEN_LENGTH = 32;
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Use the launcher's token, or make one when the backend is started alone. */
export function resolveToken(env: NodeJS.ProcessEnv = process.env): string {
    const configured = env[TOKEN_VARIABLE];
    if (configured === undefined) return randomBytes(32).toString('hex');
    if (configured.length < MIN_TOKEN_LENGTH) {
        throw new Error(`${TOKEN_VARIABLE} must have at least ${MIN_TOKEN_LENGTH} characters`);
    }
    return configured;
}

export function tokenMatches(candidate: unknown, token: string): boolean {
    if (typeof candidate !== 'string') return false;
    const digest = (value: string) => createHash('sha256').update(value).digest();
    return timingSafeEqual(digest(candidate), digest(token));
}

/**
 * Browsers always send Origin on a WebSocket, so a page from any other site is
 * refused here. Clients without an Origin are not browsers; they still need the
 * token.
 */
export function isAllowedOrigin(origin: string | undefined): boolean {
    if (origin === undefined) return true;
    try {
        const url = new URL(origin);
        return ['http:', 'https:'].includes(url.protocol) && LOOPBACK_HOSTS.has(url.hostname);
    } catch {
        return false;
    }
}
