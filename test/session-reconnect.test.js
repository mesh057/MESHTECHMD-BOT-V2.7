const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const main = fs.readFileSync(path.join(root, 'main.js'), 'utf8');

function sectionBetween(source, start, end) {
    const startAt = source.indexOf(start);
    const endAt = source.indexOf(end, startAt + start.length);
    assert.notEqual(startAt, -1, `missing section start: ${start}`);
    assert.notEqual(endAt, -1, `missing section end: ${end}`);
    return source.slice(startAt, endAt);
}

test('reconnect endpoint is available without the destructive admin guard', () => {
    const reconnect = sectionBetween(main, "router.post('/reconnect'", "router.get('/status'");
    assert.match(reconnect, /forceReconnect:\s*true/);
    assert.doesNotMatch(reconnect, /requirePairingAdmin/);
    assert.match(reconnect, /preservedAuth:\s*true/);
});

test('force pairing remains admin-protected', () => {
    const forcePair = sectionBetween(main, "router.post('/force-code'", "router.post('/force-reset'");
    assert.match(forcePair, /requirePairingAdmin/);
});

test('force reconnect closes only the socket and does not delete auth', () => {
    const reconnectBranch = sectionBetween(main, 'if (activeSockets.has(sanitizedNumber) && options.forceReconnect)', 'const sessionPath');
    assert.match(reconnectBranch, /activeSockets\.delete/);
    assert.match(reconnectBranch, /preserved authentication/);
    assert.doesNotMatch(reconnectBranch, /rmSync|unlink|delete.*session|delete.*auth/i);
});

test('both pairing portals expose saved-session recovery', () => {
    for (const file of ['pair.html', path.join('app', 'pair.html')]) {
        const html = fs.readFileSync(path.join(root, file), 'utf8');
        assert.match(html, /Reconnect Saved Session|RECONNECT SAVED SESSION/);
        assert.match(html, /fetch\(['"]\/reconnect['"]/);
        assert.match(html, /Force Pairing \(Destructive\)|FORCE PAIRING \(DESTRUCTIVE\)/);
    }
});
