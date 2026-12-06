'use strict';

// Command responses must not receive an unsolicited WhatsApp channel link.
// CHANNEL_LINK remains available for explicit connection/menu buttons.
const CHANNEL_LINK = '';
const CHANNEL_FOOTER = '';

function hasChannelLink(value) {
    return typeof value === 'string' && CHANNEL_LINK && value.includes(CHANNEL_LINK);
}

function appendChannelFooter(value) {
    const text = typeof value === 'string' ? value : String(value ?? '');
    if (!CHANNEL_FOOTER || hasChannelLink(text)) return text;
    return `${text}${text.trim() ? '\n\n' : ''}${CHANNEL_FOOTER}`;
}

function appendInteractiveFooter(message, seen = new Set()) {
    if (!message || typeof message !== 'object' || seen.has(message)) return false;
    seen.add(message);

    if (message.interactiveMessage && typeof message.interactiveMessage === 'object') {
        const interactive = message.interactiveMessage;
        if (typeof interactive.footer === 'string') {
            interactive.footer = { text: appendChannelFooter(interactive.footer) };
        } else if (interactive.footer && typeof interactive.footer === 'object') {
            interactive.footer.text = appendChannelFooter(interactive.footer.text || '');
        } else {
            interactive.footer = { text: CHANNEL_FOOTER };
        }
        return true;
    }

    for (const key of ['message', 'ephemeralMessage', 'viewOnceMessage', 'viewOnceMessageV2', 'deviceSentMessage', 'documentWithCaptionMessage']) {
        const value = message[key];
        if (value && typeof value === 'object' && appendInteractiveFooter(value, seen)) return true;
    }
    return false;
}

function addFooterToMessageContent(content) {
    if (!content || typeof content !== 'object' || !CHANNEL_FOOTER) {
        return { content, needsSeparateFooter: false };
    }
    if (content.react || content.delete || content.protocolMessage || content.reactionMessage) {
        return { content, needsSeparateFooter: false };
    }

    const next = { ...content };
    if (appendInteractiveFooter(next)) {
        return { content: next, needsSeparateFooter: false };
    }

    if (typeof next.text === 'string') {
        next.text = appendChannelFooter(next.text);
        return { content: next, needsSeparateFooter: false };
    }
    if (typeof next.caption === 'string') {
        next.caption = appendChannelFooter(next.caption);
        return { content: next, needsSeparateFooter: false };
    }
    if (next.image || next.video || next.document) {
        next.caption = appendChannelFooter(next.caption || '');
        return { content: next, needsSeparateFooter: false };
    }
    if (typeof next.footer === 'string') {
        next.footer = appendChannelFooter(next.footer);
        return { content: next, needsSeparateFooter: false };
    }

    // Audio, stickers, contacts, polls, and other captionless command results
    // receive a separate short footer message after the result is sent.
    return { content: next, needsSeparateFooter: true };
}

function addFooterToRelayPayload(payload) {
    if (!payload || typeof payload !== 'object' || !CHANNEL_FOOTER) {
        return { payload, needsSeparateFooter: false };
    }
    if (payload.protocolMessage || payload.reactionMessage) {
        return { payload, needsSeparateFooter: false };
    }
    if (appendInteractiveFooter(payload)) {
        return { payload, needsSeparateFooter: false };
    }

    const messageKeys = ['conversation', 'text'];
    for (const key of messageKeys) {
        if (typeof payload[key] === 'string') {
            payload[key] = appendChannelFooter(payload[key]);
            return { payload, needsSeparateFooter: false };
        }
    }
    for (const key of ['extendedTextMessage', 'imageMessage', 'videoMessage', 'documentMessage']) {
        const item = payload[key];
        if (!item || typeof item !== 'object') continue;
        if (typeof item.text === 'string') {
            item.text = appendChannelFooter(item.text);
            return { payload, needsSeparateFooter: false };
        }
        if (typeof item.caption === 'string' || ['imageMessage', 'videoMessage', 'documentMessage'].includes(key)) {
            item.caption = appendChannelFooter(item.caption || '');
            return { payload, needsSeparateFooter: false };
        }
    }
    return { payload, needsSeparateFooter: true };
}

function withChannelFooterSocket(socket) {
    if (!socket || typeof socket !== 'object' || !CHANNEL_FOOTER) return socket;

    return new Proxy(socket, {
        get(target, property) {
            if (property === 'sendMessage') {
                return async (jid, content, options) => {
                    const updated = addFooterToMessageContent(content);
                    const sent = await Reflect.apply(target.sendMessage, target, [jid, updated.content, options]);
                    if (updated.needsSeparateFooter) {
                        await Reflect.apply(target.sendMessage, target, [jid, { text: CHANNEL_FOOTER }]);
                    }
                    return sent;
                };
            }

            if (property === 'relayMessage') {
                return async (jid, payload, options) => {
                    const updated = addFooterToRelayPayload(payload);
                    const sent = await Reflect.apply(target.relayMessage, target, [jid, updated.payload, options]);
                    if (updated.needsSeparateFooter && typeof target.sendMessage === 'function') {
                        await Reflect.apply(target.sendMessage, target, [jid, { text: CHANNEL_FOOTER }]);
                    }
                    return sent;
                };
            }

            const value = Reflect.get(target, property, target);
            return typeof value === 'function' ? value.bind(target) : value;
        }
    });
}

module.exports = {
    CHANNEL_FOOTER,
    appendChannelFooter,
    withChannelFooterSocket
};
