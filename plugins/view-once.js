// ============================================
// MESH TECH MD — VIEW-ONCE TOOLS
// ============================================

const { mishu } = require('../mishu');
const settings = require('../settings');
const {
    autoForwardViewOnce,
    downloadViewOnce,
    getQuotedRaw,
    isAutoForwardEnabled,
    ownerJids,
    sendViewOnce,
    setAutoForwardEnabled,
    unwrapViewOnceMessage
} = require('../lib/view-once');

const positiveKeywords = [
    '🌸', '💖', '✨', '🎀', '💕', '💝', '🌺', '🦋', '👸', '💗',
    'nice', 'good', 'cute', 'beautiful', 'gorgeous', 'lovely', 'wow',
    'super', 'amazing', 'queen', 'princess', '😍', '🥰', '🌝', '🥵',
    '💋', '👍', '🌚', '😩'
];

const VIEW_ONCE_REACTION_EMOJIS = [
    '👍', '❤️', '🔥', '😂', '😮', '😢', '🙏', '😍', '👏', '💯', '🤣', '😊',
    '🥰', '😎', '🤩', '🎉', '💖', '✨', '👌', '😭', '😡', '🤍', '🖤', '💔',
    '😅', '🤔', '😱', '🥺', '😘', '🙌'
];

function helpText() {
    return `╭═══ VIEW ONCE TOOLS ═══╮
│ .vv   — show media here
│ .vv2  — send media to your DM
│ .👍    — react to replied media
╰═══════════════════════╯

Reply to a view-once image, video, or audio message.`;
}

function quotedMedia(quoted, quotedMessage, mek) {
    return unwrapViewOnceMessage(getQuotedRaw(quoted, quotedMessage, mek));
}

async function handleViewOnce(client, mek, context, destination) {
    const { from, reply, quoted, quotedMessage, sender } = context;
    const media = quotedMedia(quoted, quotedMessage, mek);
    if (!media) return reply('🌸 Please reply to a view-once image, video, or audio message.');

    let buffer;
    try {
        buffer = await downloadViewOnce(media);
    } catch (error) {
        try {
            buffer = await quoted?.download?.();
        } catch (fallbackError) {
            console.error('[ViewOnce] Download error:', error.message, fallbackError.message);
        }
    }
    if (!buffer?.length) return reply('❌ I could not download that view-once media. Please try again.');

    const target = destination === 'same' ? from : (sender || ownerJids()[0]);
    if (!target) return reply('❌ No DM recipient is available for this view-once media.');
    await client.sendMessage(from, { react: { text: '👁️', key: mek.key } }).catch(() => {});
    await sendViewOnce(client, target, media, buffer, destination === 'same' ? 'View Once Retrieved' : 'View Once Sent to DM', target === from ? { quoted: mek } : {});
    if (destination === 'same') {
        await client.sendMessage(from, { react: { text: '✅', key: mek.key } }).catch(() => {});
    }
}

// Automatic view-once backup is handled from main.js so media without captions
// is also detected. It can be disabled safely with .autovv off.
mishu({
    pattern: 'autovv',
    alias: ['autoviewonce', 'viewonceauto', 'autovvstatus'],
    react: '👁️',
    desc: 'Enable/disable automatic view-once forwarding to owner DM',
    category: 'settings',
    filename: __filename
}, async (client, mek, m, { args, isOwner, isCreator, reply }) => {
    if (!isOwner && !isCreator) return reply('❌ Only the bot owner can change automatic view-once forwarding.');
    const action = String(args[0] || '').toLowerCase();
    if (!['on', 'off', 'status'].includes(action)) return reply('Usage: .autovv on/off/status');
    if (action === 'status') return reply(`👁️ Automatic view-once DM backup: ${isAutoForwardEnabled() ? 'ON' : 'OFF'}`);
    const enabled = setAutoForwardEnabled(action === 'on');
    return reply(`✅ Automatic view-once DM backup ${enabled ? 'enabled' : 'disabled'}.`);
});

// Legacy keyword behavior: an owner can reply with a configured keyword.
mishu({ on: 'body' }, async (client, mek, m, context) => {
    const { body, isOwner, isCreator, quoted, quotedMessage, reply } = context;
    if (!isOwner && !isCreator) return;
    const keyword = String(body || '').trim().toLowerCase();
    if (!positiveKeywords.some(value => keyword === value.toLowerCase())) return;
    if (!quotedMedia(quoted, quotedMessage, mek)) return;
    await handleViewOnce(client, mek, context, 'dm').catch(error => console.error('[ViewOnce] Keyword error:', error.message));
});

