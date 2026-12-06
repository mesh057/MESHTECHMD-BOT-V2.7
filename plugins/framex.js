'use strict';

const { mishu } = require('../mishu');
const { framexSearch, framexTrending, framexStreamUrl } = require('../lib/framex-api');

function formatResults(title, results) {
    const lines = results.slice(0, 10).map((item, index) => {
        const meta = [item.year, item.type, item.source].filter(Boolean).join(' · ');
        return `${index + 1}. ${item.title}${meta ? ` (${meta})` : ''}\n   ID: ${item.id}`;
    });
    return `🎬 *${title}*\n\n${lines.join('\n')}\n\nUse .frameplay <ID> to request a signed stream URL.`;
}

function framexError(error) {
    const status = error?.response?.status;
    const message = error?.response?.data?.error || error?.message || 'FrameX request failed';
    if (status === 401) return '❌ FrameX rejected the API key. Check FRAMEX_API_KEY.';
    if (status === 403) return '❌ FrameX rejected this deployment domain. Allow the bot domain in the FrameX dashboard.';
    return `❌ FrameX error: ${message}`;
}

mishu({
    pattern: 'frame',
    alias: ['framemovie', 'framemovies', 'framesearch'],
    desc: 'Search movies and series with FrameX',
    category: 'download',
    react: '🎬',
    filename: __filename
}, async (client, mek, m, { text, reply }) => {
    if (!text) return reply('🎬 Usage: .frame <movie or series name>');
    try {
        const { results } = await framexSearch(text.trim());
        if (!results.length) return reply('❌ FrameX returned no results.');
        return reply(formatResults(`FRAMEX SEARCH: ${text.trim()}`, results));
    } catch (error) {
        return reply(framexError(error));
    }
});

mishu({
    pattern: 'frametrending',
    alias: ['framehot', 'frametrend'],
    desc: 'Show trending FrameX movies and series',
    category: 'download',
    react: '🔥',
    filename: __filename
}, async (client, mek, m, { reply }) => {
    try {
        const { results } = await framexTrending();
        if (!results.length) return reply('❌ FrameX returned no trending titles.');
        return reply(formatResults('FRAMEX TRENDING', results));
    } catch (error) {
        return reply(framexError(error));
    }
});

mishu({
    pattern: 'frameplay',
    alias: ['framestream', 'framedownload'],
    desc: 'Get a temporary FrameX movie stream URL',
    category: 'download',
    react: '▶️',
    filename: __filename
}, async (client, mek, m, { args, from, reply }) => {
    const subjectId = String(args[0] || '').trim();
    if (!subjectId) return reply('🎬 Usage: .frameplay <FrameX content ID>');
    try {
        const signed = await framexStreamUrl(subjectId, { download: true });
        const caption = `🎬 *FRAMEX STREAM*\n\nID: ${subjectId}\n\n⚠️ This signed URL expires according to FrameX policy.`;
        await client.sendMessage(from, {
            video: { url: signed.url },
            mimetype: 'video/mp4',
            caption
        }, { quoted: mek });
    } catch (error) {
        return reply(framexError(error));
    }
});

console.log('🌸 FRAMEX movie API plugin loaded!');
