'use strict';

const fs = require('fs');
const path = require('path');
const { delay, downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { mishu } = require('../mishu');

const msgPicStatePath = path.join(__dirname, '../data/studio-msgpic.json');
const antiReadMoreJobs = new Map();

function saveMsgPicState(state) {
    fs.mkdirSync(path.dirname(msgPicStatePath), { recursive: true });
    fs.writeFileSync(msgPicStatePath, JSON.stringify(state, null, 2));
}

function loadMsgPicState() {
    try {
        return JSON.parse(fs.readFileSync(msgPicStatePath, 'utf8'));
    } catch {
        return {};
    }
}

function quotedMedia(context, mek) {
    const quoted = context.quotedMessage || context.quoted?.msg || context.quoted;
    const content = quoted?.viewOnceMessageV2?.message || quoted?.viewOnceMessage?.message ||
        quoted?.viewOnceMessageV2Extension?.message || quoted?.ephemeralMessage?.message || quoted;
    if (content?.imageMessage) return { type: 'image', message: content.imageMessage };
    if (content?.videoMessage) return { type: 'video', message: content.videoMessage };
    if (content?.audioMessage) return { type: 'audio', message: content.audioMessage };
    const own = mek.message?.imageMessage || mek.message?.videoMessage || mek.message?.audioMessage;
    if (own) {
        const type = own === mek.message.imageMessage ? 'image' : own === mek.message.videoMessage ? 'video' : 'audio';
        return { type, message: own };
    }
    return null;
}

async function downloadMedia(media) {
    const stream = await downloadContentFromMessage(media.message, media.type);
    const chunks = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    return Buffer.concat(chunks);
}

mishu({
    pattern: 'setmsgpic',
    alias: ['msgpic'],
    desc: 'Set or remove the STUDIO-style message picture/video',
    category: 'settings',
    react: '🖼️',
    filename: __filename
}, async (client, mek, m, context) => {
    const key = context.sender || context.from;
    const action = String(context.args?.[0] || '').toLowerCase();
    const state = loadMsgPicState();
    if (['off', 'remove', 'delete'].includes(action)) {
        delete state[key];
        saveMsgPicState(state);
        return context.reply('✅ Message picture/video setting removed.');
    }
    const media = quotedMedia(context, mek);
    if (!media || media.type === 'audio') {
        return context.reply('🖼️ Reply to an image or video with `.setmsgpic`, or use `.setmsgpic off`.');
    }
    try {
        const buffer = await downloadMedia(media);
        state[key] = { type: media.type, mimetype: media.message.mimetype || '', bytes: buffer.length, updatedAt: Date.now() };
        saveMsgPicState(state);
        await client.sendMessage(context.from, media.type === 'image'
            ? { image: buffer, caption: '✅ Message picture saved. Use `.setmsgpic off` to remove it.' }
            : { video: buffer, caption: '✅ Message video saved. Use `.setmsgpic off` to remove it.', mimetype: media.message.mimetype || 'video/mp4' }, { quoted: mek });
    } catch (error) {
        return context.reply(`❌ Could not save the message media: ${error.message}`);
    }
});

mishu({
    pattern: 'button',
    alias: ['btn'],
    desc: 'Send quick-reply buttons',
    category: 'utility',
    react: '🔘',
    filename: __filename
}, async (client, mek, m, context) => {
    const parts = String(context.text || '').split('|').map(value => value.trim()).filter(Boolean);
    if (parts.length < 2) return context.reply('Usage: `.button Title | Button 1 | Button 2 | Button 3`');
    const title = parts[0];
    const labels = parts.slice(1, 4);
    try {
        await client.sendMessage(context.from, {
            text: title,
            footer: 'MESH TECH MD',
            interactiveButtons: labels.map((label, index) => ({
                name: 'quick_reply',
                buttonParamsJson: JSON.stringify({ display_text: label, id: `btn_${index + 1}` })
            }))
        }, { quoted: mek });
    } catch {
        await client.sendMessage(context.from, {
            text: `🔘 ${title}\n\n${labels.map((label, index) => `${index + 1}. ${label}`).join('\n')}`
        }, { quoted: mek });
    }
});

mishu({
    pattern: 'album',
    desc: 'Re-send replied image or video in album style',
    category: 'media',
    react: '🖼️',
    filename: __filename
}, async (client, mek, m, context) => {
    const media = quotedMedia(context, mek);
    if (!media || !['image', 'video'].includes(media.type)) return context.reply('🖼️ Reply to an image or video with `.album`.');
    try {
        const buffer = await downloadMedia(media);
        const payload = media.type === 'image'
            ? { image: buffer, caption: context.args?.join(' ') || '' }
            : { video: buffer, caption: context.args?.join(' ') || '', mimetype: media.message.mimetype || 'video/mp4' };
        await client.sendMessage(context.from, payload, { quoted: mek });
        await context.reply('✅ Media re-sent in album style.');
    } catch (error) {
        await context.reply(`❌ Album media download failed: ${error.message}`);
    }
});

function splitLongMessage(text, size = 800) {
    const chunks = [];
    let remaining = text;
    while (remaining.length > size) {
        let at = remaining.lastIndexOf('\n', size);
        if (at < size * 0.4) at = remaining.lastIndexOf(' ', size);
        if (at < size * 0.4) at = size;
        chunks.push(remaining.slice(0, at).trim());
        remaining = remaining.slice(at).trimStart();
    }
    if (remaining) chunks.push(remaining);
    return chunks;
}

async function sendRepeated(client, jid, text) {
    const chunks = splitLongMessage(text);
    for (let i = 0; i < chunks.length; i++) {
        await client.sendMessage(jid, { text: chunks[i] });
        if (i < chunks.length - 1) await delay(500);
    }
}

mishu({
    pattern: 'antireadmore',
    alias: ['arm'],
    desc: 'Repeatedly send a split message to a joined group',
    category: 'group',
    react: '🔓',
    filename: __filename
}, async (client, mek, m, context) => {
    if (!context.isOwner && !context.isCreator) return context.reply('❌ Only the bot owner can use `.antireadmore`.');
    const input = String(context.text || '').trim();
    const key = context.sender || context.from;
    if (!input || input.toLowerCase() === 'help') return context.reply('Usage: `.antireadmore <group invite link> <message>`\nStop: `.antireadmore off`\nStatus: `.antireadmore list`');
    if (input.toLowerCase() === 'list') {
        const job = antiReadMoreJobs.get(key);
        return context.reply(job ? `🔓 Anti-readmore is active for ${job.groupJid}.` : '❌ No active anti-readmore job.');
    }
    if (input.toLowerCase() === 'off') {
        const job = antiReadMoreJobs.get(key);
        if (job) clearInterval(job.intervalId);
        antiReadMoreJobs.delete(key);
        return context.reply(job ? '✅ Anti-readmore stopped.' : '❌ No active anti-readmore job.');
    }
    const match = input.match(/(?:https?:\/\/)?(?:www\.)?chat\.whatsapp\.com\/([A-Za-z0-9_-]+)/i);
    if (!match) return context.reply('❌ Include a valid WhatsApp group invite link.');
    const message = input.replace(match[0], '').trim();
    if (message.length < 5) return context.reply('❌ Add the long message after the invite link.');
    try {
        const groupJid = await client.groupAcceptInvite(match[1]);
        const old = antiReadMoreJobs.get(key);
        if (old) clearInterval(old.intervalId);
        await sendRepeated(client, groupJid, message);
        const intervalId = setInterval(() => {
            if (!antiReadMoreJobs.has(key)) return clearInterval(intervalId);
            sendRepeated(client, groupJid, message).catch(() => {});
        }, 3000);
        antiReadMoreJobs.set(key, { groupJid, intervalId });
        await context.reply(`✅ Anti-readmore started for ${groupJid}.\nStop with .antireadmore off.`);
    } catch (error) {
        await context.reply(`❌ Could not join/start anti-readmore: ${error.message}`);
    }
});

console.log('🌸 STUDIO-MD-V3 compatibility commands loaded: setmsgpic, antireadmore, button, album');
