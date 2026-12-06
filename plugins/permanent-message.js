'use strict';

const { mishu } = require('../mishu');
const {
    listParticipatingGroups,
    parseGroupMessageRequest,
} = require('../lib/permanent-message');

const usage = [
    'Usage:',
    '• .pmsg list — list groups the bot has joined',
    '• .undel <text or link>, <group number> — send to one listed group',
    '• .permanentmsg <text or link>, <group number> — alias for .undel',
    '',
    'This sends a normal WhatsApp message. Group admins can delete it; the bot cannot make it undeletable.',
].join('\n');

mishu({
    pattern: 'undel',
    alias: ['permanentmsg', 'pmsg'],
    desc: 'Send one normal message to a listed group (admins can delete it)',
    category: 'owner',
    use: '.pmsg list | .undel <text or link>, <group number>',
    filename: __filename,
}, async (conn, mek, m, { q, isOwner, isCreator, reply }) => {
    if (!isOwner && !isCreator) {
        return reply('❌ Only the bot owner can send messages to other groups.');
    }

    const input = String(q || '').trim();
    if (/^list$/i.test(input)) {
        if (typeof conn.groupFetchAllParticipating !== 'function') {
            return reply('❌ This Baileys connection cannot fetch the bot\'s participating groups.');
        }

        try {
            const groups = listParticipatingGroups(await conn.groupFetchAllParticipating());
            if (groups.length === 0) return reply('The bot is not currently in any WhatsApp groups.');

            const maxShown = 80;
            const lines = groups.slice(0, maxShown).map((group, index) => {
                const subject = group.subject.replace(/[\r\n]+/g, ' ').trim() || 'Unnamed group';
                return `${index + 1}. ${subject}`;
            });
            const extra = groups.length > maxShown
                ? `\nShowing the first ${maxShown} of ${groups.length} groups.`
                : '';
            return reply([
                '*Groups the bot has joined*',
                ...lines,
                extra,
                '',
                'Use `.undel <text or link>, <number>` to send to one group.',
                'Note: this is a normal message; group admins can delete it.',
            ].filter(Boolean).join('\n'));
        } catch (error) {
            console.error('[PERMANENT MESSAGE] Could not fetch groups:', error);
            return reply('❌ Could not fetch the group list. Try again while the bot is online.');
        }
    }

    if (!input || /^help$/i.test(input)) return reply(usage);

    const parsed = parseGroupMessageRequest(input);
    if (!parsed.ok) return reply(`❌ ${parsed.error}\n\n${usage}`);

    try {
        if (typeof conn.groupFetchAllParticipating !== 'function') {
            return reply('❌ This Baileys connection cannot fetch the bot\'s participating groups.');
        }
        const groups = listParticipatingGroups(await conn.groupFetchAllParticipating());
        const target = groups[parsed.groupIndex - 1];
        if (!target) {
            return reply(`❌ Group number ${parsed.groupIndex} is not in the current list. Run .pmsg list and try again.`);
        }

        await conn.sendMessage(target.id, { text: parsed.message });
        const subject = target.subject.replace(/[\r\n]+/g, ' ').trim() || 'Unnamed group';
        return reply(`✅ Sent one normal message to *${subject}*.\nGroup admins can delete it; WhatsApp does not provide an undeletable-message feature.`);
    } catch (error) {
        console.error('[PERMANENT MESSAGE] Send failed:', error);
        return reply('❌ Could not send the message. Confirm the bot is still in that group and the group allows it to send messages.');
    }
});
