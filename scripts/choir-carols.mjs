// Writes the duck choir's secular carols to web/assets/choir-<name>.mid (#143): traditional tunes
// in the public domain, in four-part arrangements of our own for this game. Each piece opens with a
// solo (the soprano's first phrase, the other parts resting: choir.js `soloOf`), then the whole choir
// answers from the start of the tune. The ranges are those the ducks sing well (bass A2–A3, tenor
// E3–E4, alto A3–A4, soprano D4–D5); where a tune needs it, the soprano goes a semitone past them.
// The inner voices move: passing notes, lines in thirds and sixths under the tune, echoes of the
// tune while it holds a long note, a walking bass.
// Usage: node scripts/choir-carols.mjs

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { smf } from './build-choir-midi.mjs';

const ASSETS = join(dirname(fileURLToPath(import.meta.url)), '..', 'web', 'assets');
const PARTS = ['soprano', 'alto', 'tenor', 'bass'];

// A piece: { title, file, bpm, beatsPerBar, sections }. A section: { vel, soprano, alto, tenor,
// bass }, each a list of bars, `pitch:beats` (F#4:1.5); a section with only a soprano is the solo.
// Bar lines are only for reading: a pickup is a bar of its own.

// We Wish You a Merry Christmas (English West Country, traditional). G major, 3/4. The solo sings
// the first verse; the choir answers with it, then "Good tidings we bring", the last chord held.
const WE_WISH_VERSE = ['D4:1', 'G4:1 G4:.5 A4:.5 G4:.5 F#4:.5', 'E4:1 E4:1 E4:1', 'A4:1 A4:.5 B4:.5 A4:.5 G4:.5', 'F#4:1 D4:1 D4:1', 'B4:1 B4:.5 C5:.5 B4:.5 A4:.5', 'G4:1 E4:1 D4:.5 D4:.5', 'E4:1 A4:1 F#4:1', 'G4:2'];
const WE_WISH = {
  title: 'We Wish You a Merry Christmas',
  file: 'choir-we-wish-you.mid',
  bpm: 132,
  beatsPerBar: 3,
  sections: [
    { vel: 72, soprano: WE_WISH_VERSE },
    // the answer: the alto in sixths under the tune, the bass round the circle of fifths
    {
      vel: 66,
      soprano: WE_WISH_VERSE,
      alto: ['B3:1', 'B3:1 B3:.5 C4:.5 B3:.5 A3:.5', 'C4:2 C4:1', 'C#4:1 C#4:.5 D4:.5 C#4:.5 B3:.5', 'D4:1 A3:1 A3:1', 'D#4:1 D#4:.5 E4:.5 F#4:1', 'E4:1 B3:1 A3:.5 B3:.5', 'A3:1 C4:1 C4:1', 'B3:2'],
      tenor: ['G3:1', 'G3:1 G3:.5 F#3:.5 G3:.5 A3:.5', 'E3:1 G3:1 G3:1', 'E3:1 A3:1 G3:1', 'A3:1 F#3:1 A3:1', 'F#3:1 B3:1 A3:1', 'B3:1 G3:1 F#3:.5 G3:.5', 'G3:1 F#3:1 A3:1', 'G3:2'],
      bass: ['B2:1', 'G3:1 B2:1 D3:1', 'C3:1 E3:1 G3:1', 'A2:1 E3:1 A2:1', 'D3:2 F#3:1', 'B2:1 D#3:1 B2:1', 'E3:1 G3:1 B2:1', 'C3:1 D3:1 D3:1', 'G3:2'],
    },
    // Good tidings: the alto and tenor climb in thirds, the bass walks down in tenths under the tune
    {
      vel: 78,
      soprano: ['D4:1', 'G4:1 G4:1 G4:1', 'F#4:2 F#4:1', 'G4:1 F#4:1 E4:1', 'D4:2 A4:1', 'B4:1 A4:1 G4:1', 'D5:1 D4:1 D4:.5 D4:.5', 'E4:1 A4:1 F#4:1', 'G4:6'],
      alto: ['B3:1', 'B3:1 C4:1 D4:1', 'D4:2 C4:1', 'E4:1 D4:1 C4:1', 'A3:2 C4:1', 'D4:1 D4:1 B3:1', 'G4:1 B3:1 B3:.5 C4:.5', 'A3:1 C4:1 C4:1', 'B3:6'],
      tenor: ['G3:1', 'G3:1 A3:1 B3:1', 'A3:1 F#3:1 A3:1', 'G3:1 A3:1 G3:1', 'F#3:2 A3:1', 'G3:1 F#3:1 G3:1', 'B3:1 G3:1 G3:1', 'G3:1 F#3:1 A3:1', 'G3:6'],
      bass: ['B2:1', 'G3:1 E3:1 D3:1', 'D3:2 F#3:1', 'E3:1 B2:1 C3:1', 'D3:2 F#3:1', 'G3:1 D3:1 E3:1', 'B2:1 D3:1 B2:1', 'C3:1 D3:1 D3:1', 'G3:6'],
    },
  ],
};

