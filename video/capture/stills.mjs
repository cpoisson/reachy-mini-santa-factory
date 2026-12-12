// Stills of every scene of the factory, for the art direction (1920x1080 PNG, muted, virtual
// clock): node capture/stills.mjs [name ...] [--out dir] [--seq ms] [--lang en|fr]
//
// Start the game first, from the repository root: ROBOT=mock PORT=4344 node server/index.js
// Each still is a fresh page: the factory is put in a state on the virtual clock, then one frame
// is saved as <out>/<name>.png (default: probe/stills/, not in git).
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { openPage } from "./cdp.mjs";
import { options, stack, HELPERS } from "../../web/engine/sleigh.js";

const URL_ = process.env.GAME_URL ?? "http://localhost:4344/demo.html?mute=1";
const BOOT = readFileSync(new URL("./boot.js", import.meta.url), "utf8");
const root = new URL("../", import.meta.url).pathname;
const args = process.argv.slice(2);
const outAt = args.indexOf("--out");
const out = outAt >= 0 ? resolve(args[outAt + 1]) : `${root}probe/stills`;
const seqAt = args.indexOf("--seq"); // --seq <ms>: frames every <ms> from the entry's { from } to its end
const every = seqAt >= 0 ? Number(args[seqAt + 1]) : 0;
const langAt = args.indexOf("--lang"); // the game's texts, from content/<lang>/ (French by default)
const lang = langAt >= 0 ? args[langAt + 1] : null;
if (lang && !/^[a-z]{2}$/.test(lang)) throw new Error("--lang takes a language of content/, like en or fr");
const names = args.filter((a, i) => !a.startsWith("--") && ![outAt, seqAt, langAt].some((at) => at >= 0 && i === at + 1));
mkdirSync(out, { recursive: true });

const F = "SHOT.F";
const story = (scene, clock) => [[0, `${F}.goTo("${scene}")`], [0, `${F}.setClock(${clock})`]];
const ODDITIES = ["penguin", "reindeer", "snowman", "teapot", "teddy", "spring", "cat", "elf", "flippers"];
const PLACES = ["red", "green", "yellow"];
// the finale of the Story: midnight, the four badges on the tray, Micro Duck with or without his hat
const ending = (hat = true) => [...story("finale", 24), [0, `${F}.setStory({ letter: false, badges: ["stamp", "bolt", "ribbon", "bell"] })`], [500, `${F}.duckHat(${hat})`]];
const picks = (on = true) => [0, `${F}.setPicks(${on ? '["red","green","yellow"]' : "null"})`];

// The sleigh puzzle, scripted: `moves` are [shape, pick] (pick null: the present is left waiting;
// a third "aim": it is aimed and left there), played with the engine's rules from `t0` on.
const PICKS = ["red", "green", "yellow"];
const PERFECT = [["big", "red"], ["tall", "yellow"], ["wide", "yellow"], ["tall", "red"], ["wide", "yellow"]];
const HOLES = [["tall", "green"], ["cube", "red"], ["wide", "yellow"], ["cube", "red"], ["wide", "red"], ["cube", "yellow"]];
function pack(moves, { rows = 4, t0 = 6500, perfect = false, ready = false } = {}) {
  const steps = [[t0, `${F}.setCount({ n: 0, total: ${rows} })`], [t0, `${F}.sleighBay(${rows})`]];
  let t = t0 + 800, heights = [0, 0, 0], strapped = 0, holes = 0;
  moves.forEach(([shape, pick, how], i) => {
    const offered = options(heights, shape, rows, PICKS);
    const next = moves[i + 1]?.[0];
    steps.push([t, `${F}.sleighPiece("${shape}", ${JSON.stringify(offered.map(({ pick, col, row }) => ({ pick, col, row })))}, ${next ? `"${next}"` : "null"})`]);
    steps.push([t + 1900, `${F}.setPicks(${JSON.stringify(offered.map((o) => o.pick))})`]);
    t += 2300;
    if (!pick) return;
    const at = offered.find((o) => o.pick === pick);
    if (!at) throw new Error(`pack: ${shape} does not go ${pick} on ${heights}`);
    steps.push([t, `${F}.sleighAim("${pick}")`], [t, `${F}.setPrompt("go")`]);
    t += 600;
    if (how === "aim") return;
    steps.push([t, `${F}.setPicks(null)`], [t, `${F}.setPrompt(null)`], [t, `${F}.sleighDrop("${pick}")`]);
    t += 1300;
    heights = stack(heights, shape, at.col, at.row);
    if (at.holes.length) {
      steps.push([t, `${F}.sleighFill(${JSON.stringify(at.holes)}, "${HELPERS[holes++ % HELPERS.length]}")`]);
      t += 2700;
    }
    const full = Math.min(...heights);
    if (full > strapped) {
      steps.push([t, `${F}.setCount({ n: ${full}, total: ${rows} })`], [t, `${F}.sleighRow(${JSON.stringify(Array.from({ length: full - strapped }, (_, k) => strapped + k))})`]);
      t += 800 + 700 * (full - strapped);
      strapped = full;
    }
  });
  if (perfect) {
    steps.push([t, `${F}.sleighPerfect()`]);
    t += 2100;
  }
  if (ready) {
    steps.push([t, `${F}.sleighReady()`]);
    t += 2900;
  }
  return { steps, end: t };
}