mishu({
    pattern: 'vv',
    alias: ['vv3', 'viewonce', 'getvv', 'savemedia'],
    react: '👁️',
    desc: 'Show a view-once message in the current conversation',
    category: 'owner',
    filename: __filename
}, async (client, mek, m, context) => {
    if (!context.isOwner && !context.isCreator) return context.reply('❌ Owner only.');
    if (!context.isReply) return context.reply(helpText());
    await handleViewOnce(client, mek, context, 'same');
});

mishu({
    pattern: 'vv2',
    alias: ['sendvv', 'dmvv', 'saveto'],
    react: '📤',
    desc: 'Send a view-once message directly to the command sender DM',
    category: 'owner',
    filename: __filename
}, async (client, mek, m, context) => {
    if (!context.isOwner && !context.isCreator) return context.reply('❌ Owner only.');
    if (!context.isReply) return context.reply('🌸 Reply to a view-once message to send it to your DM.');
    await handleViewOnce(client, mek, context, 'dm');
});

// Reply with .👍, .❤️, .🔥, etc. to react to the quoted view-once message.
mishu({
    pattern: 'viewoncereact',
    alias: VIEW_ONCE_REACTION_EMOJIS,
    react: '💬',
    desc: 'React to replied view-once media with the command emoji',
    category: 'owner',
    filename: __filename
}, async (client, mek, m, context) => {
    if (!context.isOwner && !context.isCreator) return context.reply('❌ Owner only.');
    const media = quotedMedia(context.quoted, context.quotedMessage, mek);
    if (!media) return context.reply('🌸 Reply to view-once media before using an emoji command.');
    if (!context.quotedKey?.id) return context.reply('❌ I could not identify the replied media message.');
    const emoji = VIEW_ONCE_REACTION_EMOJIS.find(value => value.toLowerCase() === String(context.command || '').toLowerCase()) || context.args?.[0] || '👍';
    await client.sendMessage(context.from, { react: { text: emoji, key: context.quotedKey } });
});

mishu({
    pattern: 'vvkeywords',
    alias: ['vvlist', 'viewkeywords'],
    react: '📋',
    desc: 'Show view-once keyword helpers',
    category: 'owner',
    filename: __filename
}, async (client, mek, m, { isOwner, isCreator, reply }) => {
    if (!isOwner && !isCreator) return reply('❌ Owner only.');
    reply(`👁️ View-once keywords (${positiveKeywords.length}):\n${positiveKeywords.join(', ')}\n\n.vv = current chat\n.vv2 = DM\n.👍 = react to replied media`);
});

mishu({
    pattern: 'addkeyword',
    alias: ['addvv', 'newkeyword'],
    react: '➕',
    desc: 'Add a view-once keyword',
    category: 'owner',
    filename: __filename
}, async (client, mek, m, { isOwner, isCreator, reply, text }) => {
    if (!isOwner && !isCreator) return reply('❌ Owner only.');
    const keyword = String(text || '').trim().toLowerCase();
    if (!keyword) return reply('Usage: .addkeyword beautiful');
    if (positiveKeywords.includes(keyword)) return reply('That keyword already exists.');
    positiveKeywords.push(keyword);
    reply(`✅ Added view-once keyword: ${keyword}`);
});

mishu({
    pattern: 'removekeyword',
    alias: ['removevv', 'delvv', 'deletekeyword'],
    react: '➖',
    desc: 'Remove a view-once keyword',
    category: 'owner',
    filename: __filename
}, async (client, mek, m, { isOwner, isCreator, reply, text }) => {
    if (!isOwner && !isCreator) return reply('❌ Owner only.');
    const keyword = String(text || '').trim().toLowerCase();
    const index = positiveKeywords.indexOf(keyword);
    if (index === -1) return reply(`Keyword not found: ${keyword}`);
    positiveKeywords.splice(index, 1);
    reply(`✅ Removed view-once keyword: ${keyword}`);
});

module.exports = { autoForwardViewOnce, quotedMedia, VIEW_ONCE_REACTION_EMOJIS };
console.log('🌸 MESH TECH MD - View Once plugin loaded! 💖');
