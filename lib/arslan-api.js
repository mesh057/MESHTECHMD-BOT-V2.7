'use strict';

const axios = require('axios');

const ARSLAN_BASE_URL = String(process.env.ARSLAN_API_BASE_URL || 'https://arslan-apis.apps.mistral.run').replace(/\/+$/, '');

function getArslanApiKey() {
    return String(process.env.ARSLAN_API_KEY || '').trim();
}

function extractDownloadUrl(payload) {
    const seen = new Set();
    const queue = [payload];
    const preferredKeys = [
        'download_url', 'downloadUrl', 'downloadURL', 'video_url', 'videoUrl',
        'audio_url', 'audioUrl', 'url', 'link', 'file', 'src'
    ];

    while (queue.length) {
        const current = queue.shift();
        if (!current || typeof current !== 'object' || seen.has(current)) continue;
        seen.add(current);

        for (const key of preferredKeys) {
            if (typeof current[key] === 'string' && /^https?:\/\//i.test(current[key])) {
                return current[key];
            }
        }

        for (const value of Object.values(current)) {
            if (value && typeof value === 'object') queue.push(value);
        }
    }
    return '';
}

function extractTitle(payload, fallback = 'MESH TECH MD media') {
    const candidates = [
        payload?.title,
        payload?.name,
        payload?.result?.title,
        payload?.result?.metadata?.title,
        payload?.data?.title,
        payload?.data?.metadata?.title
    ];
    return candidates.find(value => typeof value === 'string' && value.trim()) || fallback;
}

function extractMediaItems(payload) {
    const items = [];
    const seen = new Set();
    const queue = [payload];
    const titleKeys = ['title', 'name', 'movieTitle', 'animeTitle'];
    const urlKeys = ['url', 'link', 'href', 'watchUrl', 'downloadUrl', 'download_url'];

    while (queue.length) {
        const current = queue.shift();
        if (!current || typeof current !== 'object' || seen.has(current)) continue;
        seen.add(current);

        if (Array.isArray(current)) {
            for (const value of current) queue.push(value);
            continue;
        }

        const title = titleKeys.map(key => current[key]).find(value => typeof value === 'string' && value.trim());
        const url = urlKeys.map(key => current[key]).find(value => typeof value === 'string' && /^https?:\/\//i.test(value));
        if (title || url) {
            items.push({
                title: title || 'Untitled result',
                url: url || '',
                description: current.description || current.type || current.quality || ''
            });
        }

        for (const value of Object.values(current)) {
            if (value && typeof value === 'object') queue.push(value);
        }
    }

    return items.filter((item, index, list) =>
        list.findIndex(candidate => candidate.title === item.title && candidate.url === item.url) === index
    ).slice(0, 20);
}

async function arslanGet(path, params = {}, options = {}) {
    const apiKey = getArslanApiKey();
    const query = { ...params };
    if (apiKey) query.apikey = apiKey;

    try {
        const response = await axios.get(`${ARSLAN_BASE_URL}${path}`, {
            params: query,
            timeout: Number(options.timeout || process.env.ARSLAN_TIMEOUT_MS || 60000),
            headers: { 'User-Agent': 'MESH-TECH-MD/2.7' }
        });
        return response.data;
    } catch (error) {
        if (error.response?.status === 401 && !apiKey) {
            const missing = new Error('ARSLAN_API_KEY is not configured. Add the free key from arslan-apis.apps.mistral.run/signup.html to the bot host secrets.');
            missing.code = 'ARSLAN_API_KEY_MISSING';
            throw missing;
        }
        throw error;
    }
}

async function arslanDownload(path, params, type = 'video', options = {}) {
    const payload = await arslanGet(path, params, options);
    const downloadUrl = extractDownloadUrl(payload);
    if (!downloadUrl) throw new Error('Arslan API returned no downloadable media URL');

    return {
        success: true,
        downloadUrl,
        title: extractTitle(payload),
        thumbnail: payload?.thumbnail || payload?.result?.metadata?.thumbnail || payload?.data?.thumbnail || '',
        duration: payload?.duration || payload?.result?.duration || payload?.result?.metadata?.duration || '',
        quality: payload?.quality || payload?.result?.quality || payload?.result?.metadata?.quality || (type === 'audio' ? 'mp3' : 'mp4'),
        source: 'Arslan APIs'
    };
}

module.exports = {
    ARSLAN_BASE_URL,
    getArslanApiKey,
    extractDownloadUrl,
    extractTitle,
    extractMediaItems,
    arslanGet,
    arslanDownload
};