// Jingle Bells, the chorus (James Lord Pierpont, 1857, public domain). F major, 4/4. The solo sings
// the first half; the choir answers with the whole chorus, the tenor ringing "jingle bells" back
// each time the tune holds its long note, the bass going oom-pah.
const JINGLE_HALF = ['A4:1 A4:1 A4:2', 'A4:1 A4:1 A4:2', 'A4:1 C5:1 F4:1.5 G4:.5', 'A4:4', 'Bb4:1 Bb4:1 Bb4:1.5 Bb4:.5', 'Bb4:1 A4:1 A4:1 A4:.5 A4:.5', 'A4:1 G4:1 G4:1 A4:1', 'G4:2 C5:2'];
const JINGLE = {
  title: 'Jingle Bells',
  file: 'choir-jingle-bells.mid',
  bpm: 168,
  beatsPerBar: 4,
  sections: [
    { vel: 74, soprano: JINGLE_HALF },
    {
      vel: 70,
      soprano: JINGLE_HALF,
      alto: ['F4:1 F4:1 F4:2', 'F4:1 F4:1 F4:2', 'F4:1 A4:1 C4:1.5 E4:.5', 'F4:2 Eb4:2', 'D4:1 D4:1 D4:1.5 D4:.5', 'D4:1 F4:1 F4:1 F4:1', 'F4:1 F4:1 D4:1 F4:1', 'E4:2 E4:2'],
      tenor: ['C4:2 C4:.5 C4:.5 C4:1', 'C4:2 C4:.5 C4:.5 C4:1', 'C4:1 C4:1 A3:1.5 Bb3:.5', 'A3:2 C4:2', 'Bb3:2 Bb3:.5 Bb3:.5 Bb3:1', 'A3:2 C4:.5 C4:.5 C4:1', 'B3:2 B3:1 B3:1', 'C4:2 Bb3:2'],
      bass: ['F3:2 C3:2', 'F3:2 C3:2', 'F3:2 C3:2', 'F3:2 F3:2', 'Bb2:2 D3:2', 'F3:2 C3:2', 'D3:2 G3:2', 'C3:2 E3:2'],
    },
    {
      vel: 80,
      soprano: ['A4:1 A4:1 A4:2', 'A4:1 A4:1 A4:2', 'A4:1 C5:1 F4:1.5 G4:.5', 'A4:4', 'Bb4:1 Bb4:1 Bb4:1.5 Bb4:.5', 'Bb4:1 A4:1 A4:1 A4:.5 A4:.5', 'C5:1 C5:1 Bb4:1 G4:1', 'F4:4'],
      alto: ['C4:1 C4:1 C4:2', 'C4:1 C4:1 C4:2', 'C4:1 E4:1 A3:1.5 C4:.5', 'C4:2 Eb4:2', 'D4:1 D4:1 F4:1.5 F4:.5', 'F4:1 F4:1 F4:1 F4:1', 'F4:1 F4:1 E4:1 E4:1', 'C4:4'],
      tenor: ['A3:2 A3:.5 A3:.5 A3:1', 'A3:2 A3:.5 A3:.5 A3:1', 'A3:1 A3:1 A3:1.5 Bb3:.5', 'A3:2 C4:2', 'Bb3:2 Bb3:.5 Bb3:.5 Bb3:1', 'C4:2 A3:.5 A3:.5 A3:1', 'A3:1 A3:1 Bb3:1 Bb3:1', 'A3:4'],
      bass: ['F3:2 C3:2', 'F3:2 C3:2', 'F3:2 C3:2', 'F3:2 F3:2', 'Bb2:2 D3:2', 'F3:2 C3:2', 'C3:2 C3:2', 'F3:4'],
    },
  ],
};

