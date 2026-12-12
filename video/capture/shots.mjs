// The shots of the promo. Each one: `setup` steps (not filmed) during `setupMs`, then `actions`
// filmed for `ms`. A step is [ms, js]: js runs in the page at that virtual time, with SHOT.F the
// factory (docs/specs/contract.md, route F) and SHOT.cam(p0, look0, p1, look1, ms, ease) a camera
// move. One bar of Jingle Bells is 1818 ms, one beat 455 ms. The edit picks its part of each shot
// in src/lib.rs. Nothing here is written in a language: the menu, the letter and the signs come
// from the pack the capture was started with (SHOT.modes, SHOT.screen).
const F = "SHOT.F";
const go = (scene) => [[0, `${F}.goTo("${scene}")`], [0, `${F}.duckHat(false)`]];
// the finale of the Story: midnight, the four badges, Micro Duck with or without his elf hat
const ending = (hat = true) => [
  [0, `${F}.goTo("finale")`],
  [0, `${F}.setClock(24)`],
  [0, `${F}.setStory({ letter: false, badges: ["stamp", "bolt", "ribbon", "bell"] })`],
  [500, `${F}.duckHat(${hat})`],
];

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
    actions: [[0, `${F}.showMenu(SHOT.modes)`]],
  },
  // the door opens and the camera rides in, past Micro Duck (the edit cuts before the mail room:
  // the duck stays outside, so he never jumps from one stage to another in the frame)
  {
    name: "door",
    setupMs: 600,
    setup: [[0, `${F}.duckHat(false)`]],
    ms: 4000,
    actions: [
      [0, `SHOT.cam([0, 4.4, 42.5], [0, 5.6, 0], [0, 4.4, 4], [0, 4, -10], 2600, "smooth")`],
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
  // the toy machine (gear puzzle): three gears fitted one after the other, the gears turn and the
  // toy pops out
  {
    name: "machine",
    setupMs: 7200,
    setup: [...go("machine"), [6500, `${F}.machineGears(["small", "medium", "big"])`], [6900, `${F}.machineOffer(0, { red: "small", green: "big", yellow: "medium" })`]],
    ms: 8500,
    actions: [
      [300, `${F}.machineFit(0, "red")`],
      [1300, `${F}.machineOffer(1, { red: "big", green: "medium", yellow: "small" })`],
      [1600, `${F}.machineFit(1, "green")`],
      [2600, `${F}.machineOffer(2, { red: "big", green: "small", yellow: "medium" })`],
      [2900, `${F}.machineFit(2, "red")`],
      [3900, `${F}.machineOffer(null, null)`],
      [4200, `${F}.machineRun({ head: "yellow", body: "red", feet: "green" })`],
    ],
  },
  // spot the odd parcel: Micro Duck runs in his paper wheel, three parcels land on the plates, the
  // one with antlers glows and bursts open on a reindeer
  {
    name: "wrap",
    setupMs: 9000,
    setup: [...go("wrap"), [7000, `${F}.wrapRun("reindeer", "green")`]],
    ms: 5000,
    actions: [
      [0, `SHOT.camL("wrap", [0, 7.6, 11.6], [0, 1.0, -1.5], [0, 6.6, 10.2], [0, 1.0, -1.3], 5000, "linear")`],
      [1700, `${F}.wrapHint(2)`],
      [2500, `${F}.wrapReveal()`],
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
  // the slingshot: the sleigh is pulled back on its garland elastic between the candy-cane posts,
  // the elastic snaps (2200 ms) and the sleigh shoots out through the big arch
  {
    name: "takeoff",
    setupMs: 7000,
    setup: [...go("flight"), [0, `${F}.setClock(24)`], [6500, `${F}.flightSling({ max: 1, need: 0.7 })`]],
    ms: 6000,
    actions: [
      [300, `${F}.pullSling(1)`],
      [2200, `${F}.flightSling(null)`],
      [2200, `${F}.takeoff()`],
    ],
  },
  // the launch as the game plays it now (#129, #141, #159): the doors slide open on the night, the
  // elastic is pulled all the way, and the sleigh flies the moment it is let go
  {
    name: "launch",
    setupMs: 6600,
    setup: [...go("flight"), [0, `${F}.setClock(24)`]],
    ms: 7000,
    actions: [
      [0, `${F}.flightSling({ max: 1, need: 0.7 })`],
      [1500, `${F}.pullSling(1)`],
      [3300, `${F}.flightSling(null)`],
      [3300, `${F}.takeoff()`],
    ],
  },
  // three lanes over the village: stars caught, a lane change, a present into a chimney and its fireworks
  {
    name: "lanes",
    setupMs: 12000,
    setup: [...go("flight"), [0, `${F}.setClock(24)`], [6600, `${F}.takeoff()`]],
    ms: 7000,
    actions: [
      [0, `${F}.flightSpawn("star", "green", 1000)`],
      [1000, `${F}.flightHit("star", "green")`],
      [200, `${F}.flightSpawn("cloud", "green", 2200)`],
      [1300, `${F}.flightLane("red")`],
      [2200, `${F}.flightHit("miss", "green")`],
      [400, `${F}.flightSpawn("star", "red", 2000)`],
      [2400, `${F}.flightHit("star", "red")`],
      [600, `${F}.flightSpawn("house", "red", 2900)`],
      [3500, `${F}.flightDrop(true)`],
    ],
  },
  // the mystery letter is Micro Duck's own: he wished for friends
  {
    name: "wish",
    setupMs: 7000,
    setup: ending(false),
    ms: 4000,
    actions: [[0, `${F}.showLetter(SHOT.screen.duckLetter)`]],
  },
  // Santa's sack has landed: ten ducks of ten colours come out one by one (twice the game's pace)
  {
    name: "friends",
    setupMs: 11800,
    setup: [...ending(), [7000, `${F}.flock("sack")`]],
    ms: 11000,
    speed: 2,
    actions: [
      [0, `SHOT.cam([0, 5.4, 39], [0, 2.4, 21.5], [0, 4.6, 36], [0, 2.2, 21.7], 12000, "smooth")`],
      [0, `${F}.flock("arrive")`],
    ],
  },
  // his quack is answered (not filmed), the camera comes close: the hug
  {
    name: "hug",
    setupMs: 12000,
    setup: [...ending(), [7000, `${F}.flock("meet")`]],
    ms: 4000,
    actions: [],
  },
  // everyone squeezes, the flash, the framed group picture
  {
    name: "photo",
    setupMs: 7200,
    setup: [...ending(), [7000, `${F}.flock("meet")`]],
    ms: 6000,
    actions: [[0, `${F}.flock("photo")`]],
  },
  // the duck choir (#81): everyone to their section, the soloist steps into the light and sings
  // the first phrase alone, then the whole choir answers (We Wish You a Merry Christmas); the
  // voices are recorded silently next to the film (shoot.mjs)
  {
    name: "choir",
    setupMs: 16000,
    setup: [...ending(), [7000, `${F}.flock("meet")`], [9000, `${F}.flock("gather")`]],
    ms: 24000,
    actions: [[0, `${F}.flock("choir")`]],
  },
  // the fireworks and the dance under the end card (the game's own words are left out: the edit
  // writes the card)
  {
    name: "cast",
    setupMs: 13000,
    setup: [...ending(), [7000, `${F}.flock("meet")`], [7200, `${F}.flock("photo")`]],
    ms: 5500,
    actions: [
      // the cast on the right of the frame, the card's text on the left; no clock, no badges
      [0, `${F}.setClock(null)`],
      [0, `${F}.setStory(null)`],
      [0, `${F}.finale(" ")`],
      [0, `SHOT.cam([-4, 3.8, 35], [-4, 3.8, 20], [-4, 4.2, 36], [-4, 4.6, 20], 5500, "out")`],
    ],
  },
];
