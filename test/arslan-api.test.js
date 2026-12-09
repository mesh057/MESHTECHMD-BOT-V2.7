'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
    extractDownloadUrl,
    extractTitle
} = require('../lib/arslan-api');

test('extracts nested Arslan download URLs and metadata', () => {
    const payload = {
        status: true,
        result: {
            metadata: { title: 'Example video', thumbnail: 'https://img.example/thumb.jpg' },
            download: { url: 'https://cdn.example/video.mp4' }
        }
    };
    assert.equal(extractDownloadUrl(payload), 'https://cdn.example/video.mp4');
    assert.equal(extractTitle(payload), 'Example video');
});
