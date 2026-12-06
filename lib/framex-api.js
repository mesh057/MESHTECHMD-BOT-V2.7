'use strict';

const axios = require('axios');

const FRAMEX_BASE_URL = process.env.FRAMEX_BASE_URL || 'https://framex.wolvarex.com/api';

function getFramexKey() {
    return String(process.env.FRAMEX_API_KEY || '').trim();
}

function framexHeaders() {
    const key = getFramexKey();
    if (!key) throw new Error('FRAMEX_API_KEY is not configured');
    return { 'X-API-Key': key, 'User-Agent': 'MESH-TECH-MD/2.7' };
}

async function framexGet(path, params = {}, options = {}) {
    const response = await axios.get(`${FRAMEX_BASE_URL}${path}`, {
        params,
        headers: framexHeaders(),
        timeout: Number(options.timeout || process.env.FRAMEX_TIMEOUT_MS || 30000)
    });
    return response.data;
}

function normalizeResults(payload) {
    const results = Array.isArray(payload?.results)
        ? payload.results
        : Array.isArray(payload?.data?.results)
            ? payload.data.results
            : Array.isArray(payload?.data)
                ? payload.data
                : [];
    return results.filter(item => item && typeof item === 'object').map(item => ({
        id: item.contentId || item.id || item.subjectId || '',
        title: item.title || item.name || 'Untitled',
        year: item.year || '',
        type: item.type || item.contentType || '',
        source: item.source || 'moviebox',
        poster: item.poster || item.thumbnail || item.cover || '',
        slug: item.slug || ''
    })).filter(item => item.id || item.title);
}

async function framexSearch(query, page = 1) {
    const payload = await framexGet('/v1/search', { q: query, page });
    return { payload, results: normalizeResults(payload) };
}

async function framexTrending(page = 1) {
    const payload = await framexGet('/v1/movies/trending', { page });
    return { payload, results: normalizeResults(payload) };
}

async function framexStreamUrl(subjectId, options = {}) {
    const payload = await framexGet('/v1/stream-url', {
        subjectId,
        resolution: options.resolution || '720',
        download: options.download ? '1' : undefined,
        lang: options.lang,
        se: options.se,
        ep: options.ep
    });
    const url = payload?.url || payload?.streamUrl || payload?.data?.url || payload?.data?.streamUrl;
    if (!url) throw new Error('FrameX returned no signed stream URL');
    return { ...payload, url };
}

module.exports = {
    FRAMEX_BASE_URL,
    getFramexKey,
    framexGet,
    framexSearch,
    framexTrending,
    framexStreamUrl,
    normalizeResults
};
