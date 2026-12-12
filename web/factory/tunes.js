// Christmas tunes as plain note data. Pure: no AudioContext, importable in Node.
//
// Notation: "Pitch:beats" tokens, bars separated by "|", "R" is a rest. One beat is a quarter note.
// Every melody bar must add up to `beatsPerBar` (test/sound.test.js checks it). Where a tune starts
// with a pick-up, the first bar is a rest plus the pick-up, so the loop stays on the bar grid.
// All tunes are traditional and in the public domain; the voicing below is our own. The religious
// carols (silent_night, good_king, il_est_ne) stay here but no scene plays them (#144).

const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** "C5" -> 72, "F#4" -> 66. */
export function noteToMidi(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`bad note name: ${name}`);
  return 12 * (Number(m[3]) + 1) + SEMI[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
}

/** "E5:1 R:1 | G5:2" -> [[{midi, beats}, ...], ...] (midi is null for a rest). */
export function parseBars(text) {
  return text
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean)
    .map((bar) =>
      bar.split(/\s+/).map((tok) => {
        const [n, d] = tok.split(":");
        return { midi: n === "R" ? null : noteToMidi(n), beats: Number(d) };
      }),
    );
}

/** "G" -> { root: 43, tones: [55, 59, 62] } (bass root around octave 2, triad around octave 3). */
export function chordInfo(name) {
  const m = /^([A-G][#b]?)(m7|m|7)?$/.exec(name);
  if (!m) throw new Error(`bad chord: ${name}`);
  const root = noteToMidi(`${m[1]}2`);
  const minor = m[2] === "m" || m[2] === "m7";
  const tones = [root + 12, root + 12 + (minor ? 3 : 4), root + 12 + 7];
  if (m[2] === "7" || m[2] === "m7") tones.push(root + 12 + 10);
  return { root, tones };
}

const bars = (...parts) => parts.join(" | ");

// ---- Jingle Bells (James Lord Pierpont, 1857) ----
const JB_A = "E5:1 E5:1 E5:2 | E5:1 E5:1 E5:2 | E5:1 G5:1 C5:1.5 D5:.5 | E5:4";
const JB_B = "F5:1 F5:1 F5:1.5 F5:.5 | F5:1 E5:1 E5:1 E5:.5 E5:.5";
const JB_VERSE = bars(
  "G4:.5 E5:.5 D5:.5 C5:.5 G4:1.5 G4:.25 G4:.25",
  "G4:.5 E5:.5 D5:.5 C5:.5 A4:2",
  "A4:.5 F5:.5 E5:.5 D5:.5 B4:2",
  "G5:.5 G5:.5 F5:.5 D5:.5 E5:2",
);

// ---- Deck the Halls (Welsh air, 1794) ----
const DH_A = bars(
  "G5:1.5 F5:.5 E5:1 D5:1",
  "C5:1 D5:1 E5:1 C5:1",
  "D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5",
  "C5:1 B4:1 C5:2",
);
const DH_B = bars(
  "D5:1.5 E5:.5 F5:1 D5:1",
  "E5:1.5 F5:.5 G5:1 D5:1",
  "E5:.5 F#5:.5 G5:1 A5:.5 B5:.5 C6:1",
  "B5:1 A5:1 G5:2",
);
const DH_END = bars(
  "G5:1.5 F5:.5 E5:1 D5:1",
  "C5:1 D5:1 E5:1 C5:1",
  "A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5",
  "E5:1 D5:1 C5:2",
);

// ---- Jolly Old Saint Nicholas (American, 1860s) ----
const JN_A = bars("E4:1 E4:1 E4:1 E4:1", "D4:1 D4:1 D4:2", "C4:1 C4:1 C4:1 C4:1", "E4:4");
const JN_B = bars("A4:1 A4:1 A4:1 A4:1", "G4:1 G4:1 G4:2", "D4:1 D4:1 E4:1 D4:1", "G4:4");
const JN_END = bars("A4:1 A4:1 A4:1 A4:1", "G4:1 G4:1 G4:2", "G4:1 F4:1 E4:1 D4:1", "C4:4");

// ---- Up on the Housetop (Benjamin Hanby, 1864) ----
const UH_A = bars("G4:1 G4:1 A4:1 G4:1", "E4:1 D4:.5 C4:.5 E4:2");

export const TUNES = {
  jolly_old_nick: {
    id: "jolly_old_nick",
    title: "Jolly Old Saint Nicholas",
    tempo: 80,
    timeSig: [4, 4],
    beatsPerBar: 4,
    style: "oompah",
    bells: 0,
    melody: parseBars(bars(JN_A, JN_B, JN_A, JN_END)),
    chords: ["C", "G", "Am", "C", "F", "C", "G", "G", "C", "G", "Am", "C", "F", "C", "G7", "C"],
  },
  up_on_housetop: {
    id: "up_on_housetop",
    title: "Up on the Housetop",
    tempo: 120,
    timeSig: [4, 4],
    beatsPerBar: 4,
    style: "oompah",
    bells: 1,
    melody: parseBars(
      bars(
        UH_A,
        "G4:1 A4:1 A4:1 G4:1",
        "E4:1 D4:1 G4:2",
        UH_A,
        "G4:1 A4:1 A4:1 G4:1",
        "E4:1 D4:1 C4:2",
        "F4:1 F4:1 A4:2",
        "E4:1 E4:.5 E4:.5 G4:2",
        "D4:1 D4:1 F4:2",
        "E4:1 D4:.5 D4:.5 G4:2",
        "G4:1 G4:1 A4:1 G4:1",
        "E4:1 C4:1 C4:1 C4:1",
        "G4:1 A4:1 A4:1 G4:1",
        "E4:.5 E4:.5 D4:.5 D4:.5 C4:2",
      ),
    ),
    chords: ["C", "C", "F", "G", "C", "C", "F", "C", "F", "C", "G7", "C", "C", "C", "F", "C"],
  },
  jingle_bells: {
    id: "jingle_bells",
    title: "Jingle Bells",
    tempo: 132,
    timeSig: [4, 4],
    beatsPerBar: 4,
    style: "oompah",
    bells: 1,
    melody: parseBars(bars(JB_VERSE, JB_A, JB_B, "E5:1 D5:1 D5:1 E5:1 | D5:2 G5:2", JB_A, JB_B, "G5:1 G5:1 F5:1 D5:1 | C5:4")),
    chords: ["C", "C", "G", "C", "C", "C", "C", "C", "F", "F", "C", "G", "C", "C", "C", "C", "F", "F", "G", "C"],
  },
  deck_the_halls: {
    id: "deck_the_halls",
    title: "Deck the Halls",
    tempo: 120,
    timeSig: [4, 4],
    beatsPerBar: 4,
    style: "oompah",
    bells: 1,
    melody: parseBars(bars(DH_A, DH_A, DH_B, DH_END)),
    chords: ["C", "C", "G", "C", "C", "C", "G", "C", "G", "C", "C", "G", "C", "C", "F", "C"],
  },
  we_wish_you: {
    id: "we_wish_you",
    title: "We Wish You a Merry Christmas",
    tempo: 126,
    timeSig: [3, 4],
    beatsPerBar: 3,
    style: "waltz",
    bells: 1,
    melody: parseBars(
      bars(
        "R:2 D4:1",
        "G4:1 G4:.5 A4:.5 G4:.5 F#4:.5",
        "E4:1 E4:1 E4:1",
        "A4:1 A4:.5 B4:.5 A4:.5 G4:.5",
        "F#4:1 D4:1 D4:1",
        "B4:1 B4:.5 C5:.5 B4:.5 A4:.5",
        "G4:1 E4:1 D4:.5 D4:.5",
        "E4:1 A4:1 F#4:1",
        "G4:3",
      ),
    ),
    chords: ["G", "G", "C", "A7", "D", "B7", "Em", "D", "G"],
  },
  o_tannenbaum: {
    id: "o_tannenbaum",
    title: "O Tannenbaum",
    tempo: 104,
    timeSig: [3, 4],
    beatsPerBar: 3,
    style: "waltz",
    bells: 0,
    melody: parseBars(
      bars(
        "R:2.5 G4:.5",
        "C5:.75 C5:.25 C5:1.5 D5:.5",
        "E5:.75 E5:.25 E5:1.5 E5:.5",
        "D5:.5 E5:.5 F5:1.5 B4:.5",
        "D5:1 C5:1 R:.5 G4:.5",
        "C5:.75 C5:.25 C5:1.5 D5:.5",
        "E5:.75 E5:.25 E5:1.5 E5:.5",
        "D5:.5 E5:.5 F5:1.5 B4:.5",
        "D5:1 C5:1 R:.5 G5:.5",
        "G5:.5 E5:.5 A5:1.5 G5:.5",
        "G5:.5 F5:.5 F5:1.5 F5:.5",
        "F5:.5 D5:.5 G5:1.5 F5:.5",
        "F5:.5 E5:.5 E5:1.5 G4:.5",
        "C5:.75 C5:.25 C5:1.5 D5:.5",
        "E5:.75 E5:.25 E5:1.5 E5:.5",
        "D5:.5 E5:.5 F5:1.5 B4:.5",
        "D5:1 C5:2",
      ),
    ),
    chords: ["C", "C", "C", "G7", "C", "C", "C", "G7", "C", "F", "G7", "G7", "C", "C", "C", "G7", "C"],
  },
  silent_night: {
    id: "silent_night",
    title: "Silent Night",
    tempo: 66,
    timeSig: [6, 8],
    beatsPerBar: 3,
    style: "arp",
    bells: 0,
    pad: true,
    melody: parseBars(
      bars(
        "G4:1.5 A4:.5 G4:1",
        "E4:3",
        "G4:1.5 A4:.5 G4:1",
        "E4:3",
        "D5:2 D5:1",
        "B4:3",
        "C5:2 C5:1",
        "G4:3",
        "A4:2 A4:1",
        "C5:1.5 B4:.5 A4:1",
        "G4:1.5 A4:.5 G4:1",
        "E4:3",
        "A4:2 A4:1",
        "C5:1.5 B4:.5 A4:1",
        "G4:1.5 A4:.5 G4:1",
        "E4:3",
        "D5:2 D5:1",
        "F5:1.5 D5:.5 B4:1",
        "C5:3",
        "E5:3",
        "C5:1 G4:1 E4:1",
        "G4:1.5 F4:.5 D4:1",
        "C4:3",
        "R:3",
      ),
    ),
    chords: ["C", "C", "C", "C", "G", "G", "C", "C", "F", "F", "C", "C", "F", "F", "C", "C", "G", "G", "C", "C", "C", "G", "C", "C"],
  },
  good_king: {
    id: "good_king",
    title: "Good King Wenceslas",
    tempo: 116,
    timeSig: [4, 4],
    beatsPerBar: 4,
    style: "oompah",
    bells: 1,
    melody: parseBars(
      bars(
        "G4:1 G4:1 G4:1 A4:1",
        "G4:1 G4:1 D4:2",
        "E4:1 D4:1 E4:1 F#4:1",
        "G4:2 G4:2",
        "G4:1 G4:1 G4:1 A4:1",
        "G4:1 G4:1 D4:2",
        "E4:1 D4:1 E4:1 F#4:1",
        "G4:2 G4:2",
        "D5:1 C5:1 B4:1 A4:1",
        "B4:1 A4:1 G4:2",
        "E4:1 D4:1 E4:1 F#4:1",
        "G4:2 G4:2",
        "D4:1 D4:1 E4:1 F#4:1",
        "G4:1 G4:1 A4:2",
        "D5:1 C5:1 B4:1 A4:1",
        "G4:2 C5:2",
        "G4:4",
      ),
    ),
    chords: ["G", "G", "C", "G", "G", "G", "C", "G", "G", "Em", "C", "G", "D", "G", "G", "C", "G"],
  },
  il_est_ne: {
    id: "il_est_ne",
    title: "Il est né le divin Enfant",
    tempo: 112,
    timeSig: [4, 4],
    beatsPerBar: 4,
    style: "oompah",
    bells: 1,
    melody: parseBars(
      bars(
        "G4:1 C5:1 C5:1 C5:1",
        "D5:1 E5:1 D5:1 C5:1",
        "D5:1 E5:1 F5:1 E5:1",
        "D5:2 G4:2",
        "G4:1 C5:1 C5:1 C5:1",
        "D5:1 E5:1 D5:1 C5:1",
        "D5:1 E5:1 D5:1 B4:1",
        "C5:4",
        "E5:1 E5:1 D5:1 E5:1",
        "F5:1 E5:1 D5:2",
        "E5:1 E5:1 D5:1 E5:1",
        "F5:1 E5:1 D5:2",
        "G5:1 G5:1 E5:1 C5:1",
        "D5:1 E5:1 D5:1 B4:1",
        "G4:1 C5:1 D5:1 B4:1",
        "C5:4",
      ),
    ),
    chords: ["C", "C", "G", "G", "C", "C", "G", "C", "C", "C", "C", "C", "C", "G", "G", "C"],
  },
};

export const TUNE_IDS = Object.keys(TUNES);

export function barsOf(tune) {
  return tune.melody.length;
}

/** Length of one pass of the tune, in beats. */
export function tuneBeats(tune) {
  return tune.melody.length * tune.beatsPerBar;
}

/**
 * Turns a tune into a flat list of events, sorted by time:
 * { t (beats), dur (beats), midi, voice: "lead" | "bass" | "harp" | "pad" | "sleigh", vel (0..1) }.
 */
export function buildEvents(tune) {
  const ev = [];
  const bpb = tune.beatsPerBar;
  tune.melody.forEach((bar, i) => {
    let t = i * bpb;
    for (const n of bar) {
      if (n.midi !== null) ev.push({ t, dur: n.beats, midi: n.midi, voice: "lead", vel: 1 });
      t += n.beats;
    }
    const { root, tones } = chordInfo(tune.chords[i]);
    const at = i * bpb;
    const chord = (b, vel) => tones.slice(0, 3).forEach((m) => ev.push({ t: at + b, dur: 0.9, midi: m, voice: "harp", vel }));
    if (tune.style === "oompah") {
      ev.push({ t: at, dur: 1, midi: root, voice: "bass", vel: 0.9 });
      chord(1, 0.28);
      ev.push({ t: at + 2, dur: 1, midi: root + 7, voice: "bass", vel: 0.7 });
      chord(3, 0.28);
    } else if (tune.style === "waltz") {
      ev.push({ t: at, dur: 1, midi: root, voice: "bass", vel: 0.9 });
      chord(1, 0.28);
      chord(2, 0.22);
    } else if (tune.style === "arp") {
      const [a, b, c] = tones;
      [a, c, b + 12, c, b + 12, c].forEach((m, k) => ev.push({ t: at + k * 0.5, dur: 1, midi: m, voice: "harp", vel: 0.3 }));
      ev.push({ t: at, dur: bpb, midi: root, voice: "bass", vel: 0.6 });
    }
    if (tune.pad) tones.slice(0, 3).forEach((m) => ev.push({ t: at, dur: bpb, midi: m, voice: "pad", vel: 0.5 }));
    if (tune.bells) {
      for (let b = 0; b < bpb; b += tune.bells) ev.push({ t: at + b, dur: 0.2, midi: 0, voice: "sleigh", vel: b === 0 ? 0.8 : 0.5 });
    }
  });
  return ev.sort((x, y) => x.t - y.t);
}

// ---- Phrases that are not scenes' tunes on their own ----
// We Wish You a Merry Christmas, the refrain ("Good tidings we bring..."), same key and voicing.
export const PHRASES = {
  ww_refrain: {
    id: "ww_refrain",
    tempo: 126,
    beatsPerBar: 3,
    style: "waltz",
    melody: parseBars(
      bars(
        "R:2 D4:1",
        "G4:1 G4:1 G4:1",
        "F#4:2 F#4:1",
        "G4:1 F#4:1 E4:1",
        "D4:2 A4:1",
        "B4:1 A4:1 G4:1",
        "D5:1 D4:1 D4:.5 D4:.5",
        "E4:1 A4:1 F#4:1",
        "G4:3",
      ),
    ),
    chords: ["G", "G", "D", "Em", "D", "G", "G", "D", "G"],
  },
};

const pieceOf = (id) => TUNES[id] ?? PHRASES[id];

/*
 * A scene's programme: what its tune id plays, section after section, then again from the top.
 * The music is a bed under Reachy's voice, so a programme breathes (rests with a soft pad or a few
 * high notes), changes colour on each pass and alternates with a second carol where it has one.
 *
 * A part: { tune, from, to (bars), tempo, lead, octave, accomp, pad, counter, bells, vel }
 *   lead:   "box" (music box) | "celesta" | "pipe" (soft sustained) | "none"
 *   accomp: "full" (the tune's own style) | "light" (bass on one, one soft chord) | "harp" (broken
 *           chords, no bass) | "none"
 *   pad: soft sustained chords; counter: a slow counter-melody under the tune;
 *   bells: 0 | "sparse" (one shake every two bars) | "beat" (soft, on the beats).
 * A breath: { rest (bars), chord, beatsPerBar, tempo, texture: "pad" | "shimmer" | "sleigh" | "none" }
 * `calm: true`: a programme with no pulse (the wrap), its variations and its tension keep it so.
 */
export const PROGRAMMES = {
  // outside, the title screen: calm, it can last long; a music box over a soft pad
  jolly_old_nick: {
    gain: 0.9,
    sections: [
      { rest: 1, chord: "C", beatsPerBar: 4, tempo: 76, texture: "pad" },
      { tune: "jolly_old_nick", tempo: 76, lead: "box", octave: 12, accomp: "harp", pad: true },
      { rest: 2, chord: "C", beatsPerBar: 4, tempo: 76, texture: "shimmer" },
      { tune: "jolly_old_nick", tempo: 72, lead: "pipe", accomp: "none", pad: true, counter: true },
      { rest: 3, chord: "C", beatsPerBar: 4, tempo: 76, texture: "pad" },
      { tune: "jolly_old_nick", tempo: 76, lead: "box", octave: 12, accomp: "harp", pad: true, from: 8, vel: 0.8 },
      { rest: 4, chord: "C", beatsPerBar: 4, tempo: 76, texture: "none" },
    ],
  },
  // mail, the shell game: unhurried, light accompaniment, no bass pulse in the second pass
  deck_the_halls: {
    sections: [
      { rest: 1, chord: "C", beatsPerBar: 4, tempo: 108, texture: "pad" },
      { tune: "deck_the_halls", tempo: 108, lead: "box", accomp: "light", bells: "sparse" },
      { rest: 2, chord: "C", beatsPerBar: 4, tempo: 108, texture: "shimmer" },
      { tune: "deck_the_halls", tempo: 100, lead: "pipe", octave: -12, accomp: "none", pad: true, counter: true, vel: 0.9 },
      { rest: 3, chord: "C", beatsPerBar: 4, tempo: 108, texture: "pad" },
      { tune: "deck_the_halls", tempo: 104, lead: "celesta", accomp: "harp", from: 8, vel: 0.85 },
      { rest: 4, chord: "C", beatsPerBar: 4, tempo: 108, texture: "none" },
    ],
  },
  // machine, the busy workshop: bouncy, the bass on the beat and a skip in the chords
  up_on_housetop: {
    sections: [
      { rest: 1, chord: "C", beatsPerBar: 4, tempo: 120, texture: "pad" },
      { tune: "up_on_housetop", tempo: 120, lead: "box", accomp: "full", bells: "sparse" },
      { rest: 2, chord: "C", beatsPerBar: 4, tempo: 120, texture: "shimmer" },
      { tune: "up_on_housetop", tempo: 116, lead: "celesta", octave: 12, accomp: "pluck", counter: true, vel: 0.85 },
      { rest: 2, chord: "C", beatsPerBar: 4, tempo: 120, texture: "pad" },
      { tune: "up_on_housetop", tempo: 120, lead: "pipe", accomp: "light", bells: "sparse", from: 8, vel: 0.9 },
      { rest: 4, chord: "C", beatsPerBar: 4, tempo: 120, texture: "none" },
    ],
  },
  // wrap, the wheel and the search for the odd parcel: light and calm, no pulse (no bass, no
  // bells, no plucked chords), slow and sustained, quieter, with long rests
  o_tannenbaum: {
    gain: 0.85,
    calm: true, // its variations keep the pipe and no pulse; its tension is a pad and a few glints
    sections: [
      { rest: 2, chord: "C", beatsPerBar: 3, tempo: 72, texture: "pad" },
      { tune: "o_tannenbaum", tempo: 72, lead: "pipe", accomp: "none", pad: true },
      { rest: 6, chord: "C", beatsPerBar: 3, tempo: 72, texture: "pad" },
      { tune: "o_tannenbaum", tempo: 72, lead: "pipe", octave: 12, accomp: "none", pad: true, counter: true, from: 0, to: 9, vel: 0.7 },
      { rest: 8, chord: "C", beatsPerBar: 3, tempo: 72, texture: "pad" },
    ],
  },
  // sleigh and finale: the whole carol, verse, refrain, verse, a new colour each time
  we_wish_you: {
    sections: [
      { rest: 1, chord: "G", beatsPerBar: 3, tempo: 120, texture: "pad" },
      { tune: "we_wish_you", tempo: 120, lead: "box", accomp: "full", bells: "sparse" },
      { tune: "ww_refrain", tempo: 120, lead: "celesta", octave: 12, accomp: "harp", vel: 0.8 },
      { tune: "we_wish_you", tempo: 120, lead: "box", accomp: "full", counter: true, bells: "sparse" },
      { rest: 3, chord: "G", beatsPerBar: 3, tempo: 120, texture: "shimmer" },
      { tune: "ww_refrain", tempo: 112, lead: "pipe", accomp: "none", pad: true, vel: 0.9 },
      { tune: "we_wish_you", tempo: 112, lead: "celesta", octave: 12, accomp: "harp", vel: 0.8 },
      { rest: 4, chord: "G", beatsPerBar: 3, tempo: 120, texture: "none" },
    ],
  },
  // flight, the sleigh in the sky: sleigh bells, but softer than before
  jingle_bells: {
    sections: [
      { rest: 1, chord: "C", beatsPerBar: 4, tempo: 126, texture: "sleigh" },
      { tune: "jingle_bells", tempo: 126, lead: "box", accomp: "full", bells: "beat" },
      { rest: 2, chord: "C", beatsPerBar: 4, tempo: 126, texture: "sleigh" },
      { tune: "jingle_bells", tempo: 120, lead: "celesta", octave: 12, accomp: "harp", counter: true, from: 4, vel: 0.75 },
      { rest: 2, chord: "C", beatsPerBar: 4, tempo: 126, texture: "pad" },
      { tune: "jingle_bells", tempo: 120, lead: "pipe", accomp: "light", bells: "sparse", from: 0, to: 12, vel: 0.9 },
      { rest: 4, chord: "C", beatsPerBar: 4, tempo: 126, texture: "none" },
    ],
  },
};

/** The programme of a tune id: its own, or the tune once in full then a rest. */
export function programmeOf(id) {
  if (PROGRAMMES[id]) return PROGRAMMES[id];
  const t = TUNES[id];
  if (!t) return null;
  return { sections: [{ tune: id, lead: "box", accomp: "full", bells: t.bells ? "sparse" : 0 }, { rest: 2, chord: t.chords[0], beatsPerBar: t.beatsPerBar, tempo: t.tempo, texture: "pad" }] };
}

/** Chord tones near the counter-melody's register, the closest first to `prev`. */
function counterNote(tones, lo, hi, prev, avoid) {
  const cands = [];
  for (const m of tones) for (let o = -24; o <= 24; o += 12) if (m + o >= lo && m + o <= hi) cands.push(m + o);
  cands.sort((a, b) => Math.abs(a - prev) - Math.abs(b - prev) || a - b);
  return cands.find((m) => m !== avoid) ?? cands[0] ?? prev;
}

/** One bar of accompaniment, times in beats from the bar's start. */
function accompBar(push, style, tuneStyle, chord, bpb, vel) {
  const { root, tones } = chordInfo(chord);
  const triad = tones.slice(0, 3);
  const harpChord = (b, v) => triad.forEach((m) => push(b, 0.9, m, "harp", v * vel));
  if (style === "full") {
    if (tuneStyle === "waltz") {
      push(0, 1, root, "bass", 0.7 * vel);
      harpChord(1, 0.2);
      harpChord(2, 0.16);
    } else if (tuneStyle === "arp") {
      const [a, b, c] = tones;
      [a, c, b + 12, c, b + 12, c].forEach((m, k) => push(k * 0.5, 1, m, "harp", 0.22 * vel));
      push(0, bpb, root, "bass", 0.45 * vel);
    } else {
      push(0, 1, root, "bass", 0.7 * vel);
      harpChord(1, 0.2);
      push(2, 1, root + 7, "bass", 0.5 * vel);
      harpChord(3, 0.2);
    }
  } else if (style === "light") {
    push(0, 1, root, "bass", 0.5 * vel);
    harpChord(1, 0.16);
  } else if (style === "harp") {
    // broken chord, one note per beat (two per beat in a slow 3), up then back
    const seq = [triad[0], triad[1], triad[2], triad[1] + 12 > 80 ? triad[1] : triad[1] + 12, triad[2], triad[1]];
    const step = bpb === 3 && tuneStyle === "arp" ? 0.5 : 1;
    for (let k = 0, b = 0; b < bpb - 1e-9; k++, b += step) push(b, 1.2, seq[k % seq.length], "harp", (k === 0 ? 0.24 : 0.17) * vel);
  } else if (style === "walk") {
    // a walking bass, one note per beat through the chord, and one soft chord on the first beat
    const walk = bpb === 3 ? [root, root + 7, root + 4] : [root, root + 4, root + 7, root + 4];
    walk.forEach((m, k) => push(k, 1, m, "bass", (k === 0 ? 0.55 : 0.38) * vel));
    harpChord(0, 0.14);
  } else if (style === "arp8") {
    // a ripple of eighths through the chord, up and down, the bass on the first beat
    const seq = [triad[0], triad[1], triad[2], triad[1] + 12 > 80 ? triad[2] : triad[1] + 12];
    const ripple = [...seq, ...seq.slice(1, -1).reverse()];
    for (let k = 0; k < bpb * 2; k++) push(k * 0.5, 0.8, ripple[k % ripple.length], "harp", (k % 2 ? 0.11 : 0.14) * vel);
    push(0, 1, root, "bass", 0.45 * vel);
  } else if (style === "pluck") {
    // the bass on the strong beats, short chords between them (a little skip in the step)
    for (let k = 0; k < bpb; k++) {
      if (k === 0 || (bpb === 4 && k === 2)) push(k, 1, k === 0 ? root : root + 7, "bass", (k === 0 ? 0.6 : 0.45) * vel);
      triad.forEach((m) => push(k + 0.5, 0.4, m, "harp", 0.11 * vel));
    }
  }
}

/*
 * Each pass of a programme is played in a new arrangement, round after round: variation `n` of a
 * tune id is VARIATIONS[n % length] applied to every section of its programme. The tunes stay the
 * same carols; what changes is the instrument of the melody, its register, the accompaniment's
 * pattern, the counter-melody, the bells, and now and then the key.
 *   lead: how many steps the melody's instrument moves along box -> celesta -> pipe
 *   key: transposition in semitones (a pass in a new key, after a breath)
 *   octave: "flip" moves the melody an octave up (or back home), when it stays in a gentle range
 *   accomp: replaces "full" and "light" (not in a lullaby in 6/8, not in a calm programme)
 *   counter: "flip" adds the counter-melody where there was none, and takes it away where there was
 */
export const VARIATIONS = [
  {},
  { lead: 1, accomp: "walk", counter: "flip" },
  { key: 2, lead: 2, octave: "flip", accomp: "arp8" },
  { key: -2, lead: 1, accomp: "pluck", counter: "flip", bells: "beat" },
];
const LEADS = ["box", "celesta", "pipe"];
const LOW = 55, HIGH = 91; // the melody's gentle range, in every variation

/** A section as variation `v` plays it, in a programme that is `calm` or not. */
export function varySection(sec, v, calm) {
  if (sec.rest || !v) return { ...sec, key: v?.key ?? 0 };
  const out = { ...sec, key: v.key ?? 0 };
  const lead = sec.lead ?? "box";
  if (v.lead && !calm && LEADS.includes(lead)) out.lead = LEADS[(LEADS.indexOf(lead) + v.lead) % LEADS.length];
  const tune = pieceOf(sec.tune);
  const mel = tune.melody.slice(sec.from ?? 0, sec.to ?? tune.melody.length).flat().filter((n) => n.midi !== null).map((n) => n.midi);
  const fits = (oct, key) => mel.every((m) => m + oct + key >= LOW && m + oct + key <= HIGH);
  let oct = sec.octave ?? 0;
  if (v.octave === "flip") {
    const flipped = oct === 0 ? 12 : 0;
    if (fits(flipped, out.key)) oct = flipped;
  }
  if (!fits(oct, out.key)) out.key = 0; // never out of range: this section stays in its own key
  if (!fits(oct, out.key)) oct = sec.octave ?? 0;
  out.octave = oct;
  if (v.accomp && !calm && tune.style !== "arp" && (sec.accomp === "full" || sec.accomp === "light" || sec.accomp === undefined)) out.accomp = v.accomp;
  if (v.counter === "flip") out.counter = !sec.counter;
  if (v.bells && !calm && sec.bells) out.bells = v.bells;
  return out;
}

/*
 * Tension layers: extra parts that only sound while a round builds up (music.tension(0..1)). Each
 * event carries `tense`, the tension at which it starts to sound; the player fades it in above that.
 * A lively programme: a soft eighth-note ostinato, then the bass on every beat, then a rising pad,
 * then soft bells between the beats. A calm one (the wrap): a rising pad and a few high glints only.
 */
export const TENSION_LAYERS = {
  lively: [
    { voice: "tick", tense: 0.2 },
    { voice: "bass", tense: 0.45 },
    { voice: "riser", tense: 0.5 },
    { voice: "sleigh", tense: 0.75 },
  ],
  calm: [
    { voice: "riser", tense: 0.25 },
    { voice: "glint", tense: 0.55 },
  ],
};

function tensionBar(push, chord, bpb, key, calm) {
  const { root, tones } = chordInfo(chord);
  const triad = tones.slice(0, 3).map((m) => m + key);
  const r = root + key;
  for (const { voice, tense } of TENSION_LAYERS[calm ? "calm" : "lively"]) {
    if (voice === "tick") {
      const seq = [triad[0] + 12, triad[2] + 12, triad[1] + 12, triad[2] + 12];
      for (let k = 0; k < bpb * 2; k++) push(k * 0.5, 0.3, seq[k % seq.length], voice, k % 2 ? 0.5 : 0.7, tense);
    } else if (voice === "bass") {
      for (let k = 0; k < bpb; k++) push(k, 0.8, k % 2 ? r + 7 : r, voice, 0.42, tense);
    } else if (voice === "riser") {
      triad.forEach((m) => push(0, bpb, m + 12, voice, 0.6, tense));
    } else if (voice === "sleigh") {
      for (let k = 0; k < bpb; k++) push(k + 0.5, 0.2, 0, voice, 0.3, tense);
    } else if (voice === "glint") {
      push(0, 1, triad[2] + 24, voice, 0.5, tense);
      push(bpb - 1, 1, triad[1] + 24, voice, 0.4, tense);
    }
  }
}

/**
 * Turns a tune id's programme into one pass of events, in seconds:
 * { events: [{ at, dur, midi, voice, vel, tense? }], length, gain }. voice: "box" | "celesta" |
 * "pipe" (the melody), "harp", "bass", "pad", "counter", "shimmer", "sleigh", and the tension
 * layers' "tick", "riser", "glint". An event with `tense` sounds only above that tension.
 * `variant` picks the arrangement (VARIATIONS); the player plays pass after pass, each one the next.
 */
export function buildProgramme(id, { variant = 0 } = {}) {
  const prog = programmeOf(id);
  if (!prog) return null;
  const n = ((Math.floor(variant) % VARIATIONS.length) + VARIATIONS.length) % VARIATIONS.length;
  const v = VARIATIONS[n];
  const calm = !!prog.calm;
  const ev = [];
  let at = 0;
  for (const raw of prog.sections) {
    const sec = varySection(raw, v, calm);
    const key = sec.key;
    if (sec.rest) {
      const spb = 60 / sec.tempo;
      const bpb = sec.beatsPerBar;
      const len = sec.rest * bpb * spb;
      const { tones } = chordInfo(sec.chord);
      const triad = tones.slice(0, 3).map((m) => m + key);
      const push = (b, dur, midi, voice, vel) => ev.push({ at: at + b * spb, dur: dur * spb, midi, voice, vel });
      if (sec.texture !== "none") {
        // the pad fades away inside the rest, so the next part starts on a clean breath
        triad.forEach((m) => ev.push({ at, dur: Math.max(spb * bpb, len - 1.5), midi: m, voice: "pad", vel: 0.45 }));
      }
      if (sec.texture === "shimmer") {
        const hi = triad.map((m) => m + 24);
        [0, 2, 1].forEach((k, i) => push(bpb * (i * 0.5) + 0.5, 2, hi[k], "shimmer", 0.5 - i * 0.1));
      } else if (sec.texture === "sleigh") {
        for (let k = 0; k < 6; k++) push(k * 0.5, 0.2, 0, "sleigh", 0.35 - k * 0.04);
      }
      // the tension goes on through a breath: a round does not wait for the tune
      for (let i = 0; i < sec.rest; i++) {
        const t0 = at + i * bpb * spb;
        tensionBar((b, dur, midi, voice, vel, tense) => ev.push({ at: t0 + b * spb, dur: dur * spb, midi, voice, vel, tense }), sec.chord, bpb, key, calm);
      }
      at += len;
      continue;
    }
    const tune = pieceOf(sec.tune);
    const tempo = sec.tempo ?? tune.tempo;
    const spb = 60 / tempo;
    const bpb = tune.beatsPerBar;
    const from = sec.from ?? 0;
    const to = Math.min(sec.to ?? tune.melody.length, tune.melody.length);
    const vel = sec.vel ?? 1;
    const oct = sec.octave ?? 0;
    const lead = sec.lead ?? "box";
    // the counter-melody sits about an octave under the melody's middle
    const mel = tune.melody.slice(from, to).flat().filter((n) => n.midi !== null).map((n) => n.midi + oct + key);
    const mid = mel.reduce((s, m) => s + m, 0) / Math.max(1, mel.length);
    let prev = Math.round(mid - 12);
    for (let i = from; i < to; i++) {
      const t0 = at + (i - from) * bpb * spb;
      const push = (b, dur, midi, voice, vv) => ev.push({ at: t0 + b * spb, dur: dur * spb, midi: voice === "sleigh" ? midi : midi + key, voice, vel: vv });
      let b = 0;
      if (lead !== "none") {
        for (const n of tune.melody[i]) {
          if (n.midi !== null) push(b, n.beats, n.midi + oct, lead, vel);
          b += n.beats;
        }
      }
      const chord = tune.chords[i];
      accompBar(push, sec.accomp ?? "full", tune.style, chord, bpb, vel);
      const { tones } = chordInfo(chord);
      if (sec.pad) tones.slice(0, 3).forEach((m) => push(0, bpb, m, "pad", 0.5 * vel));
      if (sec.counter) {
        const lo = Math.round(mid - 19), hi = Math.round(mid - 7);
        const tk = tones.map((m) => m + key);
        const a = counterNote(tk, lo, hi, prev);
        push(0, bpb / 2, a - key, "counter", 0.8 * vel);
        const c = counterNote(tk, lo, hi, a, a);
        push(bpb / 2, bpb / 2, c - key, "counter", 0.7 * vel);
        prev = c;
      }
      if (sec.bells === "beat") {
        for (let k = 0; k < bpb; k++) push(k, 0.2, 0, "sleigh", (k === 0 ? 0.45 : 0.28) * vel);
      } else if (sec.bells === "sparse" && (i - from) % 2 === 0) {
        push(0, 0.2, 0, "sleigh", 0.35 * vel);
      }
      tensionBar((bb, dur, midi, voice, vv, tense) => ev.push({ at: t0 + bb * spb, dur: dur * spb, midi, voice, vel: vv, tense }), chord, bpb, key, calm);
    }
    at += (to - from) * bpb * spb;
  }
  ev.sort((x, y) => x.at - y.at);
  return { events: ev, length: at, gain: prog.gain ?? 1, variant: n };
}
