'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const events = require('../mishu');
const menu = require('../plugins/main-menu');

test('menu remains registered with the primary aliases', () => {
  const registration = events.commands.find(command => command.pattern === 'menu');
  assert.ok(registration, 'menu command should be registered');
  assert.deepEqual(registration.alias, ['help', 'cmds', 'commands', 'allmenu2']);
});

test('menu presentation maps implementation categories to reference labels', () => {
  assert.deepEqual(menu.getMenuPresentationMeta('ai'), { key: 'ai', label: 'AI Menu', emoji: '🧠' });
  assert.deepEqual(menu.getMenuPresentationMeta('download'), { key: 'downloader', label: 'Downloader Menu', emoji: '💐' });
  assert.deepEqual(menu.getMenuPresentationMeta('fun'), { key: 'game', label: 'Game Menu', emoji: '🎮' });
});

test('reference catalogue contains boxed sections, numbering, and copyable commands', () => {
  const catalogue = menu.buildReferenceCommandCatalogue([
    { key: 'ai', category: 'AI', commands: [{ pattern: 'chatbot', category: 'ai' }, { pattern: 'gpt', category: 'ai' }] },
    { key: 'group', category: 'Group', commands: [{ pattern: 'tagall', category: 'group' }] }
  ], '.');

  assert.match(catalogue, /╔═❖•⊰ ୧⍤⃝🧠 \*AI Menu\*/);
  assert.match(catalogue, /║001 ⟿ 🧠 \*\.chatbot\* 🧠/);
  assert.match(catalogue, /║002 ⟿ 🧠 \*\.gpt\* 🧠/);
  assert.match(catalogue, /║003 ⟿ 👥 \*\.tagall\* 👥/);
  assert.match(catalogue, /╚═══════════════════╝/);
});

test('menu includes the WhatsApp read-more spacer and chunks large output safely', () => {
  assert.equal(menu.MENU_READMORE.length, 4001);
  const large = 'x'.repeat(menu.MENU_MAX_MESSAGE_LENGTH + 1000);
  const chunks = menu.splitMenuText(`${large}\n\nsecond section`);
  assert.ok(chunks.length > 1);
  assert.ok(chunks.every(chunk => chunk.length <= menu.MENU_MAX_MESSAGE_LENGTH));
});
