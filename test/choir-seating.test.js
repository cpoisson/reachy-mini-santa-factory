// The game keeps its own seating (#169): the sections by voice and size, Micro Duck in his section
// until he steps out; the choir page's openings (chorale/introductions.js) still fit that cast.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { choirSpots, soloistOf, linesOf } from "../web/factory/choir.js";
import { CHOIR_PIECES, soloOf } from "../web/factory/choir-pieces.js";
import { arrangeIntro } from "../web/factory/chorale/introductions.js";
import { parseMidi } from "../web/factory/chorale/midi.js";
import { seat } from "../web/factory/chorale/voice.js";

// the finale's cast (web/factory/flock.js): id, voice, size next to Micro Duck
const CAST = [
  ["micro", 1, 1], ["shy", 1.3, 0.66], ["tiny", 1.9, 0.42], ["twinA", 1.12, 0.7], ["twinB", 1.18, 0.7], ["dancer", 1.45, 0.76],
  ["woolly", 0.95, 0.72], ["fast", 1.6, 0.62], ["skater", 1.05, 0.8], ["clumsy", 0.85, 0.84], ["big", 0.62, 0.96],
].map(([id, voice, s]) => ({ id, spec: { voice }, size: 1.15 * s }));

test("the choir stands in its sections, two rows, Micro Duck among them", () => {
  const parts = seat(CAST.map((f) => f.spec.voice));
  const spots = choirSpots(CAST, parts);
  assert.equal(Object.keys(spots).length, CAST.length);
  for (const [id, [x, z]] of Object.entries(spots)) {
    assert.ok(Math.abs(x) < 7, `${id} x ${x}`);
    assert.ok(z === 7.6 || z === 5.9, `${id} z ${z}`);
  }
  assert.notDeepEqual(spots.micro, [0, 9.76]);
  assert.equal(CAST[soloistOf(CAST, parts)].id, "micro");
});

for (const [piece, file] of Object.entries(CHOIR_PIECES)) {
  test(`${piece}: the opening's harmonies are sung by ducks of the game's cast`, () => {
    const score = parseMidi(readFileSync(new URL(`../web/assets/${file}`, import.meta.url)));
    const parts = seat(CAST.map((f) => f.spec.voice));
    const lines = linesOf(score, parts, soloistOf(CAST, parts));
    const featuredAt = arrangeIntro(piece, lines, CAST.map((f) => f.id), soloOf(score).tutti);
    assert.equal(typeof featuredAt, "function");
    assert.deepEqual(featuredAt(0), ["micro"]);
    // without Micro Duck there is no staged opening: the smallest soprano sings it plainly
    assert.equal(arrangeIntro(piece, lines.slice(1), CAST.slice(1).map((f) => f.id), soloOf(score).tutti), null);
  });
}
