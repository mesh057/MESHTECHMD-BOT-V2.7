// ============================================
// 🌸 MESH TECH MD - DYNAMIC COMMAND MENU
// 👑 Single-select dropdown + paginated command catalogue
// ============================================

const { mishu, commands } = require('../mishu');
const { sendInteractiveMessage } = require('gifted-btns');
const config = require('../config');

// ============================================
// 📌 MENU SETTINGS
// ============================================
const MENU_CATEGORY_PAGE_SIZE = 7;
const MENU_COMMAND_PAGE_SIZE = 15;
const MENU_INTERNAL_COMMANDS = new Set(['menucategory', 'menupage']);

// ============================================
// 📌 CATEGORY IMAGES
// ============================================
const CATEGORY_IMAGES = {
    menu_settings: 'https://i.postimg.cc/vHZz7VWG/bot-logo.png',
    menu_group: 'https://i.postimg.cc/vHZz7VWG/bot-logo.png',
    menu_islamic: 'https://i.postimg.cc/vHZz7VWG/bot-logo.png',
    menu_text: 'https://i.postimg.cc/vHZz7VWG/bot-logo.png',
    menu_download: 'https://i.postimg.cc/vHZz7VWG/bot-logo.png',
    menu_utility: 'https://i.postimg.cc/vHZz7VWG/bot-logo.png',
    menu_owner: 'https://i.postimg.cc/vHZz7VWG/bot-logo.png',
    menu_extra: 'https://i.postimg.cc/vHZz7VWG/bot-logo.png',
    menu_ai: 'https://i.postimg.cc/vHZz7VWG/bot-logo.png',
    menu_stalk: 'https://i.postimg.cc/vHZz7VWG/bot-logo.png'
};

// ============================================
// 📌 COMMAND CATALOG HELPERS
// ============================================
function getMenuCommandGroups() {
    const groups = new Map();
    for (const command of commands) {
        const pattern = String(command?.pattern || '').trim();
        if (!pattern || MENU_INTERNAL_COMMANDS.has(pattern.toLowerCase())) continue;
        const category = String(command.category || 'general').trim() || 'general';
        if (!groups.has(category)) groups.set(category, []);
        groups.get(category).push(command);
    }

    return Array.from(groups, ([category, categoryCommands]) => ({ category, commands: categoryCommands }))
        .sort((a, b) => a.category.localeCompare(b.category))
        .map((group, index) => ({ ...group, index }));
}

