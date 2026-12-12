// Writes web/assets/choir-les-anges.mid: the duck choir's carol, "Les anges dans nos campagnes"
// (French traditional carol, 18th century, public domain), in an original four-part arrangement
// for this game: a solo verse, the choir's answer, the Gloria twice with imitation between voices. One track per part, named Soprano, Alto, Tenor, Bass, as a notation editor
// exports them; one tempo. The ranges are those the ducks sing well (bass A2–A3, tenor E3–E4,
// alto A3–A4, soprano D4–D5).
// Usage: node scripts/build-choir-midi.mjs

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'web', 'assets', 'choir-les-anges.mid');
export const BPM = 108;
const TPB = 480; // ticks per beat

// One bar per string: `pitch:beats` (F4:1.5), a rest is `r:beats`. Key of F major, four beats a bar.
// The form: the verse sung by one duck alone (the solo: the soprano line, the others resting),
// the verse answered by the whole choir in four parts, then the Gloria twice, the last chord held.
const MELODY = ['A4:1 A4:1 A4:1 C5:1', 'C5:1.5 Bb4:.5 A4:2', 'A4:1 G4:1 A4:1 C5:1', 'A4:1.5 G4:.5 F4:2'];
const SOLO = { soprano: MELODY, alto: ['r:16'], tenor: ['r:16'], bass: ['r:16'] };
// The answer: the same tune, the inner voices moving under it (the tenor climbs where the bass
// walks down, passing notes between the chords), the bass walking.
const VERSE = {
  soprano: MELODY,
  alto: ['F4:1 F4:1 E4:1 F4:1', 'G4:1.5 E4:.5 F4:2', 'F4:1 E4:1 F4:1 F4:.5 G4:.5', 'F4:1 E4:.5 D4:.5 C4:2'],
  tenor: ['C4:1 D4:1 E4:1 C4:.5 D4:.5', 'E4:1 E4:.5 D4:.5 C4:1 A3:1', 'A3:1 C4:1 C4:1 C4:1', 'C4:1 Bb3:1 A3:2'],
  bass: ['F3:1 D3:1 C3:1 A2:1', 'E3:1 C3:1 F3:2', 'F3:1 C3:1 F3:1 A2:1', 'C3:1 C3:1 F3:2'],
};
// Glo-o-o-ria: the soprano's runs, each one answered: the first time the alto runs while the
// soprano holds its long note (imitation), the second time the tenor climbs against the soprano's
// falling runs, the alto holding a suspension (4-3) into the last cadence. Then "in excelsis Deo".
const GLORIA_S = ['C5:2 D5:.5 C5:.5 Bb4:.5 A4:.5', 'Bb4:2 C5:.5 Bb4:.5 A4:.5 G4:.5', 'A4:2 Bb4:.5 A4:.5 G4:.5 F4:.5', 'G4:3 E4:1', 'F4:1 G4:1 A4:1 Bb4:1', 'A4:2 G4:2'];
const GLORIA = {
  soprano: GLORIA_S,
  alto: ['F4:.5 G4:.5 F4:.5 E4:.5 D4:2', 'E4:.5 F4:.5 E4:.5 D4:.5 G4:2', 'F4:.5 E4:.5 D4:.5 E4:.5 F4:2', 'E4:.5 F4:.5 E4:.5 D4:.5 C4:2', 'C4:1 C4:.5 D4:.5 F4:1 F4:1', 'F4:2 E4:2'],
  tenor: ['C4:2 Bb3:2', 'G3:2 E3:2', 'C4:2 D4:2', 'C4:2 G3:1 Bb3:1', 'A3:1 G3:1 F3:1 F3:1', 'C4:2 Bb3:2'],
  bass: ['F3:2 Bb2:2', 'C3:4', 'F3:2 Bb2:2', 'E3:2 C3:2', 'F3:1 E3:1 D3:1 Bb2:1', 'C3:2 C3:2'],
};
const GLORIA_AGAIN = {
  soprano: GLORIA_S,
  alto: ['A4:2 F4:2', 'E4:2 E4:2', 'F4:2 F4:2', 'E4:2 E4:1 C4:1', 'C4:1 E4:1 F4:1 F4:1', 'F4:2 F4:1 E4:1'],
  tenor: ['A3:.5 Bb3:.5 C4:.5 A3:.5 Bb3:2', 'G3:.5 A3:.5 Bb3:.5 G3:.5 C4:2', 'A3:.5 Bb3:.5 C4:.5 A3:.5 D4:2', 'C4:.5 D4:.5 E4:.5 C4:.5 C4:1 Bb3:1', 'A3:1 C4:1 A3:1 D4:1', 'C4:2 Bb3:2'],
  bass: ['F3:1 C3:1 Bb2:2', 'C3:2 C3:2', 'F3:1 E3:.5 D3:.5 Bb2:2', 'E3:2 C3:2', 'F3:1 E3:1 D3:1 Bb2:1', 'C3:2 C3:2'],
};
const END = { soprano: 'F4', alto: 'C4', tenor: 'A3', bass: 'F3' };