// [name, steps, ms]: steps are [ms, js] on the virtual clock; the still is taken at `ms`.
export const STILLS = [
  ["outside", [[0, `${F}.duckHat(false)`], [0, `${F}.setClock(19)`]], 1500],
  // the yard alone, for the window of Reachy's desk (desk/): Micro Duck kept off it
  ["yard", [[0, `${F}.duckHat(false)`], [0, `${F}.setClock(19)`], [200, `${F}._debug.duck.group.visible = false`]], 1500],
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
  // the present puzzle of the sleigh (#55): `pack(moves)` plays [shape, pick] moves by the engine's rules
  ["pack-hall", [...story("sleigh", 23)], 8000],
  ["pack-ghosts", [...story("sleigh", 23), ...pack([["big", "red"], ["tall", null]]).steps], pack([["big", "red"], ["tall", null]]).end, { from: 6500 }],
  ["pack-aim", [...story("sleigh", 23), ...pack([["wide", "yellow"], ["ell", "red", "aim"]]).steps], pack([["wide", "yellow"], ["ell", "red", "aim"]]).end + 300, { from: 9000 }],
  ["pack-row", [...story("sleigh", 23), ...pack([["jay", "red"], ["cube", "yellow"]]).steps], pack([["jay", "red"], ["cube", "yellow"]]).end - 700, { from: 12000 }],
  ["pack-hole", [...story("sleigh", 23), ...pack([["tall", "green"], ["wide", "red"], ["cube", null]]).steps], pack([["tall", "green"], ["wide", "red"], ["cube", null]]).end, { from: 11500 }],
  ["pack-perfect", [...story("sleigh", 23), ...pack(PERFECT, { perfect: true }).steps], pack(PERFECT, { perfect: true }).end, { from: pack(PERFECT).end - 1600 }],
  ["pack-ready", [...story("sleigh", 23), ...pack(PERFECT, { perfect: true, ready: true }).steps], pack(PERFECT, { perfect: true, ready: true }).end + 1200, { from: pack(PERFECT, { perfect: true }).end }],
  ["pack-holes-end", [...story("sleigh", 23), ...pack(HOLES, { ready: true }).steps], pack(HOLES, { ready: true }).end + 1200, { from: 9000 }],
  ["pack-gag", [...story("sleigh", 23), ...pack([["big", "red"]]).steps, [pack([["big", "red"]]).end, `${F}.duck("parcel")`]], pack([["big", "red"]]).end + 3300, { from: pack([["big", "red"]]).end }],
  ["pack-five", [...story("sleigh", 23), ...pack([["big", "yellow"], ["ell", null]], { rows: 5 }).steps], pack([["big", "yellow"], ["ell", null]], { rows: 5 }).end],
  ["pack-worry", [...story("sleigh", 23), [6500, `${F}.setStory({ letter: true, badges: ["stamp", "bolt", "ribbon"] })`], [6600, `${F}.storyBeat("worry")`]], 8600],
  ["pack-letter", [...story("sleigh", 23), [6500, `${F}.setStory({ letter: true, badges: ["stamp", "bolt", "ribbon"] })`], ...pack(PERFECT.slice(0, 3)).steps, [pack(PERFECT.slice(0, 3)).end, `${F}.storyBeat("letter_sleigh")`]], pack(PERFECT.slice(0, 3)).end + 4200, { from: pack(PERFECT.slice(0, 3)).end }],
  ["pack-feather", [...story("sleigh", 23), [6500, `${F}.setStory({ letter: true, badges: ["stamp", "bolt", "ribbon"] })`], ...pack(PERFECT.slice(0, 3)).steps, [pack(PERFECT.slice(0, 3)).end, `${F}.storyBeat("letter_sleigh")`]], pack(PERFECT.slice(0, 3)).end + 2600, { from: pack(PERFECT.slice(0, 3)).end }],
  ["pack-badge", [...story("sleigh", 23), [6500, `${F}.setStory({ letter: true, badges: ["stamp", "bolt", "ribbon"] })`], ...pack(PERFECT.slice(0, 3)).steps, [pack(PERFECT.slice(0, 3)).end, `${F}.storyBeat("badge", "bell")`]], pack(PERFECT.slice(0, 3)).end + 3200, { from: pack(PERFECT.slice(0, 3)).end }],
  ["pack-takeoff", [...story("sleigh", 23), ...pack(PERFECT, { perfect: true, ready: true }).steps, [pack(PERFECT, { perfect: true, ready: true }).end + 3000, `${F}.goTo("flight")`], [pack(PERFECT, { perfect: true, ready: true }).end + 8100, `${F}.takeoff()`]], pack(PERFECT, { perfect: true, ready: true }).end + 15500, { from: pack(PERFECT, { perfect: true, ready: true }).end + 8000 }],
  // the flight: the slingshot in the sleigh hall (#56), then the sky over the village
  ["sling-rest", [...story("flight", 23), [6500, `${F}.flightSling({ max: 1, need: 0.7 })`]], 7600],
  ["sling-half", [...story("flight", 23), [6500, `${F}.flightSling({ max: 1, need: 0.7 })`], [6600, `${F}.pullSling(0.45)`]], 8200, { from: 6600 }],
  ["sling-full", [...story("flight", 23), [6500, `${F}.flightSling({ max: 1, need: 0.7 })`], [6600, `${F}.pullSling(1)`]], 8300, { from: 6600 }],
  ["sling-release", [...story("flight", 24), [6500, `${F}.flightSling({ max: 1, need: 0.7 })`], [6600, `${F}.pullSling(1)`], [8000, `${F}.flightSling(null)`], [8000, `${F}.takeoff()`]], 9400, { from: 7900 }],
  ["sling-hop", [...story("flight", 23), [6500, `${F}.flightSling({ max: 1, need: 0.7 })`], [6600, `${F}.pullSling(0.3)`], [7800, `${F}.flightHop(0.3)`]], 9500, { from: 7700 }],
  ["sling-magic", [...story("flight", 23), [0, `${F}.duckHat(false)`], [0, `${F}.setStory({ letter: true, badges: ["stamp", "bolt", "ribbon", "bell"] })`], [6500, `${F}.storyBeat("recall", "stamp")`], [7500, `${F}.storyBeat("recall", "bolt")`], [8500, `${F}.storyBeat("recall", "ribbon")`], [9500, `${F}.storyBeat("recall", "bell")`], [10500, `${F}.duck("spark")`], [12500, `${F}.setClock(24)`], [12600, `${F}.flightSling({ max: 1, need: 0.7 })`], [12700, `${F}.pullSling(1)`], [14200, `${F}.flightSling(null)`], [14200, `${F}.takeoff()`]], 15600, { from: 6000 }],
  ["flight-1", [...story("flight", 24), [6600, `${F}.takeoff()`]], 8800, { from: 6600 }],
  ["flight-2", [...story("flight", 24), [6600, `${F}.takeoff()`], [12000, picks()], [12000, `${F}.flightSpawn("cloud", "red", 2600)`], [12300, `${F}.flightSpawn("star", "green", 3000)`], [12500, `${F}.flightSpawn("house", "yellow", 4200)`], [13000, `${F}.flightSpawn("star", "green", 3400)`]], 13700, { from: 12000 }],
  ["flight-3", [...story("flight", 24), [6600, `${F}.takeoff()`], [12000, picks()], [12000, `${F}.flightSpawn("star", "green", 1500)`], [13500, `${F}.flightHit("star", "green")`], [12200, `${F}.flightSpawn("star", "green", 2200)`], [14400, `${F}.flightHit("star", "green")`], [12300, `${F}.flightSpawn("star", "green", 2900)`], [15200, `${F}.flightHit("star", "green")`], [12400, `${F}.flightSpawn("house", "green", 4200)`], [16300, `${F}.flightDrop(true)`]], 18500, { from: 15600 }],
  ["flight-fireworks", [...story("flight", 24), [6600, `${F}.takeoff()`], [12000, picks()], [12000, `${F}.flightSpawn("house", "green", 3000)`], [15000, `${F}.flightDrop(true)`]], 16900, { from: 15000 }],
  ["flight-lane", [...story("flight", 24), [6600, `${F}.takeoff()`], [12000, picks()], [12000, `${F}.flightSpawn("house", "red", 3000)`], [12000, `${F}.flightSpawn("star", "yellow", 2600)`], [13000, `${F}.flightLane("red")`], [14600, `${F}.flightHit("miss", "yellow")`], [14700, `${F}.flightDrop(true)`]], 16400, { from: 12600 }],
  ["flight-cloud", [...story("flight", 24), [6600, `${F}.takeoff()`], [12000, picks()], [12000, `${F}.flightSpawn("cloud", "green", 2000)`], [14000, `${F}.flightHit("cloud", "green")`]], 14700, { from: 13000 }],
  // the village under the sleigh: the life scrolls with the ground (#56)
  ["village", [...story("flight", 24), [6600, `${F}.takeoff()`]], 16000, { from: 11000 }],
  ["village-wide", [...story("flight", 24), [6600, `${F}.takeoff()`], [11500, `SHOT.camL("sleigh", [0, 60, -40], [0, 0, -120])`]], 12500, { from: 11500 }],
  // the ending (#59): the letter, Micro Duck alone, the sack, the ducks, the hug, the dance, the picture
  ["finale-letter", [...ending(false), [7000, `${F}.showLetter(SHOT.screen.duckLetter)`]], 9000],
  ["finale-alone", [...ending(false), [7000, `${F}.flock("alone")`]], 13200, { from: 7000 }],
  ["finale-hat", [...ending(false), [7000, `${F}.storyBeat("honor")`], [10200, `${F}.duckHat(true)`]], 13800, { from: 7000 }],
  ["finale-sack", [...ending(), [7000, `${F}.flock("sack")`]], 11800, { from: 7000 }],
  ["finale-arrive", [...ending(), [7000, `${F}.flock("sack")`], [11800, `${F}.flock("arrive")`]], 24000, { from: 11800 }],
  ["finale-meet", [...ending(), [7000, `${F}.flock("meet")`]], 17000, { from: 7000 }],
  ["finale-dance", [...ending(), [7000, `${F}.flock("dance")`]], 16500, { from: 7000 }],
  ["finale-photo", [...ending(), [7000, `${F}.flock("meet")`], [7200, `${F}.flock("photo")`], [7300, `${F}.setSubtitle("Photo de famille. Serrez-vous bien. Même les canards, oui.")`]], 12600, { from: 7200 }],
  ["finale", [...ending(), [7000, `${F}.flock("meet")`], [7200, `${F}.flock("photo")`], [13000, `${F}.finale("Joyeux Noël")`]], 18500, { from: 13000 }],
  ["finale-de", [...ending(), [7000, `${F}.flock("meet")`], [7200, `${F}.flock("photo")`], [13000, `${F}.finale("Frohe Weihnachten")`]], 18500],
  // without the Story's beats (no friend came): the cast, the picture, the fireworks
  ["finale-plain", [...story("finale", 24), [500, `${F}.duckHat(true)`], [7000, `${F}.flock("photo")`], [12500, `${F}.finale("Joyeux Noël")`]], 17000, { from: 7000 }],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const todo = names.length ? STILLS.filter(([n]) => names.includes(n)) : STILLS;
if (!todo.length) throw new Error(`no still named ${names.join(", ")}`);

// SIZE=1440x1080 for another screen shape; CDP_PORT when another capture is running
const [width, height] = (process.env.SIZE ?? "1920x1080").split("x").map(Number);
const page = await openPage({ width, height, port: Number(process.env.CDP_PORT) || 9333 });
try {
  for (const [name, steps, ms, opt] of todo) {
    await page.goto(URL_);
    for (let i = 0; i < 100 && !(await page.eval("!!window.factory")); i++) await sleep(100);
    if (lang) await page.eval(`window.__PROMO_LANG = "${lang}"`);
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
