// Writes the duck choir's secular carols to web/assets/choir-<name>.mid (#143): traditional tunes
// in the public domain, in four-part arrangements of our own for this game. Each piece opens with a
// solo (the soprano's first phrase, the other parts resting: choir.js `soloOf`), then the whole choir
// answers from the start of the tune. The ranges are those the ducks sing well (bass A2–A3, tenor
// E3–E4, alto A3–A4, soprano D4–D5); where a tune needs it, the soprano goes a semitone past them.
// The harmony is more than the obvious chords: inversions, secondary dominants, passing and
// suspended chords, a few sevenths, the voices moving by step. The inner voices answer the tune:
// a countermelody while it holds a note, a figure of the solo taken up by another voice, a walking
// bass in places.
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
// the first verse. The choir answers with it round the circle of fifths, the bass walking by step
// (G/B, C, Dsus4-D, Em, Em7/D, A7/C#, D, A7/E, A7/C#, D, D7/C, B7, B7/D#, Em, Am, D7/A, C, D7).
// Then "Good tidings": the tenor sings the head of the tune under the soprano's repeated G, a
// secondary dominant (B7/D#) leads to E minor, E7 leads to the cadence, and the inner voices move
// to an amen under the last held G.
const WE_WISH_VERSE = ['D4:1', 'G4:1 G4:.5 A4:.5 G4:.5 F#4:.5', 'E4:1 E4:1 E4:1', 'A4:1 A4:.5 B4:.5 A4:.5 G4:.5', 'F#4:1 D4:1 D4:1', 'B4:1 B4:.5 C5:.5 B4:.5 A4:.5', 'G4:1 E4:1 D4:.5 D4:.5', 'E4:1 A4:1 F#4:1', 'G4:2'];
const WE_WISH = {
  title: 'We Wish You a Merry Christmas',
  file: 'choir-we-wish-you.mid',
  bpm: 132,
  beatsPerBar: 3,
  sections: [
    { vel: 72, soprano: WE_WISH_VERSE },
    {
      vel: 66,
      soprano: WE_WISH_VERSE,
      alto: ['A3:1', 'D4:1 E4:1 D4:1', 'B3:1 B3:1 A3:1', 'A3:1 C#4:1 E4:1', 'D4:1 A3:1 A3:1', 'A3:1 B3:1 D#4:1', 'E4:1 C4:1 C4:1', 'C4:1 D4:1 C4:1', 'B3:2'],
      tenor: ['F#3:1', 'G3:1 E3:1 A3:1', 'G3:.5 F#3:.5 G3:.5 A3:.5 G3:1', 'F#3:1 G3:1 G3:1', 'A3:1 F#3:1 F#3:1', 'F#3:1 F#3:1 F#3:1', 'G3:1 A3:1 F#3:1', 'G3:1 F#3:1 A3:1', 'G3:2'],
      bass: ['D3:1', 'B2:1 C3:1 D3:1', 'E3:1 D3:1 C#3:1', 'D3:1 E3:1 C#3:1', 'D3:2 C3:1', 'B2:1 D#3:1 B2:1', 'E3:1 A2:2', 'C3:2 D3:1', 'B2:1 A2:1'],
    },
    {
      vel: 78,
      soprano: ['D4:1', 'G4:1 G4:1 G4:1', 'F#4:2 F#4:1', 'G4:1 F#4:1 E4:1', 'D4:2 A4:1', 'B4:1 A4:1 G4:1', 'D5:1 D4:1 D4:.5 D4:.5', 'E4:1 A4:1 F#4:1', 'G4:6'],
      alto: ['C4:1', 'D4:1 E4:1 D4:1', 'D4:1 C4:1 B3:1', 'B3:1 D4:1 C4:1', 'C4:1 B3:1 C4:1', 'D4:1 D4:1 D4:1', 'G4:1 B3:1 B3:1', 'C4:1 A3:1 C4:1', 'D4:2 E4:1 D4:3'],
      tenor: ['A3:1', 'G3:1 G3:.5 A3:.5 B3:.5 A3:.5', 'A3:2 A3:1', 'G3:1 A3:1 A3:1', 'F#3:2 A3:1', 'G3:1 A3:1 B3:1', 'D4:1 G3:1 G#3:1', 'A3:1 F#3:1 A3:1', 'B3:2 C4:1 B3:3'],
      bass: ['C3:1', 'B2:1 C3:1 D3:1', 'D3:1 F#3:1 D#3:1', 'E3:1 D3:1 A2:1', 'D3:2 F#3:1', 'E3:1 F#3:1 E3:1', 'B2:1 D3:1 E3:1', 'A2:1 C3:1 D3:1', 'G3:6'],
    },
  ],
};

