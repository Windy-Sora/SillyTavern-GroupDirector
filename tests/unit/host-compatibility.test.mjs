import '../../ui/sections/agents.js';
import { initAllSections } from '../../ui/sections/registry.js';
import { chatRequestBody } from '../../utils/chat-request-body.js';
import test from 'node:test';
import assert from 'node:assert/strict';

function fixture(t) {
    const previous = globalThis.fetch;
    const flags = { pluginEnabled: true, externalPluginEnabled: true };
    globalThis.fetch = () => assert.fail('No network calls');
    globalThis.__twintailPlugin__ = { getSettings: () => flags };
    t.after(() => { globalThis.fetch = previous; delete globalThis.__twintailPlugin__; });
    return flags;
}

import { hostCompatibilityHint } from '../../utils/host-compatibility.js';
import { createConnectionForm } from '../../muyu/ui/connection-form.js';

test('Host notice follows the connection selection and public flags in both languages', t => {
    const flags = fixture(t);
    assert.equal(hostCompatibilityHint('zh', true), '');
    globalThis.fetch.__twintailFetchWrapper__ = true;
    for (const lang of ['en', 'zh']) {
        const notes = [];
        const doc = { createElement: () => ({
            children: [], append(el) { this.children.push(el); }, addEventListener() {},
            setAttribute(k, v) { if (k === 'role' && v === 'note') notes.push(this); },
        }) };
        const form = createConnectionForm({ doc, parent: doc.createElement(), lang });
        assert.equal(notes[0].hidden, true);
        form.source.value = 'st';
        form.refreshOptions();
        assert.match(notes[0].textContent, lang === 'en' ? /TwinTail/ : /双马尾/);
        assert.match(notes[0].textContent, /SillyTavern-GroupDirector/);
        assert.equal(notes[0].hidden, false);
        flags.externalPluginEnabled = false;
        form.refreshHostHint();
        assert.equal(notes[0].hidden, true);
        flags.externalPluginEnabled = true;
        form.source.value = 'independent';
        form.refreshOptions();
        assert.equal(notes[0].textContent, '');
    }
    flags.pluginEnabled = false;
    assert.equal(hostCompatibilityHint('en', true), '');
    globalThis.__twintailPlugin__.getSettings = () => { throw Error('disposed'); };
    assert.equal(hostCompatibilityHint('zh', true), '');
});

test('An outer fetch wrapper keeps protection and hints only for the installed TwinTail instance', async t => {
    const flags = fixture(t);
    const json = JSON.stringify({ messages: [{ role: 'user', content: '开场 🦉' }] });
    const url = 'https://model.invalid/v1/chat/completions';
    const send = globalThis.fetch;
    const api = globalThis.__twintailPlugin__;
    const status = { instanceId: 'tt-one', installed: false };
    api.instanceId = status.instanceId;
    api.getStatus = () => status;
    const hint = () => hostCompatibilityHint('en', true);
    assert.equal(chatRequestBody(url, json, send), json);
    assert.equal(hint(), '');
    status.installed = true;
    assert.equal(await chatRequestBody(url, json, send).text(), json);
    assert.ok(hint());
    assert.equal(chatRequestBody('https://model.invalid/v1/decisions', json, send), json);
    flags.pluginEnabled = false;
    assert.equal(hint(), '');
    flags.pluginEnabled = true;
    status.instanceId = 'tt-stale';
    assert.equal(chatRequestBody(url, json, send), json);
    assert.equal(hint(), '');
    api.getStatus = () => { throw Error('disposed'); };
    assert.equal(chatRequestBody(url, json, send), json);
    assert.equal(hint(), '');
    delete globalThis.__twintailPlugin__;
    assert.equal(chatRequestBody(url, json, send), json);
    assert.equal(hint(), '');
});

test('Agent hint follows a live language change and keeps the product name on reopen', t => {
    fixture(t);
    globalThis.fetch.__twintailFetchWrapper__ = true;
    const settings = { lang: 'zh' };
    const handlers = new Map();
    let notice;
    const element = {
        length: 1,
        on(event, handler) { handlers.set(event, handler); return this; },
        off(event) { handlers.delete(event); return this; },
        text(value) { notice = value; return this; },
    };
    for (const method of ['empty', 'attr', 'hide', 'append', 'toggle', 'closest', 'children', 'find', 'prop', 'val']) {
        element[method] = () => element;
    }
    const previous = globalThis.$;
    globalThis.$ = () => element;
    t.after(() => { if (previous === undefined) delete globalThis.$; else globalThis.$ = previous; });
    initAllSections({ settings, AgentRegistry: { list: () => [] }, getContext: () => ({ mainApi: 'openai' }) });
    assert.match(notice, /双马尾/);
    settings.lang = 'en';
    handlers.get('change.gdHostHint')();
    assert.match(notice, /TwinTail.*SillyTavern-GroupDirector/);
    handlers.get('click.gdHostHint')();
    assert.match(notice, /TwinTail/);
    settings.lang = 'zh';
    handlers.get('change.gdHostHint')();
    assert.match(notice, /双马尾/);
});
