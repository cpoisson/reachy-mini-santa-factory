// Stills of every scene of the factory, for the art direction (1920x1080 PNG, muted, virtual
// clock): node capture/stills.mjs [name ...] [--out dir]
//
// Start the game first, from the repository root: ROBOT=mock PORT=4344 node server/index.js
// Each still is a fresh page: the factory is put in a state on the virtual clock, then one frame
// is saved as <out>/<name>.png (default: probe/stills/, not in git).
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { openPage } from "./cdp.mjs";

const URL_ = process.env.GAME_URL ?? "http://localhost:4344/demo.html?mute=1";
const BOOT = readFileSync(new URL("./boot.js", import.meta.url), "utf8");
const root = new URL("../", import.meta.url).pathname;
const args = process.argv.slice(2);
const outAt = args.indexOf("--out");
const out = outAt >= 0 ? resolve(args[outAt + 1]) : `${root}probe/stills`;
const seqAt = args.indexOf("--seq"); // --seq <ms>: frames every <ms> from the entry's { from } to its end
const every = seqAt >= 0 ? Number(args[seqAt + 1]) : 0;
const names = args.filter((a, i) => !a.startsWith("--") && (outAt < 0 || i !== outAt + 1) && (seqAt < 0 || i !== seqAt + 1));
mkdirSync(out, { recursive: true });

const F = "SHOT.F";
const story = (scene, clock) => [[0, `${F}.goTo("${scene}")`], [0, `${F}.setClock(${clock})`]];
const ODDITIES = ["penguin", "reindeer", "snowman", "teapot", "teddy", "spring", "cat", "elf", "flippers"];
const PLACES = ["red", "green", "yellow"];
const picks = (on = true) => [0, `${F}.setPicks(${on ? '["red","green","yellow"]' : "null"})`];

