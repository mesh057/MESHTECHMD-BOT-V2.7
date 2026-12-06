'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
    MAX_MESSAGE_LENGTH,
    listParticipatingGroups,
    parseGroupMessageRequest,
} = require('../lib/permanent-message');
const { commands } = require('../mishu');
require('../plugins/permanent-message');
const command = commands.find((item) => item.pattern === 'undel');

function context(q, overrides = {}) {
    const replies = [];
    return {
        replies,
        args: [q],
        options: {
            q,
            isOwner: true,
            isCreator: true,
            reply: async (text) => replies.push(text),
            ...overrides,
        },
    };
}

test('registers requested command names and provides an accurate description', () => {
    assert.ok(command);
    assert.deepEqual(command.alias, ['permanentmsg', 'pmsg']);
    assert.match(command.desc, /admins can delete it/i);
});

test('parses text or a URL and the final comma-separated group index', () => {
    assert.deepEqual(parseGroupMessageRequest('Reminder: meeting at 5, 2'), {
        ok: true,
        message: 'Reminder: meeting at 5',
        groupIndex: 2,
    });
    assert.deepEqual(parseGroupMessageRequest('https://whatsapp.com/channel/example?s=cl, 1'), {
        ok: true,
        message: 'https://whatsapp.com/channel/example?s=cl',
        groupIndex: 1,
    });
});

test('rejects a missing target, empty message, invalid index, and overlong message', () => {
    assert.equal(parseGroupMessageRequest('Hello').ok, false);
    assert.equal(parseGroupMessageRequest(', 1').ok, false);
    assert.equal(parseGroupMessageRequest('Hello, 0').ok, false);
    assert.equal(parseGroupMessageRequest('x'.repeat(MAX_MESSAGE_LENGTH + 1) + ', 1').ok, false);
});

test('normalizes and sorts only participating group chats', () => {
    assert.deepEqual(listParticipatingGroups({
        'z@g.us': { subject: 'Zulu' },
        'private@s.whatsapp.net': { subject: 'Not a group' },
        'a@g.us': { subject: 'Alpha' },
    }), [
        { id: 'a@g.us', subject: 'Alpha' },
        { id: 'z@g.us', subject: 'Zulu' },
    ]);
});

test('blocks non-owners before listing or sending to groups', async () => {
    let fetches = 0;
    let sends = 0;
    const call = context('Hello, 1', { isOwner: false, isCreator: false });
    await command.function({
        groupFetchAllParticipating: async () => { fetches++; return {}; },
        sendMessage: async () => { sends++; },
    }, {}, {}, call.options);
    assert.equal(fetches, 0);
    assert.equal(sends, 0);
    assert.match(call.replies[0], /Only the bot owner/i);
});

test('lists numbered groups and clarifies that admins can delete messages', async () => {
    const call = context('list');
    await command.function({
        groupFetchAllParticipating: async () => ({
            'z@g.us': { subject: 'Zulu group' },
            'a@g.us': { subject: 'Alpha group' },
        }),
    }, {}, {}, call.options);
    assert.match(call.replies[0], /1\. Alpha group/);
    assert.match(call.replies[0], /2\. Zulu group/);
    assert.match(call.replies[0], /admins can delete it/i);
});

test('sends exactly one normal message to the selected group', async () => {
    const call = context('Hello group, 2');
    const sent = [];
    await command.function({
        groupFetchAllParticipating: async () => ({
            'b@g.us': { subject: 'Beta group' },
            'a@g.us': { subject: 'Alpha group' },
        }),
        sendMessage: async (...args) => sent.push(args),
    }, {}, {}, call.options);
    assert.equal(sent.length, 1);
    assert.deepEqual(sent[0], ['b@g.us', { text: 'Hello group' }]);
    assert.match(call.replies[0], /admins can delete it/i);
});