// Deck the Halls (Welsh traditional, "Nos Galan"). D major, 4/4. The solo sings the first line; the
// choir answers with the whole verse: the line in thirds, again over a walking bass, the bridge
// climbing in tenths over a rising bass, the last line.
const DECK_LINE = ['A4:1.5 G4:.5 F#4:1 E4:1', 'D4:1 E4:1 F#4:1 D4:1', 'E4:.5 F#4:.5 G4:.5 E4:.5 F#4:1.5 E4:.5', 'D4:1 C#4:1 D4:2'];
const DECK_FA_LA = {
  alto: ['C#4:.5 D4:.5 E4:.5 C#4:.5 D4:1.5 C#4:.5', 'A3:1 A3:1 A3:2'],
  tenor: ['G3:1 G3:1 A3:1 G3:1', 'F#3:1 E3:1 F#3:2'],
  bass: ['E3:1 A2:1 D3:1.5 A2:.5', 'D3:1 A2:1 D3:2'],
};
const DECK_WALK = {
  alto: ['F#4:1 D4:1 D4:1 A3:1', 'A3:1 C#4:1 D4:1 D4:1'],
  tenor: ['A3:1 G3:1 A3:1 G3:1', 'F#3:1 A3:1 F#3:1 F#3:1'],
  bass: ['D3:1 B2:1 D3:1 C#3:1', 'D3:1 C#3:1 B2:1 A2:1'],
};
const DECK = {
  title: 'Deck the Halls',
  file: 'choir-deck-the-halls.mid',
  bpm: 132,
  beatsPerBar: 4,
  sections: [
    { vel: 72, soprano: DECK_LINE },
    {
      vel: 64,
      soprano: DECK_LINE,
      alto: ['F#4:1.5 E4:.5 D4:1 C#4:1', 'A3:1 C#4:1 D4:1 B3:1', ...DECK_FA_LA.alto],
      tenor: ['A3:2 A3:1 G3:1', 'F#3:1 A3:1 A3:1 G3:1', ...DECK_FA_LA.tenor],
      bass: ['D3:2 F#3:1 A2:1', 'D3:1 A2:1 D3:1 G3:1', ...DECK_FA_LA.bass],
    },
    {
      vel: 70,
      soprano: DECK_LINE,
      alto: [...DECK_WALK.alto, ...DECK_FA_LA.alto],
      tenor: [...DECK_WALK.tenor, ...DECK_FA_LA.tenor],
      bass: [...DECK_WALK.bass, ...DECK_FA_LA.bass],
    },
    // Don we now our gay apparel: to the dominant and back
    {
      vel: 78,
      soprano: ['E4:1.5 F#4:.5 G4:1 E4:1', 'F#4:1.5 G4:.5 A4:1 E4:1', 'F#4:.5 G#4:.5 A4:1 B4:.5 C#5:.5 D5:1', 'C#5:1 B4:1 A4:2'],
      alto: ['C#4:2 C#4:1 C#4:1', 'D4:2 C#4:1 C#4:1', 'D4:.5 E4:.5 C#4:1 E4:1 F#4:1', 'E4:1 E4:1 C#4:2'],
      tenor: ['A3:1.5 A3:.5 A3:1 G3:1', 'F#3:1 A3:3', 'G#3:1 C#4:1 G#3:1 F#3:1', 'A3:1 G#3:1 A3:2'],
      bass: ['A2:1 C#3:1 E3:1 A2:1', 'D3:2 A2:1 C#3:1', 'E3:1 F#3:1 E3:1 D3:1', 'A2:1 E3:1 A2:2'],
    },
    {
      vel: 84,
      soprano: ['A4:1.5 G4:.5 F#4:1 E4:1', 'D4:1 E4:1 F#4:1 D4:1', 'B4:.5 B4:.5 B4:.5 B4:.5 A4:1.5 G4:.5', 'F#4:1 E4:1 D4:4'],
      alto: [...DECK_WALK.alto, 'D4:1 D4:1 F#4:1.5 E4:.5', 'D4:1 C#4:1 A3:4'],
      tenor: [...DECK_WALK.tenor, 'B3:1 G3:1 A3:1 A3:1', 'A3:1 G3:1 F#3:4'],
      bass: [...DECK_WALK.bass, 'G3:1 E3:1 F#3:1 A2:1', 'D3:1 A2:1 D3:4'],
    },
  ],
};

