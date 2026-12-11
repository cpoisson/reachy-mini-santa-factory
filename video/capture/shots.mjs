// The shots of the promo. Each one: `setup` steps (not filmed) during `setupMs`, then `actions`
// filmed for `ms`. A step is [ms, js]: js runs in the page at that virtual time, with SHOT.F the
// factory (docs/specs/contract.md, route F) and SHOT.cam(p0, look0, p1, look1, ms, ease) a camera
// move. Shot times are written on the music's grid (src/lib.rs): one bar of Jingle Bells is
// 1818 ms, the Silent Night intro 5455 ms. The edit picks its part of each shot in src/lib.rs.
const F = "SHOT.F";
const BAR = 240000 / 132; // 1818.18 ms
const SN = 6 * (60000 / 66); // 5454.5 ms
const story = (scene, clock) => [[0, `${F}.goTo("${scene}")`], [0, `${F}.duckHat(false)`], [0, `${F}.setClock(${clock})`]];
const ms = (t) => Math.round(t);

export const SHOTS = [
  // One take from the snow into the mail room: the box at night, Micro Duck slides in (no hat
  // yet), the door opens on the first bar of Jingle Bells, the camera rides in, a letter is
  // sorted into the red bag and the next one lands on Micro Duck's head.
  {
    name: "intro",
    setupMs: 600,
    setup: [[0, `${F}.duckHat(false)`], [0, `${F}.setClock(19)`]],
    ms: ms(SN + 4 * BAR + 800),
    actions: [
      [0, `SHOT.cam([0, 17, 98], [0, 15, 0], [0, 6, 56], [0, 12.5, 0], ${ms(SN)}, "out")`],
      [1300, `${F}.duck("slide_in")`],
      [ms(SN), `SHOT.free()`],
      [ms(SN), `${F}.openDoor()`],
      [ms(SN + 0.75 * BAR), `${F}.goTo("mail")`],
      [ms(SN + 1.6 * BAR), `${F}.setClock(20)`],
      [ms(SN + 2.1 * BAR), `${F}.mailLetter("red")`],
      [ms(SN + 2.7 * BAR), `${F}.mailOpen("red", true)`],
      [ms(SN + 3.1 * BAR), `${F}.duck("letter")`],
    ],
  },
  {
    name: "machine",
    setupMs: 7000,
    setup: story("machine", 21),
    ms: 4200,
    actions: [
      [0, `SHOT.cam([-1, 4.9, -7], [10.6, 2.7, -7], [1.2, 4.5, -7], [10.6, 2.6, -7], 4200, "linear")`],
      [0, `${F}.machineOrder({ slot: "feet", pickId: "green" })`],
      [150, `${F}.machineFeed("head", "red")`],
      [450, `${F}.machineFeed("body", "yellow")`],
      [750, `${F}.machineFeed("feet", "green")`],
      [1050, `${F}.machineRun({ head: "red", body: "yellow", feet: "green" })`],
    ],
  },
  {
    name: "wrap",
    setupMs: 7000,
    setup: story("wrap", 22),
    ms: 4200,
    actions: [
      [0, `SHOT.cam([2.5, 5.4, -18], [-10, 2.2, -18], [0.6, 4.9, -18], [-10, 2.1, -18], 4200, "linear")`],
      [0, `${F}.wrapBeat(450)`],
      [100, `${F}.wrapAdd("red", true)`],
      [550, `${F}.wrapAdd("green", true)`],
      [1000, `${F}.wrapAdd("yellow", true)`],
      [1450, `${F}.wrapFinish(true)`],
    ],
  },
  {
    name: "sleigh",
    setupMs: 7000,
    setup: story("sleigh", 23),
    ms: 4200,
    actions: [
      [0, `SHOT.cam([0, 6, -20.8], [0, 2.2, -33.2], [0, 5.2, -23.2], [0, 2.2, -33.2], 4200, "linear")`],
      [0, `${F}.sleighSwing(2, 1600)`],
      [1500, `${F}.sleighDrop()`],
      [1500, `${F}.sleighLand("perfect", 0)`],
      [2000, `${F}.sleighSwing(1, 1600)`],
      [3300, `${F}.sleighDrop()`],
      [3300, `${F}.sleighLand("ok", 0.3)`],
    ],
  },
  // Micro Duck's mystery letter over the sleigh, then midnight: the clock rings, his quack is the
  // spark the magic lacked, the gauge fills and the sleigh takes off through the big arch.
  {
    name: "midnight",
    setupMs: 7000,
    setup: [...story("flight", 23), [6500, `${F}.flightCharge(0.85)`]],
    ms: ms(4 * BAR + 800),
    actions: [
      [0, `SHOT.cam([0, 10.4, -12.5], [0, 3.2, -35], [0, 8.8, -17.5], [0, 3.2, -35], ${ms(2 * BAR)}, "out")`],
      [ms(2 * BAR), `SHOT.free()`],
      [150, `${F}.showLetter(SHOT.screen.duckLetter)`],
      [ms(1.75 * BAR), `${F}.showLetter(null)`],
      [ms(2 * BAR), `${F}.setClock(24)`],
      [ms(2 * BAR + 50), `${F}.duck("spark")`],
      [ms(2 * BAR + 100), `${F}.flightCharge(1)`],
      [ms(2 * BAR + 200), `${F}.takeoff()`],
    ],
  },
  {
    name: "round",
    setupMs: 14000,
    setup: [...story("flight", 24), [6500, `${F}.flightCharge(1)`], [7000, `${F}.takeoff()`]],
    ms: 4200,
    actions: [
      [0, `${F}.flightSpawn("house", "green", 1500)`],
      [1250, `${F}.flightDrop(true)`],
    ],
  },
  // The finale: Santa gives Micro Duck his hat (close on him), then everyone says Merry Christmas
  // (the game's own words are left out: the edit writes them, bigger).
  {
    name: "hat",
    setupMs: 8000,
    setup: story("finale", 24),
    ms: 4200,
    actions: [
      [0, `SHOT.cam([0, 3.4, 30], [0, 2.5, 21.7], [0, 2.35, 27.6], [0, 1.75, 21.7], 3600, "smooth")`],
      [250, `${F}.duckHat(true)`],
    ],
  },
  {
    name: "noel",
    setupMs: 8000,
    setup: [...story("finale", 24), [500, `${F}.duckHat(true)`]],
    ms: 7500,
    actions: [
      [0, `SHOT.cam([0, 3.4, 31], [0, 4.6, 8], [0, 6.4, 44], [0, 9.6, 8], 7500, "out")`],
      [0, `${F}.finale(" ")`],
    ],
  },
  {
    name: "reachy",
    setupMs: 8000,
    setup: [...story("finale", 24), [500, `${F}.duckHat(true)`]],
    ms: 4500,
    actions: [
      [0, `SHOT.cam([5.0, 1.8, 25.6], [5.15, 1.25, 20.1], [5.3, 1.6, 24.2], [5.35, 1.2, 20.1], 4500, "linear")`],
      [0, `${F}.finale(" ")`],
    ],
  },
];
