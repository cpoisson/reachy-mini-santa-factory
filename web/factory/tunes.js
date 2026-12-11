// Christmas tunes as plain note data. Pure: no AudioContext, importable in Node.
//
// Notation: "Pitch:beats" tokens, bars separated by "|", "R" is a rest. One beat is a quarter note.
// Every melody bar must add up to `beatsPerBar` (test/sound.test.js checks it). Where a tune starts
// with a pick-up, the first bar is a rest plus the pick-up, so the loop stays on the bar grid.
// All tunes are traditional and in the public domain; the voicing below is our own.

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

export const TUNES = {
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
 */
export const PROGRAMMES = {
  // outside, the title screen: calm, it can last long
  silent_night: {
    sections: [
      { rest: 1, chord: "C", beatsPerBar: 3, tempo: 60, texture: "pad" },
      { tune: "silent_night", tempo: 60, lead: "box", accomp: "harp", pad: true, to: 23 },
      { rest: 3, chord: "C", beatsPerBar: 3, tempo: 60, texture: "shimmer" },
      { tune: "silent_night", tempo: 58, lead: "pipe", accomp: "none", pad: true, counter: true, to: 23 },
      { rest: 4, chord: "C", beatsPerBar: 3, tempo: 60, texture: "pad" },
      { tune: "silent_night", tempo: 62, lead: "celesta", octave: 12, accomp: "harp", to: 12, vel: 0.8 },
      { rest: 6, chord: "C", beatsPerBar: 3, tempo: 60, texture: "none" },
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
  // machine, the busy workshop: Good King Wenceslas, then Il est ne
  good_king: {
    sections: [
      { rest: 1, chord: "G", beatsPerBar: 4, tempo: 112, texture: "pad" },
      { tune: "good_king", tempo: 112, lead: "box", accomp: "full", bells: "sparse" },
      { rest: 2, chord: "G", beatsPerBar: 4, tempo: 112, texture: "shimmer" },
      { tune: "il_est_ne", tempo: 108, lead: "celesta", accomp: "light", vel: 0.9 },
      { rest: 2, chord: "C", beatsPerBar: 4, tempo: 112, texture: "pad" },
      { tune: "good_king", tempo: 108, lead: "celesta", octave: 12, accomp: "harp", counter: true, vel: 0.8 },
      { rest: 2, chord: "G", beatsPerBar: 4, tempo: 112, texture: "pad" },
      { tune: "il_est_ne", tempo: 108, lead: "pipe", accomp: "none", pad: true, from: 0, to: 8, vel: 0.9 },
      { rest: 4, chord: "C", beatsPerBar: 4, tempo: 112, texture: "none" },
    ],
  },
  // wrap, the rhythm game: its metronome ticks on its own beat, so no pulse here (no bass, no
  // bells, no plucked chords), slow and sustained, quieter, with long rests
  o_tannenbaum: {
    gain: 0.85,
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
  il_est_ne: {
    sections: [
      { rest: 1, chord: "C", beatsPerBar: 4, tempo: 108, texture: "pad" },
      { tune: "il_est_ne", tempo: 108, lead: "box", accomp: "full", bells: "sparse" },
      { rest: 2, chord: "C", beatsPerBar: 4, tempo: 108, texture: "shimmer" },
      { tune: "il_est_ne", tempo: 104, lead: "celesta", octave: 12, accomp: "harp", counter: true, vel: 0.8 },
      { rest: 4, chord: "C", beatsPerBar: 4, tempo: 108, texture: "none" },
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
  }
}

/**
 * Turns a tune id's programme into one pass of events, in seconds:
 * { events: [{ at, dur, midi, voice, vel }], length }. voice: "box" | "celesta" | "pipe" (the
 * melody), "harp", "bass", "pad", "counter", "shimmer", "sleigh". The pass then starts again.
 */
export function buildProgramme(id) {
  const prog = programmeOf(id);
  if (!prog) return null;
  const ev = [];
  let at = 0;
  for (const sec of prog.sections) {
    if (sec.rest) {
      const spb = 60 / sec.tempo;
      const bpb = sec.beatsPerBar;
      const len = sec.rest * bpb * spb;
      const { tones } = chordInfo(sec.chord);
      const push = (b, dur, midi, voice, vel) => ev.push({ at: at + b * spb, dur: dur * spb, midi, voice, vel });
      if (sec.texture !== "none") {
        // the pad fades away inside the rest, so the next part starts on a clean breath
        tones.slice(0, 3).forEach((m) => ev.push({ at, dur: Math.max(spb * bpb, len - 1.5), midi: m, voice: "pad", vel: 0.45 }));
      }
      if (sec.texture === "shimmer") {
        const hi = tones.slice(0, 3).map((m) => m + 24);
        [0, 2, 1].forEach((k, i) => push(bpb * (i * 0.5) + 0.5, 2, hi[k], "shimmer", 0.5 - i * 0.1));
      } else if (sec.texture === "sleigh") {
        for (let k = 0; k < 6; k++) push(k * 0.5, 0.2, 0, "sleigh", 0.35 - k * 0.04);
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
    const mel = tune.melody.slice(from, to).flat().filter((n) => n.midi !== null).map((n) => n.midi + oct);
    const mid = mel.reduce((s, m) => s + m, 0) / Math.max(1, mel.length);
    let prev = Math.round(mid - 12);
    for (let i = from; i < to; i++) {
      const t0 = at + (i - from) * bpb * spb;
      const push = (b, dur, midi, voice, v) => ev.push({ at: t0 + b * spb, dur: dur * spb, midi, voice, vel: v });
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
        const a = counterNote(tones, lo, hi, prev);
        push(0, bpb / 2, a, "counter", 0.8 * vel);
        const c = counterNote(tones, lo, hi, a, a);
        push(bpb / 2, bpb / 2, c, "counter", 0.7 * vel);
        prev = c;
      }
      if (sec.bells === "beat") {
        for (let k = 0; k < bpb; k++) push(k, 0.2, 0, "sleigh", (k === 0 ? 0.45 : 0.28) * vel);
      } else if (sec.bells === "sparse" && (i - from) % 2 === 0) {
        push(0, 0.2, 0, "sleigh", 0.35 * vel);
      }
    }
    at += (to - from) * bpb * spb;
  }
  ev.sort((x, y) => x.at - y.at);
  return { events: ev, length: at, gain: prog.gain ?? 1 };
}
