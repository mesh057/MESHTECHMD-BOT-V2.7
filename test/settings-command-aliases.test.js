'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const events = require('../mishu');
const settings = require('../settings');

require('../plugins/bot-settings');

function find(name) {
    return events.commands.find(command => command.pattern === name || command.alias.includes(name));
}

test('chatbot is directly registered and accepts V2.5 aliases', () => {
    const command = find('chatbot');
    assert.ok(command);
    assert.equal(command.pattern, 'chatbot');
    assert.ok(command.alias.includes('setchatbot'));
    assert.ok(command.alias.includes('setai'));
});

test('status reaction exposes V2.5-compatible command names', () => {
    for (const name of ['statusreact', 'autolikestatus', 'autoreactstatus', 'autostatuslike', 'statuslike']) {
        assert.ok(find(name), `missing ${name}`);
    }
});

test('chatbot command changes the runtime setting', async () => {
    const command = find('chatbot');
    const replies = [];
    await command.function({}, {}, {}, { args: ['on'], isOwner: true, reply: message => replies.push(message) });
    assert.equal(settings.CHATBOT, 'true');
    assert.equal(replies.length, 1);
});
