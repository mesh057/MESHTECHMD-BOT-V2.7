'use strict';

const axios = require('axios');

const API_BASE_URL = 'https://apis-bj-dev.vercel.app';
const MAX_RESPONSE_BYTES = 12 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 45000;

function getApiKey() {
    return String(process.env.BJ_DEV_API_KEY || '').trim();
}

function buildEndpointUrl(path, params = {}) {
    if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) {
        throw new TypeError('API path must be an absolute path on the BJ Dev API host.');
    }
    const url = new URL(path, API_BASE_URL);
    if (url.origin !== API_BASE_URL) throw new TypeError('Unexpected API host.');
    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null && value !== '') {
            url.searchParams.set(key, String(value));
        }
    }
    return url;
}

async function requestApi(path, params = {}) {
    const apiKey = getApiKey();
    if (!apiKey) {
        const error = new Error('BJ_DEV_API_KEY is not configured. Add your own API key in the host secret settings or local .env.');
        error.code = 'BJ_DEV_API_KEY_MISSING';
        throw error;
    }

    const url = buildEndpointUrl(path, params);
    // The provider's own API console submits the key in both locations.
    // Keep the header for standard clients; the query parameter is required by
    // some documented routes. Never log this URL because it contains a secret.
    url.searchParams.set('apikey', apiKey);
    let response;
    try {
        response = await axios.get(url.toString(), {
            timeout: REQUEST_TIMEOUT_MS,
            responseType: 'arraybuffer',
            maxContentLength: MAX_RESPONSE_BYTES,
            maxBodyLength: MAX_RESPONSE_BYTES,
            headers: {
                'x-apikey': apiKey,
                'Accept': 'application/json, image/*, audio/*, application/octet-stream'
            },
            validateStatus: () => true
        });
    } catch (cause) {
        const error = new Error(cause.code === 'ECONNABORTED'
            ? 'The BJ Dev API request timed out.'
            : 'Could not reach the BJ Dev API.');
        error.cause = cause;
        throw error;
    }

    const contentType = String(response.headers?.['content-type'] || '').split(';')[0].toLowerCase();
    const data = Buffer.isBuffer(response.data) ? response.data : Buffer.from(response.data || '');
    const looksLikeJson = contentType.includes('json') || /^[\s]*[\[{]/.test(data.toString('utf8', 0, Math.min(data.length, 128)));
    let payload = data;
    if (looksLikeJson) {
        try {
            payload = JSON.parse(data.toString('utf8'));
        } catch {
            payload = { message: data.toString('utf8').slice(0, 1000) };
        }
    }

    if (response.status < 200 || response.status >= 300) {
        const detail = getResponseMessage(payload);
        const error = new Error(response.status === 401 || response.status === 403
            ? 'BJ Dev rejected the API key. Check that BJ_DEV_API_KEY is valid and active.'
            : `BJ Dev API returned HTTP ${response.status}${detail ? `: ${detail}` : '.'}`);
        error.status = response.status;
        throw error;
    }

    return { data: payload, contentType, status: response.status };
}

function getResponseMessage(value) {
    if (typeof value === 'string') return value.slice(0, 300);
    if (!value || typeof value !== 'object') return '';
    for (const key of ['error', 'message', 'detail', 'reason']) {
        if (typeof value[key] === 'string' && value[key]) return value[key].slice(0, 300);
    }
    return '';
}

function extractText(value, depth = 0) {
    if (depth > 5 || value === null || value === undefined) return '';
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        return String(value);
    }
    if (Array.isArray(value)) {
        return value.map(item => extractText(item, depth + 1)).filter(Boolean).join('\n');
    }
    if (typeof value !== 'object') return '';

    for (const key of ['translation', 'translatedText', 'translated', 'answer', 'response', 'text', 'output', 'result', 'data', 'message']) {
        if (value[key] !== undefined) {
            const found = extractText(value[key], depth + 1);
            if (found) return found;
        }
    }
    return JSON.stringify(value, null, 2);
}

function findUrl(value, depth = 0) {
    if (depth > 5 || value === null || value === undefined) return '';
    if (typeof value === 'string') return /^https:\/\//i.test(value.trim()) ? value.trim() : '';
    if (Array.isArray(value)) {
        for (const item of value) {
            const found = findUrl(item, depth + 1);
            if (found) return found;
        }
        return '';
    }
    if (typeof value !== 'object') return '';
    for (const key of ['url', 'audio_url', 'audioUrl', 'image_url', 'imageUrl', 'download', 'qr', 'qrcode', 'result', 'data']) {
        if (value[key] !== undefined) {
            const found = findUrl(value[key], depth + 1);
            if (found) return found;
        }
    }
    return '';
}

function findDataUri(value, mediaType, depth = 0) {
    if (depth > 5 || value === null || value === undefined) return '';
    if (typeof value === 'string') {
        const match = value.trim().match(new RegExp(`^data:${mediaType}\\/[a-z0-9.+-]+;base64,([a-z0-9+/=]+)$`, 'i'));
        return match ? match[0] : '';
    }
    if (Array.isArray(value)) {
        for (const item of value) {
            const found = findDataUri(item, mediaType, depth + 1);
            if (found) return found;
        }
        return '';
    }
    if (typeof value !== 'object') return '';
    for (const key of ['audio', 'audio_data', 'audioData', 'image', 'image_data', 'imageData', 'qr', 'qrcode', 'result', 'data']) {
        if (value[key] !== undefined) {
            const found = findDataUri(value[key], mediaType, depth + 1);
            if (found) return found;
        }
    }
    return '';
}

module.exports = {
    API_BASE_URL,
    MAX_RESPONSE_BYTES,
    buildEndpointUrl,
    extractText,
    findDataUri,
    findUrl,
    getApiKey,
    getResponseMessage,
    requestApi
};
