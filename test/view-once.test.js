const test = require('node:test');
const assert = require('node:assert/strict');
const { buildMediaMessage, unwrapViewOnceMessage } = require('../lib/view-once');

test('unwraps V2 view-once image messages', () => {
    const media = unwrapViewOnceMessage({
        viewOnceMessageV2: {
            message: {
                imageMessage: {
                    viewOnce: true,
                    mimetype: 'image/jpeg',
                    caption: 'private image'
                }
            }
        }
    });
    assert.equal(media.type, 'image');
    assert.equal(media.mimetype, 'image/jpeg');
    assert.equal(media.caption, 'private image');
});

test('unwraps ephemeral view-once video and audio payloads', () => {
    const video = unwrapViewOnceMessage({
        ephemeralMessage: {
            message: {
                viewOnceMessage: {
                    message: { videoMessage: { mimetype: 'video/mp4' } }
                }
            }
        }
    });
    const audio = unwrapViewOnceMessage({
        viewOnceMessage: {
            message: { audioMessage: { mimetype: 'audio/ogg; codecs=opus', ptt: true } }
        }
    });
    assert.equal(video.type, 'video');
    assert.equal(audio.type, 'audio');
    assert.equal(audio.ptt, true);
});

test('builds WhatsApp media payloads for same-chat and DM delivery', () => {
    const media = { type: 'image', mimetype: 'image/jpeg', caption: 'hello' };
    const payload = buildMediaMessage(media, Buffer.from('image-bytes'), 'View Once Retrieved');
    assert.deepEqual(payload.image, Buffer.from('image-bytes'));
    assert.equal(payload.mimetype, 'image/jpeg');
    assert.match(payload.caption, /View Once Retrieved/);
    assert.match(payload.caption, /hello/);
});
