const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const settings = require('../settings');

const statePath = path.join(__dirname, '../data/view-once.json');
const wrappers = ['viewOnceMessageV2Extension', 'viewOnceMessageV2', 'viewOnceMessage', 'ephemeralMessage'];
const mediaTypes = ['image', 'video', 'audio'];
const forwardedMessageIds = new Set();
const MAX_FORWARDED_MESSAGE_IDS = 2000;

function readState() {
    try {
        if (fs.existsSync(statePath)) return JSON.parse(fs.readFileSync(statePath, 'utf8'));
    } catch (error) {
        console.error('[ViewOnce] State read error:', error.message);
    }
    return { autoForward: String(settings.AUTO_VIEW_ONCE_FORWARD || 'true').toLowerCase() !== 'false' };
}

function writeState(state) {
    fs.mkdirSync(path.dirname(statePath), { recursive: true });
    fs.writeFileSync(statePath, JSON.stringify(state, null, 2));
}

function isAutoForwardEnabled() {
    return readState().autoForward !== false;
}

function setAutoForwardEnabled(enabled) {
    const state = { ...readState(), autoForward: Boolean(enabled) };
    writeState(state);
    settings.AUTO_VIEW_ONCE_FORWARD = state.autoForward ? 'true' : 'false';
    return state.autoForward;
}

function unwrapViewOnceMessage(input) {
    let current = input;
    let foundViewOnce = false;
    let guard = 0;

    while (current && guard++ < 8) {
        let unwrapped = false;
        for (const wrapper of wrappers) {
            if (current[wrapper]?.message) {
                current = current[wrapper].message;
                foundViewOnce = true;
                unwrapped = true;
                break;
            }
        }
        if (!unwrapped) break;
    }

    for (const type of mediaTypes) {
        const media = current?.[`${type}Message`];
        if (media && (foundViewOnce || media.viewOnce === true)) {
            return {
                type,
                message: media,
                caption: media.caption || '',
                mimetype: media.mimetype || `${type}/${type === 'image' ? 'jpeg' : type === 'video' ? 'mp4' : 'mpeg'}`,
                ptt: Boolean(media.ptt)
            };
        }
    }

    if (current?.viewOnce === true && current.mimetype) {
        const type = mediaTypes.find(value => current.mimetype.startsWith(value));
        if (type) return { type, message: current, caption: current.caption || '', mimetype: current.mimetype, ptt: Boolean(current.ptt) };
    }
    return null;
}

function getQuotedRaw(quoted, quotedMessage, mek) {
    return quoted?.msg || quotedMessage || quoted || mek?.quoted || null;
}

async function downloadViewOnce(media) {
    const stream = await downloadContentFromMessage(media.message, media.type);
    const chunks = [];
    for await (const chunk of stream) chunks.push(Buffer.from(chunk));
    const buffer = Buffer.concat(chunks);
    if (!buffer.length) throw new Error('Downloaded view-once media is empty');
    return buffer;
}

function formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const units = ['Bytes', 'KB', 'MB', 'GB'];
    const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
    return `${parseFloat((bytes / Math.pow(1024, index)).toFixed(2))} ${units[index]}`;
}

function buildMediaMessage(media, buffer, captionPrefix = 'View Once Retrieved') {
    const caption = `${captionPrefix}\n\n${media.caption ? `Caption: ${media.caption}\n` : ''}Type: ${media.type}\nSize: ${formatBytes(buffer.length)}`;
    if (media.type === 'image') return { image: buffer, caption, mimetype: media.mimetype };
    if (media.type === 'video') return { video: buffer, caption, mimetype: media.mimetype };
    if (media.type === 'audio') return { audio: buffer, mimetype: media.mimetype, ptt: media.ptt };
    throw new Error(`Unsupported view-once type: ${media.type}`);
}

function ownerJids() {
    return (settings.OWNER_NUMBER || []).map(number => String(number).replace(/\D/g, '')).filter(Boolean).map(number => `${number}@s.whatsapp.net`);
}

function pairedAccountJid(client) {
    const id = client?.user?.id || client?.user?.jid;
    if (!id || typeof id !== 'string' || !id.includes('@')) return null;
    const [address, server] = id.split('@');
    const number = address.split(':')[0];
    return number && server ? `${number}@${server}` : null;
}

async function sendViewOnce(client, targetJid, media, buffer, captionPrefix, options = {}) {
    const message = buildMediaMessage(media, buffer, captionPrefix);
    return client.sendMessage(targetJid, message, options);
}

async function autoForwardViewOnce(client, mek) {
    if (!isAutoForwardEnabled() || !mek?.message || mek.key?.fromMe) return false;
    const remoteJid = mek.key?.remoteJid;
    if (!remoteJid || remoteJid === 'status@broadcast' || remoteJid.endsWith('@newsletter')) return false;

    const messageId = [remoteJid, mek.key?.participant || '', mek.key?.id || ''].join(':');
    if (mek.key?.id && forwardedMessageIds.has(messageId)) return false;

    const media = unwrapViewOnceMessage(mek.message);
    if (!media) return false;

    const target = pairedAccountJid(client);
    if (!target) return false;
    const buffer = await downloadViewOnce(media);
    await sendViewOnce(client, target, media, buffer, 'Automatic View Once Backup');
    if (mek.key?.id) {
        forwardedMessageIds.add(messageId);
        if (forwardedMessageIds.size > MAX_FORWARDED_MESSAGE_IDS) {
            forwardedMessageIds.delete(forwardedMessageIds.values().next().value);
        }
    }
    console.log(`[ViewOnce] ✅ Automatically forwarded ${media.type} from ${remoteJid} to paired account DM ${target}`);
    return true;
}

module.exports = {
    autoForwardViewOnce,
    buildMediaMessage,
    downloadViewOnce,
    getQuotedRaw,
    isAutoForwardEnabled,
    ownerJids,
    pairedAccountJid,
    sendViewOnce,
    setAutoForwardEnabled,
    unwrapViewOnceMessage
};
