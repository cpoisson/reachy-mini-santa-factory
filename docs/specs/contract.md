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

Tone and reactions to unsuccessful attempts: [personnalite.md](personnalite.md#how-he-speaks).
Warm colours, smiling faces, every scene ends with a small party.

### Scenes

| id | Workshop | Host on screen | Game |
|---|---|---|---|
| `outside` | Arrival in the snow, the factory door | (Reachy speaks) | Go opens the door |
| `mail` | Mail sorting | Madame Stamp, a postal robot with six arms | the shell game: the golden letter drops into one of three sacks, she shuffles them faster and faster, find the sack |
| `machine` | The present machine | Boulon, the elf engineer | the gear puzzle: three empty holes of three sizes, the children fit the right gear in each (small, medium, big, offered on the three hoppers), a wrong one bounces off with a joke and is gone from the offer; Go spins the gears and one toy comes out; no timer |
| `wrap` | Wrapping | the penguin wrappers | spot the odd parcel: Micro Duck runs in the wheel that unrolls the paper, three parcels come out, one is wrapped wrong; the children say its place; no timing |
| `sleigh` | Loading the sleigh | Comète, the reindeer in charge of loading | packing the sleigh: presents of different shapes come one at a time and wait; the children say where each one goes (left, middle, right) to fill the load bay row by row, with no hole |
| `flight` | Take-off and delivery | Santa | the sleigh is pulled back on a giant slingshot and let go; then three lanes in the sky: the picks change lane, dodge clouds, catch stars, Go drops the present when a chimney passes under. Keys and mouse only, no voice |
| `finale` | Merry Christmas | everyone | fireworks (sound and flashes of light, no particles); nothing to do |

### The three picks and Go

Every game is played with **three picks** and **Go**. The picks are `red`, `green`, `yellow`
(`content/picks.json`), each with a seal shape: heart, tree, star.

| Input | Keys | Mouse / touch | Voice |
|---|---|---|---|
| pick | the letter of the colour in the language pack (`r` `v` `j` in French); also `←` `↓` `→` (in the flight, `←` and `→` move the sleigh one lane) | the big button, or the bag / hopper / roll / chimney itself | the colour, the seal or the place said aloud |
| go | Space | the big Go button | the magic word of the pack (`go`, its first word: « abracadabra »), or one of its other words |
| mode | a card of the menu (the keys `1`…`7` still answer, none is shown) | a card of the menu | the name of the game |
| menu | Escape (on the menu: back to the title screen) | | |
| settings | Tab on the title screen | the gear | |
| talk | `p` held (30 s at most) | | |

Each pick is also a place on screen, as its arrow: `red` left, `green` middle, `yellow` right. By voice a
child may name the place ("à gauche", "in the middle", "rechts"): it is the place at the moment they
answer; in `mail` the sack standing there, whichever sack it is. In `machine` a child may also name
the gear a pick shows ("le petit", "the big one", "das mittlere"): see "Voice" below.

### Voice

The robot hears the children through a voice detector that misses very short words: a lone "oui",
"go", "un", "rouge" is often not heard. Two rules hold for every scene played by voice:

- **No voice-timed mechanic.** A spoken answer is never judged on when it arrives: the game waits
  (no beat, no swinging target, no window to catch). A scene with a timed mechanic gives voice an
  untimed path, or is played with the keys and the mouse only. The idle reminders restart when a
  child starts to speak (the app's `conversation.activity`, `user_speech_started`), so that no
  reminder cuts in while a child answers.
- **Spoken answers are phrases.** What the guide asks the children to say is two syllables at least,
  the launch word three at least (`check-content` counts them): a place for a pick (`say` of each pick
  in the pack: « à gauche », « au milieu », « à droite »), the size of a gear the machine shows
  (`gearWords`, first name: « le petit »), and for Go a magic word (`go[0]`: « abracadabra »). Short
  forms and natural phrases are still accepted when they get through ("rouge", "celui de gauche",
  "le cœur", "petit", "go").

In voice play the page adds to the [USINE] message of a line that asks something (`detail`, from
`web/voice-play.js` `voiceDetail`) what the guide must have the children say: `page.voiceGo` for
`door_ask` and `machine_go`, `page.voicePick` for `mail_find`, `mail_bad`, `mail_hint`, and
`page.voiceShown` for `machine_gear`, `machine_gear_big`, `machine_gear_small` (the gear on each
place, by its first name in `gearWords`). The Go button shows the magic word instead of "Go" (`setPrompt(kind,
label)`), its key unchanged.

A gear named by voice: while `machineOffer(peg, offer)` shows the gears on the hoppers, the page
knows them (`{ red: "big", … }`) and their names (`gearWords`); `pickOf` resolves a name against
the ones shown, `withShown`/`shownNames`. A name of a gear not shown, or a word that names two of
them, gives no pick (the page answers `unknown`, the guide asks again with the place).
The page also sends the names to the app (`game.options { options: { red: [names], … } | null }`)
so that its `game_pick { name }` resolves them itself; an unresolved name is sent on to the page as
the pick's `id`.

The choir and its carols by voice: `game_menu { game }` takes the six modes' ids (`story`, `mail`,
`machine`, `wrap`, `sleigh`, `flight`), `choir` (the concert; « la chorale », « the choir », « der Chor »,
« el coro », « o coro ») and their keys; the app sends the child's words on as the mode's `id`
when it is none of those, and the page (`actionToInput`, `web/voice-play.js`) resolves them. While the
concert's page of carols is shown (`showCarols`), the guide is told the carols' names with
`choir_choose` (`page.voiceCarol`, `{chants}`: the labels, in the order of the cards) and calls
`game_menu { game }` with the name the child said. The page (`carolOf`) finds the carol by its `label` or
one of its `words` in the pack, whole, in a phrase or in part, else by a name said roughly
(« jingueul bell ») when it sounds clearly more like one carol than the others, and hands the engine
`{ type: "mode", id }`. A name sent as a pick's `id` (`game_pick { name }`) is resolved the same way, but a
pick is never a carol: on the page of carols the left and right picks move the light, the middle pick
lights the middle card, and Go sings the lit card; « au milieu », « in the middle » never start « O
Tannenbaum ». A word of the tree in `game_pick` stays the middle pick.

In `sleigh` the picks are the three columns of the load bay. A present two columns wide is offered
only `red` (against the left side) and `yellow` (against the right side).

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
export function createFactory(rootEl, { picks, scenes, toys, texts, sound, choirPiece }) // → factory
```

`texts` is `screen` of the language pack. `choirPiece` is `settings.choirPiece`, the finale's carol. `sound` is optional: `{ music, sfx, choir }` from route S; without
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
| `showCarols(page \| null)` | the concert's page over the menu: `{ title, cards: [{ key, id, label }], at }`, the choir's name, one card per carol with its picture (`carolArt` of `web/factory/menu-art.js`) and its name, the card `at` lit (Space shown under it), a back button (Escape). A touch on a card sends `{ type: "mode", key, id }`, on the back button `{ type: "menu" }` |
| `showMenu(modes \| null)` | full-screen menu `[{ key, id, episode, label, hint }]`: the Story card, then one episode card per workshop (`episode: true`), no number shown. An episode starts the Story at that workshop and chains on to the end |
| `setMode({ id, label } \| null)` | banner of the current game |
| `setPicks(ids \| null)` | which pick buttons are offered now (`["red","green","yellow"]`, a subset, or `null` for none); each shows its colour, seal and key |
| `flashPick(id, kind)` | `kind`: `"hint"`, `"ok"`, `"bad"`; lights the button and the matching object of the scene |
| `setObjective(obj \| null)` | `{ steps: [pickId], done: n, hidden: bool }` : the row of seals to do; `hidden` hides them (memory) |
| `setPrompt(kind \| null, label?)` | big key to press: `"go"`, `"next"`, `"pull"` (pull the sleigh back and let go), `"talk"`; `label` replaces the text of the button (by voice: the magic word), the key stays |
| `setCount({ n, total } \| null)` | "3 / 6" for the current game |
| `setTurn(n \| null)` | which player plays ("Lutin 3", or the name; text from `texts`) |
| `setSubtitle(text \| null)` | subtitle of what Reachy says |
| `setListening(on, kind?)` | microphone open: a big pulsing microphone; `kind: "voice"` a small one next to the buttons |
| `setSpeaking(on)` | Reachy speaks: the music ducks (`sound.music.duck(on)`) |
| `setRobotStatus("live" \| "mock")` | discreet dot |
| `celebrate()` → | small party at the end of a round (stars, the host jumps) |

### Characters

| Method | Role |
|---|---|
| `host(mood)` → | the host of the current scene: `"hello"`, `"happy"`, `"giggle"`, `"think"`, `"cheer"` |
| `duck(gag)` → | Micro Duck: `"slide_in"` (outside, on the ice), `"waddle"`, `"fall_in_bag"` (mail), `"hand_gear"` (machine: he takes the right gear from its hopper and puts it in its hole), `"wheel_loop"`, `"wheel_mummy"`, `"wheel_away"` (wrap: he is carried over the top of his wheel, wound in the paper like a mummy, or rolls away with the wheel), `"parcel"` (sleigh: the crane takes him for a present), `"ride"` (flight), `"wave"`, `"idle"`; a gag of another scene plays as `"waddle"`. He never jumps or vanishes in sight: a gag ends where it left him (the slide by the snowman, then he skates on from there); a gag cut short (by `reset()`, another gag or `goTo()`) gets him up where he is and he walks back to his spot, except on the rink, where he stays where he is; when the camera leaves a scene he stays where he is until it can see neither him nor his new spot, and if it always could, he walks in to his spot from behind the camera; a gag asked meanwhile waits for him. The finale's cast also stays until the camera no longer sees it: back to the title, the camera looks up at the stars and comes down on the rink, and the door swings shut |

### Per scene

| Scene | Method | Role |
|---|---|---|
| outside | `openDoor()` → | the big arched door of the factory opens, warm light comes out |
| mail | `mailLetter(pickId)` → | the three sacks are identical; each stands on a place marked with a seal (left heart, middle tree, right star). The golden letter drops into the sack standing on that place |
| mail | `mailShuffle(swaps, stepMs)` → | Madame Stamp swaps sacks: `swaps` is a list of `[placeA, placeB]` (pick ids), one swap every `stepMs`; resolves when the sacks stand still |
| mail | `mailOpen(pickId, found)` → | the sack on that place opens: the golden letter flies out to the belt (`found`), or something funny pops out (a sock, a spring, a snowball) and the sack closes |
| mail | `mailReveal(pickId)` → | hint: the sack on that place wiggles and glows a little |
| machine | `machineGears(sizes \| null)` → | the gear board shows a driver gear and one empty hole per size (`"small"`, `"medium"`, `"big"`, in that order on the board); `null` clears it |
| machine | `machineOffer(peg \| null, offer \| null)` → | the hole `peg` shines; the hoppers show the gears of `offer` (`{ red: size, … }`, a gone pick is left out); `null` empties them |
| machine | `machineFit(peg, pickId)` → | the gear of that pick flies to the hole: the right size seats with a clunk, a wrong one wobbles (too big or too small) and drops to the floor |
| machine | `machineRun(toy)` → | any empty hole gets its gear, the gears spin, the machine shakes and puffs, the toy `{ head, body, feet }` (pick ids) comes out assembled and shows off (rolls, hops, flies a little) |
| wrap | `wrapRun(oddId, pickId)` → | Micro Duck runs in his wheel, the paper unrolls, the penguins wrap and three parcels land on the three places; the one on `pickId` hides `oddId` (`penguin`, `reindeer`, `snowman`, `teapot`, `teddy`, `spring`, `cat`, `elf`, `flippers`) and shows it: something sticks out, or it moves by itself. The parcels are pickables |
| wrap | `wrapHint(level)` | how much the odd parcel shows, 0 to 3: it wiggles more, one more part comes out, at 3 it rocks and glows |
| wrap | `wrapPerfect(pickId)` → | that parcel was not the odd one: it is perfect, the penguins applaud it and it flies to the cart |
| wrap | `wrapReveal()` → | the odd parcel bursts open, the stowaway is free, waves and runs off; the other parcels go to the cart |
| sleigh | `sleighBay(rows)` → | the load bay of the sleigh is emptied and shown: three columns (the three picks, left to right) and `rows` rows; the camera comes closer |
| sleigh | `sleighPiece(shape, places, next)` → | a present comes on the belt and the crane holds it above the bay, where it waits. `shape`: `"cube"` (1×1), `"tall"` (1×2), `"wide"` (2×1), `"big"` (2×2), `"ell"` (an L: two columns, the left one two high), `"jay"` (its mirror). `places`: `[{ pick, col, row }]`, where it would land for each pick offered: a ghost of the present glows there, in the colour of the pick, with its seal. `next`: the shape that comes after it, shown waiting on the belt, or `null`. Empty `places`: it fits nowhere (see `sleighAside`) |
| sleigh | `sleighAim(pick)` | the crane carries the present above that place, whose ghost lights up; the others dim. No promise |
| sleigh | `sleighDrop(pick)` → | the present falls into that place: a squash, a thump, a puff; the ghosts go |
| sleigh | `sleighFill(holes, who)` → | the present left holes under it (`[{ col, row }]`): a helper (`"elf"` or `"penguin"`) hops into them with tiny presents and stays. Never shown as a failure |
| sleigh | `sleighRow(rows)` → | these rows (indexes from the bottom) are full: each one lights up, a bell rings, a strap closes over it; Comète ticks her list, twice |
| sleigh | `sleighAside()` → | the present held by the crane fits nowhere any more: the crane puts it on the heap for the next trip |
| sleigh | `sleighPerfect()` → | the bay is full with no hole: a big star above it, bells |
| sleigh | `sleighReady()` → | the load is roped, the reindeer are harnessed, bells |
| flight | `flightSling(state \| null)` | `{ max, need }`: the slingshot of the hall is armed, and the two launch doors of the arch slide open (the night and the village show through it while the children pull; everything the take-off needs is ready before the release); the children drag the sleigh back (pointer, touch) or hold Space, the elastic stretches up to `max` (0..1), the gauge shows the stretch against `need`; near full the elastic is tense (the sleigh quivers, the elastic hums and creaks faster, the camera pushes in a little); on release the factory sends `{ type: "pull", power }` and waits for the engine. `null`: no more pulls |
| flight | `flightHop(power)` → | a weak pull: the sleigh hops forward a little, Santa's hat askew, and springs back onto the elastic |
| flight | `flightStretch(ratio)` → | the elastic stretches by itself to `ratio`, faster and faster to the end (the engine no longer calls it: in the Story too the children pull all the way, #159) |
| flight | `pullSling(power)` → | autoplay only: the factory pulls the elastic itself and resolves with the power it reached |
| flight | `takeoff()` → | the elastic snaps and the sleigh shoots out at once, in the frame of the call, through the big arch (the doors already open since `flightSling`) and rises into the night; the doors are shut again when the flight starts over (`goTo("flight")` from the sky: a cut under the night veil back to the hall) |
| flight | `flightLane(pickId)` → | the sleigh glides to that lane (left, middle, right; 0.25 s) |
| flight | `flightSpawn(kind, pickId, etaMs)` → | something comes towards the sleigh in that lane and reaches it after `etaMs` (resolves then): `"cloud"` (a fat snow cloud), `"star"`, `"house"` (a cottage whose chimney passes under that lane) |
| flight | `flightHit(kind, pickId)` → | what happens at the meeting: `"star"` caught (it joins a string of stars behind the sleigh), `"cloud"` bumped (a puff of snow, Santa's hat askew, everybody laughs), `"miss"` (it goes by) |
| flight | `flightDrop(ok)` → | a present falls from the sleigh: into the chimney under it (`ok`, the windows light up) or beside it (`!ok`): a funny bounce on the roof, and the present flies back into the sleigh |
| finale | `finale(text)` → | fireworks (sound and flashes of light, no particles), the big text ("Joyeux Noël"), everyone dances, the friends too when they are there; resolves after about 12 s |
| finale | `flock(step, piece?)` → | Micro Duck's friends, ten ducks in ten colours: `alone` (he quacks, nobody answers), `sack` (Santa's sack lands and wriggles), `arrive` (they come out one by one), `meet` (his quack answered, the hug), `dance` (the line dance), `photo` (everyone squeezes, flash, the framed picture), `gather` (everyone walks to the choir: four sections, the smallest in front, facing the children), `choir` (the carol, `piece` when given (the concert's, a name of `web/factory/choir-pieces.js`), else `settings.choirPiece`: Micro Duck, or the smallest soprano without him, steps out to the middle, a short step ahead of the front row; after a short breath he sings the first phrase, a few friends adding soft harmonies (Micro Duck's opening only), then the whole choir answers with the same phrase in four parts over a small instrumental backing; every beak (the lower shell of the head, hinged at the back) and head follows its own line, each section and duck acting it in its own way (`web/factory/performance.js`); they bow one after the other. From `gather` to the bow the choir has its own light and snow over the stage (the concert look, `web/concert-look.js`, `web/winter.js`), and the factory's light comes back after it). A step called alone brings whoever is missing; each resolves when its animation ends. No Reachy is drawn in this scene: the robot is beside the screen |

The flight is the only game of timing: the factory owns the motion, the engine owns the rules and
decides the lanes itself (`flightLane`, `flightSpawn`). In the sleigh nothing is timed: the engine
knows the bay (`web/engine/sleigh.js`: `landing`, `options`, `stack`) and tells the factory where
each present lands.
Toy parts: `content/toys.json` is `{ slots: ["head","body","feet"], parts: { head: { red: "bear", green: "rabbit", yellow: "dragon" }, body: { red: "spots", green: "stripes", yellow: "spring" }, feet: { red: "wheels", green: "rocket", yellow: "flippers" } } }`;
the factory draws the nine parts by those ids, the packs name them.
| finale | `finale(text)` → | fireworks (sound and flashes of light, no particles), the big text ("Joyeux Noël"), everyone dances, the friends too when they are there; resolves after about 12 s |
| finale | `flock(step, piece?)` → | Micro Duck's friends, ten ducks in ten colours: `alone` (he quacks, nobody answers), `sack` (Santa's sack lands and wriggles), `arrive` (they come out one by one), `meet` (his quack answered, the hug), `dance` (the line dance), `photo` (everyone squeezes, flash, the framed picture), `gather` (everyone walks to the choir: four sections, the smallest in front, facing the children), `choir` (the carol, `piece` when given (the concert's, a name of `web/factory/choir-pieces.js`), else `settings.choirPiece`: Micro Duck, or the smallest soprano without him, steps out to the middle, a short step ahead of the front row; after a short breath he sings the first phrase, a few friends adding soft harmonies (Micro Duck's opening only), then the whole choir answers with the same phrase in four parts over a small instrumental backing; every beak (the lower shell of the head, hinged at the back) and head follows its own line, each section and duck acting it in its own way (`web/factory/performance.js`); they bow one after the other. From `gather` to the bow the choir has its own light and snow over the stage (the concert look, `web/concert-look.js`, `web/winter.js`), and the factory's light comes back after it). A step called alone brings whoever is missing; each resolves when its animation ends. No Reachy is drawn in this scene: the robot is beside the screen |

`web/demo.html` mounts the factory alone and triggers everything from the keyboard, with no server
API and no engine (list of keys shown in a corner, only on that page).

### Decor to build (owner's brief)

- Snow: white, plentiful, soft; snowy firs, a frozen pond in front of the door.
- The factory is a cosy Christmas factory-house: snowy roofs, glowing windows, a big arched door
  with a wreath, smoking chimneys, string lights. The building carries no face and no plaque.
  Inside, shelves of boxes labelled like models, bags of letters labelled with plain words, a big
  board of deliveries called "Hub". The mail belt comes in through a hatch in a pier of the front
  wall and leaves through the same hatch in a short wall that closes the mail room on the side of
  the wrapping room (an arch, a dark tunnel, rubber flaps that swing as a letter passes, a lamp;
  both walls go from floor to ceiling in the walls' colours): no letter appears out of nothing.
- A machine room seen from the machine workshop: one or two GPUs and a small golden DGX Spark,
  each with red ribbons and bows, tinsel on the fans.
- All decor texts are drawn on canvas textures, so they can come from `texts`.

## Route S: sound

```js
// web/factory/music.js
export function createMusic() // → { play(tuneId | null, { fadeMs } = {}), duck(on), tension(0..1, { rampMs } = {}), setVolume(0..1), setEnabled(on), unlock() }
// web/factory/sfx.js
export function createSfx()   // → { play(name), setVolume(0..1), setEnabled(on), unlock() }
```

WebAudio only, no file. Tunes (public-domain melodies, arranged as a music box / glockenspiel with
soft sleigh bells, light and smiling, looping): `jingle_bells`, `o_tannenbaum`, `jolly_old_nick`,
`up_on_housetop`, `we_wish_you`, `deck_the_halls`, all secular. `silent_night`, `il_est_ne` and
`good_king` stay in `tunes.js` but no scene plays them. `duck(true)` lowers the music to about 12 % in 250 ms
while Reachy speaks or the microphone is open; it comes back over two seconds, half a second after. `unlock()` is called on the first key or click (autoplay rules).
Each pass of a tune's programme, and each time a scene comes back, is a new arrangement of the same
carols (`VARIATIONS` in `tunes.js`): the melody's instrument and register, the accompaniment's
pattern, the counter-melody, the bells, now and then a key a tone up or down. `tension(level)` says
how far a round has gone (0..1, reached over `rampMs`): the tune plays up to 10 % faster and the
programme's tension layers come in through a filter that opens (a soft ostinato, the bass on every
beat, a rising pad, bells between the beats; in the wrap, a rising pad and a few high glints only).
At 0 they fade out. The volume, the ducking and the limiter stay as they are.
The factory drives it itself, from the calls it already gets (`web/factory/tension.js`): the
progress of `setCount`, the moment of the round (a shuffle, a hint, a present held over the bay, the
elastic stretching, a house coming), lowered by a success (`mailOpen(…, true)`, `wrapReveal`,
`sleighRow`), released by `celebrate`, `machineRun`, `sleighReady` and `goTo`. The engine sends
nothing new.
Sound effects (`sfx.play`): `stamp`, `whoosh`, `pop`, `ding`, `bells`, `clunk`, `machine`, `puff`,
`paper`, `bow`, `slide`, `quack`, `tada`, `firework`, `tick`, `boing`. `play(name, opts)`: `quack` takes
`{ rate }`, its pitch (one voice per duck of the finale).
`web/sound-demo.html` plays every tune and effect from buttons.
The duck choir (`web/factory/chorale/`): a port of Pollen Robotics' duck chorale
([pollen-robotics/microduck](https://github.com/pollen-robotics/microduck), Apache-2.0, notice in
`web/factory/chorale/LICENSE-APACHE`): each duck's own voice (harmonics, formant, breath), seated by
register (the lowest voice sings bass), sings its part of the carol `settings.choirPiece` names (`web/factory/choir-pieces.js`: `we_wish_you` by default, `jingle_bells`, `deck_the_halls`, `o_tannenbaum`, `les_anges`; MIDI files in `web/assets/`, written by `scripts/choir-carols.mjs`; an unknown name sings the default) (the soprano line alone before the other parts come in is the solo: only the soloist sings it); the voices
are rendered offline in the page (about two seconds, at the photo) and played by
`createChoirPlayer()` → `{ enabled, start(voices, sampleRate, leadS, backing?) → { time(), stop() }, setVolume, setEnabled, setAccompaniment, unlock }`
(`voices` mono or `[left, right]`, the opening in stereo; `backing` the instrumental stem, played in
sync; mute and the backing are live gains; the game's music switch turns the backing on or off),
peaking about 12 dB under full scale. Muted, the ducks still sing in silence on the audio clock.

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
  now(),                     // optional: a clock in ms (only differences count); else Date.now()
  sleep(ms), random(), signal,
  store: { get(key), set(key, value) }
}
```

`input` is one of `{ type: "pick", id }`, `{ type: "go" }`, `{ type: "mode", key }`,
`{ type: "menu" }`, `{ type: "stir" }`, `{ type: "pull", power }` (the slingshot, 0..1). The rules of Potion Lab's engine hold unchanged: every wait
goes through the abort guard; the buffer is drained (`nextInput({ timeoutMs: 0 })`) before every
real wait, except inside the flight's sky where inputs are live; `verdict(input)` returns `"ok"`,
`"not_now"` or `"unknown"`; `{ type: "menu" }` can arrive at any time; a failing voice, gesture or
animation never blocks the game. Lines are said only through the categories of the pack, never two
at once; in the flight's sky a line is said without stopping the game (and dropped if another one is
being said).

