// The shots of the promo. Each one: `setup` steps (not filmed) during `setupMs`, then `actions`
// filmed for `ms`. A step is [ms, js]: js runs in the page at that virtual time, with SHOT.F the
// factory (docs/specs/contract.md, route F) and SHOT.cam(p0, look0, p1, look1, ms, ease) a camera
// move. Shot times are written on the music's grid (src/lib.rs): one bar of Jingle Bells is
// 1818 ms, one beat 455 ms. The edit picks its part of each shot in src/lib.rs.
const F = "SHOT.F";
const BAR = 240000 / 132; // 1818.18 ms
const BEAT = BAR / 4; // 454.5 ms
const ms = (t) => Math.round(t);
const go = (scene) => [[0, `${F}.goTo("${scene}")`], [0, `${F}.duckHat(false)`]];
const MODES = `[
  { key: "1", id: "story", label: "Mode Histoire" },
  { key: "2", id: "mail", label: "Le courrier", hint: "Retrouve la lettre dans les sacs" },
  { key: "3", id: "machine", label: "La machine", hint: "Invente ton jouet" },
  { key: "4", id: "wrap", label: "L'emballage", hint: "Trouve le paquet bizarre" },
  { key: "5", id: "sleigh", label: "Le traîneau", hint: "Range les cadeaux dans la hotte" },
  { key: "6", id: "flight", label: "La tournée", hint: "Vole et livre les cadeaux" }]`;