function getMenuPage(value) {
    const parsed = Number.parseInt(String(value || '1').trim(), 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

function compactMenuText(value, limit) {
    const text = String(value || '').replace(/\s+/g, ' ').trim();
    return Array.from(text).slice(0, limit).join('');
}

function getMenuAliases(command) {
    return Array.isArray(command.alias)
        ? command.alias.filter(Boolean)
        : (typeof command.alias === 'string' ? command.alias.split(/\s*,\s*/).filter(Boolean) : []);
}

function getMenuNameCount(commandList) {
    const names = new Set();
    for (const command of commandList) {
        const pattern = String(command.pattern || '').trim().toLowerCase();
        if (pattern) names.add(pattern);
        for (const alias of getMenuAliases(command)) names.add(String(alias).trim().toLowerCase());
    }
    return names.size;
}

function formatMenuCommand(command, prefix, index, category = '') {
    const pattern = String(command.pattern).trim();
    const usage = compactMenuText(command.use, 50);
    const aliasValues = getMenuAliases(command);
    const description = compactMenuText(command.desc, 60);
    const ownerOnly = command.fromMe ? ' 🔒' : '';
    const aliasText = aliasValues.length ? ` | aliases: ${aliasValues.map(alias => `${prefix}${alias}`).join(', ')}` : '';
    const categoryText = category ? ` [${compactMenuText(category, 24)}]` : '';
    return `${index}. ${prefix}${pattern}${usage ? ` ${usage}` : ''}${aliasText}${ownerOnly}${categoryText}${description ? ` — ${description}` : ''}`;
}

// ============================================
// 📚 DYNAMIC MESH TECH COMMAND MENU
// ============================================
mishu({
    pattern: "menu",
    alias: ["help", "cmds", "commands", "allmenu2"],
    desc: "Browse all MESH TECH MD commands by category",
    category: "main",
    react: "🌸",
    filename: __filename
}, async (sock, mek, m, { from, reply, pushname, q }) => {
    const prefix = String(config.PREFIX || '.');
    const groups = getMenuCommandGroups();
    const totalCommands = groups.reduce((total, group) => total + group.commands.length, 0);
    const totalNames = getMenuNameCount(groups.flatMap(group => group.commands));
    const totalPages = Math.max(1, Math.ceil(groups.length / MENU_CATEGORY_PAGE_SIZE));
    const page = getMenuPage(q);

    if (page > totalPages) {
        return reply(`MESH TECH MD menu has ${totalPages} category page(s). Use ${prefix}menu 1-${totalPages}.`);
    }

    const start = (page - 1) * MENU_CATEGORY_PAGE_SIZE;
    const visibleGroups = groups.slice(start, start + MENU_CATEGORY_PAGE_SIZE);
    const rows = visibleGroups.map(group => ({
        title: compactMenuText(group.category.toUpperCase(), 24),
        description: `${group.commands.length} handlers · ${getMenuNameCount(group.commands)} names`,
        id: `${prefix}menucategory ${group.index} 1`
    }));

    rows.push({
        title: 'ALL COMMANDS',
        description: `Browse ${totalNames} names across ${totalCommands} handlers`,
        id: `${prefix}menupage 1`
    });
    if (page > 1) {
        rows.unshift({ title: 'PREVIOUS CATEGORIES', description: 'Go to the previous category page', id: `${prefix}menu ${page - 1}` });
    }
    if (page < totalPages) {
        rows.push({ title: 'MORE CATEGORIES', description: `Category page ${page + 1} of ${totalPages}`, id: `${prefix}menu ${page + 1}` });
    }

    const headerText = `📘 *MESH TECH MD*\n\n👋 Hello ${compactMenuText(pushname || 'there', 40)}!\n📊 ${totalNames} command names · ${totalCommands} handlers\n📂 ${groups.length} categories · page ${page}/${totalPages}\n\nChoose a category below, or select *ALL COMMANDS* to browse the complete list.\nAliases are listed beside their command where configured.`;

    const allCommandPages = Math.max(1, Math.ceil(totalCommands / MENU_COMMAND_PAGE_SIZE));
    const categoryLines = visibleGroups.map(group =>
        `• ${prefix}menucategory ${group.index} 1 — ${group.category} (${group.commands.length})`
    );
    const textFallback = `📘 *MESH TECH MD*\n${totalNames} command names · ${totalCommands} handlers\nCategory page ${page}/${totalPages}\n\n${categoryLines.join('\n')}\n\nBrowse all commands: ${prefix}menupage 1 (${allCommandPages} pages)${page < totalPages ? `\nMore categories: ${prefix}menu ${page + 1}` : ''}`;

    // Send usable navigation over ordinary text before attempting WhatsApp's
    // native-flow message; this prevents unsupported/stalled dropdown sends
    // from leaving .menu with no visible reply.
    try {
        await reply(textFallback);
    } catch (error) {
        console.error('[MESH TECH MD menu text fallback]', error.message);
    }

    try {
        await sendInteractiveMessage(sock, from, {
            text: headerText,
            footer: 'MESH TECH MD',
            interactiveButtons: [
                {
                    name: 'single_select',
                    buttonParamsJson: JSON.stringify({
                        title: '📂 BROWSE MENU',
                        sections: [{
                            title: 'MESH TECH MD COMMANDS',
                            rows
                        }]
                    })
                }
            ]
        });
    } catch (error) {
        console.error('[MESH TECH MD menu dropdown]', error.message);
    }
});

mishu({
    pattern: 'menucategory',
    desc: 'Show every command in a category',
    category: 'menu',
    dontAddCommandList: true,
    filename: __filename
}, async (sock, mek, m, { reply, q }) => {
    const prefix = String(config.PREFIX || '.');
    const [indexText, pageText] = String(q || '').trim().split(/\s+/);
    const categoryIndex = Number.parseInt(indexText, 10);
    const groups = getMenuCommandGroups();
    const group = Number.isInteger(categoryIndex) ? groups[categoryIndex] : null;
    if (!group) return reply(`📘 MESH TECH MD\nChoose a category with ${prefix}menu.`);

    const page = getMenuPage(pageText);
    const pageCount = Math.max(1, Math.ceil(group.commands.length / MENU_COMMAND_PAGE_SIZE));
    if (page > pageCount) return reply(`📘 ${group.category} has ${pageCount} command page(s).`);
    const start = (page - 1) * MENU_COMMAND_PAGE_SIZE;
    const lines = group.commands.slice(start, start + MENU_COMMAND_PAGE_SIZE)
        .map((command, index) => formatMenuCommand(command, prefix, start + index + 1));
    const backPage = Math.floor(categoryIndex / MENU_CATEGORY_PAGE_SIZE) + 1;
    const navigation = [
        page > 1 ? `Previous: ${prefix}menucategory ${categoryIndex} ${page - 1}` : '',
        page < pageCount ? `Next: ${prefix}menucategory ${categoryIndex} ${page + 1}` : '',
        `Categories: ${prefix}menu ${backPage}`
    ].filter(Boolean).join('\n');

    return reply(`📘 *MESH TECH MD — ${group.category}*\n${getMenuNameCount(group.commands)} command names · ${group.commands.length} handlers · page ${page}/${pageCount}\n\n${lines.join('\n')}\n\n${navigation}`);
});

mishu({
    pattern: 'menupage',
    desc: 'Browse all registered commands by page',
    category: 'menu',
    dontAddCommandList: true,
    filename: __filename
}, async (sock, mek, m, { reply, q }) => {
    const prefix = String(config.PREFIX || '.');
    const allCommands = getMenuCommandGroups().flatMap(group =>
        group.commands.map(command => ({ command, category: group.category }))
    );
    const totalNames = getMenuNameCount(allCommands.map(entry => entry.command));
    const pageCount = Math.max(1, Math.ceil(allCommands.length / MENU_COMMAND_PAGE_SIZE));
    const page = getMenuPage(q);
    if (page > pageCount) return reply(`📘 MESH TECH MD has ${pageCount} all-command page(s).`);

    const start = (page - 1) * MENU_COMMAND_PAGE_SIZE;
    const lines = allCommands.slice(start, start + MENU_COMMAND_PAGE_SIZE)
        .map(({ command, category }, index) => formatMenuCommand(command, prefix, start + index + 1, category));
    const navigation = [
        page > 1 ? `Previous: ${prefix}menupage ${page - 1}` : '',
        page < pageCount ? `Next: ${prefix}menupage ${page + 1}` : '',
        `Categories: ${prefix}menu`
    ].filter(Boolean).join('\n');

    return reply(`📘 *MESH TECH MD — ALL COMMANDS*\n${totalNames} command names · ${allCommands.length} handlers · page ${page}/${pageCount}\n\n${lines.join('\n')}\n\n${navigation}`);
});

// ============================================
// 📌 CATEGORY MENU COMMANDS (With Image)
// ============================================

// ── Settings Menu ────────────────────────────
mishu({
    pattern: "menu_settings",
    alias: ["settings"],
    desc: "🌸 Bot settings commands",
    category: "menu",
    react: "⚙️",
    filename: __filename
}, async (mishu, mek, m, { from, reply }) => {
    const text = `
╭────────────────────◇
│  ✿ ⚙️ ʙᴏᴛ sᴇᴛᴛɪɴɢs ✿
│  ✿━━━━━━━━━━━━━━━✿
│  ✿ .public / .private
│  ✿ .antidelete on/off
│  ✿ .status on/off
│  ✿ .anticall on/off
│  ✿ .autoreacts on/off
│  ✿ .welcome on/off
│  ✿ .alive
│  ✿ .ping
│  ✿ .setprefix [char]
│  ✿ .setmenupic [url/reply]
╰────────────────────○
> 🦋⃟ MESH TECH MD 🦋⃟‌💙࿐
    `.trim();
    
    await mishu.sendMessage(from, {
        image: { url: CATEGORY_IMAGES.menu_settings },
        caption: text,
        contextInfo: {
            mentionedJid: [m.sender],
            forwardingScore: 999,
            isForwarded: true
        }
    }, { quoted: mek });
});

// ── Group Menu ───────────────────────────────
mishu({
    pattern: "menu_group",
    alias: ["groupmenu"],
    desc: "🌸 Group tools commands",
    category: "menu",
    react: "🛡",
    filename: __filename
}, async (mishu, mek, m, { from, reply }) => {
    const text = `
╭────────────────────◇
│  ✿ 🛡 ɢʀᴏᴜᴘ ᴛᴏᴏʟs ✿
│  ✿━━━━━━━━━━━━━━━✿
│  ✿ .kick (reply to user)
│  ✿ .leave (bot leaves group)
│  ✿ .addmember [number]
│  ✿ .add [number]
│  ✿ .mute / .unmute
│  ✿ .promote / .demote
│  ✿ .tagall [note]
│  ✿ .admintag [note]
│  ✿ .tag [text] (or reply)
│  ✿ .hidetag [text]
│  ✿ .link
│  ✿ .revoke
│  ✿ .setgname [name]
│  ✿ .setgdesc [text]
│  ✿ .groupinfo
│  ✿ .antilink on/off
│  ✿ .antitag on/kick/off
╰────────────────────○
> 🦋⃟ MESH TECH MD 🦋⃟‌💙࿐
    `.trim();
    
    await mishu.sendMessage(from, {
        image: { url: CATEGORY_IMAGES.menu_group },
        caption: text,
        contextInfo: {
            mentionedJid: [m.sender],
            forwardingScore: 999,
            isForwarded: true
        }
    }, { quoted: mek });
});

// ── Islamic Menu ─────────────────────────────
mishu({
    pattern: "menu_islamic",
    alias: ["islamic"],
    desc: "🌸 Islamic commands",
    category: "menu",
    react: "☪️",
    filename: __filename
}, async (mishu, mek, m, { from, reply }) => {
    const text = `
╭────────────────────◇
│  ✿ ☪️ ɪsʟᴀᴍɪᴄ ✿
│  ✿━━━━━━━━━━━━━━━✿
│  ✿ .asmaulhusna [1-20]
╰────────────────────○
> 🦋⃟ MESH TECH MD 🦋⃟‌💙࿐
    `.trim();
    
    await mishu.sendMessage(from, {
        image: { url: CATEGORY_IMAGES.menu_islamic },
        caption: text,
        contextInfo: {
            mentionedJid: [m.sender],
            forwardingScore: 999,
            isForwarded: true
        }
    }, { quoted: mek });
});

// ── Text Effects Menu ────────────────────────
mishu({
    pattern: "menu_text",
    alias: ["texteffects"],
    desc: "🌸 Text effects commands",
    category: "menu",
    react: "🎨",
    filename: __filename
}, async (mishu, mek, m, { from, reply }) => {
    const text = `
╭────────────────────◇
│  ✿ 🎨 ᴛᴇxᴛ ᴇғғᴇᴄᴛs ✿
│  ✿━━━━━━━━━━━━━━━✿
│  ✿ .matrix [text]
│  ✿ .1917 [text]
│  ✿ .fancy [text]
╰────────────────────○
> 🦋⃟ MESH TECH MD 🦋⃟‌💙࿐
    `.trim();
    
    await mishu.sendMessage(from, {
        image: { url: CATEGORY_IMAGES.menu_text },
        caption: text,
        contextInfo: {
            mentionedJid: [m.sender],
            forwardingScore: 999,
            isForwarded: true
        }
    }, { quoted: mek });
});

// ── Download Menu ─────────────────────────────
mishu({
    pattern: "menu_download",
    alias: ["dlmenu", "download"],
    desc: "🌸 Download & media commands",
    category: "menu",
    react: "📥",
    filename: __filename
}, async (mishu, mek, m, { from, reply }) => {
    const text = `
╭────────────────────◇
│  ✿ 📥 ᴅᴏᴡɴʟᴏᴀᴅᴇʀ & ᴍᴇᴅɪᴀ ✿
│  ✿━━━━━━━━━━━━━━━✿
│  ✿ .song [name]
│  ✿ .play [name/url]
│  ✿ .ytdl [name/url]
│  ✿ .video [name/url]
│  ✿ .ytmp3 [url]
│  ✿ .ytmp4 [url]
│  ✿ .dp (get profile pic)
│  ✿ .getpp [number]
│  ✿ .vv (reply to once view)
│  ✿ .save (reply to media)
│  ✿ .facebook [url]
│  ✿ .fb [url]
│  ✿ .tiktok [url]
│  ✿ .mediafire [url]
│  ✿ .instagram [url]
│  ✿ .igdl [url]
│  ✿ .apk [app name]
│  ✿ .weather [city]
│  ✿ .sticker (reply to image)
╰────────────────────○
> 🦋⃟ MESH TECH MD 🦋⃟‌💙࿐
    `.trim();
    
    await mishu.sendMessage(from, {
        image: { url: CATEGORY_IMAGES.menu_download },
        caption: text,
        contextInfo: {
            mentionedJid: [m.sender],
            forwardingScore: 999,
            isForwarded: true
        }
    }, { quoted: mek });
});

// ── Utility Menu ─────────────────────────────
mishu({
    pattern: "menu_utility",
    alias: ["utility"],
    desc: "🌸 Utility commands",
    category: "menu",
    react: "🛠",
    filename: __filename
}, async (mishu, mek, m, { from, reply }) => {
    const text = `
╭────────────────────◇
│  ✿ 🛠 ᴜᴛɪʟɪᴛʏ ✿
│  ✿━━━━━━━━━━━━━━━✿
│  ✿ .simdata [number]
│  ✿ .time
│  ✿ .repo
│  ✿ .owner
│  ✿ .ping
│  ✿ .alive
│  ✿ .runtime
│  ✿ .calc [expression]
│  ✿ .enc [javascript code]
│  ✿ .translate <language> | <text>
│  ✿ .currency <amount> <from> <to>
│  ✿ .speak <text> (TTS)
│  ✿ .qr <text or URL>
╰────────────────────○
> 🦋⃟ MESH TECH MD 🦋⃟‌💙࿐
    `.trim();
    
    await mishu.sendMessage(from, {
        image: { url: CATEGORY_IMAGES.menu_utility },
        caption: text,
        contextInfo: {
            mentionedJid: [m.sender],
            forwardingScore: 999,
            isForwarded: true
        }
    }, { quoted: mek });
});

// ── Owner Menu ───────────────────────────────
mishu({
    pattern: "menu_owner",
    alias: ["ownermenu"],
    desc: "🌸 Owner commands",
    category: "menu",
    react: "👑",
    filename: __filename
}, async (mishu, mek, m, { from, reply }) => {
    const text = `
╭────────────────────◇
│  ✿ 👑 ᴏᴡɴᴇʀ ✿
│  ✿━━━━━━━━━━━━━━━✿
│  ✿ .shutdown (restart)
│  ✿ .block / .unblock
│  ✿ .join / .leave
│  ✿ .forward <jid1,jid2,...> (reply)
│  ✿ .broadcast <message>
│  ✿ .setppbot (reply)
│  ✿ .anticall on/off
│  ✿ .autotyping on/off
│  ✿ .alwaysonline on/off
│  ✿ .autoread on/off
╰────────────────────○
> 🦋⃟ MESH TECH MD 🦋⃟‌💙࿐
    `.trim();
    
    await mishu.sendMessage(from, {
        image: { url: CATEGORY_IMAGES.menu_owner },
        caption: text,
        contextInfo: {
            mentionedJid: [m.sender],
            forwardingScore: 999,
            isForwarded: true
        }
    }, { quoted: mek });
});

// ── Extra Menu ───────────────────────────────
mishu({
    pattern: "menu_extra",
    alias: ["extra"],
    desc: "🌸 Extra commands",
    category: "menu",
    react: "📌",
    filename: __filename
}, async (mishu, mek, m, { from, reply }) => {
    const text = `
╭────────────────────◇
│  ✿ 📌 ᴇxᴛʀᴀ ✿
│  ✿━━━━━━━━━━━━━━━✿
│  ✿ .pair [number]
│  ✿ .botstatus
│  ✿ .menu
│  ✿ .left (leave group)
│  ✿ .alive2
╰────────────────────○
> 🦋⃟ MESH TECH MD 🦋⃟‌💙࿐
    `.trim();
    
    await mishu.sendMessage(from, {
        image: { url: CATEGORY_IMAGES.menu_extra },
        caption: text,
        contextInfo: {
            mentionedJid: [m.sender],
            forwardingScore: 999,
            isForwarded: true
        }
    }, { quoted: mek });
});

// ── AI Menu ──────────────────────────────────
mishu({
    pattern: "menu_ai",
    alias: ["aimenu"],
    desc: "🌸 AI commands",
    category: "menu",
    react: "🤖",
    filename: __filename
}, async (mishu, mek, m, { from, reply }) => {
    const text = `
╭────────────────────◇
│  ✿ 🤖 ᴀɪ ✿
│  ✿━━━━━━━━━━━━━━━✿
│  ✿ .ai [question]
│  ✿ .gpt [question]
│  ✿ .gemini [question]
│  ✿ .dalle [prompt]
│  ✿ .remini (reply to image)
│  ✿ .aiart [prompt]
│  ✿ .text2img [prompt]
╰────────────────────○
> 🦋⃟ MESH TECH MD 🦋⃟‌💙࿐
    `.trim();
    
    await mishu.sendMessage(from, {
        image: { url: CATEGORY_IMAGES.menu_ai },
        caption: text,
        contextInfo: {
            mentionedJid: [m.sender],
            forwardingScore: 999,
            isForwarded: true
        }
    }, { quoted: mek });
});

// ── Stalk Menu ───────────────────────────────
mishu({
    pattern: "menu_stalk",
    alias: ["stalk"],
    desc: "🌸 Stalk commands",
    category: "menu",
    react: "👀",
    filename: __filename
}, async (mishu, mek, m, { from, reply }) => {
    const text = `
╭────────────────────◇
│  ✿ 👀 sᴛᴀʟᴋ ✿
│  ✿━━━━━━━━━━━━━━━✿
│  ✿ .tiktokstalk [username]
│  ✿ .instastalk [username]
│  ✿ .githubstalk [username]
│  ✿ .nowa [number]
│  ✿ .truecaller [number]
╰────────────────────○
> 🦋⃟ MESH TECH MD 🦋⃟‌💙࿐
    `.trim();
    
    await mishu.sendMessage(from, {
        image: { url: CATEGORY_IMAGES.menu_stalk },
        caption: text,
        contextInfo: {
            mentionedJid: [m.sender],
            forwardingScore: 999,
            isForwarded: true
        }
    }, { quoted: mek });
});

console.log('🌸 MESH TECH MD - Dynamic command dropdown and pagination loaded!');
console.log(`📌 Category menu images: ${Object.keys(CATEGORY_IMAGES).length}`);
