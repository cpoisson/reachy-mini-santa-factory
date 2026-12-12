// The promo's timeline, in one place: the desk renderer (desk/film.mjs), the sound mix
// (music/mix.mjs) and the edit (src/cut.rs, written from here by `node cut.mjs`) all read it.
//
// The cut sits on the music (music/render.mjs): INTRO_BARS bars of intro while the room lights up
// and Reachy opens (his three lines: on the wake, the dive into the TV, Micro Duck's slide), then
// Jingle Bells at 132 BPM from JB_START, one bar = BAR; it ends with the photo, the duck
// choir sings alone, and the music's tag comes back on the end card. Times are global seconds.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

export const FPS = 30;
export const BAR = (4 * 60) / 132;
export const INTRO_BARS = 5;
export const JB_START = INTRO_BARS * BAR;
export const jb = (n) => JB_START + n * BAR;
export const JB_END = jb(22);
const snap = (s) => Math.round(s * FPS) / FPS;

// The choir shot: where its first beat falls in the film (written by capture/shoot.mjs). We Wish
// You a Merry Christmas, 3/4 at 132 BPM: the soloist sings the first phrase alone (beats 0 to 6),
// the whole choir comes in on beat 24 with the same phrase; 24 - 6 is six whole bars, so the cut
// from the solo's end to the tutti keeps the music whole. Beats are the choir's (0: its first note).
const here = new URL("./", import.meta.url).pathname;
const choirInfo = existsSync(`${here}footage/en/choir-choir.json`) ? JSON.parse(readFileSync(`${here}footage/en/choir-choir.json`, "utf8")) : { firstBeatS: 3.5, sampleRate: 24000, seconds: 37 };
export const CHOIR_BEAT = 60 / 132;
export const CHOIR_FIRST = choirInfo.firstBeatS; // the choir's beat 0, in seconds of choir.mp4
const beatSrc = (beat) => CHOIR_FIRST + beat * CHOIR_BEAT;
export const CHOIR_AT = snap(jb(22) + 3.6); // after the photo, its flash and the last chord
const SOLO_FROM = -2.5, SOLO_TO = 6, TUTTI_FROM = 24, TUTTI_TO = 36;
const TUTTI_AT = snap(CHOIR_AT + (SOLO_TO - SOLO_FROM) * CHOIR_BEAT);
export const CARD_AT = snap(TUTTI_AT + (TUTTI_TO - TUTTI_FROM) * CHOIR_BEAT);
export const END = snap(CARD_AT + 5.2);
// the choir's sound under the film: [global start, global end, choir second at the start]
export const CHOIR_SOUND = [
  [CHOIR_AT, TUTTI_AT, SOLO_FROM * CHOIR_BEAT],
  [TUTTI_AT, END, TUTTI_FROM * CHOIR_BEAT],
];

// Every scene in order: `at` (global start), `end`, what it shows. `desk`: a clip of Reachy's desk
// rendered by desk/film.mjs (footage/en/desk-<name>.mp4); `shot`: game footage from `src` seconds.
// `zoomIn`: the shot starts zoomed as on the TV at the end of a push and eases to full frame.
export const SCENES = [
  { name: "wake", desk: true, at: 0, end: jb(-1.4) },
  { name: "push1", desk: true, at: jb(-1.4), end: jb(0) },
  { name: "rink", shot: "rink", at: jb(0), end: jb(2.5), src: 3.0, zoomIn: true },
  { name: "react", desk: true, at: jb(2.5), end: jb(4) },
  { name: "mail", shot: "mail", at: jb(4), end: jb(6), src: 1.5 },
  { name: "machine", shot: "machine", at: jb(6), end: jb(8), src: 4.8 },
  { name: "proud", desk: true, at: jb(8), end: jb(9) },
  { name: "wrap", shot: "wrap", at: jb(9), end: jb(11), src: 0.6 },
  { name: "sleigh", shot: "sleigh", at: jb(11), end: jb(13), src: 0.2 },
  { name: "lanes", shot: "lanes", at: jb(13), end: jb(15), src: 1.0 },
  { name: "watch", desk: true, at: jb(15), end: jb(16.5) },
  { name: "launch", shot: "launch", at: jb(16.5), end: jb(19), src: 1.2, zoomIn: true },
  { name: "friends", shot: "friends", at: jb(19), end: jb(21), src: 1.5 },
  { name: "hug", shot: "hug", at: jb(21), end: jb(22), src: 1.0 },
  { name: "photo", shot: "photo", at: jb(22), end: CHOIR_AT, src: 0.6 },
  { name: "solo", shot: "choir", at: CHOIR_AT, end: TUTTI_AT, src: beatSrc(SOLO_FROM) },
  { name: "tutti", shot: "choir", at: TUTTI_AT, end: CARD_AT, src: beatSrc(TUTTI_FROM) },
  { name: "card", desk: true, at: CARD_AT, end: END },
].map((s) => ({ ...s, at: snap(s.at), end: snap(s.end) }));