// How loud, as MIDI velocity: the solo a little out, the answer mezzo-forte, the first Gloria
// forte, the second a little more.
const SOLO_VEL = 72, VERSE_VEL = 64, GLORIA_VEL = 80, LAST_VEL = 88;
/** Where the whole choir comes in, in beats: before it, the soloist sings alone. */
export const TUTTI = 16;

export function arrangement() {
  const parts = {};
  for (const part of ['soprano', 'alto', 'tenor', 'bass']) {
    const bars = [];
    bars.push(...SOLO[part].map((b) => [b, SOLO_VEL]));
    bars.push(...VERSE[part].map((b) => [b, VERSE_VEL]));
    bars.push(...GLORIA[part].map((b) => [b, GLORIA_VEL]), [`${END[part]}:4`, GLORIA_VEL]);
    bars.push(...GLORIA_AGAIN[part].map((b) => [b, LAST_VEL]), [`${END[part]}:6`, LAST_VEL]);
    parts[part] = bars;
  }
  return parts;
}

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midiOf(name) {
  const m = /^([A-G])(b|#)?(-?\d)$/.exec(name);
  if (!m) throw new Error(`bad pitch ${name}`);
  return 12 * (Number(m[3]) + 1) + STEP[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0);
}

const varint = (n) => {
  const out = [n & 0x7f];
  while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80);
  return out;
};
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const chunk = (tag, data) => [...Buffer.from(tag, 'ascii'), ...u32(data.length), ...data];
const meta = (type, bytes) => [0x00, 0xff, type, ...varint(bytes.length), ...bytes];

function track(name, channel, bars) {
  const ev = [...meta(0x03, [...Buffer.from(name, 'ascii')])];
  let pending = 0; // ticks of rest before the next event
  for (const [bar, vel] of bars) {
    for (const tok of bar.split(/\s+/)) {
      const [p, b] = tok.split(':');
      const ticks = Math.round(Number(b) * TPB);
      if (p === 'r') {
        pending += ticks;
        continue;
      }
      const key = midiOf(p);
      ev.push(...varint(pending), 0x90 | channel, key, vel);
      ev.push(...varint(ticks), 0x80 | channel, key, 0);
      pending = 0;
    }
  }
  ev.push(...varint(pending), 0xff, 0x2f, 0x00);
  return chunk('MTrk', ev);
}

/**
 * A Standard MIDI File of a four-part piece: one track per part, named Soprano, Alto, Tenor, Bass;
 * one tempo. `parts`: { soprano: [[bar, velocity]], alto, tenor, bass }, bars as `pitch:beats`.
 */
export function smf({ title, bpm, beatsPerBar = 4, parts }) {
  const tempo = Math.round(60_000_000 / bpm);
  const conductor = chunk('MTrk', [
    ...meta(0x03, [...Buffer.from(title, 'ascii')]),
    ...meta(0x58, [beatsPerBar, 2, 24, 8]),
    ...meta(0x51, [(tempo >> 16) & 255, (tempo >> 8) & 255, tempo & 255]),
    0x00, 0xff, 0x2f, 0x00,
  ]);
  const names = { soprano: 'Soprano', alto: 'Alto', tenor: 'Tenor', bass: 'Bass' };
  const tracks = Object.entries(parts).map(([part, bars], i) => track(names[part], i, bars));
  const header = chunk('MThd', [0, 1, 0, tracks.length + 1, (TPB >> 8) & 255, TPB & 255]);
  return Buffer.from([...header, ...conductor, ...tracks.flat()]);
}

export function buildMidi() {
  return smf({ title: 'Les anges dans nos campagnes', bpm: BPM, parts: arrangement() });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const bytes = buildMidi();
  writeFileSync(OUT, bytes);
  console.log(`wrote ${OUT} (${bytes.length} bytes)`);
}