**Scenes without the voice.** A scene of `scenes.json` with `"voice": false` (the flight) is played
with the keys and the mouse only: every wait of the engine in it passes `nextInput({ …, voice: false })`;
the page keeps the microphone closed and the listening sign off during such a wait, and refuses every
voice action (`not_now`); Reachy never tells the children to say something there, and the voice
mode does not slow the scene down (only `settings.pace: "slow"` does). Reachy still comments.

**Nobody plays.** After `settings.idleMs` (45 s) with no input, a reminder (`idle`); at the fourth in
a row, `back_to_title`, the scene is cleared and `io.title()` is called. Any input resets the count.

**How-to once.** A game says how to play once, at its first round (letter, hole, present); the
later rounds have a short cue at most, often nothing, with or without the voice. The how-to comes
back only when a child seems stuck: the first reminder of a silence in a wait of the mail, the
machine or the sleigh is that game's how-to (`mail_find`, `machine_gear`, `sleigh_where` or
`sleigh_side` for the present waiting, `sleigh_go` once it is aimed), the next ones `idle`; a wrong
try is answered by its own line (`mail_bad`, `machine_gear_big`…), the places left still shown. The
wrap and the flight have their own reminder at every silence (`wrap_hint`, `flight_pull`). The
on-screen prompts and picks stay at every round.

