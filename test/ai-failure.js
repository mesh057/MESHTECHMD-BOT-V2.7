'use strict';
/**
 * Ensures AI commands always answer the user, even when every provider
 * is unreachable (no silent failures).
 *
 * Run: node test/ai-failure.js
 */

const path = require('path');

// Force every HTTP call to fail before the AI modules are loaded.
const axiosPath = require.resolve('axios');
require.cache[axiosPath] = {
    id: axiosPath,
    filename: axiosPath,
    loaded: true,
    exports: {
        get: async () => { throw new Error('network down'); },
        post: async () => { throw new Error('network down'); }
    }
};

const events = require('../mishu');
require('../plugins/ai');

const COMMANDS = ['ai', 'chatai', 'openai', 'gemini', 'deepseek', 'gpt4o', 'gpt4o-mini', 'venice', 'letmegpt'];

(async () => {
    let pass = 0;
    let fail = 0;
    for (const name of COMMANDS) {
        const cmd = events.commands.find(c => c.pattern === name);
        const replies = [];
        const ctx = {
            q: 'hello',
            reply: async text => { replies.push(text); },
            react: async () => {}
        };
        try {
            await cmd.function({ sendMessage: async () => {} }, { key: { remoteJid: '1@s.whatsapp.net' } }, {}, ctx);
            const answered = replies.some(text => /could not answer/i.test(text));
            if (answered) { pass += 1; console.log(`✅ .${name} replied with a friendly error`); }
            else { fail += 1; console.log(`❌ .${name} did not reply: ${JSON.stringify(replies)}`); }
        } catch (error) {
            fail += 1;
            console.log(`❌ .${name} threw instead of replying: ${error.message}`);
        }
    }

    // Empty prompt must also get a usage reply.
    const cmd = events.commands.find(c => c.pattern === 'ai');
    const replies = [];
    await cmd.function({ sendMessage: async () => {} }, { key: { remoteJid: '1@s.whatsapp.net' } }, {}, { q: '', reply: async t => replies.push(t), react: async () => {} });
    if (replies.length) { pass += 1; console.log('✅ empty prompt returns usage help'); }
    else { fail += 1; console.log('❌ empty prompt stayed silent'); }

    console.log(`\n${pass} passed, ${fail} failed`);
    process.exit(fail ? 1 : 0);
})();