// O Tannenbaum (German traditional, words Ernst Anschütz 1824). Written in F major, 3/4, sung a
// semitone up (F sharp) to sit in the ducks' ranges. The solo sings the first line; the choir
// answers with the whole song: the first line, "Du grünst nicht nur", the first line again.
const TANNEN_LINE = ['F4:.75 F4:.25 F4:1.5 G4:.5', 'A4:.75 A4:.25 A4:1.5 A4:.5', 'G4:.5 A4:.5 Bb4:1 E4:1'];
const TANNEN_UNDER = {
  alto: ['Bb3:.5', 'A3:.75 A3:.25 A3:1 C4:.5 Bb3:.5', 'C4:.75 C4:.25 D4:1.5 F4:.5', 'E4:.5 F4:.5 D4:1 Bb3:1'],
  tenor: ['G3:.5', 'F3:1 F3:1 G3:.5 E3:.5', 'A3:1 F3:1 A3:1', 'C4:.5 C4:.5 Bb3:1 G3:1'],
  bass: ['E3:.5', 'F3:2 C3:1', 'F3:1 D3:1.5 C3:.5', 'Bb2:1 D3:1 C3:1'],
};
const TANNEN = {
  title: 'O Tannenbaum',
  file: 'choir-o-tannenbaum.mid',
  bpm: 84,
  beatsPerBar: 3,
  transpose: 1,
  sections: [
    { vel: 70, soprano: ['C4:.5', ...TANNEN_LINE, 'G4:1 F4:1.5'] },
    {
      vel: 62,
      soprano: ['C4:.5', ...TANNEN_LINE, 'G4:1 F4:1.5 C5:.5'],
      alto: [...TANNEN_UNDER.alto, 'Bb3:1 A3:1.5 F4:.5'],
      tenor: [...TANNEN_UNDER.tenor, 'E3:1 F3:1.5 A3:.5'],
      bass: [...TANNEN_UNDER.bass, 'C3:1 F3:1.5 F3:.5'],
    },
    // Du grünst nicht nur zur Sommerzeit: the alto under the tune, the bass moving on every beat
    {
      vel: 74,
      soprano: ['C5:.5 A4:.5 D5:1.5 C5:.5', 'C5:.75 Bb4:.25 Bb4:1.5 Bb4:.5', 'Bb4:.5 G4:.5 C5:1.5 Bb4:.5', 'Bb4:.75 A4:.25 A4:1.5 C4:.5'],
      alto: ['F4:1 F4:1.5 F4:.5', 'E4:1 D4:1.5 E4:.5', 'E4:1 F4:1 E4:1', 'F4:.75 F4:.25 F4:1.5 Bb3:.5'],
      tenor: ['A3:1 Bb3:1.5 A3:.5', 'G3:1 Bb3:1.5 G3:.5', 'C4:1 C4:1 Bb3:1', 'C4:1 A3:1.5 G3:.5'],
      bass: ['F3:1 Bb2:1 D3:.5 F3:.5', 'C3:1 G3:1.5 E3:.5', 'C3:1 A2:1 C3:1', 'F3:2.5 E3:.5'],
    },
    {
      vel: 80,
      soprano: [...TANNEN_LINE, 'G4:1 F4:3'],
      alto: [...TANNEN_UNDER.alto.slice(1), 'E4:1 C4:3'],
      tenor: [...TANNEN_UNDER.tenor.slice(1), 'Bb3:1 A3:3'],
      bass: [...TANNEN_UNDER.bass.slice(1), 'C3:1 F3:3'],
    },
  ],
};

