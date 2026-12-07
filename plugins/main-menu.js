// ============================================
// 🌸 MESH TECH MD - DYNAMIC COMMAND MENU
// 👑 Single-select dropdown + paginated command catalogue
// ============================================

const { mishu, commands } = require('../mishu');
const { sendInteractiveMessage } = require('gifted-btns');
const config = require('../config');
const packageInfo = require('../package.json');

// ============================================
// 📌 MENU SETTINGS
// ============================================
const MENU_COMMAND_PAGE_SIZE = 15;
const MENU_ROWS_PER_SECTION = 10;
const MENU_INTERNAL_COMMANDS = new Set(['menucategory', 'menupage']);
const MENU_CATEGORY_ORDER = [
    'ai', 'audio', 'download', 'media', 'music', 'channel', 'group', 'owner',
    'settings', 'security', 'tools', 'utility', 'fun', 'general', 'info', 'main', 'menu'
];
const MENU_CATEGORY_META = {
    ai: { label: 'AI Menu', emoji: '🧠' },
    audio: { label: 'Audio Menu', emoji: '🎵' },
    channel: { label: 'Channel Menu', emoji: '📢' },
    download: { label: 'Downloader Menu', emoji: '📥' },
    fun: { label: 'Fun Menu', emoji: '🎉' },
    general: { label: 'General Menu', emoji: '✨' },
    group: { label: 'Group Menu', emoji: '👥' },
    info: { label: 'Bot Info Menu', emoji: 'ℹ️' },
    main: { label: 'Main Menu', emoji: '📂' },
    media: { label: 'Media Menu', emoji: '🎬' },
    menu: { label: 'More Menus', emoji: '📚' },
    music: { label: 'Music Menu', emoji: '🎶' },
    owner: { label: 'Owner Menu', emoji: '👑' },
    security: { label: 'Security Menu', emoji: '🛡️' },
    settings: { label: 'Settings Menu', emoji: '⚙️' },
    tools: { label: 'Tools Menu', emoji: '🛠️' },
    utility: { label: 'Utility Menu', emoji: '🔧' }
};

// Presentation categories intentionally follow the compact, human-friendly
// labels used by the supplied WhatsApp menu reference. Several implementation
// categories are merged for display without changing command registration.
const MENU_PRESENTATION_META = {
    ai: { label: 'AI Menu', emoji: '🧠' },
    audio: { key: 'converter', label: 'Converter Menu', emoji: '💐' },
    cpanel: { label: 'Cpanel Menu', emoji: '💐' },
    converter: { label: 'Converter Menu', emoji: '💐' },
    channel: { key: 'general', label: 'General Menu', emoji: '✨' },
    download: { key: 'downloader', label: 'Downloader Menu', emoji: '💐' },
    downloader: { label: 'Downloader Menu', emoji: '💐' },
    fun: { key: 'game', label: 'Game Menu', emoji: '🎮' },
    game: { label: 'Game Menu', emoji: '🎮' },
    general: { label: 'General Menu', emoji: '✨' },
    group: { label: 'Group Menu', emoji: '👥' },
    info: { key: 'general', label: 'General Menu', emoji: '✨' },
    main: { key: 'general', label: 'General Menu', emoji: '✨' },
    media: { key: 'downloader', label: 'Downloader Menu', emoji: '💐' },
    menu: { key: 'general', label: 'General Menu', emoji: '✨' },
    music: { key: 'search', label: 'Search Menu', emoji: '💐' },
    logo: { label: 'Logo Menu', emoji: '🎨' },
    notes: { label: 'Notes Menu', emoji: '💐' },
    search: { label: 'Search Menu', emoji: '💐' },
    religion: { label: 'Religion Menu', emoji: '💐' },
    sports: { label: 'Sports Menu', emoji: '💐' },
    tempmail: { label: 'Tempmail Menu', emoji: '💐' },
    owner: { label: 'Owner Menu', emoji: '🐦‍🔥' },
    security: { key: 'owner', label: 'Owner Menu', emoji: '🐦‍🔥' },
    settings: { key: 'owner', label: 'Owner Menu', emoji: '🐦‍🔥' },
    tools: { label: 'Tools Menu', emoji: '🛠️' },
    utility: { key: 'tools', label: 'Tools Menu', emoji: '🛠️' },
    uploader: { key: 'downloader', label: 'Downloader Menu', emoji: '💐' }
};
const MENU_PRESENTATION_ORDER = [
    'ai', 'converter', 'cpanel', 'downloader', 'game', 'general', 'group',
    'logo', 'notes', 'owner', 'religion', 'search', 'sports', 'tempmail', 'tools'
];
const MENU_MAX_MESSAGE_LENGTH = 58000;
const MENU_READMORE = String.fromCharCode(8206).repeat(4001);

