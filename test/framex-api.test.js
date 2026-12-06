'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeResults } = require('../lib/framex-api');

test('normalizes FrameX contentId results', () => {
    const results = normalizeResults({ results: [
        { contentId: '123', title: 'Example Movie', year: '2024', type: 'movie', source: 'moviebox', poster: 'https://img.example/poster.jpg' }
    ] });
    assert.deepEqual(results[0], {
        id: '123', title: 'Example Movie', year: '2024', type: 'movie', source: 'moviebox',
        poster: 'https://img.example/poster.jpg', slug: ''
    });
});

test('normalizes nested FrameX results and filters unusable entries', () => {
    const results = normalizeResults({ data: { results: [
        { id: '456', name: 'Series', contentType: 'series' },
        null
    ] } });
    assert.equal(results.length, 1);
    assert.equal(results[0].id, '456');
    assert.equal(results[0].title, 'Series');
});
