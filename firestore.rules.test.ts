import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesContent = fs.readFileSync(rulesPath, 'utf8');

test('firestore.rules starts with global default-deny safety net and rules_version 2', () => {
  assert.match(rulesContent, /rules_version = '2';/);
  assert.match(rulesContent, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
});

test('firestore.rules isolates privateProfiles PII to owner only and locks email', () => {
  assert.match(rulesContent, /match \/privateProfiles\/\{userId\}/);
  assert.match(rulesContent, /allow get: if isOwner\(userId\)/);
  assert.match(rulesContent, /incoming\(\)\.email == existing\(\)\.email/);
});

test('firestore.rules locks username immutability and enforces isDiscoverable on publicProfiles', () => {
  assert.match(rulesContent, /match \/publicProfiles\/\{userId\}/);
  assert.match(rulesContent, /incoming\(\)\.username == existing\(\)\.username/);
  assert.match(rulesContent, /resource\.data\.isDiscoverable == true/);
});

test('firestore.rules prevents travelPlan owner spoofing and validates QR join atomically', () => {
  assert.match(rulesContent, /match \/travelPlans\/\{planId\}/);
  assert.match(rulesContent, /incoming\(\)\.ownerId == request\.auth\.uid/);
  assert.match(rulesContent, /exists\(\/databases\/\$\(database\)\/documents\/tripShareTokens\/\$\(existing\(\)\.shareCode\)\)/);
  assert.match(rulesContent, /existsAfter\(\/databases\/\$\(database\)\/documents\/travelPlans\/\$\(incoming\(\)\.planId\)\)/);
});

test('firestore.rules handles non-existent friendships safely during addFriend lookup', () => {
  assert.match(rulesContent, /match \/friendships\/\{pairId\}/);
  assert.match(rulesContent, /resource == null/);
});
