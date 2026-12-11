'use strict';

const { mishu } = require('../mishu');
const { arslanGet, extractMediaItems } = require('../lib/arslan-api');

function formatResults(title, query, items) {
    const lines = items.map((item, index) =>
        `${index + 1}. ${item.title}${item.description ? ` — ${item.description}` : ''}${item.url ? `\n   ${item.url}` : ''}`
    );
    return `🎞️ *${title}*\n\n🔎 *Search:* ${query}\n\n${lines.join('\n')}\n\nOpen a result link to continue.`;
}

async function searchAnime(query) {
    const attempts = [
        () => arslanGet('/movie/anime', { q: query, text: query }, { timeout: 45000 }),
        () => arslanGet('/anime/pahesearch', { q: query }, { timeout: 45000 }),
        () => arslanGet('/movie/animexinSearch', { q: query, text: query }, { timeout: 45000 })
    ];
    let lastError;
    for (const attempt of attempts) {
        try {
            const items = extractMediaItems(await attempt());
            if (items.length) return items;
        } catch (error) {
            lastError = error;
        }
    }
    if (lastError) throw lastError;
    return [];
}

mishu({
    pattern: 'anime',
    alias: ['animesearch', 'animexin', 'pahe'],
    desc: '🎞️ Search anime using Arslan APIs',
    category: 'download',
    react: '🎞️',
    filename: __filename
}, async (mishu, mek, m, { text, reply }) => {
    const query = String(text || '').trim();
    if (!query) return reply('🎞️ Example: .anime Naruto');

    try {
        const items = await searchAnime(query);
        if (!items.length) return reply('🎞️ No anime results found. Try another title.');
        return reply(formatResults('ARSLAN ANIME SEARCH', query, items));
    } catch (error) {
        console.error('[Anime] Arslan API error:', error.message);
        return reply(`❌ Anime search failed: ${error.message}`);
    }
});

mishu({
    pattern: 'animedl',
    alias: ['animeget'],
    desc: '📥 Open an Arslan anime result URL',
    category: 'download',
    react: '📥',
    filename: __filename
}, async (mishu, mek, m, { text, reply }) => {
    const url = String(text || '').trim();
    if (!/^https?:\/\//i.test(url)) return reply('📥 Provide the anime result URL after .animedl');
    return reply(`📥 Open this anime result to continue:\n${url}`);
});

module.exports = { searchAnime, formatResults };
