'use strict';

/**
 * Complete V2.5 command compatibility layer.
 *
 * V2.5 and V2.7 use different registration APIs and callback signatures.
 * This adapter loads every V2.5 command file, translates its registration
 * metadata, and invokes its original handler with a V2.7-compatible context.
 * V2.7 commands take precedence when a name exists in both versions; every
 * V2.5-only pattern and alias is retained.
 */

const fs = require('fs');
const path = require('path');
const { mishu, commands: v27Commands } = require('../mishu');
const config = require('../settings');

const legacyRoot = path.join(__dirname, '..', 'legacy-v25');
const legacyMesh = require(path.join(legacyRoot, 'meshtech'));
const legacyCommandsDir = path.join(legacyRoot, 'commands');

// Loading all command files is intentional: this is not a selected subset.
for (const file of fs.readdirSync(legacyCommandsDir).filter(file => file.endsWith('.js')).sort()) {
    try {
        require(path.join(legacyCommandsDir, file));
    } catch (error) {
        // A command file should not prevent the remaining V2.5 tree from loading.
        console.error(`[V2.5 compatibility] Failed to load ${file}:`, error.message);
    }
}

const existingNames = new Set();
for (const command of v27Commands) {
    for (const name of [command.pattern, ...(command.alias || [])]) {
        if (name) existingNames.add(String(name).toLowerCase());
    }
}

function makeLegacyContext(conn, mek, m, context) {
    const reply = async text => context.reply(String(text ?? ''));
    const react = async emoji => {
        if (typeof m.react === 'function') return m.react(emoji);
        return conn.sendMessage(context.from, { react: { text: emoji, key: mek.key } });
    };

    return {
        ...context,
        q: context.q || context.text || '',
        text: context.text || context.q || '',
        mek,
        m,
        MeshTech: conn,
        quoted: context.quoted,
        quotedMsg: context.quotedMessage || context.quotedMsg,
        quotedMessage: context.quotedMessage,
        reply,
        react,
        isSuperUser: Boolean(context.isOwner),
        isOwner: Boolean(context.isOwner),
        botName: config.BOT_NAME || 'MESH TECH MD',
        botFooter: config.BOT_FOOTER || '',
        botPic: config.IMAGE_PATH || '',
        packName: config.STICKER_PACK_NAME || 'MESH TECH MD',
        packAuthor: config.STICKER_AUTHOR || 'MESH TECH MD',
        newsletterJid: config.CHANNEL_JID,
        newsletterUrl: config.CHANNEL_LINK,
        MeshTechApi: process.env.MESH_TECH_API || 'https://api.siputzx.my.id'
    };
}

function invokeLegacy(command, conn, mek, m, context) {
    const legacyContext = makeLegacyContext(conn, mek, m, context);
    return Promise.resolve(command.function(context.from, conn, legacyContext));
}

function registerLegacyCommand(command, sourceFile) {
    const primary = command.pattern || command.mishuname;
    const aliases = Array.isArray(command.aliases)
        ? command.aliases
        : (Array.isArray(command.alias) ? command.alias : []);
    const names = [primary, ...aliases].filter(Boolean).map(String);
    const available = names.filter(name => !existingNames.has(name.toLowerCase()));

    // Body listeners have no command name but are still part of V2.5's tree.
    if (command.on === 'body') {
        mishu({
            on: 'body',
            desc: command.description || command.desc || '',
            category: command.category || 'legacy-v25',
            dontAddCommandList: command.dontAddCommandList,
            filename: sourceFile
        }, (conn, mek, m, context) => invokeLegacy(command, conn, mek, m, context));
        return 1;
    }

    if (!available.length) return 0;
    const [selectedPattern, ...selectedAliases] = available;
    mishu({
        pattern: selectedPattern,
        alias: selectedAliases,
        desc: command.description || command.desc || `V2.5 ${selectedPattern}`,
        category: command.category || 'legacy-v25',
        react: command.react,
        dontAddCommandList: command.dontAddCommandList,
        filename: sourceFile
    }, (conn, mek, m, context) => invokeLegacy(command, conn, mek, m, context));

    for (const name of available) existingNames.add(name.toLowerCase());
    return 1;
}

let registered = 0;
for (const command of legacyMesh.commands) {
    try {
        registered += registerLegacyCommand(command, command.filename || 'legacy-v25');
    } catch (error) {
        console.error('[V2.5 compatibility] Registration failed:', error.message);
    }
}

console.log(`🌸 V2.5 compatibility loaded: ${registered}/${legacyMesh.commands.length} legacy registrations added`);
