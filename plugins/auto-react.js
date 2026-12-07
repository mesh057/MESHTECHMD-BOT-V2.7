// ============================================
// 🌸 AUTO REACT - MESH TECH MD
// 👑 Developer: MESH TECH MD
// 💖 Girl Power Mode: ON
// ============================================

const { mishu } = require('../mishu');
const runtimeSettings = require('../settings');
const fs = require('fs');
const path = require('path');

function girlBox(title, rows) {
    const body = rows.map(([emoji, label, value]) => 
        `│  ✿ ${emoji} ${label}: ${value || ''}`
    ).join('\n');
    return `
╭────────────────────◇
│  ✿ ${title} ✿
│  ✌︎㋡━━━━━━━━━✌︎㋡
${body}
╰────────────────────○

> 🦋⃟ MESH TECH MD 🦋⃟‌💙࿐
`;
}

const autoReactPath = path.join(__dirname, '../data/autoreact.json');
const defaultConfig = { enabled: false, emojis: ['🌸', '💖', '✨', '🎀', '💕'] };

function loadConfig() {
    try {
        if (fs.existsSync(autoReactPath)) {
            return JSON.parse(fs.readFileSync(autoReactPath, 'utf-8'));
        }
        return {
            ...defaultConfig,
            enabled: String(runtimeSettings.AUTO_REACT || 'false').toLowerCase() === 'true',
            emojis: String(runtimeSettings.AUTO_REACT_EMOJIS || defaultConfig.emojis.join(','))
                .split(',').map(value => value.trim()).filter(Boolean)
        };
    } catch { return { ...defaultConfig }; }
}

function saveConfig(config) {
    try {
        fs.writeFileSync(autoReactPath, JSON.stringify(config, null, 2));
        runtimeSettings.AUTO_REACT = config.enabled ? 'true' : 'false';
        runtimeSettings.AUTO_REACT_EMOJIS = config.emojis.join(',');
        return true;
    } catch { return false; }
}

mishu({
    pattern: "autoreact",
    alias: ["ar", "reactauto", "autoreacts"],
    desc: "🌸 Toggle auto react",
    category: "settings",
    react: "🌸",
    filename: __filename
}, async (mishu, mek, m, { from, args, isOwner, isCreator, reply }) => {
    try {
        if (!isOwner && !isCreator) return reply(`🌸 Only my Queen can use this! 👸💖`);

        const config = loadConfig();
        const action = (args[0] || '').toLowerCase();

        if (action === 'on') {
            config.enabled = true;
            saveConfig(config);
            return reply(girlBox('🌸 AUTO REACT', [
                ['✅', 'Status', 'ENABLED'],
                ['🎭', 'Emojis', config.emojis.join(', ')]
            ]));
        }

        if (action === 'off') {
            config.enabled = false;
            saveConfig(config);
            return reply(girlBox('🌸 AUTO REACT', [
                ['❌', 'Status', 'DISABLED']
            ]));
        }

        const status = config.enabled ? '🟢 ENABLED' : '🔴 DISABLED';
        reply(girlBox('🌸 AUTO REACT STATUS', [
            ['📊', 'Status', status],
            ['🎭', 'Emojis', config.emojis.join(', ')],
            ['📌', 'Usage', '.autoreact on/off']
        ]));

    } catch (e) {
        console.error("🌸 Auto React Error:", e);
        reply(`🌸 Error: ${e.message} 💕`);
    }
});

// Auto React Detector
mishu({
    on: "body"
}, async (mishu, mek, m, { from }) => {
    try {
        const config = loadConfig();
        if (!config.enabled) return;
        if (mek.key?.fromMe) return;

        const emojis = config.emojis || defaultConfig.emojis;
        const randomEmoji = emojis[Math.floor(Math.random() * emojis.length)];

        await mishu.sendMessage(from, {
            react: { text: randomEmoji, key: mek.key }
        });

    } catch (e) {
        // Silent fail for auto react
    }
});

console.log('🌸 MESH TECH MD - Auto React plugin loaded! 💖');