**Pace.** `settings.pace` is `"normal"` or `"slow"`; when it is not set, the game is slow when
played by voice (`settings.playMode === "voice"`). Slow, each scene's `slow` numbers of
`scenes.json` replace its own: in the sleigh a place said is where the present falls, with no Go
(`direct`), the sky's things come from further and the houses' windows are wide. The shell game and
the wrap have no timing: they are the same.

**Menu.** `1` Story (all scenes in order), `2`…`6` one workshop alone (`mail`, `machine`, `wrap`,
`sleigh`, `flight`), in a loop until Escape; `7` the choir (`choir`, `inStory: false` in `scenes.json`: never in the Story), a concert played once: the page of carols (`showCarols`, one card per carol of `carols` in `scenes.json`, named by the pack's `carols`, the first one lit; `choir_choose`); a card's key (`1`…`5`, none shown), a touch on it or its name by voice (`{ type: "mode", id }`, see "Voice") sings it at once, the left and right picks (`←` `→`) move the light and Go sings the lit card, Escape goes back to the menu; then `goTo("finale")`, `choir_intro` (`{chant}`: the carol's name) with `flock("gather", piece)`, `flock("choir", piece)` (while it sings, the engine waits with `voice: false`, Escape only, and goes on within a tenth of a second of its end: the microphone stays closed while the ducks sing, in the Story's finale too), and back to the menu, with no bravo and no `bye`. The concert never changes `settings.choirPiece`: the Story's finale calls `flock` with no piece and sings the setting's. Without `carols` the choir is played as at the end of the Story, then `bye`. With several players the turn passes to the next child
at each item (letter, slot of a toy, sequence, present); `turn` is said only when the player
changes. The flight is for everyone.

**Games.** Rounds are short in Story (the numbers of `scenes.json`, key `story`), longer alone
(`solo`). Every round shows its progress with `setCount` and ends with `celebrate()`.

1. `outside` (Story only): `goTo`, `duck("slide_in")` while Reachy says `arrival`, he looks at the
   screen; `setPrompt("go")`; Go: `openDoor()`, `door_open`.
2. `mail`, the shell game. For each letter: `mailLetter(place)`, `mailShuffle(swaps, stepMs)`, then
   a pick (`mail_watch` once the letter is in its bag, `mail_find` after the shuffle, the first letter only,
   slow or not). The engine follows the letter's sack through the swaps. Three letters, in the Story
   and alone (`scenes.json`): letter `i` has `min(swaps[1], swaps[0] + 2·max(0, i − 1))` swaps, one
   every `stepMs[0] − i·(stepMs[0] − stepMs[1])/2` ms (at least `stepMs[1]`): one easy letter (two
   slow swaps), one faster, one with more swaps; `mail_faster` when it gets longer (more swaps). The first swap
   always moves the letter's sack; the same two places are never swapped twice in a row. Right:
   `mailOpen(place, true)`, `mail_good` at once, said while the sack opens. Wrong: `mailOpen(place, false)` (something funny
   pops out), `mail_bad`, then a pick among the places not opened yet; after two wrong sacks
   `mailReveal(place)` and `mail_hint`. Micro Duck's gag, once per mail game (the Story, or the first
   pass alone), once the last letter is found: alone `duck("fall_in_bag")` with `duck_bag`; in the
   Story `duck("letter")` with `duck_bag`, then `story_letter` (he climbs out of a bag once, the letter
   in his beak). End: `mail_done`.
