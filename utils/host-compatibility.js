import { hasTwinTailInterceptor } from './twintail.js';

// Read only public flags. A wrapper does not establish a per-request whitelist decision.
export function hostCompatibilityHint(lang, hostSelected) {
    if (!hostSelected) return '';
    try {
        if (!hasTwinTailInterceptor()) return '';
        const settings = globalThis.__twintailPlugin__?.getSettings?.();
        if (settings?.pluginEnabled === false || settings?.externalPluginEnabled === false) return '';
    } catch {
        // A third-party getter must never block connection settings.
        return '';
    }
    return lang === 'en'
        ? 'TwinTail may rewrite plugin prompts or tools sent through SillyTavern. If requests fail, set SillyTavern-GroupDirector to Bypass in TwinTail’s plugin whitelist, turn off processing for non-story plugins, or use a separate API.'
        : '双马尾可能改写酒馆代发的插件提示词或工具。若调用异常，请在双马尾插件白名单中将 SillyTavern-GroupDirector 设为「放行」，或关闭「对正文外插件生效」。也可改用独立接口。';
}
