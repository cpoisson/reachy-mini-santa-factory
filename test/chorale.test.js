import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseMidi, ensemble, PARTS } from "../web/factory/chorale/midi.js";
import { seat, singer, hash, render, lineCursor, duration } from "../web/factory/chorale/voice.js";
import { buildMidi, BPM, TUTTI } from "../scripts/build-choir-midi.mjs";

const FILE = new URL("../web/assets/choir-les-anges.mid", import.meta.url);
const bytes = readFileSync(FILE);
const score = parseMidi(bytes);
// the ranges the ducks sing well (Pollen's cheat sheet), as MIDI numbers
const RANGE = { bass: [45, 57], tenor: [52, 64], alto: [57, 69], soprano: [62, 74] };

test("the carol's file is what the script writes", () => {
  assert.deepEqual(Buffer.from(buildMidi()), bytes);
});

test("the carol: four parts in the ducks' ranges, one tempo, the same length, under a minute", () => {
  assert.ok(Math.abs(score.bpm - BPM) < 0.01);
  assert.deepEqual(score.dropped, []);
  for (const part of PARTS) {
    const notes = score.notes.filter((n) => n.part === part);
    assert.ok(notes.length > 20, part);
    for (const n of notes) assert.ok(n.midi >= RANGE[part][0] && n.midi <= RANGE[part][1], `${part} ${n.midi}`);
    assert.equal(notes.at(-1).start + notes.at(-1).beats, score.beats, part);
  }
  assert.ok(duration(score) > 30 && duration(score) < 60);
});

test("the carol opens with a solo: the soprano line alone, then the whole choir from the tutti", () => {
  const first = (part) => Math.min(...score.notes.filter((n) => n.part === part).map((n) => n.start));
  assert.equal(first("soprano"), 0);
  for (const part of ["alto", "tenor", "bass"]) assert.equal(first(part), TUTTI, part);
  // the choir answers with the tune the soloist sang
  const tune = (from) => score.notes.filter((n) => n.part === "soprano" && n.start >= from && n.start < from + TUTTI).map((n) => [n.start - from, n.midi, n.beats]);
  assert.deepEqual(tune(TUTTI), tune(0));
});

test("a singer with its own notes sings those, not its part's", () => {
  const solo = [{ part: "soprano", start: 0, beats: 1, midi: 72, level: 0.8 }];
  const s = singer(hash("solo"), "bass", 0);
  const quiet = render(score, [{ ...s, notes: [] }], { sr: 8000, room: 0, tailS: 0 });
  assert.ok(quiet.every((v) => v === 0));
  const one = render({ ...score, notes: solo, beats: 1 }, [{ ...s, notes: solo }], { sr: 8000, room: 0, tailS: 0.2 });
  assert.ok(one.some((v) => Math.abs(v) > 0.1));
});

// a small file: tracks in any order, `[name, [[startTick, endTick, pitch, velocity]]]`
function smf(tracks, tpb = 96) {
  const vlq = (n) => {
    const out = [n & 0x7f];
    while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80);
    return out;
  };
  const chunk = (tag, data) => [...Buffer.from(tag), (data.length >>> 24) & 255, (data.length >>> 16) & 255, (data.length >>> 8) & 255, data.length & 255, ...data];
  const out = [...chunk("MThd", [0, 1, 0, tracks.length, tpb >> 8, tpb & 255])];
  for (const [name, notes] of tracks) {
    const ev = name ? [0, 0xff, 0x03, name.length, ...Buffer.from(name)] : [];
    const events = notes.flatMap(([a, b, p, v]) => [[a, 0x90, p, v], [b, 0x80, p, 0]]).sort((x, y) => x[0] - y[0]);
    let t = 0;
    for (const [at, s, p, v] of events) {
      ev.push(...vlq(at - t), s, p, v);
      t = at;
    }
    ev.push(0, 0xff, 0x2f, 0);
    out.push(...chunk("MTrk", ev));
  }
  return new Uint8Array(out);
}

