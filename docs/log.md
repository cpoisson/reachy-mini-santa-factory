# Log

## 2026-12-10

* Repository created from a copy of Potion Lab; new common contract for the factory, the engine, the content and the robot layer; three.js 0.170 vendored.

## 2026-12-11

* Route M: `scripts/build-models.py`, the two decimated GLBs (Micro Duck, Reachy Mini), `web/factory/models.js`, `web/models-demo.html` (#6).
* French pack of the factory (`content/fr/`: pack, lines, guide, persona); personality of the foreman and translators' guide rewritten; the potion content and the other language packs removed until their own ticket (#4).
* The promo video (`video/`): 45 s in French, fframes, real footage of the game filmed on a virtual clock, music rendered offline from the game's own tunes (#13).
* The factory is a Christmas factory-house (snowy roofs, glowing windows, arched door with a wreath), no longer a toy box: texts in the five languages, contract and personality (#23).
- 2026-12-11: contract: five new game mechanics (shell game, toy inventor, rhythm memory, crane, three-lane flight), #27.
- 2026-12-11: engine: the five games rebuilt on the new mechanics, the scheduler of the flight, the pace for voice play; toy names composed from parts; French lines, the other packs to review, #27.
- 2026-12-11: content: English, German, Spanish and European Portuguese packs of the five new games reviewed and polished, toy names checked, #27.
- 2026-12-11: video: the promo remade on the game as it is now (the house, the rink gag, the storybook menu, the five new games, the hat payoff), #13.
- 2026-12-11: factory: the machine room becomes a full toy workshop (shelf of toys, garlands and fairy lights, stockings, a tree, a workbench, piles of presents), and Micro Duck gets an idle brain of small behaviours drawn from the real robot's policies, #41.
- 2026-12-11: contract: in the flight, the arrows Left and Right move the sleigh one lane (the middle lane is on the way), #43.
- 2026-12-11: content: the foreman gets his sass back, in the five languages: lines, greeting, persona and its situations rewritten; tone rule of `AGENTS.md`, personality and translators' guide updated, #42.
- 2026-12-11: voice play: a pick may be named by its place (left, middle, right) in the five languages, `words` in each pack, the guide's voice rules and the mail situations say so; Micro Duck's bag gag once per mail game, after the last letter; the machine makes three toys at most, #40.
- 2026-12-11: story: a deeper thread: the mystery letter crosses every workshop, each host has a worry and a voice trait, Micro Duck earns four badges that unblock the take-off and earn his hat; beat sheet in specs/story.md, `setStory` and `storyBeat` in the contract, sixteen line categories in the five languages, #45.
- 2026-12-11: contract: the story mode of the menu has a label and no hint; its book shows a capture of the game, #36.
- 2026-12-11: contract: the music also steps back while the microphone is open; the duck level follows the new music, #39.
- 2026-12-11: play-test two: Micro Duck never jumps on the rink (the slide ends where he fell, a run-up instead of a jump to its start, he skates to watch the door, and stays on the ice until the camera has left him); the mail belt comes in through a hatch with flaps and leaves into a post box; the mail host is Madame Stamp in French too; no « datasets » left on screen or in speech (`decorSacks`); three letters per mail game; the mystery letter is held in his beak (`duck.beak`, `holdInBeak`), #53.
- 2026-12-11: play-test two, review: the mail belt leaves through the same arched hatch as it comes in, both set into floor-to-ceiling piers of the walls (a short wall closes the mail room on the side of the wrapping room, no post box); Micro Duck never jumps or vanishes in any workshop (a gag cut short gets him up and he walks back; a ride waits until the camera can no longer see him, or he walks in); back to the title, the finale's cast stays until out of sight, the camera looks up at the stars, the door swings shut, the clock and the tray fade out, #53.
- 2026-12-11: factory: the machine room loses its "big thinking machines" sign (key `decorMachineRoom` removed from the five packs); its left bay becomes a toy-shop window: shelves of toys, a little tree with a toy train, a music box and a jack-in-the-box, #58.
- 2026-12-11: voice play: no voice-timed mechanic and spoken answers are phrases (contract, "Voice"); places, the magic word « abracadabra » for Go, and the machine's parts named by what they are (`say`, `go[0]`, `toyWords` in the five packs, `page.voiceGo`, `voicePick`, `voiceShown`, `game.options`); `check-content` counts the syllables asked for, #57.
- 2026-12-11: wrap: the rhythm game is replaced by the odd parcel: Micro Duck's wheel unrolls the paper, three parcels, one wrapped wrong, the children say its place, no timing; `wrapRun`, `wrapHint`, `wrapPerfect`, `wrapReveal` replace `wrapBeat`, `wrapShow`, `wrapAdd`, `wrapFinish` and `setRecord` in the contract; three wheel gags replace `wrapped`; in the Story the penguins wrap too fast and the ribbon's lesson is one thing at a time (specs/story.md, personnalite.md), #54.
- 2026-12-11: contract: the sleigh's crane game becomes a present puzzle: the load bay is a grid of three columns, the children say where each present goes, nothing is timed; `sleighBay`, `sleighPiece`, `sleighAim`, `sleighDrop(pick)`, `sleighFill`, `sleighRow`, `sleighAside`, `sleighPerfect` replace `sleighSwing`, `sleighLand` and `sleighSpill`; the sleigh's duck gag is `parcel`; its line categories change, in the five languages, #55.
- 2026-12-11: story: Micro Duck's letter asks for friends, and they come: ten ducks of ten colours in the finale (`web/factory/flock.js`), his quack answered, a hug, a line dance, a group picture in a frame; the hat and the wish are one thread; no Reachy drawn on screen any more; `flock(step)` and six line categories in the contract, beat sheet in specs/story.md, #59.
