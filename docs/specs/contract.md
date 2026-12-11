---
type: Specification
title: Common contract between the routes
description: "Interfaces between the 3D factory on screen, the game engine, the content, and the robot layer: factory API, engine io, inputs, JSON formats, file owners."
tags: [contract, api, game, reachy-mini, christmas]
spec_status: accepted
---

# Common contract

This file fixes the interfaces between the routes of work. Each route changes only its own files.
If an interface is not enough, say so in the PR instead of changing it alone.

The game starts as a copy of [Potion Lab](https://github.com/cpoisson/reachy-mini-potion-lab): its
robot layer, settings and server are kept; its lab (`web/ui/`), engine and potions are replaced.
Files of Potion Lab still in the tree (`web/ui/`, `web/engine/game.js`, `content/potions.json`, the
old packs…) are **reference only** and are removed by the integration ticket.

## The product

A game for children aged 4 to 10, alone or in a group, on a large wide screen. Reachy Mini, the robot
next to the screen, is the cheerful foreman of Santa's robotic toy factory. He takes the children
through the factory: one workshop per scene, one character and one small game per workshop. Micro
Duck, a small clumsy duck robot, is his apprentice on screen. The factory is a cosy Christmas
factory-house: snowy roofs, glowing windows, a big arched door with a wreath, smoking chimneys and
string lights. The toys that come out of it are its "models".

Tone: lightness and smiles. Nothing ever fails: a mistake becomes a funny present. Never the
child's fault. Warm colours, smiling faces, every scene ends with a small party.

### Scenes

| id | Workshop | Host on screen | Game |
|---|---|---|---|
| `outside` | Arrival in the snow, the factory door | (Reachy speaks) | Go opens the door |
| `mail` | Mail sorting | Madame Tampon, a postal robot with six arms | the shell game: the golden letter drops into one of three sacks, she shuffles them faster and faster, find the sack |
| `machine` | The present machine | Boulon, the elf engineer | the toy inventor: choose a head, a body and feet (three choices each), Go pulls the lever, one of 27 toys comes out; the order letter wishes one part, the rest is free; no wrong toy |
| `wrap` | Wrapping | the penguin wrappers | memory in rhythm: the penguins tap a sequence of papers on the beat, repeat it; in time earns stars; it grows |
| `sleigh` | Loading the sleigh | Comète, the reindeer in charge of loading | the crane: a present swings over the sleigh, Go drops it; pile them straight, as high as possible |
| `flight` | Take-off and delivery | Santa | everyone taps Go to take off; then three lanes in the sky: the picks change lane, dodge clouds, catch stars, Go drops the present when a chimney passes under |
| `finale` | Merry Christmas | everyone | fireworks; nothing to do |

### The three picks and Go

Every game is played with **three picks** and **Go**. The picks are `red`, `green`, `yellow`
(`content/picks.json`), each with a seal shape: heart, tree, star.

| Input | Keys | Mouse / touch | Voice |
|---|---|---|---|
| pick | the letter of the colour in the language pack (`r` `v` `j` in French); also `←` `↓` `→` | the big button, or the bag / hopper / roll / chimney itself | the colour said aloud |
| go | Space | the big Go button | "go" word of the pack |
| mode | `1`…`7` on the menu | a card of the menu | the name of the game |
| menu | Escape (on the menu: back to the title screen) | | |
| settings | Tab on the title screen | the gear | |
| talk | `p` held (30 s at most) | | |

In `sleigh` only `red` (left) and `yellow` (right) are offered.

## Stack

- Node 22+, ES modules, **no npm dependency**, no build step. Tests: `node --test`.
- Browser: plain ES modules. The only third-party code is `web/vendor/` (three.js 0.170, MIT), loaded
  through the import map of the page: `import * as THREE from 'three'`,
  `import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'`.
- Every path in the page is **relative** (`./vendor/…`, `new URL('./assets/x.glb', import.meta.url)`):
  inside the Reachy Mini app the page is served under `/static/`.
- No image, font or sound file is fetched from the network. Textures are drawn on canvases; sounds
  and music are synthesised with WebAudio. The only binary assets are the 3D models in `web/assets/`.
- Must hold 60 frames per second on a laptop GPU at 1920×1080 and stay usable at 30: low-poly
  meshes, at most 2 shadow-casting lights, particles in one `Points` or `InstancedMesh`.

## Tree and owners

```
docs/specs/contract.md      orchestrator (frozen)
content/picks.json          orchestrator (frozen)
content/scenes.json         orchestrator (frozen)
content/toys.json           orchestrator (frozen)
content/lines.json          orchestrator (frozen): the categories of lines and their emotion
content/emotions.json       orchestrator (frozen): valid robot moves
content/settings.json       orchestrator (frozen)
web/vendor/                 orchestrator (never edited)
web/index.html, web/main.js orchestrator (assembly, integration ticket)
web/factory/                route F (factory on screen), except music.js, sfx.js, models.js
web/styles/factory.css      route F
web/demo.html               route F
web/factory/music.js, sfx.js, web/sound-demo.html      route S (sound)
web/assets/, web/factory/models.js, scripts/build-models.py, web/models-demo.html   route M (models)
web/engine/                 route E (engine), test/engine/
content/fr/ and the other packs, docs/specs/personnalite.md, scripts/check-content.mjs   route C (content)
server/, web/robot-*.js, web/guide-core.js, web/persona.js   route R (robot layer)
```

## Route F: the factory on screen

`web/factory/factory.js`:

```js
export function createFactory(rootEl, { picks, scenes, toys, texts, sound }) // → factory
```

`texts` is `screen` of the language pack. `sound` is optional: `{ music, sfx }` from route S; without
it the factory is silent. The factory fills `rootEl` with one WebGL canvas and a DOM layer above it
(HUD). It builds every scene once, along one camera path, so that travelling is a real ride through
the factory in depth: outside in the falling snow, through the door, past the workshops, up to the
roof and the sky.

Every method is safe to call in any order and at any time. Methods marked → return a Promise that
resolves when the animation ends; an animation interrupted by `reset()` or `goTo()` ends cleanly and
its Promise resolves. None rejects.

### Stage and HUD

| Method | Role |
|---|---|
| `goTo(sceneId)` → | the camera rides to that scene (2 to 4 s); the scene's music starts (`sound.music.play(scenes[id].music)`) |
| `reset()` → | clears the current scene's props (letters, parts, presents) and the HUD, keeps the camera where it is |
| `showTitle(on)` | title screen over the `outside` scene: the name of the game and the Go button |
| `showMenu(modes \| null)` | full-screen menu `[{ key, id, label, hint }]` |
| `setMode({ id, label } \| null)` | banner of the current game |
| `setPicks(ids \| null)` | which pick buttons are offered now (`["red","green","yellow"]`, a subset, or `null` for none); each shows its colour, seal and key |
| `flashPick(id, kind)` | `kind`: `"hint"`, `"ok"`, `"bad"`; lights the button and the matching object of the scene |
| `setObjective(obj \| null)` | `{ steps: [pickId], done: n, hidden: bool }` : the row of seals to do; `hidden` hides them (memory) |
| `setPrompt(kind \| null)` | big key to press: `"go"`, `"next"`, `"mash"` (tap again and again), `"talk"` |
| `setCount({ n, total } \| null)` | "3 / 6" for the current game |
| `setRecord(n \| null)` | record of the wrap game |
| `setTurn(n \| null)` | which player plays ("Lutin 3", or the name; text from `texts`) |
| `setSubtitle(text \| null)` | subtitle of what Reachy says |
| `setListening(on, kind?)` | microphone open: a big pulsing microphone; `kind: "voice"` a small one next to the buttons |
| `setSpeaking(on)` | Reachy speaks: the music ducks (`sound.music.duck(on)`) |
| `setRobotStatus("live" \| "mock")` | discreet dot |
| `celebrate()` → | small party at the end of a round (confetti, stars, the host jumps) |

### Characters

| Method | Role |
|---|---|
| `host(mood)` → | the host of the current scene: `"hello"`, `"happy"`, `"giggle"`, `"think"`, `"cheer"` |
| `duck(gag)` → | Micro Duck: `"slide_in"` (outside, on the ice), `"waddle"`, `"fall_in_bag"` (mail), `"pull_lever"` (machine), `"wrapped"` (wrap), `"hide_in_sack"` (sleigh), `"ride"` (flight), `"wave"`, `"idle"`; a gag of another scene plays as `"waddle"` |

### Per scene

| Scene | Method | Role |
|---|---|---|
| outside | `openDoor()` → | the big arched door of the factory opens, warm light comes out |
| mail | `mailLetter(pickId)` → | the three sacks are identical; each stands on a place marked with a seal (left heart, middle tree, right star). The golden letter drops into the sack standing on that place |
| mail | `mailShuffle(swaps, stepMs)` → | Madame Tampon swaps sacks: `swaps` is a list of `[placeA, placeB]` (pick ids), one swap every `stepMs`; resolves when the sacks stand still |
| mail | `mailOpen(pickId, found)` → | the sack on that place opens: the golden letter flies out to the belt (`found`), or something funny pops out (a sock, a spring, a snowball) and the sack closes |
| mail | `mailReveal(pickId)` → | hint: the sack on that place wiggles and glows a little |
| machine | `machineOrder(wish \| null)` → | the order letter shows one wished part: `{ slot, pickId }` drawn as that part's picture; `null` clears it |
| machine | `machineStage(slot \| null)` → | the three hoppers show the three parts of that slot (`"head"`, `"body"`, `"feet"`), each on its pick's colour; `null` empties them |
| machine | `machineFeed(slot, pickId)` → | that part drops into the machine; a small window shows the toy growing |
| machine | `machineRun(toy)` → | the lever goes down, the machine shakes and puffs, the toy `{ head, body, feet }` (pick ids) comes out assembled and shows off (rolls, hops, flies a little) |
| wrap | `wrapBeat(beatMs \| null)` | the penguins bob on that beat and a soft tick marks it; `null` stops |
| wrap | `wrapShow(pickId)` → | a penguin lifts that roll of paper, on the beat (resolves after one beat) |
| wrap | `wrapAdd(pickId, onBeat)` → | a strip of that paper goes on the present; `onBeat` adds a sparkle and a little star on the present |
| wrap | `wrapFinish(ok)` → | the present gets its bow (`ok`), or the paper pops into confetti and a penguin ends up wearing it |
| sleigh | `sleighSwing(size, periodMs)` → | a present of size 1, 2 or 3 hangs from Comète's crane and swings left-right over the sleigh, one full swing every `periodMs`; resolves once it swings |
| sleigh | `sleighDrop()` → `{ offset }` | the crane lets go now; resolves at once with where the present was, from -1 (far left) to 1 (far right), 0 above the middle of the pile |
| sleigh | `sleighLand(kind, lean)` → | the present lands: `"perfect"` (square on the pile, sparkle), `"ok"` (on the pile, off-centre), `"slip"` (beside the sleigh, softly into the snow drift; Comète puts it back on the belt). The pile then leans by `lean` (-1 to 1) and sways |
| sleigh | `sleighSpill()` → | the pile leans too far: the top present slides off into the snow, softly, and the pile straightens |
| sleigh | `sleighReady()` → | the pile is roped, the reindeer are harnessed, bells |
| flight | `flightCharge(ratio)` | the magic gauge, 0 to 1 |
| flight | `takeoff()` → | the sleigh leaves through the big arch and rises into the night |
| flight | `flightLane(pickId)` → | the sleigh glides to that lane (left, middle, right; 0.25 s) |
| flight | `flightSpawn(kind, pickId, etaMs)` → | something comes towards the sleigh in that lane and reaches it after `etaMs` (resolves then): `"cloud"` (a fat snow cloud), `"star"`, `"house"` (a cottage whose chimney passes under that lane) |
| flight | `flightHit(kind, pickId)` → | what happens at the meeting: `"star"` caught (it joins a string of stars behind the sleigh), `"cloud"` bumped (a puff of snow, Santa's hat askew, everybody laughs), `"miss"` (it goes by) |
| flight | `flightDrop(ok)` → | a present falls from the sleigh: into the chimney under it (`ok`, the windows light up) or onto a roof or a snowman (`!ok`, a puff of snow) |
| finale | `finale(text)` → | fireworks, the big text ("Joyeux Noël"), everyone waves; resolves after about 12 s |

Timing games (sleigh, flight): the factory owns the motion, the engine owns the rules. The engine never
guesses a position: it asks (`sleighDrop`) or decides lanes itself (`flightLane`, `flightSpawn`).
Toy parts: `content/toys.json` is `{ slots: ["head","body","feet"], parts: { head: { red: "bear", green: "rabbit", yellow: "dragon" }, body: { red: "spots", green: "stripes", yellow: "spring" }, feet: { red: "wheels", green: "rocket", yellow: "flippers" } } }`;
the factory draws the nine parts by those ids, the packs name them.
| finale | `finale(text)` → | fireworks, the big text ("Joyeux Noël"), everyone waves; resolves after about 12 s |

`web/demo.html` mounts the factory alone and triggers everything from the keyboard, with no server
API and no engine (list of keys shown in a corner, only on that page).

### Decor to build (owner's brief)

- Snow: white, plentiful, soft; snowy firs, a frozen pond in front of the door.
- The factory is a cosy Christmas factory-house: snowy roofs, glowing windows, a big arched door
  with a wreath, smoking chimneys, string lights. The building carries no face and no plaque.
  Inside, shelves of boxes labelled like models, bags of letters labelled "datasets", a big board
  of deliveries called "Hub".
- A machine room seen from the machine workshop: one or two GPUs and a small golden DGX Spark,
  each with red ribbons and bows, tinsel on the fans.
- All decor texts are drawn on canvas textures, so they can come from `texts`.

## Route S: sound

```js
// web/factory/music.js
export function createMusic() // → { play(tuneId | null, { fadeMs } = {}), duck(on), setVolume(0..1), setEnabled(on), unlock() }
// web/factory/sfx.js
export function createSfx()   // → { play(name), setVolume(0..1), setEnabled(on), unlock() }
```

WebAudio only, no file. Tunes (public-domain melodies, arranged as a music box / glockenspiel with
soft sleigh bells, light and smiling, looping): `jingle_bells`, `o_tannenbaum`, `silent_night`,
`il_est_ne`, `we_wish_you`, `deck_the_halls`, `good_king`. `duck(true)` lowers the music to about 25 % in 300 ms
while Reachy speaks. `unlock()` is called on the first key or click (autoplay rules).
Sound effects (`sfx.play`): `stamp`, `whoosh`, `pop`, `ding`, `bells`, `clunk`, `machine`, `puff`,
`paper`, `bow`, `slide`, `quack`, `tada`, `firework`, `tick`, `boing`.
`web/sound-demo.html` plays every tune and effect from buttons.

## Route M: 3D models

`scripts/build-models.py` (run by hand with `uv run`, never by the game) converts the meshes of
Micro Duck (MJCF + STL of `pollen-robotics/microduck_rl`) and of Reachy Mini (URDF + STL of
`pollen-robotics/reachy_mini`) into `web/assets/microduck.glb` and `web/assets/reachy-mini.glb`:
decimated (each under 1.5 MB), one node per moving body with the joint hierarchy and names kept,
flat colours. The source paths are arguments of the script, never written in the repository.

```js
// web/factory/models.js
export async function loadDuck()   // → { group, joints: { [name]: Object3D }, height } or null if the file is missing
export async function loadReachy() // same
```

`web/assets/README.md` gives the source, the licence of each model (the Micro Duck meshes are
CC BY-NC-SA 4.0, Pollen Robotics) and says they were modified. `web/models-demo.html` shows both
turning, with a slider per joint.

## Route E: the engine

```js
// web/engine/story.js
export async function runGame(io, content)   // resolves only when io.signal aborts
```

`content` = `{ picks, scenes, toys, lines, settings, emotions, numbers, modes, toyNames }` : the
files of `content/` completed by the language pack (`lines[category].variants`, `numbers`, `modes`,
`toyNames`). The engine knows neither the DOM nor the network nor timers; everything goes through `io`:

```js
io = {
  factory,                   // route F
  say(text, meta?),          // Promise, resolves at the END of the speech; meta = { category, detail? }
  emote(move),               // Promise, resolves at once
  look(where),               // "screen" | "front" | "away"; optional
  nextInput({ timeoutMs, verdict }),  // Promise → input, or null after timeoutMs with no input at all
  title(),                   // optional: title screen, resolves when the children come back
  listen({ timeoutMs }),     // optional: Promise → { heard }
  sleep(ms), random(), signal,
  store: { get(key), set(key, value) }
}
```

`input` is one of `{ type: "pick", id }`, `{ type: "go" }`, `{ type: "mode", key }`,
`{ type: "menu" }`, `{ type: "stir" }`. The rules of Potion Lab's engine hold unchanged (read
`web/engine/game.js`, the reference): every wait goes through the abort guard; the buffer is drained
(`nextInput({ timeoutMs: 0 })`) before every real wait; `verdict(input)` returns `"ok"`,
`"not_now"` or `"unknown"`; `{ type: "menu" }` can arrive at any time; a failing voice, gesture or
animation never blocks the game.

**Nobody plays.** After `settings.idleMs` (20 s) with no input, a reminder (`idle`); at the third in
a row, `back_to_title`, the scene is cleared and `io.title()` is called. Any input resets the count.

**Menu.** `1` Story (all scenes in order), `2`…`6` one workshop alone (`mail`, `machine`, `wrap`,
`sleigh`, `flight`), in a loop until Escape. With several players the turn passes to the next child
at each item (letter, toy, sequence, present); `turn` is said only when the player changes.

**Games.** Rounds are short in Story (the numbers of `scenes.json`, key `story`), longer alone (`solo`).

1. `outside` (Story only): `goTo`, `duck("slide_in")` while Reachy says `arrival`, he looks at the
   screen; `setPrompt("go")`; Go: `openDoor()`, `door_open`.
2. `mail`: for each letter a random seal: `mailLetter(id)`; wait for a pick. Right bag:
   `mailSort(id, true)`, sometimes `mail_good`. Wrong: `mailSort(wrong, false)`, `mail_bad` (kind),
   try again; after two wrong picks `flashPick(id, "hint")`. Once per round, between two letters,
   `duck("fall_in_bag")` and `duck_bag`. End: `mail_done`, `celebrate()`.
3. `machine`: a toy of `toys.json` (not funny): `machineOrder(toy)`, `machine_order` with `{jouet}`,
   `setObjective(steps)`; picks in order as in `mail` (`machineFeed`); then `setPrompt("go")`, Go:
   `machineRun(toy)`, `machine_toy`. One time in four in Story (never the first toy), before Go, the
   duck pulls the lever himself: `duck("pull_lever")`, `machineRun(funnyToy)`, `duck_lever`,
   `machine_funny`; that toy counts as done.
4. `wrap`: sequence starting at `start` picks, shown with `wrapShow` (`wrap_watch`), then repeated
   (`wrap_your_turn`, `setObjective({ hidden: true })`, `wrapAdd`). Success: `wrapFinish(true)`,
   one pick longer, up to `max`. A mistake: `wrapFinish(false)`, `wrap_oops` (funny, never sad),
   the record is shown (`setRecord`, `store`), next child restarts at `start`. In Story the scene
   ends after `rounds` presents whatever happens. Once: `duck("wrapped")`, `duck_wrapped`.
5. `sleigh`: `presents` presents of random size; `sleighOffer(size)`, picks `red` = left,
   `yellow` = right; `sleighLoad(side, diff)`. If `|diff| > tiltMax`: `sleighSpill()`,
   `sleigh_spill`, that present is offered again. End when all are loaded: `sleighReady()`,
   `sleigh_done`. Once: `duck("hide_in_sack")`, `duck_sack`.
6. `flight`: `setPrompt("mash")`, each Go adds `1 / taps` to `flightCharge`; it leaks slowly
   (one step every `leakMs` with no Go). Full: `takeoff()`, `takeoff` line, `duck("ride")`. Then
   `houses` houses: `flightHouse(id, windowMs)` not awaited, wait for a pick for `windowMs`: the right
   one `flightDrop(id, true)`, a wrong one `flightDrop(pick, false)`, none: nothing. `setCount`.
   End: `flight_done` with `{nombre}` presents delivered. No failure.
7. `finale` (Story only): `goTo("finale")`, `merry_christmas`, dance (`emote`), `finale(text)`,
   `duck("wave")`; then `bye` and back to the menu. With `io.listen`, before the finale: `wish_ask`
   (the child says the present they dream of), `io.listen`, Reachy answers by himself.

**Gestures and looks.** The emotion of a line comes from `content/lines.json`. `io.look("screen")`
before each duck gag and each `machineRun`, `io.look("front")` after the line that follows.

Tests (`test/engine/`): every game played to the end with a fake io and a fake factory that records
calls; the menu; Escape at any time; nobody plays; several players; aborted signal.

## Route C: content

Neutral data (frozen, already in the tree): `picks.json`, `scenes.json`, `toys.json`,
`lines.json` (category → `{ emotion }`), `emotions.json`, `settings.json`.

Language pack `content/<lang>/` (French first, the source of the others):

| File | Content |
|---|---|
| `pack.json` | `name`, `macVoice`, `picks` (`{ red: { key, label, spoken } }`…), `go` (words for voice), `numbers`, `modes` (`story`, `mail`, `machine`, `wrap`, `sleigh`, `flight`: `label`, `hint`), `toyNames`, `screen` (every text on screen and on the decor) |
| `lines.json` | `{ [category]: [variants] }`, at least 3 variants each, 5 for the frequent ones (`mail_good`, `mail_bad`, `machine_good`, `idle`, `turn`) |
| `guide.json` | what the game tells the conversation model: situations per category, marker `[USINE]` (same in every language), gesture and head messages (the `docteur.json` of Potion Lab) |
| `instructions.txt`, `greeting.txt` | the persona given to the conversation app |

Writing rules: see [personnalite.md](personnalite.md). `node scripts/check-content.mjs` checks every
pack against `lines.json` and the placeholders (`{numero}`, `{jouet}`, `{nombre}`, `{record}`,
`{prenom}`).

## Route R: the robot layer

Kept from Potion Lab with the same HTTP and JSON-RPC interfaces (`/api/config`, `/api/say`,
`/api/emote`, `/api/look`, `/api/listen`, `/api/mic`, `/api/stop`, `/api/prewarm`, `/api/lang`;
`game.config`, `game.emote`, `game.look`, `game.persona`, `game.voice`, `conversation.say`…):
`web/robot-client.js`, `web/robot-rpc.js`, `web/robot-mode.js`, `server/`. To change:

- `web/docteur-core.js` → `web/guide-core.js`: marker `[USINE]`, texts from `guide.json`, the
  category sets (`INFO`, `GESTURE_CATEGORIES`, `EMOTION_INTENTS`) rebuilt from `content/lines.json`
  (`lines.json` may carry `info: true` and `gesture: true` per category).
- `game.config` must answer `app: "santa_factory"`; personality name `chef_atelier_usine`.
- `say(text, meta)`: the page passes `{ category, detail }` itself (the engine gives them), so the
  lookup of a category from a text (`createDescriber`) goes away.
- Voice play: the app's tools become `game_pick { pick }`, `game_go`, `game_menu { game }`;
  `game.action` carries `{ type: "pick", id }`, `{ type: "go" }`, `{ type: "mode", id }`.
- Three ways to run, as before: `npm start` (conversation app on the robot), `npm run start:tts`
  (the computer's voice through the robot), `npm run start:mock` (no robot, the page plays the voices).

**Quiet tests.** The robot may be on a desk at night: tests never play a sound on it. Use
`ROBOT=mock`, or the fake app of `test/fake-app.js`; to check a voice path end to end, inject the
audio (a WAV file read by the test) instead of the speaker and the microphone.

## The story (Story mode only)

The Story has one thread from the first scene to the last: **Micro Duck's wish**. It is Christmas
Eve and the sleigh leaves at midnight. Micro Duck is only an apprentice: he has a scarf but no elf
hat yet. Everything he does to help goes a little wrong, and every time it turns into something good.

| Scene | Beat | Lines | Factory |
|---|---|---|---|
| outside | It is Christmas Eve, the sleigh leaves at midnight; Micro Duck, the apprentice with no hat yet, slides in | `story_eve` after `arrival` | `setClock(19)`, `duckHat(false)` at the start of the Story |
| mail | When he climbs out of the bag a letter is stuck on his head, with a duck-foot seal: nobody knows whose it is; Reachy keeps it for later | `story_letter` after `duck_bag` | `duck("letter")` |
| machine | (the lever gag) | | `setClock(21)` at the start of the scene |
| wrap | (the wrapped gag) | | `setClock(22)` |
| sleigh | (the sack gag): he wants to come on the round | | `setClock(23)` |
| flight | The gauge stops one tap short of full, whatever the children do: the magic lacks a spark. Micro Duck quacks, the gauge fills, the sleigh takes off at midnight | `story_stuck`, then `story_spark` | `setClock(24)`, `duck("spark")`, `flightCharge(1)` |
| finale | Santa opens the mystery letter: it is Micro Duck's own, he wishes to be a real elf. Santa gives him his hat. Then Merry Christmas | `story_reveal`, `story_hat` before `merry_christmas` | `showLetter(text)` → (text: `screen.duckLetter`), `showLetter(null)`, `duckHat(true)` →, `duck("wave")` |

Additions to route F: `setClock(hour | null)` (a round clock in the HUD, 19 to 24; 24 shows
midnight and rings), `duckHat(on)` → (Micro Duck with or without his elf hat; `true` is a small
ceremony: the hat comes down on his head, stars), `showLetter(text | null)` → (a big letter card over
the scene, child's handwriting, a duck-foot seal as signature), and the gags `duck("letter")` and
`duck("spark")`. Outside the Story (a workshop alone) Micro Duck wears his hat and none of these
beats is played; the clock is hidden.
