import assert from 'node:assert/strict';
import test from 'node:test';
import { getSpeechRecognitionLocale, parseVoiceTranscript } from './voiceParser.ts';

const TODAY = '2026-12-26';

test('getSpeechRecognitionLocale maps app languages to Indian speech locales', () => {
  assert.equal(getSpeechRecognitionLocale('en'), 'en-IN');
  assert.equal(getSpeechRecognitionLocale('hi'), 'hi-IN');
  assert.equal(getSpeechRecognitionLocale('mr'), 'mr-IN');
  assert.equal(getSpeechRecognitionLocale('gu'), 'gu-IN');
});

test('parseVoiceTranscript parses spoken expenses with category, amount, and priority', () => {
  const res = parseVoiceTranscript('Spent 450 on groceries need', TODAY);
  assert.equal(res.kind, 'expense');
  assert.equal(res.amount, 450);
  assert.equal(res.category, 'Groceries');
  assert.equal(res.priority, 'NEED');
  assert.equal(res.date, TODAY);
  assert.ok(res.title.toLowerCase().includes('groceries'));
});

test('parseVoiceTranscript supports shorthand amounts like 2.5k and spoken English words', () => {
  const k = parseVoiceTranscript('Petrol 2.5k', TODAY);
  assert.equal(k.amount, 2500);
  assert.equal(k.category, 'Transport');

  const words = parseVoiceTranscript('Lunch five hundred rupees', TODAY);
  assert.equal(words.amount, 500);
  assert.equal(words.category, 'Dining Out');
});

test('parseVoiceTranscript parses income entries', () => {
  const res = parseVoiceTranscript('Salary 50000', TODAY);
  assert.equal(res.kind, 'income');
  assert.equal(res.incomeCategory, 'Salary');
  assert.equal(res.amount, 50000);
});

test('parseVoiceTranscript parses shopping list items with quantity', () => {
  const res = parseVoiceTranscript('Add 2 kg basmati rice 320 to shopping list', TODAY);
  assert.equal(res.kind, 'shopping');
  assert.equal(res.quantity, '2 kg');
  assert.equal(res.amount, 320);
  assert.equal(res.category, 'Groceries');
  assert.ok(res.title.toLowerCase().includes('basmati'));
});

test('parseVoiceTranscript parses bills, health, home maintenance, calendar, and relative dates', () => {
  const bill = parseVoiceTranscript('Electricity bill 1800 tomorrow', TODAY);
  assert.equal(bill.kind, 'bill');
  assert.equal(bill.amount, 1800);
  assert.equal(bill.date, '2026-12-27');

  const health = parseVoiceTranscript('Take medicine vitamin D', TODAY);
  assert.equal(health.kind, 'health');

  const home = parseVoiceTranscript('AC servicing tomorrow', TODAY);
  assert.equal(home.kind, 'home');
  assert.equal(home.date, '2026-12-27');

  const cal = parseVoiceTranscript('Mom birthday tomorrow', TODAY);
  assert.equal(cal.kind, 'calendar');
  assert.equal(cal.date, '2026-12-27');

  const planned = parseVoiceTranscript('Want to buy smartwatch 4000 luxury', TODAY);
  assert.equal(planned.kind, 'planned');
  assert.equal(planned.amount, 4000);
  assert.equal(planned.priority, 'LUXURY');
});

test('parseVoiceTranscript handles Hindi keywords smoothly', () => {
  const inc = parseVoiceTranscript('वेतन 45000', TODAY);
  assert.equal(inc.kind, 'income');
  assert.equal(inc.incomeCategory, 'Salary');
  assert.equal(inc.amount, 45000);

  const exp = parseVoiceTranscript('दूध 65 आज', TODAY);
  assert.equal(exp.kind, 'expense');
  assert.equal(exp.category, 'Groceries');
  assert.equal(exp.amount, 65);
  assert.equal(exp.date, TODAY);
});
