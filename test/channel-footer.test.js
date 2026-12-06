'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
    CHANNEL_FOOTER,
    appendChannelFooter,
    withChannelFooterSocket
} = require('../lib/channel-footer');

test('command footer injection is disabled', () => {
    assert.equal(CHANNEL_FOOTER, '');
    assert.equal(appendChannelFooter('Command result'), 'Command result');
});

test('command socket leaves text and media captions unchanged', async () => {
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
    assert.equal(sent[0].content.text, 'Ping response');
    assert.equal(sent[0].options.quoted.key, 'incoming');
    assert.equal(sent[1].content.caption, 'Photo result');
});

test('captionless command output is sent without a separate footer message', async () => {
    const sent = [];
    const socket = withChannelFooterSocket({
        async sendMessage(jid, content) {
            sent.push({ jid, content });
            return { key: { id: String(sent.length) } };
        }
    });

    await socket.sendMessage('chat@s.whatsapp.net', { audio: Buffer.from('audio') });

    assert.equal(sent.length, 1);
    assert.deepEqual(sent[0].content.audio, Buffer.from('audio'));
});

test('interactive messages keep their original footer', async () => {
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

    assert.equal(relayed.payload.interactiveMessage.footer.text, 'MESH TECH MD');
});
