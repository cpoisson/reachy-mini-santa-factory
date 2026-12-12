# Santa's Toy Factory: promo

A 45 s, 1920x1080 @ 30 fps promo of the game, in French, made with
[fframes](https://github.com/dmtrKovalenko/fframes) 1.4.2 and rendered with the Skia (Metal) backend,
on the model of the Potion Lab promo. No voice: the music carries the cut.

- Every picture of the game is real footage, filmed from the running game in headless Chrome,
  muted, on a virtual clock (`capture/`).
- The music is the game's own: the notes of `web/factory/tunes.js` (public-domain carols) and the
  instruments of `web/factory/music.js`, rendered offline to a WAV (`music/render.mjs`).

| file | what |
| --- | --- |
| `src/lib.rs` | the cut: the music's grid and every shot as named constants, the overlays, the audio |
| `src/draw.rs` | easing, sticker text, the workshop tags, sparkles, snow, confetti |
| `src/main.rs` | the command line (`fframes::cli`), reads `footage/` at start-up |
| `media/` | Archivo (OFL: `FONT-LICENSE-OFL.txt`); `music.wav` is built there (not in git) |
| `capture/shots.mjs` | the shots: what the factory does and where the camera goes, on the music's grid |
| `capture/shoot.mjs` | films them into `footage/<shot>.mp4` (not in git), or `--probe` contact sheets |
| `capture/clock.js`, `boot.js`, `cdp.mjs` | the virtual clock and silenced audio, the factory with the French texts, the Chrome driver |
| `music/render.mjs` | the music: Silent Night (two bars) then Jingle Bells, -16 LUFS, peaks checked |

## Cut

The Silent Night intro (two bars) plays over the snowy house at night; Jingle Bells starts on
the rink (5.45 s), and every cut after it falls on a bar or a half bar.

| scene | seconds | footage | on screen |
| --- | --- | --- | --- |
| House | 0-3.6 | the factory-house in the snow at night, the camera comes down towards the rink | the title |
| Rink | 3.6-9.1 | Micro Duck skates in and belly-slides into the snowman, whose hat lands on him | "Oups !" |
| Menu | 9.1-10.9 | the storybook menu: the story and the five games | "Cinq jeux et une histoire" |
| Door | 10.9-14.5 | the door opens, the camera rides through its warm glow into the hall | |
| Mail | 14.5-18.2 | a letter goes into a sack, the sacks shuffle, the right one opens | "Retrouve la lettre" |
| Machine | 18.2-22.7 | a head, a body and feet go into the machine, the silly toy pops out | "Invente ton jouet" |
| Wrap | 22.7-26.4 | Micro Duck's wheel has run, three parcels; the odd one bursts open on a reindeer | "Trouve le paquet bizarre" |
| Sleigh | 26.4-30.0 | the load bay: a present aimed and dropped into its gap, the full row strapped | "Range les cadeaux" |
| Takeoff | 30.0-32.7 | the slingshot pulled all the way back and let go, the sleigh shoots out through the arch | "Tire, et lâche !" |
| Lanes | 32.7-35.5 | the flight over the village: a cloud dodged, a star, a present into a chimney | "Livre les cadeaux" |
| Hat | 35.5-37.3 | Santa's hat comes down on Micro Duck in front of the cast | "Un vrai lutin !" |
| Friends | 37.3-39.1 | his wish: the ten ducks run into the hug | "Dix copains !" |
| Noel | 39.1-41.8 | everyone dances in front of the house, the camera rises to the fireworks | "Joyeux Noël" |
| Card | 41.8-45 | the flash of the group picture; the picture slides beside the title | the title, "avec Reachy Mini", "un vrai petit robot, chef d'atelier" |

## Make it

```sh
# 1. the game, from the repository root, without the robot (the capture page is muted)
ROBOT=mock PORT=4344 node server/index.js
# 2. from this folder: the footage (about 2 minutes) and the music
node capture/shoot.mjs            # or: node capture/shoot.mjs hat --probe
node music/render.mjs
# 3. the video
cargo run --release -- timeline                        # scenes, durations, audio
cargo run --release -- strip Machine -n 12             # contact sheet, writes strip.png
cargo run --release -- inspect --pops                  # missing media, clipped text, pops
cargo run --release -- audio analyze                   # loudness per scene
cargo run --release -- preview 23s                     # real-time window with sound
cargo run --release -- render -o out.mp4               # the final video
```

`capture/cdp.mjs` uses Google Chrome from `/Applications` (set `CHROME` to use another one).