// ============================================
// 📌 CATEGORY IMAGES
// ============================================
const CATEGORY_IMAGES = {
    menu_settings: 'https://i.postimg.cc/Kv2gStbf/meshtech-logo-banner.jpg',
    menu_group: 'https://i.postimg.cc/Kv2gStbf/meshtech-logo-banner.jpg',
    menu_islamic: 'https://i.postimg.cc/Kv2gStbf/meshtech-logo-banner.jpg',
    menu_text: 'https://i.postimg.cc/Kv2gStbf/meshtech-logo-banner.jpg',
    menu_download: 'https://i.postimg.cc/Kv2gStbf/meshtech-logo-banner.jpg',
    menu_utility: 'https://i.postimg.cc/Kv2gStbf/meshtech-logo-banner.jpg',
    menu_owner: 'https://i.postimg.cc/Kv2gStbf/meshtech-logo-banner.jpg',
    menu_extra: 'https://i.postimg.cc/Kv2gStbf/meshtech-logo-banner.jpg',
    menu_ai: 'https://i.postimg.cc/Kv2gStbf/meshtech-logo-banner.jpg',
    menu_stalk: 'https://i.postimg.cc/Kv2gStbf/meshtech-logo-banner.jpg'
};

// ============================================
// 📌 COMMAND CATALOG HELPERS
// ============================================
function normalizeMenuCategory(value) {
    return String(value || 'general').trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '_') || 'general';
}

function getMenuCategoryMeta(category) {
    const key = normalizeMenuCategory(category);
    if (MENU_CATEGORY_META[key]) return { key, ...MENU_CATEGORY_META[key] };
    const readable = String(category || 'General').trim()
        .replace(/[_-]+/g, ' ')
        .replace(/\b\w/g, character => character.toUpperCase());
    return { key, label: `${readable} Menu`, emoji: '💐' };
}

function getMenuPresentationMeta(category) {
    const sourceKey = normalizeMenuCategory(category);
    const presentation = MENU_PRESENTATION_META[sourceKey] || {
        key: sourceKey,
        label: `${String(category || 'General').trim().replace(/[_-]+/g, ' ')} Menu`,
        emoji: '💐'
    };
    return {
        key: presentation.key || sourceKey,
        label: presentation.label,
        emoji: presentation.emoji
    };
}

function getMenuCommandGroups() {
    const groups = new Map();
    for (const command of commands) {
        const pattern = String(command?.pattern || '').trim();
        if (!pattern || MENU_INTERNAL_COMMANDS.has(pattern.toLowerCase())) continue;
        const category = String(command.category || 'general').trim() || 'general';
        const presentation = getMenuPresentationMeta(category);
        const key = presentation.key;
        if (!groups.has(key)) groups.set(key, { category: presentation.label.replace(/ Menu$/, ''), key, commands: [] });
        groups.get(key).commands.push(command);
    }

    const order = new Map(MENU_PRESENTATION_ORDER.map((category, index) => [category, index]));
    return Array.from(groups.values())
        .sort((a, b) => (order.get(a.key) ?? MENU_PRESENTATION_ORDER.length) - (order.get(b.key) ?? MENU_PRESENTATION_ORDER.length) || a.category.localeCompare(b.category))
        .map((group, index) => ({ ...group, index }));
}

