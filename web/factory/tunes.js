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
