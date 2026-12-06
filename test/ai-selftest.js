'use strict';
/**
 * Runtime self-test for the AI commands.
 * Loads every plugin, then invokes each AI command with a mocked WhatsApp
 * context and asserts that the user gets a reply.
 *
 * Run: node test/ai-selftest.js
 */

const fs = require('fs-extra');
const path = require('path');
const events = require('../mishu');

const pluginsDir = path.join(__dirname, '..', 'plugins');
for (const file of fs.readdirSync(pluginsDir).filter(f => f.endsWith('.js'))) {
    try { require(path.join(pluginsDir, file)); } catch (e) { console.error('plugin load failed:', file, e.message); }
}

const AI_COMMANDS = ['ai', 'chatai', 'openai', 'gemini', 'deepseek', 'gpt4o', 'gpt4o-mini', 'venice', 'letmegpt'];

async function invoke(commandName, query) {
    const cmd = events.commands.find(c => c.pattern === commandName || (c.alias || []).includes(commandName));
    if (!cmd) throw new Error(`command .${commandName} is not registered`);

    const replies = [];
    const conn = {
        sendMessage: async (_jid, content) => {
            if (content && content.text) replies.push(content.text);
            return { key: { id: 'mock' } };
        }
    };
    const mek = { key: { remoteJid: '254700000000@s.whatsapp.net', id: 'MOCK' }, pushName: 'Tester' };
    const m = { reply: async text => { replies.push(text); } };
    const ctx = {
        from: mek.key.remoteJid,
        body: `.${commandName} ${query || ''}`.trim(),
        command: commandName,
        args: query ? query.split(' ') : [],
        q: query || '',
        text: query || '',
        isGroup: false,
        sender: mek.key.remoteJid,
        senderNumber: '254700000000',
        isOwner: true,
        isCreator: true,
        isAdmins: false,
        isBotAdmins: false,
        reply: async text => { replies.push(text); },
        react: async () => {}
    };

    await cmd.function(conn, mek, m, ctx);
    return replies;
}

(async () => {
    let pass = 0;
    let fail = 0;
    for (const name of AI_COMMANDS) {
        const started = Date.now();
        try {
            const replies = await invoke(name, 'Reply with one short friendly sentence about yourself');
            const answer = replies.find(r => !/Testing|Please provide|could not answer|Owner only/i.test(r));
            if (answer && answer.length > 20) {
                pass += 1;
                console.log(`✅ .${name.padEnd(12)} ${String(Date.now() - started).padStart(6)}ms  ${answer.split('\n').filter(Boolean).slice(-1)[0].slice(0, 80)}`);
            } else {
                fail += 1;
                console.log(`❌ .${name.padEnd(12)} no usable answer. Replies: ${JSON.stringify(replies).slice(0, 200)}`);
            }
        } catch (error) {
            fail += 1;
            console.log(`❌ .${name.padEnd(12)} threw: ${error.message}`);
        }
    }
    console.log(`\n${pass} passed, ${fail} failed`);
    process.exit(fail ? 1 : 0);
})();
