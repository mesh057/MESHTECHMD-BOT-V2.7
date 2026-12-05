'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const axios = require('axios');
const {
    buildEndpointUrl,
    extractText,
    findDataUri,
    findUrl,
    requestApi
} = require('../lib/bjDevApi');

test('buildEndpointUrl encodes query values and rejects paths outside the provider origin', () => {
    const url = buildEndpointUrl('/tools/translator', { text: 'hello & goodbye', to: 'sw' });
    assert.equal(url.origin, 'https://apis-bj-dev.vercel.app');
    assert.equal(url.pathname, '/tools/translator');
    assert.equal(url.searchParams.get('text'), 'hello & goodbye');
    assert.throws(() => buildEndpointUrl('//example.com/path'), /absolute path/);
    assert.throws(() => buildEndpointUrl('https://example.com/path'), /absolute path/);
});

test('extractText handles nested API result objects and arrays', () => {
    assert.equal(extractText({ status: true, data: { result: { translation: 'Habari za asubuhi' } } }), 'Habari za asubuhi');
    assert.equal(extractText([{ text: 'one' }, { text: 'two' }]), 'one\ntwo');
});

test('findUrl only accepts HTTPS URLs from media result fields', () => {
    assert.equal(findUrl({ data: { audio_url: 'https://cdn.example/audio.mp3' } }), 'https://cdn.example/audio.mp3');
    assert.equal(findUrl({ url: 'http://example.com/image.png' }), '');
});

test('findDataUri extracts base64 data only for the requested media type', () => {
    const response = { data: { qr: 'data:image/png;base64,aGVsbG8=' } };
    assert.equal(findDataUri(response, 'image'), 'data:image/png;base64,aGVsbG8=');
    assert.equal(findDataUri(response, 'audio'), '');
});

test('requestApi requires a configured key before making a request', async () => {
    const originalKey = process.env.BJ_DEV_API_KEY;
    const originalGet = axios.get;
    delete process.env.BJ_DEV_API_KEY;
    axios.get = async () => { throw new Error('request should not happen'); };
    try {
        await assert.rejects(requestApi('/tools/translator', { text: 'hello', to: 'sw' }), {
            code: 'BJ_DEV_API_KEY_MISSING'
        });
    } finally {
        axios.get = originalGet;
        if (originalKey === undefined) delete process.env.BJ_DEV_API_KEY;
        else process.env.BJ_DEV_API_KEY = originalKey;
    }
});

test("requestApi sends the API key using the provider's documented header and query parameter", async () => {
    const originalKey = process.env.BJ_DEV_API_KEY;
    const originalGet = axios.get;
    process.env.BJ_DEV_API_KEY = 'test-key';
    let captured;
    axios.get = async (url, options) => {
        captured = { url, options };
        return {
            status: 200,
            headers: { 'content-type': 'application/json; charset=utf-8' },
            data: Buffer.from('{"translation":"hello"}')
        };
    };
    try {
        const result = await requestApi('/tools/translator', { text: 'hi', to: 'fr' });
        assert.equal(result.data.translation, 'hello');
        assert.equal(captured.options.headers['x-apikey'], 'test-key');
        assert.equal(new URL(captured.url).searchParams.get('apikey'), 'test-key');
        assert.equal(new URL(captured.url).searchParams.get('text'), 'hi');
    } finally {
        axios.get = originalGet;
        if (originalKey === undefined) delete process.env.BJ_DEV_API_KEY;
        else process.env.BJ_DEV_API_KEY = originalKey;
    }
});
