import { chatRequestBody } from '../../utils/chat-request-body.js';
import { createCaller } from '../../utils/custom-api.js';
import { createHttpTransport } from '../../muyu/model/http-transport.js';
import test from 'node:test';
import assert from 'node:assert/strict';

const url = 'https://model.invalid/v1/chat/completions';
const json = JSON.stringify({ messages: [{ role: 'user', content: '你好🦉 {{LATEST_USER_INPUT}}' }] });

test('Only a marked Chat Completions transport changes body representation', async () => {
    const send = () => {};
    assert.equal(chatRequestBody(url, json, send), json);
    send.__twintailFetchWrapper__ = true;
    const body = chatRequestBody(url, json, send);
    assert.equal(body.type, 'application/json');
    assert.deepEqual(new Uint8Array(await body.arrayBuffer()), new TextEncoder().encode(json));
    for (const path of ['responses', 'messages', 'decisions', 'models']) {
        assert.equal(chatRequestBody('https://model.invalid/v1/' + path, json, send), json);
    }
    assert.equal(chatRequestBody(url, undefined, send), undefined);
    Object.defineProperty(send, '__twintailFetchWrapper__', { get() { throw Error('unavailable'); } });
    assert.equal(chatRequestBody(url, json, send), json);
});

test('Custom generation and probe protect only marked Chat requests', async t => {
    const original = globalThis.fetch;
    t.after(() => { globalThis.fetch = original; });
    const requests = [];
    globalThis.fetch = async (_, init) => {
        requests.push(init.body);
        return Response.json({ choices: [{ message: { content: 'ok' } }] });
    };
    const config = { useCustom: true, endpoint: 'https://model.invalid', model: 'fixture' };
    const caller = createCaller(config);
    await caller.generate(json);
    globalThis.fetch.__twintailFetchWrapper__ = true;
    await caller.generate(json);
    assert.equal((await caller.test()).ok, true);
    await createCaller({ ...config, protocol: 'anthropic' }).generate(json);
    assert.equal(requests.length, 4);
    assert.equal(typeof requests[0], 'string');
    assert.equal(await requests[1].text(), requests[0]);
    assert.equal(JSON.parse(await requests[2].text()).messages[0].content, 'Hi');
    assert.equal(typeof requests[3], 'string');
});

test('Muyu uses the captured fetch and preserves payload, signal and single dispatch', async () => {
    const signal = new AbortController().signal;
    const payload = { ...JSON.parse(json), tools: [{ type: 'function' }], stream: false };
    const seen = [];
    const fetchImpl = async (_, init) => { seen.push(init); return Response.json({ ok: true }); };
    fetchImpl.__twintailFetchWrapper__ = true;
    const post = createHttpTransport({ fetchImpl });
    await post({ endpoint: url }, payload, signal);
    await post({ endpoint: 'https://model.invalid/v1/responses' }, payload, signal);
    assert.equal(seen.length, 2);
    assert.equal(seen[0].signal, signal);
    assert.equal(await seen[0].body.text(), JSON.stringify(payload));
    assert.equal(seen[1].body, JSON.stringify(payload));
});
