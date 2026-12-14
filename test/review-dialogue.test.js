import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { numberWords } from '../web/engine/words.js';

const run = (...args) => spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/review-dialogue.mjs', import.meta.url)), ...args], { encoding: 'utf8' });

test('exports isolated review cases for every language and keeps the launch and score facts', () => {
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  const packets = JSON.parse(result.stdout);
  assert.deepEqual(packets.map(({ lang }) => lang).sort(), ['de', 'en', 'es', 'fr', 'pt']);
  for (const { lang, persona, greeting, cases } of packets) {
    const pack = JSON.parse(readFileSync(new URL(`../content/${lang}/pack.json`, import.meta.url), 'utf8'));
    assert.ok(greeting.trim());
    assert.notEqual(persona.voice, persona.keys);
    const findBag = cases.filter(({ category }) => category === 'mail_find');
    assert.deepEqual(findBag.map(({ mode }) => mode), ['keys', 'voice']);
    assert.notEqual(findBag[0].message, findBag[1].message);
    const launch = cases.find(({ category }) => category === 'machine_go');
    assert.equal(launch.mode, 'voice');
    assert.ok(launch.message.includes(pack.go[0]), lang);
    const stars = cases.find(({ category }) => category === 'flight_stars');
    assert.ok(stars.message.includes(numberWords(3, pack.numbers)), lang);
    assert.equal(cases.length, 8);
    for (const { message } of cases) assert.doesNotMatch(message, /\{\w+\}/, lang);
  }
});

test('exports one requested language and rejects unknown languages', () => {
  const picked = run('fr');
  assert.equal(picked.status, 0, picked.stderr);
  assert.deepEqual(JSON.parse(picked.stdout).map(({ lang }) => lang), ['fr']);
  const unknown = run('no');
  assert.equal(unknown.status, 2);
  assert.equal(unknown.stdout, '');
});
