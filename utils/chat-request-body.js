import { hasTwinTailInterceptor } from './twintail.js';

// TwinTail 5.6.30 rewrites string Chat Completions bodies, including tool definitions.
// Keep the same UTF-8 JSON on the wire.
export function chatRequestBody(url, json, fetchImpl) {
    if (typeof json !== 'string' || typeof url !== 'string' || !url.endsWith('/chat/completions')) return json;
    try {
        if (hasTwinTailInterceptor(fetchImpl) && typeof Blob === 'function') {
            return new Blob([json], { type: 'application/json' });
        }
    } catch {
        // Optional compatibility only. Fall back before dispatch, never replay a request.
    }
    return json;
}
