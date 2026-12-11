'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
    extractDownloadUrl,
    extractTitle,
    extractMediaItems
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

test('normalizes nested movie and anime search rows', () => {
    const payload = {
        result: {
            movies: [
                { name: 'Movie One', href: 'https://example.test/movie-one' },
                { title: 'Anime One', url: 'https://example.test/anime-one', quality: 'HD' }
            ]
        }
    };
    assert.deepEqual(extractMediaItems(payload), [
        { title: 'Movie One', url: 'https://example.test/movie-one', description: '' },
        { title: 'Anime One', url: 'https://example.test/anime-one', description: 'HD' }
    ]);
});