// What the TV shows in the desk clips: [global from, global to, shot, src at `from`], or a still.
export const TV = {
  wake: { shot: "rink", follow: "rink", from: 1.3 }, // the TV comes on, the rink waiting
  push1: { shot: "rink", follow: "rink" }, // the rink running into the full-screen shot
  react: { shot: "rink", still: 7.4 }, // Micro Duck in the snowman, held
  proud: { shot: "machine", still: 8.4 }, // the toy that just popped out
  watch: { shot: "launch", follow: "launch" }, // the doors open, the sleigh ready, into the launch
  card: { shot: "choir", src: beatSrc(TUTTI_TO) }, // the choir sings on
};

// Reachy's lines (voice/out/<id>.wav, voice/render.py): when each starts. Few of them, so the music
// carries the gaps: who he is, the mission, the workshops in one line said across them, the flight,
// the ducks' song, the invitation.
export const VOICE = [
  { id: "hello", at: 1.7 }, // Hey, I'm Reachy, Santa's factory foreman! (as he wakes)
  { id: "mission", at: 4.4 }, // Little elves, I need you to ... (to us, then into the TV)
  { id: "join", at: jb(0) + 0.45 }, // Micro Duck is already here, helping. Let's join him! (the slide)
  { id: "craft-1", at: jb(4) + 0.5 }, // Sort the letters, (the mail)
  { id: "craft-2", at: jb(6) + 0.5 }, // build the toys, (the machine)
  { id: "craft-3", at: jb(9) + 0.5 }, // wrap the parcels… (the wrapping)
  { id: "fly", at: jb(16.5) - 0.3 }, // …then fly the sleigh, a present down every chimney! (the launch)
  { id: "sing", at: jb(19) + 0.6 }, // And when the job's done, the ducks sing for you. (the ducks)
  { id: "play", at: CARD_AT + 0.8 }, // Santa's counting on you. Come and play! (the end card)
];

// The title over the waking room, and the end card's line, in global seconds.
export const TITLE = { at: 2.0, end: 5.6 };

if (import.meta.url === `file://${process.argv[1]}`) {
  // src/cut.rs: the same timeline for the edit
  const f = (x) => (Number.isInteger(x) ? `${x}.0` : `${+x.toFixed(4)}`);
  const lines = [
    "// Written by `node cut.mjs` from cut.mjs: do not edit here.",
    "#![allow(dead_code)]",
    `pub const BAR: f32 = ${f(BAR)};`,
    `pub const END: f32 = ${f(END)};`,
    `pub const CARD_AT: f32 = ${f(CARD_AT)};`,
    `pub const TITLE: (f32, f32) = (${f(TITLE.at)}, ${f(TITLE.end)});`,
    "/// (name, file, global start, global end, second of the file at the start, zoom in from the TV)",
    "pub const SCENES: &[(&str, &str, f32, f32, f32, bool)] = &[",
    ...SCENES.map((s) => `    ("${s.name}", "${s.desk ? `desk-${s.name}` : s.shot}.mp4", ${f(s.at)}, ${f(s.end)}, ${f(s.desk ? 0 : s.src)}, ${!!s.zoomIn}),`),
    "];",
    "",
  ];
  writeFileSync(`${here}src/cut.rs`, lines.join("\n"));
  for (const s of SCENES) console.log(s.name.padEnd(8), s.at.toFixed(2).padStart(6), "->", s.end.toFixed(2).padStart(6), s.desk ? "desk" : `${s.shot} @${s.src.toFixed(2)}`);
  console.log("end", END.toFixed(2), "s");
}
