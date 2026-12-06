'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeResponse } = require('../lib/redx-downloader');

test('normalizes RedX video and audio arrays', () => {
    const payload = {
        success: true,
        data: {
            title: 'Example',
            video: [{ type: 'video', url: 'https://media.example/video.mp4', extension: 'mp4', quality: '360' }],
            audio: [{ type: 'audio', url: 'https://media.example/audio.m4a', extension: 'm4a', quality: '128' }]
        }
    };
    assert.equal(normalizeResponse(payload, 'video').downloadUrl, 'https://media.example/video.mp4');
    assert.equal(normalizeResponse(payload, 'audio').downloadUrl, 'https://media.example/audio.m4a');
});

test('supports legacy result download fields', () => {
    const result = normalizeResponse({ result: { download_url: 'https://media.example/file.mp4', title: 'Legacy' } }, 'video');
    assert.equal(result.success, true);
    assert.equal(result.downloadUrl, 'https://media.example/file.mp4');
    assert.equal(result.title, 'Legacy');
});

test('rejects malformed responses without a media URL', () => {
    const result = normalizeResponse({ statusCode: 200, success: true, data: { title: 'Missing media' } }, 'video');
    assert.equal(result.success, false);
});