function getMenuPage(value) {
    const parsed = Number.parseInt(String(value || '1').trim(), 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

function formatMenuUptime(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    return `${days}d ${hours}h ${minutes}m ${total % 60}s`;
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
    const commandPrefix = command.on === 'body' ? '' : prefix;
    const usage = compactMenuText(command.use, 32);
    const aliasValues = getMenuAliases(command);
    const description = compactMenuText(command.desc, 44);
    const ownerOnly = command.fromMe ? ' 🔒' : '';
    const aliasText = aliasValues.length ? ` | aliases: ${aliasValues.map(alias => `${commandPrefix}${alias}`).join(', ')}` : '';
    const categoryEmoji = getMenuCategoryMeta(category || command.category).emoji;
    return `║${String(index).padStart(3, '0')} ⟿ ${categoryEmoji} *${commandPrefix}${pattern}*${usage ? ` ${usage}` : ''}${ownerOnly}${aliasText}${description ? ` — ${description}` : ''}`;
}

function getMenuSections(groups, prefix, extraRows = []) {
    const rows = groups.map(group => {
        const meta = getMenuCategoryMeta(group.category);
        return {
            title: compactMenuText(`${meta.emoji} ${meta.label}`, 24),
            description: `${group.commands.length} handlers · ${getMenuNameCount(group.commands)} names`,
            id: `${prefix}menucategory ${group.key} 1`
        };
    });
    rows.push(...extraRows.map(row => ({
        ...row,
        title: compactMenuText(row.title, 24),
        description: compactMenuText(row.description, 72)
    })));

    const sections = [];
    for (let index = 0; index < rows.length; index += MENU_ROWS_PER_SECTION) {
        sections.push({
            title: 'MESH TECH MD COMMANDS',
            rows: rows.slice(index, index + MENU_ROWS_PER_SECTION)
        });
    }
    return sections;
}

function buildCommandCatalogue(groups, prefix) {
    let commandNumber = 0;
    return groups.map(group => {
        const meta = getMenuCategoryMeta(group.category);
        const commandLines = group.commands.map(command =>
            formatMenuCommand(command, prefix, ++commandNumber, group.category)
        );
        return `╔═❖•⊰ ୧⍤⃝${meta.emoji} *${meta.label.toUpperCase()}* ⊱•❖═╗\n${commandLines.join('\n')}\n╚═══════════════════╝`;
    }).join('\n\n');
}

function formatReferenceMenuCommand(command, prefix, index, category = '') {
    const pattern = String(command.pattern || '').trim();
    const commandPrefix = command.on === 'body' ? '' : prefix;
    const meta = getMenuPresentationMeta(category || command.category);
    return `║${String(index).padStart(3, '0')} ⟿ ${meta.emoji} *${commandPrefix}${pattern}* ${meta.emoji}`;
}

function buildReferenceCommandCatalogue(groups, prefix) {
    let commandNumber = 0;
    return groups.map(group => {
        const meta = getMenuPresentationMeta(group.key || group.category);
        const commandLines = group.commands.map(command =>
            formatReferenceMenuCommand(command, prefix, ++commandNumber, group.key || group.category)
        );
        return `╔═❖•⊰ ୧⍤⃝${meta.emoji} *${meta.label}* ⊱•❖═╗\n${commandLines.join('\n')}\n╚═══════════════════╝`;
    }).join('\n\n');
}

function maskMenuNumber(value) {
    const digits = String(value || '').replace(/\D/g, '');
    if (!digits) return 'not configured';
    return digits.length <= 4 ? digits : `${'•'.repeat(digits.length - 4)}${digits.slice(-4)}`;
}

function buildReferenceMenuHeader({ pushname, prefix, totalNames, totalCommands, categoryCount }) {
    const now = new Date();
    const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', dateStyle: 'short' }).format(now);
    const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', timeStyle: 'medium' }).format(now);
    const memory = `${(process.memoryUsage().rss / 1024 / 1024).toFixed(1)} MB`;
    const ownerNumber = Array.isArray(config.OWNER_NUMBER) ? config.OWNER_NUMBER[0] : config.OWNER_NUMBER;
    return `╭━━━ *𝗠𝗘𝗦𝗛-𝗧𝗘𝗖𝗛 𝗠𝗗 𝗕𝗢𝗧* ━━━╮\n` +
        `┃ 🌆 𝗚𝗼𝗼𝗱 𝗱𝗮𝘆, *${compactMenuText(pushname || 'there', 28)}*\n` +
        `┃ 🔥 *𝗺𝗼𝗱𝗲:* ${(config.MODE || 'public').toUpperCase()} | FULL POWER\n` +
        `┃ 💀 *𝗽𝗿𝗼𝘁𝗼𝗰𝗼𝗹:* MESH TECH CORE\n` +
        `┃ 👑 *𝗼𝘄𝗻𝗲𝗿:* ${compactMenuText(config.OWNER_NAME || 'MESH TECH MD', 28)}\n` +
        `┃ 📞 *𝗻𝘂𝗺𝗯𝗲𝗿:* ${maskMenuNumber(ownerNumber)}\n` +
        `┃ ⚙️ *𝘃𝗲𝗿𝘀𝗶𝗼𝗻:* ${packageInfo.version || '2.7.0'}\n` +
        `┃ ⏳ *𝘂𝗽𝘁𝗶𝗺𝗲:* ${formatMenuUptime(process.uptime())}\n` +
        `┃ 📅 *𝗱𝗮𝘁𝗲:* ${date}\n` +
        `┃ 🕒 *𝘁𝗶𝗺𝗲:* ${time}\n` +
        `┃ 📌 *𝗰𝗼𝗺𝗺𝗮𝗻𝗱𝘀:* ${totalNames} names / ${totalCommands} handlers\n` +
        `┃ 📂 *𝗰𝗮𝘁𝗲𝗴𝗼𝗿𝗶𝗲𝘀:* ${categoryCount}\n` +
        `┃ 📱 *𝗽𝗿𝗲𝗳𝗶𝘅:* ${prefix}\n` +
        `┃ 🧠 *𝗿𝗮𝗺:* ${memory}\n` +
        `╰━━━━━━━━━━━━━━━━━━╯`;
}

function splitMenuText(text, maxLength = MENU_MAX_MESSAGE_LENGTH) {
    if (String(text).length <= maxLength) return [String(text)];
    const sections = String(text).split('\n\n');
    const chunks = [];
    let current = '';
    for (const section of sections) {
        if (section.length > maxLength) {
            if (current) {
                chunks.push(current);
                current = '';
            }
            for (let offset = 0; offset < section.length; offset += maxLength) {
                chunks.push(section.slice(offset, offset + maxLength));
            }
            continue;
        }
        const candidate = current ? `${current}\n\n${section}` : section;
        if (current && candidate.length > maxLength) {
            chunks.push(current);
            current = section;
        } else {
            current = candidate;
        }
    }
    if (current) chunks.push(current);
    return chunks;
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
}, async (sock, mek, m, { from, reply, pushname }) => {
    const prefix = String(config.PREFIX || '.');
    const groups = getMenuCommandGroups();
    const totalCommands = groups.reduce((total, group) => total + group.commands.length, 0);
    const totalNames = getMenuNameCount(groups.flatMap(group => group.commands));
    const footer = '© Powered by MESH TECH MD';
    const headerText = buildReferenceMenuHeader({
        pushname,
        prefix,
        totalNames,
        totalCommands,
        categoryCount: groups.length
    });
    const menuText = `${headerText}\n\n${MENU_READMORE}\n\n╔═❖•⊰ *𝗖𝗢𝗠𝗠𝗔𝗡𝗗 𝗠𝗘𝗡𝗨* ⊱•❖═╗\n║୧⍤⃝💐 𝗔𝗹𝗹 𝗹𝗼𝗮𝗱𝗲𝗱 𝗰𝗼𝗺𝗺𝗮𝗻𝗱𝘀\n╚═══════════════════╝\n${buildReferenceCommandCatalogue(groups, prefix)}\n\n> *${footer}*`;

    // Show the configured MESH TECH banner with the primary .menu response.
    try {
        await sock.sendMessage(from, {
            image: { url: config.IMAGE_PATH || 'https://i.postimg.cc/Kv2gStbf/meshtech-logo-banner.jpg' },
            caption: `📚 *${config.BOT_NAME || 'MESH TECH MD'} — COMMAND MENU*`
        }, { quoted: mek });
    } catch (error) {
        console.error('[MESH TECH MD menu banner]', error.message);
    }

    // Send usable navigation over ordinary text before attempting WhatsApp's
    // native-flow message; this prevents unsupported/stalled dropdown sends
    // from leaving .menu with no visible reply.
    try {
        const menuChunks = splitMenuText(menuText);
        await reply(menuChunks[0]);
        for (let index = 1; index < menuChunks.length; index += 1) {
            await sock.sendMessage(from, {
                text: `📚 *MESH-TECH MD COMMAND MENU — CONTINUED ${index + 1}/${menuChunks.length}*\n\n${menuChunks[index]}`
            }, { quoted: mek });
        }
    } catch (error) {
        console.error('[MESH TECH MD menu catalogue]', error.message);
    }

    try {
        await sendInteractiveMessage(sock, from, {
            title: '📂 COMMAND DROPDOWN',
            text: 'Select a category or choose the full command list below.',
            footer,
            interactiveButtons: [
                {
                    name: 'single_select',
                    buttonParamsJson: JSON.stringify({
                        title: '📜 OPEN COMMAND MENUS',
                        sections: getMenuSections(groups, prefix, [{
                            title: '📜 FULL COMMAND LIST',
                            description: `Browse ${totalNames} names across ${totalCommands} handlers`,
                            id: `${prefix}menupage 1`
                        }])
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
}, async (sock, mek, m, { from, reply, q }) => {
    const prefix = String(config.PREFIX || '.');
    const [categoryToken, pageText] = String(q || '').trim().split(/\s+/);
    const groups = getMenuCommandGroups();
    const group = groups.find(item => item.key === normalizeMenuCategory(categoryToken)) ||
        (/^\d+$/.test(String(categoryToken || '')) ? groups[Number.parseInt(categoryToken, 10)] : null);
    if (!group) return reply(`📘 MESH TECH MD\nChoose a category from the ${prefix}menu dropdown.`);

    const page = getMenuPage(pageText);
    const pageCount = Math.max(1, Math.ceil(group.commands.length / MENU_COMMAND_PAGE_SIZE));
    if (page > pageCount) return reply(`📘 ${group.category} has ${pageCount} command page(s).`);
    const start = (page - 1) * MENU_COMMAND_PAGE_SIZE;
    const meta = getMenuCategoryMeta(group.category);
    const lines = group.commands.slice(start, start + MENU_COMMAND_PAGE_SIZE)
        .map((command, index) => formatMenuCommand(command, prefix, start + index + 1));
    const categoryText = `╔═❖•⊰ ୧⍤⃝${meta.emoji} *${meta.label.toUpperCase()}* ⊱•❖═╗\n║${getMenuNameCount(group.commands)} command names · ${group.commands.length} handlers · page ${page}/${pageCount}\n╚══════════════════════╝\n\n${lines.join('\n')}\n\n📂 Use the dropdown below to switch categories or browse the full list.\n> *${config.BOT_FOOTER || '© Powered by MESH TECH MD'}*`;
    try {
        await reply(categoryText);
    } catch (error) {
        console.error('[MESH TECH MD category menu]', error.message);
    }

    const extraRows = [
        ...(page > 1 ? [{ title: '◀ PREVIOUS PAGE', description: `Page ${page - 1}`, id: `${prefix}menucategory ${group.key} ${page - 1}` }] : []),
        ...(page < pageCount ? [{ title: '▶ NEXT PAGE', description: `Page ${page + 1}`, id: `${prefix}menucategory ${group.key} ${page + 1}` }] : []),
        { title: '🏠 ALL CATEGORIES', description: 'Return to the main menu', id: `${prefix}menu` },
        { title: '📜 FULL COMMAND LIST', description: 'Browse every command', id: `${prefix}menupage 1` }
    ];
    try {
        await sendInteractiveMessage(sock, from, {
            title: `୧⍤⃝${meta.emoji} ${meta.label}`,
            text: 'Choose another category or continue browsing.',
            footer: config.BOT_FOOTER || '© Powered by MESH TECH MD',
            interactiveButtons: [{
                name: 'single_select',
                buttonParamsJson: JSON.stringify({
                    title: '📂 BROWSE COMMANDS',
                    sections: getMenuSections(groups, prefix, extraRows)
                })
            }]
        });
    } catch (error) {
        console.error('[MESH TECH MD category dropdown]', error.message);
    }
});

mishu({
    pattern: 'menupage',
    desc: 'Browse all registered commands by page',
    category: 'menu',
    dontAddCommandList: true,
    filename: __filename
}, async (sock, mek, m, { from, reply, q }) => {
    const prefix = String(config.PREFIX || '.');
    const groups = getMenuCommandGroups();
    const allCommands = groups.flatMap(group =>
        group.commands.map(command => ({ command, category: group.category }))
    );
    const totalNames = getMenuNameCount(allCommands.map(entry => entry.command));
    const pageCount = Math.max(1, Math.ceil(allCommands.length / MENU_COMMAND_PAGE_SIZE));
    const page = getMenuPage(q);
    if (page > pageCount) return reply(`📘 MESH TECH MD has ${pageCount} command-list page(s).`);

    const start = (page - 1) * MENU_COMMAND_PAGE_SIZE;
    const lines = allCommands.slice(start, start + MENU_COMMAND_PAGE_SIZE)
        .map(({ command, category }, index) => formatMenuCommand(command, prefix, start + index + 1, category));
    const pageText = `╔═❖•⊰ *𝗔𝗟𝗟 𝗠𝗘𝗦𝗛 𝗧𝗘𝗖𝗛 𝗖𝗢𝗠𝗠𝗔𝗡𝗗𝗦* ⊱•❖═╗\n║${totalNames} command names · ${allCommands.length} handlers · page ${page}/${pageCount}\n╚══════════════════════╝\n\n${lines.join('\n')}\n\n📂 Use the dropdown below to continue browsing.\n> *${config.BOT_FOOTER || '© Powered by MESH TECH MD'}*`;
    try {
        await reply(pageText);
    } catch (error) {
        console.error('[MESH TECH MD all commands]', error.message);
    }

    const extraRows = [
        ...(page > 1 ? [{ title: '◀ PREVIOUS PAGE', description: `Page ${page - 1}`, id: `${prefix}menupage ${page - 1}` }] : []),
        ...(page < pageCount ? [{ title: '▶ NEXT PAGE', description: `Page ${page + 1}`, id: `${prefix}menupage ${page + 1}` }] : []),
        { title: '🏠 ALL CATEGORIES', description: 'Return to the category menu', id: `${prefix}menu` }
    ];
    try {
        await sendInteractiveMessage(sock, from, {
            title: '📜 ALL COMMANDS',
            text: 'Select a page or category from the dropdown.',
            footer: config.BOT_FOOTER || '© Powered by MESH TECH MD',
            interactiveButtons: [{
                name: 'single_select',
                buttonParamsJson: JSON.stringify({
                    title: '📂 BROWSE COMMANDS',
                    sections: getMenuSections(groups, prefix, extraRows)
                })
            }]
        });
    } catch (error) {
        console.error('[MESH TECH MD all-command dropdown]', error.message);
    }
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

module.exports = {
    buildReferenceCommandCatalogue,
    buildReferenceMenuHeader,
    getMenuCommandGroups,
    getMenuPresentationMeta,
    splitMenuText,
    MENU_MAX_MESSAGE_LENGTH,
    MENU_READMORE
};
