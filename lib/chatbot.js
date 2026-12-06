'use strict';

const config = require('../settings');
const { askAI } = require('./ai');

const cooldowns = new Map();
const histories = new Map();
const COOLDOWN_MS = 3000;
const HISTORY_LIMIT = 12;

function extractPlainText(mek) {
    const message = mek?.message || {};
    return String(
        message.conversation ||
        message.extendedTextMessage?.text ||
        message.imageMessage?.caption ||
        message.videoMessage?.caption ||
        message.documentMessage?.caption ||
        ''
    ).trim();
}

function cleanForTTS(text) {
    return String(text)
        .replace(/[*_~`>#]/g, '')
        .replace(/https?:\/\/\S+/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 900);
}

/**
 * Handles an ordinary, non-command message when CHATBOT is enabled.
 * Returns true when the message was consumed by chatbot mode.
 */
async function handleAutomaticChatbot({ conn, mek, from, body, isGroup }) {
    const mode = String(config.CHATBOT || 'false').toLowerCase();
    if (!['true', 'audio'].includes(mode)) return false;
    if (!from || from === 'status@broadcast' || mek?.key?.fromMe) return false;
    if (body && String(body).startsWith(String(config.PREFIX || '.'))) return false;

    const scope = String(config.CHATBOT_MODE || 'inbox').toLowerCase();
    if (scope === 'groups' && !isGroup) return false;
    if (scope === 'inbox' && isGroup) return false;

    const text = String(body || extractPlainText(mek)).trim();
    if (text.length < 2 || text.length > 4000) return false;

    const now = Date.now();
    if (now - (cooldowns.get(from) || 0) < COOLDOWN_MS) return true;
    cooldowns.set(from, now);

    const history = histories.get(from) || [];
    try {
        await conn.sendPresenceUpdate?.('composing', from);
        const prompt = history.length
            ? `${history.map(item => `${item.role}: ${item.text}`).join('\n')}\nuser: ${text}`
            : text;
        const { text: answer } = await askAI(prompt, {
            system: 'You are MESH TECH MD automatic WhatsApp chatbot. Be friendly, concise, and helpful. Do not mention internal providers.',
            maxTokens: 700
        });

        histories.set(from, [
            ...history,
            { role: 'user', text },
            { role: 'assistant', text: answer }
        ].slice(-HISTORY_LIMIT));

        if (mode === 'audio') {
            const tts = cleanForTTS(answer);
            if (tts) {
                const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=${encodeURIComponent(tts)}`;
                await conn.sendMessage(from, {
                    audio: { url },
                    mimetype: 'audio/mpeg',
                    ptt: true
                }, { quoted: mek });
            }
        } else {
            await conn.sendMessage(from, {
                text: `${answer}\n\n───────────────────\n*MESH-TECH MD* | AI ASSISTANT`
            }, { quoted: mek });
        }
    } catch (error) {
        console.error('[Chatbot] automatic reply failed:', error.message);
        // A failed background chatbot must not create a second noisy error reply.
    } finally {
        await conn.sendPresenceUpdate?.('paused', from).catch?.(() => {});
    }
    return true;
}

function clearChatbotHistory(jid) {
    if (jid) histories.delete(jid);
}

module.exports = { handleAutomaticChatbot, clearChatbotHistory };
