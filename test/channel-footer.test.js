'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const config = require('../config');
const {
    CHANNEL_FOOTER,
    appendChannelFooter,
    withChannelFooterSocket
} = require('../lib/channel-footer');

const channelUrl = config.CHANNEL_LINK;

test('configured default footer contains the WhatsApp channel link', () => {
    assert.ok(channelUrl);
    assert.ok(config.BOT_FOOTER.includes(channelUrl));
    assert.ok(CHANNEL_FOOTER.includes(channelUrl));
});

test('appendChannelFooter adds the channel footer and avoids duplicates', () => {
    const message = appendChannelFooter('Command result');
    assert.ok(message.startsWith('Command result'));
    assert.ok(message.includes(channelUrl));
    assert.equal(appendChannelFooter(message), message);
});

test('command socket appends the footer to text and media captions', async () => {
    const sent = [];
    const socket = withChannelFooterSocket({
        async sendMessage(jid, content, options) {
            sent.push({ jid, content, options });
            return { key: { id: String(sent.length) } };
        }
    });

    await socket.sendMessage('chat@s.whatsapp.net', { text: 'Ping response' }, { quoted: { key: 'incoming' } });
    await socket.sendMessage('chat@s.whatsapp.net', { image: { url: 'https://example.com/image.jpg' }, caption: 'Photo result' });

    assert.equal(sent.length, 2);
    assert.ok(sent[0].content.text.includes(channelUrl));
    assert.ok(sent[0].options.quoted);
    assert.ok(sent[1].content.caption.includes(channelUrl));
});

test('command socket sends the footer after captionless command output', async () => {
    const sent = [];
    const socket = withChannelFooterSocket({
        async sendMessage(jid, content) {
            sent.push({ jid, content });
            return { key: { id: String(sent.length) } };
        }
    });

    await socket.sendMessage('chat@s.whatsapp.net', { audio: Buffer.from('audio') });

    assert.equal(sent.length, 2);
    assert.ok(sent[1].content.text.includes(channelUrl));
});

test('command socket appends the link to the native interactive footer', async () => {
    let relayed;
    const socket = withChannelFooterSocket({
        async relayMessage(jid, payload) {
            relayed = { jid, payload };
            return { key: { id: 'interactive' } };
        }
    });

    await socket.relayMessage('chat@s.whatsapp.net', {
        interactiveMessage: {
            body: { text: 'Choose an action' },
            footer: { text: 'MESH TECH MD' },
            nativeFlowMessage: { buttons: [] }
        }
    });

    assert.equal(relayed.jid, 'chat@s.whatsapp.net');
    assert.ok(relayed.payload.interactiveMessage.footer.text.includes(channelUrl));
});