3. `machine`, the gear puzzle. No timer. `machineGears(sizes)`, the three sizes shuffled on the
   holes, `setCount` of three. For each hole, in order: `machineOffer(peg, offer)`, the three sizes on
   random hoppers (never the same layout twice in a row), with `machine_gear` for the first hole only,
   slow or not; then picks until the right size: a wrong one gives `machineFit(peg, pick)`
   with `machine_gear_big` or `machine_gear_small`, leaves the offer, and with one gear left a hint
   flash; the right one gives `machineFit(peg, pick)`, `sometimes(machine_good)` between holes. Then
   `machineOffer(null, null)`, `machine_go`, Go: `machineRun(toy)` (one part per slot of `toys.json`,
   at random) and `machine_toy` (`{jouet}`). With several players each child fits one gear. The
   duck's gag, once in the Story and with `funnyChance` alone, never on the first hole: once the
   right gear is picked, `duck("hand_gear")` with `duck_gear`, then `machineFit`. End:
   `machine_done`.
4. `wrap`, spot the odd parcel. No timing anywhere. For each round: an oddity not seen in this game, of
   the round's level (1 is seen at once, 3 needs a good look; the level rises over the rounds), on a
   random place; `wrapRun(oddId, place)` with one line: in the first round, `wrap_intro` (the one line
   that says how to play) when the scene opens with its intro, else `wrap_which` (a short reminder);
   in the later rounds, now and then `wrap_run`; then a pick among the places still standing. Not
   the odd one: `wrapPerfect(pick)` with `wrap_perfect` (that parcel was perfect,
   never a mistake), the parcel leaves the picks, `wrapHint` one level higher, and the child chooses
   again. A silence: the reminder is `wrap_hint`, and `wrapHint` rises too (up to 3). The odd one:
   `wrapReveal()` with `wrap_odd_<oddId>`. The scene ends after `rounds` rounds (Story 3, alone 5),
   with `wrap_done` when played alone; in the Story the badge ends it.
   Once, after a round that is not the first: `duck(gag)` with one of the three wheel gags, `duck_<gag>`.
