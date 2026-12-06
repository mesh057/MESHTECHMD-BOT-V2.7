const { mishu } = require('../mishu');
const { askAI, checkProviders } = require('../lib/ai');

const FOOTER = '\n\n> 🤖 MESH TECH MD AI';

/**
 * Shared runner for every AI command. It always answers the user:
 * a real answer when any provider works, otherwise a clear error message
 * instead of silence.
 */
function runAI({ prefer, title, system }) {
    return async (mishu, mek, m, { q, reply, react }) => {
        const prompt = String(q || '').trim();
        if (!prompt) {
            return reply(`Please provide a message for the AI.\nExample: .${mek.command || 'ai'} Hello`);
        }

        try {
            if (typeof react === 'function') react('⏳');
            const { text } = await askAI(prompt, { prefer, system });
            await reply(`*${title}*\n\n${text}${FOOTER}`);
            if (typeof react === 'function') react('✅');
        } catch (error) {
            console.error(`[AI] ${title} command failed:`, error.message);
            if (typeof react === 'function') react('❌');
            await reply(
                '❌ The AI could not answer right now — every provider failed.\n\n' +
                'What you can do:\n' +
                '• Try again in a moment\n' +
                '• Ask the owner to add a provider key (AI_PROVIDER_1_API_KEY / _BASE_URL / _MODEL)\n' +
                '• Owner can run .aicheck to see which providers are alive'
            );
        }
    };
}

mishu({
    pattern: "ai",
    alias: ["bot", "dj", "gpt", "gpt4", "bing", "meshtechai"],
    desc: "Chat with the Mesh Tech AI assistant",
    category: "ai",
    react: "🤖",
    filename: __filename
}, runAI({ title: '🤖 AI Response' }));

mishu({
    pattern: "chatai",
    alias: ["askai", "aichat"],
    desc: "General AI chat assistant",
    category: "ai",
    react: "💬",
    filename: __filename
}, runAI({ title: '💬 AI Chat' }));

mishu({
    pattern: "openai",
    alias: ["chatgpt", "gpt3", "open-gpt"],
    desc: "Chat with an OpenAI-style model",
    category: "ai",
    react: "🧠",
    filename: __filename
}, runAI({ prefer: 'openai', title: '🧠 OpenAI Response' }));

mishu({
    pattern: "gemini",
    alias: ["geminiai", "googlegemini"],
    desc: "Chat with Google Gemini",
    category: "ai",
    react: "✨",
    filename: __filename
}, runAI({ prefer: 'gemini', title: '✨ Gemini Response' }));

mishu({
    pattern: "deepseek",
    alias: ["deep", "seekai", "dsseek"],
    desc: "Chat with DeepSeek AI",
    category: "ai",
    react: "🧠",
    filename: __filename
}, runAI({ prefer: 'deepseek', title: '🧠 DeepSeek AI Response' }));

mishu({
    pattern: "gpt4o",
    alias: ["chatgpt4o", "gpt-4o"],
    desc: "Chat with a GPT-4o style model",
    category: "ai",
    react: "🤖",
    filename: __filename
}, runAI({ prefer: 'openai', title: '🤖 GPT-4o Response' }));

mishu({
    pattern: "gpt4o-mini",
    alias: ["chatgpt4o-mini", "gpt4omini"],
    desc: "Fast, lightweight AI chat",
    category: "ai",
    react: "⚡",
    filename: __filename
}, runAI({ prefer: 'openai', title: '⚡ GPT-4o Mini Response' }));

mishu({
    pattern: "venice",
    alias: ["veniceai"],
    desc: "Chat with the Venice AI model",
    category: "ai",
    react: "🌊",
    filename: __filename
}, runAI({ prefer: 'venice', title: '🌊 Venice AI Response' }));

mishu({
    pattern: "letmegpt",
    alias: ["letmeask"],
    desc: "Simple GPT-style AI chat",
    category: "ai",
    react: "🤖",
    filename: __filename
}, runAI({ title: '🤖 Let Me GPT' }));

mishu({
    pattern: "aicheck",
    alias: ["aiproviders", "aistatus", "aitest"],
    desc: "Test every configured AI provider (owner only)",
    category: "ai",
    react: "🩺",
    filename: __filename
},
async (mishu, mek, m, { reply, react, isOwner }) => {
    if (!isOwner) return reply('❌ Owner only command.');
    try {
        react('🩺');
        await reply('🩺 Testing AI providers, this can take up to a minute…');
        const results = await checkProviders();
        const lines = results.map(r => r.ok
            ? `✅ ${r.id} (${r.ms} ms) — ${r.sample}`
            : `❌ ${r.id} — ${String(r.error).slice(0, 70)}`);
        const working = results.filter(r => r.ok).length;
        await reply(`*AI provider status* (${working}/${results.length} working)\n\n${lines.join('\n')}`);
    } catch (error) {
        await reply(`❌ AI check failed: ${error.message}`);
    }
});
