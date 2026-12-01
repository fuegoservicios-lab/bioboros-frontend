const KEY = 'mf_oauth_return_to';
const ALLOWED_PATHS = new Set(['/admin']);

export function setOAuthReturnTo(path) {
    if (!ALLOWED_PATHS.has(path)) return;
    try {
        sessionStorage.setItem(KEY, path);
    } catch {
        /* noop */
    }
}

export function consumeOAuthReturnTo() {
    try {
        const value = sessionStorage.getItem(KEY);
        sessionStorage.removeItem(KEY);
        return value && ALLOWED_PATHS.has(value) ? value : null;
    } catch {
        return null;
    }
}

export function clearOAuthReturnTo() {
    try {
        sessionStorage.removeItem(KEY);
    } catch {
        /* noop */
    }
}