5. `sleigh`, packing the load bay: three columns (the picks) and `rows` rows (4). Nothing is timed.
   `sleighBay(rows)`, then the presents of `makeLoad(rows)`: a full bay cut into presents (between
   half and two thirds as many as cells, four shapes at least when the dice allow), given in an
   order in which each one finds what it stands on already there, so the load always fits with no
   hole. For each present: `sleighPiece(shape, places, next)` with the places `options()` offers:
   left, middle, right for a present one column wide; against the left side (`red`) or the right
   side (`yellow`) for a wider one; never a place where it would stick out of the bay. For the
   first present only, slow or not, `sleigh_where` (or `sleigh_side` for a wide one). With keys, a pick aims
   (`sleighAim(pick)`, `setPrompt("go")`, `sleigh_go` once); Go, or the same pick again, drops.
   With `direct` (slow, so by voice) the pick drops at once and Go is never asked. Then
   `sleighDrop(pick)`. A present that lands across uneven columns leaves holes under it:
   `sleighFill(holes, who)` with `sleigh_hole_elf` or `sleigh_hole_penguin`, in turn; the holes
   count as full. A full row: `sleighRow([rows])`, `sleigh_row`, and `setCount` is the full rows;
   else, with no hole, sometimes `sleigh_fit`. A present that fits nowhere any more:
   `sleighPiece(shape, [], null)`, `sleighAside()`, `sleigh_aside`, and those of the queue that fit
   nowhere either are dropped with it; when the queue is empty, cubes come until the bay is full.
   The bay always ends full. With no hole at all: `sleighPerfect()`, `sleigh_perfect`. Then
   `sleighReady()`, `sleigh_done`. Once, after the second or third present: `duck("parcel")`,
   `duck_parcel`.