// Jingle Bells, the chorus (James Lord Pierpont, 1857, public domain). F major, 4/4. The solo sings
// the first half. The choir answers over a walking bass: F, Am/C, Dm, Dm7/C in the first bar, a
// chromatic rise D-Eb-E-F (Bb/D, Eb, C7/E) under "oh what fun", the secondary dominants D7/F# and
// G7 before C7, and the second time A7/E, a half-diminished B and a ii-V-I (Dm7, Gm7, C7). The
// tenor answers "jingle bells" and runs in quavers while the tune holds its long notes.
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
      alto: ['F4:1 E4:1 F4:1 F4:1', 'F4:1 F4:1 F4:2', 'F4:1 F4:1 D4:1.5 E4:.5', 'F4:2 F4:2', 'F4:1 G4:1 G4:2', 'F4:2 D4:1 C4:1', 'D4:1 D4:1 F4:1 F4:1', 'E4:2 E4:2'],
      tenor: ['C4:1 C4:1 A3:1 D4:1', 'C4:1 C4:1 D4:.5 C4:.5 A3:1', 'A3:1 A3:1 Bb3:1.5 Bb3:.5', 'A3:1 Bb3:1 C4:2', 'Bb3:1 Bb3:1 C4:1 Bb3:1', 'C4:2 A3:.5 A3:.5 A3:1', 'B3:1 B3:1 D4:1 D4:1', 'G3:1 Bb3:1 C4:1 G3:1'],
      bass: ['F3:1 C3:1 D3:1 C3:1', 'A2:2 D3:2', 'C3:1 A2:1 D3:1.5 C3:.5', 'F3:2 Eb3:2', 'D3:1 Eb3:1 E3:2', 'F3:2 F#3:2', 'G3:2 B2:2', 'C3:2 Bb2:2'],
    },
    {
      vel: 80,
      soprano: ['A4:1 A4:1 A4:2', 'A4:1 A4:1 A4:2', 'A4:1 C5:1 F4:1.5 G4:.5', 'A4:4', 'Bb4:1 Bb4:1 Bb4:1.5 Bb4:.5', 'Bb4:1 A4:1 A4:1 A4:.5 A4:.5', 'C5:1 C5:1 Bb4:1 G4:1', 'F4:4'],
      alto: ['C4:2 C4:1 C#4:1', 'D4:1 F4:1 F4:2', 'F4:1 F4:1 D4:1.5 E4:.5', 'F4:2 F4:2', 'F4:1 G4:1 G4:2', 'F4:2 E4:1 E4:1', 'F4:2 F4:1 E4:1', 'C4:4'],
      tenor: ['F3:2 A3:.5 A3:.5 G3:1', 'A3:1 A3:1 D4:.5 D4:.5 D4:1', 'A3:1 A3:1 Bb3:1.5 Bb3:.5', 'C4:.5 Bb3:.5 A3:.5 Bb3:.5 C4:1 A3:1', 'D4:1 Bb3:1 C4:1 Bb3:1', 'C4:2 C#4:1 C#4:1', 'D4:1 C4:1 D4:1 Bb3:1', 'A3:1 Bb3:.5 G3:.5 A3:2'],
      bass: ['A2:2 F3:1 E3:1', 'D3:2 B2:2', 'C3:1 A2:1 D3:1.5 C3:.5', 'F3:2 Eb3:2', 'D3:1 Eb3:1 E3:2', 'F3:2 A2:2', 'D3:2 G3:1 C3:1', 'F3:4'],
    },
  ],
};