test("tracks become parts by pitch, lowest bass, whatever their order; a name is believed first", () => {
  const s = parseMidi(smf([["", [[0, 96, 72, 80]]], ["", [[0, 96, 48, 80]]], ["", [[0, 96, 60, 80]]], ["", [[0, 96, 65, 80]]]]));
  assert.deepEqual(Object.fromEntries(s.notes.map((n) => [n.midi, n.part])), { 48: "bass", 60: "tenor", 65: "alto", 72: "soprano" });
  const named = parseMidi(smf([["Soprano", [[0, 96, 50, 80]]], ["", [[0, 96, 70, 80]]]]));
  assert.deepEqual(Object.fromEntries(named.notes.map((n) => [n.midi, n.part])), { 50: "soprano", 70: "bass" });
  const piano = parseMidi(smf([["", [[0, 96, 48, 80], [0, 96, 60, 80], [0, 96, 64, 80], [0, 96, 72, 80]]]]));
  assert.deepEqual(piano.notes.map((n) => n.part), ["bass", "tenor", "alto", "soprano"]);
  assert.equal(piano.notes[0].beats, 1);
  assert.equal(piano.notes[0].level, 0.8);
  assert.throws(() => parseMidi(new Uint8Array([1, 2, 3])), /not a MIDI file/);
  assert.throws(() => parseMidi(bytes.subarray(0, 60)), /ends mid-event/);
});

test("seating: the lowest voice sings bass; past four, four groups low to high", () => {
  assert.deepEqual(ensemble(2), ["bass", "soprano"]);
  assert.deepEqual(seat([300, 120]), ["soprano", "bass"]);
  assert.deepEqual(seat([3, 1, 2, 4]), ["alto", "bass", "tenor", "soprano"]);
  const voices = [1, 1.3, 1.9, 1.12, 1.18, 1.45, 0.95, 1.6, 1.05, 0.85, 0.62]; // the finale's eleven ducks
  const parts = seat(voices);
  for (const part of PARTS) assert.ok(parts.filter((p) => p === part).length >= 2, part);
  const low = (part) => Math.max(...voices.filter((v, i) => parts[i] === part));
  const high = (part) => Math.min(...voices.filter((v, i) => parts[i] === part));
  assert.ok(low("bass") < high("tenor") && low("tenor") < high("alto") && low("alto") < high("soprano"));
  assert.equal(parts[voices.indexOf(0.62)], "bass");
  assert.equal(parts[voices.indexOf(1.9)], "soprano");
});

test("the beak follows the notes: open on a note, shut in its breath and after the last one", () => {
  const notes = [{ part: "alto", start: 0, beats: 1, midi: 60, level: 0.8 }, { part: "alto", start: 1, beats: 1, midi: 67, level: 0.8 }];
  const c = lineCursor(notes, 60);
  assert.equal(c.at(0.1).level, 0.8);
  assert.equal(c.at(0.1).reach, 0);
  assert.equal(c.at(0.95).level, 0); // the breath before the next syllable
  assert.equal(c.at(1.2).reach, 1);
  assert.equal(c.at(2.5).level, 0);
  assert.equal(c.at(0.2).level, 0.8); // back in time: from the start again
});

test("the voices: finite, peak at -3 dBFS, silent before the first note, a sound while they sing", () => {
  const short = { ...score, notes: score.notes.filter((n) => n.start < 8), beats: 8 };
  const singers = ["big", "micro", "shy", "tiny"].map((id, i) => singer(hash(id), PARTS[i], i));
  const sr = 12000;
  const buf = render(short, singers, { sr, room: 0.25 });
  let peak = 0;
  for (const x of buf) {
    assert.ok(Number.isFinite(x));
    peak = Math.max(peak, Math.abs(x));
  }
  assert.ok(Math.abs(20 * Math.log10(peak) + 3) < 0.01);
  const rms = (a, b) => Math.sqrt(buf.subarray(a * sr, b * sr).reduce((s, x) => s + x * x, 0) / ((b - a) * sr));
  assert.ok(rms(0.5, 3) > 0.05); // singing
  assert.ok(rms(duration(short) + 2, duration(short) + 2.4) < 0.01); // the room has died away
});
