import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rulesText = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');
const blueprint = JSON.parse(fs.readFileSync(new URL('./firebase-blueprint.json', import.meta.url), 'utf8'));

test('firestore.rules enforces Eight Pillars and covers all blueprint collections', () => {
  assert.match(rulesText, /rules_version = '2';/);
  assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;\s*\}/);
  assert.match(rulesText, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesText, /isValidId\(/);
  assert.match(rulesText, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesText, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesText, /existing\(\)\.status != 'purchased'/);
  assert.match(rulesText, /existing\(\)\.status != 'completed'/);

  const requiredCollections = [
    'users/{userId}',
    'households/{householdId}',
    'members/{memberId}',
    'budgets/{budgetId}',
    'expenses/{expenseId}',
    'plannedPurchases/{purchaseId}',
    'savingsGoals/{goalId}',
    'challenges/{challengeId}',
    'rewards/{rewardId}',
    'alerts/{alertId}',
  ];

  for (const col of requiredCollections) {
    assert.ok(rulesText.includes(col), `Missing match block for ${col}`);
  }

  for (const pathKey of Object.keys(blueprint.firestore)) {
    const leaf = pathKey.split('/').slice(-2).join('/');
    assert.ok(rulesText.includes(leaf), `Blueprint path ${pathKey} not covered in firestore.rules`);
  }
});

test('Dirty Dozen security invariants are structurally guarded in rules', () => {
  // 1. No blanket isSignedIn() list or read
  assert.equal(/allow\s+(read|list)\s*:\s*if\s+isSignedIn\(\)\s*;/.test(rulesText), false);
  // 2. Every allow list enforces resource.data ownership
  const listRules = rulesText.match(/allow list:[^;]+;/g) || [];
  assert.ok(listRules.length >= 10);
  for (const lr of listRules) {
    assert.ok(lr.includes('request.auth.uid'), `List rule must scope to request.auth.uid: ${lr}`);
  }
  // 3. Every write uses validation blueprint and affectedKeys().hasOnly() on updates
  const updateBlocks = rulesText.match(/allow update:[\s\S]*?;/g) || [];
  assert.ok(updateBlocks.length >= 10);
  for (const ub of updateBlocks) {
    assert.ok(ub.includes('isValid'), `Update block missing isValid helper: ${ub}`);
    assert.ok(ub.includes('affectedKeys().hasOnly('), `Update block missing affectedKeys().hasOnly: ${ub}`);
  }
  // 4. Household get safely handles resource == null for own deterministic hh-{uid} doc
  assert.ok(rulesText.includes("resource == null && householdId == 'hh-' + request.auth.uid"));
});