// Deck the Halls (Welsh traditional, "Nos Galan"). D major, 4/4. The solo sings the first line.
// The choir answers with the whole verse: the first line over a bass moving by step (D, A/C#, Bm,
// A7/C#, Bm7, A7/C#, D, G/B) and an Em-A7 "fa la la"; the line again over another bass (D, D/F#,
// Bm, Em), the tenor running in quavers; the bridge, its first figure taken up by the alto,
// through Bm and E7 to a cadential A/E; the last line over G, E7/G#, D/A, ending on an amen.
const DECK_LINE = ['A4:1.5 G4:.5 F#4:1 E4:1', 'D4:1 E4:1 F#4:1 D4:1', 'E4:.5 F#4:.5 G4:.5 E4:.5 F#4:1.5 E4:.5', 'D4:1 C#4:1 D4:2'];
const DECK_FALL = {
  alto: ['F#4:1 E4:1 D4:1 A3:1', 'A3:1 A3:1 A3:1 B3:1'],
  tenor: ['A3:1 A3:1 B3:1 G3:1', 'F#3:1 G3:1 F#3:1 G3:1'],
  bass: ['D3:1 C#3:1 B2:1 C#3:1', 'B2:1 C#3:1 D3:1 B2:1'],
};
const DECK_FA_LA = {
  alto: ['B3:1 C#4:1 D4:1.5 C#4:.5', 'B3:1 A3:1 A3:2'],
  tenor: ['G3:1 A3:.5 B3:.5 A3:1 F#3:.5 G3:.5', 'G3:1 G3:1 F#3:2'],
  bass: ['E3:1 A2:1 D3:1.5 A2:.5', 'E3:1 A2:1 D3:2'],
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
      alto: [...DECK_FALL.alto, ...DECK_FA_LA.alto],
      tenor: [...DECK_FALL.tenor, ...DECK_FA_LA.tenor],
      bass: [...DECK_FALL.bass, ...DECK_FA_LA.bass],
    },
    {
      vel: 70,
      soprano: DECK_LINE,
      alto: ['D4:1 D4:1 D4:1 B3:1', DECK_FALL.alto[1], ...DECK_FA_LA.alto],
      tenor: ['A3:.5 B3:.5 A3:.5 B3:.5 F#3:1 G3:1', DECK_FALL.tenor[1], ...DECK_FA_LA.tenor],
      bass: ['D3:1 F#3:1 B2:1 E3:1', DECK_FALL.bass[1], ...DECK_FA_LA.bass],
    },
    // Don we now our gay apparel: to the dominant and back
    {
      vel: 78,
      soprano: ['E4:1.5 F#4:.5 G4:1 E4:1', 'F#4:1.5 G4:.5 A4:1 E4:1', 'F#4:.5 G#4:.5 A4:1 B4:.5 C#5:.5 D5:1', 'C#5:1 B4:1 A4:2'],
      alto: ['C#4:1 A3:1 C#4:1 C#4:1', 'B3:1.5 C#4:.5 D4:1 B3:1', 'D4:.5 E4:.5 C#4:1 E4:1 F#4:1', 'E4:1 D4:1 C#4:2'],
      tenor: ['A3:1 E3:1 G3:1 A3:1', 'A3:1 F#3:1 F#3:1 G#3:1', 'B3:1 A3:1 D4:1 D4:1', 'A3:1 G#3:1 A3:2'],
      bass: ['A2:1 C#3:1 E3:1 G3:1', 'F#3:1 B2:1 D3:1 E3:1', 'E3:1 F#3:1 G#3:1 A3:1', 'E3:1 E3:1 A2:2'],
    },
    {
      vel: 84,
      soprano: ['A4:1.5 G4:.5 F#4:1 E4:1', 'D4:1 E4:1 F#4:1 D4:1', 'B4:.5 B4:.5 B4:.5 B4:.5 A4:1.5 G4:.5', 'F#4:1 E4:1 D4:4'],
      alto: [...DECK_FALL.alto, 'D4:1 D4:1 D4:1.5 C#4:.5', 'D4:1 C#4:1 A3:1 B3:1 A3:2'],
      tenor: [...DECK_FALL.tenor, 'B3:1 B3:1 F#3:1.5 G3:.5', 'A3:1 G3:1 F#3:1 G3:1 F#3:2'],
      bass: [...DECK_FALL.bass, 'G3:1 G#3:1 A2:2', 'D3:1 A2:1 D3:4'],
    },
  ],
};

