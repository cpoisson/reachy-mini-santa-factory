import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseMidi, PARTS } from "../web/factory/chorale/midi.js";
import { duration } from "../web/factory/chorale/voice.js";
import { CHOIR_PIECES, DEFAULT_CHOIR_PIECE, choirPiece, soloOf } from "../web/factory/choir-pieces.js";
import { CAROLS, buildCarol } from "../scripts/choir-carols.mjs";
import { createContext } from "../web/engine/context.js";

const asset = (file) => readFileSync(new URL(`../web/assets/${file}`, import.meta.url));
// the ranges the ducks sing well (Pollen's cheat sheet), as MIDI numbers; a tune may take the
// soprano a semitone past them
const RANGE = { bass: [45, 57], tenor: [52, 64], alto: [57, 69], soprano: [61, 75] };
const SETTINGS = JSON.parse(readFileSync(new URL("../content/settings.json", import.meta.url), "utf8"));

test("every carol of the shelf is a file of the choir's list, as the script writes it", () => {
  for (const [id, piece] of Object.entries(CAROLS)) {
    assert.equal(CHOIR_PIECES[id], piece.file, id);
    assert.deepEqual(asset(piece.file), buildCarol(piece), `${id}: run node scripts/choir-carols.mjs`);
  }
  for (const file of Object.values(CHOIR_PIECES)) assert.ok(parseMidi(asset(file)).notes.length, file);
});

test("each carol: four named parts in the ducks' ranges, one tempo, the same end, 20 to 40 seconds", () => {
  for (const [id, piece] of Object.entries(CAROLS)) {
    const score = parseMidi(asset(piece.file));
    assert.deepEqual(score.dropped, [], id);
    assert.ok(Math.abs(score.bpm - piece.bpm) < 0.01, id);
    for (const part of PARTS) {
      const notes = score.notes.filter((n) => n.part === part);
      assert.ok(notes.length > 20, `${id} ${part}`);
      for (const n of notes) assert.ok(n.midi >= RANGE[part][0] && n.midi <= RANGE[part][1], `${id} ${part} ${n.midi}`);
      assert.equal(notes.at(-1).start + notes.at(-1).beats, score.beats, `${id} ${part}`);
    }
    const s = duration(score);
    assert.ok(s >= 20 && s <= 40, `${id}: ${s.toFixed(1)} s`);
  }
});

test("each carol opens with a solo, then the whole choir answers with the same tune", () => {
  for (const [id, piece] of Object.entries(CAROLS)) {
    const score = parseMidi(asset(piece.file));
    const solo = soloOf(score);
    assert.ok(solo, id);
    assert.equal(solo.notes[0].start, 0, id);
    // the three other parts come in together, at the tutti
    for (const part of ["alto", "tenor", "bass"]) assert.equal(Math.min(...score.notes.filter((n) => n.part === part).map((n) => n.start)), solo.tutti, `${id} ${part}`);
    // the choir's soprano starts with the soloist's tune
    const choir = score.notes.filter((n) => n.part === "soprano" && n.start >= solo.tutti).slice(0, solo.notes.length - 1);
    assert.deepEqual(choir.map((n) => n.midi), solo.notes.slice(0, -1).map((n) => n.midi), id);
    // a short phrase: a third of the piece at most
    assert.ok(solo.tutti <= score.beats / 3 + 1, `${id}: solo of ${solo.tutti} beats`);
  }
});

test("the piece is one setting: We Wish You a Merry Christmas by default, an unknown name sings it", () => {
  assert.equal(DEFAULT_CHOIR_PIECE, "we_wish_you");
  assert.equal(SETTINGS.choirPiece, "we_wish_you");
  const io = { factory: {}, signal: new AbortController().signal };
  assert.equal(createContext(io, { settings: {} }).settings.choirPiece, "we_wish_you");
  assert.equal(choirPiece("jingle_bells"), "jingle_bells");
  assert.equal(choirPiece("les_anges"), "les_anges");
  assert.equal(choirPiece("silent_night"), "we_wish_you");
  assert.equal(choirPiece(undefined), "we_wish_you");
  assert.equal(choirPiece("toString"), "we_wish_you");
});
