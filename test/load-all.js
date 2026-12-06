'use strict';
// Loads every plugin exactly like main.js does and reports which ones fail.
const fs = require('fs-extra');
const path = require('path');

const pluginsDir = path.join(__dirname, '..', 'plugins');
const events = require('../mishu');
const files = fs.readdirSync(pluginsDir).filter(f => f.endsWith('.js'));

const failed = [];
const loaded = [];

for (const file of files) {
  const before = events.commands.length;
  try {
    require(path.join(pluginsDir, file));
    const added = events.commands.length - before;
    loaded.push({ file, added });
  } catch (e) {
    failed.push({ file, error: e.message, stack: e.stack?.split('\n').slice(0, 4).join(' | ') });
  }
}

// alias / pattern collisions
const seen = new Map();
const collisions = [];
for (const cmd of events.commands) {
  const names = [cmd.pattern, ...(cmd.alias || [])].filter(Boolean);
  for (const n of names) {
    if (seen.has(n)) collisions.push(`${n}: ${seen.get(n)} vs ${cmd.pattern}`);
    else seen.set(n, cmd.pattern);
  }
}

console.log(`\n=== Loaded: ${loaded.length}/${files.length} files, ${events.commands.length} commands ===`);
for (const l of loaded) if (l.added === 0) console.log(`  ⚠ no command registered: ${l.file}`);
if (failed.length) {
  console.log(`\n=== FAILED TO LOAD (${failed.length}) ===`);
  for (const f of failed) console.log(`  ✗ ${f.file}: ${f.error}\n      ${f.stack}`);
}
const noFn = events.commands.filter(c => typeof c.function !== 'function');
if (noFn.length) console.log('\n=== Commands without handler:', noFn.map(c => c.pattern).join(', '));
if (collisions.length) {
  console.log(`\n=== Duplicate command names (${collisions.length}) ===`);
  console.log(collisions.slice(0, 40).join('\n'));
}
console.log('\n=== Command list ===');
console.log(events.commands.map(c => c.pattern + (c.alias?.length ? `(${c.alias.join('/')})` : '')).join('  '));
process.exit(0);
