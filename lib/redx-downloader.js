'use strict';

const axios = require('axios');

const REDX_ENDPOINT = process.env.REDX_DOWNLOAD_URL ||
    'https://redxapi-596c345ce538.herokuapp.com/api/v1/universal/download';
const REDX_API_KEY = process.env.REDX_API_KEY || 'redx';

function firstMedia(items, preferredExtensions = []) {
    if (!Array.isArray(items)) return null;
    const candidates = items.filter(item => item && typeof item.url === 'string' && item.url);
    if (!candidates.length) return null;
    for (const extension of preferredExtensions) {
        const match = candidates.find(item => String(item.extension || '').toLowerCase() === extension);
        if (match) return match;
    }
    return candidates[0];
}

function normalizeResponse(payload, type) {
    const data = payload?.data || payload?.result || payload || {};
    const media = type === 'audio'
        ? firstMedia(data.audio || data.audios, ['mp3', 'm4a', 'aac', 'ogg'])
        : firstMedia(data.video || data.videos, ['mp4', 'webm']);
    const fallback = firstMedia(data.medias, type === 'audio' ? ['mp3', 'm4a'] : ['mp4']);
    const selected = media || fallback;
    const downloadUrl = selected?.url || data.download_url || data.downloadUrl || data.url || payload?.url;

    if (!downloadUrl) return { success: false, error: 'RedX returned no downloadable media URL' };

    return {
        success: true,
        downloadUrl,
        title: data.title || payload?.title || 'MESH TECH MD media',
        thumbnail: data.thumbnail || payload?.thumbnail || '',
        author: data.author || '',
        duration: data.duration || '',
        quality: selected?.quality || selected?.label || '',
        extension: selected?.extension || (type === 'audio' ? 'm4a' : 'mp4'),
        source: payload?.source || 'RedX'
    };
}

async function redxDownload(url, type = 'video', options = {}) {
    if (!url) throw new Error('A media URL is required');
    const timeout = Number(options.timeout || process.env.REDX_TIMEOUT_MS || 60000);
    const response = await axios.get(REDX_ENDPOINT, {
        params: { url, apiKey: REDX_API_KEY },
        timeout,
        headers: { 'User-Agent': 'MESH-TECH-MD/2.7' }
    });
    const result = normalizeResponse(response.data, type);
    if (!result.success) throw new Error(result.error);
    return result;
}

module.exports = { redxDownload, normalizeResponse, REDX_ENDPOINT };