// Up on the Housetop (Benjamin Hanby, 1864, public domain). E flat major, 4/4. The solo sings the
// first two lines; the choir answers with the verse and the chorus, its "ho, ho, ho" and "click,
// click, click" echoed by the tenor.
const HOUSETOP_UP = ['Bb4:1 Bb4:.5 C5:.5 Bb4:1 G4:.5 F4:.5', 'Eb4:1 G4:1 Bb4:2', 'C5:1 C5:1 Bb4:1 G4:1', 'F4:1 Bb4:1 Bb4:2'];
const HOUSETOP_UP_UNDER = {
  alto: ['G4:1 G4:.5 Ab4:.5 G4:1 Eb4:.5 D4:.5', 'Bb3:1 Eb4:1 G4:1 F4:1'],
  tenor: ['Eb4:1 Eb4:1 Bb3:1 Bb3:1', 'G3:1 Bb3:1 Eb4:1 D4:1'],
  bass: ['Eb3:1 G3:1 Eb3:1 Bb2:1', 'Eb3:2 Eb3:1 Bb2:1'],
};
const HOUSETOP = {
  title: 'Up on the Housetop',
  file: 'choir-up-on-the-housetop.mid',
  bpm: 132,
  beatsPerBar: 4,
  sections: [
    { vel: 74, soprano: HOUSETOP_UP },
    {
      vel: 66,
      soprano: [...HOUSETOP_UP, 'Bb4:1 Bb4:.5 C5:.5 Bb4:1 G4:.5 F4:.5', 'Eb4:1 G4:1 Bb4:2', 'C5:1 C5:.5 C5:.5 Bb4:.5 Bb4:.5 G4:.5 G4:.5', 'F4:1 Bb4:1 Eb4:2'],
      alto: [...HOUSETOP_UP_UNDER.alto, 'Ab4:1 Ab4:1 G4:1 Eb4:1', 'D4:1 F4:1 F4:1 Ab4:1', ...HOUSETOP_UP_UNDER.alto, 'Ab4:1 Ab4:1 G4:1 Eb4:1', 'D4:1 D4:1 Bb3:2'],
      tenor: [...HOUSETOP_UP_UNDER.tenor, 'C4:1 Eb4:1 Eb4:1 Bb3:1', 'Bb3:1 D4:1 D4:2', ...HOUSETOP_UP_UNDER.tenor, 'C4:1 Eb4:1 Eb4:1 Bb3:1', 'Bb3:1 Ab3:1 G3:2'],
      bass: [...HOUSETOP_UP_UNDER.bass, 'Ab3:1 F3:1 G3:1 Bb2:1', 'Bb2:1 F3:1 Bb2:2', ...HOUSETOP_UP_UNDER.bass, 'Ab3:1 F3:1 G3:1 C3:1', 'F3:2 Eb3:2'],
    },
    // Ho, ho, ho! Who wouldn't go!
    {
      vel: 80,
      soprano: ['Ab4:1 Ab4:1 C5:2', 'Bb4:1 Bb4:.5 Bb4:.5 G4:2', 'F4:1 Ab4:1 Ab4:2', 'G4:1 Bb4:.5 Bb4:.5 Eb4:2', 'Bb4:1 Bb4:.5 C5:.5 Bb4:1 G4:1', 'Ab4:1 Bb4:1 C5:2', 'Bb4:1 Bb4:.5 C5:.5 Bb4:1 G4:.5 G4:.5', 'F4:1 Bb4:1 Eb4:4'],
      alto: ['C4:1 Eb4:1 Eb4:2', 'G4:1 G4:.5 G4:.5 Eb4:1 Bb3:1', 'D4:1 F4:1 F4:2', 'Eb4:1 D4:1 Bb3:2', 'G4:1 G4:.5 Ab4:.5 G4:1 Eb4:1', 'C4:1 Eb4:1 Eb4:2', 'Eb4:1 Eb4:1 Eb4:1 Eb4:1', 'D4:1 D4:1 Bb3:4'],
      tenor: ['Ab3:2 Ab3:.5 Ab3:.5 Ab3:1', 'Eb4:1 Eb4:.5 Eb4:.5 Bb3:1 G3:1', 'Bb3:1 D4:1 D4:2', 'Bb3:1 Ab3:1 G3:2', 'Eb4:1 Eb4:1 Bb3:1 Bb3:1', 'Ab3:1 G3:1 Ab3:.5 Ab3:.5 Ab3:1', 'Eb4:1 C4:1 Eb4:1 Bb3:1', 'Bb3:1 Ab3:1 G3:4'],
      bass: ['C3:2 Eb3:2', 'Eb3:2 G3:1 Eb3:1', 'Bb2:2 D3:.5 D3:.5 Bb2:1', 'Eb3:1 F3:1 Eb3:2', 'Eb3:1 G3:1 Eb3:1 Eb3:1', 'F3:1 Eb3:1 C3:2', 'G3:1 Ab3:1 G3:1 Eb3:1', 'F3:2 Eb3:4'],
    },
  ],
};