export const SHOTS = [
  // the house at night, from high over the firs down to the rink
  {
    name: "house",
    setupMs: 600,
    setup: [[0, `${F}.duckHat(false)`]],
    ms: 4500,
    actions: [[0, `SHOT.cam([0, 17, 98], [0, 17.5, 0], [0, 8, 66], [0, 15, 0], 4500, "out")`]],
  },
  // Micro Duck skates in, one pirouette too many, a belly slide into the snowman: the hat flies
  // (the game's own camera follows him)
  {
    name: "rink",
    setupMs: 600,
    setup: [[0, `${F}.duckHat(false)`]],
    ms: 7500,
    actions: [[0, `${F}.duck("slide_in")`]],
  },
  // the storybook menu over the snowy night
  {
    name: "menu",
    setupMs: 1500,
    setup: [[0, `${F}.duckHat(false)`]],
    ms: 2500,
    actions: [[0, `${F}.showMenu(${MODES})`]],
  },
  // the door opens and the camera rides in, past Micro Duck (the edit cuts before the mail room:
  // the duck stays outside, so he never jumps from one stage to another in the frame)
  {
    name: "door",
    setupMs: 600,
    setup: [[0, `${F}.duckHat(false)`]],
    ms: 5000,
    actions: [
      [0, `SHOT.cam([0, 4.4, 42.5], [0, 5.6, 0], [0, 4.4, 4], [0, 4, -10], 3500, "smooth")`],
      [300, `${F}.openDoor()`],
    ],
  },
  // the shell game: the golden letter drops into the middle sack, three swaps, the right sack
  {
    name: "mail",
    setupMs: 7000,
    setup: go("mail"),
    ms: 5200,
    actions: [
      [0, `SHOT.camL("mail", [0, 5.6, 10.2], [0, 1.5, -0.8], [0, 4.9, 8.8], [0, 1.6, -0.6], 5200, "linear")`],
      [0, `${F}.mailLetter("green")`],
      [2000, `${F}.mailShuffle([["green","red"],["red","yellow"],["green","red"]], 380)`],
      [3300, `${F}.mailOpen("yellow", true)`],
    ],
  },
  // the toy inventor: head, body, feet into the hoppers, the lever, the toy pops out
  {
    name: "machine",
    setupMs: 7000,
    setup: [...go("machine"), [6500, `${F}.machineOrder({ slot: "feet", pickId: "green" })`], [6600, `${F}.machineStage("head")`]],
    ms: 7500,
    actions: [
      [0, `SHOT.camL("machine", [-0.6, 5.4, 10.4], [-1.2, 3.2, -1], [-1.6, 4.4, 9.4], [-1.8, 2.4, -0.6], 7500, "linear")`],
      [0, `${F}.machineFeed("head", "yellow")`],
      [450, `${F}.machineStage("body")`],
      [500, `${F}.machineFeed("body", "red")`],
      [950, `${F}.machineStage("feet")`],
      [1000, `${F}.machineFeed("feet", "green")`],
      [1450, `${F}.machineRun({ head: "yellow", body: "red", feet: "green" })`],
    ],
  },
  // spot the odd parcel: Micro Duck's wheel has run, three parcels stand, the reindeer's one bursts open
  {
    name: "wrap",
    setupMs: 12500,
    setup: [...go("wrap"), [7000, `${F}.wrapRun("reindeer", "green")`]],
    ms: 4600,
    actions: [
      [0, `SHOT.camL("wrap", [0, 7.6, 11.6], [0, 1.0, -1.5], [0, 6.6, 10.2], [0, 1.0, -1.3], 4600, "linear")`],
      [400, `${F}.wrapHint(2)`],
      [1800, `${F}.wrapReveal()`],
    ],
  },
  // the sleigh's load bay: two presents already in, a third one is aimed and dropped, the row is strapped
  {
    name: "sleigh",
    setupMs: 15000,
    setup: [
      ...go("sleigh"),
      [6500, `${F}.sleighBay(4)`],
      [7300, `${F}.sleighPiece("big", [{ pick: "red", col: 0, row: 0 }, { pick: "yellow", col: 1, row: 0 }], "tall")`],
      [9600, `${F}.sleighDrop("red")`],
      [10900, `${F}.sleighPiece("tall", [{ pick: "red", col: 0, row: 2 }, { pick: "green", col: 1, row: 2 }, { pick: "yellow", col: 2, row: 0 }], "wide")`],
    ],
    ms: 5000,
    actions: [
      [300, `${F}.sleighAim("green")`],
      [1100, `${F}.sleighAim("yellow")`],
      [1900, `${F}.sleighDrop("yellow")`],
      [3200, `${F}.sleighRow([0, 1])`],
    ],
  },
  // the slingshot: the sleigh is pulled all the way back on the elastic, let go, and shoots out
  // through the big arch
  {
    name: "takeoff",
    setupMs: 7000,
    setup: [...go("flight"), [6500, `${F}.flightSling({ max: 1, need: 0.7 })`]],
    ms: 5000,
    actions: [
      [0, `${F}.pullSling(1)`],
      [1500, `${F}.flightSling(null)`],
      [1500, `${F}.takeoff()`],
    ],
  },
  // three lanes over the village: a star caught, a cloud dodged, a present into a chimney
  {
    name: "lanes",
    setupMs: 14000,
    setup: [...go("flight"), [6600, `${F}.takeoff()`]],
    ms: 5000,
    actions: [
      [0, `${F}.flightSpawn("star", "green", 1000)`],
      [1000, `${F}.flightHit("star", "green")`],
      [200, `${F}.flightSpawn("cloud", "green", 2200)`],
      [1300, `${F}.flightLane("red")`],
      [2200, `${F}.flightHit("miss", "green")`],
      [400, `${F}.flightSpawn("star", "red", 2000)`],
      [2400, `${F}.flightHit("star", "red")`],
      [600, `${F}.flightSpawn("house", "red", 2900)`],
      [3450, `${F}.flightDrop(true)`],
    ],
  },
  // the finale: the hat comes down on Micro Duck (close on him)
  {
    name: "hat",
    setupMs: 8000,
    setup: go("finale"),
    ms: 4000,
    actions: [
      [0, `SHOT.cam([0, 3.3, 29.5], [0, 2.5, 21.7], [0, 2.6, 26.7], [0, 2.15, 21.7], 3600, "smooth")`],
      [0, `${F}.duckHat(true)`],
    ],
  },
  // his wish come true: his quack is answered and the ten ducks of every colour hug him (the
  // game's own close camera)
  {
    name: "friends",
    setupMs: 8000,
    setup: [...go("finale"), [500, `${F}.duckHat(true)`]],
    ms: 11000,
    actions: [[0, `${F}.flock("meet")`]],
  },
  // everyone dances, the friends too, the camera rises to the fireworks (the game's own words are
  // left out: the edit writes them, bigger)
  {
    name: "noel",
    setupMs: 18000,
    setup: [...go("finale"), [500, `${F}.duckHat(true)`], [6000, `${F}.flock("meet")`]],
    ms: 5000,
    actions: [
      [0, `SHOT.cam([0, 3.4, 31], [0, 4.6, 8], [0, 6.4, 42], [0, 9.6, 8], 5000, "out")`],
      [0, `${F}.finale(" ")`],
    ],
  },
  // the group picture: everyone squeezes in, the flash, the framed picture (under the end card)
  {
    name: "photo",
    setupMs: 18000,
    setup: [...go("finale"), [500, `${F}.duckHat(true)`], [6000, `${F}.flock("meet")`]],
    ms: 7000,
    actions: [[0, `${F}.flock("photo")`]],
  },
];