6. `flight` (`voice: false`): `flightSling({ max: 1, need })`, `setPrompt("pull")`, reminder
   `flight_pull`. A pull of at least `need` (0.7) flies; less: `flightHop(power)`, `flight_hop`, and
   the next pull asks 0.2 less (after three hops any pull flies): it always takes off, never a
   failure. Then `flightSling(null)` and, with no wait (no line, animation or timer between the release and the call), `takeoff()` with the `takeoff` line said
   over it, in the Story too, `duck("ride")`,
   `duck_ride`. Then the sky, `flight_houses`: the sleigh starts in the middle lane
   (`flightLane("green")`), every pick moves it at once (`flightLane(pick)`). A pattern of rows,
   deterministic with `io.random`, is played on a scheduler that waits for inputs and timers together
   (`io.nextInput({ timeoutMs })` and `io.now()`; a late event runs as soon as it can, in order):
   `flightSpawn(kind, lane, etaMs)` (not awaited) `etaMs` before each arrival. Arriving in the
   sleigh's lane, a star is caught (`flightHit("star", lane)`, sometimes `flight_star`), a cloud
   bumps it (`flightHit("cloud", lane)`, sometimes `flight_cloud`, nothing lost); in another lane,
   `flightHit("miss", lane)`. Three presents to deliver (`houses`, 3), one house at a time: a leg
   of sky rows, then the house. A house opens a window of `windowMs` (`setPrompt("go")`): Go in its
   lane `flightDrop(true)` (`setCount` counts the presents delivered, sometimes `flight_good`); in
   another lane `flightDrop(false)`, `flight_miss`: the present bounces off the roof and back into
   the sleigh; no Go: `flightHit("miss", lane)`, `flight_pass`. After a miss or a house gone by, the
   next house comes in the sleigh's lane and its window is 1.6 times longer. The flight goes on,
   leg after leg, until the three presents are delivered (silence leads to the usual reminders and
   the title). The pattern is fair: the first leg brings three rows, the next two or three; a house
   is in a lane other than the last house's (unless it comes to the sleigh's lane), announced early
   (`houseEtaMs` > `etaMs`), alone in its row, nothing arriving during its window; at most one cloud
   per row and never in the house's lane just before it; the first two rows of the flight bring
   stars only; the legs come faster, from `rowMs[0]` to `rowMs[1]`. End: `flight_done` with
   `{nombre}` presents delivered (three), `flight_stars` with `{nombre}` stars when there are any.
   No failure.
   In the Story the take-off follows "The story" below.
7. `finale` (Story only): `goTo("finale")`, the end of the Story ("The story" below), `photo` with
   `flock("photo")`, `photo_smile`, `flock("shot")` (the flash comes after "smile"), the choir (`choir_gather` with `flock("gather")`, `flock("choir")`, `choir_bravo`; Escape leaves it), `merry_christmas`, dance (`emote`), `finale(text)`; then `bye` and back to the
   menu. Nobody is asked anything: the microphone stays closed in the finale.

**Gestures and looks.** The emotion of a line comes from `content/lines.json`. `io.look("screen")`
before each duck gag and each `machineRun`, `io.look("front")` after the line that follows.

**Autoplay.** `?autoplay` answers every wait with a random input its `verdict` accepts: every game
ends with such inputs (in the sleigh any place fills the bay, a hole is filled by a helper; a parcel
that was not the odd one leaves the picks).

Tests (`test/engine/`): every game played to the end with a fake io on virtual time (`io.now`) and a
fake factory where each method of the contract exists, resolves and records its call; the ramps; the
flight's pattern (a property test over many seeds) and scheduler; the toy names; the menu; Escape at
any time; nobody plays; several players; aborted signal; a Story with random inputs.

## Route C: content

Neutral data (frozen, already in the tree): `picks.json`, `scenes.json`, `toys.json`,
`lines.json` (category → `{ emotion }`), `emotions.json`, `settings.json`.

Language pack `content/<lang>/` (French first, the source of the others):

