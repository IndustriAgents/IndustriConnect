const STORAGE_KEY = 'industriconnect-session-token';

/**
 * The backend token for this tab, or null.
 *
 * It arrives in the URL fragment, which browsers never send to a server. It is
 * moved to sessionStorage so it leaves the address bar but survives a reload.
 */
export function readSessionToken(): string | null {
    const { hash, pathname, search } = window.location;
    const token = new URLSearchParams(hash.slice(1)).get('token');
    if (token) {
        sessionStorage.setItem(STORAGE_KEY, token);
        window.history.replaceState(null, '', pathname + search);
    }
    return sessionStorage.getItem(STORAGE_KEY);
}