// O Tannenbaum (German traditional, words Ernst Anschütz 1824). Written in F major, 3/4, sung a
// semitone up (F sharp) to sit in the ducks' ranges. The solo sings the first line; the choir
// answers with the whole song. While the tune holds its long notes, the inner voices and the bass
// move: Dm under the first held F, a chromatic F-Eb-D (F, F7/Eb, D7) leading to G minor, Bb-B-C
// (Bb, G7/B, C) under "Du grünst", Am, Gm and Dm on the way back, a 4-3 suspension in the tenor
// and a plagal amen in the alto on the last chord.
const TANNEN_LINE = ['F4:.75 F4:.25 F4:1.5 G4:.5', 'A4:.75 A4:.25 A4:1.5 A4:.5', 'G4:.5 A4:.5 Bb4:1 E4:1'];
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
      alto: ['Bb3:.5', 'C4:1 D4:1.5 C4:.5', 'C4:1 C4:1 C4:1', 'D4:1 D4:1 Bb3:1', 'C4:1 C4:1 D4:.5 C4:.5'],
      tenor: ['G3:.5', 'A3:1 A3:.5 G3:.5 Bb3:1', 'A3:1 F3:.5 A3:.5 F#3:1', 'G3:1 G3:.5 F3:.5 G3:1', 'E3:1 A3:1 Bb3:.5 A3:.5'],
      bass: ['E3:.5', 'F3:1 D3:1.5 E3:.5', 'F3:1 Eb3:1 D3:1', 'Bb2:1 D3:1 C3:1', 'C3:1 F3:2'],
    },
    // Du grünst nicht nur zur Sommerzeit
    {
      vel: 74,
      soprano: ['C5:.5 A4:.5 D5:1.5 C5:.5', 'C5:.75 Bb4:.25 Bb4:1.5 Bb4:.5', 'Bb4:.5 G4:.5 C5:1.5 Bb4:.5', 'Bb4:.75 A4:.25 A4:1.5 C4:.5'],
      alto: ['F4:1 F4:1 F4:.5 E4:.5', 'E4:1 D4:.5 C4:.5 D4:1', 'E4:1 F4:1 F4:.5 E4:.5', 'F4:1 F4:.5 E4:.5 C4:.5 Bb3:.5'],
      tenor: ['A3:1 Bb3:1 G3:1', 'A3:1 Bb3:1 Bb3:1', 'G3:1 A3:1 F3:.5 G3:.5', 'A3:1 F3:1 A3:.5 G3:.5'],
      bass: ['F3:1 Bb2:1 B2:.5 C3:.5', 'A2:1 D3:1 G3:1', 'C3:1 A2:1 D3:.5 C3:.5', 'F3:1 D3:1 C3:.5 E3:.5'],
    },
    {
      vel: 80,
      soprano: [...TANNEN_LINE, 'G4:1 F4:3'],
      alto: ['C4:1 D4:1.5 C4:.5', 'C4:1 C4:1 C4:1', 'D4:1 D4:1 Bb3:1', 'C4:1 D4:1 C4:2'],
      tenor: ['A3:1 A3:.5 G3:.5 Bb3:1', 'A3:1 A3:1 A3:.5 F#3:.5', 'G3:1 G3:.5 F3:.5 G3:1', 'G3:1 Bb3:1 A3:2'],
      bass: ['F3:1 D3:1.5 E3:.5', 'F3:1 E3:1 Eb3:.5 D3:.5', 'Bb2:1 D3:1 C3:1', 'C3:1 F3:3'],
    },
  ],
};

/** The carols, by the name `settings.choirPiece` gives them (web/factory/choir-pieces.js). */
export const CAROLS = {
  we_wish_you: WE_WISH,
  jingle_bells: JINGLE,
  deck_the_halls: DECK,
  o_tannenbaum: TANNEN,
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