| File | Content |
|---|---|
| `pack.json` | `name`, `picks` (`{ red: { key, label, spoken, say, words } }`…, `say`: the phrase the guide asks for by voice, its place, two syllables at least; `words`: the other single words a child may say for it by voice: its seal, its place, other forms of its colour; never one word for two picks), `go` (words for voice, the first is the magic word asked for, three syllables at least), `toyWords` (`{ [partId]: [names] }`: names of the parts of `toys.json`, the first is the name the guide uses; never one name for two parts of a slot, nor a word of a pick), `gearWords` (`{ small, medium, big }`: what a child may say for each gear size, the first is the name the guide uses; never one word for two sizes, nor a word of a pick), `numbers`, `modes` (`story`, `mail`, `machine`, `wrap`, `sleigh`, `flight`: `label`, `hint`; `story` has no `hint`), `carols` (`{ [piece]: { label, words } }`: the name of each carol of the concert, on its card, in `choir_intro` and by voice; `words`, optional: its other names a child may say, such as the carol's name in the language (« Vive le vent » for Jingle Bells); never one name for two carols), `toyNames`, `screen` (every text on screen and on the decor; the tear-off calendars' labels are `calendarDays`, under the number of days left, `calendarTonight` on 24 December and `calendarChristmas` on the 25th) |
| `lines.json` | `{ [category]: [variants] }`, at least 3 variants each, 5 for the frequent ones (`mail_good`, `mail_bad`, `machine_good`, `sleigh_where`, `sleigh_side`, `sleigh_fit`, `sleigh_row`, `flight_star`, `wrap_perfect`, `idle`, `turn`) |
| `offline.json` (optional) | `{ [category]: [static variants] }` for categories with placeholders in `lines.json`. Three to six variants, no placeholders, same writing rules. |
| `guide.json` | what the game tells the conversation model: situations per category, marker `[USINE]` (same in every language), gesture and head messages (the `docteur.json` of Potion Lab) |
| `instructions.txt`, `greeting.txt` | the persona given to the conversation app |

`toyNames` composes the 27 toys from their parts, so that every language can agree its words:

```json
{ "toy": "{head} {body} {feet}",
  "wish": { "head": "{head}", "body": "un jouet {body}", "feet": "un jouet {feet}" },
  "parts": { "head": { "red": "un ours", "green": "un lapin", "yellow": "un dragon" },
             "body": { "red": "à pois", "green": "à rayures", "yellow": "à ressort" },
             "feet": { "red": "à roulettes", "green": "à fusée", "yellow": "à palmes" } } }
```

`toy` is the template of a toy's name (`{jouet}`: "un ours à pois à roulettes"); it may be one
template per head pick (`{ "red": …, "green": …, "yellow": … }`) for a language whose words agree
with the head. `wish.<slot>` names one wished part alone (`{piece}`). `toyName(toy, toyNames)` and
`partName(slot, pick, toyNames)` of `web/engine/words.js` compose them.

