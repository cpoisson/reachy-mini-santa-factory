// The sky of the flight: the pattern generator is always fair (a property test over many seeds),
// and the scheduler that waits for inputs and timers together copes with a clock that runs late.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { flightPattern } from "../../web/engine/flight.js";
import { runGame } from "../../web/engine/story.js";
import { makeContent, createFakeIo, bot, seeded } from "./fixtures.js";

const scenes = JSON.parse(readFileSync(new URL("../../content/scenes.json", import.meta.url), "utf8"));
const flight = scenes.find((s) => s.id === "flight");
const PACES = { normal: flight, slow: { ...flight, ...flight.slow } };
const LANES = ["red", "green", "yellow"];
const AFTER_WINDOW_MS = 400;

function rowsOf(objects) {
  const rows = new Map();
  for (const o of objects) rows.set(o.at, [...(rows.get(o.at) ?? []), o]);
  return [...rows.entries()].sort((a, b) => a[0] - b[0]).map(([at, items]) => ({ at, items }));
}

for (const [pace, cfg] of Object.entries(PACES)) {
  test(`flight pattern (${pace}): always fair, over many seeds`, () => {
    const options = (houses, seed) => ({ houses, random: seeded(seed), lanes: LANES, rowMs: cfg.rowMs, etaMs: cfg.etaMs, houseEtaMs: cfg.houseEtaMs, windowMs: cfg.windowMs });
    for (let seed = 1; seed <= 300; seed++) {
      const houses = 1 + (seed % 8);
      const { objects, end } = flightPattern(options(houses, seed));
      const where = `seed ${seed}, ${houses} houses`;
      // deterministic for a given random
      assert.deepEqual(flightPattern(options(houses, seed)).objects, objects, where);
      const rows = rowsOf(objects);
      const houseRows = rows.filter((r) => r.items.some((o) => o.kind === "house"));
      assert.equal(houseRows.length, houses, where);
      assert.equal(end, houseRows.at(-1).at + cfg.windowMs, where);
      assert.equal(rows.at(-1), houseRows.at(-1), `${where}: the last thing is a house`);
      let lastHouseLane = null;
      let lastSkyGap = Infinity;
      rows.forEach((row, j) => {
        const clouds = row.items.filter((o) => o.kind === "cloud");
        const lanes = row.items.map((o) => o.lane);
        // never a cloud wall: one cloud at most, two lanes always free of clouds
        assert.ok(clouds.length <= 1, where);
        assert.equal(new Set(lanes).size, lanes.length, `${where}: one thing per lane`);
        assert.ok(row.items.length <= 2, where);
        const house = row.items.find((o) => o.kind === "house");
        if (house) {
          assert.equal(row.items.length, 1, `${where}: a house comes alone`);
          assert.notEqual(house.lane, lastHouseLane, `${where}: two houses in a row are in different lanes`);
          lastHouseLane = house.lane;
          // nothing arrives while its window is open
          if (rows[j + 1]) assert.ok(rows[j + 1].at >= house.at + cfg.windowMs + AFTER_WINDOW_MS, where);
          // the row before: no cloud in the house's lane, its star leads there
          const prev = rows[j - 1];
          assert.ok(prev.items.every((o) => o.kind !== "cloud" || o.lane !== house.lane), where);
          assert.ok(prev.items.every((o) => o.kind !== "star" || o.lane === house.lane), where);
        }
        if (j < 2) assert.equal(clouds.length, 0, `${where}: the first rows bring stars only`);
        // the tempo rises: two sky rows come closer and closer
        const prevRow = rows[j - 1];
        if (prevRow && !house && !prevRow.items.some((o) => o.kind === "house")) {
          const gap = row.at - prevRow.at;
          assert.ok(gap <= lastSkyGap + 1, `${where}: tempo`);
          assert.ok(gap >= Math.min(...cfg.rowMs) - 1, `${where}: time to move`);
          lastSkyGap = gap;
        }
      });
      // houses are announced from afar; nothing appears before the start
      for (const o of objects) {
        assert.equal(o.spawn, o.at - o.eta, where);
        assert.ok(o.spawn >= 0, where);
        assert.equal(o.eta, o.kind === "house" ? cfg.houseEtaMs : cfg.etaMs, where);
      }
      // a child who follows the stars and the houses never meets a cloud and misses nothing
      for (const row of rows) {
        const target = row.items.find((o) => o.kind !== "cloud")?.lane ?? LANES.find((l) => !row.items.some((o) => o.lane === l));
        assert.ok(!row.items.some((o) => o.kind === "cloud" && o.lane === target), where);
      }
    }
  });
}

test("flight pattern: one house at a time, in a lane asked for or else not the last house's", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const one = (o) => flightPattern({ houses: 1, random: seeded(seed), ...o }).objects.find((x) => x.kind === "house").lane;
    assert.equal(one({ houseLane: "yellow" }), "yellow");
    assert.notEqual(one({ lastHouseLane: "red" }), "red");
    const calm = flightPattern({ houses: 1, random: seeded(seed), calmRows: 0, firstSky: 2 }).objects;
    assert.equal(new Set(calm.filter((x) => x.kind !== "house").map((x) => x.at)).size, 2);
  }
});

test("flight pattern: different seeds give different skies", () => {
  const a = flightPattern({ houses: 6, random: seeded(1) }).objects;
  const b = flightPattern({ houses: 6, random: seeded(2) }).objects;
  assert.notDeepEqual(a, b);
});

test("the flight's scheduler copes with a clock that runs late: every thing comes and is resolved once, in order", { timeout: 5000 }, async () => {
  const fake = createFakeIo({ script: [bot({ menu: "6", stopAfter: "flight_done" })] });
  const clock = fake.io.now;
  let late = 0;
  fake.io.now = () => clock() + (late += 37); // a slow machine: each look at the clock finds it later
  await runGame(fake.io, makeContent());
  assert.ok(fake.cats().includes("flight_done"));
  const spawns = fake.calls("flightSpawn");
  assert.equal(fake.calls("flightDrop").filter(([ok]) => ok).length, 3);
  assert.equal(fake.calls("flightHit").length + fake.calls("flightDrop").length, spawns.length);
  // things spawn in their order of the pattern's spawn times
  const order = fake.log.filter((e) => e.name === "factory.flightSpawn").map((e) => e.t);
  assert.ok(order.every((t, i) => i === 0 || t >= order[i - 1]));
});

test("the flight with no clock in the io uses the computer's", { timeout: 15000 }, async () => {
  const content = makeContent();
  const f = content.scenes.find((s) => s.id === "flight");
  Object.assign(f, { need: 0.5, rowMs: [30, 20], etaMs: 40, houseEtaMs: 60, windowMs: 30 });
  f.solo.houses = 2;
  const fake = createFakeIo({ script: [bot({ menu: "6", stopAfter: "flight_done" })] });
  delete fake.io.now;
  // with no io clock, the waits really pass: nextInput waits in real time when nobody presses
  const next = fake.io.nextInput;
  fake.io.nextInput = (options) => {
    const r = next(options);
    return options.timeoutMs > 0 && options.timeoutMs < 1000
      ? r.then((x) => x ?? new Promise((res) => setTimeout(() => res(null), options.timeoutMs)))
      : r;
  };
  await runGame(fake.io, content);
  assert.ok(fake.cats().includes("flight_done"));
  assert.equal(fake.calls("flightDrop").filter(([ok]) => ok).length, 2);
});