// Jolly Old Saint Nicholas (American traditional, 1870s). B flat major, 2/4 written in bars of four
// beats. The solo sings the first half; the choir answers with the whole tune, the tenor moving
// against the tune's climb, the bass walking.
const JOLLY_HALF = ['D5:.5 D5:.5 D5:.5 D5:.5 C5:.5 C5:.5 C5:1', 'Bb4:.5 Bb4:.5 Bb4:.5 Bb4:.5 D5:2', 'G4:.5 G4:.5 G4:.5 G4:.5 F4:.5 F4:.5 Bb4:1', 'A4:.5 Bb4:.5 C5:.5 D5:.5 C5:2'];
const JOLLY_GM = { alto: 'Eb4:1 Eb4:1 D4:1 D4:1', tenor: 'G3:2 Bb3:1 Bb3:1', bass: 'Eb3:1 C3:1 D3:1 G3:1' };
const JOLLY = {
  title: 'Jolly Old Saint Nicholas',
  file: 'choir-jolly-old-saint-nicholas.mid',
  bpm: 96,
  beatsPerBar: 4,
  sections: [
    { vel: 72, soprano: JOLLY_HALF },
    {
      vel: 66,
      soprano: JOLLY_HALF,
      alto: ['F4:1 F4:1 F4:1 Eb4:1', 'D4:1 D4:1 F4:2', JOLLY_GM.alto, 'F4:1 F4:1 F4:1 Eb4:1'],
      tenor: ['D4:1 Bb3:1 C4:1 A3:1', 'Bb3:2 F3:1 G3:1', JOLLY_GM.tenor, 'C4:.5 D4:.5 C4:.5 Bb3:.5 A3:2'],
      bass: ['Bb2:1 Bb2:1 A2:1 F3:1', 'Bb2:1 D3:1 Bb2:2', JOLLY_GM.bass, 'F3:1 F3:1 F3:2'],
    },
    {
      vel: 78,
      soprano: [...JOLLY_HALF.slice(0, 3), 'C5:.5 Bb4:.5 C5:.5 D5:.5 Bb4:4'],
      alto: ['F4:1 F4:1 Eb4:1 Eb4:1', 'D4:1 F4:1 F4:1 G4:1', 'Eb4:1 Eb4:1 Bb3:1 D4:1', 'Eb4:1 Eb4:1 D4:4'],
      tenor: ['Bb3:1 A3:1 A3:2', 'D4:1 Bb3:1 Bb3:1 Bb3:1', 'G3:1 G3:1 Bb3:1 Bb3:1', 'A3:1 C4:1 Bb3:4'],
      bass: ['D3:1 F3:1 F3:1 A2:1', 'Bb2:1 D3:1 Bb2:2', 'C3:1 Eb3:1 D3:1 G3:1', 'F3:1 F3:1 Bb2:4'],
    },
  ],
};

/** The carols, by the name `settings.choirPiece` gives them (web/factory/choir-pieces.js). */
export const CAROLS = {
  we_wish_you: WE_WISH,
  jingle_bells: JINGLE,
  deck_the_halls: DECK,
  o_tannenbaum: TANNEN,
  up_on_the_housetop: HOUSETOP,
  jolly_old_saint_nicholas: JOLLY,
};

const beatsOf = (bars) => bars.join(' ').split(/\s+/).reduce((sum, tok) => sum + Number(tok.split(':')[1]), 0);
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const shift = (bar, by) =>
  by
    ? bar.replace(/\b([A-G])(b|#)?(\d)(?=:)/g, (_, l, acc, oct) => {
        const m = 12 * (Number(oct) + 1) + STEP[l] + (acc === 'b' ? -1 : acc === '#' ? 1 : 0) + by;
        return NAMES[m % 12] + (Math.floor(m / 12) - 1);
      })
    : bar;

/** A carol's parts as `smf` takes them, the solo's silent parts filled with rests. */
export function partsOf(piece) {
  const parts = Object.fromEntries(PARTS.map((p) => [p, []]));
  for (const [i, section] of piece.sections.entries()) {
    const length = beatsOf(section.soprano);
    for (const part of PARTS) {
      const bars = section[part] ?? [`r:${length}`];
      if (Math.abs(beatsOf(bars) - length) > 1e-9) throw new Error(`${piece.title}, section ${i + 1}: the ${part} sings ${beatsOf(bars)} beats, the soprano ${length}`);
      parts[part].push(...bars.map((b) => [shift(b, piece.transpose ?? 0), section.vel]));
    }
  }
  return parts;
}

export const buildCarol = (piece) => smf({ title: piece.title, bpm: piece.bpm, beatsPerBar: piece.beatsPerBar, parts: partsOf(piece) });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const piece of Object.values(CAROLS)) {
    const bytes = buildCarol(piece);
    writeFileSync(join(ASSETS, piece.file), bytes);
    console.log(`wrote web/assets/${piece.file} (${bytes.length} bytes)`);
  }
}