Writing rules: see [personnalite.md](personnalite.md). `node scripts/check-content.mjs` checks every
pack against `lines.json` and the placeholders (`{numero}`, `{jouet}`, `{piece}`, `{nombre}`,
`{prenom}`, `{chant}`: the longest carol name of the pack), and every one of the 27 toy names.
It also checks optional offline variants. Connected speech still uses the contextual lines and
guide; offline captions and clips use `offline.json[category]` when present, else
`lines.json[category]`. A single string has variant index zero.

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
- Voice play: the app's tools become `game_pick { pick?, name? }` (`name`: the child's own words for
  what the machine shows), `game_go`, `game_menu { game }` (a mode id, `choir`, or on the page of carols a carol's name);
  `game.action` carries `{ type: "pick", id }`, `{ type: "go" }`, `{ type: "mode", id }`. `game_pick`
  takes a colour or a place (`left`, `middle`, `right`) and sends the pick id; the page also takes words
  that name a pick in its language (`pickOf` in `web/voice-play.js`, from the pack's `words`).
- Inside the app, `start` sends `game.persona { instructions, greeting, restart: false, greet: false }`
  (the page says the first line, the app does not greet), then `language.set`, which restarts the
  conversation; `conversation.status` reports `backend_connected: false` from that request until
  the new session is up. A line asked meanwhile waits for him (15 s at most), and is dropped by a
  newer line or a stop. A language change reloads the page; the splash covers the screen at once.
- Three ways to run: `npm start` (conversation app on the robot), `npm run start:recorded` (the
  recorded lines of `voices/` played by the robot), `npm run start:mock` (no robot, the page plays
  the recorded lines). Nothing is synthesised on the computer: a recorded line is
  `voices/<SHA-1 of the trimmed text>.wav` (`server/voices.js`), served at `/voices/<hash>.wav`; a
  line with no recording is silent and lasts a guessed `min(8000, 500 + 65 × length)` ms.

**SafeShell.** `game.safeshell { enabled? }` turns the app's SafeShell on or off, or only reads it, and answers
`{ enabled, available }`. It is on each time the app starts; the settings have a switch for it.

**Offline speech.** The app advertises `offlineVoices: { schemaVersion: 2, version, languages }`
in `game.config`. Settings can install and opt into a ready pack for the selected advertised
language (French, English, German, Spanish or Portuguese). Offline play uses the keyboard and
does not start a conversation or send names. For the title and gameplay, the page chooses one
zero-based variant and shows its exact static text as the caption while calling
`game.offline.play { lang, category, variant }`. Unavailable clips leave the caption only.
`game.offline.use`, `game.offline.status`, `game.offline.download` and `game.offline.stop` take `{ lang }`.
Offline speech owns the robot's speaker: once the page has chosen it, it sends `game.offline.use`
(again after the app reconnects) and plays no clip before the answer. The app then stops its
conversation and drops its audio (no greeting, reply or idle tool) until a connected page asks for
a restart (`language.set`); every `game.offline.play` makes sure of it too.

The app downloads a schema-2 Opus manifest from a commit-pinned revision of
`cpoisson/santa-factory-voices`. The chosen language's manifest entries bind text and ordinal
to `voices/<lang>/<category>/<variant>.opus`. The manifest text must match this release's
offline content. The app downloads only listed clips for that language, verifies bytes and
SHA-256 before atomic activation, and verifies a listed clip again before playback.

**Quiet tests.** The robot may be on a desk at night: tests never play a sound on it. Use
`ROBOT=mock`, or the fake app of `test/fake-app.js`; to check a voice path end to end, inject the
audio (a WAV file read by the test) instead of the speaker and the microphone.

## The story (Story mode only)

The Story has one thread from the first scene to the last: **Micro Duck's wish**. It is Christmas
Eve and the sleigh leaves at midnight. Micro Duck is only an apprentice: he has a scarf but no elf
hat yet. Everything he does to help goes a little wrong, and every time it turns into something good.
The beat sheet, the hosts' worries and the badges are in [story.md](story.md); this section is the
interface.

| Scene | Beat | Lines | Factory |
|---|---|---|---|
| outside | It is Christmas Eve, the sleigh leaves at midnight; Micro Duck, the apprentice with no hat yet, slides in. The foreman wants zero incidents tonight | `story_eve` after `arrival`, then `story_goal` | `setClock(19)`, `duckHat(false)`, `setStory({ letter: false, badges: [] })` at the start of the Story |
| mail | Once every letter is found he climbs out of a bag, a letter in his beak, with a duck-foot seal: nobody knows whose it is; Reachy keeps it for later. Before the game, Madame Stamp's worry (a letter is missing); after the letter, the first badge | `story_mail_worry` after `goTo`; `story_letter` after `duck_bag`, then `story_mail_badge` | `storyBeat("worry")` →; `duck("letter")` (instead of `fall_in_bag`); `setStory` with `letter: true`; `storyBeat("badge", "stamp")` → |
| machine | Boulon's worry (his machine coughed); the gear puzzle with Micro Duck's gear; the machine reads the mystery letter and makes no toy; the second badge | `story_machine_worry` after `goTo`; `story_machine_letter` then `story_machine_badge` before `machine_done` | `setClock(21)` at the start of the scene; `storyBeat("worry")` →, `storyBeat("letter_machine")` →, `storyBeat("badge", "bolt")` → |
| wrap | The penguins' worry (they wrap so fast that they no longer look); the game with a wheel gag; the letter is wrapped by mistake and Micro Duck finds it by checking the parcels one by one; the third badge | `story_wrap_worry`; `story_wrap_letter` then `story_wrap_badge`, no `wrap_done` | `setClock(22)`; `storyBeat("worry")` →, `storyBeat("letter_wrap")` →, `storyBeat("badge", "ribbon")` → |
| sleigh | Comète's worry (being late); the game with the parcel gag: the crane takes him for a present; Comète weighs the letter, light as a feather then heavy as a big wish; the fourth badge | `story_sleigh_worry`; `story_sleigh_letter` then `story_sleigh_badge` before `sleighReady` | `setClock(23)`; `storyBeat("worry")` →, `storyBeat("letter_sleigh")` →, `storyBeat("badge", "bell")` → |
| flight | Before the pull, once the hall is shown: the elastic lacks its magic spark. The four badges light up, one lesson each; then Micro Duck quacks, and Reachy praises it and invites the children to pull (`story_spark` replaces `flight_intro`); midnight strikes. Then the pull as in the flight played alone (`flightSling({ max: 1, need })`, the same hops and easier pulls), and the sleigh flies on the release with the `takeoff` line over it: nothing between the release and the take-off | `story_stuck`, `story_recall_a`, `story_recall_b`, `story_spark`, then `takeoff` | `storyBeat("recall", id)` → four times, `duck("spark")`, `setClock(24)`, then the pull and `takeoff()` |
| finale | Santa opens the mystery letter: it is Micro Duck's own, he wishes for friends, he is the only duck at the factory. Santa counts the four badges: a duck who helped everyone deserves the hat and his wish. Ten ducks of every colour come out of Santa's sack; his quack is answered; a hug, a line dance under the foreman's report, the group picture. Then Merry Christmas | `story_reveal`, `story_wish` (both with the letter on screen), `story_alone`, `story_earned`, `story_hat`, `story_sack`, `story_friends`, `story_quack`, `story_report`, `photo` before `merry_christmas` | `setStory` with `letter: false`, `showLetter(text)` → (text: `screen.duckLetter`), `showLetter(null)`, `flock("alone")` →, `storyBeat("honor")` →, `duckHat(true)` →, `duck("wave")`, `flock("sack")` →, `flock("arrive")` →, `flock("meet")` →, `flock("dance")` →, `flock("photo")` →; `setStory(null)` when the Story ends or is left |

Additions to route F: `setClock(hour | null)` (a round clock in the HUD, 19 to 24; 24 shows
midnight and rings), `duckHat(on)` → (Micro Duck with or without his elf hat; `true` is a small
ceremony: the hat comes down on his head, stars), `showLetter(text | null)` → (a big letter card over
the scene, child's handwriting, a duck-foot seal as signature), and the gags `duck("letter")` and
`duck("spark")`. Outside the Story (a workshop alone) Micro Duck wears his hat and none of these
beats is played; the clock is hidden.

The thread of the letter and the badges adds two methods to route F, both optional for a factory
(the engine calls them through `act` and `fx`, a missing one is skipped):

- `setStory(state | null)`: `state` is `{ letter: boolean, badges: string[] }`. The HUD shows a tray
  under the clock, an envelope with the duck-foot seal (lit when `letter`) and four places, lit for
  the ids in `badges` (`"stamp"`, `"bolt"`, `"ribbon"`, `"bell"`, in that order). While `letter` is
  true Micro Duck carries the letter in his beak, in every scene (held by its top edge, its seal
  turned up to the camera, under his eye; `duck.beak` and `holdInBeak` in `duck.js`). `null` hides
  the tray and removes the letter. The tray is not cleared by `reset()` or `goTo()`, as the clock.
- `storyBeat(name, arg?)` →: plays one beat of the Story in the current scene and resolves at its
  end. `"worry"`: a thought bubble over the host of the scene with a picture of the worry. `"badge"`
  (`arg`: the badge id): the same bubble ticked, then the badge appears over the host, goes to Micro
  Duck, then to its place on the tray. `"letter_machine"`, `"letter_wrap"`, `"letter_sleigh"`: what
  happens to the letter in that scene; Micro Duck moves and comes back to his spot. `"recall"`
  (`arg`: a badge id): that badge lights on the tray and sends a spark into the slingshot's elastic (or the gauge).
  `"honor"`: the four badges light in turn and send a spark to Micro Duck. An unknown name, or a
  beat of another scene, resolves at once. A beat is cancelled by `reset()` and `goTo()` as any
  animation, and leaves nothing behind.

Engine: `web/engine/thread.js` holds the thread (`ctx.story = { letter, badges }`) and the helpers
the scenes call; each does nothing unless `cfg.mode === "story"`. No beat listens.