// [name, steps, ms]: steps are [ms, js] on the virtual clock; the still is taken at `ms`.
export const STILLS = [
  ["outside", [[0, `${F}.duckHat(false)`], [0, `${F}.setClock(19)`]], 1500],
  ["title", [[0, `${F}.showTitle(true)`]], 1500],
  ["duck-close", [[0, `${F}.duckHat(true)`], [100, `SHOT.cam([2.2, 2.4, 43.5], [2.6, 1.3, 37.5])`]], 1500],
  ["outside-duck", [[0, `${F}.duckHat(false)`], [0, `${F}.setClock(19)`], [200, `${F}.duck("slide_in")`]], 6500],
  ["door", [[0, `${F}.setClock(19)`], [100, `${F}.openDoor()`]], 3200],
  ["ride", [[0, `${F}.goTo("mail")`]], 1700],
  // the five games (#27); a 4th element { from } is where a --seq frame sequence starts
  ["mail-1", [...story("mail", 20), [6500, picks()], [6600, `${F}.mailLetter("green")`]], 8700, { from: 6600 }],
  ["mail-2", [...story("mail", 20), [6500, picks()], [6600, `${F}.mailLetter("green")`], [9400, `${F}.mailShuffle([["red","green"],["green","yellow"],["red","yellow"],["green","red"]], 800)`]], 9800, { from: 9400 }],
  ["mail-3", [...story("mail", 20), [6500, picks()], [6600, `${F}.mailLetter("green")`], [9400, `${F}.mailShuffle([["red","green"],["green","yellow"]], 600)`], [11000, `${F}.mailOpen("yellow", true)`]], 12300, { from: 11000 }],
  ["mail-shuffle", [...story("mail", 20), [6500, picks()], [6600, `${F}.mailLetter("green")`], [9400, `${F}.mailShuffle([["red","green"],["green","yellow"],["red","yellow"],["green","red"]], 800)`]], 12800, { from: 9400 }],
  ["mail-fast", [...story("mail", 20), [6500, picks()], [6600, `${F}.mailLetter("green")`], [9400, `${F}.mailShuffle([["red","green"],["green","yellow"],["red","yellow"],["green","red"],["red","yellow"],["green","yellow"]], 250)`]], 11000, { from: 9400 }],
  ["mail-miss", [...story("mail", 20), [6500, picks()], [6600, `${F}.mailOpen("red", false)`]], 7700, { from: 6600 }],
  ["machine-1", [...story("machine", 21), [6500, picks()], [6500, `${F}.machineOrder({ slot: "feet", pickId: "green" })`], [6600, `${F}.machineStage("head")`]], 8200],
  ["machine-2", [...story("machine", 21), [6500, picks()], [6500, `${F}.machineOrder({ slot: "feet", pickId: "green" })`], [6600, `${F}.machineStage("head")`], [7600, `${F}.machineFeed("head", "yellow")`], [8800, `${F}.machineStage("body")`], [9600, `${F}.machineFeed("body", "red")`], [10800, `${F}.machineStage("feet")`]], 11800, { from: 7600 }],
  ["machine-3", [...story("machine", 21), [6500, `${F}.machineRun({ head: "yellow", body: "yellow", feet: "green" })`]], 11600, { from: 6500 }],
  ["machine-4", [...story("machine", 21), [6500, `${F}.machineRun({ head: "green", body: "green", feet: "yellow" })`]], 11200, { from: 9000 }],
  ["machine-5", [...story("machine", 21), [6500, `${F}.machineRun({ head: "red", body: "red", feet: "red" })`]], 11200, { from: 9000 }],
  // wrap (#54): the wheel run and the three parcels; each oddity as it lands (`wrap-odd-*`) and with
  // a big hint (`wrap-hint-*`); a perfect parcel, the reveal, the three gags of the wheel
  ["wrap", [...story("wrap", 22), [6500, `${F}.wrapRun("reindeer", "green")`], [11500, picks()]], 12500, { from: 6500 }],
  ...ODDITIES.flatMap((id, i) => [
    [`wrap-odd-${id}`, [...story("wrap", 22), [6500, `${F}.wrapRun("${id}", "${PLACES[i % 3]}")`], [11500, picks()]], 13200, { from: 11600 }],
    [`wrap-hint-${id}`, [...story("wrap", 22), [6500, `${F}.wrapRun("${id}", "${PLACES[i % 3]}")`], [11500, picks()], [11600, `${F}.wrapHint(2)`]], 13600, { from: 11600 }],
  ]),
  ["wrap-hint3", [...story("wrap", 22), [6500, `${F}.wrapRun("cat", "red")`], [11500, picks()], [11600, `${F}.wrapHint(3)`]], 13600, { from: 11600 }],
  ["wrap-perfect", [...story("wrap", 22), [6500, `${F}.wrapRun("teddy", "yellow")`], [11600, `${F}.wrapPerfect("red")`], [13600, `${F}.wrapHint(1)`]], 14200, { from: 11600 }],
  ...ODDITIES.map((id, i) => [`wrap-reveal-${id}`, [...story("wrap", 22), [6500, `${F}.wrapRun("${id}", "${PLACES[i % 3]}")`], [11600, `${F}.wrapReveal()`]], 13700, { from: 11600 }]),
  ["wrap-reveal", [...story("wrap", 22), [6500, `${F}.wrapRun("penguin", "red")`], [11600, `${F}.wrapReveal()`]], 16500, { from: 11600 }],
  ...["wheel_loop", "wheel_mummy", "wheel_away"].map((gag) => [`wrap-gag-${gag}`, [...story("wrap", 22), [6500, `${F}.duck("${gag}")`]], 17500, { from: 6500 }]),
  ["wrap-worry", [...story("wrap", 22), [6500, `${F}.setStory({ letter: true, badges: ["stamp", "bolt"] })`], [6600, `${F}.storyBeat("worry")`]], 8600, { from: 6600 }],
  ["wrap-letter", [...story("wrap", 22), [6500, `${F}.setStory({ letter: true, badges: ["stamp", "bolt"] })`], [6600, `${F}.storyBeat("letter_wrap")`]], 16600, { from: 6600 }],
  ["wrap-badge", [...story("wrap", 22), [6500, `${F}.setStory({ letter: true, badges: ["stamp", "bolt"] })`], [6600, `${F}.storyBeat("badge", "ribbon")`]], 9600, { from: 6600 }],
  ["crane-1", [...story("sleigh", 23), [6500, `${F}.setPicks(null)`], [6500, `${F}.sleighSwing(2, 2400)`]], 9200, { from: 6500 }],
  ["crane-2", [...story("sleigh", 23), ...[0, 1, 2, 3, 4, 5].flatMap((i) => [[6500 + i * 2600, `${F}.sleighSwing(${[2, 3, 1, 2, 3, 2][i]}, 2000)`], [6500 + i * 2600 + 1700, `${F}.sleighDrop()`], [6500 + i * 2600 + 1700, `${F}.sleighLand("${["perfect", "ok", "perfect", "ok", "ok", "perfect"][i]}", ${[0, 0.3, 0.3, 0.6, 0.8, 0.8][i]})`]]), [22400, `${F}.sleighSwing(1, 2000)`]], 23400, { from: 21000 }],
  ["crane-3", [...story("sleigh", 23), [6500, `${F}.sleighSwing(2, 2000)`], [8200, `${F}.sleighDrop()`], [8200, `${F}.sleighLand("slip", 0)`]], 11500, { from: 8200 }],
  ["crane-ready", [...story("sleigh", 23), [6500, `${F}.sleighSwing(2, 2000)`], [8200, `${F}.sleighDrop()`], [8200, `${F}.sleighLand("perfect", 0)`], [9500, `${F}.sleighReady()`]], 12000, { from: 9500 }],
  ["flight", [...story("flight", 23), [6500, `${F}.flightCharge(0.6)`]], 8000],
  ["flight-1", [...story("flight", 24), [6500, `${F}.flightCharge(1)`], [6600, `${F}.takeoff()`]], 8800, { from: 6600 }],
  ["flight-2", [...story("flight", 24), [6500, `${F}.flightCharge(1)`], [6600, `${F}.takeoff()`], [12000, picks()], [12000, `${F}.flightSpawn("cloud", "red", 2600)`], [12300, `${F}.flightSpawn("star", "green", 3000)`], [12500, `${F}.flightSpawn("house", "yellow", 4200)`], [13000, `${F}.flightSpawn("star", "green", 3400)`]], 13700, { from: 12000 }],
  ["flight-3", [...story("flight", 24), [6500, `${F}.flightCharge(1)`], [6600, `${F}.takeoff()`], [12000, picks()], [12000, `${F}.flightSpawn("star", "green", 1500)`], [13500, `${F}.flightHit("star", "green")`], [12200, `${F}.flightSpawn("star", "green", 2200)`], [14400, `${F}.flightHit("star", "green")`], [12300, `${F}.flightSpawn("star", "green", 2900)`], [15200, `${F}.flightHit("star", "green")`], [12400, `${F}.flightSpawn("house", "green", 4200)`], [16300, `${F}.flightDrop(true)`]], 17500, { from: 15600 }],
  ["flight-lane", [...story("flight", 24), [6500, `${F}.flightCharge(1)`], [6600, `${F}.takeoff()`], [12000, picks()], [12000, `${F}.flightSpawn("house", "red", 3000)`], [12000, `${F}.flightSpawn("star", "yellow", 2600)`], [13000, `${F}.flightLane("red")`], [14600, `${F}.flightHit("miss", "yellow")`], [14700, `${F}.flightDrop(true)`]], 16400, { from: 12600 }],
  ["flight-cloud", [...story("flight", 24), [6500, `${F}.flightCharge(1)`], [6600, `${F}.takeoff()`], [12000, picks()], [12000, `${F}.flightSpawn("cloud", "green", 2000)`], [14000, `${F}.flightHit("cloud", "green")`]], 14700, { from: 13000 }],
  ["finale", [...story("finale", 24), [500, `${F}.duckHat(true)`], [9000, `${F}.finale("Joyeux Noël")`]], 12500],
  ["finale-de", [...story("finale", 24), [500, `${F}.duckHat(true)`], [9000, `${F}.finale("Frohe Weihnachten")`]], 12500],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const todo = names.length ? STILLS.filter(([n]) => names.includes(n)) : STILLS;
if (!todo.length) throw new Error(`no still named ${names.join(", ")}`);

const page = await openPage();
try {
  for (const [name, steps, ms, opt] of todo) {
    await page.goto(URL_);
    for (let i = 0; i < 100 && !(await page.eval("!!window.factory")); i++) await sleep(100);
    await page.eval(BOOT);
    for (let i = 0; i < 100 && !(await page.eval("!!window.SHOT")); i++) await sleep(100);
    await sleep(800); // the models (GLB) load on the real clock
    await page.advance(300);
    const queue = [...steps].sort((a, b) => a[0] - b[0]);
    let t = 0, frame = 0;
    const from = every ? opt?.from ?? ms : Infinity;
    let nextShot = from;
    while (t < ms) {
      while (queue.length && queue[0][0] <= t) await page.eval(`void (${queue.shift()[1]})`);
      if (t >= nextShot) {
        await page.shot(`${out}/${name}-${String(frame++).padStart(3, "0")}.png`);
        nextShot += every;
      }
      const step = Math.min(100, ms - t, queue.length ? Math.max(1, queue[0][0] - t) : 100, Number.isFinite(nextShot) ? Math.max(1, nextShot - t) : 100);
      await page.advance(step);
      t += step;
    }
    await page.shot(`${out}/${name}.png`);
    console.log(`${out}/${name}.png`);
  }
  if (page.logs.length) console.log("page warnings:\n" + [...new Set(page.logs)].slice(0, 20).join("\n"));
} finally {
  await page.close();
}
