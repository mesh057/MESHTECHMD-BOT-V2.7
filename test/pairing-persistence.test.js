'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const main = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const github = fs.readFileSync(path.join(root, 'lib', 'githubSession.js'), 'utf8');

test('credential updates are serialized per paired number', () => {
  assert.match(main, /const credentialSaveQueues = new Map\(\);/);
  assert.match(main, /credentialSaveQueues\.get\(sanitizedNumber\) \|\| Promise\.resolve\(\)/);
  assert.match(main, /previous\.catch\(\(\) => undefined\)\.then\(async \(\) =>/);
  assert.match(main, /credentialSaveQueues\.delete\(sanitizedNumber\)/);
  assert.doesNotMatch(main, /const fileContent = await fs\.readFile\(path\.join\(sessionPath, 'creds\.json'/);
});

test('GitHub backup success is not reported when the API save fails', () => {
  assert.match(main, /const saved = await saveSessionToGitHub\(sanitizedNumber, state\.creds, sessionPath\);/);
  assert.match(main, /if \(saved\) mishuLog\(`💾 Session saved to GitHub/);
  assert.match(github, /githubStorageUnavailable = true/);
  assert.match(github, /Pairing will continue with local auth storage/);
});

test('session backup writes nested paths directly instead of creating .gitkeep directories', () => {
  const saveSession = github.slice(github.indexOf('async function saveSessionToGitHub'), github.indexOf('async function getSessionFromGitHub'));
  assert.doesNotMatch(saveSession, /createGitHubDirectory\(userDir\)/);
  assert.match(saveSession, /saveGitHubFile\(credsPath, creds/);
});
