'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const main = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const groupEventsSource = fs.readFileSync(path.join(root, 'lib', 'groupevents.js'), 'utf8');
const config = require('../config');
const GroupEvents = require('../lib/groupevents');

test('connected sockets subscribe to group participant events', () => {
  assert.match(main, /conn\.ev\.on\('group-participants\.update'/);
  assert.match(main, /GroupEvents\(conn, update\)/);
});

test('post-pair restart classification uses the complete auth state', () => {
  assert.match(main, /setupAutoRestart\(conn, number, state\)/);
  assert.match(main, /authState\?\.creds\?\.registered === true[\s\S]*socket\.authState\?\.creds\?\.registered === true/);
  assert.match(main, /statusCode === DisconnectReason\.restartRequired/);
  assert.match(main, /syncFullHistory: false/);
});

test('configured group welcome event sends a mention', async () => {
  const previousWelcome = config.GROUP_WELCOME;
  const previousEnable = config.WELCOME_ENABLE;
  config.GROUP_WELCOME = 'true';
  config.WELCOME_ENABLE = 'false';
  const sent = [];
  const conn = {
    user: { id: '254700000001:2@s.whatsapp.net' },
    async groupMetadata() {
      return { participants: [] };
    },
    async sendMessage(jid, payload) {
      sent.push({ jid, payload });
    }
  };

  try {
    await GroupEvents(conn, {
      id: '120363000000000000@g.us',
      participants: ['254700000002@s.whatsapp.net'],
      action: 'add'
    });
  } finally {
    config.GROUP_WELCOME = previousWelcome;
    config.WELCOME_ENABLE = previousEnable;
  }

  assert.equal(sent.length, 1);
  assert.equal(sent[0].jid, '120363000000000000@g.us');
  assert.deepEqual(sent[0].payload.mentions, ['254700000002@s.whatsapp.net']);
  assert.match(sent[0].payload.text, /Welcome/);
});

test('connected welcome is guarded, sent before background initialization, and has a text fallback', () => {
  assert.match(main, /const connectedWelcomeSent = new Set\(\);/);
  assert.match(main, /if \(!connectedWelcomeSent\.has\(sanitizedNumber\)\)/);
  assert.match(main, /await conn\.sendMessage\(userJid, \{\s*image:/);
  assert.match(main, /await conn\.sendMessage\(userJid, \{ text: connectedMsg \}\)/);
  assert.ok(main.indexOf('const connectedMsg = `') < main.indexOf('await arslanmd(conn)'), 'welcome should be attempted before channel initialization');
});

test('welcome handler supports the compatibility enable flag', () => {
  assert.match(groupEventsSource, /config\.GROUP_WELCOME === 'true' \|\| config\.WELCOME_ENABLE === 'true'/);
});
