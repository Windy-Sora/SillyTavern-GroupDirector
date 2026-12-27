// TwinTail 5.6.30 can sit below another extension's fetch wrapper. Check the
// public installation state only when the fast marker is missing. Do not
// cache it: TwinTail can unload, reinstall or replace its wrapper at runtime.
export function hasTwinTailInterceptor(fetchImpl = globalThis.fetch) {
    if (typeof fetchImpl !== 'function') return false;
    try {
        if (fetchImpl.__twintailFetchWrapper__ === true) return true;
        const api = globalThis.__twintailPlugin__;
        const id = api?.instanceId;
        if (typeof id !== 'string' || !id || typeof api.getStatus !== 'function') return false;
        const status = api.getStatus();
        return status?.installed === true && status.instanceId === id;
    } catch {
        return false;
    }
}
