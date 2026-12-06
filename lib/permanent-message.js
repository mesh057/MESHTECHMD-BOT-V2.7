'use strict';

const MAX_MESSAGE_LENGTH = 4096;

function parseGroupMessageRequest(input) {
    const value = String(input || '').trim();
    const match = value.match(/,\s*(\d+)\s*$/);
    if (!match) {
        return { ok: false, error: 'Add the group number after a comma, for example: .undel Hello, 2' };
    }

    const message = value.slice(0, match.index).trim();
    const groupIndex = Number(match[1]);
    if (!message) return { ok: false, error: 'The message or link cannot be empty.' };
    if (!Number.isSafeInteger(groupIndex) || groupIndex < 1) {
        return { ok: false, error: 'The group number must be a positive whole number.' };
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
        return { ok: false, error: `The message is too long; keep it under ${MAX_MESSAGE_LENGTH} characters.` };
    }

    return { ok: true, message, groupIndex };
}

function listParticipatingGroups(rawGroups) {
    const entries = Array.isArray(rawGroups)
        ? rawGroups.map((group) => [group?.id, group])
        : Object.entries(rawGroups || {});

    return entries
        .map(([jid, metadata]) => ({
            id: String(metadata?.id || jid || ''),
            subject: String(metadata?.subject || '').trim(),
        }))
        .filter((group) => group.id.endsWith('@g.us'))
        .sort((a, b) => a.subject.localeCompare(b.subject, 'en', { sensitivity: 'base' }) || a.id.localeCompare(b.id));
}

module.exports = {
    MAX_MESSAGE_LENGTH,
    listParticipatingGroups,
    parseGroupMessageRequest,
};
