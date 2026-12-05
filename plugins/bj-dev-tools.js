'use strict';

const { mishu } = require('../mishu');
const { requestApi, extractText, findDataUri, findUrl } = require('../lib/bjDevApi');

const MAX_TEXT_LENGTH = 1500;
const MAX_REPLY_LENGTH = 3500;

function compact(value) {
    const text = String(value || '').trim();
    return text.length > MAX_REPLY_LENGTH ? `${text.slice(0, MAX_REPLY_LENGTH)}…` : text;
}

function getPayloadText(data) {
    const text = extractText(data);
    return compact(text || 'The API returned an empty response.');
}

async function reportError(reply, error, command) {
    console.error(`[BJ Dev ${command}]`, error.message);
    if (error.code === 'BJ_DEV_API_KEY_MISSING') {
        return reply('This command needs your own BJ Dev API key. Add it as BJ_DEV_API_KEY in the bot host secrets or local .env, then restart the bot.');
    }
    return reply(`BJ Dev ${command} failed: ${error.message}`);
}

mishu({
    pattern: 'translate',
    alias: ['tr', 'trans'],
    desc: 'Translate text using the BJ Dev API',
    category: 'utility',
    react: '🌐',
    filename: __filename,
    use: '<target language> | <text>'
}, async (conn, mek, m, { from, q, reply }) => {
    const splitAt = String(q || '').indexOf('|');
    if (splitAt < 1) {
        return reply('Usage: .translate <language> | <text>\nExample: .translate sw | Good morning');
    }
    const target = q.slice(0, splitAt).trim();
    const text = q.slice(splitAt + 1).trim();
    if (!target || !text || text.length > MAX_TEXT_LENGTH) {
        return reply(`Provide a target language and text (maximum ${MAX_TEXT_LENGTH} characters).`);
    }
    try {
        const { data } = await requestApi('/tools/translator', { text, to: target, from: 'auto' });
        return reply(`🌐 *Translation to ${target}:*\n\n${getPayloadText(data)}`);
    } catch (error) {
        return reportError(reply, error, 'translation');
    }
});

mishu({
    pattern: 'currency',
    alias: ['convertcurrency', 'fx'],
    desc: 'Convert an amount between currencies using the BJ Dev API',
    category: 'utility',
    react: '💱',
    filename: __filename,
    use: '<amount> <from currency> <to currency>'
}, async (conn, mek, m, { q, reply }) => {
    const match = String(q || '').trim().match(/^([0-9]+(?:\.[0-9]{1,6})?)\s+([a-z]{3})\s+([a-z]{3})$/i);
    if (!match) {
        return reply('Usage: .currency <amount> <from> <to>\nExample: .currency 10 USD KES');
    }
    const [, amount, fromCurrency, toCurrency] = match;
    try {
        const { data } = await requestApi('/tools/currency-converter', {
            From: fromCurrency.toUpperCase(),
            To: toCurrency.toUpperCase(),
            Amount: amount
        });
        return reply(`💱 *Currency conversion*\n${amount} ${fromCurrency.toUpperCase()} → ${toCurrency.toUpperCase()}\n\n${getPayloadText(data)}`);
    } catch (error) {
        return reportError(reply, error, 'currency conversion');
    }
});

mishu({
    pattern: 'speak',
    alias: ['tts', 'say'],
    desc: 'Convert text to speech using the BJ Dev API',
    category: 'utility',
    react: '🗣️',
    filename: __filename,
    use: '<text>'
}, async (conn, mek, m, { from, q, reply }) => {
    const text = String(q || '').trim();
    if (!text) return reply('Usage: .speak <text>\nExample: .speak Hello from MESH TECH MD');
    if (text.length > MAX_TEXT_LENGTH) return reply(`Text must be ${MAX_TEXT_LENGTH} characters or fewer.`);
    try {
        const { data, contentType } = await requestApi('/media/tts-pro', { text });
        if (contentType.startsWith('audio/')) {
            return conn.sendMessage(from, {
                audio: data,
                mimetype: contentType === 'audio/ogg' ? 'audio/ogg; codecs=opus' : contentType,
                ptt: false
            }, { quoted: mek });
        }
        const audioDataUri = findDataUri(data, 'audio');
        if (audioDataUri) {
            const [, subtype, base64] = audioDataUri.match(/^data:audio\/([a-z0-9.+-]+);base64,([a-z0-9+/=]+)$/i);
            return conn.sendMessage(from, {
                audio: Buffer.from(base64, 'base64'),
                mimetype: `audio/${subtype}`,
                ptt: false
            }, { quoted: mek });
        }
        const audioUrl = findUrl(data);
        if (audioUrl) {
            return conn.sendMessage(from, { audio: { url: audioUrl }, mimetype: 'audio/mpeg', ptt: false }, { quoted: mek });
        }
        return reply(`The speech endpoint returned an unexpected response:\n${getPayloadText(data)}`);
    } catch (error) {
        return reportError(reply, error, 'text-to-speech');
    }
});

mishu({
    pattern: 'qr',
    alias: ['qrcode', 'makeqr'],
    desc: 'Create a QR code from text or a URL using the BJ Dev API',
    category: 'utility',
    react: '🔳',
    filename: __filename,
    use: '<text or URL>'
}, async (conn, mek, m, { from, q, reply }) => {
    const message = String(q || '').trim();
    if (!message) return reply('Usage: .qr <text or URL>\nExample: .qr https://example.com');
    if (message.length > MAX_TEXT_LENGTH) return reply(`QR content must be ${MAX_TEXT_LENGTH} characters or fewer.`);
    try {
        const { data, contentType } = await requestApi('/tools/dynamic-qr', { message });
        if (contentType.startsWith('image/')) {
            return conn.sendMessage(from, { image: data, caption: '🔳 Your QR code' }, { quoted: mek });
        }
        const imageDataUri = findDataUri(data, 'image');
        if (imageDataUri) {
            const [, subtype, base64] = imageDataUri.match(/^data:image\/([a-z0-9.+-]+);base64,([a-z0-9+/=]+)$/i);
            return conn.sendMessage(from, {
                image: Buffer.from(base64, 'base64'),
                mimetype: `image/${subtype}`,
                caption: '🔳 Your QR code'
            }, { quoted: mek });
        }
        const imageUrl = findUrl(data);
        if (imageUrl) {
            return conn.sendMessage(from, { image: { url: imageUrl }, caption: '🔳 Your QR code' }, { quoted: mek });
        }
        return reply(`The QR endpoint returned an unexpected response:\n${getPayloadText(data)}`);
    } catch (error) {
        return reportError(reply, error, 'QR generation');
    }
});

module.exports = { compact, getPayloadText, MAX_TEXT_LENGTH, MAX_REPLY_LENGTH };
