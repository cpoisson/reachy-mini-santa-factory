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
const names = args.filter((a, i) => !a.startsWith("--") && i !== outAt + 1);
mkdirSync(out, { recursive: true });

const F = "SHOT.F";
const story = (scene, clock) => [[0, `${F}.goTo("${scene}")`], [0, `${F}.setClock(${clock})`]];
const picks = (on = true) => [0, `${F}.setPicks(${on ? '["red","green","yellow"]' : "null"})`];

// [name, steps, ms]: steps are [ms, js] on the virtual clock; the still is taken at `ms`.
export const STILLS = [
  ["outside", [[0, `${F}.duckHat(false)`], [0, `${F}.setClock(19)`]], 1500],
  ["title", [[0, `${F}.showTitle(true)`]], 1500],
  ["duck-close", [[0, `${F}.duckHat(true)`], [100, `SHOT.cam([2.2, 2.4, 43.5], [2.6, 1.3, 37.5])`]], 1500],
  ["outside-duck", [[0, `${F}.duckHat(false)`], [0, `${F}.setClock(19)`], [200, `${F}.duck("slide_in")`]], 6500],
  ["door", [[0, `${F}.setClock(19)`], [100, `${F}.openDoor()`]], 3200],
  ["ride", [[0, `${F}.goTo("mail")`]], 1700],
  ["mail", [...story("mail", 20), [6500, picks()], [6600, `${F}.mailLetter("red")`], [7000, `${F}.setSubtitle("Bienvenue au tri du courrier ! Chaque lettre va dans son sac.")`]], 9000],
  ["machine", [...story("machine", 21), [6500, picks()], [6500, `${F}.machineOrder("teddy")`], [7000, `${F}.machineFeed("red")`], [7600, `${F}.machineFeed("yellow")`], [7900, `${F}.setObjective({ steps: ["red","yellow","green"], done: 2 })`]], 9000],
  ["machine-toy", [...story("machine", 21), [6500, `${F}.machineOrder("teddy")`], [6800, `${F}.machineRun("teddy")`]], 10200],
  ["wrap", [...story("wrap", 22), [6500, picks()], [6600, `${F}.wrapAdd("red")`], [7200, `${F}.wrapAdd("green")`], [7800, `${F}.wrapAdd("yellow")`], [8300, `${F}.setCount({ n: 3, total: 6 })`]], 9500],
  ["sleigh", [...story("sleigh", 23), [6500, `${F}.setPicks(["red","yellow"])`], [6500, `${F}.sleighOffer(2)`], [7600, `${F}.sleighLoad("left", -2)`], [8500, `${F}.sleighOffer(3)`]], 10000],
  ["sleigh-spill", [...story("sleigh", 23), [6500, `${F}.setPicks(["red","yellow"])`], [6500, `${F}.sleighOffer(3)`], [7600, `${F}.sleighLoad("right", 6)`], [9000, `${F}.sleighSpill()`]], 11500],
  ["sleigh-ready", [...story("sleigh", 23), [6500, `${F}.sleighReady()`]], 9000],
  ["flight", [...story("flight", 23), [6500, `${F}.flightCharge(0.6)`]], 8000],
  ["takeoff-a", [...story("flight", 24), [6500, `${F}.flightCharge(1)`], [6600, `${F}.takeoff()`]], 7700],
  ["takeoff-b", [...story("flight", 24), [6500, `${F}.flightCharge(1)`], [6600, `${F}.takeoff()`]], 8600],
  ["takeoff-c", [...story("flight", 24), [6500, `${F}.flightCharge(1)`], [6600, `${F}.takeoff()`]], 9600],
  ["flight-air", [...story("flight", 24), [6500, `${F}.flightCharge(1)`], [6600, `${F}.takeoff()`], [12000, picks()], [12000, `${F}.flightHouse("red", 6000)`]], 14500],
  ["finale", [...story("finale", 24), [500, `${F}.duckHat(true)`], [9000, `${F}.finale("Joyeux Noël")`]], 12500],
  ["finale-de", [...story("finale", 24), [500, `${F}.duckHat(true)`], [9000, `${F}.finale("Frohe Weihnachten")`]], 12500],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const todo = names.length ? STILLS.filter(([n]) => names.includes(n)) : STILLS;
if (!todo.length) throw new Error(`no still named ${names.join(", ")}`);

const page = await openPage();
try {
  for (const [name, steps, ms] of todo) {
    await page.goto(URL_);
    for (let i = 0; i < 100 && !(await page.eval("!!window.factory")); i++) await sleep(100);
    await page.eval(BOOT);
    for (let i = 0; i < 100 && !(await page.eval("!!window.SHOT")); i++) await sleep(100);
    await sleep(800); // the models (GLB) load on the real clock
    await page.advance(300);
    const queue = [...steps].sort((a, b) => a[0] - b[0]);
    let t = 0;
    while (t < ms) {
      while (queue.length && queue[0][0] <= t) await page.eval(`void (${queue.shift()[1]})`);
      const step = Math.min(100, ms - t, queue.length ? Math.max(1, queue[0][0] - t) : 100);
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
