// Text-only review cases for the connected guide. No robot, microphone or backend calls.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLanguage } from '../server/lang.js';
import { composeEvent, fillText } from '../web/guide-core.js';
import { numberWords, toyName } from '../web/engine/words.js';
import { personaInstructions, withVoicePlay } from '../web/persona.js';
import { voiceDetail } from '../web/voice-play.js';

const dir = fileURLToPath(new URL('../content/', import.meta.url));
const readJson = (...parts) => JSON.parse(readFileSync(join(dir, ...parts), 'utf8'));
const langs = readJson('langs.json');
const [requested, ...extra] = process.argv.slice(2);
if (extra.length || (requested && !langs.includes(requested))) {
  console.error(`Usage: node scripts/review-dialogue.mjs [${langs.join('|')}]`);
  process.exit(2);
}

const packets = (requested ? [requested] : langs).map((lang) => {
  const { pack, texts, categories, instructions, greeting } = loadLanguage(dir, lang);
  const variants = readJson(lang, 'lines.json');
  const cases = [];
  const review = (category, check, { vars, voice = false, variant = 0 } = {}) => {
    const text = fillText(variants[category][variant], vars ?? {});
    if (/\{\w+\}/.test(text)) throw new Error(`Unresolved line variable: ${lang}/${category}`);
    const detail = voice ? voiceDetail(category, { page: texts.page, go: pack.go }) : null;
    if (voice && !detail) throw new Error(`Missing voice instruction: ${lang}/${category}`);
    cases.push({ category, mode: voice ? 'voice' : 'keys', message: composeEvent({ text, category, detail }, texts, categories), check });
  };
  review('welcome', 'Welcome the players as elves; no stock slogan or reference to a mistake.', { variant: 2 });
  review('mail_find', 'Tell players to choose the sack with the golden letter. Do not reveal which sack.');
  review('mail_find', 'Say the localized voice choices clearly. Do not ask them to press a key.', { voice: true });
  review('mail_bad', 'The letter is elsewhere. Do not blame the child or name an object the game did not identify.');
  review('machine_go', `Ask the players to say this exact magic word to start the machine: ${pack.go[0]}.`, { voice: true });
  const numero = numberWords(2, pack.numbers);
  review('turn', `Hand the turn to elf number two (${numero}). Do not name a child.`, { vars: { numero } });
  const jouet = toyName({ head: 'red', body: 'green', feet: 'yellow' }, pack.toyNames);
  review('machine_toy', `React to this toy (${jouet}). Do not substitute a different toy.`, { vars: { jouet } });
  const nombre = numberWords(3, pack.numbers);
  review('flight_stars', `Report exactly three stars (${nombre}), not three presents.`, { vars: { nombre } });
  const persona = personaInstructions({ instructions, texts });
  return { lang, greeting, persona: { keys: persona, voice: withVoicePlay(persona, texts) }, cases };
});
console.log(JSON.stringify(packets, null, 2));
